import { Router, type Request } from 'express';
import os from 'node:os';
import QRCode from 'qrcode';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Customer, Event, LoyaltyCard, LoyaltyProgram, RewardRedemption } from '../models/index.js';
import { requireAuth, requireTenantAccess } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { qrService } from '../services/qrService.js';
import { env } from '../config/env.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';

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
  if (!isLocal(env.appUrl)) {
    return env.appUrl.replace(/\/+$/, '');
  }

  const origin = req.headers.origin;
  if (origin && !isLocal(origin)) {
    return origin.replace(/\/+$/, '');
  }

  const lanIp = getLanIpv4();
  if (lanIp) {
    const portMatch = (origin || env.appUrl).match(/:(\d+)/);
    const port = portMatch ? portMatch[1] : '5173';
    return `http://${lanIp}:${port}`;
  }

  return env.appUrl;
}

export const qrRouter = Router();

// Customer card short-lived dynamic QR token (used on customer pass)
qrRouter.post('/public/card-token/:publicToken', async (req, res, next) => {
  try {
    const card = await LoyaltyCard.findOne({
      publicToken: req.params.publicToken,
      status: 'active',
    });
    if (!card) throw new NotFoundError('Loyalty card not found');

    const issued = await qrService.issueToken({
      businessId: card.businessId,
      locationId: card.locationId,
      programId: card.programId,
      cardId: card._id,
      purpose: 'customer_card',
      ttlSeconds: 90,
    });
    res.json({ success: true, data: issued });
  } catch (err) {
    next(err);
  }
});

qrRouter.use(requireAuth, requireTenantAccess);

// Business joining QR code for counter poster / table tent
qrRouter.get('/join-code', async (req, res, next) => {
  try {
    const locationSlug = req.query.locationSlug as string | undefined;
    const baseUrl = `${resolvePublicAppUrl(req)}/join/${req.business!.slug}`;
    const joinUrl = locationSlug ? `${baseUrl}?loc=${encodeURIComponent(locationSlug)}` : baseUrl;

    const qrDataUrl = await QRCode.toDataURL(joinUrl, {
      width: 400,
      margin: 2,
      color: { dark: '#090D16', light: '#FFFFFF' },
    });
    res.json({ success: true, data: { joinUrl, qrDataUrl } });
  } catch (err) {
    next(err);
  }
});

// Rotating 20-second counter station check-in QR token
qrRouter.post(
  '/counter-token',
  validateBody(
    z.object({
      locationId: z.string().optional(),
      programId: z.string().optional(),
      ttlSeconds: z.number().int().min(15).max(120).optional(),
    }),
  ),
  async (req, res, next) => {
    try {
      const issued = await qrService.issueToken({
        businessId: req.business!._id,
        locationId: req.body.locationId
          ? new mongoose.Types.ObjectId(req.body.locationId)
          : undefined,
        programId: req.body.programId
          ? new mongoose.Types.ObjectId(req.body.programId)
          : undefined,
        staffId: req.staffMembership?._id,
        purpose: 'counter_checkin',
        ttlSeconds: req.body.ttlSeconds ?? 25,
      });
      res.json({ success: true, data: issued });
    } catch (err) {
      next(err);
    }
  },
);

// Universal staff QR scanner resolver: identifies customer card, event QR, or reward redemption QR
qrRouter.post(
  '/resolve',
  validateBody(z.object({ scannedCode: z.string().min(1) })),
  async (req, res, next) => {
    try {
      const raw = String(req.body.scannedCode).trim();
      const businessId = req.business!._id;

      if (/^(loyora|fourthvisit):\/\/preview-pass/i.test(raw)) {
        throw new BadRequestError('Sample preview QR scanned. Ask customer for their live Loyalty Card QR.');
      }
      if (/\/join\/[a-z0-9_-]+/i.test(raw)) {
        throw new BadRequestError('Shop Join QR scanned. Scan a customer Loyalty Card QR, Event QR, or Reward QR.');
      }

      // 1. Check Event QR (/event/evt_... or evt_...)
      const eventMatch = raw.match(/\/event\/(evt_[a-f0-9]+)/i) || raw.match(/^(evt_[a-f0-9]+)$/i);
      if (eventMatch) {
        const event = await Event.findOne({ qrToken: eventMatch[1], businessId });
        if (!event) throw new NotFoundError('Event QR not found for this business');
        res.json({ success: true, data: { kind: 'event_checkin', event } });
        return;
      }

      // 2. Check Reward Redemption QR (REWARD:<token> or redemptionCode RD-/EV-...)
      const rewardPrefix = raw.match(/^REWARD:([a-z0-9_-]{8,})/i);
      if (rewardPrefix || /^(RD|EV)-[A-Z0-9]{4,}$/i.test(raw)) {
        const lookup = rewardPrefix
          ? { qrToken: { $in: [raw, `REWARD:${rewardPrefix[1]}`] }, businessId }
          : { redemptionCode: raw.toUpperCase(), businessId };
        const redemption = await RewardRedemption.findOne(lookup).populate('customerId', 'firstName email whatsapp');
        if (!redemption) throw new NotFoundError('Reward voucher not found');
        res.json({ success: true, data: { kind: 'reward_redeem', redemption } });
        return;
      }

      // 3. Check Customer Loyalty Card QR (/card/<token>, FV_CARD:<token>, raw hex, or FV-XXXXXX)
      const urlMatch = raw.match(/\/card\/([a-f0-9]{16,})/i);
      const cardPrefix = raw.match(/^FV_CARD:\s*([a-f0-9]{16,})/i);
      const publicToken =
        urlMatch?.[1]?.toLowerCase() ??
        cardPrefix?.[1]?.toLowerCase() ??
        (/^[a-f0-9]{16,}$/i.test(raw) ? raw.toLowerCase() : null);

      let card = null;
      if (publicToken) {
        card = await LoyaltyCard.findOne({ publicToken, businessId, status: { $ne: 'deleted' } });
      } else if (/^FV-[A-Z0-9]{5,}$/i.test(raw)) {
        card = await LoyaltyCard.findOne({
          serialNumber: raw.toUpperCase(),
          businessId,
          status: { $ne: 'deleted' },
        });
      }

      if (card) {
        const [customer, program, pendingRewards] = await Promise.all([
          Customer.findById(card.customerId),
          LoyaltyProgram.findById(card.programId),
          RewardRedemption.find({
            businessId,
            cardId: card._id,
            status: 'issued',
          }).sort({ createdAt: -1 }),
        ]);
        res.json({
          success: true,
          data: {
            kind: 'customer_card',
            card,
            customer,
            program,
            pendingRewards,
          },
        });
        return;
      }

      throw new BadRequestError('Unrecognized QR code — scan a customer card, reward voucher, or event QR.');
    } catch (err) {
      next(err);
    }
  },
);
