import { Router } from 'express';
import { z } from 'zod';
import { Location, Visit } from '../models/index.js';
import { requireAuth, requireRole, requireTenantAccess } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { slugify } from '../utils/crypto.js';
import { NotFoundError } from '../utils/errors.js';

export const locationsRouter = Router();

const locationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  address: z.string().trim().min(2).max(240),
  city: z.string().trim().max(100).optional(),
  country: z.string().trim().max(100).optional(),
  coordinates: z
    .object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
    })
    .optional(),
  openingHours: z.record(z.string()).optional(),
  nearbyAlertMessage: z.string().trim().max(160).optional(),
  isPrimary: z.boolean().optional(),
});

locationsRouter.get('/autocomplete', async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  if (q.length < 3) {
    res.json({ success: true, data: [] });
    return;
  }

  try {
    const googleKey = process.env.GOOGLE_MAPS_API_KEY;
    if (googleKey) {
      const gRes = await fetch(
        `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(
          q,
        )}&key=${encodeURIComponent(googleKey)}`,
      );
      const gJson = (await gRes.json()) as {
        predictions?: Array<{
          description: string;
          structured_formatting?: { main_text?: string; secondary_text?: string };
        }>;
      };
      if (gJson.predictions?.length) {
        res.json({
          success: true,
          data: gJson.predictions.map((p) => ({
            displayName: p.description,
            mainText: p.structured_formatting?.main_text ?? p.description,
            secondaryText: p.structured_formatting?.secondary_text ?? '',
            lat: 0,
            lng: 0,
          })),
        });
        return;
      }
    }

    const osmRes = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=5&q=${encodeURIComponent(
        q,
      )}`,
      {
        headers: {
          'User-Agent': 'FourthVisit-SaaS/1.0 (address-autocomplete)',
          Accept: 'application/json',
        },
      },
    );
    const osmJson = (await osmRes.json()) as Array<{
      display_name: string;
      lat: string;
      lon: string;
      name?: string;
    }>;

    res.json({
      success: true,
      data: osmJson.map((item) => {
        const parts = item.display_name.split(',');
        return {
          displayName: item.display_name,
          mainText: item.name || parts[0]?.trim() || item.display_name,
          secondaryText: parts.slice(1).join(',').trim(),
          lat: Number.parseFloat(item.lat),
          lng: Number.parseFloat(item.lon),
        };
      }),
    });
  } catch {
    res.json({ success: true, data: [] });
  }
});

locationsRouter.use(requireAuth, requireTenantAccess);

locationsRouter.get('/', async (req, res, next) => {
  try {
    const locations = await Location.find({ businessId: req.business!._id, isActive: true }).sort({
      isPrimary: -1,
      createdAt: 1,
    });
    const visitCounts = await Visit.aggregate([
      { $match: { businessId: req.business!._id } },
      { $group: { _id: '$locationId', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(visitCounts.map((v) => [String(v._id), v.count as number]));

    res.json({
      success: true,
      data: locations.map((l) => ({
        ...l.toObject(),
        visitCount: countMap.get(l._id.toString()) ?? 0,
      })),
    });
  } catch (err) {
    next(err);
  }
});

locationsRouter.post(
  '/',
  requireRole('owner', 'manager'),
  validateBody(locationSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof locationSchema>;
      const baseSlug = slugify(body.name);
      let slug = baseSlug;
      let i = 1;
      while (await Location.exists({ businessId: req.business!._id, slug })) {
        slug = `${baseSlug}-${i++}`;
      }

      if (body.isPrimary) {
        await Location.updateMany(
          { businessId: req.business!._id },
          { $set: { isPrimary: false } },
        );
      }

      const loc = await Location.create({
        businessId: req.business!._id,
        ...body,
        slug,
      });
      res.status(201).json({ success: true, data: loc });
    } catch (err) {
      next(err);
    }
  },
);

locationsRouter.patch(
  '/:id',
  requireRole('owner', 'manager'),
  async (req, res, next) => {
    try {
      const loc = await Location.findOne({ _id: req.params.id, businessId: req.business!._id });
      if (!loc) throw new NotFoundError('Location not found');
      Object.assign(loc, req.body);
      await loc.save();
      res.json({ success: true, data: loc });
    } catch (err) {
      next(err);
    }
  },
);

locationsRouter.delete('/:id', requireRole('owner'), async (req, res, next) => {
  try {
    const loc = await Location.findOneAndUpdate(
      { _id: req.params.id, businessId: req.business!._id, isPrimary: false },
      { $set: { isActive: false } },
      { new: true },
    );
    if (!loc) throw new NotFoundError('Non-primary location not found');
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});
