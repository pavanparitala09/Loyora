import { Router } from 'express';
import { z } from 'zod';
import { AuditLog, SupportMessage } from '../models/index.js';
import { requireAuth, requireTenantAccess } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { emailService } from '../services/emailService.js';
import { env } from '../config/env.js';

export const supportRouter = Router();

supportRouter.use(requireAuth, requireTenantAccess);

supportRouter.get('/messages', async (req, res, next) => {
  try {
    const messages = await SupportMessage.find({ businessId: req.business!._id })
      .sort({ createdAt: -1 })
      .limit(50);
    res.json({ success: true, data: messages });
  } catch (err) {
    next(err);
  }
});

supportRouter.post(
  '/messages',
  validateBody(
    z.object({
      subject: z.string().trim().min(3, 'Subject must be at least 3 characters').max(120),
      message: z.string().trim().min(5, 'Message must be at least 5 characters').max(2000),
    }),
  ),
  async (req, res, next) => {
    try {
      const { subject, message } = req.body as { subject: string; message: string };
      const created = await SupportMessage.create({
        businessId: req.business!._id,
        senderUserId: req.user!._id,
        senderName: req.user!.name,
        senderEmail: req.user!.email,
        senderPhone: req.user!.phone || req.business!.contactPhone || '',
        subject,
        message,
        status: 'open',
      });

      await AuditLog.create({
        businessId: req.business!._id,
        actorUserId: req.user!._id,
        action: 'support.message.sent',
        resourceType: 'SupportMessage',
        resourceId: created._id.toString(),
        metadata: { subject },
      }).catch(() => {});

      await emailService
        .send({
          to: env.adminEmail,
          subject: `[LOYORA Support] ${subject} — ${req.business!.name}`,
          html: `<p><strong>Business:</strong> ${req.business!.name}</p><p><strong>From:</strong> ${req.user!.name} (${req.user!.email}${created.senderPhone ? `, ${created.senderPhone}` : ''})</p><p><strong>Message:</strong></p><p>${message.replace(/</g, '&lt;').replace(/\n/g, '<br/>')}</p>`,
          text: `${req.business!.name} (${req.user!.email}): ${message}`,
        })
        .catch(() => {});

      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  },
);
