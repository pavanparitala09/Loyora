import type { Types } from 'mongoose';
import { Payment, Subscription, type ISubscription } from '../models/index.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

export const PLAN_CATALOG = {
  free: {
    id: 'free',
    name: 'Free Trial Allowance',
    monthlyCents: 0,
    annualCents: 0,
    stampLimit: env.pricing.freeStampLimit,
    maxLocations: 1,
    maxStaff: 2,
  },
  starter: {
    id: 'starter',
    name: 'Starter',
    monthlyCents: env.pricing.starterMonthlyCents,
    annualCents: env.pricing.starterAnnualCents,
    stampLimit: 1500,
    maxLocations: 2,
    maxStaff: 5,
  },
  unlimited: {
    id: 'unlimited',
    name: 'Unlimited',
    monthlyCents: env.pricing.unlimitedMonthlyCents,
    annualCents: env.pricing.unlimitedAnnualCents,
    stampLimit: null as number | null,
    maxLocations: null as number | null,
    maxStaff: null as number | null,
  },
} as const;

export const billingService = {
  async ensureSubscription(businessId: Types.ObjectId): Promise<ISubscription> {
    let sub = await Subscription.findOne({ businessId });
    if (!sub) {
      sub = await Subscription.create({
        businessId,
        plan: 'free',
        status: 'active',
        freeStampAllowance: env.pricing.freeStampLimit,
        freeStampsUsed: 0,
      });
    }
    return sub;
  },

  /**
   * Atomically consumes `units` from the business's stamp allowance.
   * Existing customer cards are NEVER disabled or deleted if allowance runs out.
   */
  async consumeStampAllowance(businessId: Types.ObjectId, units = 1): Promise<ISubscription> {
    const sub = await this.ensureSubscription(businessId);

    // Reset monthly stamp counter if >30 days since reset
    const now = new Date();
    if (now.getTime() - sub.monthlyStampResetAt.getTime() > 30 * 24 * 60 * 60 * 1000) {
      sub.monthlyStampCount = 0;
      sub.monthlyStampResetAt = now;
      await sub.save();
    }

    if (sub.plan === 'unlimited' && sub.status === 'active') {
      const updated = await Subscription.findOneAndUpdate(
        { _id: sub._id },
        { $inc: { monthlyStampCount: units } },
        { new: true },
      );
      return updated!;
    }

    if (sub.plan === 'starter' && sub.status === 'active') {
      const limit = PLAN_CATALOG.starter.stampLimit;
      const updated = await Subscription.findOneAndUpdate(
        { _id: sub._id, monthlyStampCount: { $lte: limit - units } },
        { $inc: { monthlyStampCount: units } },
        { new: true },
      );
      if (!updated) {
        throw new AppError(
          402,
          'Starter monthly stamp limit reached. Upgrade to Unlimited to continue issuing stamps.',
          'PLAN_LIMIT_EXCEEDED',
        );
      }
      return updated;
    }

    // Free plan (or canceled/past_due falling back to remaining free allowance if any)
    const updated = await Subscription.findOneAndUpdate(
      {
        _id: sub._id,
        $expr: { $lte: [{ $add: ['$freeStampsUsed', units] }, '$freeStampAllowance'] },
      },
      {
        $inc: { freeStampsUsed: units, monthlyStampCount: units },
      },
      { new: true },
    );

    if (!updated) {
      await Subscription.updateOne(
        { _id: sub._id, plan: 'free' },
        { $set: { status: 'trial_exhausted' } },
      );
      throw new AppError(
        402,
        `Free ${sub.freeStampAllowance}-stamp allowance exhausted. Upgrade to Starter or Unlimited to issue more stamps (your existing customer data remains safe).`,
        'ALLOWANCE_EXCEEDED',
      );
    }

    return updated;
  },

  async changePlan(
    businessId: Types.ObjectId,
    plan: 'starter' | 'unlimited',
    billingCycle: 'monthly' | 'annual',
    providerPaymentId?: string,
  ) {
    const sub = await this.ensureSubscription(businessId);
    const catalog = PLAN_CATALOG[plan];
    const amountCents =
      billingCycle === 'annual' ? catalog.annualCents : catalog.monthlyCents;

    const now = new Date();
    const periodMs = (billingCycle === 'annual' ? 365 : 30) * 24 * 60 * 60 * 1000;

    sub.plan = plan;
    sub.billingCycle = billingCycle;
    sub.status = 'active';
    sub.cancelAtPeriodEnd = false;
    sub.currentPeriodStart = now;
    sub.currentPeriodEnd = new Date(now.getTime() + periodMs);
    await sub.save();

    const payment = await Payment.create({
      businessId,
      subscriptionId: sub._id,
      amountCents,
      currency: 'USD',
      plan,
      billingCycle,
      status: 'succeeded',
      provider: env.paymentDriver,
      externalPaymentId:
        providerPaymentId ?? `sbx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      paidAt: now,
    });

    return { subscription: sub, payment };
  },
};
