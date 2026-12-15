import type { Types } from 'mongoose';
import {
  Business,
  Campaign,
  Customer,
  LoyaltyCard,
  Message,
  type ICampaign,
} from '../models/index.js';
import { emailService } from './emailService.js';

export function isWithinQuietHours(
  date: Date,
  timezone: string,
  startHour: number,
  endHour: number,
): boolean {
  let localHour = date.getUTCHours();
  try {
    const formatted = new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      hour12: false,
      timeZone: timezone,
    }).format(date);
    const parsed = Number.parseInt(formatted, 10);
    if (Number.isFinite(parsed)) localHour = parsed % 24;
  } catch {
    // Fallback to UTC hour if invalid timezone
  }

  if (startHour > endHour) {
    // e.g., 21:00 -> 08:00
    return localHour >= startHour || localHour < endHour;
  }
  return localHour >= startHour && localHour < endHour;
}

export function nextPermittedTime(
  date: Date,
  timezone: string,
  startHour: number,
  endHour: number,
): Date {
  if (!isWithinQuietHours(date, timezone, startHour, endHour)) return date;
  const candidate = new Date(date);
  for (let i = 1; i <= 24; i++) {
    candidate.setTime(date.getTime() + i * 60 * 60 * 1000);
    if (!isWithinQuietHours(candidate, timezone, startHour, endHour)) {
      return candidate;
    }
  }
  return new Date(date.getTime() + 10 * 60 * 60 * 1000);
}

export const campaignService = {
  async resolveAudience(businessId: Types.ObjectId, audience: ICampaign['audience']) {
    const baseFilter = { businessId, status: 'active' as const };
    if (audience === 'all') {
      return Customer.find(baseFilter);
    }
    if (audience === 'regulars') {
      return Customer.find({ ...baseFilter, segment: 'regular' });
    }
    if (audience === 'inactive') {
      const cutoff = new Date(Date.now() - 21 * 24 * 60 * 60 * 1000);
      return Customer.find({
        ...baseFilter,
        $or: [{ segment: { $in: ['at_risk', 'lapsed'] } }, { lastVisitAt: { $lt: cutoff } }],
      });
    }
    // close_to_reward: cards within 2 stamps of completion
    const cards = await LoyaltyCard.find({
      businessId,
      cardType: 'stamp',
      status: 'active',
      currentStamps: { $gte: 5 },
    });
    const ids = cards.map((c) => c.customerId);
    return Customer.find({ ...baseFilter, _id: { $in: ids } });
  },

  async dispatchCampaign(campaignId: Types.ObjectId, businessId: Types.ObjectId) {
    const campaign = await Campaign.findOne({ _id: campaignId, businessId });
    if (!campaign) return null;

    const business = await Business.findById(businessId);
    if (!business) return null;

    const customers = await this.resolveAudience(businessId, campaign.audience);
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const maxPerWeek = business.quietHours?.maxMessagesPerWeek ?? 2;
    const quietEnabled = business.quietHours?.enabled ?? true;
    const inQuiet =
      quietEnabled &&
      isWithinQuietHours(
        now,
        business.timezone,
        business.quietHours.startHour,
        business.quietHours.endHour,
      );

    let delivered = 0;
    let delayedQuietHours = 0;
    let skippedFrequencyCap = 0;
    let skippedUnsupportedChannel = 0;

    for (const customer of customers) {
      const recentCount = await Message.countDocuments({
        businessId,
        customerId: customer._id,
        createdAt: { $gte: weekAgo },
        status: { $in: ['sent', 'queued', 'delayed_quiet_hours'] },
      });

      if (recentCount >= maxPerWeek) {
        skippedFrequencyCap++;
        await Message.create({
          businessId,
          campaignId: campaign._id,
          customerId: customer._id,
          channel: campaign.channel,
          subject: campaign.messageTitle,
          body: campaign.messageBody,
          status: 'skipped_cap',
          scheduledFor: now,
        });
        continue;
      }

      // Honest channel capability enforcement
      if (campaign.channel === 'whatsapp') {
        skippedUnsupportedChannel++;
        await Message.create({
          businessId,
          campaignId: campaign._id,
          customerId: customer._id,
          channel: 'whatsapp',
          subject: campaign.messageTitle,
          body: campaign.messageBody,
          status: 'unsupported',
          scheduledFor: now,
          errorMessage: 'WhatsApp Business API adapter is not configured for this workspace',
        });
        continue;
      }

      if (campaign.channel === 'email' && !customer.email) {
        skippedUnsupportedChannel++;
        continue;
      }

      if (inQuiet) {
        delayedQuietHours++;
        const sendAt = nextPermittedTime(
          now,
          business.timezone,
          business.quietHours.startHour,
          business.quietHours.endHour,
        );
        await Message.create({
          businessId,
          campaignId: campaign._id,
          customerId: customer._id,
          channel: campaign.channel,
          subject: campaign.messageTitle,
          body: campaign.messageBody,
          status: 'delayed_quiet_hours',
          scheduledFor: sendAt,
        });
        continue;
      }

      if (campaign.channel === 'email' && customer.email) {
        await emailService.send({
          to: customer.email,
          subject: campaign.messageTitle,
          text: campaign.messageBody,
        });
      }

      delivered++;
      await Message.create({
        businessId,
        campaignId: campaign._id,
        customerId: customer._id,
        channel: campaign.channel,
        subject: campaign.messageTitle,
        body: campaign.messageBody,
        status: 'sent',
        scheduledFor: now,
        sentAt: now,
      });
    }

    campaign.status = 'sent';
    campaign.sentAt = now;
    campaign.stats = {
      targeted: customers.length,
      delivered,
      delayedQuietHours,
      skippedFrequencyCap,
      skippedUnsupportedChannel,
      conversions: campaign.stats?.conversions ?? 0,
    };
    await campaign.save();
    return campaign;
  },

  async runOverdueWinBackScan(businessId: Types.ObjectId) {
    const customers = await Customer.find({ businessId, status: 'active' });
    const overdue: typeof customers = [];
    const now = Date.now();

    for (const c of customers) {
      if (!c.lastVisitAt) continue;
      const expectedDays = Math.max(7, (c.averageVisitIntervalDays ?? 14) * 1.8);
      const elapsedDays = (now - c.lastVisitAt.getTime()) / (24 * 60 * 60 * 1000);
      if (elapsedDays >= expectedDays) {
        c.segment = elapsedDays > expectedDays * 1.5 ? 'lapsed' : 'at_risk';
        await c.save();
        overdue.push(c);
      }
    }

    return overdue;
  },
};
