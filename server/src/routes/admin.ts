import fs from 'node:fs';
import { Router, type NextFunction, type Request, type Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import {
  AuditLog,
  Business,
  Customer,
  LoyaltyProgram,
  Notification,
  Payment,
  PremiumRequest,
  StampTransaction,
  Subscription,
  SupportMessage,
  User,
} from '../models/index.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { billingService, isPremiumPlanActive } from '../services/billingService.js';
import { paymentProofUploadMiddleware, storageService } from '../services/storageService.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors.js';
import { runInTransaction } from '../utils/transaction.js';

function handleProofUpload(req: Request, res: Response, next: NextFunction) {
  const ct = req.headers['content-type'] ?? '';
  if (!ct.includes('multipart/form-data')) {
    next();
    return;
  }
  paymentProofUploadMiddleware.single('paymentProof')(req, res, (err: unknown) => {
    if (err) {
      const msg = err instanceof Error ? err.message : 'Invalid payment proof file';
      next(new BadRequestError(msg, 'INVALID_PROOF_FILE'));
      return;
    }
    next();
  });
}

function escapeCsvCell(val: unknown): string {
  const raw = String(val ?? '');
  // Neutralize CSV formula injection (Excel/Sheets)
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

async function queryAdminPayments(query: Request['query']) {
  const search = String(query.search ?? '').trim().toLowerCase();
  const plan = String(query.plan ?? 'all').toLowerCase();
  const status = String(query.status ?? 'all').toLowerCase();
  const minAmount = query.minAmount ? Number(query.minAmount) : null;
  const maxAmount = query.maxAmount ? Number(query.maxAmount) : null;
  const dateFrom = query.dateFrom ? new Date(String(query.dateFrom)) : null;
  const dateTo = query.dateTo ? new Date(String(query.dateTo)) : null;
  if (dateTo && !Number.isNaN(dateTo.getTime())) {
    dateTo.setHours(23, 59, 59, 999);
  }

  const filter: Record<string, unknown> = {};
  if (plan !== 'all' && ['three_month', 'twelve_month'].includes(plan)) filter.plan = plan;
  if (status !== 'all' && ['succeeded', 'pending', 'failed', 'refunded'].includes(status)) {
    filter.status = status;
  }
  if ((dateFrom && !Number.isNaN(dateFrom.getTime())) || (dateTo && !Number.isNaN(dateTo.getTime()))) {
    const dateCond: Record<string, Date> = {};
    if (dateFrom && !Number.isNaN(dateFrom.getTime())) dateCond.$gte = dateFrom;
    if (dateTo && !Number.isNaN(dateTo.getTime())) dateCond.$lte = dateTo;
    filter.paidAt = dateCond;
  }

  const payments = await Payment.find(filter)
    .populate({
      path: 'businessId',
      select: 'name slug contactEmail ownerId',
      populate: { path: 'ownerId', select: 'name email' },
    })
    .populate('verifiedByUserId', 'email name')
    .sort({ createdAt: -1 })
    .limit(500);

  let rows = payments.map((p) => {
    const biz = p.businessId as unknown as {
      _id?: unknown;
      name?: string;
      slug?: string;
      contactEmail?: string;
      ownerId?: { name?: string; email?: string };
    } | null;
    const approver = p.verifiedByUserId as unknown as { email?: string; name?: string } | null;
    const amountInr = p.amountInr || Math.round((p.amountCents || 0) / 100);
    return {
      _id: p._id.toString(),
      externalPaymentId: p.externalPaymentId,
      businessName: biz?.name ?? 'Business',
      ownerEmail: biz?.ownerId?.email ?? biz?.contactEmail ?? '',
      ownerName: biz?.ownerId?.name ?? '',
      plan: p.plan,
      amountInr,
      amountCents: p.amountCents,
      paymentReference: p.paymentReference ?? '',
      status: p.status,
      paidAt: p.paidAt ?? p.createdAt,
      approvedAt: p.approvedAt ?? p.verifiedAt ?? p.createdAt,
      approvedByEmail: approver?.email ?? '',
      hasProof: Boolean(p.proofStorageKey),
      proofFileName: p.proofFileName ?? '',
      proofMimeType: p.proofMimeType ?? '',
      proofSizeBytes: p.proofSizeBytes ?? 0,
      adminNote: p.adminNote ?? '',
      premiumRequestId: p.premiumRequestId ? String(p.premiumRequestId) : null,
      subscriptionId: p.subscriptionId ? String(p.subscriptionId) : null,
    };
  });

  if (minAmount !== null && Number.isFinite(minAmount)) {
    rows = rows.filter((r) => r.amountInr >= minAmount);
  }
  if (maxAmount !== null && Number.isFinite(maxAmount)) {
    rows = rows.filter((r) => r.amountInr <= maxAmount);
  }
  if (search) {
    rows = rows.filter(
      (r) =>
        r.businessName.toLowerCase().includes(search) ||
        r.ownerEmail.toLowerCase().includes(search) ||
        r.paymentReference.toLowerCase().includes(search) ||
        r.externalPaymentId.toLowerCase().includes(search) ||
        r._id.toLowerCase().includes(search),
    );
  }

  return rows;
}

export const adminRouter = Router();

// Strictly enforce authenticated single Admin account on EVERY /api/admin/* route
adminRouter.use(requireAuth, requireAdmin);

adminRouter.get('/overview', async (_req, res, next) => {
  try {
    const now = new Date();
    const soon = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [
      businesses,
      subscriptions,
      pendingRequests,
      payments,
      recentBusinesses,
      latestRequests,
      recentlyApproved,
      recentlyRejected,
      recentlyExpired,
    ] = await Promise.all([
      Business.find({ isActive: true }).sort({ createdAt: -1 }),
      Subscription.find().populate('businessId', 'name slug'),
      PremiumRequest.countDocuments({ status: 'pending' }),
      Payment.find({ status: 'succeeded' }).sort({ paidAt: -1 }),
      Business.find().populate('ownerId', 'name email').sort({ createdAt: -1 }).limit(6),
      PremiumRequest.find()
        .populate('businessId', 'name')
        .populate('ownerUserId', 'name email')
        .sort({ createdAt: -1 })
        .limit(6),
      PremiumRequest.find({ status: 'approved' })
        .populate('businessId', 'name')
        .sort({ reviewedAt: -1 })
        .limit(5),
      PremiumRequest.find({ status: 'rejected' })
        .populate('businessId', 'name')
        .sort({ reviewedAt: -1 })
        .limit(5),
      Subscription.find({ status: 'expired' })
        .populate('businessId', 'name')
        .sort({ updatedAt: -1 })
        .limit(5),
    ]);

    const totalBusinesses = businesses.length;
    const suspendedBusinesses = businesses.filter((b) => b.status === 'suspended').length;
    const activeBusinesses = totalBusinesses - suspendedBusinesses;

    let activeSubscriptions = 0;
    let expiredSubscriptions = 0;
    let expiringSoon = 0;
    let threeMonthSubscriptions = 0;
    let twelveMonthSubscriptions = 0;

    for (const sub of subscriptions) {
      const activePremium = isPremiumPlanActive(sub, now);
      if (activePremium) {
        activeSubscriptions += 1;
        if (sub.plan === 'three_month') threeMonthSubscriptions += 1;
        if (sub.plan === 'twelve_month') twelveMonthSubscriptions += 1;
        if (new Date(sub.currentPeriodEnd) <= soon) expiringSoon += 1;
      } else if (sub.status === 'expired') {
        expiredSubscriptions += 1;
      }
    }

    const totalPremiumBusinesses = activeSubscriptions;
    const totalFreeBusinesses = Math.max(0, totalBusinesses - totalPremiumBusinesses);

    let totalVerifiedRevenueInr = 0;
    let revenueThisMonthInr = 0;
    let threeMonthRevenueInr = 0;
    let twelveMonthRevenueInr = 0;

    for (const p of payments) {
      const amt = p.amountInr || Math.round((p.amountCents || 0) / 100);
      totalVerifiedRevenueInr += amt;
      const paidDate = p.paidAt ? new Date(p.paidAt) : new Date(p.createdAt);
      if (paidDate >= monthStart) revenueThisMonthInr += amt;
      if (p.plan === 'three_month') threeMonthRevenueInr += amt;
      if (p.plan === 'twelve_month') twelveMonthRevenueInr += amt;
    }

    res.json({
      success: true,
      data: {
        businessStats: {
          totalBusinesses,
          totalFreeBusinesses,
          totalPremiumBusinesses,
          activeBusinesses,
          suspendedBusinesses,
        },
        subscriptionStats: {
          pendingRequests,
          activeSubscriptions,
          expiredSubscriptions,
          expiringSoon,
          threeMonthSubscriptions,
          twelveMonthSubscriptions,
        },
        revenueStats: {
          totalVerifiedRevenueInr,
          revenueThisMonthInr,
          successfulPayments: payments.length,
          threeMonthRevenueInr,
          twelveMonthRevenueInr,
        },
        recentActivity: {
          recentBusinesses,
          latestRequests,
          recentlyApproved,
          recentlyRejected,
          recentlyExpired,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/businesses', async (req, res, next) => {
  try {
    const search = ((req.query.search as string) ?? '').trim().toLowerCase();
    const filter = ((req.query.filter as string) ?? 'all').toLowerCase();

    const [businesses, subscriptions, programAgg, stampAgg] = await Promise.all([
      Business.find().populate('ownerId', 'name email avatarUrl').sort({ createdAt: -1 }),
      Subscription.find(),
      LoyaltyProgram.aggregate([{ $group: { _id: '$businessId', count: { $sum: 1 } } }]),
      StampTransaction.aggregate([
        { $match: { delta: { $gt: 0 } } },
        { $group: { _id: '$businessId', totalStamps: { $sum: '$delta' } } },
      ]),
    ]);

    const subMap = new Map(subscriptions.map((s) => [s.businessId.toString(), s]));
    const progMap = new Map(programAgg.map((p: { _id: unknown; count: number }) => [String(p._id), p.count]));
    const stampMap = new Map(
      stampAgg.map((s: { _id: unknown; totalStamps: number }) => [String(s._id), s.totalStamps]),
    );

    let rows = businesses.map((b) => {
      const sub = subMap.get(b._id.toString());
      const owner = b.ownerId as unknown as { name?: string; email?: string } | null;
      const isPremium = sub ? isPremiumPlanActive(sub) : false;
      return {
        _id: b._id,
        name: b.name,
        slug: b.slug,
        category: b.category,
        ownerName: owner?.name ?? 'Unknown',
        ownerEmail: owner?.email ?? b.contactEmail ?? '',
        registrationDate: b.createdAt,
        plan: isPremium ? sub!.plan : 'free',
        subscriptionStatus: sub?.status ?? 'active',
        isPremium,
        currentPeriodEnd: sub?.currentPeriodEnd ?? null,
        loyaltyCardCount: progMap.get(b._id.toString()) ?? 0,
        totalStampsAwarded: stampMap.get(b._id.toString()) ?? 0,
        status: b.status ?? 'active',
      };
    });

    if (search) {
      rows = rows.filter(
        (r) =>
          r.name.toLowerCase().includes(search) ||
          r.ownerName.toLowerCase().includes(search) ||
          r.ownerEmail.toLowerCase().includes(search),
      );
    }
    if (filter === 'free') rows = rows.filter((r) => !r.isPremium);
    if (filter === 'premium') rows = rows.filter((r) => r.isPremium);
    if (filter === 'active') rows = rows.filter((r) => r.status === 'active');
    if (filter === 'suspended') rows = rows.filter((r) => r.status === 'suspended');

    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/businesses/:id', async (req, res, next) => {
  try {
    const business = await Business.findById(req.params.id).populate('ownerId', 'name email avatarUrl lastLoginAt');
    if (!business) throw new NotFoundError('Business not found');

    const [subscription, programs, customersCount, stampsAgg, requests, payments] =
      await Promise.all([
        billingService.ensureSubscription(business._id),
        LoyaltyProgram.find({ businessId: business._id }).select('name cardType status createdAt'),
        Customer.countDocuments({ businessId: business._id, status: { $ne: 'deleted' } }),
        StampTransaction.aggregate([
          { $match: { businessId: business._id, delta: { $gt: 0 } } },
          { $group: { _id: null, total: { $sum: '$delta' } } },
        ]),
        PremiumRequest.find({ businessId: business._id }).sort({ createdAt: -1 }),
        Payment.find({ businessId: business._id }).sort({ createdAt: -1 }),
      ]);

    res.json({
      success: true,
      data: {
        business,
        subscription,
        isPremium: isPremiumPlanActive(subscription),
        programs,
        customersCount,
        totalStampsAwarded: stampsAgg[0]?.total ?? 0,
        requests,
        payments,
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  '/businesses/:id/status',
  validateBody(
    z.object({
      status: z.enum(['active', 'suspended']),
      reason: z.string().trim().min(3, 'A reason is required for suspending or reactivating').max(300),
    }),
  ),
  async (req, res, next) => {
    try {
      const business = await Business.findById(req.params.id);
      if (!business) throw new NotFoundError('Business not found');

      business.status = req.body.status;
      if (req.body.status === 'suspended') {
        business.suspendedReason = req.body.reason;
        business.suspendedAt = new Date();
      } else {
        business.reactivatedReason = req.body.reason;
        business.reactivatedAt = new Date();
      }
      await business.save();

      await AuditLog.create({
        businessId: business._id,
        actorUserId: req.user!._id,
        action: `admin.business.${req.body.status}`,
        resourceType: 'Business',
        resourceId: business._id.toString(),
        metadata: { reason: req.body.reason },
      });

      res.json({ success: true, data: business });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/premium-requests', async (req, res, next) => {
  try {
    const status = req.query.status as string | undefined;
    const filter = status && status !== 'all' ? { status } : {};
    const requests = await PremiumRequest.find(filter)
      .populate('businessId', 'name slug category status')
      .populate('ownerUserId', 'name email')
      .populate('reviewedByUserId', 'email')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: requests });
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/premium-requests/:id/approve',
  handleProofUpload,
  async (req, res, next) => {
    try {
      const existing = await PremiumRequest.findById(req.params.id);
      if (!existing) throw new NotFoundError('Premium request not found');
      if (existing.status !== 'pending') {
        throw new ConflictError(`Request has already been ${existing.status}`);
      }

      const rawPlan = req.body?.plan ? String(req.body.plan) : existing.plan;
      const selectedPlan: 'three_month' | 'twelve_month' =
        rawPlan === 'twelve_month' ? 'twelve_month' : 'three_month';

      const settings = await billingService.ensureSettings();
      const expectedAmount =
        selectedPlan === 'twelve_month'
          ? settings.twelveMonthPriceInr
          : settings.threeMonthPriceInr;
      const rawAmount = req.body?.amountInr !== undefined ? Number(req.body.amountInr) : existing.amountInr;
      const finalAmount = Number.isFinite(rawAmount) && rawAmount > 0 ? Math.round(rawAmount) : expectedAmount;

      const finalRef = String(req.body?.paymentReference ?? existing.paymentReference ?? '').trim();
      if (finalRef.length < 4) {
        throw new BadRequestError('A valid transaction reference (min 4 characters) is required to approve');
      }

      const adminNote = String(req.body?.adminNote ?? '').trim().slice(0, 500);

      let proofMeta: {
        proofStorageKey?: string;
        proofFileName?: string;
        proofMimeType?: string;
        proofSizeBytes?: number;
      } = {};
      if (req.file) {
        const saved = await storageService.savePrivatePaymentProof(req.file);
        proofMeta = {
          proofStorageKey: saved.key,
          proofFileName: saved.fileName,
          proofMimeType: saved.mimeType,
          proofSizeBytes: saved.sizeBytes,
        };
      }

      // Commit request claim, subscription activation, payment creation, audit log, and notification atomically
      const { pr, subscription, payment } = await runInTransaction(async (session) => {
        const claimed = await PremiumRequest.findOneAndUpdate(
          { _id: req.params.id, status: 'pending' },
          {
            $set: {
              status: 'approved',
              plan: selectedPlan,
              amountInr: finalAmount,
              paymentReference: finalRef,
              adminNote: adminNote || 'Payment verified and premium activated.',
              reviewedByUserId: req.user!._id,
              reviewedAt: new Date(),
              ...proofMeta,
            },
          },
          { new: true, session },
        );
        if (!claimed) {
          throw new ConflictError('Request has already been processed');
        }

        const activation = await billingService.activateVerifiedPremium({
          businessId: claimed.businessId,
          plan: selectedPlan,
          paymentReference: finalRef,
          amountInrOverride: finalAmount,
          adminNote: claimed.adminNote,
          premiumRequestId: claimed._id,
          verifiedByUserId: req.user!._id,
          session,
          ...proofMeta,
        });

        await AuditLog.create(
          [
            {
              businessId: claimed.businessId,
              actorUserId: req.user!._id,
              action: 'admin.premium_request.approved',
              resourceType: 'PremiumRequest',
              resourceId: claimed._id.toString(),
              metadata: {
                plan: selectedPlan,
                amountInr: finalAmount,
                paymentReference: finalRef,
                hasProof: Boolean(proofMeta.proofStorageKey),
              },
            },
          ],
          { session },
        );

        await Notification.create(
          [
            {
              businessId: claimed.businessId,
              recipientType: 'owner',
              category: 'billing',
              title: `Premium Plan Activated!`,
              body: `Your ${selectedPlan === 'twelve_month' ? '12-Month' : '3-Month'} Premium plan (₹${finalAmount}) is now active.`,
              linkUrl: '/dashboard/billing',
            },
          ],
          { session },
        );

        return { pr: claimed, ...activation };
      }).catch(async (err) => {
        if (proofMeta.proofStorageKey) {
          const filePath = storageService.resolvePrivateProofPath(proofMeta.proofStorageKey);
          if (filePath) await fs.promises.unlink(filePath).catch(() => {});
        }
        throw err;
      });

      res.json({ success: true, data: { request: pr, subscription, payment } });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/premium-requests/:id/reject',
  validateBody(z.object({ adminNote: z.string().trim().min(3, 'Rejection reason is required').max(300) })),
  async (req, res, next) => {
    try {
      const pr = await PremiumRequest.findById(req.params.id);
      if (!pr) throw new NotFoundError('Premium request not found');
      if (pr.status !== 'pending') {
        throw new ConflictError(`Request has already been ${pr.status}`);
      }

      pr.status = 'rejected';
      pr.adminNote = req.body.adminNote;
      pr.reviewedByUserId = req.user!._id;
      pr.reviewedAt = new Date();
      await pr.save();

      await AuditLog.create({
        businessId: pr.businessId,
        actorUserId: req.user!._id,
        action: 'admin.premium_request.rejected',
        resourceType: 'PremiumRequest',
        resourceId: pr._id.toString(),
        metadata: { reason: req.body.adminNote },
      });

      await Notification.create({
        businessId: pr.businessId,
        recipientType: 'owner',
        category: 'billing',
        title: `Premium Request Rejected`,
        body: `Reason: ${req.body.adminNote}`,
        linkUrl: '/dashboard/billing',
      });

      res.json({ success: true, data: pr });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/subscriptions', async (_req, res, next) => {
  try {
    const subs = await Subscription.find()
      .populate('businessId', 'name slug contactEmail status')
      .sort({ updatedAt: -1 });
    res.json({
      success: true,
      data: subs.map((s) => ({
        ...s.toObject(),
        isPremiumActive: isPremiumPlanActive(s),
      })),
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/payments', async (req, res, next) => {
  try {
    const rows = await queryAdminPayments(req.query);
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

// Safe CSV export respecting search & filters (NEVER exports internal adminNote or proof URLs)
adminRouter.get('/payments/export', async (req, res, next) => {
  try {
    const rows = await queryAdminPayments(req.query);
    const header = [
      'Payment ID',
      'Business Name',
      'Owner Email',
      'Plan',
      'Amount (INR)',
      'Transaction Reference',
      'Payment Date',
      'Approval Date',
      'Approved By',
    ]
      .map(escapeCsvCell)
      .join(',');

    const lines = rows.map((r) =>
      [
        r.externalPaymentId,
        r.businessName,
        r.ownerEmail,
        r.plan === 'twelve_month' ? '12-Month Premium' : '3-Month Premium',
        r.amountInr,
        r.paymentReference,
        new Date(r.paidAt).toISOString(),
        new Date(r.approvedAt).toISOString(),
        r.approvedByEmail,
      ]
        .map(escapeCsvCell)
        .join(','),
    );

    const csv = [header, ...lines].join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="payments-export.csv"');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/payments/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new NotFoundError('Payment record not found');
    }
    const payment = await Payment.findById(req.params.id)
      .populate({
        path: 'businessId',
        select: 'name slug category contactEmail ownerId',
        populate: { path: 'ownerId', select: 'name email' },
      })
      .populate('subscriptionId')
      .populate('premiumRequestId')
      .populate('verifiedByUserId', 'name email');
    if (!payment) throw new NotFoundError('Payment record not found');

    const obj = payment.toObject();
    res.json({
      success: true,
      data: {
        ...obj,
        hasProof: Boolean(payment.proofStorageKey),
        proofStorageKey: undefined,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Strictly Admin-only private proof streaming endpoint
adminRouter.get('/payments/:id/proof', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new NotFoundError('Payment record not found');
    }
    const payment = await Payment.findById(req.params.id);
    if (!payment || !payment.proofStorageKey) {
      throw new NotFoundError('Payment proof file not found');
    }

    const filePath = storageService.resolvePrivateProofPath(payment.proofStorageKey);
    if (!filePath || !fs.existsSync(filePath)) {
      throw new NotFoundError('Payment proof file is unavailable');
    }

    const safeName = (payment.proofFileName || 'payment-proof').replace(/[^a-zA-Z0-9._-]/g, '_');
    res.setHeader('Content-Type', payment.proofMimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    const stream = fs.createReadStream(filePath);
    stream.on('error', (streamErr) => {
      if (!res.headersSent) {
        next(streamErr);
      } else {
        res.destroy(streamErr);
      }
    });
    stream.pipe(res);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/activity-logs', async (_req, res, next) => {
  try {
    const logs = await AuditLog.find()
      .populate('actorUserId', 'name email role')
      .populate('businessId', 'name')
      .sort({ createdAt: -1 })
      .limit(150);
    res.json({ success: true, data: logs });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/settings', async (req, res, next) => {
  try {
    const settings = await billingService.ensureSettings();
    const adminUser = await User.findOne({ email: req.user!.email }).select('name email avatarUrl');
    res.json({ success: true, data: { settings, adminUser } });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  '/settings',
  validateBody(
    z.object({
      platformName: z.string().trim().min(2).max(80).optional(),
      supportEmail: z.string().trim().email().optional(),
      upiId: z.string().trim().max(120).optional(),
      paymentInstructions: z.string().trim().max(600).optional(),
      freePlanMaxCards: z.number().int().min(1).max(10).optional(),
      freePlanMaxStamps: z.number().int().min(10).max(10000).optional(),
      threeMonthPriceInr: z.number().int().min(1).max(100000).optional(),
      twelveMonthPriceInr: z.number().int().min(1).max(100000).optional(),
      maintenanceMode: z.boolean().optional(),
    }),
  ),
  async (req, res, next) => {
    try {
      const settings = await billingService.ensureSettings();
      if (req.body.supportEmail && req.body.supportEmail.includes(' ')) {
        throw new BadRequestError('Invalid support email');
      }
      Object.assign(settings, req.body);
      await settings.save();

      await AuditLog.create({
        businessId: req.user!._id,
        actorUserId: req.user!._id,
        action: 'admin.settings.updated',
        resourceType: 'PlatformSettings',
        resourceId: settings._id.toString(),
        metadata: req.body,
      }).catch(() => {});

      res.json({ success: true, data: settings });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/support-messages', async (req, res, next) => {
  try {
    const status = String(req.query.status ?? 'all').toLowerCase();
    const filter: Record<string, unknown> = {};
    if (['open', 'replied', 'closed'].includes(status)) {
      filter.status = status;
    }
    const items = await SupportMessage.find(filter)
      .populate('businessId', 'name slug contactEmail contactPhone')
      .sort({ createdAt: -1 })
      .limit(200);
    const openCount = await SupportMessage.countDocuments({ status: 'open' });
    res.json({ success: true, data: { items, openCount } });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  '/support-messages/:id',
  validateBody(
    z.object({
      status: z.enum(['open', 'replied', 'closed']).optional(),
      adminReply: z.string().trim().max(2000).optional(),
    }),
  ),
  async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        throw new NotFoundError('Support message not found');
      }
      const msg = await SupportMessage.findById(req.params.id);
      if (!msg) throw new NotFoundError('Support message not found');

      const { status, adminReply } = req.body as {
        status?: 'open' | 'replied' | 'closed';
        adminReply?: string;
      };

      const hasNewReply = typeof adminReply === 'string' && adminReply.trim().length > 0;
      if (hasNewReply) {
        msg.adminReply = adminReply.trim();
        msg.repliedByUserId = req.user!._id;
        msg.repliedAt = new Date();
        msg.status = status ?? 'replied';
      } else if (status) {
        msg.status = status;
      }
      await msg.save();

      if (hasNewReply) {
        await Notification.create({
          businessId: msg.businessId,
          recipientType: 'owner',
          recipientUserId: msg.senderUserId,
          category: 'support',
          title: `Admin replied: ${msg.subject}`,
          body: msg.adminReply!.slice(0, 180),
          linkUrl: '/dashboard/settings?tab=contact',
          channel: 'in_app',
        }).catch(() => {});
      }

      res.json({ success: true, data: msg });
    } catch (err) {
      next(err);
    }
  },
);
