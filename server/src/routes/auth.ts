import { Router, type Response } from 'express';
import {
  CATEGORY_PRESETS,
  completeRoleSchema,
  googleAuthSchema,
  updateProfileSchema,
} from '@fourthvisit/shared';
import {
  AuditLog,
  Business,
  Customer,
  Location,
  LoyaltyCard,
  LoyaltyProgram,
  Staff,
  Subscription,
  User,
} from '../models/index.js';
import { env } from '../config/env.js';
import { validateBody } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { verifyGoogleIdToken } from '../services/googleAuthService.js';
import {
  randomToken,
  sha256,
  signAccessToken,
  slugify,
} from '../utils/crypto.js';
import {
  AppError,
  BadRequestError,
  ConflictError,
  UnauthorizedError,
} from '../utils/errors.js';

export const authRouter = Router();

const REFRESH_COOKIE_NAME = 'fv_refresh_token';

async function getUserBusinesses(userId: string) {
  const owned = await Business.find({ ownerId: userId, isActive: true }).sort({ createdAt: 1 });
  const staffRecords = await Staff.find({ userId, status: 'active' });
  const staffBizIds = staffRecords.map((s) => s.businessId);
  const staffBusinesses =
    staffBizIds.length > 0
      ? await Business.find({ _id: { $in: staffBizIds }, isActive: true })
      : [];

  const map = new Map<string, (typeof owned)[number]>();
  for (const b of [...owned, ...staffBusinesses]) {
    map.set(b._id.toString(), b);
  }
  return Array.from(map.values()).map((b) => ({
    id: b._id.toString(),
    name: b.name,
    slug: b.slug,
    category: b.category,
    status: b.status ?? 'active',
    onboardingCompleted: b.onboardingCompleted,
  }));
}

export async function ensureBusinessProvisioned(params: {
  business: import('../models/index.js').IBusiness;
  userId: import('mongoose').Types.ObjectId;
  ownerName: string;
  email: string;
  category: keyof typeof CATEGORY_PRESETS;
}) {
  const { business, userId, ownerName, email, category } = params;

  let location = await Location.findOne({ businessId: business._id }).sort({ isPrimary: -1, createdAt: 1 });
  if (!location) {
    location = await Location.create({
      businessId: business._id,
      name: 'Main Location',
      slug: 'main',
      address: 'Update your shop address',
      isPrimary: true,
    });
  }

  const existingStaff = await Staff.findOne({ businessId: business._id, userId });
  if (!existingStaff) {
    await Staff.create({
      businessId: business._id,
      userId,
      name: ownerName,
      email,
      role: 'owner',
      locationIds: [location._id],
      status: 'active',
    }).catch(async (err: { code?: number }) => {
      if (err?.code !== 11000) throw err;
    });
  }

  const existingProgram = await LoyaltyProgram.findOne({ businessId: business._id });
  if (!existingProgram) {
    const preset = CATEGORY_PRESETS[category] ?? CATEGORY_PRESETS.cafe;
    await LoyaltyProgram.create({
      businessId: business._id,
      name: `${business.name} Loyalty Card`,
      cardType: 'stamp',
      isActive: true,
      isDefault: true,
      visitCooldownMinutes: 15,
      appearance: {
        shopName: business.name,
        category,
        primaryColor: preset.primaryColor,
        secondaryColor: preset.secondaryColor,
        address: location.address,
        contactInfo: email,
      },
      stampConfig: {
        totalStamps: preset.defaultStamps,
        rewardName: preset.defaultRewardName,
        autoReset: true,
        halfwayRewardEnabled: false,
        halfwayRewardName: '',
      },
    });
  }

  const existingSub = await Subscription.findOne({ businessId: business._id });
  if (!existingSub) {
    await Subscription.create({
      businessId: business._id,
      plan: 'free',
      billingCycle: 'free',
      status: 'active',
      maxLoyaltyCards: env.pricing.freeMaxCards,
      freeStampAllowance: env.pricing.freeStampLimit,
      freeStampsUsed: 0,
    }).catch(async (err: { code?: number }) => {
      if (err?.code !== 11000) throw err;
    });
  }

  return business;
}

