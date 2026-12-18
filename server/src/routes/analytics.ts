import { Router } from 'express';
import {
  Campaign,
  Customer,
  LoyaltyCard,
  Referral,
  RewardRedemption,
  StampTransaction,
  Visit,
} from '../models/index.js';
import { requireAuth, requireTenantAccess } from '../middleware/auth.js';

export const analyticsRouter = Router();

analyticsRouter.use(requireAuth, requireTenantAccess);

analyticsRouter.get('/overview', async (req, res, next) => {
  try {
    const businessId = req.business!._id;

    const [
      totalCustomers,
      newRegulars,
      totalVisits,
      rewardsRedeemed,
      recoveredAgg,
      recentVisits,
      recentRedemptions,
      activeCards,
    ] = await Promise.all([
      Customer.countDocuments({ businessId, status: { $ne: 'deleted' } }),
      Customer.countDocuments({ businessId, totalVisits: { $gte: 3 }, status: { $ne: 'deleted' } }),
      Visit.countDocuments({ businessId }),
      RewardRedemption.countDocuments({ businessId, status: 'redeemed' }),
      Customer.aggregate([
        { $match: { businessId, recoveredFromWinBack: true } },
        { $group: { _id: null, totalCents: { $sum: '$recoveredRevenueCents' } } },
      ]),
      Visit.find({ businessId })
        .populate('customerId', 'firstName')
        .populate('staffId', 'name')
        .sort({ createdAt: -1 })
        .limit(8),
      RewardRedemption.find({ businessId })
        .populate('customerId', 'firstName')
        .sort({ createdAt: -1 })
        .limit(8),
      LoyaltyCard.countDocuments({ businessId, status: 'active' }),
    ]);

    const returningCustomers = await Customer.countDocuments({
      businessId,
      totalVisits: { $gte: 2 },
      status: { $ne: 'deleted' },
    });
    const retentionRate =
      totalCustomers > 0 ? Math.round((returningCustomers / totalCustomers) * 100) : 0;

    res.json({
      success: true,
      data: {
        business: {
          name: req.business!.name,
          currency: req.business!.currency,
          averageTicketCents: req.business!.averageTicketCents,
        },
        kpis: {
          totalCustomers,
          newRegulars,
          totalVisits,
          rewardsRedeemed,
          recoveredCustomerRevenueCents: recoveredAgg[0]?.totalCents ?? 0,
          retentionRatePercent: retentionRate,
          activeCards,
        },
        recentActivity: [
          ...recentVisits.map((v) => ({
            id: v._id.toString(),
            kind: 'visit' as const,
            customerId: (v.customerId as unknown as { _id?: { toString: () => string } })?._id?.toString(),
            customerName:
              (v.customerId as unknown as { firstName?: string })?.firstName ?? 'Guest',
            staffName: (v.staffId as unknown as { name?: string })?.name,
            createdAt: v.createdAt,
          })),
          ...recentRedemptions.map((r) => ({
            id: r._id.toString(),
            kind: 'redemption' as const,
            customerId: (r.customerId as unknown as { _id?: { toString: () => string } })?._id?.toString(),
            customerName:
              (r.customerId as unknown as { firstName?: string })?.firstName ?? 'Guest',
            detail: r.rewardTitle,
            createdAt: r.redeemedAt,
          })),
        ]
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .slice(0, 10),
      },
    });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get('/trends', async (req, res, next) => {
  try {
    const businessId = req.business!._id;
    const days = Math.min(90, Math.max(7, Number.parseInt((req.query.days as string) ?? '30', 10)));
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [
      dailyVisits,
      weeklyVisits,
      monthlyVisits,
      dailyAcquisition,
      dailyRedemptions,
      segmentBreakdown,
      referralStats,
      campaignStats,
      totalStampsIssued,
    ] = await Promise.all([
      Visit.aggregate([
        { $match: { businessId, createdAt: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            visits: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Visit.aggregate([
        { $match: { businessId, createdAt: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-W%V', date: '$createdAt' } },
            visits: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Visit.aggregate([
        { $match: { businessId } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            visits: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
        { $limit: 12 },
      ]),
      Customer.aggregate([
        { $match: { businessId, createdAt: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            customers: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      RewardRedemption.aggregate([
        { $match: { businessId, redeemedAt: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$redeemedAt' } },
            redemptions: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Customer.aggregate([
        { $match: { businessId, status: { $ne: 'deleted' } } },
        { $group: { _id: '$segment', count: { $sum: 1 } } },
      ]),
      Referral.aggregate([
        { $match: { businessId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Campaign.find({ businessId })
        .select('name status stats sentAt')
        .sort({ createdAt: -1 })
        .limit(10),
      StampTransaction.countDocuments({ businessId, delta: { $gt: 0 } }),
    ]);

    res.json({
      success: true,
      data: {
        dailyVisits: dailyVisits.map((d) => ({ date: d._id, visits: d.visits })),
        weeklyVisits: weeklyVisits.map((w) => ({ week: w._id, visits: w.visits })),
        monthlyVisits: monthlyVisits.map((m) => ({ month: m._id, visits: m.visits })),
        dailyAcquisition: dailyAcquisition.map((d) => ({ date: d._id, customers: d.customers })),
        dailyRedemptions: dailyRedemptions.map((d) => ({
          date: d._id,
          redemptions: d.redemptions,
        })),
        segmentBreakdown: segmentBreakdown.map((s) => ({ segment: s._id, count: s.count })),
        referralStats: referralStats.map((r) => ({ status: r._id, count: r.count })),
        campaignStats,
        totalStampsIssued,
      },
    });
  } catch (err) {
    next(err);
  }
});
