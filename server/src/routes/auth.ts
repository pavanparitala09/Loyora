import { Router } from 'express';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  CATEGORY_PRESETS,
} from '@fourthvisit/shared';
import {
  AuditLog,
  Business,
  Location,
  LoyaltyProgram,
  Staff,
  Subscription,
  User,
} from '../models/index.js';
import { env } from '../config/env.js';
import { validateBody } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { emailService } from '../services/emailService.js';
import {
  hashPassword,
  randomToken,
  sha256,
  signAccessToken,
  slugify,
  verifyPassword,
} from '../utils/crypto.js';
import {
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
    onboardingCompleted: b.onboardingCompleted,
  }));
}

function setRefreshCookie(res: import('express').Response, rawToken: string) {
  res.cookie(REFRESH_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: env.isProd ? 'none' : 'lax',
    secure: env.isProd,
    maxAge: env.refreshTokenTtlDays * 24 * 60 * 60 * 1000,
  });
}

authRouter.post('/register', validateBody(registerSchema), async (req, res, next) => {
  try {
    const { name, email, password, businessName, category } = req.body;
    const existing = await User.findOne({ email });
    if (existing) {
      throw new ConflictError('An account with this email already exists', 'EMAIL_EXISTS');
    }

    const passwordHash = await hashPassword(password);
    const verifyToken = randomToken(24);
    const refreshToken = randomToken(32);

    const user = await User.create({
      name,
      email,
      passwordHash,
      role: 'owner',
      emailVerified: false,
      emailVerifyTokenHash: sha256(verifyToken),
      emailVerifyExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      sessions: [
        {
          tokenHash: sha256(refreshToken),
          userAgent: req.headers['user-agent'],
          expiresAt: new Date(Date.now() + env.refreshTokenTtlDays * 24 * 60 * 60 * 1000),
        },
      ],
      lastLoginAt: new Date(),
    });

    const baseSlug = slugify(businessName);
    let slug = baseSlug;
    let suffix = 1;
    while (await Business.exists({ slug })) {
      slug = `${baseSlug}-${suffix++}`;
    }

    const business = await Business.create({
      ownerId: user._id,
      name: businessName,
      slug,
      category,
      contactEmail: email,
      onboardingCompleted: false,
    });

    const location = await Location.create({
      businessId: business._id,
      name: 'Main Location',
      slug: 'main',
      address: 'Update your shop address in Locations',
      isPrimary: true,
    });

    await Staff.create({
      businessId: business._id,
      userId: user._id,
      name,
      email,
      role: 'owner',
      locationIds: [location._id],
      status: 'active',
    });

    const preset = CATEGORY_PRESETS[category as keyof typeof CATEGORY_PRESETS] ?? CATEGORY_PRESETS.cafe;
    await LoyaltyProgram.create({
      businessId: business._id,
      name: `${businessName} Loyalty Card`,
      cardType: 'stamp',
      isActive: true,
      isDefault: true,
      visitCooldownMinutes: 15,
      appearance: {
        shopName: businessName,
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

    await Subscription.create({
      businessId: business._id,
      plan: 'free',
      status: 'active',
      freeStampAllowance: env.pricing.freeStampLimit,
      freeStampsUsed: 0,
    });

    await AuditLog.create({
      businessId: business._id,
      actorUserId: user._id,
      action: 'auth.register',
      resourceType: 'User',
      resourceId: user._id.toString(),
      ipAddress: req.ip,
    });

    await emailService.send({
      to: email,
      subject: 'Verify your FourthVisit account',
      text: `Welcome to FourthVisit! Verify your email using: ${env.appUrl}/verify-email?token=${verifyToken}`,
    });

    const accessToken = signAccessToken({
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
    });
    setRefreshCookie(res, refreshToken);

    const businesses = await getUserBusinesses(user._id.toString());

    res.status(201).json({
      success: true,
      data: {
        accessToken,
        verificationTokenDev: env.isTest || !env.isProd ? verifyToken : undefined,
        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
          emailVerified: user.emailVerified,
        },
        business: businesses[0] ?? null,
        businesses,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', validateBody(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !user.isActive) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const refreshToken = randomToken(32);
    const now = new Date();
    user.sessions = user.sessions
      .filter((s) => s.expiresAt > now)
      .slice(-9)
      .concat({
        tokenHash: sha256(refreshToken),
        userAgent: req.headers['user-agent'],
        createdAt: now,
        expiresAt: new Date(Date.now() + env.refreshTokenTtlDays * 24 * 60 * 60 * 1000),
      });
    user.lastLoginAt = now;
    await user.save();

    const accessToken = signAccessToken({
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
    });
    setRefreshCookie(res, refreshToken);

    const businesses = await getUserBusinesses(user._id.toString());

    res.json({
      success: true,
      data: {
        accessToken,
        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
          emailVerified: user.emailVerified,
        },
        business: businesses[0] ?? null,
        businesses,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    if (!rawRefresh) {
      throw new UnauthorizedError('Missing refresh session');
    }

    const tokenHash = sha256(rawRefresh);
    const user = await User.findOne({
      'sessions.tokenHash': tokenHash,
      isActive: true,
    });
    if (!user) {
      throw new UnauthorizedError('Invalid refresh session');
    }

    const session = user.sessions.find((s) => s.tokenHash === tokenHash);
    if (!session || session.expiresAt <= new Date()) {
      throw new UnauthorizedError('Expired refresh session');
    }

    const nextRefresh = randomToken(32);
    user.sessions = user.sessions
      .filter((s) => s.tokenHash !== tokenHash && s.expiresAt > new Date())
      .concat({
        tokenHash: sha256(nextRefresh),
        userAgent: req.headers['user-agent'],
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + env.refreshTokenTtlDays * 24 * 60 * 60 * 1000),
      });
    await user.save();

    const accessToken = signAccessToken({
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
    });
    setRefreshCookie(res, nextRefresh);

    res.json({
      success: true,
      data: { accessToken },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    if (rawRefresh) {
      const tokenHash = sha256(rawRefresh);
      await User.updateOne(
        { 'sessions.tokenHash': tokenHash },
        { $pull: { sessions: { tokenHash } } },
      );
    }
    res.clearCookie(REFRESH_COOKIE_NAME, {
      httpOnly: true,
      sameSite: env.isProd ? 'none' : 'lax',
      secure: env.isProd,
    });
    res.json({ success: true, data: { loggedOut: true } });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = req.user!;
    const businesses = await getUserBusinesses(user._id.toString());
    res.json({
      success: true,
      data: {
        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
          emailVerified: user.emailVerified,
        },
        business: businesses[0] ?? null,
        businesses,
      },
    });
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

authRouter.post('/verify-email', validateBody(verifyEmailSchema), async (req, res, next) => {
  try {
    const tokenHash = sha256(req.body.token);
    const user = await User.findOne({
      emailVerifyTokenHash: tokenHash,
      emailVerifyExpiresAt: { $gt: new Date() },
    });
    if (!user) {
      throw new BadRequestError('Invalid or expired verification token');
    }

    user.emailVerified = true;
    user.emailVerifyTokenHash = null;
    user.emailVerifyExpiresAt = null;
    await user.save();

    res.json({ success: true, data: { emailVerified: true } });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/forgot-password', validateBody(forgotPasswordSchema), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.body.email });
    let resetTokenDev: string | undefined;
    if (user) {
      const token = randomToken(24);
      user.passwordResetTokenHash = sha256(token);
      user.passwordResetExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();
      if (env.isTest || !env.isProd) resetTokenDev = token;

      await emailService.send({
        to: user.email,
        subject: 'FourthVisit password reset',
        text: `Reset your password here: ${env.appUrl}/reset-password?token=${token}`,
      });
    }

    res.json({
      success: true,
      data: {
        sent: true,
        resetTokenDev,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/reset-password', validateBody(resetPasswordSchema), async (req, res, next) => {
  try {
    const tokenHash = sha256(req.body.token);
    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
    });
    if (!user) {
      throw new BadRequestError('Invalid or expired password reset token');
    }

    user.passwordHash = await hashPassword(req.body.password);
    user.passwordResetTokenHash = null;
    user.passwordResetExpiresAt = null;
    user.sessions = [];
    await user.save();

    res.json({ success: true, data: { reset: true } });
  } catch (err) {
    next(err);
  }
});
