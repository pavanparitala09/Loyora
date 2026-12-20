import crypto from 'node:crypto';
import type { ClientSession, Types } from 'mongoose';
import {
  Business,
  LoyaltyProgram,
  Payment,
  PlatformSettings,
  StampTransaction,
  Subscription,
  type ISubscription,
  type SubscriptionPlanId,
} from '../models/index.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import { runInTransaction } from '../utils/transaction.js';

const CARD_RESERVATION_TTL_MS = 30_000;

export const PLAN_CATALOG = {
  free: {
    id: 'free',
    name: 'Free Plan',
    priceInr: 0,
    durationMonths: null as number | null,
    monthlyCents: 0,
    annualCents: 0,
    maxLoyaltyCards: 1 as number | null,
    stampLimit: env.pricing.freeStampLimit,
    description: '1 loyalty card & up to 100 cumulative stamps across your business account.',
  },
  three_month: {
    id: 'three_month',
    name: '3-Month Premium',
    priceInr: env.pricing.threeMonthPriceInr,
    durationMonths: 3,
    monthlyCents: env.pricing.threeMonthPriceInr * 100,
    annualCents: env.pricing.threeMonthPriceInr * 100,
    maxLoyaltyCards: null as number | null,
    stampLimit: null as number | null,
    description: 'Unlimited loyalty cards and unlimited stamps for 3 calendar months.',
  },
  twelve_month: {
    id: 'twelve_month',
    name: '12-Month Premium',
    priceInr: env.pricing.twelveMonthPriceInr,
    durationMonths: 12,
    monthlyCents: env.pricing.twelveMonthPriceInr * 100,
    annualCents: env.pricing.twelveMonthPriceInr * 100,
    maxLoyaltyCards: null as number | null,
    stampLimit: null as number | null,
    description: 'Unlimited loyalty cards and unlimited stamps for 12 calendar months (Best Value).',
  },
} as const;

export function isPremiumPlanActive(sub: ISubscription, now = new Date()): boolean {
  const isPaid =
    sub.plan === 'three_month' ||
    sub.plan === 'twelve_month' ||
    sub.plan === 'starter' ||
    sub.plan === 'unlimited';
  return isPaid && sub.status === 'active' && new Date(sub.currentPeriodEnd).getTime() > now.getTime();
}

function addCalendarMonths(base: Date, months: number): Date {
  const next = new Date(base.getTime());
  next.setMonth(next.getMonth() + months);
  return next;
}

