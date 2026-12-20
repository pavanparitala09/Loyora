import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { LoyaltyCard, Visit } from '../models/index.js';
import { requireAuth, requireRole, requireTenantAccess } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { loyaltyEngine } from '../services/loyaltyEngine.js';
import { qrService } from '../services/qrService.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';

export const visitsRouter = Router();

const recordVisitSchema = z.object({
  cardId: z.string().optional(),
  publicToken: z.string().optional(),
  qrToken: z.string().optional(),
  scannedCode: z.string().optional(),
  locationId: z.string().optional(),
  amountSpentCents: z.number().int().min(0).default(0),
  stampCount: z.number().int().min(1).max(10).optional(),
  idempotencyKey: z.string().optional(),
  bypassCooldown: z.boolean().optional(),
});

// Public customer-initiated check-in by scanning rotating counter QR token
visitsRouter.post(
  '/public/counter-checkin',
  validateBody(
    z.object({
      qrToken: z.string().min(10),
      cardPublicToken: z.string().min(6),
    }),
  ),
  async (req, res, next) => {
    try {
      const card = await LoyaltyCard.findOne({
        publicToken: req.body.cardPublicToken,
        status: 'active',
      });
      if (!card) throw new NotFoundError('Active loyalty card not found');

      const { decoded, tokenDoc } = await qrService.verifyAndConsumeToken(
        req.body.qrToken,
        card.businessId,
      );
      if (decoded.purpose !== 'counter_checkin') {
        throw new BadRequestError('Invalid QR token purpose for counter check-in');
      }

      const result = await loyaltyEngine.processQualifyingVisit({
        businessId: card.businessId,
        cardId: card._id,
        locationId: tokenDoc.locationId,
        staffId: tokenDoc.staffId,
        qrTokenId: tokenDoc._id,
        source: 'counter_qr',
      });

      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

visitsRouter.use(requireAuth, requireTenantAccess);

visitsRouter.get('/', async (req, res, next) => {
  try {
    const visits = await Visit.find({ businessId: req.business!._id })
      .populate('customerId', 'firstName email')
      .populate('staffId', 'name role')
      .sort({ createdAt: -1 })
      .limit(50);
    res.json({ success: true, data: visits });
  } catch (err) {
    next(err);
  }
});

visitsRouter.post('/', requireRole('owner', 'manager', 'staff'), validateBody(recordVisitSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof recordVisitSchema>;
    let targetCardId = body.cardId;
    let publicTokenLookup = body.publicToken;
    let qrTokenId: mongoose.Types.ObjectId | undefined;

    const rawScan = (body.scannedCode || body.qrToken || '').trim();
    if (rawScan) {
      // Support scanning a full /card/:publicToken URL, FV_CARD:<token>, raw publicToken, or signed qrToken
      const urlMatch = rawScan.match(/\/card\/([a-f0-9]{16,})/i);
      const prefixedMatch = rawScan.match(/^FV_CARD:\s*([a-f0-9]{16,})/i);
      if (urlMatch) {
        publicTokenLookup = urlMatch[1].toLowerCase();
      } else if (prefixedMatch) {
        publicTokenLookup = prefixedMatch[1].toLowerCase();
      } else if (/^[a-f0-9]{16,}$/i.test(rawScan)) {
        publicTokenLookup = rawScan.toLowerCase();
      } else {
        const { decoded, tokenDoc } = await qrService.verifyAndConsumeToken(
          rawScan,
          req.business!._id,
        );
        if (decoded.cardId) targetCardId = decoded.cardId;
        qrTokenId = tokenDoc._id;
      }
    }

    if (!targetCardId && publicTokenLookup) {
      const found = await LoyaltyCard.findOne({
        publicToken: publicTokenLookup,
        businessId: req.business!._id,
        status: { $ne: 'deleted' },
      });
      if (!found) throw new NotFoundError('Loyalty card not found for this business');
      targetCardId = found._id.toString();
    }

    if (!targetCardId || !mongoose.isValidObjectId(targetCardId)) {
      throw new BadRequestError('cardId, publicToken, or scanned QR code is required');
    }

    const result = await loyaltyEngine.processQualifyingVisit({
      businessId: req.business!._id,
      cardId: new mongoose.Types.ObjectId(targetCardId),
      staffId: req.staffMembership?._id,
      locationId: body.locationId ? new mongoose.Types.ObjectId(body.locationId) : undefined,
      qrTokenId,
      amountSpentCents: body.amountSpentCents,
      stampCount: body.stampCount,
      idempotencyKey: body.idempotencyKey,
      source: rawScan ? 'staff_scan' : 'manual',
      bypassCooldown: body.bypassCooldown && req.effectiveRole === 'owner',
    });

    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});