export async function createBusinessForOwner(params: {
  userId: import('mongoose').Types.ObjectId;
  ownerName: string;
  email: string;
  phone?: string;
  businessName: string;
  category: keyof typeof CATEGORY_PRESETS;
}) {
  const { userId, ownerName, email, phone, businessName, category } = params;

  // Recover existing partially-provisioned business instead of creating duplicates
  let business = await Business.findOne({ ownerId: userId, isActive: true }).sort({ createdAt: 1 });
  if (!business) {
    const baseSlug = slugify(businessName);
    let slug = baseSlug;
    let suffix = 1;
    while (await Business.exists({ slug })) {
      slug = `${baseSlug}-${suffix++}`;
    }

    business = await Business.create({
      ownerId: userId,
      name: businessName,
      slug,
      category,
      contactEmail: email,
      contactPhone: phone || '',
      onboardingCompleted: false,
      status: 'active',
    });
  }

  await ensureBusinessProvisioned({ business, userId, ownerName, email, category });
  return business;
}

function setRefreshCookie(res: Response, rawToken: string) {
  res.cookie(REFRESH_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: env.isProd ? 'none' : 'lax',
    secure: env.isProd,
    maxAge: env.refreshTokenTtlDays * 24 * 60 * 60 * 1000,
  });
}

function serializeUser(user: import('../models/index.js').IUser) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone ?? '',
    phoneVerified: Boolean(user.phoneVerified),
    avatarUrl: user.avatarUrl ?? '',
    role: user.role,
    accountTypeSelected: user.accountTypeSelected,
    emailVerified: user.emailVerified,
  };
}

function resolveRedirectPath(user: import('../models/index.js').IUser, businesses: Array<{ onboardingCompleted: boolean }>): string {
  if (user.role === 'super_admin' && user.email.toLowerCase() === env.adminEmail) {
    return '/admin';
  }
  if (!user.accountTypeSelected) {
    return '/select-role';
  }
  if (user.role === 'customer') {
    return '/customer';
  }
  if (businesses.length === 0 || !businesses[0].onboardingCompleted) {
    return '/onboarding';
  }
  return '/dashboard';
}

// Public OAuth configuration (Client ID only — NEVER returns Client Secret)
authRouter.get('/config', (_req, res) => {
  res.json({
    success: true,
    data: {
      googleClientId: env.googleOauth.clientId,
      configured: Boolean(env.googleOauth.clientId),
      adminEmailHintConfigured: Boolean(env.adminEmail),
    },
  });
});

