import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import type { UserRole } from '@fourthvisit/shared';
import { User, Business, Staff, type IUser, type IBusiness, type IStaff } from '../models/index.js';
import { verifyAccessToken } from '../utils/crypto.js';
import { env } from '../config/env.js';
import { ForbiddenError, NotFoundError, UnauthorizedError } from '../utils/errors.js';

declare global {
  namespace Express {
    interface Request {
      user?: IUser;
      business?: IBusiness;
      staffMembership?: IStaff;
      effectiveRole?: UserRole;
    }
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (!token) {
      throw new UnauthorizedError('Missing bearer token');
    }

    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub);
    if (!user || !user.isActive) {
      throw new UnauthorizedError('Account is inactive or not found');
    }

    req.user = user;
    req.effectiveRole = user.role;
    next();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      next(err);
      return;
    }
    next(new UnauthorizedError('Invalid or expired access token'));
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const role = req.effectiveRole ?? req.user?.role;
    if (!role) {
      next(new UnauthorizedError());
      return;
    }
    if (role === 'super_admin' || allowedRoles.includes(role)) {
      next();
      return;
    }
    next(new ForbiddenError(`Role "${role}" is not authorized for this action`));
  };
}

/**
 * Strict Admin authorization guard: requires BOTH role === 'super_admin'
 * AND exact match against the single authorized admin email from trusted server env.
 */
export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new UnauthorizedError('Authentication required'));
    return;
  }
  const verifiedEmail = req.user.email.trim().toLowerCase();
  if (req.user.role === 'super_admin' && verifiedEmail === env.adminEmail) {
    req.effectiveRole = 'super_admin';
    next();
    return;
  }
  next(new ForbiddenError('Admin access denied: unauthorized account'));
}

/**
 * Resolves the tenant Business from `x-business-id` header, `req.params.businessId`,
 * or the user's primary owned/staff business, and verifies strict tenant isolation.
 */
export async function requireTenantAccess(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new UnauthorizedError();
    }

    const requestedBusinessId =
      (req.headers['x-business-id'] as string | undefined) ||
      req.params.businessId ||
      (req.query.businessId as string | undefined);

    if (requestedBusinessId && !mongoose.isValidObjectId(requestedBusinessId)) {
      throw new ForbiddenError('Invalid business tenant identifier');
    }

    let business: IBusiness | null = null;
    let staffMembership: IStaff | null = null;

    if (req.user.role === 'super_admin' && requestedBusinessId) {
      business = await Business.findById(requestedBusinessId);
      if (!business) throw new NotFoundError('Business not found');
      req.business = business;
      req.effectiveRole = 'super_admin';
      next();
      return;
    }

    if (requestedBusinessId) {
      business = await Business.findById(requestedBusinessId);
      if (!business) {
        throw new ForbiddenError('Access denied for this business tenant');
      }
      if (business.ownerId.equals(req.user._id)) {
        req.business = business;
        req.effectiveRole = 'owner';
        next();
        return;
      }
      staffMembership = await Staff.findOne({
        businessId: business._id,
        userId: req.user._id,
        status: 'active',
      });
      if (!staffMembership) {
        throw new ForbiddenError('Access denied: you do not belong to this business');
      }
      req.business = business;
      req.staffMembership = staffMembership;
      req.effectiveRole = staffMembership.role;
      next();
      return;
    }

    // Fallback: locate user's owned business or first active staff membership
    business = await Business.findOne({ ownerId: req.user._id, isActive: true }).sort({
      createdAt: 1,
    });
    if (business) {
      req.business = business;
      req.effectiveRole = req.user.role === 'super_admin' ? 'super_admin' : 'owner';
      next();
      return;
    }

    staffMembership = await Staff.findOne({ userId: req.user._id, status: 'active' }).sort({
      createdAt: 1,
    });
    if (staffMembership) {
      business = await Business.findById(staffMembership.businessId);
      if (business) {
        req.business = business;
        req.staffMembership = staffMembership;
        req.effectiveRole = staffMembership.role;
        next();
        return;
      }
    }

    throw new ForbiddenError('No active business found for this account');
  } catch (err) {
    next(err);
  }
}
