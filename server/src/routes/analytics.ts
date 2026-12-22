import { Router } from 'express';
import mongoose from 'mongoose';
import {
  Campaign,
  Customer,
  Event,
  EventCheckin,
  LoyaltyCard,
  LoyaltyProgram,
  Referral,
  Reward,
  RewardRedemption,
  StampTransaction,
  Visit,
} from '../models/index.js';
import { requireAuth, requireTenantAccess } from '../middleware/auth.js';

export const analyticsRouter = Router();

analyticsRouter.use(requireAuth, requireTenantAccess);

function resolveDateRange(query: Record<string, unknown>): { from: Date | null; to: Date | null } {
  const range = (query.range as string) || 'all';
  const now = new Date();
  if (range === 'today') {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    return { from: start, to: now };
  }
  if (range === '7d') {
    return { from: new Date(now.getTime() - 7 * 86400_000), to: now };
  }
  if (range === '30d') {
    return { from: new Date(now.getTime() - 30 * 86400_000), to: now };
  }
  if (range === '90d') {
    return { from: new Date(now.getTime() - 90 * 86400_000), to: now };
  }
  if (range === 'custom' && query.from) {
    const from = new Date(String(query.from));
    const to = query.to ? new Date(String(query.to)) : now;
    if (!Number.isNaN(from.getTime())) {
      return { from, to: Number.isNaN(to.getTime()) ? now : to };
    }
  }
  return { from: null, to: null };
}