// Unified Google Sign-In / Sign-Up endpoint (ONLY authentication method)
authRouter.post('/google', validateBody(googleAuthSchema), async (req, res, next) => {
  try {
    const { credential, accountType, phone, businessName, category } = req.body as {
      credential: string;
      accountType?: 'owner' | 'customer';
      phone?: string;
      businessName?: string;
      category?: keyof typeof CATEGORY_PRESETS;
    };
    const cleanPhone = phone?.trim() || '';

    const googleProfile = await verifyGoogleIdToken(credential);
    const isAuthorizedAdmin =
      googleProfile.email === env.adminEmail &&
      googleProfile.emailVerified &&
      googleProfile.emailAuthoritative;

    const saveUserHandlingEmailConflict = async (doc: import('../models/index.js').IUser) => {
      try {
        await doc.save();
      } catch (err) {
        const mongoErr = err as { code?: number; keyPattern?: Record<string, unknown> };
        if (mongoErr?.code === 11000 && mongoErr?.keyPattern?.email) {
          throw new ConflictError(
            'This Google email address is already associated with another account',
            'EMAIL_ALREADY_IN_USE',
          );
        }
        throw err;
      }
    };

    // CR-07: Primary lookup strictly by Google subject (sub)
    let user = await User.findOne({ googleSub: googleProfile.sub });
    let isNewUser = false;

    if (!user) {
      const emailMatch = await User.findOne({ email: googleProfile.email });
      if (emailMatch) {
        if (!googleProfile.emailVerified) {
          throw new UnauthorizedError(
            'Verified Google email is required to link an existing account',
          );
        }
        if (!googleProfile.emailAuthoritative) {
          throw new AppError(
            403,
            'Additional email ownership verification is required before linking an existing account for this email domain.',
            'EMAIL_NOT_AUTHORITATIVE',
          );
        }
        if (emailMatch.googleSub && emailMatch.googleSub !== googleProfile.sub) {
          throw new ConflictError(
            'This email is already linked to a different Google account',
            'GOOGLE_IDENTITY_CONFLICT',
          );
        }
        user = emailMatch;
      }
    }

    if (!user) {
      isNewUser = true;
      const assignedRole = isAuthorizedAdmin
        ? 'super_admin'
        : accountType === 'customer'
          ? 'customer'
          : 'owner';
      const hasPickedType = isAuthorizedAdmin || Boolean(accountType);

      user = await User.create({
        name: googleProfile.name,
        email: googleProfile.email,
        phone: cleanPhone,
        phoneVerified: false,
        googleSub: googleProfile.sub,
        avatarUrl: googleProfile.picture,
        role: assignedRole,
        accountTypeSelected: hasPickedType,
        emailVerified: Boolean(googleProfile.emailVerified),
        emailAuthoritative: Boolean(googleProfile.emailAuthoritative),
        hostedDomain: googleProfile.hostedDomain,
        isActive: true,
        lastLoginAt: new Date(),
      });
    } else {
      if (!user.isActive) {
        throw new UnauthorizedError('Your account has been deactivated');
      }
      if (user.googleSub && user.googleSub !== googleProfile.sub) {
        throw new ConflictError(
          'This email is already linked to a different Google account',
          'GOOGLE_IDENTITY_CONFLICT',
        );
      }
      user.googleSub = googleProfile.sub;
      user.name = user.name || googleProfile.name;
      if (cleanPhone && cleanPhone !== (user.phone ?? '')) {
        user.phone = cleanPhone;
        user.phoneVerified = false;
      }
      if (googleProfile.picture) user.avatarUrl = googleProfile.picture;

      if (user.email !== googleProfile.email) {
        if (!googleProfile.emailVerified) {
          throw new UnauthorizedError(
            'Your Google account email must be verified before updating your email address',
          );
        }
        const existingEmailOwner = await User.findOne({
          email: googleProfile.email,
          _id: { $ne: user._id },
        });
        if (existingEmailOwner) {
          throw new ConflictError(
            'This Google email address is already associated with another account',
            'EMAIL_ALREADY_IN_USE',
          );
        }
        user.email = googleProfile.email;
        user.emailVerified = true;
        user.emailAuthoritative = Boolean(googleProfile.emailAuthoritative);
        user.hostedDomain = googleProfile.hostedDomain;
      } else {
        user.emailVerified = Boolean(googleProfile.emailVerified);
        user.emailAuthoritative = Boolean(googleProfile.emailAuthoritative);
        user.hostedDomain = googleProfile.hostedDomain;
      }

      user.lastLoginAt = new Date();
      if (isAuthorizedAdmin) {
        user.role = 'super_admin';
        user.accountTypeSelected = true;
      } else if (user.role === 'super_admin') {
        // Security invariant: nobody other than env.adminEmail can hold super_admin
        user.role = 'owner';
      }
    }

    // Create or recover business provisioning when signing up via Signup Wizard
    let businesses = await getUserBusinesses(user._id.toString());
    if (!isAuthorizedAdmin && accountType === 'owner' && businessName) {
      user.role = 'owner';
      user.accountTypeSelected = true;
      await saveUserHandlingEmailConflict(user);
      await createBusinessForOwner({
        userId: user._id,
        ownerName: user.name,
        email: user.email,
        phone: user.phone,
        businessName,
        category: category ?? 'cafe',
      });
      businesses = await getUserBusinesses(user._id.toString());
    } else if (!isAuthorizedAdmin && user.role === 'owner' && businesses.length > 0) {
      const primary = await Business.findById(businesses[0].id);
      if (primary && primary.ownerId.equals(user._id)) {
        await ensureBusinessProvisioned({
          business: primary,
          userId: user._id,
          ownerName: user.name,
          email: user.email,
          category: (primary.category as keyof typeof CATEGORY_PRESETS) ?? 'cafe',
        });
      }
    }

    // Mint session tokens
    const refreshToken = randomToken(32);
    user.sessions = [
      ...user.sessions.filter((s) => s.expiresAt > new Date()).slice(-9),
      {
        tokenHash: sha256(refreshToken),
        userAgent: req.headers['user-agent'],
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + env.refreshTokenTtlDays * 24 * 60 * 60 * 1000),
      },
    ];
    await saveUserHandlingEmailConflict(user);

    if (isAuthorizedAdmin) {
      await AuditLog.create({
        businessId: businesses[0]?.id ?? user._id,
        actorUserId: user._id,
        action: 'admin.login.google',
        resourceType: 'User',
        resourceId: user._id.toString(),
        metadata: { email: user.email },
      }).catch(() => {});
    }

    const accessToken = signAccessToken({
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
    });
    setRefreshCookie(res, refreshToken);

    res.json({
      success: true,
      data: {
        accessToken,
        user: serializeUser(user),
        business: businesses[0] ?? null,
        businesses,
        isNewUser,
        needsAccountType: !isAuthorizedAdmin && !user.accountTypeSelected,
        redirectTo: resolveRedirectPath(user, businesses),
      },
    });
  } catch (err) {
    next(err);
  }
});

