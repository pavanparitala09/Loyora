import { Router } from 'express';
import { z } from 'zod';
import { LoyaltyCard, LoyaltyProgram, PointTransaction } from '../models/index.js';
import { requireAuth, requireTenantAccess } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { loyaltyEngine } from '../services/loyaltyEngine.js';
import { NotFoundError } from '../utils/errors.js';

export const loyaltyCardsRouter = Router();

// Customer spin endpoint via publicToken
loyaltyCardsRouter.post('/public/:publicToken/spin', async (req, res, next) => {
  try {
    const card = await LoyaltyCard.findOne({
      publicToken: req.params.publicToken,
      cardType: 'spin_to_win',
      status: 'active',
    });
    if (!card) throw new NotFoundError('Spin card not found');
    const result = await loyaltyEngine.spinWheel(card.businessId, card._id);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

loyaltyCardsRouter.use(requireAuth, requireTenantAccess);

loyaltyCardsRouter.get('/', async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = {
      businessId: req.business!._id,
      status: { $ne: 'deleted' },
    };
    if (req.query.cardType) filter.cardType = req.query.cardType;
    if (req.query.programId) filter.programId = req.query.programId;

    const cards = await LoyaltyCard.find(filter)
      .populate('customerId', 'firstName email whatsapp totalVisits segment')
      .sort({ updatedAt: -1 })
      .limit(100);
    res.json({ success: true, data: cards });
  } catch (err) {
    next(err);
  }
});

loyaltyCardsRouter.post('/:id/redeem-stamp', async (req, res, next) => {
  try {
    const card = await LoyaltyCard.findOne({ _id: req.params.id, businessId: req.business!._id });
    if (!card) throw new NotFoundError('Card not found');
    const result = await loyaltyEngine.redeemStampReward(
      req.business!._id,
      card._id,
      req.staffMembership?._id,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

loyaltyCardsRouter.post('/:id/spin', async (req, res, next) => {
  try {
    const card = await LoyaltyCard.findOne({ _id: req.params.id, businessId: req.business!._id });
    if (!card) throw new NotFoundError('Card not found');
    const result = await loyaltyEngine.spinWheel(req.business!._id, card._id);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

loyaltyCardsRouter.post(
  '/:id/grant-spin',
  validateBody(z.object({ count: z.number().int().min(1).max(10).default(1) })),
  async (req, res, next) => {
    try {
      const card = await LoyaltyCard.findOne({ _id: req.params.id, businessId: req.business!._id });
      if (!card) throw new NotFoundError('Card not found');
      const updated = await loyaltyEngine.grantSpinCredit(
        req.business!._id,
        card._id,
        req.body.count,
        req.staffMembership?._id,
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  },
);

loyaltyCardsRouter.post(
  '/:id/redeem-points',
  validateBody(z.object({ thresholdId: z.string().min(1) })),
  async (req, res, next) => {
    try {
      const card = await LoyaltyCard.findOne({ _id: req.params.id, businessId: req.business!._id });
      if (!card) throw new NotFoundError('Card not found');
      const result = await loyaltyEngine.redeemPointsReward(
        req.business!._id,
        card._id,
        req.body.thresholdId,
        req.staffMembership?._id,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

loyaltyCardsRouter.post(
  '/:id/prepaid/topup',
  validateBody(z.object({ amountCents: z.number().int().min(100) })),
  async (req, res, next) => {
    try {
      const card = await LoyaltyCard.findOne({ _id: req.params.id, businessId: req.business!._id });
      if (!card) throw new NotFoundError('Card not found');
      const result = await loyaltyEngine.topUpPrepaid(
        card._id,
        req.business!._id,
        req.body.amountCents,
        req.staffMembership?._id,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

loyaltyCardsRouter.post(
  '/:id/prepaid/deduct',
  validateBody(z.object({ amountCents: z.number().int().min(1) })),
  async (req, res, next) => {
    try {
      const card = await LoyaltyCard.findOne({ _id: req.params.id, businessId: req.business!._id });
      if (!card) throw new NotFoundError('Card not found');
      const result = await loyaltyEngine.deductPrepaid(
        card._id,
        req.business!._id,
        req.body.amountCents,
        req.staffMembership?._id,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

loyaltyCardsRouter.post(
  '/:id/prepaid/refund',
  validateBody(z.object({ amountCents: z.number().int().min(1), note: z.string().optional() })),
  async (req, res, next) => {
    try {
      const updated = await LoyaltyCard.findOneAndUpdate(
        { _id: req.params.id, businessId: req.business!._id, cardType: 'prepaid' },
        { $inc: { prepaidBalanceCents: req.body.amountCents } },
        { new: true },
      );
      if (!updated) throw new NotFoundError('Prepaid card not found');
      await PointTransaction.create({
        businessId: req.business!._id,
        programId: updated.programId,
        customerId: updated.customerId,
        cardId: updated._id,
        staffId: req.staffMembership?._id,
        kind: 'prepaid_cents',
        delta: req.body.amountCents,
        balanceAfter: updated.prepaidBalanceCents,
        type: 'refund',
        note: req.body.note ?? 'Prepaid refund / adjustment',
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  },
);

loyaltyCardsRouter.post('/:id/visit-pack/reload', async (req, res, next) => {
  try {
    const card = await LoyaltyCard.findOne({
      _id: req.params.id,
      businessId: req.business!._id,
      cardType: 'visit_pack',
    });
    if (!card) throw new NotFoundError('Visit pack card not found');
    const program = await LoyaltyProgram.findById(card.programId);
    const packSize = program?.visitPackConfig?.packSize ?? 10;
    const validityDays = program?.visitPackConfig?.validityDays ?? 180;

    card.visitPackRemaining += packSize;
    card.visitPackExpiresAt = new Date(Date.now() + validityDays * 24 * 60 * 60 * 1000);
    card.status = 'active';
    await card.save();

    res.json({ success: true, data: card });
  } catch (err) {
    next(err);
  }
});
