import crypto from 'node:crypto';
import { Router, type Request } from 'express';
import os from 'node:os';
import QRCode from 'qrcode';
import mongoose from 'mongoose';
import { z } from 'zod';
import { createEventSchema, updateEventSchema } from '@fourthvisit/shared';
import {
  AuditLog,
  Business,
  Customer,
  Event,
  EventCheckin,
  Location,
  LoyaltyCard,
  LoyaltyProgram,
  Notification,
  PointTransaction,
  RewardRedemption,
  StampTransaction,
  Visit,
  type IEvent,
} from '../models/index.js';
import { requireAuth, requireRole, requireTenantAccess } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { billingService } from '../services/billingService.js';
import { env } from '../config/env.js';
import { randomToken } from '../utils/crypto.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors.js';
import { runInTransaction } from '../utils/transaction.js';

export const eventsRouter = Router();

function getLanIpv4(): string | null {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    if (/vmware|virtual|vbox|loopback/i.test(name)) continue;
    for (const iface of nets[name] ?? []) {
      if (iface.family === 'IPv4' && !iface.internal && !iface.address.startsWith('169.254.')) {
        return iface.address;
      }
    }
  }
  return null;
}

function resolvePublicAppUrl(req: Request): string {
  if (env.isTest) return env.appUrl;
  const isLocal = (u: string) => /localhost|127\.0\.0\.1/.test(u);
  if (!isLocal(env.appUrl)) return env.appUrl.split(',')[0].trim().replace(/\/+$/, '');
  const origin = req.headers.origin;
  if (origin && !isLocal(origin)) return origin.replace(/\/+$/, '');
  const lanIp = getLanIpv4();
  if (lanIp) {
    const portMatch = (origin || env.appUrl).match(/:(\d+)/);
    return `http://${lanIp}:${portMatch ? portMatch[1] : '5173'}`;
  }
  return env.appUrl.split(',')[0].trim().replace(/\/+$/, '');
}

function computeEffectiveStatus(ev: IEvent, now = new Date()): IEvent['status'] {
  if (ev.status === 'draft' || ev.status === 'paused' || ev.status === 'cancelled') {
    return ev.status;
  }
  const start = new Date(ev.startAt).getTime();
  const end = new Date(ev.endAt).getTime();
  const t = now.getTime();
  if (t >= end) return 'completed';
  if (t >= start && t < end) return 'live';
  return 'scheduled';
}

function describeEventReward(ev: Pick<IEvent, 'rewardMode' | 'normalStamps' | 'bonusStamps' | 'otherReward'>): string {
  if (ev.rewardMode === 'bonus_stack') {
    const total = ev.normalStamps + ev.bonusStamps;
    return `New card with ${total} stamp${total === 1 ? '' : 's'} (+${ev.bonusStamps} event bonus)`;
  }
  if (ev.rewardMode === 'replace_normal') {
    return `New card with ${ev.bonusStamps} event stamp${ev.bonusStamps === 1 ? '' : 's'}`;
  }
  return ev.otherReward?.title || 'Special Event Reward';
}

// ---------------------------------------------------------------------------
// PUBLIC CUSTOMER EVENT ROUTES (no login required — guest loyalty check-in)
// ---------------------------------------------------------------------------

eventsRouter.get('/public/:eventToken', async (req, res, next) => {
  try {
    const event = await Event.findOne({ qrToken: req.params.eventToken });
    if (!event) throw new NotFoundError('Event not found or QR link is invalid');

    const effectiveStatus = computeEffectiveStatus(event);
    if (effectiveStatus !== event.status) {
      event.status = effectiveStatus;
      await event.save().catch(() => {});
    }

    const [business, program, locations] = await Promise.all([
      Business.findById(event.businessId).select('name slug category logoUrl timezone'),
      event.programId
        ? LoyaltyProgram.findById(event.programId)
        : LoyaltyProgram.findOne({ businessId: event.businessId, isActive: true }).sort({ isDefault: -1 }),
      event.locationIds.length > 0
        ? Location.find({ _id: { $in: event.locationIds }, isActive: true }).select('name address city')
        : Location.find({ businessId: event.businessId, isActive: true }).select('name address city'),
    ]);

    res.json({
      success: true,
      data: {
        event: {
          ...event.toObject(),
          status: effectiveStatus,
          rewardSummary: describeEventReward(event),
        },
        business,
        program,
        locations,
      },
    });
  } catch (err) {
    next(err);
  }
});

