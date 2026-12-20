import { Router } from 'express';
import { z } from 'zod';
import { AuditLog, Notification, Reward, RewardRedemption } from '../models/index.js';
import { requireAuth, requireRole, requireTenantAccess } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors.js';

export const rewardsRouter = Router();

rewardsRouter.use(requireAuth, requireTenantAccess);

const rewardInputSchema = z.object({
  programId: z.string(),
  title: z.string().trim().min(2),
  description: z.string().optional().default(''),
  imageUrl: z.string().optional().default(''),
  rewardKind: z
    .enum([
      'full_card',
      'halfway',
      'points_threshold',
      'spin_prize',
      'birthday',
      'referral',
      'coupon',
      'custom',
    ])
    .default('full_card'),
  category: z
    .enum([
      'free_product',
      'free_service',
      'percent_discount',
      'fixed_discount',
      'bogo',
      'free_upgrade',
      'custom',
    ])
    .default('free_product'),
  stampsRequired: z.number().int().min(1).max(50).optional(),
  pointsCost: z.number().int().min(0).optional(),
  expiresAt: z.string().nullable().optional(),
  maxRedemptions: z.number().int().min(1).nullable().optional(),
  locationIds: z.array(z.string()).optional().default([]),
  terms: z.string().max(500).optional().default(''),
  isActive: z.boolean().optional().default(true),
});

rewardsRouter.get('/', async (req, res, next) => {
  try {
    const [rewards, redemptions] = await Promise.all([
      Reward.find({ businessId: req.business!._id }).sort({ createdAt: -1 }),
      RewardRedemption.find({ businessId: req.business!._id })
        .populate('customerId', 'firstName email whatsapp')
        .populate('staffId', 'name role')
        .sort({ redeemedAt: -1 })
        .limit(120),
    ]);
    res.json({ success: true, data: { rewards, redemptions } });
  } catch (err) {
    next(err);
  }
});

rewardsRouter.post(
  '/',
  requireRole('owner', 'manager'),
  validateBody(rewardInputSchema),
  async (req, res, next) => {
    try {
      const data = { ...req.body } as Record<string, unknown>;
      if (data.expiresAt) data.expiresAt = new Date(data.expiresAt as string);
      const reward = await Reward.create({
        businessId: req.business!._id,
        ...data,
      });
      await AuditLog.create({
        businessId: req.business!._id,
        actorUserId: req.user!._id,
        action: 'reward.created',
        resourceType: 'Reward',
        resourceId: reward._id.toString(),
      });
      res.status(201).json({ success: true, data: reward });
    } catch (err) {
      next(err);
    }
  },
);

rewardsRouter.patch(
  '/:id',
  requireRole('owner', 'manager'),
  async (req, res, next) => {
    try {
      const reward = await Reward.findOne({ _id: req.params.id, businessId: req.business!._id });
      if (!reward) throw new NotFoundError('Reward not found');

      const updates = { ...req.body } as Record<string, unknown>;
      if (updates.expiresAt !== undefined) {
        updates.expiresAt = updates.expiresAt ? new Date(updates.expiresAt as string) : null;
      }
      Object.assign(reward, updates);
      await reward.save();
      res.json({ success: true, data: reward });
    } catch (err) {
      next(err);
    }
  },
);

rewardsRouter.delete('/:id', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const reward = await Reward.findOneAndDelete({
      _id: req.params.id,
      businessId: req.business!._id,
    });
    if (!reward) throw new NotFoundError('Reward not found');
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// Staff fulfills reward via scanned voucher QR or redemption code
rewardsRouter.post(
  '/redeem-by-qr',
  requireRole('owner', 'manager', 'staff'),
  validateBody(z.object({ code: z.string().trim().min(2) })),
  async (req, res, next) => {
    try {
      const raw = String(req.body.code).trim();
      const filter = raw.toUpperCase().startsWith('REWARD:')
        ? { qrToken: raw, businessId: req.business!._id }
        : {
            businessId: req.business!._id,
            $or: [{ qrToken: raw }, { redemptionCode: raw.toUpperCase() }],
          };

      const existing = await RewardRedemption.findOne(filter);
      if (!existing) throw new NotFoundError('Reward voucher not found for this business');
      if (existing.status === 'redeemed') {
        throw new ConflictError('This reward has already been redeemed.');
      }
      if (existing.status === 'cancelled') {
        throw new BadRequestError('This reward voucher was cancelled.');
      }
      if (existing.expiresAt && new Date(existing.expiresAt) < new Date()) {
        throw new BadRequestError('This reward voucher has expired.');
      }

      const updated = await RewardRedemption.findOneAndUpdate(
        { _id: existing._id, status: 'issued' },
        { $set: { status: 'redeemed', redeemedAt: new Date(), staffId: req.staffMembership?._id } },
        { new: true },
      ).populate('customerId', 'firstName email');

      if (!updated) throw new ConflictError('Reward was already redeemed');

      if (updated.rewardId) {
        await Reward.updateOne({ _id: updated.rewardId }, { $inc: { redemptionsCount: 1 } });
      }

      await Notification.create({
        businessId: req.business!._id,
        recipientType: 'owner',
        category: 'reward_redeemed',
        title: `Reward redeemed: ${updated.rewardTitle}`,
        body: `Code ${updated.redemptionCode} fulfilled by ${req.user!.name}.`,
        linkUrl: '/dashboard/rewards',
      });

      await AuditLog.create({
        businessId: req.business!._id,
        actorUserId: req.user!._id,
        action: 'reward.redeemed_by_qr',
        resourceType: 'RewardRedemption',
        resourceId: updated._id.toString(),
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  },
);

rewardsRouter.post('/redemptions/:id/fulfill', requireRole('owner', 'manager', 'staff'), async (req, res, next) => {
  try {
    const existing = await RewardRedemption.findOne({
      _id: req.params.id,
      businessId: req.business!._id,
    });
    if (!existing) throw new NotFoundError('Pending reward redemption not found');
    if (existing.status === 'redeemed') throw new ConflictError('This reward has already been redeemed.');
    if (existing.expiresAt && new Date(existing.expiresAt) < new Date()) {
      throw new BadRequestError('This reward voucher has expired.');
    }

    const redemption = await RewardRedemption.findOneAndUpdate(
      { _id: req.params.id, businessId: req.business!._id, status: 'issued' },
      { $set: { status: 'redeemed', redeemedAt: new Date(), staffId: req.staffMembership?._id } },
      { new: true },
    );
    if (!redemption) throw new ConflictError('Reward was already redeemed');
    res.json({ success: true, data: redemption });
  } catch (err) {
    next(err);
  }
});
