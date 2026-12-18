import { Router } from 'express';
import { z } from 'zod';
import { Business, Referral } from '../models/index.js';
import { requireAuth, requireRole, requireTenantAccess } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

export const referralsRouter = Router();

referralsRouter.use(requireAuth, requireTenantAccess);

referralsRouter.get('/', async (req, res, next) => {
  try {
    const referrals = await Referral.find({ businessId: req.business!._id })
      .populate('referrerCustomerId', 'firstName email referralCode')
      .populate('referredCustomerId', 'firstName email totalVisits')
      .sort({ createdAt: -1 })
      .limit(120);

    const summary = {
      total: referrals.length,
      rewarded: referrals.filter((r) => r.status === 'rewarded').length,
      pending: referrals.filter((r) => r.status === 'pending').length,
    };

    res.json({
      success: true,
      data: {
        summary,
        items: referrals,
        config: req.business!.referralConfig ?? {
          enabled: true,
          referrerRewardText: '1 Bonus Stamp',
          referredRewardText: '1 Welcome Stamp',
          minVisitsToQualify: 1,
          maxReferralsPerCustomer: 25,
          expirationDays: 90,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

referralsRouter.patch(
  '/config',
  requireRole('owner', 'manager'),
  validateBody(
    z.object({
      enabled: z.boolean().optional(),
      referrerRewardText: z.string().trim().min(1).max(120).optional(),
      referredRewardText: z.string().trim().min(1).max(120).optional(),
      minVisitsToQualify: z.number().int().min(1).max(20).optional(),
      maxReferralsPerCustomer: z.number().int().min(1).nullable().optional(),
      expirationDays: z.number().int().min(1).nullable().optional(),
    }),
  ),
  async (req, res, next) => {
    try {
      const updated = await Business.findByIdAndUpdate(
        req.business!._id,
        {
          $set: {
            referralConfig: {
              ...(req.business!.referralConfig ?? {
                enabled: true,
                referrerRewardText: '1 Bonus Stamp',
                referredRewardText: '1 Welcome Stamp',
                minVisitsToQualify: 1,
                maxReferralsPerCustomer: 25,
                expirationDays: 90,
              }),
              ...req.body,
            },
          },
        },
        { new: true },
      );
      res.json({ success: true, data: updated?.referralConfig });
    } catch (err) {
      next(err);
    }
  },
);