const publicCheckinSchema = z.object({
  publicToken: z.string().trim().optional(),
  email: z.string().trim().email('Enter a valid email address').max(120).toLowerCase().optional().or(z.literal('')),
  whatsapp: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d{10}$/.test(v), 'Enter a valid 10-digit WhatsApp number')
    .optional()
    .or(z.literal('')),
  firstName: z.string().trim().max(100).optional(),
  privacyConsent: z.boolean().optional(),
  enrollIfMissing: z.boolean().optional().default(true),
  locationId: z.string().optional(),
});

eventsRouter.post(
  '/public/:eventToken/checkin',
  validateBody(publicCheckinSchema),
  async (req, res, next) => {
    try {
      const event = await Event.findOne({ qrToken: req.params.eventToken });
      if (!event) throw new NotFoundError('Event not found');

      const now = new Date();
      const effectiveStatus = computeEffectiveStatus(event, now);
      if (effectiveStatus !== event.status) {
        event.status = effectiveStatus;
        await event.save().catch(() => {});
      }

      if (effectiveStatus === 'paused') {
        throw new BadRequestError('This event is currently paused by the business.');
      }
      if (effectiveStatus === 'cancelled' || effectiveStatus === 'draft') {
        throw new BadRequestError('This event is not open for check-ins.');
      }
      if (now < new Date(event.startAt)) {
        throw new BadRequestError('This event has not started yet.');
      }
      if (now > new Date(event.endAt)) {
        throw new BadRequestError('This event has already ended.');
      }
      if (event.maxParticipants !== null && event.participantsCount >= event.maxParticipants) {
        throw new ConflictError('This event has reached its maximum participant limit.');
      }

      const business = await Business.findById(event.businessId);
      if (!business || !business.isActive) throw new NotFoundError('Business not found');

      const program = event.programId
        ? await LoyaltyProgram.findOne({ _id: event.programId, businessId: business._id })
        : await LoyaltyProgram.findOne({ businessId: business._id, isActive: true }).sort({
            isDefault: -1,
          });
      if (!program) throw new NotFoundError('No active loyalty program found for this event');

      const body = req.body as z.infer<typeof publicCheckinSchema>;

      // Look up existing customer ONLY to track per-customer event limits & enrollment.
      // Every valid event scan ALWAYS issues a brand-new, independent LoyaltyCard
      // completely unlinked from any old LoyaltyCard.
      let customer = null;
      let isNewCustomer = false;

      if (body.publicToken) {
        const refCard = await LoyaltyCard.findOne({
          publicToken: body.publicToken,
          businessId: business._id,
          status: { $ne: 'deleted' },
        });
        if (refCard) {
          customer = await Customer.findOne({ _id: refCard.customerId, businessId: business._id });
        }
      }

      if (!customer && body.email) {
        customer = await Customer.findOne({
          businessId: business._id,
          email: body.email.toLowerCase(),
          status: { $ne: 'deleted' },
        });
      }
      if (!customer && body.whatsapp) {
        customer = await Customer.findOne({
          businessId: business._id,
          whatsapp: body.whatsapp,
          status: { $ne: 'deleted' },
        });
      }

      if (!customer) {
        if (!body.enrollIfMissing) {
          throw new NotFoundError('Customer loyalty account not found');
        }
        if (!body.firstName || body.firstName.trim().length < 2) {
          throw new BadRequestError('Enter your full name (at least 2 characters) to claim your event card');
        }
        const cleanPhone = (body.whatsapp ?? '').trim();
        if (!/^\d{10}$/.test(cleanPhone)) {
          throw new BadRequestError('Enter a valid 10-digit WhatsApp number to claim your event card');
        }
        if (!body.privacyConsent) {
          throw new BadRequestError('Please accept the privacy terms to receive your event card');
        }
        isNewCustomer = true;
        customer = await Customer.create({
          businessId: business._id,
          locationId: event.locationIds[0],
          firstName: body.firstName.trim(),
          email: body.email || undefined,
          whatsapp: cleanPhone,
          privacyConsentAt: now,
          referralCode: randomToken(5).toUpperCase(),
        });
      }

      if (customer.status === 'suspended' || customer.status === 'deleted') {
        throw new BadRequestError('Your loyalty account is currently inactive. Please speak to staff.');
      }

      // Customer group eligibility check
      if (event.eligibleGroup === 'regular' && customer.totalVisits < 2) {
        throw new BadRequestError('This event is exclusive to Regular customers (2+ visits).');
      }
      if (event.eligibleGroup === 'loyal' && customer.totalVisits < 4) {
        throw new BadRequestError('This event is exclusive to Loyal customers (4+ visits).');
      }
      if (event.eligibleGroup === 'new' && !isNewCustomer && customer.totalVisits > 1) {
        throw new BadRequestError('This event is exclusive to new customers.');
      }

      // Atomic participation limit check (prevents duplicate claims for this event)
      const existingCount = await EventCheckin.countDocuments({
        eventId: event._id,
        customerId: customer._id,
      });
      if (existingCount >= event.perCustomerLimit) {
        throw new ConflictError(
          event.perCustomerLimit === 1
            ? 'You have already claimed an event card for this event.'
            : `Participation limit reached (${event.perCustomerLimit} max per customer).`,
        );
      }

      const attemptNumber = existingCount + 1;
      const allowStacking = program.rules?.allowEventStacking ?? true;

      // Always create a BRAND-NEW independent loyalty card (no link to old cards)
      const newCardId = new mongoose.Types.ObjectId();

      let stampsAwarded = 0;
      let pointsAwarded = 0;
      let rewardUnlocked = false;
      let rewardRedemptionId: mongoose.Types.ObjectId | undefined;
      const rewardSummary = describeEventReward(event);

      if (event.rewardMode === 'bonus_stack') {
        stampsAwarded = allowStacking
          ? event.normalStamps + event.bonusStamps
          : Math.max(event.normalStamps, event.bonusStamps);
      } else if (event.rewardMode === 'replace_normal') {
        stampsAwarded = event.bonusStamps;
      } else if (event.rewardMode === 'other' && event.otherReward) {
        if (event.otherReward.kind === 'bonus_points') {
          pointsAwarded = event.otherReward.pointsValue ?? 50;
        } else if (event.otherReward.kind === 'double_points') {
          const basePts = program.pointsConfig?.pointsPerVisit ?? 10;
          pointsAwarded = basePts * 2;
        } else {
          rewardUnlocked = true;
        }
      }

      // CR-10: Commit allowance debit, duplicate check-in guard, card, visit, ledger, and voucher atomically
      const txResult = await runInTransaction(async (session) => {
        if (stampsAwarded > 0) {
          await billingService.consumeStampAllowance(business._id, stampsAwarded, session);
        }

        if (
          event.rewardMode === 'other' &&
          event.otherReward &&
          event.otherReward.kind !== 'bonus_points' &&
          event.otherReward.kind !== 'double_points'
        ) {
          const redemptionCode = `EV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
          const [voucher] = await RewardRedemption.create(
            [
              {
                businessId: business._id,
                locationId: event.locationIds[0],
                programId: program._id,
                customerId: customer!._id,
                cardId: newCardId,
                rewardTitle: event.otherReward.title || event.name,
                redemptionCode,
                qrToken: `REWARD:${randomToken(12)}`,
                status: 'issued',
                expiresAt: event.endAt,
              },
            ],
            { session },
          );
          rewardRedemptionId = voucher._id;
        }

        // Create unique check-in record inside transaction so duplicates abort EVERYTHING
        let checkinDoc;
        try {
          const [createdCheckin] = await EventCheckin.create(
            [
              {
                businessId: business._id,
                eventId: event._id,
                locationId: body.locationId
                  ? new mongoose.Types.ObjectId(body.locationId)
                  : event.locationIds[0],
                programId: program._id,
                customerId: customer!._id,
                cardId: newCardId,
                isNewCustomer,
                rewardMode: event.rewardMode,
                stampsAwarded,
                pointsAwarded,
                rewardSummary,
                rewardRedemptionId,
                attemptNumber,
                checkedInAt: now,
              },
            ],
            { session },
          );
          checkinDoc = createdCheckin;
        } catch (err) {
          if ((err as { code?: number }).code === 11000) {
            throw new ConflictError('Duplicate event check-in blocked');
          }
          throw err;
        }

        const [createdCard] = await LoyaltyCard.create(
          [
            {
              _id: newCardId,
              businessId: business._id,
              locationId: event.locationIds[0],
              programId: program._id,
              customerId: customer!._id,
              cardType: program.cardType,
              publicToken: randomToken(16),
              serialNumber: `FV-${randomToken(6).toUpperCase()}`,
              lastActivityAt: now,
            },
          ],
          { session },
        );

        const [createdVisit] = await Visit.create(
          [
            {
              businessId: business._id,
              locationId: checkinDoc.locationId,
              programId: program._id,
              customerId: customer!._id,
              cardId: createdCard._id,
              source: 'counter_qr',
              amountSpentCents: 0,
            },
          ],
          { session },
        );

        if (stampsAwarded > 0) {
          const target = program.stampConfig?.totalStamps ?? 8;
          createdCard.currentStamps += stampsAwarded;
          createdCard.lifetimeStamps += stampsAwarded;
          if (createdCard.currentStamps >= target) {
            rewardUnlocked = true;
          }
          await StampTransaction.create(
            [
              {
                businessId: business._id,
                locationId: checkinDoc.locationId,
                programId: program._id,
                customerId: customer!._id,
                cardId: createdCard._id,
                visitId: createdVisit._id,
                eventId: event._id,
                delta: stampsAwarded,
                balanceAfter: createdCard.currentStamps,
                type: 'event_bonus',
                note: `Event check-in: ${event.name}`,
              },
            ],
            { session },
          );
        }

        if (pointsAwarded > 0) {
          createdCard.pointsBalance += pointsAwarded;
          createdCard.lifetimePoints += pointsAwarded;
          await PointTransaction.create(
            [
              {
                businessId: business._id,
                locationId: checkinDoc.locationId,
                programId: program._id,
                customerId: customer!._id,
                cardId: createdCard._id,
                kind: 'points',
                delta: pointsAwarded,
                balanceAfter: createdCard.pointsBalance,
                type: 'bonus',
                note: `Event check-in: ${event.name}`,
              },
            ],
            { session },
          );
        }

        createdCard.lastActivityAt = now;
        await createdCard.save({ session });

        const txCustomer = await Customer.findById(customer!._id).session(session);
        if (!txCustomer) {
          throw new NotFoundError('Customer not found');
        }
        txCustomer.totalVisits += 1;
        txCustomer.lastVisitAt = now;
        if (txCustomer.totalVisits >= 3) txCustomer.segment = 'regular';
        await txCustomer.save({ session });

        const updatedEv = await Event.findByIdAndUpdate(
          event._id,
          {
            $inc: {
              participantsCount: 1,
              newCustomersCount: isNewCustomer ? 1 : 0,
              stampsAwardedTotal: stampsAwarded,
              pointsAwardedTotal: pointsAwarded,
              rewardsUnlockedTotal: rewardUnlocked ? 1 : 0,
            },
          },
          { new: true, session },
        );

        return { checkin: checkinDoc, card: createdCard, updatedEvent: updatedEv, customer: txCustomer };
      });

      const { checkin, card, updatedEvent, customer: savedCustomer } = txResult;

      // Emit owner & customer notifications
      await Notification.create([
        {
          businessId: business._id,
          recipientType: 'owner',
          category: 'event_checkin',
          title: `${savedCustomer.firstName} checked in to ${event.name}`,
          body: `Awarded ${stampsAwarded > 0 ? `${stampsAwarded} stamps` : pointsAwarded > 0 ? `${pointsAwarded} points` : rewardSummary}.`,
          linkUrl: `/dashboard/events/${event._id.toString()}`,
        },
        {
          businessId: business._id,
          recipientType: 'customer',
          customerId: savedCustomer._id,
          category: 'event_checkin',
          title: `Event reward unlocked at ${business.name}!`,
          body: `Checked in to "${event.name}" — ${rewardSummary}.`,
          linkUrl: `/card/${card.publicToken}`,
        },
      ]);

      if (
        updatedEvent?.maxParticipants &&
        updatedEvent.participantsCount >= updatedEvent.maxParticipants
      ) {
        await Notification.create({
          businessId: business._id,
          recipientType: 'owner',
          category: 'event_limit',
          title: `Event full: ${event.name}`,
          body: `Reached ${updatedEvent.maxParticipants} participants.`,
          linkUrl: `/dashboard/events/${event._id.toString()}`,
        });
      }

      res.status(201).json({
        success: true,
        data: {
          checkin,
          customer: {
            _id: savedCustomer._id,
            firstName: savedCustomer.firstName,
            totalVisits: savedCustomer.totalVisits,
          },
          card: {
            _id: card._id,
            publicToken: card.publicToken,
            currentStamps: card.currentStamps,
            pointsBalance: card.pointsBalance,
          },
          publicCardUrl: `/card/${card.publicToken}`,
          stampsAwarded,
          pointsAwarded,
          rewardSummary,
          rewardUnlocked,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// PROTECTED BUSINESS DASHBOARD EVENT ROUTES
// ---------------------------------------------------------------------------

eventsRouter.use(requireAuth, requireTenantAccess);

eventsRouter.get('/', async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = { businessId: req.business!._id };
    if (req.query.status && req.query.status !== 'all') {
      filter.status = req.query.status;
    }
    if (req.query.locationId && req.query.locationId !== 'all') {
      filter.locationIds = req.query.locationId;
    }

    const events = await Event.find(filter).sort({ startAt: -1 });
    const appOrigin = resolvePublicAppUrl(req);
    const now = new Date();

    const serialized = await Promise.all(
      events.map(async (ev) => {
        const effective = computeEffectiveStatus(ev, now);
        if (effective !== ev.status) {
          ev.status = effective;
          await ev.save().catch(() => {});
        }
        const checkinUrl = `${appOrigin}/event/${ev.qrToken}`;
        return {
          ...ev.toObject(),
          status: effective,
          checkinUrl,
          rewardSummary: describeEventReward(ev),
        };
      }),
    );

    res.json({ success: true, data: serialized });
  } catch (err) {
    next(err);
  }
});

eventsRouter.post(
  '/',
  requireRole('owner', 'manager'),
  validateBody(createEventSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof createEventSchema>;
      const startAt = new Date(body.startAt);
      const endAt = new Date(body.endAt);
      const now = new Date();

      let initialStatus = body.status;
      if (initialStatus !== 'draft' && initialStatus !== 'paused') {
        if (now >= endAt) initialStatus = 'completed';
        else if (now >= startAt) initialStatus = 'live';
        else initialStatus = 'scheduled';
      }

      const qrToken = `evt_${randomToken(12)}`;
      const event = await Event.create({
        businessId: req.business!._id,
        createdByUserId: req.user!._id,
        timezone: req.business!.timezone,
        ...body,
        startAt,
        endAt,
        status: initialStatus,
        qrToken,
      });

      const checkinUrl = `${resolvePublicAppUrl(req)}/event/${event.qrToken}`;
      const qrDataUrl = await QRCode.toDataURL(checkinUrl, {
        width: 400,
        margin: 2,
        color: { dark: '#111111', light: '#FFFFFF' },
      });

      await AuditLog.create({
        businessId: req.business!._id,
        actorUserId: req.user!._id,
        action: 'event.created',
        resourceType: 'Event',
        resourceId: event._id.toString(),
        metadata: { name: event.name, rewardMode: event.rewardMode },
      });

      res.status(201).json({
        success: true,
        data: {
          ...event.toObject(),
          checkinUrl,
          qrDataUrl,
          rewardSummary: describeEventReward(event),
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

eventsRouter.get('/:id', async (req, res, next) => {
  try {
    const event = await Event.findOne({ _id: req.params.id, businessId: req.business!._id });
    if (!event) throw new NotFoundError('Event not found');

    const effective = computeEffectiveStatus(event);
    if (effective !== event.status) {
      event.status = effective;
      await event.save().catch(() => {});
    }

    const checkinUrl = `${resolvePublicAppUrl(req)}/event/${event.qrToken}`;
    const [qrDataUrl, participants] = await Promise.all([
      QRCode.toDataURL(checkinUrl, {
        width: 420,
        margin: 2,
        color: { dark: '#111111', light: '#FFFFFF' },
      }),
      EventCheckin.find({ eventId: event._id, businessId: req.business!._id })
        .populate('customerId', 'firstName email whatsapp segment totalVisits')
        .sort({ checkedInAt: -1 })
        .limit(500),
    ]);

    res.json({
      success: true,
      data: {
        event: {
          ...event.toObject(),
          status: effective,
          checkinUrl,
          qrDataUrl,
          rewardSummary: describeEventReward(event),
        },
        participants,
      },
    });
  } catch (err) {
    next(err);
  }
});

eventsRouter.patch(
  '/:id',
  requireRole('owner', 'manager'),
  validateBody(updateEventSchema),
  async (req, res, next) => {
    try {
      const event = await Event.findOne({ _id: req.params.id, businessId: req.business!._id });
      if (!event) throw new NotFoundError('Event not found');

      const updates = { ...req.body } as Record<string, unknown>;
      if (updates.startAt) updates.startAt = new Date(updates.startAt as string);
      if (updates.endAt) updates.endAt = new Date(updates.endAt as string);

      Object.assign(event, updates);
      await event.save();

      await AuditLog.create({
        businessId: req.business!._id,
        actorUserId: req.user!._id,
        action: 'event.updated',
        resourceType: 'Event',
        resourceId: event._id.toString(),
      });

      res.json({ success: true, data: event });
    } catch (err) {
      next(err);
    }
  },
);

eventsRouter.patch(
  '/:id/status',
  requireRole('owner', 'manager'),
  validateBody(z.object({ status: z.enum(['draft', 'scheduled', 'live', 'paused', 'completed', 'cancelled']) })),
  async (req, res, next) => {
    try {
      const event = await Event.findOne({ _id: req.params.id, businessId: req.business!._id });
      if (!event) throw new NotFoundError('Event not found');

      const requested = req.body.status as IEvent['status'];
      if (requested === 'live' || requested === 'scheduled') {
        const now = new Date();
        event.status =
          now >= new Date(event.endAt)
            ? 'completed'
            : now >= new Date(event.startAt)
              ? 'live'
              : 'scheduled';
      } else {
        event.status = requested;
      }
      await event.save();

      await AuditLog.create({
        businessId: req.business!._id,
        actorUserId: req.user!._id,
        action: `event.status.${event.status}`,
        resourceType: 'Event',
        resourceId: event._id.toString(),
      });

      res.json({ success: true, data: event });
    } catch (err) {
      next(err);
    }
  },
);

eventsRouter.post('/:id/duplicate', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const source = await Event.findOne({ _id: req.params.id, businessId: req.business!._id });
    if (!source) throw new NotFoundError('Event not found');

    const copy = await Event.create({
      businessId: req.business!._id,
      createdByUserId: req.user!._id,
      locationIds: source.locationIds,
      programId: source.programId,
      name: `${source.name} (Copy)`,
      description: source.description,
      bannerUrl: source.bannerUrl,
      startAt: source.startAt,
      endAt: source.endAt,
      timezone: source.timezone,
      rewardMode: source.rewardMode,
      normalStamps: source.normalStamps,
      bonusStamps: source.bonusStamps,
      otherReward: source.otherReward,
      maxParticipants: source.maxParticipants,
      perCustomerLimit: source.perCustomerLimit,
      eligibleGroup: source.eligibleGroup,
      visibility: source.visibility,
      status: 'draft',
      qrToken: `evt_${randomToken(12)}`,
    });

    res.status(201).json({ success: true, data: copy });
  } catch (err) {
    next(err);
  }
});

eventsRouter.get('/:id/participants/export', async (req, res, next) => {
  try {
    const event = await Event.findOne({ _id: req.params.id, businessId: req.business!._id });
    if (!event) throw new NotFoundError('Event not found');

    const checkins = await EventCheckin.find({ eventId: event._id, businessId: req.business!._id })
      .populate('customerId', 'firstName email whatsapp')
      .sort({ checkedInAt: -1 });

    const header = 'Customer Name,Email,WhatsApp,New Customer,Stamps Awarded,Points Awarded,Reward Summary,Checked In At\n';
    const rows = checkins
      .map((c) => {
        const cust = c.customerId as unknown as {
          firstName?: string;
          email?: string;
          whatsapp?: string;
        } | null;
        const cols = [
          cust?.firstName ?? 'Guest',
          cust?.email ?? '',
          cust?.whatsapp ?? '',
          c.isNewCustomer ? 'Yes' : 'No',
          String(c.stampsAwarded),
          String(c.pointsAwarded),
          c.rewardSummary,
          new Date(c.checkedInAt).toISOString(),
        ];
        return cols.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',');
      })
      .join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="event-${event.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-participants.csv"`,
    );
    res.send(header + rows);
  } catch (err) {
    next(err);
  }
});
