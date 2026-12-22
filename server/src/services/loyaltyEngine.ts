import crypto from 'node:crypto';
import type { ClientSession, Types } from 'mongoose';
import {
  Business,
  Customer,
  LoyaltyCard,
  LoyaltyProgram,
  PointTransaction,
  Referral,
  RewardRedemption,
  StampTransaction,
  Visit,
  type ILoyaltyCard,
  type ILoyaltyProgram,
} from '../models/index.js';
import { billingService } from './billingService.js';
import { AppError, BadRequestError, ConflictError, NotFoundError } from '../utils/errors.js';
import { runInTransaction } from '../utils/transaction.js';

export interface ProcessVisitParams {
  businessId: Types.ObjectId;
  cardId: Types.ObjectId;
  staffId?: Types.ObjectId;
  locationId?: Types.ObjectId;
  qrTokenId?: Types.ObjectId;
  amountSpentCents?: number;
  stampCount?: number;
  idempotencyKey?: string;
  source?: 'counter_qr' | 'staff_scan' | 'manual';
  bypassCooldown?: boolean;
}

function makeCode(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

async function awardReferralStampAtomically(params: {
  businessId: Types.ObjectId;
  cardId: Types.ObjectId;
  note: string;
}): Promise<boolean> {
  try {
    return await runInTransaction(async (session) => {
      await billingService.consumeStampAllowance(params.businessId, 1, session);
      const updated = await LoyaltyCard.findByIdAndUpdate(
        params.cardId,
        { $inc: { currentStamps: 1, lifetimeStamps: 1 } },
        { new: true, session },
      );
      if (!updated) {
        throw new NotFoundError('Referral target card not found');
      }
      await StampTransaction.create(
        [
          {
            businessId: params.businessId,
            programId: updated.programId,
            customerId: updated.customerId,
            cardId: updated._id,
            delta: 1,
            balanceAfter: updated.currentStamps,
            type: 'bonus_referral',
            note: params.note,
          },
        ],
        { session },
      );
      return true;
    });
  } catch (err) {
    if (
      err instanceof AppError &&
      (err.code === 'ALLOWANCE_EXCEEDED' || err.code === 'BUSINESS_SUSPENDED')
    ) {
      return false;
    }
    throw err;
  }
}

async function checkAndApplyReferralReward(
  businessId: Types.ObjectId,
  customerId: Types.ObjectId,
) {
  // Atomically claim the pending referral so concurrent visits can NEVER double-reward
  const referral = await Referral.findOneAndUpdate(
    {
      businessId,
      referredCustomerId: customerId,
      status: 'pending',
    },
    {
      $set: {
        status: 'qualified',
        qualifiedAt: new Date(),
      },
    },
    { new: true },
  );
  if (!referral) return;

  // Prevent self-referral defensively
  if (referral.referrerCustomerId.equals(referral.referredCustomerId)) {
    referral.status = 'capped';
    await referral.save();
    return;
  }

  // Enforce max 20 rewarded referrals per referrer
  const rewardedCount = await Referral.countDocuments({
    businessId,
    referrerCustomerId: referral.referrerCustomerId,
    status: 'rewarded',
  });
  if (rewardedCount >= 20) {
    referral.status = 'capped';
    await referral.save();
    return;
  }

  const [referrerCard, referredCard] = await Promise.all([
    LoyaltyCard.findOne({
      businessId,
      customerId: referral.referrerCustomerId,
      status: 'active',
    }),
    LoyaltyCard.findOne({
      businessId,
      customerId: referral.referredCustomerId,
      status: 'active',
    }),
  ]);

  let referrerApplied = false;
  let referredApplied = false;

  if (referrerCard && referrerCard.cardType === 'stamp') {
    referrerApplied = await awardReferralStampAtomically({
      businessId,
      cardId: referrerCard._id,
      note: 'Referral reward: invited friend completed first qualifying visit',
    });
  } else if (referrerCard && referrerCard.cardType === 'points') {
    const updated = await LoyaltyCard.findByIdAndUpdate(
      referrerCard._id,
      { $inc: { pointsBalance: 50, lifetimePoints: 50 } },
      { new: true },
    );
    if (updated) {
      await PointTransaction.create({
        businessId,
        programId: updated.programId,
        customerId: updated.customerId,
        cardId: updated._id,
        kind: 'points',
        delta: 50,
        balanceAfter: updated.pointsBalance,
        type: 'bonus',
        note: 'Referral bonus points',
      });
      referrerApplied = true;
    }
  }

  if (referredCard && referredCard.cardType === 'stamp') {
    referredApplied = await awardReferralStampAtomically({
      businessId,
      cardId: referredCard._id,
      note: 'Welcome referral bonus stamp',
    });
  }

  referral.referrerRewardApplied = referrerApplied;
  referral.referredRewardApplied = referredApplied;
  referral.status = referrerApplied || referredApplied ? 'rewarded' : 'capped';
  await referral.save();
}

export const loyaltyEngine = {
  async processQualifyingVisit(params: ProcessVisitParams) {
    const {
      businessId,
      cardId,
      staffId,
      locationId,
      qrTokenId,
      amountSpentCents = 0,
      stampCount = 1,
      idempotencyKey,
      source = 'staff_scan',
      bypassCooldown = false,
    } = params;

    if (idempotencyKey) {
      const existingVisit = await Visit.findOne({ businessId, idempotencyKey });
      if (existingVisit) {
        throw new ConflictError('Duplicate transaction ignored (idempotency)', 'DUPLICATE_VISIT');
      }
    }

    const card = await LoyaltyCard.findOne({ _id: cardId, businessId });
    if (!card || card.status === 'deleted' || card.status === 'suspended') {
      throw new NotFoundError('Active loyalty card not found for this business');
    }

    const program = await LoyaltyProgram.findOne({ _id: card.programId, businessId });
    if (!program || !program.isActive) {
      throw new NotFoundError('Loyalty program is not active');
    }

    // Cooldown protection
    if (!bypassCooldown && program.visitCooldownMinutes > 0 && card.lastActivityAt) {
      const elapsedMinutes = (Date.now() - card.lastActivityAt.getTime()) / (60 * 1000);
      if (elapsedMinutes < program.visitCooldownMinutes) {
        throw new ConflictError(
          `Visit cooldown active (${program.visitCooldownMinutes}m between qualifying visits)`,
          'COOLDOWN_ACTIVE',
        );
      }
    }

    const appliedStamps = Math.max(1, Math.min(10, Math.floor(stampCount)));

    let visit!: import('../models/index.js').IVisit;
    let totalVisits = 1;
    let outcome: Record<string, unknown> = {};

    if (program.cardType === 'stamp') {
      // CR-10: Commit allowance debit, visit, customer metrics, card mutation, and ledger atomically
      const txRes = await runInTransaction(async (session) => {
        await billingService.consumeStampAllowance(businessId, appliedStamps, session);

        const [createdVisit] = await Visit.create(
          [
            {
              businessId,
              locationId: locationId ?? card.locationId,
              programId: program._id,
              customerId: card.customerId,
              cardId: card._id,
              staffId,
              qrTokenId,
              ...(idempotencyKey ? { idempotencyKey } : {}),
              amountSpentCents,
              source,
            },
          ],
          { session },
        );

        const customer = await Customer.findOne({ _id: card.customerId, businessId }).session(session);
        let nextTotalVisits = 1;
        let recovered = false;
        if (customer) {
          const prevVisit = customer.lastVisitAt;
          nextTotalVisits = customer.totalVisits + 1;
          let avgInterval = customer.averageVisitIntervalDays;
          if (prevVisit) {
            const days = Math.max(0.5, (Date.now() - prevVisit.getTime()) / (24 * 60 * 60 * 1000));
            avgInterval = avgInterval ? (avgInterval * 0.7 + days * 0.3) : days;
            if (days > (avgInterval * 2) && customer.segment === 'lapsed') {
              recovered = true;
            }
          }
          const business = await Business.findById(businessId).session(session);
          const ticketCents =
            amountSpentCents > 0 ? amountSpentCents : (business?.averageTicketCents ?? 10000);
          customer.totalVisits = nextTotalVisits;
          customer.totalSpentCents += amountSpentCents;
          customer.averageVisitIntervalDays = avgInterval;
          customer.lastVisitAt = new Date();
          customer.segment = nextTotalVisits >= 3 ? 'regular' : 'new';
          if (recovered) {
            customer.recoveredFromWinBack = true;
            customer.recoveredRevenueCents += ticketCents;
          }
          await customer.save({ session });
        }

        const stampOutcome = await this.applyStampVisit(
          card,
          program,
          createdVisit._id,
          staffId,
          appliedStamps,
          session,
        );
        return { createdVisit, nextTotalVisits, stampOutcome };
      });

      visit = txRes.createdVisit;
      totalVisits = txRes.nextTotalVisits;
      outcome = txRes.stampOutcome;
    } else {
      const allowanceCount = program.cardType === 'spin_to_win' ? appliedStamps : 1;
      await billingService.consumeStampAllowance(businessId, allowanceCount);

      visit = await Visit.create({
        businessId,
        locationId: locationId ?? card.locationId,
        programId: program._id,
        customerId: card.customerId,
        cardId: card._id,
        staffId,
        qrTokenId,
        ...(idempotencyKey ? { idempotencyKey } : {}),
        amountSpentCents,
        source,
      });

      const customer = await Customer.findOne({ _id: card.customerId, businessId });
      let recovered = false;
      if (customer) {
        const prevVisit = customer.lastVisitAt;
        totalVisits = customer.totalVisits + 1;
        let avgInterval = customer.averageVisitIntervalDays;
        if (prevVisit) {
          const days = Math.max(0.5, (Date.now() - prevVisit.getTime()) / (24 * 60 * 60 * 1000));
          avgInterval = avgInterval ? (avgInterval * 0.7 + days * 0.3) : days;
          if (days > (avgInterval * 2) && customer.segment === 'lapsed') {
            recovered = true;
          }
        }
        const business = await Business.findById(businessId);
        const ticketCents =
          amountSpentCents > 0 ? amountSpentCents : (business?.averageTicketCents ?? 10000);
        customer.totalVisits = totalVisits;
        customer.totalSpentCents += amountSpentCents;
        customer.averageVisitIntervalDays = avgInterval;
        customer.lastVisitAt = new Date();
        customer.segment = totalVisits >= 3 ? 'regular' : 'new';
        if (recovered) {
          customer.recoveredFromWinBack = true;
          customer.recoveredRevenueCents += ticketCents;
        }
        await customer.save();
      }

      switch (program.cardType) {
        case 'spin_to_win':
          outcome = await this.applySpinVisit(card, program, staffId, appliedStamps, visit._id);
          break;
        case 'points':
          outcome = await this.applyPointsVisit(card, program, amountSpentCents, staffId);
          break;
        case 'levels':
          outcome = await this.applyLevelsVisit(card, program, totalVisits);
          break;
        case 'prepaid':
          if (amountSpentCents > 0) {
            outcome = await this.deductPrepaid(card._id, businessId, amountSpentCents, staffId);
          } else {
            await LoyaltyCard.updateOne({ _id: card._id }, { $set: { lastActivityAt: new Date() } });
            outcome = { cardType: 'prepaid', balanceCents: card.prepaidBalanceCents };
          }
          break;
        case 'membership':
          outcome = await this.deductMembershipVisit(card, program, staffId);
          break;
        case 'visit_pack':
          outcome = await this.deductVisitPack(card, staffId);
          break;
        case 'coupon':
          outcome = await this.redeemCoupon(card, program, staffId);
          break;
      }
    }

    if (totalVisits === 1) {
      await checkAndApplyReferralReward(businessId, card.customerId);
    }

    const updatedCard = await LoyaltyCard.findById(card._id);
    return { visit, card: updatedCard, outcome };
  },

  async applyStampVisit(
    card: ILoyaltyCard,
    program: ILoyaltyProgram,
    visitId: Types.ObjectId,
    staffId?: Types.ObjectId,
    stampCount = 1,
    session?: ClientSession,
  ) {
    const cfg = program.stampConfig ?? {
      totalStamps: 8,
      rewardName: 'Free Reward',
      autoReset: true,
      halfwayRewardEnabled: false,
      halfwayRewardName: '',
    };

    const updated = await LoyaltyCard.findOneAndUpdate(
      { _id: card._id, businessId: card.businessId },
      {
        $inc: { currentStamps: stampCount, lifetimeStamps: stampCount },
        $set: { lastActivityAt: new Date() },
      },
      { new: true, ...(session ? { session } : {}) },
    );
    if (!updated) throw new NotFoundError('Card not found');

    await StampTransaction.create(
      [
        {
          businessId: card.businessId,
          locationId: card.locationId,
          programId: program._id,
          customerId: card.customerId,
          cardId: card._id,
          staffId,
          visitId,
          delta: stampCount,
          balanceAfter: updated.currentStamps,
          type: 'earn',
          note: stampCount > 1 ? `Got a stamp, ${stampCount} at once` : undefined,
        },
      ],
      session ? { session } : undefined,
    );

    let halfwayIssued: string | null = null;
    const halfwayTarget = Math.floor(cfg.totalStamps / 2);
    if (
      cfg.halfwayRewardEnabled &&
      !updated.halfwayRewardClaimed &&
      updated.currentStamps >= halfwayTarget
    ) {
      const claimed = await LoyaltyCard.findOneAndUpdate(
        { _id: card._id, halfwayRewardClaimed: false },
        { $set: { halfwayRewardClaimed: true } },
        { new: true, ...(session ? { session } : {}) },
      );
      if (claimed) {
        const rewardTitle = cfg.halfwayRewardName || 'Halfway Bonus Gift';
        await RewardRedemption.create(
          [
            {
              businessId: card.businessId,
              programId: program._id,
              customerId: card.customerId,
              cardId: card._id,
              staffId,
              rewardTitle,
              redemptionCode: makeCode('HW'),
              status: 'issued',
            },
          ],
          session ? { session } : undefined,
        );
        await StampTransaction.create(
          [
            {
              businessId: card.businessId,
              programId: program._id,
              customerId: card.customerId,
              cardId: card._id,
              staffId,
              delta: 0,
              balanceAfter: updated.currentStamps,
              type: 'bonus_halfway',
              note: `Halfway reward unlocked: ${rewardTitle}`,
            },
          ],
          session ? { session } : undefined,
        );
        halfwayIssued = rewardTitle;
      }
    }

    const rewardReady = updated.currentStamps >= cfg.totalStamps;
    return {
      cardType: 'stamp',
      currentStamps: updated.currentStamps,
      totalStamps: cfg.totalStamps,
      rewardReady,
      halfwayIssued,
    };
  },

  async redeemStampReward(
    businessId: Types.ObjectId,
    cardId: Types.ObjectId,
    staffId?: Types.ObjectId,
  ) {
    const card = await LoyaltyCard.findOne({ _id: cardId, businessId });
    if (!card || card.cardType !== 'stamp') {
      throw new NotFoundError('Stamp card not found');
    }
    const program = await LoyaltyProgram.findById(card.programId);
    const totalStamps = program?.stampConfig?.totalStamps ?? 8;
    const rewardName = program?.stampConfig?.rewardName ?? 'Free Reward';
    const autoReset = program?.stampConfig?.autoReset ?? true;

    const updated = await LoyaltyCard.findOneAndUpdate(
      { _id: card._id, businessId, currentStamps: { $gte: totalStamps } },
      autoReset
        ? {
            $inc: { currentStamps: -totalStamps },
            $set: { halfwayRewardClaimed: false, lastActivityAt: new Date() },
          }
        : {
            $inc: { currentStamps: -totalStamps },
            $set: { lastActivityAt: new Date() },
          },
      { new: true },
    );

    if (!updated) {
      throw new BadRequestError(`Card needs ${totalStamps} stamps before redemption`);
    }

    await StampTransaction.create({
      businessId,
      programId: card.programId,
      customerId: card.customerId,
      cardId: card._id,
      staffId,
      delta: -totalStamps,
      balanceAfter: updated.currentStamps,
      type: 'redeem_reset',
      note: `Redeemed ${rewardName}`,
    });

    const redemption = await RewardRedemption.create({
      businessId,
      programId: card.programId,
      customerId: card.customerId,
      cardId: card._id,
      staffId,
      rewardTitle: rewardName,
      redemptionCode: makeCode('RDM'),
      stampsSpent: totalStamps,
      status: 'redeemed',
    });

    return { card: updated, redemption };
  },

  async applySpinVisit(
    card: ILoyaltyCard,
    program: ILoyaltyProgram,
    staffId?: Types.ObjectId,
    stampCount = 1,
    visitId?: Types.ObjectId,
  ) {
    const required = Math.max(1, program.spinToWinConfig?.visitsRequiredPerSpin ?? 1);
    const prevSpinCredits = card.spinCredits ?? 0;

    let updated = await LoyaltyCard.findOneAndUpdate(
      { _id: card._id },
      {
        $inc: {
          currentStamps: stampCount,
          lifetimeStamps: stampCount,
          visitsTowardSpin: stampCount,
        },
        $set: { lastActivityAt: new Date() },
      },
      { new: true },
    );
    if (!updated) throw new NotFoundError('Card not found');

    await StampTransaction.create({
      businessId: card.businessId,
      locationId: card.locationId,
      programId: program._id,
      customerId: card.customerId,
      cardId: card._id,
      staffId,
      visitId,
      delta: stampCount,
      balanceAfter: updated.currentStamps,
      type: 'earn',
      note:
        stampCount > 1
          ? `Got ${stampCount} stamps toward spin wheel`
          : 'Got 1 stamp toward spin wheel',
    });

    let unlocked = false;
    if (updated.currentStamps >= required && updated.spinCredits < 1) {
      updated = await LoyaltyCard.findOneAndUpdate(
        { _id: card._id, currentStamps: { $gte: required }, spinCredits: { $lt: 1 } },
        { $set: { spinCredits: 1 } },
        { new: true },
      );
      if (updated) {
        unlocked = true;
        await PointTransaction.create({
          businessId: card.businessId,
          programId: program._id,
          customerId: card.customerId,
          cardId: card._id,
          staffId,
          kind: 'spin',
          delta: 1,
          balanceAfter: updated.spinCredits,
          type: 'earn',
          note: `Filled ${required} stamps — wheel spin unlocked!`,
        });
      }
    } else if (updated.spinCredits > prevSpinCredits) {
      unlocked = true;
    }

    const latest = updated ?? (await LoyaltyCard.findById(card._id));
    return {
      cardType: 'spin_to_win',
      currentStamps: latest?.currentStamps ?? 0,
      requiredStamps: required,
      spinCredits: latest?.spinCredits ?? 0,
      visitsTowardSpin: latest?.visitsTowardSpin ?? 0,
      spinReady: (latest?.spinCredits ?? 0) >= 1,
      unlocked,
    };
  },

  async spinWheel(businessId: Types.ObjectId, cardId: Types.ObjectId) {
    const existing = await LoyaltyCard.findOne({ _id: cardId, businessId });
    if (!existing) {
      throw new BadRequestError('No spin credits available on this card');
    }
    const prevStamps = existing.currentStamps ?? 0;
    const prevVisitsTowardSpin = existing.visitsTowardSpin ?? 0;

    // Atomically consume 1 spin credit AND restart the stamp card back to 0
    const card = await LoyaltyCard.findOneAndUpdate(
      { _id: cardId, businessId, spinCredits: { $gte: 1 } },
      {
        $inc: { spinCredits: -1 },
        $set: {
          currentStamps: 0,
          visitsTowardSpin: 0,
          lastActivityAt: new Date(),
        },
      },
      { new: true },
    );
    if (!card) {
      throw new BadRequestError('No spin credits available on this card');
    }

    const restoreCard = async () => {
      await LoyaltyCard.updateOne(
        { _id: card._id },
        {
          $inc: { spinCredits: 1 },
          $set: { currentStamps: prevStamps, visitsTowardSpin: prevVisitsTowardSpin },
        },
      );
    };

    const program = await LoyaltyProgram.findById(card.programId);
    const allPrizes = program?.spinToWinConfig?.prizes ?? [];
    const available = allPrizes.filter((p) => p.inventory === null || p.inventory > 0);
    if (available.length === 0) {
      await restoreCard();
      throw new BadRequestError('All spin prizes are currently out of stock');
    }

    const totalWeight = available.reduce(
      (sum, p) => sum + Math.round(Math.max(1, p.probabilityWeight)),
      0,
    );
    let roll = crypto.randomInt(0, totalWeight);
    let selected = available[0];
    for (const prize of available) {
      roll -= Math.round(Math.max(1, prize.probabilityWeight));
      if (roll < 0) {
        selected = prize;
        break;
      }
    }

    if (selected.inventory !== null && program) {
      const dec = await LoyaltyProgram.updateOne(
        {
          _id: program._id,
          spinToWinConfig: { $exists: true },
          'spinToWinConfig.prizes': {
            $elemMatch: { id: selected.id, inventory: { $gt: 0 } },
          },
        },
        { $inc: { 'spinToWinConfig.prizes.$.inventory': -1 } },
      );
      if (dec.modifiedCount === 0) {
        await restoreCard();
        throw new BadRequestError('Selected prize just went out of stock. Please spin again.');
      }
    }

    const redemption = await RewardRedemption.create({
      businessId,
      programId: card.programId,
      customerId: card.customerId,
      cardId: card._id,
      rewardTitle: selected.label,
      redemptionCode: makeCode('SPIN'),
      status: 'issued',
    });

    await PointTransaction.create({
      businessId,
      programId: card.programId,
      customerId: card.customerId,
      cardId: card._id,
      kind: 'spin',
      delta: -1,
      balanceAfter: card.spinCredits,
      type: 'redeem',
      note: `Won spin prize: ${selected.label} — card restarted`,
    });

    await StampTransaction.create({
      businessId,
      locationId: card.locationId,
      programId: card.programId,
      customerId: card.customerId,
      cardId: card._id,
      delta: prevStamps > 0 ? -prevStamps : 0,
      balanceAfter: 0,
      type: 'redeem_reset',
      note: `Spun the wheel (Won: ${selected.label}) — card restarted`,
    });

    return {
      prize: selected,
      redemption,
      spinCreditsRemaining: card.spinCredits,
      currentStamps: 0,
      visitsTowardSpin: 0,
      cardRestarted: true,
    };
  },

  async grantSpinCredit(
    businessId: Types.ObjectId,
    cardId: Types.ObjectId,
    count = 1,
    staffId?: Types.ObjectId,
  ) {
    const safeCount = Math.max(1, Math.min(10, Math.round(count)));
    return runInTransaction(async (session) => {
      await billingService.consumeStampAllowance(businessId, safeCount, session);
      const updated = await LoyaltyCard.findOneAndUpdate(
        { _id: cardId, businessId, cardType: 'spin_to_win', status: 'active' },
        { $inc: { spinCredits: safeCount }, $set: { lastActivityAt: new Date() } },
        { new: true, session },
      );
      if (!updated) throw new NotFoundError('Active spin-to-win card not found');
      await PointTransaction.create(
        [
          {
            businessId,
            programId: updated.programId,
            customerId: updated.customerId,
            cardId: updated._id,
            staffId,
            kind: 'spin',
            delta: safeCount,
            balanceAfter: updated.spinCredits,
            type: 'bonus',
            note: `Awarded ${safeCount} bonus spin${safeCount === 1 ? '' : 's'}`,
          },
        ],
        { session },
      );
      return updated;
    });
  },

  async applyPointsVisit(
    card: ILoyaltyCard,
    program: ILoyaltyProgram,
    amountSpentCents: number,
    staffId?: Types.ObjectId,
  ) {
    const cfg = program.pointsConfig ?? {
      pointsPerVisit: 10,
      pointsPerDollar: 1,
      expirationDays: null,
      thresholds: [],
    };
    const earned =
      cfg.pointsPerVisit + Math.floor((amountSpentCents / 100) * cfg.pointsPerDollar);

    const updated = await LoyaltyCard.findOneAndUpdate(
      { _id: card._id },
      {
        $inc: { pointsBalance: earned, lifetimePoints: earned },
        $set: { lastActivityAt: new Date() },
      },
      { new: true },
    );

    const expiresAt =
      cfg.expirationDays && cfg.expirationDays > 0
        ? new Date(Date.now() + cfg.expirationDays * 24 * 60 * 60 * 1000)
        : undefined;

    await PointTransaction.create({
      businessId: card.businessId,
      programId: program._id,
      customerId: card.customerId,
      cardId: card._id,
      staffId,
      kind: 'points',
      delta: earned,
      balanceAfter: updated?.pointsBalance ?? earned,
      type: 'earn',
      expiresAt,
      note: `Earned ${earned} points`,
    });

    return {
      cardType: 'points',
      earnedPoints: earned,
      pointsBalance: updated?.pointsBalance ?? earned,
    };
  },

  async redeemPointsReward(
    businessId: Types.ObjectId,
    cardId: Types.ObjectId,
    thresholdId: string,
    staffId?: Types.ObjectId,
  ) {
    const card = await LoyaltyCard.findOne({ _id: cardId, businessId });
    if (!card || card.cardType !== 'points') throw new NotFoundError('Points card not found');
    const program = await LoyaltyProgram.findById(card.programId);
    const threshold = program?.pointsConfig?.thresholds.find((t) => t.id === thresholdId);
    if (!threshold) throw new NotFoundError('Points reward threshold not found');

    const updated = await LoyaltyCard.findOneAndUpdate(
      { _id: card._id, businessId, pointsBalance: { $gte: threshold.pointsRequired } },
      {
        $inc: { pointsBalance: -threshold.pointsRequired },
        $set: { lastActivityAt: new Date() },
      },
      { new: true },
    );
    if (!updated) {
      throw new BadRequestError(
        `Insufficient points (${threshold.pointsRequired} points required)`,
      );
    }

    await PointTransaction.create({
      businessId,
      programId: card.programId,
      customerId: card.customerId,
      cardId: card._id,
      staffId,
      kind: 'points',
      delta: -threshold.pointsRequired,
      balanceAfter: updated.pointsBalance,
      type: 'redeem',
      note: `Redeemed ${threshold.rewardName}`,
    });

    const redemption = await RewardRedemption.create({
      businessId,
      programId: card.programId,
      customerId: card.customerId,
      cardId: card._id,
      staffId,
      rewardTitle: threshold.rewardName,
      redemptionCode: makeCode('PTS'),
      pointsSpent: threshold.pointsRequired,
      status: 'redeemed',
    });

    return { card: updated, redemption };
  },

  async applyLevelsVisit(
    card: ILoyaltyCard,
    program: ILoyaltyProgram,
    totalVisits: number,
  ) {
    const tiers = [...(program.levelsConfig?.tiers ?? [])].sort(
      (a, b) => a.minVisits - b.minVisits,
    );
    let targetTier = tiers[0];
    for (const tier of tiers) {
      if (totalVisits >= tier.minVisits) targetTier = tier;
    }

    const currentRank = tiers.findIndex((t) => t.id === card.currentTierId);
    const nextRank = tiers.findIndex((t) => t.id === targetTier?.id);
    const shouldUpdate =
      targetTier &&
      (program.levelsConfig?.allowDowngrade || nextRank >= currentRank || currentRank === -1);

    if (shouldUpdate && targetTier) {
      await LoyaltyCard.updateOne(
        { _id: card._id },
        {
          $set: {
            currentTierId: targetTier.id,
            currentTierName: targetTier.name,
            lastActivityAt: new Date(),
          },
        },
      );
    }

    return {
      cardType: 'levels',
      tierName: shouldUpdate ? targetTier?.name : card.currentTierName,
      totalVisits,
    };
  },

  async topUpPrepaid(
    cardId: Types.ObjectId,
    businessId: Types.ObjectId,
    amountCents: number,
    staffId?: Types.ObjectId,
  ) {
    const card = await LoyaltyCard.findOne({ _id: cardId, businessId });
    if (!card || card.cardType !== 'prepaid') throw new NotFoundError('Prepaid card not found');
    const program = await LoyaltyProgram.findById(card.programId);
    const minTopUp = program?.prepaidConfig?.minTopUpCents ?? 100;
    if (amountCents < minTopUp) {
      throw new BadRequestError(`Minimum top-up is ${(minTopUp / 100).toFixed(2)}`);
    }

    const bonusPercent = program?.prepaidConfig?.topUpBonusPercent ?? 0;
    const bonusCents = Math.round(amountCents * (bonusPercent / 100));
    const totalCredit = amountCents + bonusCents;

    const updated = await LoyaltyCard.findOneAndUpdate(
      { _id: card._id, businessId },
      {
        $inc: { prepaidBalanceCents: totalCredit },
        $set: { lastActivityAt: new Date() },
      },
      { new: true },
    );

    await PointTransaction.create({
      businessId,
      programId: card.programId,
      customerId: card.customerId,
      cardId: card._id,
      staffId,
      kind: 'prepaid_cents',
      delta: amountCents,
      balanceAfter: (updated?.prepaidBalanceCents ?? totalCredit) - bonusCents,
      type: 'topup',
      note: 'Prepaid top-up',
    });

    if (bonusCents > 0) {
      await PointTransaction.create({
        businessId,
        programId: card.programId,
        customerId: card.customerId,
        cardId: card._id,
        staffId,
        kind: 'prepaid_cents',
        delta: bonusCents,
        balanceAfter: updated?.prepaidBalanceCents ?? totalCredit,
        type: 'bonus',
        note: `${bonusPercent}% top-up bonus`,
      });
    }

    return { card: updated, bonusCents, balanceCents: updated?.prepaidBalanceCents ?? 0 };
  },

  async deductPrepaid(
    cardId: Types.ObjectId,
    businessId: Types.ObjectId,
    amountCents: number,
    staffId?: Types.ObjectId,
  ) {
    if (amountCents <= 0) throw new BadRequestError('Deduction amount must be positive');
    const card = await LoyaltyCard.findOne({ _id: cardId, businessId });
    if (!card || card.cardType !== 'prepaid') throw new NotFoundError('Prepaid card not found');
    const program = await LoyaltyProgram.findById(card.programId);
    const allowNegative = program?.prepaidConfig?.allowNegativeBalance ?? false;

    const query = allowNegative
      ? { _id: card._id, businessId }
      : { _id: card._id, businessId, prepaidBalanceCents: { $gte: amountCents } };

    const updated = await LoyaltyCard.findOneAndUpdate(
      query,
      {
        $inc: { prepaidBalanceCents: -amountCents },
        $set: { lastActivityAt: new Date() },
      },
      { new: true },
    );

    if (!updated) {
      throw new BadRequestError('Insufficient prepaid balance');
    }

    await PointTransaction.create({
      businessId,
      programId: card.programId,
      customerId: card.customerId,
      cardId: card._id,
      staffId,
      kind: 'prepaid_cents',
      delta: -amountCents,
      balanceAfter: updated.prepaidBalanceCents,
      type: 'deduct',
      note: 'Prepaid purchase deduction',
    });

    return { cardType: 'prepaid', balanceCents: updated.prepaidBalanceCents };
  },

  async deductMembershipVisit(
    card: ILoyaltyCard,
    program: ILoyaltyProgram,
    staffId?: Types.ObjectId,
  ) {
    const now = new Date();
    if (card.membershipPeriodEnd && card.membershipPeriodEnd < now) {
      // Auto-renew period according to rollover rules
      const cfg = program.membershipConfig ?? {
        cadence: 'monthly',
        allowanceVisits: 8,
        rolloverEnabled: false,
        maxRolloverVisits: 0,
        planLabel: 'Member',
      };
      const rollover = cfg.rolloverEnabled
        ? Math.min(card.membershipVisitsRemaining, cfg.maxRolloverVisits)
        : 0;
      const periodDays = cfg.cadence === 'weekly' ? 7 : 30;
      await LoyaltyCard.updateOne(
        { _id: card._id },
        {
          $set: {
            membershipVisitsRemaining: cfg.allowanceVisits + rollover,
            membershipPeriodStart: now,
            membershipPeriodEnd: new Date(now.getTime() + periodDays * 24 * 60 * 60 * 1000),
          },
        },
      );
    }

    const updated = await LoyaltyCard.findOneAndUpdate(
      { _id: card._id, businessId: card.businessId, membershipVisitsRemaining: { $gte: 1 } },
      { $inc: { membershipVisitsRemaining: -1 }, $set: { lastActivityAt: now } },
      { new: true },
    );
    if (!updated) {
      throw new BadRequestError('No membership visits remaining for the current period');
    }

    await PointTransaction.create({
      businessId: card.businessId,
      programId: program._id,
      customerId: card.customerId,
      cardId: card._id,
      staffId,
      kind: 'membership',
      delta: -1,
      balanceAfter: updated.membershipVisitsRemaining,
      type: 'deduct',
      note: 'Membership visit check-in',
    });

    return {
      cardType: 'membership',
      visitsRemaining: updated.membershipVisitsRemaining,
      periodEnd: updated.membershipPeriodEnd,
    };
  },

  async deductVisitPack(card: ILoyaltyCard, staffId?: Types.ObjectId) {
    const now = new Date();
    if (card.visitPackExpiresAt && card.visitPackExpiresAt < now) {
      await LoyaltyCard.updateOne({ _id: card._id }, { $set: { status: 'expired' } });
      throw new BadRequestError('Visit pack has expired');
    }

    const updated = await LoyaltyCard.findOneAndUpdate(
      { _id: card._id, businessId: card.businessId, visitPackRemaining: { $gte: 1 } },
      { $inc: { visitPackRemaining: -1 }, $set: { lastActivityAt: now } },
      { new: true },
    );
    if (!updated) {
      throw new BadRequestError('No visits remaining in visit pack');
    }

    await PointTransaction.create({
      businessId: card.businessId,
      programId: card.programId,
      customerId: card.customerId,
      cardId: card._id,
      staffId,
      kind: 'visit_pack',
      delta: -1,
      balanceAfter: updated.visitPackRemaining,
      type: 'deduct',
      note: 'Visit pack deduction',
    });

    return {
      cardType: 'visit_pack',
      visitsRemaining: updated.visitPackRemaining,
    };
  },

  async redeemCoupon(
    card: ILoyaltyCard,
    program: ILoyaltyProgram,
    staffId?: Types.ObjectId,
  ) {
    const now = new Date();
    if (card.couponExpiresAt && card.couponExpiresAt < now) {
      await LoyaltyCard.updateOne({ _id: card._id }, { $set: { status: 'expired' } });
      throw new BadRequestError('Coupon has expired');
    }

    const updated = await LoyaltyCard.findOneAndUpdate(
      { _id: card._id, businessId: card.businessId, couponRedeemedAt: null },
      {
        $set: {
          couponRedeemedAt: now,
          status: 'redeemed',
          lastActivityAt: now,
        },
      },
      { new: true },
    );

    if (!updated) {
      throw new ConflictError('Coupon has already been redeemed', 'COUPON_ALREADY_REDEEMED');
    }

    const title = program.couponConfig?.couponTitle ?? 'Promotional Coupon';
    const redemption = await RewardRedemption.create({
      businessId: card.businessId,
      programId: program._id,
      customerId: card.customerId,
      cardId: card._id,
      staffId,
      rewardTitle: title,
      redemptionCode: makeCode('CPN'),
      status: 'redeemed',
    });

    await PointTransaction.create({
      businessId: card.businessId,
      programId: program._id,
      customerId: card.customerId,
      cardId: card._id,
      staffId,
      kind: 'coupon',
      delta: -1,
      balanceAfter: 0,
      type: 'redeem',
      note: `Redeemed coupon: ${title}`,
    });

    return { cardType: 'coupon', redeemed: true, redemption };
  },
};
