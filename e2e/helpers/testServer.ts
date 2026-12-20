import crypto from 'node:crypto';
import express from 'express';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../../server/src/app.js';
import { connectDatabase, disconnectDatabase } from '../../server/src/config/db.js';
import { env } from '../../server/src/config/env.js';
import {
  Business,
  Location,
  LoyaltyProgram,
  Staff,
  Subscription,
  User,
} from '../../server/src/models/index.js';
import { randomToken, sha256, signAccessToken, slugify } from '../../server/src/utils/crypto.js';

/**
 * Isolated E2E Test Harness Server.
 * - Uses MongoMemoryServer (or TEST_MONGODB_URI) so production MongoDB Atlas is NEVER touched.
 * - Mounts test-only seeding/auth endpoints strictly inside this runner process;
 *   production server/src/app.ts and googleAuthService.ts are NOT weakened or modified.
 */
async function startTestServer() {
  const port = Number(process.env.PORT ?? 5099);
  const customUri = process.env.TEST_MONGODB_URI;
  const replSet = customUri ? null : await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const uri = customUri ?? replSet!.getUri();

  await connectDatabase(uri);
  // Pre-create collections & indexes so multi-document ACID transactions never hit NamespaceNotFound
  await Promise.all(
    Object.values(mongoose.models).map((m) => m.createCollection().catch(() => {})),
  );
  await Promise.all(
    Object.values(mongoose.models).map((m) => m.init().catch(() => {})),
  );

  const app = createApp();
  const testRouter = express.Router();
  testRouter.use(express.json());

  // Reset database between suites if requested
  testRouter.post('/reset', async (_req, res) => {
    const collections = mongoose.connection.collections;
    for (const key of Object.keys(collections)) {
      await collections[key].deleteMany({});
    }
    res.json({ success: true });
  });

  // Create isolated test user + optional business + signed JWT access token & refresh cookie
  testRouter.post('/seed-actor', async (req, res) => {
    try {
      const {
        name,
        email,
        phone = '9876543210',
        role = 'owner',
        accountTypeSelected = true,
        businessName,
        category = 'cafe',
        plan = 'free',
        subscriptionStatus = 'active',
        periodEndOffsetDays,
        onboardingCompleted = true,
        existingBusinessId,
        staffRole,
      } = req.body as {
        name: string;
        email: string;
        phone?: string;
        role?: 'super_admin' | 'owner' | 'manager' | 'staff' | 'viewer' | 'customer';
        accountTypeSelected?: boolean;
        businessName?: string;
        category?: string;
        plan?: 'free' | 'three_month' | 'twelve_month';
        subscriptionStatus?: 'active' | 'expired' | 'trial_exhausted';
        periodEndOffsetDays?: number;
        onboardingCompleted?: boolean;
        existingBusinessId?: string;
        staffRole?: 'manager' | 'staff' | 'viewer';
      };

      const normalizedEmail = email.trim().toLowerCase();
      let user = await User.findOne({ email: normalizedEmail });
      const refreshRaw = randomToken(32);

      if (!user) {
        user = await User.create({
          name,
          email: normalizedEmail,
          phone,
          googleSub: `test-sub-${crypto.randomUUID()}`,
          role,
          accountTypeSelected,
          emailVerified: true,
          isActive: true,
          lastLoginAt: new Date(),
          sessions: [
            {
              tokenHash: sha256(refreshRaw),
              userAgent: 'Playwright-E2E',
              createdAt: new Date(),
              expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
            },
          ],
        });
      } else {
        user.role = role;
        user.accountTypeSelected = accountTypeSelected;
        user.sessions.push({
          tokenHash: sha256(refreshRaw),
          userAgent: 'Playwright-E2E',
          createdAt: new Date(),
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        });
        await user.save();
      }

      let business = null;
      let location = null;
      let program = null;

      if (existingBusinessId && staffRole) {
        business = await Business.findById(existingBusinessId);
        if (business) {
          location = await Location.findOne({ businessId: business._id, isPrimary: true });
          const existingStaff = await Staff.findOne({ businessId: business._id, userId: user._id });
          if (!existingStaff) {
            await Staff.create({
              businessId: business._id,
              userId: user._id,
              name: user.name,
              email: user.email,
              role: staffRole,
              locationIds: location ? [location._id] : [],
              status: 'active',
            });
          }
        }
      } else if (businessName && role !== 'customer' && role !== 'super_admin') {
        const baseSlug = slugify(businessName);
        let slug = baseSlug;
        let i = 1;
        while (await Business.exists({ slug })) {
          slug = `${baseSlug}-${i++}`;
        }

        business = await Business.create({
          ownerId: user._id,
          name: businessName,
          slug,
          category,
          contactEmail: user.email,
          contactPhone: phone,
          onboardingCompleted,
          status: 'active',
          googleReviewUrl: 'https://g.page/r/test-review',
          googleReviewThresholdVisits: 1,
        });

        location = await Location.create({
          businessId: business._id,
          name: 'Main Location',
          slug: 'main',
          address: '100 Test St',
          isPrimary: true,
        });

        await Staff.create({
          businessId: business._id,
          userId: user._id,
          name: user.name,
          email: user.email,
          role: 'owner',
          locationIds: [location._id],
          status: 'active',
        });

        program = await LoyaltyProgram.create({
          businessId: business._id,
          name: `${businessName} Stamp Card`,
          cardType: 'stamp',
          isActive: true,
          isDefault: true,
          visitCooldownMinutes: 0,
          appearance: {
            shopName: businessName,
            category,
            primaryColor: '#111111',
            secondaryColor: '#B8F000',
            address: location.address,
            contactInfo: user.email,
          },
          stampConfig: {
            totalStamps: 8,
            rewardName: 'Free Coffee',
            autoReset: true,
            halfwayRewardEnabled: false,
            halfwayRewardName: '',
          },
        });

        const endDate =
          typeof periodEndOffsetDays === 'number'
            ? new Date(Date.now() + periodEndOffsetDays * 24 * 60 * 60 * 1000)
            : plan === 'twelve_month'
              ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
              : plan === 'three_month'
                ? new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
                : new Date(Date.now() + 3650 * 24 * 60 * 60 * 1000);

        await Subscription.create({
          businessId: business._id,
          plan,
          billingCycle: plan,
          status: subscriptionStatus,
          maxLoyaltyCards: plan === 'free' || subscriptionStatus === 'expired' ? env.pricing.freeMaxCards : null,
          freeStampAllowance: env.pricing.freeStampLimit,
          freeStampsUsed: 0,
          currentPeriodStart: new Date(Date.now() - 24 * 60 * 60 * 1000),
          currentPeriodEnd: endDate,
        });
      }

      const accessToken = signAccessToken({
        sub: user._id.toString(),
        email: user.email,
        role: user.role,
      });

      res.cookie('fv_refresh_token', refreshRaw, {
        httpOnly: true,
        sameSite: 'lax',
        secure: false,
      });

      res.status(201).json({
        success: true,
        data: {
          accessToken,
          refreshToken: refreshRaw,
          user: {
            id: user._id.toString(),
            name: user.name,
            email: user.email,
            phone: user.phone ?? '',
            role: user.role,
            accountTypeSelected: user.accountTypeSelected,
            emailVerified: user.emailVerified,
          },
          business: business
            ? {
                id: business._id.toString(),
                name: business.name,
                slug: business.slug,
                category: business.category,
                onboardingCompleted: business.onboardingCompleted,
              }
            : null,
          locationId: location?._id.toString() ?? null,
          programId: program?._id.toString() ?? null,
        },
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: { message: err instanceof Error ? err.message : 'Seed failed' },
      });
    }
  });

  // Allow test to expire a subscription clock cleanly
  testRouter.post('/expire-subscription', async (req, res) => {
    const { businessId, daysAgo = 1 } = req.body as { businessId: string; daysAgo?: number };
    const past = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
    const updated = await Subscription.findOneAndUpdate(
      { businessId },
      { $set: { currentPeriodEnd: past } },
      { new: true },
    );
    res.json({ success: true, data: updated });
  });

  // Mount test-only router cleanly on a wrapper Express app BEFORE delegating to production app
  const hostApp = express();
  hostApp.use('/api/__test__', testRouter);
  hostApp.use(app);

  const server = hostApp.listen(port, '127.0.0.1', () => {
    console.log(`[E2E Test Server] Ready on http://127.0.0.1:${port} (MongoMemoryServer isolated)`);
  });

  const shutdown = async () => {
    server.close();
    await disconnectDatabase();
    if (replSet) await replSet.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startTestServer().catch((err) => {
  console.error('[E2E Test Server] Fatal startup error:', err);
  process.exit(1);
});
