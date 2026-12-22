import { Router } from 'express';
import { z } from 'zod';
import {
  AuditLog,
  Business,
  Customer,
  EventCheckin,
  Feedback,
  Location,
  LoyaltyCard,
  LoyaltyProgram,
  Message,
  Notification,
  PointTransaction,
  Referral,
  RewardRedemption,
  StampTransaction,
  Visit,
  type ICustomer,
} from '../models/index.js';
import { requireAuth, requireRole, requireTenantAccess } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { billingService } from '../services/billingService.js';
import { randomToken } from '../utils/crypto.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';
import { runInTransaction } from '../utils/transaction.js';

export const customersRouter = Router();

const publicJoinSchema = z
  .object({
    firstName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
    whatsapp: z
      .string()
      .trim()
      .regex(/^\d{10}$/, 'Enter a valid 10-digit WhatsApp number'),
    email: z.string().trim().email('Enter a valid email address').max(120).toLowerCase().optional().or(z.literal('')),
    birthdayMonth: z.number().int().min(1).max(12).optional(),
    birthdayDay: z.number().int().min(1).max(31).optional(),
    privacyConsent: z.literal(true),
    programId: z.string().optional(),
    locationSlug: z.string().optional(),
    referralCode: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.birthdayMonth && data.birthdayDay) {
      const maxDay =
        data.birthdayMonth === 2
          ? 29
          : [4, 6, 9, 11].includes(data.birthdayMonth)
            ? 30
            : 31;
      if (data.birthdayDay > maxDay) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['birthdayDay'],
          message: `Selected month has at most ${maxDay} days`,
        });
      }
    }
  });

