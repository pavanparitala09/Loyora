import { Router } from 'express';
import { Referral } from '../models/index.js';
import { requireAuth, requireTenantAccess } from '../middleware/auth.js';

export const referralsRouter = Router();

referralsRouter.use(requireAuth, requireTenantAccess);

referralsRouter.get('/', async (req, res, next) => {
  try {
    const referrals = await Referral.find({ businessId: req.business!._id })
      .populate('referrerCustomerId', 'firstName email referralCode')
      .populate('referredCustomerId', 'firstName email totalVisits')
      .sort({ createdAt: -1 })
      .limit(100);

    const summary = {
      total: referrals.length,
      rewarded: referrals.filter((r) => r.status === 'rewarded').length,
      pending: referrals.filter((r) => r.status === 'pending').length,
    };

    res.json({ success: true, data: { summary, items: referrals } });
  } catch (err) {
    next(err);
  }
});
