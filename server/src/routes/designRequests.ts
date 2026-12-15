import { Router } from 'express';
import { z } from 'zod';
import { DesignRequest } from '../models/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { emailService } from '../services/emailService.js';
import { storageService, uploadMiddleware } from '../services/storageService.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';

export const designRequestsRouter = Router();

const createSchema = z.object({
  shopName: z.string().trim().min(2),
  ownerName: z.string().trim().min(2),
  email: z.string().trim().email().toLowerCase(),
  category: z.string().trim().min(1),
  instagramHandle: z.string().trim().optional(),
  desiredReward: z.string().trim().min(2),
  designInstructions: z.string().trim().optional(),
  websiteUrl: z.string().trim().optional(),
  consent: z.union([z.literal('true'), z.literal(true)]),
});

designRequestsRouter.post(
  '/',
  uploadMiddleware.fields([
    { name: 'logo', maxCount: 1 },
    { name: 'photos', maxCount: 4 },
  ]),
  async (req, res, next) => {
    try {
      const parsed = createSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new BadRequestError('Invalid design request submission', parsed.error.flatten());
      }

      const files = req.files as Record<string, Express.Multer.File[]> | undefined;
      let logoUrl = '';
      const photoUrls: string[] = [];

      if (files?.logo?.[0]) {
        const uploaded = await storageService.saveImage(files.logo[0], 'design-requests');
        logoUrl = uploaded.url;
      }
      if (files?.photos?.length) {
        for (const f of files.photos) {
          const uploaded = await storageService.saveImage(f, 'design-requests');
          photoUrls.push(uploaded.url);
        }
      }

      const doc = await DesignRequest.create({
        shopName: parsed.data.shopName,
        ownerName: parsed.data.ownerName,
        email: parsed.data.email,
        category: parsed.data.category,
        instagramHandle: parsed.data.instagramHandle,
        desiredReward: parsed.data.desiredReward,
        designInstructions: parsed.data.designInstructions,
        websiteUrl: parsed.data.websiteUrl,
        logoUrl,
        photoUrls,
        consentGiven: true,
        status: 'new',
      });

      await emailService.send({
        to: doc.email,
        subject: `We received your free card design request for ${doc.shopName}`,
        text: `Hi ${doc.ownerName}, our design team received your request (${doc._id}). Desired reward: ${doc.desiredReward}.`,
      });

      res.status(201).json({
        success: true,
        data: { requestId: doc._id.toString(), status: doc.status },
      });
    } catch (err) {
      next(err);
    }
  },
);

designRequestsRouter.get(
  '/',
  requireAuth,
  requireRole('super_admin'),
  async (req, res, next) => {
    try {
      const status = req.query.status as string | undefined;
      const filter = status ? { status } : {};
      const items = await DesignRequest.find(filter).sort({ createdAt: -1 }).limit(100);
      res.json({ success: true, data: items });
    } catch (err) {
      next(err);
    }
  },
);

designRequestsRouter.patch(
  '/:id',
  requireAuth,
  requireRole('super_admin'),
  async (req, res, next) => {
    try {
      const doc = await DesignRequest.findById(req.params.id);
      if (!doc) throw new NotFoundError('Design request not found');
      if (req.body.status) doc.status = req.body.status;
      if (req.body.adminNotes !== undefined) doc.adminNotes = req.body.adminNotes;
      doc.reviewedByUserId = req.user!._id;
      await doc.save();
      res.json({ success: true, data: doc });
    } catch (err) {
      next(err);
    }
  },
);
