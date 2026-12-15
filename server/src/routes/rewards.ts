import { Router } from 'express';
import { z } from 'zod';
import { Reward, RewardRedemption } from '../models/index.js';
import { requireAuth, requireRole, requireTenantAccess } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { NotFoundError } from '../utils/errors.js';

export const rewardsRouter = Router();

rewardsRouter.use(requireAuth, requireTenantAccess);

rewardsRouter.get('/', async (req, res, next) => {
  try {
    const [rewards, redemptions] = await Promise.all([
      Reward.find({ businessId: req.business!._id }).sort({ createdAt: -1 }),
      RewardRedemption.find({ businessId: req.business!._id })
        .populate('customerId', 'firstName email')
        .populate('staffId', 'name')
        .sort({ redeemedAt: -1 })
        .limit(100),
    ]);
    res.json({ success: true, data: { rewards, redemptions } });
  } catch (err) {
    next(err);
  }
});

rewardsRouter.post(
  '/',
  requireRole('owner', 'manager'),
  validateBody(
    z.object({
      programId: z.string(),
      title: z.string().trim().min(2),
      description: z.string().optional(),
      rewardKind: z
        .enum([
          'full_card',
          'halfway',
          'points_threshold',
          'spin_prize',
          'birthday',
          'referral',
          'coupon',
        ])
        .default('full_card'),
      pointsCost: z.number().int().min(0).optional(),
    }),
  ),
  async (req, res, next) => {
    try {
      const reward = await Reward.create({
        businessId: req.business!._id,
        ...req.body,
      });
      res.status(201).json({ success: true, data: reward });
    } catch (err) {
      next(err);
    }
  },
);

rewardsRouter.post('/redemptions/:id/fulfill', async (req, res, next) => {
  try {
    const redemption = await RewardRedemption.findOneAndUpdate(
      { _id: req.params.id, businessId: req.business!._id, status: 'issued' },
      { $set: { status: 'redeemed', redeemedAt: new Date(), staffId: req.staffMembership?._id } },
      { new: true },
    );
    if (!redemption) throw new NotFoundError('Pending reward redemption not found');
    res.json({ success: true, data: redemption });
  } catch (err) {
    next(err);
  }
});
