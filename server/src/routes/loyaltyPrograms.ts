import { Router } from 'express';
import {
  getDefaultLevelTiers,
  getDefaultPointsThresholds,
  getDefaultSpinPrizes,
  loyaltyProgramSchema,
} from '@fourthvisit/shared';
import { LoyaltyProgram } from '../models/index.js';
import { billingService } from '../services/billingService.js';
import { requireAuth, requireRole, requireTenantAccess } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { NotFoundError } from '../utils/errors.js';
import { runInTransaction } from '../utils/transaction.js';

export const loyaltyProgramsRouter = Router();

loyaltyProgramsRouter.use(requireAuth, requireTenantAccess);

loyaltyProgramsRouter.get('/', async (req, res, next) => {
  try {
    const programs = await LoyaltyProgram.find({ businessId: req.business!._id }).sort({
      isDefault: -1,
      createdAt: -1,
    });
    res.json({ success: true, data: programs });
  } catch (err) {
    next(err);
  }
});

loyaltyProgramsRouter.get('/:id', async (req, res, next) => {
  try {
    const program = await LoyaltyProgram.findOne({
      _id: req.params.id,
      businessId: req.business!._id,
    });
    if (!program) throw new NotFoundError('Loyalty program not found');
    res.json({ success: true, data: program });
  } catch (err) {
    next(err);
  }
});

loyaltyProgramsRouter.post(
  '/',
  requireRole('owner', 'manager'),
  validateBody(loyaltyProgramSchema),
  async (req, res, next) => {
    try {
      const program = await runInTransaction(async (session) => {
        await billingService.assertAndLockCardCreationSlot(req.business!._id, session);
        const body = { ...req.body };
        if (body.cardType === 'spin_to_win' && (!body.spinToWinConfig || !body.spinToWinConfig.prizes?.length)) {
          body.spinToWinConfig = {
            visitsRequiredPerSpin: body.spinToWinConfig?.visitsRequiredPerSpin ?? 1,
            prizes: getDefaultSpinPrizes(6),
          };
        }
        if (body.cardType === 'points' && (!body.pointsConfig || !body.pointsConfig.thresholds?.length)) {
          body.pointsConfig = {
            pointsPerVisit: body.pointsConfig?.pointsPerVisit ?? 10,
            pointsPerDollar: body.pointsConfig?.pointsPerDollar ?? 1,
            expirationDays: body.pointsConfig?.expirationDays ?? null,
            thresholds: getDefaultPointsThresholds(),
          };
        }
        if (body.cardType === 'levels' && (!body.levelsConfig || !body.levelsConfig.tiers?.length)) {
          body.levelsConfig = {
            allowDowngrade: body.levelsConfig?.allowDowngrade ?? false,
            tiers: getDefaultLevelTiers(),
          };
        }
        const [created] = await LoyaltyProgram.create(
          [
            {
              businessId: req.business!._id,
              ...body,
              isActive: true,
            },
          ],
          { session },
        );
        return created;
      });
      res.status(201).json({ success: true, data: program });
    } catch (err) {
      next(err);
    }
  },
);

loyaltyProgramsRouter.patch(
  '/:id',
  requireRole('owner', 'manager'),
  async (req, res, next) => {
    try {
      const program = await LoyaltyProgram.findOne({
        _id: req.params.id,
        businessId: req.business!._id,
      });
      if (!program) throw new NotFoundError('Loyalty program not found');

      Object.assign(program, req.body);
      if (req.body.status === 'active') program.isActive = true;
      if (req.body.status === 'paused' || req.body.status === 'draft') program.isActive = false;
      await program.save();
      res.json({ success: true, data: program });
    } catch (err) {
      next(err);
    }
  },
);

loyaltyProgramsRouter.post('/:id/set-default', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const program = await LoyaltyProgram.findOne({
      _id: req.params.id,
      businessId: req.business!._id,
    });
    if (!program) throw new NotFoundError('Loyalty program not found');

    await LoyaltyProgram.updateMany(
      { businessId: req.business!._id },
      { $set: { isDefault: false } },
    );
    program.isDefault = true;
    await program.save();
    res.json({ success: true, data: program });
  } catch (err) {
    next(err);
  }
});
