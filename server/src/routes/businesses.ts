import { Router } from 'express';
import { z } from 'zod';
import { CATEGORY_PRESETS } from '@fourthvisit/shared';
import {
  AuditLog,
  Business,
  Location,
  LoyaltyProgram,
  Staff,
  Subscription,
} from '../models/index.js';
import { requireAuth, requireRole, requireTenantAccess } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { storageService, uploadMiddleware } from '../services/storageService.js';
import { slugify } from '../utils/crypto.js';
import { env } from '../config/env.js';

export const businessesRouter = Router();

const onboardingSchema = z.object({
  name: z.string().trim().min(2).max(100),
  category: z.enum([
    'cafe',
    'barber',
    'bakery',
    'nails',
    'lashes',
    'gym',
    'florist',
    'pet_grooming',
    'custom',
  ]),
  address: z.string().trim().min(2).max(240),
  contactPhone: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d{10}$/.test(v), 'Enter a valid 10-digit mobile number')
    .optional()
    .default(''),
  websiteUrl: z.string().trim().max(240).optional().default(''),
  timezone: z.string().trim().default('America/New_York'),
  averageTicketCents: z.number().int().min(100).max(10000000).default(10000),
  googleReviewUrl: z.string().trim().max(300).optional().default(''),
  googleReviewThresholdVisits: z.number().int().min(1).max(50).default(3),
});

const createBusinessSchema = z.object({
  name: z.string().trim().min(2).max(100),
  category: z
    .enum([
      'cafe',
      'barber',
      'bakery',
      'nails',
      'lashes',
      'gym',
      'florist',
      'pet_grooming',
      'custom',
    ])
    .default('cafe'),
  address: z.string().trim().min(2).max(240).default('Main Street'),
});

businessesRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const owned = await Business.find({ ownerId: req.user!._id, isActive: true });
    const staff = await Staff.find({ userId: req.user!._id, status: 'active' });
    const staffBiz =
      staff.length > 0
        ? await Business.find({
            _id: { $in: staff.map((s) => s.businessId) },
            isActive: true,
          })
        : [];
    const merged = new Map<string, (typeof owned)[number]>();
    for (const b of [...owned, ...staffBiz]) merged.set(b._id.toString(), b);
    res.json({ success: true, data: Array.from(merged.values()) });
  } catch (err) {
    next(err);
  }
});

businessesRouter.post('/', requireAuth, validateBody(createBusinessSchema), async (req, res, next) => {
  try {
    const { name, category, address } = req.body;
    const baseSlug = slugify(name);
    let slug = baseSlug;
    let suffix = 1;
    while (await Business.exists({ slug })) {
      slug = `${baseSlug}-${suffix++}`;
    }

    const business = await Business.create({
      ownerId: req.user!._id,
      name,
      slug,
      category,
      contactEmail: req.user!.email,
      onboardingCompleted: true,
    });

    const location = await Location.create({
      businessId: business._id,
      name: 'Main Location',
      slug: 'main',
      address,
      isPrimary: true,
    });

    await Staff.create({
      businessId: business._id,
      userId: req.user!._id,
      name: req.user!.name,
      email: req.user!.email,
      role: 'owner',
      locationIds: [location._id],
      status: 'active',
    });

    const preset = CATEGORY_PRESETS[category as keyof typeof CATEGORY_PRESETS] ?? CATEGORY_PRESETS.cafe;
    await LoyaltyProgram.create({
      businessId: business._id,
      name: `${name} Loyalty Card`,
      cardType: 'stamp',
      isActive: true,
      isDefault: true,
      appearance: {
        shopName: name,
        category,
        primaryColor: preset.primaryColor,
        secondaryColor: preset.secondaryColor,
        address,
        contactInfo: req.user!.email,
      },
      stampConfig: {
        totalStamps: preset.defaultStamps,
        rewardName: preset.defaultRewardName,
        autoReset: true,
        halfwayRewardEnabled: false,
      },
    });

    await Subscription.create({
      businessId: business._id,
      plan: 'free',
      status: 'active',
      freeStampAllowance: env.pricing.freeStampLimit,
    });

    res.status(201).json({ success: true, data: business });
  } catch (err) {
    next(err);
  }
});

