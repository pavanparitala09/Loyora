import { Router, type Request } from 'express';
import os from 'node:os';
import QRCode from 'qrcode';
import mongoose from 'mongoose';
import { z } from 'zod';
import { LoyaltyCard } from '../models/index.js';
import { requireAuth, requireTenantAccess } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { qrService } from '../services/qrService.js';
import { env } from '../config/env.js';
import { NotFoundError } from '../utils/errors.js';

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
  if (process.env.APP_URL && !isLocal(process.env.APP_URL)) {
    return env.appUrl.replace(/\/+$/, '');
  }

  const forwardedHost = req.headers['x-forwarded-host'] as string | undefined;
  const forwardedProto = (req.headers['x-forwarded-proto'] as string | undefined) || 'https';
  if (forwardedHost && !isLocal(forwardedHost)) {
    return `${forwardedProto}://${forwardedHost}`;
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
