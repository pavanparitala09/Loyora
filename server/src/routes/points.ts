import { Router } from 'express';
import { PointTransaction } from '../models/index.js';
import { requireAuth, requireTenantAccess } from '../middleware/auth.js';

export const pointsRouter = Router();

pointsRouter.use(requireAuth, requireTenantAccess);

pointsRouter.get('/', async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = { businessId: req.business!._id };
    if (req.query.cardId) filter.cardId = req.query.cardId;
    if (req.query.kind) filter.kind = req.query.kind;

    const items = await PointTransaction.find(filter)
      .populate('customerId', 'firstName email')
      .sort({ createdAt: -1 })
      .limit(100);
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});