businessesRouter.get('/current', requireAuth, requireTenantAccess, async (req, res) => {
  res.json({
    success: true,
    data: {
      business: req.business,
      role: req.effectiveRole,
    },
  });
});

businessesRouter.post(
  '/onboarding',
  requireAuth,
  requireTenantAccess,
  requireRole('owner', 'manager'),
  validateBody(onboardingSchema),
  async (req, res, next) => {
    try {
      const business = req.business!;
      const body = req.body as z.infer<typeof onboardingSchema>;

      business.name = body.name;
      business.category = body.category;
      business.contactPhone = body.contactPhone;
      business.websiteUrl = body.websiteUrl;
      business.timezone = body.timezone;
      business.averageTicketCents = body.averageTicketCents;
      business.googleReviewUrl = body.googleReviewUrl;
      business.googleReviewThresholdVisits = body.googleReviewThresholdVisits;
      business.onboardingCompleted = true;
      await business.save();

      await Location.findOneAndUpdate(
        { businessId: business._id, isPrimary: true },
        { $set: { address: body.address } },
      );

      await LoyaltyProgram.updateMany(
        { businessId: business._id },
        {
          $set: {
            'appearance.shopName': body.name,
            'appearance.category': body.category,
            'appearance.address': body.address,
          },
        },
      );

      await AuditLog.create({
        businessId: business._id,
        actorUserId: req.user!._id,
        action: 'business.onboarding.completed',
        resourceType: 'Business',
        resourceId: business._id.toString(),
      });

      res.json({ success: true, data: business });
    } catch (err) {
      next(err);
    }
  },
);

businessesRouter.patch(
  '/current',
  requireAuth,
  requireTenantAccess,
  requireRole('owner', 'manager'),
  async (req, res, next) => {
    try {
      const allowedFields = [
        'name',
        'category',
        'description',
        'logoUrl',
        'websiteUrl',
        'contactEmail',
        'contactPhone',
        'timezone',
        'averageTicketCents',
        'googleReviewUrl',
        'googleReviewThresholdVisits',
        'quietHours',
      ] as const;

      const business = req.business!;
      if (req.body.contactPhone !== undefined) {
        const cleanPhone = String(req.body.contactPhone ?? '').trim();
        if (cleanPhone && !/^\d{10}$/.test(cleanPhone)) {
          res.status(400).json({
            success: false,
            error: { message: 'Enter a valid 10-digit mobile number' },
          });
          return;
        }
        req.body.contactPhone = cleanPhone;
      }
      if (req.body.contactEmail !== undefined) {
        const cleanEmail = String(req.body.contactEmail ?? '').trim().toLowerCase();
        if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          res.status(400).json({
            success: false,
            error: { message: 'Enter a valid email address' },
          });
          return;
        }
        req.body.contactEmail = cleanEmail;
      }
      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          (business as unknown as Record<string, unknown>)[field] = req.body[field];
        }
      }
      await business.save();
      res.json({ success: true, data: business });
    } catch (err) {
      next(err);
    }
  },
);

businessesRouter.post(
  '/upload',
  requireAuth,
  requireTenantAccess,
  uploadMiddleware.single('file'),
  async (req, res, next) => {
    try {
      if (!req.file) {
        res.status(400).json({
          success: false,
          error: { code: 'BAD_REQUEST', message: 'Image file is required' },
        });
        return;
      }
      const asset = await storageService.saveImage(req.file, req.business!._id.toString());
      res.json({ success: true, data: asset });
    } catch (err) {
      next(err);
    }
  },
);
