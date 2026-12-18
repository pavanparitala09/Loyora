import { Router } from 'express';
import { LoyaltyCard, Notification } from '../models/index.js';
import { requireAuth, requireTenantAccess } from '../middleware/auth.js';
import { NotFoundError } from '../utils/errors.js';

export const notificationsRouter = Router();

// Customer notifications for guest card page
notificationsRouter.get('/public/:publicToken', async (req, res, next) => {
  try {
    const card = await LoyaltyCard.findOne({
      publicToken: req.params.publicToken,
      status: { $ne: 'deleted' },
    });
    if (!card) throw new NotFoundError('Loyalty card not found');

    const items = await Notification.find({
      businessId: card.businessId,
      recipientType: 'customer',
      customerId: card.customerId,
    })
      .sort({ createdAt: -1 })
      .limit(30);

    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.use(requireAuth, requireTenantAccess);

notificationsRouter.get('/', async (req, res, next) => {
  try {
    const [items, unreadCount] = await Promise.all([
      Notification.find({
        businessId: req.business!._id,
        recipientType: 'owner',
      })
        .sort({ createdAt: -1 })
        .limit(60),
      Notification.countDocuments({
        businessId: req.business!._id,
        recipientType: 'owner',
        readAt: null,
      }),
    ]);

    res.json({ success: true, data: { items, unreadCount } });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch('/:id/read', async (req, res, next) => {
  try {
    const updated = await Notification.findOneAndUpdate(
      { _id: req.params.id, businessId: req.business!._id, recipientType: 'owner' },
      { $set: { readAt: new Date() } },
      { new: true },
    );
    if (!updated) throw new NotFoundError('Notification not found');
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post('/read-all', async (req, res, next) => {
  try {
    await Notification.updateMany(
      { businessId: req.business!._id, recipientType: 'owner', readAt: null },
      { $set: { readAt: new Date() } },
    );
    res.json({ success: true, data: { updated: true } });
  } catch (err) {
    next(err);
  }
});
