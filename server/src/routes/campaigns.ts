import { Router } from 'express';
import { z } from 'zod';
import { Campaign, Message } from '../models/index.js';
import { requireAuth, requireRole, requireTenantAccess } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { campaignService } from '../services/campaignService.js';
import { queueService } from '../services/queueService.js';
import { NotFoundError } from '../utils/errors.js';

export const campaignsRouter = Router();

const campaignSchema = z.object({
  name: z.string().trim().min(2).max(120),
  type: z.enum(['broadcast', 'win_back', 'birthday', 'review_request']).default('broadcast'),
  audience: z.enum(['all', 'regulars', 'close_to_reward', 'inactive']).default('all'),
  channel: z.enum(['wallet_lockscreen', 'email', 'whatsapp']).default('wallet_lockscreen'),
  messageTitle: z.string().trim().min(2).max(120),
  messageBody: z.string().trim().min(2).max(500),
  scheduledFor: z.string().datetime().optional(),
  sendNow: z.boolean().optional(),
});

campaignsRouter.use(requireAuth, requireTenantAccess);

campaignsRouter.get('/', async (req, res, next) => {
  try {
    const [campaigns, recentMessages] = await Promise.all([
      Campaign.find({ businessId: req.business!._id }).sort({ createdAt: -1 }).limit(50),
      Message.find({ businessId: req.business!._id }).sort({ createdAt: -1 }).limit(50),
    ]);
    res.json({
      success: true,
      data: {
        campaigns,
        recentMessages,
        channels: {
          wallet_lockscreen: { supported: true, label: 'Wallet Lock Screen' },
          email: { supported: true, label: 'Transactional Email' },
          whatsapp: {
            supported: false,
            label: 'WhatsApp Business (Requires external BSP credentials)',
          },
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

campaignsRouter.post(
  '/',
  requireRole('owner', 'manager'),
  validateBody(campaignSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof campaignSchema>;
      const scheduledDate = body.scheduledFor ? new Date(body.scheduledFor) : undefined;
      const delayMs = scheduledDate ? Math.max(0, scheduledDate.getTime() - Date.now()) : 0;

      const campaign = await Campaign.create({
        businessId: req.business!._id,
        name: body.name,
        type: body.type,
        audience: body.audience,
        channel: body.channel,
        messageTitle: body.messageTitle,
        messageBody: body.messageBody,
        status: body.sendNow ? 'sending' : scheduledDate ? 'scheduled' : 'draft',
        scheduledFor: scheduledDate,
      });

      if (body.sendNow || scheduledDate) {
        await queueService.enqueueCampaign(campaign._id, req.business!._id, delayMs);
      }

      const refreshed = await Campaign.findById(campaign._id);
      res.status(201).json({ success: true, data: refreshed });
    } catch (err) {
      next(err);
    }
  },
);

campaignsRouter.post('/:id/send', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const campaign = await Campaign.findOne({ _id: req.params.id, businessId: req.business!._id });
    if (!campaign) throw new NotFoundError('Campaign not found');

    const updated = await campaignService.dispatchCampaign(campaign._id, req.business!._id);
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

campaignsRouter.post('/win-back/scan', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const overdue = await campaignService.runOverdueWinBackScan(req.business!._id);
    res.json({
      success: true,
      data: {
        overdueCount: overdue.length,
        customers: overdue.map((c) => ({
          id: c._id,
          firstName: c.firstName,
          segment: c.segment,
          lastVisitAt: c.lastVisitAt,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});