export const billingService = {
  async ensureSettings(session?: ClientSession) {
    let settings = await PlatformSettings.findOne({ key: 'global' }).session(session ?? null);
    if (!settings) {
      const [created] = await PlatformSettings.create(
        [
          {
            key: 'global',
            platformName: 'Loyora',
            supportEmail: env.adminEmail,
            freePlanMaxCards: env.pricing.freeMaxCards,
            freePlanMaxStamps: env.pricing.freeStampLimit,
            threeMonthPriceInr: env.pricing.threeMonthPriceInr,
            twelveMonthPriceInr: env.pricing.twelveMonthPriceInr,
          },
        ],
        session ? { session } : undefined,
      ).catch(async (err: { code?: number }) => {
        if (err?.code === 11000) {
          const existing = await PlatformSettings.findOne({ key: 'global' }).session(
            session ?? null,
          );
          if (existing) return [existing];
        }
        throw err;
      });
      settings = created;
    }
    return settings;
  },

  async ensureSubscription(
    businessId: Types.ObjectId,
    session?: ClientSession,
  ): Promise<ISubscription> {
    const settings = await this.ensureSettings(session);
    let sub = await Subscription.findOne({ businessId }).session(session ?? null);
    if (!sub) {
      const [created] = await Subscription.create(
        [
          {
            businessId,
            plan: 'free',
            billingCycle: 'free',
            status: 'active',
            maxLoyaltyCards: settings.freePlanMaxCards,
            freeStampAllowance: settings.freePlanMaxStamps,
            freeStampsUsed: 0,
            pendingCardCreations: 0,
            pendingCardReservations: [],
          },
        ],
        session ? { session } : undefined,
      );
      return created;
    }

    // Automatically expire paid plans whose period ended
    const isPaid =
      sub.plan === 'three_month' ||
      sub.plan === 'twelve_month' ||
      sub.plan === 'starter' ||
      sub.plan === 'unlimited';
    if (isPaid && sub.status === 'active' && new Date(sub.currentPeriodEnd).getTime() <= Date.now()) {
      sub.status = 'expired';
      sub.maxLoyaltyCards = settings.freePlanMaxCards;
      sub.freeStampAllowance = settings.freePlanMaxStamps;
      await sub.save(session ? { session } : undefined);
    }

    return sub;
  },

  async getCumulativeStampsCount(
    businessId: Types.ObjectId,
    session?: ClientSession,
  ): Promise<number> {
    const pipeline = [
      { $match: { businessId, delta: { $gt: 0 } } },
      { $group: { _id: null, total: { $sum: '$delta' } } },
    ];
    const query = StampTransaction.aggregate(pipeline);
    if (session) query.session(session);
    const agg = await query;
    return agg[0]?.total ?? 0;
  },

  /**
   * Enforces the Free Plan rule: maximum freePlanMaxCards loyalty cards on Free or expired accounts.
   * Always reads current PlatformSettings rather than stale copied subscription limits.
   */
  async assertCanCreateLoyaltyCard(
    businessId: Types.ObjectId,
    session?: ClientSession,
  ): Promise<void> {
    const business = await Business.findById(businessId).session(session ?? null);
    if (business?.status === 'suspended') {
      throw new AppError(
        403,
        `Your business account is suspended (${business.suspendedReason || 'contact admin'}).`,
        'BUSINESS_SUSPENDED',
      );
    }

    const [sub, settings] = await Promise.all([
      this.ensureSubscription(businessId, session),
      this.ensureSettings(session),
    ]);
    if (isPremiumPlanActive(sub)) return;

    const existingPrograms = await LoyaltyProgram.countDocuments({ businessId }).session(
      session ?? null,
    );
    const limit = settings.freePlanMaxCards;
    if (existingPrograms >= limit) {
      throw new AppError(
        402,
        `Free plan allows maximum ${limit} loyalty card. Upgrade to 3-Month (₹${settings.threeMonthPriceInr}) or 12-Month (₹${settings.twelveMonthPriceInr}) Premium for unlimited cards.`,
        'PLAN_CARD_LIMIT_EXCEEDED',
      );
    }
  },

  /**
   * Transactionally locks the business subscription document, verifies
   * existingPrograms + active (non-expired) pending reservations < freePlanMaxCards,
   * and returns so the caller can insert the LoyaltyProgram in the same ACID session.
   */
  async assertAndLockCardCreationSlot(
    businessId: Types.ObjectId,
    session: ClientSession,
  ): Promise<void> {
    const business = await Business.findById(businessId).session(session);
    if (business?.status === 'suspended') {
      throw new AppError(
        403,
        `Your business account is suspended (${business.suspendedReason || 'contact admin'}).`,
        'BUSINESS_SUSPENDED',
      );
    }

    const now = new Date();
    const ensured = await this.ensureSubscription(businessId, session);
    // Serialize concurrent program creations per business via Subscription write lock
    const locked = await Subscription.findOneAndUpdate(
      { _id: ensured._id },
      { $set: { updatedAt: now } },
      { new: true, session },
    );
    const sub = locked ?? ensured;
    if (isPremiumPlanActive(sub, now)) return;

    const settings = await this.ensureSettings(session);
    const activeReservations = (sub.pendingCardReservations ?? []).filter(
      (r) => new Date(r.expiresAt).getTime() > now.getTime(),
    );
    if (
      activeReservations.length !== (sub.pendingCardReservations ?? []).length ||
      sub.pendingCardCreations !== activeReservations.length
    ) {
      await Subscription.updateOne(
        { _id: sub._id },
        {
          $set: {
            pendingCardReservations: activeReservations,
            pendingCardCreations: activeReservations.length,
          },
        },
        { session },
      );
    }

    const existingPrograms = await LoyaltyProgram.countDocuments({ businessId }).session(session);
    const limit = settings.freePlanMaxCards;
    if (existingPrograms + activeReservations.length >= limit) {
      throw new AppError(
        402,
        `Free plan allows maximum ${limit} loyalty card. Upgrade to 3-Month (₹${settings.threeMonthPriceInr}) or 12-Month (₹${settings.twelveMonthPriceInr}) Premium for unlimited cards.`,
        'PLAN_CARD_LIMIT_EXCEEDED',
      );
    }
  },

  /**
   * CR-11: Atomically reserves an expiring loyalty program creation slot on Free/expired plans
   * inside a MongoDB transaction so counting, expiry pruning, and reservation are serialized
   * and stale counts or crashed releases can never permanently grant extra slots or deadlock.
   */
  async reserveLoyaltyCardSlot(businessId: Types.ObjectId): Promise<{
    reserved: boolean;
    subscriptionId?: Types.ObjectId;
    token?: string;
  }> {
    return runInTransaction(async (session) => {
      const business = await Business.findById(businessId).session(session);
      if (business?.status === 'suspended') {
        throw new AppError(
          403,
          `Your business account is suspended (${business.suspendedReason || 'contact admin'}).`,
          'BUSINESS_SUSPENDED',
        );
      }

      const now = new Date();
      const ensured = await this.ensureSubscription(businessId, session);
      const locked = await Subscription.findOneAndUpdate(
        { _id: ensured._id },
        { $set: { updatedAt: now } },
        { new: true, session },
      );
      const sub = locked ?? ensured;
      if (isPremiumPlanActive(sub, now)) {
        return { reserved: false };
      }

      const settings = await this.ensureSettings(session);
      const activeReservations = (sub.pendingCardReservations ?? []).filter(
        (r) => new Date(r.expiresAt).getTime() > now.getTime(),
      );
      const existingPrograms = await LoyaltyProgram.countDocuments({ businessId }).session(session);
      const limit = settings.freePlanMaxCards;

      if (existingPrograms + activeReservations.length >= limit) {
        if (
          activeReservations.length !== (sub.pendingCardReservations ?? []).length ||
          sub.pendingCardCreations !== activeReservations.length
        ) {
          await Subscription.updateOne(
            { _id: sub._id },
            {
              $set: {
                pendingCardReservations: activeReservations,
                pendingCardCreations: activeReservations.length,
              },
            },
            { session },
          );
        }
        throw new AppError(
          402,
          `Free plan allows maximum ${limit} loyalty card. Upgrade to 3-Month (₹${settings.threeMonthPriceInr}) or 12-Month (₹${settings.twelveMonthPriceInr}) Premium for unlimited cards.`,
          'PLAN_CARD_LIMIT_EXCEEDED',
        );
      }

      const token = crypto.randomBytes(8).toString('hex');
      const nextReservations = [
        ...activeReservations,
        { token, expiresAt: new Date(now.getTime() + CARD_RESERVATION_TTL_MS) },
      ];
      await Subscription.updateOne(
        { _id: sub._id },
        {
          $set: {
            pendingCardReservations: nextReservations,
            pendingCardCreations: nextReservations.length,
          },
        },
        { session },
      );

      return { reserved: true, subscriptionId: sub._id, token };
    });
  },

  async releaseLoyaltyCardSlot(subscriptionId?: Types.ObjectId, token?: string): Promise<void> {
    if (!subscriptionId) return;
    const now = new Date();
    if (token) {
      await Subscription.updateOne(
        { _id: subscriptionId },
        [
          {
            $set: {
              pendingCardReservations: {
                $filter: {
                  input: { $ifNull: ['$pendingCardReservations', []] },
                  as: 'r',
                  cond: {
                    $and: [
                      { $ne: ['$$r.token', token] },
                      { $gt: ['$$r.expiresAt', now] },
                    ],
                  },
                },
              },
            },
          },
          {
            $set: {
              pendingCardCreations: { $size: '$pendingCardReservations' },
            },
          },
        ],
      ).catch(() => {});
      return;
    }

    // Backwards-compatible release when no token is provided: prune expired, drop one if present, never underflow
    await Subscription.updateOne(
      { _id: subscriptionId, pendingCardCreations: { $gt: 0 } },
      [
        {
          $set: {
            _activeReservations: {
              $filter: {
                input: { $ifNull: ['$pendingCardReservations', []] },
                as: 'r',
                cond: { $gt: ['$$r.expiresAt', now] },
              },
            },
          },
        },
        {
          $set: {
            pendingCardReservations: {
              $cond: [
                { $gt: [{ $size: '$_activeReservations' }, 1] },
                { $slice: ['$_activeReservations', 1, { $size: '$_activeReservations' }] },
                [],
              ],
            },
          },
        },
        {
          $set: {
            pendingCardCreations: { $size: '$pendingCardReservations' },
          },
        },
        { $unset: '_activeReservations' },
      ],
    ).catch(() => {});
  },

  /**
   * Critical Free-Plan Stamp Rule:
   * - Active 3-Month (₹999) or 12-Month (₹2,999) Premium: UNLIMITED stamps.
   * - Free plan (or expired premium): maximum 100 cumulative stamps across the entire business account.
   * Supports optional MongoDB ClientSession for ACID atomicity with card & transaction writes (CR-10).
   */
  async consumeStampAllowance(
    businessId: Types.ObjectId,
    units = 1,
    session?: ClientSession,
  ): Promise<ISubscription> {
    const business = await Business.findById(businessId).session(session ?? null);
    if (business?.status === 'suspended') {
      throw new AppError(
        403,
        'Business account is suspended. Contact platform support to reactivate.',
        'BUSINESS_SUSPENDED',
      );
    }

    const sub = await this.ensureSubscription(businessId, session);

    if (isPremiumPlanActive(sub)) {
      const updated = await Subscription.findOneAndUpdate(
        { _id: sub._id },
        { $inc: { monthlyStampCount: units } },
        { new: true, ...(session ? { session } : {}) },
      );
      return updated!;
    }

    // Free plan or expired premium: enforce current configured cumulative stamp cap atomically
    const [actualCumulative, settings] = await Promise.all([
      this.getCumulativeStampsCount(businessId, session),
      this.ensureSettings(session),
    ]);
    const limit = settings.freePlanMaxStamps;

    // Sync freeStampsUsed upwards first if actual cumulative transactions exceed stored counter
    if (actualCumulative > sub.freeStampsUsed) {
      await Subscription.updateOne(
        { _id: sub._id, freeStampsUsed: { $lt: actualCumulative } },
        { $set: { freeStampsUsed: actualCumulative } },
        session ? { session } : undefined,
      );
    }

    // Atomic conditional increment: prevents concurrent requests from exceeding the cap
    const maxAllowedBefore = limit - units;
    const updated = await Subscription.findOneAndUpdate(
      {
        _id: sub._id,
        freeStampsUsed: { $lte: maxAllowedBefore },
      },
      {
        $inc: { freeStampsUsed: units, monthlyStampCount: units },
        $set: { freeStampAllowance: limit },
      },
      { new: true, ...(session ? { session } : {}) },
    );

    if (!updated) {
      if (!session) {
        const latest = await Subscription.findById(sub._id);
        const currentUsed = Math.max(latest?.freeStampsUsed ?? 0, actualCumulative);
        await Subscription.updateOne(
          { _id: sub._id, status: { $ne: 'expired' } },
          {
            $set: {
              status: 'trial_exhausted',
              freeStampsUsed: currentUsed,
              freeStampAllowance: limit,
            },
          },
        );
      }
      throw new AppError(
        402,
        `Free plan limit of ${limit} cumulative stamps reached. Upgrade to 3-Month (₹${settings.threeMonthPriceInr}) or 12-Month (₹${settings.twelveMonthPriceInr}) Premium to keep issuing stamps (your customer data remains safe).`,
        'ALLOWANCE_EXCEEDED',
      );
    }

    return updated;
  },

  async activateVerifiedPremium(params: {
    businessId: Types.ObjectId;
    plan: 'three_month' | 'twelve_month';
    paymentReference: string;
    amountInrOverride?: number;
    adminNote?: string;
    proofStorageKey?: string;
    proofFileName?: string;
    proofMimeType?: string;
    proofSizeBytes?: number;
    premiumRequestId?: Types.ObjectId;
    verifiedByUserId: Types.ObjectId;
    session?: ClientSession;
  }) {
    const execute = async (session: ClientSession) => {
      const {
        businessId,
        plan,
        paymentReference,
        amountInrOverride,
        adminNote = '',
        proofStorageKey = '',
        proofFileName = '',
        proofMimeType = '',
        proofSizeBytes = 0,
        premiumRequestId,
        verifiedByUserId,
      } = params;

      const now = new Date();
      const [ensured, settings] = await Promise.all([
        this.ensureSubscription(businessId, session),
        this.ensureSettings(session),
      ]);
      // Serialize concurrent premium activations per business via Subscription write lock
      const locked = await Subscription.findOneAndUpdate(
        { _id: ensured._id },
        { $set: { updatedAt: now } },
        { new: true, session },
      );
      const sub = locked ?? ensured;

      const months = plan === 'twelve_month' ? 12 : 3;
      const amountInr =
        typeof amountInrOverride === 'number' && amountInrOverride > 0
          ? amountInrOverride
          : plan === 'twelve_month'
            ? settings.twelveMonthPriceInr
            : settings.threeMonthPriceInr;

      const wasAlreadyPremium = isPremiumPlanActive(sub, now);
      const startBase = wasAlreadyPremium ? new Date(sub.currentPeriodEnd) : now;
      const newEnd = addCalendarMonths(startBase, months);

      sub.history = [
        ...(sub.history ?? []),
        {
          plan: sub.plan as SubscriptionPlanId,
          status: sub.status,
          startedAt: sub.currentPeriodStart,
          endedAt: now,
          amountInr: 0,
          note: `Replaced by ${plan} activation`,
        },
      ];

      sub.plan = plan;
      sub.billingCycle = plan;
      sub.status = 'active';
      sub.maxLoyaltyCards = null;
      sub.currentPeriodStart = wasAlreadyPremium ? sub.currentPeriodStart : now;
      sub.currentPeriodEnd = newEnd;
      sub.cancelAtPeriodEnd = false;
      await sub.save({ session });

      const [payment] = await Payment.create(
        [
          {
            businessId,
            subscriptionId: sub._id,
            premiumRequestId,
            amountCents: amountInr * 100,
            amountInr,
            currency: 'INR',
            plan,
            billingCycle: plan,
            status: 'succeeded',
            provider: 'manual_verified',
            externalPaymentId: `VER-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
            paymentReference,
            adminNote,
            proofStorageKey,
            proofFileName,
            proofMimeType,
            proofSizeBytes,
            verifiedByUserId,
            verifiedAt: now,
            approvedAt: now,
            paidAt: now,
          },
        ],
        { session },
      );

      return { subscription: sub, payment };
    };

    if (params.session) {
      return execute(params.session);
    }
    return runInTransaction(execute);
  },

  async changePlan(
    businessId: Types.ObjectId,
    plan: 'three_month' | 'twelve_month' | 'starter' | 'unlimited',
    _billingCycle?: string,
    externalPaymentId?: string,
  ) {
    const normalizedPlan: 'three_month' | 'twelve_month' =
      plan === 'twelve_month' || plan === 'unlimited' ? 'twelve_month' : 'three_month';
    const dummyAdminId = businessId;
    return this.activateVerifiedPremium({
      businessId,
      plan: normalizedPlan,
      paymentReference: externalPaymentId || 'WEBHOOK-VERIFIED',
      verifiedByUserId: dummyAdminId,
    });
  },
};