// First-time Google user selects Business Owner or Customer (never super_admin)
authRouter.post(
  '/complete-role',
  requireAuth,
  validateBody(completeRoleSchema),
  async (req, res, next) => {
    try {
      const user = req.user!;
      if (user.role === 'super_admin' && user.email.toLowerCase() === env.adminEmail) {
        throw new BadRequestError('Admin account role cannot be modified');
      }

      const { accountType, phone, businessName, category } = req.body as {
        accountType: 'owner' | 'customer';
        phone?: string;
        businessName?: string;
        category?: keyof typeof CATEGORY_PRESETS;
      };
      const cleanPhone = phone?.trim() || '';

      user.role = accountType;
      user.accountTypeSelected = true;
      if (cleanPhone && cleanPhone !== (user.phone ?? '')) {
        user.phone = cleanPhone;
        user.phoneVerified = false;
      }
      await user.save();

      let businesses = await getUserBusinesses(user._id.toString());
      if (accountType === 'owner') {
        await createBusinessForOwner({
          userId: user._id,
          ownerName: user.name,
          email: user.email,
          phone: user.phone,
          businessName: businessName?.trim() || `${user.name}'s Shop`,
          category: category ?? 'cafe',
        });
        businesses = await getUserBusinesses(user._id.toString());
        if (cleanPhone && businesses.length > 0) {
          await Business.updateOne(
            { _id: businesses[0].id, ownerId: user._id },
            { $set: { contactPhone: cleanPhone } },
          ).catch(() => {});
        }
      }

      const accessToken = signAccessToken({
        sub: user._id.toString(),
        email: user.email,
        role: user.role,
      });

      res.json({
        success: true,
        data: {
          accessToken,
          user: serializeUser(user),
          business: businesses[0] ?? null,
          businesses,
          redirectTo: resolveRedirectPath(user, businesses),
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const rawCookie = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    if (!rawCookie) {
      throw new UnauthorizedError('Missing refresh session cookie');
    }

    const tokenHash = sha256(rawCookie);
    const user = await User.findOne({
      sessions: { $elemMatch: { tokenHash, expiresAt: { $gt: new Date() } } },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedError('Refresh session expired or revoked');
    }

    // Rotate refresh token
    const nextRefresh = randomToken(32);
    user.sessions = [
      ...user.sessions.filter((s) => s.tokenHash !== tokenHash && s.expiresAt > new Date()),
      {
        tokenHash: sha256(nextRefresh),
        userAgent: req.headers['user-agent'],
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + env.refreshTokenTtlDays * 24 * 60 * 60 * 1000),
      },
    ];
    await user.save();

    const accessToken = signAccessToken({
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
    });
    setRefreshCookie(res, nextRefresh);

    const businesses = await getUserBusinesses(user._id.toString());
    res.json({
      success: true,
      data: {
        accessToken,
        user: serializeUser(user),
        business: businesses[0] ?? null,
        businesses,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', async (req, res) => {
  const rawCookie = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  if (rawCookie) {
    await User.updateOne(
      { 'sessions.tokenHash': sha256(rawCookie) },
      { $pull: { sessions: { tokenHash: sha256(rawCookie) } } },
    ).catch(() => {});
  }
  res.clearCookie(REFRESH_COOKIE_NAME);
  res.json({ success: true, data: { loggedOut: true } });
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = req.user!;
    const businesses = await getUserBusinesses(user._id.toString());
    res.json({
      success: true,
      data: {
        user: serializeUser(user),
        business: businesses[0] ?? null,
        businesses,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.patch(
  '/profile',
  requireAuth,
  validateBody(updateProfileSchema),
  async (req, res, next) => {
    try {
      const user = req.user!;
      const { name, phone } = req.body as { name?: string; phone: string };
      const trimmedPhone = phone.trim();
      if (name) user.name = name;
      if (trimmedPhone !== (user.phone ?? '')) {
        user.phone = trimmedPhone;
        // CR-09: Clear verification whenever the phone number changes
        user.phoneVerified = false;
      }
      await user.save();

      if (user.role === 'owner') {
        await Business.updateMany(
          { ownerId: user._id, isActive: true, contactPhone: { $in: ['', null] } },
          { $set: { contactPhone: user.phone } },
        ).catch(() => {});
      }

      const businesses = await getUserBusinesses(user._id.toString());
      res.json({
        success: true,
        data: {
          user: serializeUser(user),
          business: businesses[0] ?? null,
          businesses,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

// Logged-in Google Customer views loyalty cards matching ONLY authoritative verified identity claims (CR-07 & CR-09)
authRouter.get('/my-loyalty-cards', requireAuth, async (req, res, next) => {
  try {
    const matchClauses: Array<Record<string, unknown>> = [];
    if (req.user!.emailVerified === true && req.user!.emailAuthoritative === true) {
      matchClauses.push({ email: req.user!.email.toLowerCase() });
    }
    const savedPhone = (req.user!.phone ?? '').trim();
    if (req.user!.phoneVerified === true && savedPhone) {
      const digits = savedPhone.replace(/\D/g, '');
      matchClauses.push({ whatsapp: savedPhone });
      if (digits.length >= 7) {
        const lastDigits = digits.slice(-10);
        matchClauses.push({ whatsapp: { $regex: `${lastDigits}$` } });
      }
    }
    if (matchClauses.length === 0) {
      res.json({ success: true, data: [] });
      return;
    }
    const customers = await Customer.find({
      $or: matchClauses,
      status: { $ne: 'deleted' },
    });
    const customerIds = customers.map((c) => c._id);
    const cards =
      customerIds.length > 0
        ? await LoyaltyCard.find({
            customerId: { $in: customerIds },
            status: { $ne: 'deleted' },
          })
            .populate('businessId', 'name slug logoUrl category')
            .populate('programId', 'name appearance stampConfig couponConfig')
            .sort({ updatedAt: -1 })
        : [];
    res.json({ success: true, data: cards });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/sessions', requireAuth, async (req, res) => {
  const sessions = req.user!.sessions.map((s) => ({
    userAgent: s.userAgent ?? 'Unknown device',
    createdAt: s.createdAt,
    expiresAt: s.expiresAt,
  }));
  res.json({ success: true, data: { sessions } });
});
