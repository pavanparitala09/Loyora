import { Router } from 'express';
import { z } from 'zod';
import { AuditLog, Staff, StampTransaction, User } from '../models/index.js';
import { requireAuth, requireRole, requireTenantAccess } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { hashPassword, randomToken, sha256 } from '../utils/crypto.js';
import { emailService } from '../services/emailService.js';
import { ConflictError, NotFoundError } from '../utils/errors.js';

export const staffRouter = Router();

const createStaffSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128),
  role: z.enum(['manager', 'staff', 'viewer']).default('staff'),
  locationIds: z.array(z.string()).optional().default([]),
  permissions: z.array(z.string()).optional().default([]),
});

staffRouter.use(requireAuth, requireTenantAccess);

staffRouter.get('/', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const staffList = await Staff.find({ businessId: req.business!._id }).sort({ createdAt: 1 });
    res.json({ success: true, data: staffList });
  } catch (err) {
    next(err);
  }
});

staffRouter.post(
  '/',
  requireRole('owner', 'manager'),
  validateBody(createStaffSchema),
  async (req, res, next) => {
    try {
      const { name, email, password, role, locationIds } = req.body as z.infer<
        typeof createStaffSchema
      >;

      const existingMember = await Staff.findOne({
        businessId: req.business!._id,
        email,
        status: { $ne: 'revoked' },
      });
      if (existingMember) {
        throw new ConflictError('Staff member already exists for this business');
      }

      let user = await User.findOne({ email });
      if (!user) {
        user = await User.create({
          name,
          email,
          passwordHash: await hashPassword(password),
          role,
          emailVerified: true,
        });
      }

      const inviteToken = randomToken(16);
      const staff = await Staff.findOneAndUpdate(
        { businessId: req.business!._id, email },
        {
          $set: {
            userId: user._id,
            name,
            email,
            role,
            locationIds,
            status: 'active',
            inviteTokenHash: sha256(inviteToken),
            invitedBy: req.user!._id,
          },
        },
        { upsert: true, new: true },
      );

      await AuditLog.create({
        businessId: req.business!._id,
        actorUserId: req.user!._id,
        action: 'staff.created',
        resourceType: 'Staff',
        resourceId: staff._id.toString(),
        metadata: { email, role },
      });

      await emailService.send({
        to: email,
        subject: `You've been added to ${req.business!.name} on FourthVisit`,
        text: `Hi ${name}, sign in with ${email} to operate the counter station for ${req.business!.name}.`,
      });

      res.status(201).json({ success: true, data: staff });
    } catch (err) {
      next(err);
    }
  },
);

staffRouter.patch('/:id', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const staff = await Staff.findOne({ _id: req.params.id, businessId: req.business!._id });
    if (!staff) throw new NotFoundError('Staff member not found');

    if (req.body.role && staff.role !== 'owner') staff.role = req.body.role;
    if (Array.isArray(req.body.locationIds)) staff.locationIds = req.body.locationIds;
    if (Array.isArray(req.body.permissions)) staff.permissions = req.body.permissions;
    if (req.body.status && staff.role !== 'owner') staff.status = req.body.status;
    await staff.save();

    res.json({ success: true, data: staff });
  } catch (err) {
    next(err);
  }
});

staffRouter.delete('/:id', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const staff = await Staff.findOne({
      _id: req.params.id,
      businessId: req.business!._id,
      role: { $ne: 'owner' },
    });
    if (!staff) throw new NotFoundError('Staff member not found');

    staff.status = 'revoked';
    await staff.save();

    await AuditLog.create({
      businessId: req.business!._id,
      actorUserId: req.user!._id,
      action: 'staff.revoked',
      resourceType: 'Staff',
      resourceId: staff._id.toString(),
    });

    res.json({ success: true, data: { revoked: true } });
  } catch (err) {
    next(err);
  }
});

staffRouter.get('/activity', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const logs = await AuditLog.find({ businessId: req.business!._id })
      .sort({ createdAt: -1 })
      .limit(50);
    const stampsByStaff = await StampTransaction.aggregate([
      { $match: { businessId: req.business!._id, staffId: { $ne: null } } },
      { $group: { _id: '$staffId', count: { $sum: 1 } } },
    ]);
    res.json({ success: true, data: { logs, stampsByStaff } });
  } catch (err) {
    next(err);
  }
});
