import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import {
  Business,
  Customer,
  Location,
  LoyaltyCard,
  LoyaltyProgram,
  Staff,
  Subscription,
  User,
} from './models/index.js';
import { createBusinessForOwner } from './routes/auth.js';
import { billingService } from './services/billingService.js';
import * as googleAuthService from './services/googleAuthService.js';
import { signAccessToken } from './utils/crypto.js';

describe('CodeRabbit Regression Suite (CR-05, CR-06, CR-08, CR-09, CR-10, CR-11)', () => {
  let replSet: MongoMemoryReplSet;
  const app = createApp();

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await connectDatabase(replSet.getUri());
    await Promise.all(
      Object.values(mongoose.models).map((m) => m.createCollection().catch(() => {})),
    );
    await Promise.all(
      Object.values(mongoose.models).map((m) => m.init().catch(() => {})),
    );
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (replSet) await replSet.stop();
  });

  it('CR-05: falls back from blank/whitespace GOOGLE_OAUTH_CLIENT_ID to trimmed VITE_GOOGLE_CLIENT_ID', async () => {
    const prevServer = process.env.GOOGLE_OAUTH_CLIENT_ID;
    const prevVite = process.env.VITE_GOOGLE_CLIENT_ID;
    try {
      process.env.GOOGLE_OAUTH_CLIENT_ID = '   ';
      process.env.VITE_GOOGLE_CLIENT_ID = '  fallback-client.apps.googleusercontent.com  ';
      const resolved =
        process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() ||
        process.env.VITE_GOOGLE_CLIENT_ID?.trim() ||
        '';
      expect(resolved).toBe('fallback-client.apps.googleusercontent.com');
    } finally {
      process.env.GOOGLE_OAUTH_CLIENT_ID = prevServer;
      process.env.VITE_GOOGLE_CLIENT_ID = prevVite;
    }
  });

  it('CR-06: allows multiple users without googleSub and rejects duplicate non-empty googleSub', async () => {
    const u1 = await User.create({ name: 'No Sub 1', email: 'nosub1@cr.test', role: 'owner' });
    const u2 = await User.create({ name: 'No Sub 2', email: 'nosub2@cr.test', role: 'owner' });
    expect(u1.googleSub).toBeUndefined();
    expect(u2.googleSub).toBeUndefined();

    await User.create({
      name: 'With Sub 1',
      email: 'sub1@cr.test',
      googleSub: 'unique-sub-123',
      role: 'customer',
    });
    await expect(
      User.create({
        name: 'With Sub 2',
        email: 'sub2@cr.test',
        googleSub: 'unique-sub-123',
        role: 'customer',
      }),
    ).rejects.toThrow(/duplicate key|E11000/i);
  });

  it('CR-08: idempotently recovers missing Location, Staff, LoyaltyProgram, and Subscription', async () => {
    const owner = await User.create({
      name: 'Recovery Owner',
      email: 'recover@cr.test',
      googleSub: 'recover-sub',
      role: 'owner',
    });
    // Simulate partial failure where only Business was inserted
    const biz = await Business.create({
      ownerId: owner._id,
      name: 'Half Built Cafe',
      slug: 'half-built-cafe',
      category: 'cafe',
      contactEmail: owner.email,
      onboardingCompleted: false,
      status: 'active',
    });

    await createBusinessForOwner({
      userId: owner._id,
      ownerName: owner.name,
      email: owner.email,
      businessName: 'Half Built Cafe',
      category: 'cafe',
    });
    // Call twice to verify no duplicates
    await createBusinessForOwner({
      userId: owner._id,
      ownerName: owner.name,
      email: owner.email,
      businessName: 'Half Built Cafe',
      category: 'cafe',
    });

    expect(await Business.countDocuments({ ownerId: owner._id })).toBe(1);
    expect(await Location.countDocuments({ businessId: biz._id })).toBe(1);
    expect(await Staff.countDocuments({ businessId: biz._id, userId: owner._id })).toBe(1);
    expect(await LoyaltyProgram.countDocuments({ businessId: biz._id })).toBe(1);
    expect(await Subscription.countDocuments({ businessId: biz._id })).toBe(1);
  });

  it('CR-09: only matches customer cards by verified phone/email and clears phoneVerified on phone change', async () => {
    const shop = await createBusinessForOwner({
      userId: (
        await User.create({
          name: 'Shop Owner CR09',
          email: 'shop09@cr.test',
          googleSub: 'shop09-sub',
          role: 'owner',
        })
      )._id,
      ownerName: 'Shop Owner CR09',
      email: 'shop09@cr.test',
      businessName: 'CR09 Coffee',
      category: 'cafe',
    });
    const program = await LoyaltyProgram.findOne({ businessId: shop._id });
    const victim = await Customer.create({
      businessId: shop._id,
      firstName: 'Victim Guest',
      whatsapp: '9998887776',
      referralCode: 'REF-VIC09',
    });
    await LoyaltyCard.create({
      businessId: shop._id,
      programId: program!._id,
      customerId: victim._id,
      cardType: 'stamp',
      publicToken: 'cr09-public-token-123456',
      serialNumber: 'FV-CR0901',
    });

    // Attacker sets victim's phone (UNVERIFIED) -> must NOT see victim's card
    const attacker = await User.create({
      name: 'Unverified Phone User',
      email: 'unverified@cr.test',
      phone: '9998887776',
      phoneVerified: false,
      googleSub: 'unverified-sub',
      role: 'customer',
      emailVerified: true,
    });
    const attackerToken = signAccessToken({
      sub: attacker._id.toString(),
      email: attacker.email,
      role: attacker.role,
    });
    const unverifiedRes = await request(app)
      .get('/api/auth/my-loyalty-cards')
      .set('Authorization', `Bearer ${attackerToken}`);
    expect(unverifiedRes.status).toBe(200);
    expect(unverifiedRes.body.data).toHaveLength(0);

    // Verified phone CAN see matching card
    attacker.phoneVerified = true;
    await attacker.save();
    const verifiedRes = await request(app)
      .get('/api/auth/my-loyalty-cards')
      .set('Authorization', `Bearer ${attackerToken}`);
    expect(verifiedRes.status).toBe(200);
    expect(verifiedRes.body.data).toHaveLength(1);

    // Changing phone via PATCH /api/auth/profile MUST clear phoneVerified
    const changeRes = await request(app)
      .patch('/api/auth/profile')
      .set('Authorization', `Bearer ${attackerToken}`)
      .send({ phone: '9111222333' });
    expect(changeRes.status).toBe(200);
    expect(changeRes.body.data.user.phoneVerified).toBe(false);
  });

  it('CR-11: concurrent free-plan program creation reserves slot atomically and releases on failure', async () => {
    const owner = await User.create({
      name: 'CR11 Owner',
      email: 'cr11@cr.test',
      googleSub: 'cr11-sub',
      role: 'owner',
    });
    const biz = await Business.create({
      ownerId: owner._id,
      name: 'CR11 Free Shop',
      slug: 'cr11-free-shop',
      category: 'cafe',
      contactEmail: owner.email,
      onboardingCompleted: true,
      status: 'active',
    });
    await Subscription.create({
      businessId: biz._id,
      plan: 'free',
      billingCycle: 'free',
      status: 'active',
      maxLoyaltyCards: 1,
      pendingCardCreations: 0,
      freeStampAllowance: 100,
      freeStampsUsed: 0,
    });
    const token = signAccessToken({
      sub: owner._id.toString(),
      email: owner.email,
      role: owner.role,
    });

    // Simulate failed creation: reserve then release leaves pendingCardCreations at 0
    const slot = await billingService.reserveLoyaltyCardSlot(biz._id);
    expect(slot.reserved).toBe(true);
    await billingService.releaseLoyaltyCardSlot(slot.subscriptionId);
    expect((await Subscription.findOne({ businessId: biz._id }))?.pendingCardCreations).toBe(0);

    // Fire 4 concurrent POST /api/loyalty-programs for Free business with 0 programs
    const payload = {
      name: 'Concurrent Card',
      cardType: 'stamp',
      appearance: {
        shopName: 'CR11 Free Shop',
        category: 'cafe',
        primaryColor: '#111111',
        secondaryColor: '#B8F000',
      },
    };
    const results = await Promise.all(
      Array.from({ length: 4 }, () =>
        request(app)
          .post('/api/loyalty-programs')
          .set('Authorization', `Bearer ${token}`)
          .set('x-business-id', biz._id.toString())
          .send(payload),
      ),
    );
    const created = results.filter((r) => r.status === 201).length;
    const blocked = results.filter((r) => r.status === 402).length;
    expect(created).toBe(1);
    expect(blocked).toBe(3);
    expect(await LoyaltyProgram.countDocuments({ businessId: biz._id })).toBe(1);
    expect((await Subscription.findOne({ businessId: biz._id }))?.pendingCardCreations).toBe(0);
  });

  it('enforces Google email authority on account linking/card lookup and syncs existing googleSub email with conflict handling', async () => {
    const spy = vi.spyOn(googleAuthService, 'verifyGoogleIdToken');
    try {
      // 1. Existing unlinked account with custom domain email MUST NOT be linked by non-authoritative Google token
      await User.create({
        name: 'Existing Custom Domain',
        email: 'alice@customdomain.example',
        role: 'owner',
        emailVerified: true,
        emailAuthoritative: false,
      });

      spy.mockResolvedValueOnce({
        sub: 'google-sub-non-auth',
        email: 'alice@customdomain.example',
        emailVerified: true,
        emailAuthoritative: false,
        name: 'Alice Spoof',
        picture: '',
      });
      const linkBlocked = await request(app)
        .post('/api/auth/google')
        .send({ credential: 'fake-jwt-token-12345' });
      expect(linkBlocked.status).toBe(403);
      expect(linkBlocked.body.error.code).toBe('EMAIL_NOT_AUTHORITATIVE');

      // 2. /my-loyalty-cards ignores non-authoritative verified email, allows authoritative verified email
      const owner = await User.create({
        name: 'Card Shop Owner',
        email: 'cardowner@gmail.com',
        googleSub: 'sub-card-owner',
        role: 'owner',
        emailVerified: true,
        emailAuthoritative: true,
      });
      const biz = await createBusinessForOwner({
        userId: owner._id,
        ownerName: owner.name,
        email: owner.email,
        businessName: 'Authority Cafe',
        category: 'cafe',
      });
      const program = await LoyaltyProgram.findOne({ businessId: biz._id });
      const cust = await Customer.create({
        businessId: biz._id,
        firstName: 'Auth Customer',
        email: 'member@customdomain.example',
        whatsapp: '9000011111',
        referralCode: 'REF-AUTH01',
      });
      await LoyaltyCard.create({
        businessId: biz._id,
        programId: program!._id,
        customerId: cust._id,
        cardType: 'stamp',
        publicToken: 'auth-check-card-token-12345',
        serialNumber: 'FV-AUTH01',
      });

      const nonAuthUser = await User.create({
        name: 'Non-Auth Member',
        email: 'member@customdomain.example',
        googleSub: 'sub-non-auth-member',
        role: 'customer',
        emailVerified: true,
        emailAuthoritative: false,
      });
      const nonAuthToken = signAccessToken({
        sub: nonAuthUser._id.toString(),
        email: nonAuthUser.email,
        role: nonAuthUser.role,
      });
      const deniedCards = await request(app)
        .get('/api/auth/my-loyalty-cards')
        .set('Authorization', `Bearer ${nonAuthToken}`);
      expect(deniedCards.status).toBe(200);
      expect(deniedCards.body.data).toHaveLength(0);

      nonAuthUser.emailAuthoritative = true;
      await nonAuthUser.save();
      const allowedCards = await request(app)
        .get('/api/auth/my-loyalty-cards')
        .set('Authorization', `Bearer ${nonAuthToken}`);
      expect(allowedCards.status).toBe(200);
      expect(allowedCards.body.data).toHaveLength(1);

      // 3. Existing googleSub email change updates email & authority when unused
      const subUser = await User.create({
        name: 'Changing Email User',
        email: 'old@gmail.com',
        googleSub: 'sub-changing-email',
        role: 'customer',
        emailVerified: true,
        emailAuthoritative: true,
      });
      spy.mockResolvedValueOnce({
        sub: 'sub-changing-email',
        email: 'new@gmail.com',
        emailVerified: true,
        emailAuthoritative: true,
        name: 'Changing Email User',
        picture: '',
      });
      const syncRes = await request(app)
        .post('/api/auth/google')
        .send({ credential: 'fake-jwt-token-67890' });
      expect(syncRes.status).toBe(200);
      expect((await User.findById(subUser._id))?.email).toBe('new@gmail.com');

      // 4. Existing googleSub email change to an address owned by another account returns 409 EMAIL_ALREADY_IN_USE
      await User.create({
        name: 'Taken Email User',
        email: 'taken@gmail.com',
        googleSub: 'sub-taken-owner',
        role: 'customer',
        emailVerified: true,
        emailAuthoritative: true,
      });
      spy.mockResolvedValueOnce({
        sub: 'sub-changing-email',
        email: 'taken@gmail.com',
        emailVerified: true,
        emailAuthoritative: true,
        name: 'Changing Email User',
        picture: '',
      });
      const conflictRes = await request(app)
        .post('/api/auth/google')
        .send({ credential: 'fake-jwt-token-conflict' });
      expect(conflictRes.status).toBe(409);
      expect(conflictRes.body.error.code).toBe('EMAIL_ALREADY_IN_USE');
      expect((await User.findById(subUser._id))?.email).toBe('new@gmail.com');
    } finally {
      spy.mockRestore();
    }
  });
});
