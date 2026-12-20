import { Router } from 'express';
import { z } from 'zod';
import {
  AuditLog,
  LoyaltyProgram,
  Notification,
  Payment,
  PremiumRequest,
} from '../models/index.js';
import { requireAuth, requireRole, requireTenantAccess } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { billingService, isPremiumPlanActive, PLAN_CATALOG } from '../services/billingService.js';
import { ConflictError } from '../utils/errors.js';

export const billingRouter = Router();

// Public configurable pricing catalog (Free ₹0, 3-Month ₹999, 12-Month ₹2,999)
billingRouter.get('/plans', async (_req, res, next) => {
  try {
    const settings = await billingService.ensureSettings();
    res.json({
      success: true,
      data: {
        plans: [
          {
            ...PLAN_CATALOG.free,
            maxLoyaltyCards: settings.freePlanMaxCards,
            stampLimit: settings.freePlanMaxStamps,
          },
          {
            ...PLAN_CATALOG.three_month,
            priceInr: settings.threeMonthPriceInr,
          },
          {
            ...PLAN_CATALOG.twelve_month,
            priceInr: settings.twelveMonthPriceInr,
          },
        ],
        upiId: settings.upiId,
        paymentInstructions: settings.paymentInstructions,
      },
    });
  } catch (err) {
    next(err);
  }
});

billingRouter.use(requireAuth, requireTenantAccess);

billingRouter.get('/status', async (req, res, next) => {
  try {
    const businessId = req.business!._id;
    const [subscription, payments, premiumRequests, cardCount, cumulativeStamps, settings] =
      await Promise.all([
        billingService.ensureSubscription(businessId),
        Payment.find({ businessId }).sort({ createdAt: -1 }).limit(50),
        PremiumRequest.find({ businessId }).sort({ createdAt: -1 }).limit(20),
        LoyaltyProgram.countDocuments({ businessId }),
        billingService.getCumulativeStampsCount(businessId),
        billingService.ensureSettings(),
      ]);

    const isPremium = isPremiumPlanActive(subscription);
    res.json({
      success: true,
      data: {
        subscription,
        isPremium,
        cardCount,
        maxLoyaltyCards: isPremium ? null : settings.freePlanMaxCards,
        cumulativeStamps,
        freeStampAllowance: settings.freePlanMaxStamps,
        // Never leak internal admin notes or private proof storage metadata to business owners
        payments: payments.map((p) => ({
          _id: p._id,
          businessId: p.businessId,
          subscriptionId: p.subscriptionId,
          premiumRequestId: p.premiumRequestId,
          amountCents: p.amountCents,
          amountInr: p.amountInr,
          currency: p.currency,
          plan: p.plan,
          billingCycle: p.billingCycle,
          status: p.status,
          provider: p.provider,
          externalPaymentId: p.externalPaymentId,
          paymentReference: p.paymentReference,
          verifiedAt: p.verifiedAt,
          approvedAt: p.approvedAt,
          paidAt: p.paidAt,
          createdAt: p.createdAt,
        })),
        // Never leak internal admin approval notes to business owners; only share rejection reason
        premiumRequests: premiumRequests.map((pr) => ({
          _id: pr._id,
          plan: pr.plan,
          amountInr: pr.amountInr,
          paymentReference: pr.paymentReference,
          paymentNote: pr.paymentNote,
          status: pr.status,
          adminNote: pr.status === 'rejected' ? pr.adminNote : '',
          reviewedAt: pr.reviewedAt,
          createdAt: pr.createdAt,
        })),
        plans: [
          {
            ...PLAN_CATALOG.free,
            maxLoyaltyCards: settings.freePlanMaxCards,
            stampLimit: settings.freePlanMaxStamps,
          },
          {
            ...PLAN_CATALOG.three_month,
            priceInr: settings.threeMonthPriceInr,
          },
          {
            ...PLAN_CATALOG.twelve_month,
            priceInr: settings.twelveMonthPriceInr,
          },
        ],
        upiId: settings.upiId,
        paymentInstructions: settings.paymentInstructions,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Business owner submits a Premium Upgrade Request (verified & activated by Admin)
billingRouter.post(
  '/request-premium',
  requireRole('owner'),
  validateBody(
    z.object({
      plan: z.enum(['three_month', 'twelve_month']),
      paymentReference: z.string().trim().min(4, 'Enter your payment UTR / Transaction ID').max(120),
      paymentNote: z.string().trim().max(400).optional().default(''),
    }),
  ),
  async (req, res, next) => {
    try {
      const businessId = req.business!._id;
      const existingPending = await PremiumRequest.findOne({ businessId, status: 'pending' });
      if (existingPending) {
        throw new ConflictError(
          'You already have a pending premium upgrade request awaiting admin verification.',
        );
      }

      const settings = await billingService.ensureSettings();
      const amountInr =
        req.body.plan === 'twelve_month'
          ? settings.twelveMonthPriceInr
          : settings.threeMonthPriceInr;

      const request = await PremiumRequest.create({
        businessId,
        ownerUserId: req.user!._id,
        plan: req.body.plan,
        amountInr,
        paymentReference: req.body.paymentReference,
        paymentNote: req.body.paymentNote,
        status: 'pending',
      });

      await AuditLog.create({
        businessId,
        actorUserId: req.user!._id,
        action: 'premium.request.submitted',
        resourceType: 'PremiumRequest',
        resourceId: request._id.toString(),
        metadata: { plan: req.body.plan, amountInr, paymentReference: req.body.paymentReference },
      });

      await Notification.create({
        businessId,
        recipientType: 'owner',
        category: 'billing',
        title: 'Premium request submitted',
        body: `Your ${req.body.plan === 'twelve_month' ? '12-Month' : '3-Month'} Premium request (₹${amountInr}) is awaiting admin verification.`,
        linkUrl: '/dashboard/billing',
      });

      res.status(201).json({ success: true, data: request });
    } catch (err) {
      next(err);
    }
  },
);
