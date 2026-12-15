import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { Payment } from '../models/index.js';
import { requireAuth, requireRole, requireTenantAccess } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { billingService, PLAN_CATALOG } from '../services/billingService.js';
import { env } from '../config/env.js';
import { UnauthorizedError } from '../utils/errors.js';

export const billingRouter = Router();

// Public configurable pricing catalog
billingRouter.get('/plans', (_req, res) => {
  res.json({
    success: true,
    data: {
      plans: Object.values(PLAN_CATALOG),
      paymentDriver: env.paymentDriver,
    },
  });
});

// Payment gateway webhook with HMAC signature verification
billingRouter.post('/webhook', async (req, res, next) => {
  try {
    const signature = req.headers['x-webhook-signature'] as string | undefined;
    const secret = env.stripeWebhookSecret || env.qrSigningSecret;
    const rawPayload = JSON.stringify(req.body);
    const expected = crypto.createHmac('sha256', secret).update(rawPayload).digest('hex');

    if (!signature || signature !== expected) {
      throw new UnauthorizedError('Invalid payment webhook signature');
    }

    const event = req.body as {
      type?: string;
      businessId?: string;
      plan?: 'starter' | 'unlimited';
      billingCycle?: 'monthly' | 'annual';
      paymentId?: string;
    };

    if (event.type === 'invoice.paid' && event.businessId && event.plan) {
      await billingService.changePlan(
        event.businessId as unknown as import('mongoose').Types.ObjectId,
        event.plan,
        event.billingCycle ?? 'monthly',
        event.paymentId,
      );
    }

    res.json({ success: true, received: true });
  } catch (err) {
    next(err);
  }
});

billingRouter.use(requireAuth, requireTenantAccess);

billingRouter.get('/status', async (req, res, next) => {
  try {
    const [subscription, payments] = await Promise.all([
      billingService.ensureSubscription(req.business!._id),
      Payment.find({ businessId: req.business!._id }).sort({ createdAt: -1 }).limit(50),
    ]);
    res.json({
      success: true,
      data: {
        subscription,
        payments,
        plans: Object.values(PLAN_CATALOG),
        paymentDriver: env.paymentDriver,
      },
    });
  } catch (err) {
    next(err);
  }
});

billingRouter.post(
  '/subscribe',
  requireRole('owner'),
  validateBody(
    z.object({
      plan: z.enum(['starter', 'unlimited']),
      billingCycle: z.enum(['monthly', 'annual']).default('monthly'),
    }),
  ),
  async (req, res, next) => {
    try {
      const result = await billingService.changePlan(
        req.business!._id,
        req.body.plan,
        req.body.billingCycle,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

billingRouter.post('/cancel', requireRole('owner'), async (req, res, next) => {
  try {
    const sub = await billingService.ensureSubscription(req.business!._id);
    sub.cancelAtPeriodEnd = true;
    sub.status = 'canceled';
    await sub.save();
    res.json({ success: true, data: sub });
  } catch (err) {
    next(err);
  }
});