analyticsRouter.get('/overview', async (req, res, next) => {
  try {
    const businessId = req.business!._id;
    const { from, to } = resolveDateRange(req.query as Record<string, unknown>);
    const locationIdStr = req.query.locationId as string | undefined;
    const locationFilter =
      locationIdStr && locationIdStr !== 'all' && mongoose.isValidObjectId(locationIdStr)
        ? { locationId: new mongoose.Types.ObjectId(locationIdStr) }
        : {};

    const createdRange = from ? { createdAt: { $gte: from, ...(to ? { $lte: to } : {}) } } : {};
    const redeemedRange = from ? { redeemedAt: { $gte: from, ...(to ? { $lte: to } : {}) } } : {};

    const [
      totalCustomers,
      newCustomersInRange,
      newRegulars,
      totalVisits,
      stampsAgg,
      rewardsRedeemed,
      recoveredAgg,
      recentVisits,
      recentRedemptions,
      recentCustomers,
      recentStamps,
      activeCards,
      activeEventsCount,
      upcomingEvents,
      topCustomers,
      primaryProgram,
      availableRewardsCount,
    ] = await Promise.all([
      Customer.countDocuments({ businessId, ...locationFilter, status: { $ne: 'deleted' } }),
      Customer.countDocuments({
        businessId,
        ...locationFilter,
        ...createdRange,
        status: { $ne: 'deleted' },
      }),
      Customer.countDocuments({
        businessId,
        ...locationFilter,
        totalVisits: { $gte: 3 },
        status: { $ne: 'deleted' },
      }),
      Visit.countDocuments({ businessId, ...locationFilter, ...createdRange }),
      StampTransaction.aggregate([
        { $match: { businessId, ...locationFilter, ...createdRange, delta: { $gt: 0 } } },
        { $group: { _id: null, totalStamps: { $sum: '$delta' } } },
      ]),
      RewardRedemption.countDocuments({
        businessId,
        ...locationFilter,
        ...redeemedRange,
        status: 'redeemed',
      }),
      Customer.aggregate([
        { $match: { businessId, recoveredFromWinBack: true } },
        { $group: { _id: null, totalCents: { $sum: '$recoveredRevenueCents' } } },
      ]),
      Visit.find({ businessId, ...locationFilter })
        .populate('customerId', 'firstName')
        .populate('staffId', 'name')
        .sort({ createdAt: -1 })
        .limit(6),
      RewardRedemption.find({ businessId, ...locationFilter })
        .populate('customerId', 'firstName')
        .sort({ createdAt: -1 })
        .limit(6),
      Customer.find({ businessId, ...locationFilter, status: { $ne: 'deleted' } })
        .select('firstName email totalVisits segment createdAt')
        .sort({ createdAt: -1 })
        .limit(5),
      StampTransaction.find({ businessId, ...locationFilter })
        .populate('customerId', 'firstName')
        .populate('staffId', 'name')
        .sort({ createdAt: -1 })
        .limit(6),
      LoyaltyCard.countDocuments({ businessId, ...locationFilter, status: 'active' }),
      Event.countDocuments({
        businessId,
        status: { $in: ['live', 'scheduled'] },
        endAt: { $gte: new Date() },
      }),
      Event.find({
        businessId,
        status: { $in: ['live', 'scheduled'] },
        endAt: { $gte: new Date() },
      })
        .sort({ startAt: 1 })
        .limit(4),
      Customer.find({ businessId, ...locationFilter, status: { $ne: 'deleted' } })
        .sort({ totalVisits: -1 })
        .limit(5)
        .select('firstName email totalVisits totalSpentCents segment lastVisitAt'),
      LoyaltyProgram.findOne({ businessId }).sort({ isDefault: -1, createdAt: 1 }),
      Reward.countDocuments({ businessId, isActive: true }),
    ]);

    const returningCustomers = await Customer.countDocuments({
      businessId,
      ...locationFilter,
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
          currency: 'INR',
          averageTicketCents:
            req.business!.currency === 'USD' && req.business!.averageTicketCents === 1200
              ? 10000
              : req.business!.averageTicketCents || 10000,
        },
        kpis: {
          totalCustomers,
          newCustomers: newCustomersInRange,
          newRegulars,
          totalVisits,
          totalStampsAwarded: stampsAgg[0]?.totalStamps ?? 0,
          rewardsRedeemed,
          recoveredCustomerRevenueCents: recoveredAgg[0]?.totalCents ?? 0,
          retentionRatePercent: retentionRate,
          repeatCustomerPercent: retentionRate,
          activeCards,
          activeEvents: activeEventsCount,
        },
        programSummary: primaryProgram
          ? {
              id: primaryProgram._id,
              name: primaryProgram.name,
              cardType: primaryProgram.cardType,
              status: primaryProgram.status ?? (primaryProgram.isActive ? 'active' : 'paused'),
              enrolledCustomers: activeCards,
              totalStampsIssued: stampsAgg[0]?.totalStamps ?? 0,
              rewardsAvailable: Math.max(availableRewardsCount, 1),
            }
          : null,
        upcomingEvents,
        topCustomers,
        recentCustomers,
        recentStamps: recentStamps.map((s) => ({
          id: s._id.toString(),
          customerId: (s.customerId as unknown as { _id?: { toString: () => string } })?._id?.toString(),
          customerName: (s.customerId as unknown as { firstName?: string })?.firstName ?? 'Guest',
          staffName: (s.staffId as unknown as { name?: string })?.name,
          delta: s.delta,
          type: s.type,
          note: s.note,
          createdAt: s.createdAt,
        })),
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
          .slice(0, 12),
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
    const locationIdStr = req.query.locationId as string | undefined;
    const locMatch =
      locationIdStr && locationIdStr !== 'all' && mongoose.isValidObjectId(locationIdStr)
        ? { locationId: new mongoose.Types.ObjectId(locationIdStr) }
        : {};

    const [
      dailyVisits,
      weeklyVisits,
      monthlyVisits,
      dailyAcquisition,
      dailyRedemptions,
      segmentBreakdown,
      referralStats,
      campaignStats,
      stampsSumAgg,
      pointsSumAgg,
      totalEvents,
      totalEventCheckins,
      topEvents,
      totalCustomers,
      inactiveCustomers,
    ] = await Promise.all([
      Visit.aggregate([
        { $match: { businessId, ...locMatch, createdAt: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            visits: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Visit.aggregate([
        { $match: { businessId, ...locMatch, createdAt: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-W%V', date: '$createdAt' } },
            visits: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Visit.aggregate([
        { $match: { businessId, ...locMatch } },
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
        { $match: { businessId, ...locMatch, createdAt: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            customers: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      RewardRedemption.aggregate([
        { $match: { businessId, ...locMatch, redeemedAt: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$redeemedAt' } },
            redemptions: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Customer.aggregate([
        { $match: { businessId, ...locMatch, status: { $ne: 'deleted' } } },
        { $group: { _id: '$segment', count: { $sum: 1 } } },
      ]),
      Referral.aggregate([
        { $match: { businessId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Campaign.find({ businessId })
        .select('name type status stats sentAt')
        .sort({ createdAt: -1 })
        .limit(12),
      StampTransaction.aggregate([
        { $match: { businessId, ...locMatch, delta: { $gt: 0 } } },
        { $group: { _id: null, total: { $sum: '$delta' } } },
      ]),
      LoyaltyCard.aggregate([
        { $match: { businessId, ...locMatch } },
        { $group: { _id: null, total: { $sum: '$lifetimePoints' } } },
      ]),
      Event.countDocuments({ businessId }),
      EventCheckin.countDocuments({ businessId }),
      Event.find({ businessId })
        .sort({ participantsCount: -1 })
        .limit(5)
        .select('name participantsCount newCustomersCount stampsAwardedTotal rewardsUnlockedTotal status'),
      Customer.countDocuments({ businessId, status: { $ne: 'deleted' } }),
      Customer.countDocuments({
        businessId,
        segment: { $in: ['at_risk', 'lapsed'] },
        status: { $ne: 'deleted' },
      }),
    ]);

    const inactivePercent =
      totalCustomers > 0 ? Math.round((inactiveCustomers / totalCustomers) * 100) : 0;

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
        totalStampsIssued: stampsSumAgg[0]?.total ?? 0,
        totalPointsAwarded: pointsSumAgg[0]?.total ?? 0,
        inactivePercent,
        eventAnalytics: {
          totalEvents,
          totalEventCheckins,
          topEvents,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get('/export', async (req, res, next) => {
  try {
    const businessId = req.business!._id;
    const type = (req.query.type as string) || 'customers';

    if (type === 'transactions') {
      const txs = await StampTransaction.find({ businessId })
        .populate('customerId', 'firstName email')
        .populate('staffId', 'name')
        .sort({ createdAt: -1 })
        .limit(1000);
      const header = 'Date,Customer,Email,Staff,Type,Delta,Balance After,Note\n';
      const rows = txs
        .map((t) => {
          const c = t.customerId as unknown as { firstName?: string; email?: string } | null;
          const s = t.staffId as unknown as { name?: string } | null;
          return [
            new Date(t.createdAt).toISOString(),
            c?.firstName ?? 'Guest',
            c?.email ?? '',
            s?.name ?? 'System',
            t.type,
            String(t.delta),
            String(t.balanceAfter),
            t.note ?? '',
          ]
            .map((v) => `"${String(v).replace(/"/g, '""')}"`)
            .join(',');
        })
        .join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="loyalty-transactions.csv"');
      res.send(header + rows);
      return;
    }

    const customers = await Customer.find({ businessId, status: { $ne: 'deleted' } }).sort({
      createdAt: -1,
    });
    const header = 'Name,Email,WhatsApp,Segment,Status,Total Visits,Total Spent ($),Last Visit,Joined\n';
    const rows = customers
      .map((c) =>
        [
          c.firstName,
          c.email ?? '',
          c.whatsapp ?? '',
          c.segment,
          c.status,
          String(c.totalVisits),
          (c.totalSpentCents / 100).toFixed(2),
          c.lastVisitAt ? new Date(c.lastVisitAt).toISOString() : '',
          new Date(c.createdAt).toISOString(),
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(','),
      )
      .join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="customers-export.csv"');
    res.send(header + rows);
  } catch (err) {
    next(err);
  }
});
