import { Router } from 'express';
import { z } from 'zod';
import { Business, Feedback, LoyaltyCard } from '../models/index.js';
import { requireAuth, requireRole, requireTenantAccess } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { NotFoundError } from '../utils/errors.js';

export const feedbackRouter = Router();

// Public customer review/feedback routing from card page
feedbackRouter.post(
  '/public/:publicToken',
  validateBody(
    z.object({
      rating: z.number().int().min(1).max(5),
      category: z.string().trim().max(60).optional(),
      comment: z.string().trim().max(1000).optional(),
    }),
  ),
  async (req, res, next) => {
    try {
      const card = await LoyaltyCard.findOne({ publicToken: req.params.publicToken });
      if (!card) throw new NotFoundError('Loyalty card not found');

      const business = await Business.findById(card.businessId);
      const shouldRouteToGoogle =
        req.body.rating >= 4 && Boolean(business?.googleReviewUrl);

      const feedback = await Feedback.create({
        businessId: card.businessId,
        locationId: card.locationId,
        customerId: card.customerId,
        cardId: card._id,
        rating: req.body.rating,
        category: req.body.category ?? 'general',
        comment: req.body.comment,
        routedToGoogleReview: shouldRouteToGoogle,
      });

      res.status(201).json({
        success: true,
        data: {
          feedback,
          googleReviewUrl: shouldRouteToGoogle ? business?.googleReviewUrl : null,
          message: shouldRouteToGoogle
            ? 'Thank you! We would love it if you shared this on Google.'
            : 'Thank you for your private feedback — the shop owner will review it directly.',
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

feedbackRouter.use(requireAuth, requireTenantAccess);

feedbackRouter.get('/', async (req, res, next) => {
  try {
    const items = await Feedback.find({ businessId: req.business!._id })
      .populate('customerId', 'firstName email')
      .sort({ createdAt: -1 })
      .limit(100);
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

feedbackRouter.patch('/:id/resolve', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const item = await Feedback.findOneAndUpdate(
      { _id: req.params.id, businessId: req.business!._id },
      { $set: { resolved: true } },
      { new: true },
    );
    if (!item) throw new NotFoundError('Feedback not found');
    res.json({ success: true, data: item });
  } catch (err) {
    next(err);
  }
});

feedbackRouter.post(
  '/:id/reply',
  requireRole('owner', 'manager'),
  validateBody(z.object({ ownerResponse: z.string().trim().min(1).max(1000) })),
  async (req, res, next) => {
    try {
      const item = await Feedback.findOneAndUpdate(
        { _id: req.params.id, businessId: req.business!._id },
        {
          $set: {
            ownerResponse: req.body.ownerResponse,
            respondedAt: new Date(),
            respondedByUserId: req.user!._id,
            resolved: true,
          },
        },
        { new: true },
      ).populate('customerId', 'firstName email');
      if (!item) throw new NotFoundError('Feedback not found');
      res.json({ success: true, data: item });
    } catch (err) {
      next(err);
    }
  },
);
