import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { StampTransaction } from '../models/index.js';
import { requireAuth, requireRole, requireTenantAccess } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { loyaltyEngine } from '../services/loyaltyEngine.js';

export const stampsRouter = Router();

stampsRouter.use(requireAuth, requireTenantAccess);

stampsRouter.get('/', async (req, res, next) => {
  try {
    const items = await StampTransaction.find({ businessId: req.business!._id })
      .populate('customerId', 'firstName email')
      .populate('staffId', 'name')
      .sort({ createdAt: -1 })
      .limit(100);
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

stampsRouter.post(
  '/issue',
  requireRole('owner', 'manager', 'staff'),
  validateBody(
    z.object({
      cardId: z.string(),
      idempotencyKey: z.string().optional(),
      locationId: z.string().optional(),
    }),
  ),
  async (req, res, next) => {
    try {
      const result = await loyaltyEngine.processQualifyingVisit({
        businessId: req.business!._id,
        cardId: new mongoose.Types.ObjectId(req.body.cardId),
        staffId: req.staffMembership?._id,
        locationId: req.body.locationId
          ? new mongoose.Types.ObjectId(req.body.locationId)
          : undefined,
        idempotencyKey: req.body.idempotencyKey,
        source: 'staff_scan',
      });
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);