// Public business metadata for joining page
customersRouter.get('/public/business/:businessSlug', async (req, res, next) => {
  try {
    const business = await Business.findOne({ slug: req.params.businessSlug, isActive: true });
    if (!business) throw new NotFoundError('Business not found');

    const programs = await LoyaltyProgram.find({ businessId: business._id, isActive: true }).sort({
      isDefault: -1,
    });
    const locations = await Location.find({ businessId: business._id, isActive: true });

    res.json({
      success: true,
      data: {
        business: {
          id: business._id,
          name: business.name,
          slug: business.slug,
          category: business.category,
          logoUrl: business.logoUrl,
          googleReviewUrl: business.googleReviewUrl,
          googleReviewThresholdVisits: business.googleReviewThresholdVisits,
        },
        programs,
        locations,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Public guest onboarding (no user account required)
customersRouter.post(
  '/public/join/:businessSlug',
  validateBody(publicJoinSchema),
  async (req, res, next) => {
    try {
      const business = await Business.findOne({ slug: req.params.businessSlug, isActive: true });
      if (!business) throw new NotFoundError('Business not found');

      const body = req.body as z.infer<typeof publicJoinSchema>;
      const program = body.programId
        ? await LoyaltyProgram.findOne({ _id: body.programId, businessId: business._id, isActive: true })
        : await LoyaltyProgram.findOne({ businessId: business._id, isActive: true }).sort({
            isDefault: -1,
          });
      if (!program) throw new NotFoundError('No active loyalty program configured');

      const location = body.locationSlug
        ? await Location.findOne({ businessId: business._id, slug: body.locationSlug })
        : await Location.findOne({ businessId: business._id, isPrimary: true });

      let referrer: ICustomer | null = null;
      if (body.referralCode) {
        referrer = await Customer.findOne({
          businessId: business._id,
          referralCode: body.referralCode,
          status: 'active',
        });
      }

      const customer = await Customer.create({
        businessId: business._id,
        firstName: body.firstName,
        email: body.email || undefined,
        whatsapp: body.whatsapp || undefined,
        birthdayMonth: body.birthdayMonth,
        birthdayDay: body.birthdayDay,
        privacyConsentAt: new Date(),
        referralCode: `REF-${randomToken(4).toUpperCase()}`,
        referredByCustomerId: referrer?._id,
      });

      if (referrer) {
        await Referral.create({
          businessId: business._id,
          referrerCustomerId: referrer._id,
          referredCustomerId: customer._id,
          referralCodeUsed: body.referralCode!,
          status: 'pending',
        });
      }

      const now = new Date();
      const card = await LoyaltyCard.create({
        businessId: business._id,
        locationId: location?._id,
        programId: program._id,
        customerId: customer._id,
        cardType: program.cardType,
        publicToken: randomToken(16),
        serialNumber: `FV-${randomToken(6).toUpperCase()}`,
        currentTierId: program.levelsConfig?.tiers?.[0]?.id,
        currentTierName: program.levelsConfig?.tiers?.[0]?.name,
        membershipVisitsRemaining:
          program.cardType === 'membership'
            ? program.membershipConfig?.allowanceVisits ?? 8
            : 0,
        membershipPeriodStart: program.cardType === 'membership' ? now : undefined,
        membershipPeriodEnd:
          program.cardType === 'membership'
            ? new Date(
                now.getTime() +
                  ((program.membershipConfig?.cadence === 'weekly' ? 7 : 30) *
                    24 *
                    60 *
                    60 *
                    1000),
              )
            : undefined,
        visitPackRemaining:
          program.cardType === 'visit_pack' ? program.visitPackConfig?.packSize ?? 10 : 0,
        visitPackExpiresAt:
          program.cardType === 'visit_pack'
            ? new Date(
                now.getTime() +
                  (program.visitPackConfig?.validityDays ?? 180) * 24 * 60 * 60 * 1000,
              )
            : undefined,
        couponExpiresAt:
          program.cardType === 'coupon'
            ? new Date(
                now.getTime() + (program.couponConfig?.validityDays ?? 30) * 24 * 60 * 60 * 1000,
              )
            : undefined,
      });

      res.status(201).json({
        success: true,
        data: {
          customer,
          card,
          publicCardUrl: `/card/${card.publicToken}`,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

// Public guest card state + history
customersRouter.get('/public/card/:publicToken', async (req, res, next) => {
  try {
    const card = await LoyaltyCard.findOne({
      publicToken: req.params.publicToken,
      status: { $ne: 'deleted' },
    });
    if (!card) throw new NotFoundError('Loyalty card not found');

    const [business, program, customer, stamps, points, redemptions, referrals] = await Promise.all([
      Business.findById(card.businessId),
      LoyaltyProgram.findById(card.programId),
      Customer.findById(card.customerId),
      StampTransaction.find({ cardId: card._id }).sort({ createdAt: -1 }).limit(20),
      PointTransaction.find({ cardId: card._id }).sort({ createdAt: -1 }).limit(20),
      RewardRedemption.find({ cardId: card._id }).sort({ createdAt: -1 }).limit(20),
      Referral.find({ businessId: card.businessId, referrerCustomerId: card.customerId })
        .populate('referredCustomerId', 'firstName totalVisits createdAt')
        .sort({ createdAt: -1 }),
    ]);

    const invitedFriends = referrals.map((ref) => {
      const friend = ref.referredCustomerId as unknown as {
        _id?: { toString: () => string };
        firstName?: string;
        totalVisits?: number;
        createdAt?: Date;
      } | null;
      const visits = friend?.totalVisits ?? 0;
      const hasVisited = visits > 0 || ref.status === 'rewarded' || ref.status === 'qualified';
      return {
        id: ref._id.toString(),
        firstName: friend?.firstName ?? 'Friend',
        status: ref.status,
        hasVisited,
        totalVisits: visits,
        joinedAt: ref.createdAt,
        qualifiedAt: ref.qualifiedAt,
      };
    });

    const visitedCount = invitedFriends.filter((f) => f.hasVisited).length;
    const totalJoined = invitedFriends.length;
    const pendingVisitCount = totalJoined - visitedCount;

    res.json({
      success: true,
      data: {
        card,
        business: business
          ? {
              id: business._id,
              name: business.name,
              slug: business.slug,
              googleReviewUrl: business.googleReviewUrl,
              googleReviewThresholdVisits: business.googleReviewThresholdVisits,
            }
          : null,
        program,
        customer,
        referrals: {
          totalJoined,
          visitedCount,
          pendingVisitCount,
          invitedFriends,
        },
        history: { stamps, points, redemptions },
      },
    });
  } catch (err) {
    next(err);
  }
});

// Guest self-service card deletion request
customersRouter.post('/public/card/:publicToken/delete-request', async (req, res, next) => {
  try {
    const card = await LoyaltyCard.findOne({ publicToken: req.params.publicToken });
    if (!card) throw new NotFoundError('Loyalty card not found');

    card.status = 'deleted';
    await card.save();
    await Customer.updateOne(
      { _id: card.customerId },
      { $set: { status: 'deletion_requested' } },
    );

    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// Authenticated merchant endpoints (tenant isolated)
customersRouter.use(requireAuth, requireTenantAccess);

customersRouter.get('/', async (req, res, next) => {
  try {
    const search = (req.query.search as string | undefined)?.trim();
    const segment = req.query.segment as string | undefined;
    const page = Math.max(1, Number.parseInt((req.query.page as string) ?? '1', 10));
    const limit = Math.min(100, Math.max(1, Number.parseInt((req.query.limit as string) ?? '20', 10)));

    const filter: Record<string, unknown> = {
      businessId: req.business!._id,
      status: { $ne: 'deleted' },
    };
    if (segment && segment !== 'all') filter.segment = segment;
    if (search) {
      filter.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { whatsapp: { $regex: search, $options: 'i' } },
      ];
    }

    const [items, total] = await Promise.all([
      Customer.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Customer.countDocuments(filter),
    ]);

    const customerIds = items.map((c) => c._id);
    const cards = await LoyaltyCard.find({
      businessId: req.business!._id,
      customerId: { $in: customerIds },
      status: { $ne: 'deleted' },
    });
    const cardMap = new Map<string, (typeof cards)[number][]>();
    for (const card of cards) {
      const key = card.customerId.toString();
      cardMap.set(key, [...(cardMap.get(key) ?? []), card]);
    }

    res.json({
      success: true,
      data: {
        items: items.map((c) => ({
          ...c.toObject(),
          cards: cardMap.get(c._id.toString()) ?? [],
        })),
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      },
    });
  } catch (err) {
    next(err);
  }
});

customersRouter.get('/:id', async (req, res, next) => {
  try {
    const customer = await Customer.findOne({
      _id: req.params.id,
      businessId: req.business!._id,
    });
    if (!customer) throw new NotFoundError('Customer not found');

    const [cards, visits, redemptions, stamps, points, referrals, eventCheckins, feedback, messages] =
      await Promise.all([
        LoyaltyCard.find({
          businessId: req.business!._id,
          customerId: customer._id,
          status: { $ne: 'deleted' },
        }).populate('programId'),
        Visit.find({ businessId: req.business!._id, customerId: customer._id })
          .populate('staffId', 'name role')
          .sort({ createdAt: -1 })
          .limit(40),
        RewardRedemption.find({ businessId: req.business!._id, customerId: customer._id })
          .populate('staffId', 'name role')
          .sort({ createdAt: -1 })
          .limit(40),
        StampTransaction.find({ businessId: req.business!._id, customerId: customer._id })
          .populate('staffId', 'name role')
          .sort({ createdAt: -1 })
          .limit(60),
        PointTransaction.find({ businessId: req.business!._id, customerId: customer._id })
          .populate('staffId', 'name role')
          .sort({ createdAt: -1 })
          .limit(40),
        Referral.find({ businessId: req.business!._id, referrerCustomerId: customer._id })
          .populate('referredCustomerId', 'firstName totalVisits createdAt')
          .sort({ createdAt: -1 }),
        EventCheckin.find({ businessId: req.business!._id, customerId: customer._id })
          .populate('eventId', 'name startAt rewardMode')
          .sort({ checkedInAt: -1 })
          .limit(40),
        Feedback.find({ businessId: req.business!._id, customerId: customer._id })
          .sort({ createdAt: -1 })
          .limit(20),
        Message.find({ businessId: req.business!._id, customerId: customer._id })
          .sort({ createdAt: -1 })
          .limit(30),
      ]);

    res.json({
      success: true,
      data: {
        customer,
        business: {
          name: req.business!.name,
          category: req.business!.category,
          currency: 'INR',
          averageTicketCents:
            req.business!.currency === 'USD' && req.business!.averageTicketCents === 1200
              ? 10000
              : req.business!.averageTicketCents || 10000,
        },
        cards,
        visits,
        redemptions,
        stamps,
        points,
        referrals,
        eventCheckins,
        feedback,
        messages,
      },
    });
  } catch (err) {
    next(err);
  }
});

customersRouter.delete('/:id/cards/:cardId', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const card = await LoyaltyCard.findOne({
      _id: req.params.cardId,
      customerId: req.params.id,
      businessId: req.business!._id,
    });
    if (!card) throw new NotFoundError('Loyalty card not found');

    card.status = 'deleted';
    await card.save();

    const remainingActive = await LoyaltyCard.countDocuments({
      businessId: req.business!._id,
      customerId: req.params.id,
      status: { $ne: 'deleted' },
    });
    if (remainingActive === 0) {
      await Customer.updateOne(
        { _id: req.params.id, businessId: req.business!._id },
        { $set: { status: 'deleted' } },
      );
    }

    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

customersRouter.post('/', requireRole('owner', 'manager', 'staff'), async (req, res, next) => {
  try {
    const { firstName, email, whatsapp, programId } = req.body;
    const cleanName = String(firstName ?? '').trim();
    if (cleanName.length < 2) throw new BadRequestError('Full name must be at least 2 characters');
    const cleanPhone = String(whatsapp ?? '').trim();
    if (!/^\d{10}$/.test(cleanPhone)) {
      throw new BadRequestError('Enter a valid 10-digit WhatsApp / mobile number');
    }
    const cleanEmail = String(email ?? '').trim().toLowerCase();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new BadRequestError('Enter a valid email address');
    }

    const program = programId
      ? await LoyaltyProgram.findOne({ _id: programId, businessId: req.business!._id })
      : await LoyaltyProgram.findOne({ businessId: req.business!._id, isActive: true });
    if (!program) throw new NotFoundError('Active loyalty program not found');

    const customer = await Customer.create({
      businessId: req.business!._id,
      firstName: cleanName,
      email: cleanEmail || undefined,
      whatsapp: cleanPhone,
      referralCode: `REF-${randomToken(4).toUpperCase()}`,
    });

    const card = await LoyaltyCard.create({
      businessId: req.business!._id,
      programId: program._id,
      customerId: customer._id,
      cardType: program.cardType,
      publicToken: randomToken(16),
      serialNumber: `FV-${randomToken(6).toUpperCase()}`,
    });

    res.status(201).json({ success: true, data: { customer, card } });
  } catch (err) {
    next(err);
  }
});

// Manual stamp adjustment with mandatory audit reason
customersRouter.post(
  '/:id/stamps/adjust',
  requireRole('owner', 'manager'),
  validateBody(
    z.object({
      cardId: z.string(),
      delta: z.number().int().refine((n) => n !== 0 && n >= -20 && n <= 20, 'Delta must be non-zero between -20 and 20'),
      reason: z.string().trim().min(3, 'Reason is required for stamp adjustments').max(240),
    }),
  ),
  async (req, res, next) => {
    try {
      const { cardId, delta, reason } = req.body;
      const result = await runInTransaction(async (session) => {
        const card = await LoyaltyCard.findOne({
          _id: cardId,
          customerId: req.params.id,
          businessId: req.business!._id,
          status: { $ne: 'deleted' },
        }).session(session);
        if (!card) throw new NotFoundError('Loyalty card not found');

        const nextBalance = Math.max(0, card.currentStamps + delta);
        const actualDelta = nextBalance - card.currentStamps;

        // CR-10: Commit allowance debit, card balance update, transaction ledger, and audit log atomically
        if (actualDelta > 0) {
          await billingService.consumeStampAllowance(req.business!._id, actualDelta, session);
        }

        card.currentStamps = nextBalance;
        if (actualDelta > 0) card.lifetimeStamps += actualDelta;
        if (card.cardType === 'spin_to_win') {
          card.visitsTowardSpin = nextBalance;
          const prog = await LoyaltyProgram.findById(card.programId).session(session);
          const required = Math.max(1, prog?.spinToWinConfig?.visitsRequiredPerSpin ?? 1);
          if (nextBalance >= required && card.spinCredits < 1) {
            card.spinCredits = 1;
          } else if (nextBalance < required && actualDelta < 0 && card.spinCredits > 0) {
            card.spinCredits = 0;
          }
        }
        card.lastActivityAt = new Date();
        await card.save({ session });

        const [tx] = await StampTransaction.create(
          [
            {
              businessId: req.business!._id,
              locationId: card.locationId,
              programId: card.programId,
              customerId: card.customerId,
              cardId: card._id,
              staffId: req.staffMembership?._id,
              delta: actualDelta,
              balanceAfter: card.currentStamps,
              type: 'adjustment',
              note: `${req.user!.name}: ${reason}`,
            },
          ],
          { session },
        );

        await AuditLog.create(
          [
            {
              businessId: req.business!._id,
              actorUserId: req.user!._id,
              action: actualDelta >= 0 ? 'customer.stamps.added' : 'customer.stamps.removed',
              resourceType: 'LoyaltyCard',
              resourceId: card._id.toString(),
              metadata: { delta: actualDelta, reason, customerId: req.params.id },
            },
          ],
          { session },
        );

        return { card, transaction: tx };
      });

      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

// Manual points adjustment with mandatory reason
customersRouter.post(
  '/:id/points/adjust',
  requireRole('owner', 'manager'),
  validateBody(
    z.object({
      cardId: z.string(),
      delta: z.number().int().refine((n) => n !== 0 && n >= -10000 && n <= 10000),
      reason: z.string().trim().min(3, 'Reason is required for points adjustments').max(240),
    }),
  ),
  async (req, res, next) => {
    try {
      const { cardId, delta, reason } = req.body;
      const card = await LoyaltyCard.findOne({
        _id: cardId,
        customerId: req.params.id,
        businessId: req.business!._id,
        status: { $ne: 'deleted' },
      });
      if (!card) throw new NotFoundError('Loyalty card not found');

      const nextBalance = Math.max(0, card.pointsBalance + delta);
      const actualDelta = nextBalance - card.pointsBalance;
      card.pointsBalance = nextBalance;
      if (actualDelta > 0) card.lifetimePoints += actualDelta;
      card.lastActivityAt = new Date();
      await card.save();

      const tx = await PointTransaction.create({
        businessId: req.business!._id,
        locationId: card.locationId,
        programId: card.programId,
        customerId: card.customerId,
        cardId: card._id,
        staffId: req.staffMembership?._id,
        kind: 'points',
        delta: actualDelta,
        balanceAfter: card.pointsBalance,
        type: 'adjustment',
        note: `${req.user!.name}: ${reason}`,
      });

      await AuditLog.create({
        businessId: req.business!._id,
        actorUserId: req.user!._id,
        action: 'customer.points.adjusted',
        resourceType: 'LoyaltyCard',
        resourceId: card._id.toString(),
        metadata: { delta: actualDelta, reason, customerId: req.params.id },
      });

      res.json({ success: true, data: { card, transaction: tx } });
    } catch (err) {
      next(err);
    }
  },
);

// Suspend / reactivate customer account
customersRouter.patch(
  '/:id/status',
  requireRole('owner', 'manager'),
  validateBody(z.object({ status: z.enum(['active', 'suspended']) })),
  async (req, res, next) => {
    try {
      const customer = await Customer.findOneAndUpdate(
        { _id: req.params.id, businessId: req.business!._id, status: { $ne: 'deleted' } },
        { $set: { status: req.body.status } },
        { new: true },
      );
      if (!customer) throw new NotFoundError('Customer not found');

      await AuditLog.create({
        businessId: req.business!._id,
        actorUserId: req.user!._id,
        action: `customer.status.${req.body.status}`,
        resourceType: 'Customer',
        resourceId: customer._id.toString(),
      });

      res.json({ success: true, data: customer });
    } catch (err) {
      next(err);
    }
  },
);

// Save internal customer notes
customersRouter.patch(
  '/:id/notes',
  requireRole('owner', 'manager', 'staff'),
  validateBody(z.object({ internalNotes: z.string().max(2000) })),
  async (req, res, next) => {
    try {
      const customer = await Customer.findOneAndUpdate(
        { _id: req.params.id, businessId: req.business!._id },
        { $set: { internalNotes: req.body.internalNotes } },
        { new: true },
      );
      if (!customer) throw new NotFoundError('Customer not found');
      res.json({ success: true, data: customer });
    } catch (err) {
      next(err);
    }
  },
);
