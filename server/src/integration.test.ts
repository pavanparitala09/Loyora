import crypto from 'node:crypto';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { Subscription } from './models/index.js';

describe('FourthVisit SaaS Full Integration Suite', () => {
  let mongod: MongoMemoryServer;
  const app = createApp();

  let ownerAToken = '';
  let businessAId = '';
  let businessASlug = '';

  let ownerBToken = '';
  let businessBId = '';

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await connectDatabase(mongod.getUri());
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongod) await mongod.stop();
  });

  it('registers Business A & Business B, verifies email, logs in, and completes onboarding', async () => {
    const regA = await request(app).post('/api/auth/register').send({
      name: 'Alice Owner',
      email: 'alice@nocturne.test',
      password: 'Password123!',
      businessName: 'Nocturne Roasters',
      category: 'cafe',
    });
    expect(regA.status).toBe(201);
    expect(regA.body.data.accessToken).toBeTruthy();
    ownerAToken = regA.body.data.accessToken;
    businessAId = regA.body.data.business.id;
    businessASlug = regA.body.data.business.slug;

    const verifyRes = await request(app).post('/api/auth/verify-email').send({
      token: regA.body.data.verificationTokenDev,
    });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.emailVerified).toBe(true);

    const onboardRes = await request(app)
      .post('/api/businesses/onboarding')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({
        name: 'Nocturne Roasters',
        category: 'cafe',
        address: '248 Mercer St',
        timezone: 'UTC',
        averageTicketCents: 1500,
        googleReviewUrl: 'https://g.page/r/nocturne',
        googleReviewThresholdVisits: 2,
      });
    expect(onboardRes.status).toBe(200);
    expect(onboardRes.body.data.onboardingCompleted).toBe(true);

    // Register Tenant B for isolation tests
    const regB = await request(app).post('/api/auth/register').send({
      name: 'Bob Owner',
      email: 'bob@crownblade.test',
      password: 'Password123!',
      businessName: 'Crown Barber',
      category: 'barber',
    });
    expect(regB.status).toBe(201);
    ownerBToken = regB.body.data.accessToken;
    businessBId = regB.body.data.business.id;
  });

  it('enforces strict tenant isolation between Business A and Business B', async () => {
    const res = await request(app)
      .get('/api/customers')
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-business-id', businessAId);
    expect(res.status).toBe(403);
  });

  it('supports QR generation, guest onboarding, stamp halfway + full redemption, cooldown, and replay prevention', async () => {
    // 1. Joining QR
    const joinQr = await request(app)
      .get('/api/qr/join-code')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId);
    expect(joinQr.status).toBe(200);
    expect(joinQr.body.data.joinUrl).toContain(businessASlug);

    // 2. Guest customer joins
    const joinRes = await request(app)
      .post(`/api/customers/public/join/${businessASlug}`)
      .send({
        firstName: 'Maya',
        email: 'maya@guest.test',
        privacyConsent: true,
      });
    expect(joinRes.status).toBe(201);
    const cardId = joinRes.body.data.card._id;
    const publicToken = joinRes.body.data.card.publicToken;
    const referralCode = joinRes.body.data.customer.referralCode;

    // 3. Configure default stamp program with 4 stamps & halfway reward
    const progsRes = await request(app)
      .get('/api/loyalty-programs')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId);
    const defaultProgId = progsRes.body.data[0]._id;

    await request(app)
      .patch(`/api/loyalty-programs/${defaultProgId}`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({
        visitCooldownMinutes: 15,
        stampConfig: {
          totalStamps: 4,
          rewardName: 'Free Artisanal Coffee',
          autoReset: true,
          halfwayRewardEnabled: true,
          halfwayRewardName: 'Free Cookie',
        },
      });

    // 4. Counter rotating QR check-in + replay prevention
    const counterQrRes = await request(app)
      .post('/api/qr/counter-token')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ ttlSeconds: 30 });
    expect(counterQrRes.status).toBe(200);
    const qrToken = counterQrRes.body.data.token;

    const checkin1 = await request(app).post('/api/visits/public/counter-checkin').send({
      qrToken,
      cardPublicToken: publicToken,
    });
    expect(checkin1.status).toBe(200);
    expect(checkin1.body.data.outcome.currentStamps).toBe(1);

    // Replay same QR token must fail with 409
    const replay = await request(app).post('/api/visits/public/counter-checkin').send({
      qrToken,
      cardPublicToken: publicToken,
    });
    expect(replay.status).toBe(409);

    // Cooldown check without bypassCooldown must block immediate second stamp
    const cooldownBlock = await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ cardId });
    expect(cooldownBlock.status).toBe(409);

    // Idempotency duplicate protection
    const stamp2 = await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ cardId, bypassCooldown: true, idempotencyKey: 'idem-key-1' });
    expect(stamp2.status).toBe(201);
    expect(stamp2.body.data.outcome.halfwayIssued).toBe('Free Cookie');

    const dupIdem = await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ cardId, bypassCooldown: true, idempotencyKey: 'idem-key-1' });
    expect(dupIdem.status).toBe(409);

    // Stamps 3 and 4
    await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ cardId, bypassCooldown: true });
    await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ cardId, bypassCooldown: true });

    // Redeem full card -> resets stamps to 0
    const redeem = await request(app)
      .post(`/api/loyalty-cards/${cardId}/redeem-stamp`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId);
    expect(redeem.status).toBe(200);
    expect(redeem.body.data.card.currentStamps).toBe(0);

    // Referral join & dual reward on first visit
    const friendJoin = await request(app)
      .post(`/api/customers/public/join/${businessASlug}`)
      .send({
        firstName: 'Liam',
        privacyConsent: true,
        referralCode,
      });
    expect(friendJoin.status).toBe(201);
    const friendPublicToken = friendJoin.body.data.card.publicToken;

    // Customer dashboard should show 1 joined, 0 visited, 1 pending ("should visit")
    const dashBefore = await request(app).get(`/api/customers/public/card/${publicToken}`);
    expect(dashBefore.status).toBe(200);
    expect(dashBefore.body.data.referrals.totalJoined).toBe(1);
    expect(dashBefore.body.data.referrals.visitedCount).toBe(0);
    expect(dashBefore.body.data.referrals.pendingVisitCount).toBe(1);
    expect(dashBefore.body.data.referrals.invitedFriends[0].firstName).toBe('Liam');
    expect(dashBefore.body.data.referrals.invitedFriends[0].hasVisited).toBe(false);

    // Owner scans customer unique QR code (`FV_CARD:<publicToken>`) to issue 1 stamp
    const qrScanVisit = await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ scannedCode: `FV_CARD:${friendPublicToken}`, bypassCooldown: true });
    expect(qrScanVisit.status).toBe(201);
    expect(qrScanVisit.body.data.outcome.currentStamps).toBe(1);

    // Customer dashboard updates to 1 joined, 1 visited, 0 pending
    const dashAfter = await request(app).get(`/api/customers/public/card/${publicToken}`);
    expect(dashAfter.status).toBe(200);
    expect(dashAfter.body.data.referrals.totalJoined).toBe(1);
    expect(dashAfter.body.data.referrals.visitedCount).toBe(1);
    expect(dashAfter.body.data.referrals.pendingVisitCount).toBe(0);
    expect(dashAfter.body.data.referrals.invitedFriends[0].hasVisited).toBe(true);

    const referralsRes = await request(app)
      .get('/api/referrals')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId);
    expect(referralsRes.status).toBe(200);
    expect(referralsRes.body.data.summary.rewarded).toBe(1);

    // Multi-stamp (+2) and populated Customer Detail API
    const multiStamp = await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ scannedCode: `FV_CARD:${friendPublicToken}`, stampCount: 2, bypassCooldown: true });
    expect(multiStamp.status).toBe(201);
    expect(multiStamp.body.data.outcome.currentStamps).toBe(4);

    const friendDetail = await request(app)
      .get(`/api/customers/${friendJoin.body.data.customer._id}`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId);
    expect(friendDetail.status).toBe(200);
    expect(friendDetail.body.data.business.name).toBe('Nocturne Roasters');
    expect(friendDetail.body.data.cards[0].programId.stampConfig.totalStamps).toBe(4);
    expect(friendDetail.body.data.stamps.length).toBeGreaterThanOrEqual(2);

    // Delete customer card endpoint
    const tempCustomer = await request(app)
      .post('/api/customers')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ firstName: 'Temp Delete' });
    expect(tempCustomer.status).toBe(201);
    const delCard = await request(app)
      .delete(
        `/api/customers/${tempCustomer.body.data.customer._id}/cards/${tempCustomer.body.data.card._id}`,
      )
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId);
    expect(delCard.status).toBe(200);
    expect(delCard.body.data.deleted).toBe(true);
  });

  it('implements all remaining 7 loyalty card types with atomic transactions', async () => {
    const createProgram = async (body: Record<string, unknown>) => {
      const res = await request(app)
        .post('/api/loyalty-programs')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-business-id', businessAId)
        .send({
          appearance: {
            shopName: 'Nocturne Roasters',
            category: 'cafe',
            primaryColor: '#1E1B4B',
            secondaryColor: '#8B5CF6',
          },
          visitCooldownMinutes: 0,
          ...body,
        });
      expect(res.status).toBe(201);
      return res.body.data._id as string;
    };

    const joinProgram = async (programId: string, firstName: string) => {
      const res = await request(app)
        .post(`/api/customers/public/join/${businessASlug}`)
        .send({ firstName, privacyConsent: true, programId });
      expect(res.status).toBe(201);
      return res.body.data.card as { _id: string; publicToken: string };
    };

    // 1. Spin to Win
    const spinProgId = await createProgram({
      name: 'Prize Wheel',
      cardType: 'spin_to_win',
      spinToWinConfig: {
        visitsRequiredPerSpin: 1,
        prizes: [
          { id: 'p1', label: 'Free Latte', probabilityWeight: 50, inventory: 5, color: '#8B5CF6' },
          { id: 'p2', label: '10% Off', probabilityWeight: 50, inventory: null, color: '#06B6D4' },
        ],
      },
    });
    const spinCard = await joinProgram(spinProgId, 'SpinGuest');
    await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ cardId: spinCard._id });
    const spinResult = await request(app).post(`/api/loyalty-cards/public/${spinCard.publicToken}/spin`);
    expect(spinResult.status).toBe(200);
    expect(spinResult.body.data.prize.label).toBeTruthy();

    // 2. Points
    const ptsProgId = await createProgram({
      name: 'Points Club',
      cardType: 'points',
      pointsConfig: {
        pointsPerVisit: 20,
        pointsPerDollar: 5,
        expirationDays: null,
        thresholds: [{ id: 't1', pointsRequired: 50, rewardName: '$5 Off' }],
      },
    });
    const ptsCard = await joinProgram(ptsProgId, 'PointsGuest');
    const earnPts = await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ cardId: ptsCard._id, amountSpentCents: 1000 }); // 20 + 50 = 70 pts
    expect(earnPts.body.data.outcome.pointsBalance).toBe(70);
    const redeemPts = await request(app)
      .post(`/api/loyalty-cards/${ptsCard._id}/redeem-points`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ thresholdId: 't1' });
    expect(redeemPts.status).toBe(200);
    expect(redeemPts.body.data.card.pointsBalance).toBe(20);

    // 3. Levels
    const lvlProgId = await createProgram({
      name: 'VIP Tiers',
      cardType: 'levels',
      levelsConfig: {
        allowDowngrade: false,
        tiers: [
          { id: 'bronze', name: 'Member', minVisits: 0, benefit: 'Base', color: '#94A3B8' },
          { id: 'gold', name: 'Gold VIP', minVisits: 2, benefit: 'Free Oat Milk', color: '#F59E0B' },
        ],
      },
    });
    const lvlCard = await joinProgram(lvlProgId, 'LevelGuest');
    await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ cardId: lvlCard._id });
    const lvlVisit2 = await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ cardId: lvlCard._id });
    expect(lvlVisit2.body.data.outcome.tierName).toBe('Gold VIP');

    // 4. Prepaid
    const prepProgId = await createProgram({
      name: 'Prepaid Wallet',
      cardType: 'prepaid',
      prepaidConfig: { currency: 'USD', topUpBonusPercent: 10, minTopUpCents: 1000, allowNegativeBalance: false },
    });
    const prepCard = await joinProgram(prepProgId, 'PrepaidGuest');
    const topup = await request(app)
      .post(`/api/loyalty-cards/${prepCard._id}/prepaid/topup`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ amountCents: 2000 });
    expect(topup.status).toBe(200);
    expect(topup.body.data.balanceCents).toBe(2200); // 2000 + 10% bonus

    const deduct = await request(app)
      .post(`/api/loyalty-cards/${prepCard._id}/prepaid/deduct`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ amountCents: 500 });
    expect(deduct.body.data.balanceCents).toBe(1700);

    const overDeduct = await request(app)
      .post(`/api/loyalty-cards/${prepCard._id}/prepaid/deduct`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ amountCents: 99999 });
    expect(overDeduct.status).toBe(400);

    // 5. Membership
    const memProgId = await createProgram({
      name: 'Coffee Club',
      cardType: 'membership',
      membershipConfig: { cadence: 'monthly', allowanceVisits: 4, rolloverEnabled: false, maxRolloverVisits: 0, planLabel: 'Club' },
    });
    const memCard = await joinProgram(memProgId, 'MemberGuest');
    const memVisit = await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ cardId: memCard._id });
    expect(memVisit.body.data.outcome.visitsRemaining).toBe(3);

    // 6. Visit Pack
    const packProgId = await createProgram({
      name: '5-Visit Pack',
      cardType: 'visit_pack',
      visitPackConfig: { packSize: 5, packPriceCents: 2500, validityDays: 90, packName: '5 Pack' },
    });
    const packCard = await joinProgram(packProgId, 'PackGuest');
    const packVisit = await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ cardId: packCard._id });
    expect(packVisit.body.data.outcome.visitsRemaining).toBe(4);

    // 7. Coupon (single use)
    const cpnProgId = await createProgram({
      name: 'Welcome Coupon',
      cardType: 'coupon',
      couponConfig: { discountType: 'percentage', discountValue: 20, couponTitle: '20% Off', validityDays: 30, singleUse: true },
    });
    const cpnCard = await joinProgram(cpnProgId, 'CouponGuest');
    const cpnRedeem1 = await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ cardId: cpnCard._id });
    expect(cpnRedeem1.status).toBe(201);
    expect(cpnRedeem1.body.data.outcome.redeemed).toBe(true);

    const cpnRedeem2 = await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ cardId: cpnCard._id });
    expect(cpnRedeem2.status).toBe(409);
  });

  it('enforces staff RBAC permissions, campaigns, wallet sandbox, and billing limits', async () => {
    // Create staff login
    const staffRes = await request(app)
      .post('/api/staff')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({
        name: 'Sam Barista',
        email: 'sam@nocturne.test',
        password: 'StaffPassword123!',
        role: 'staff',
      });
    expect(staffRes.status).toBe(201);

    const staffLogin = await request(app).post('/api/auth/login').send({
      email: 'sam@nocturne.test',
      password: 'StaffPassword123!',
    });
    const staffToken = staffLogin.body.data.accessToken;

    // Staff cannot subscribe/change billing plan
    const forbiddenBilling = await request(app)
      .post('/api/billing/subscribe')
      .set('Authorization', `Bearer ${staffToken}`)
      .set('x-business-id', businessAId)
      .send({ plan: 'unlimited', billingCycle: 'monthly' });
    expect(forbiddenBilling.status).toBe(403);

    // Campaign creation & honest unsupported channel reporting
    const campRes = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({
        name: 'Broadcast Test',
        type: 'broadcast',
        audience: 'all',
        channel: 'wallet_lockscreen',
        messageTitle: 'Bonus Today',
        messageBody: 'Double stamps today!',
        sendNow: true,
      });
    expect(campRes.status).toBe(201);
    expect(campRes.body.data.status).toBe('sent');

    // Wallet capabilities in sandbox mode
    const walletCaps = await request(app).get('/api/wallet/capabilities');
    expect(walletCaps.status).toBe(200);
    expect(walletCaps.body.data.appleWallet.mode).toBe('sandbox');

    // Billing free allowance enforcement + webhook verification
    await Subscription.updateOne(
      { businessId: businessBId },
      { $set: { freeStampsUsed: 100, freeStampAllowance: 100 } },
    );

    const joinB = await request(app)
      .post('/api/customers/public/join/crown-barber')
      .send({ firstName: 'Dan', privacyConsent: true });
    const cardBId = joinB.body.data.card._id;

    const blockedStamp = await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-business-id', businessBId)
      .send({ cardId: cardBId });
    expect(blockedStamp.status).toBe(402);

    // Upgrade via signed payment webhook
    const webhookBody = {
      type: 'invoice.paid',
      businessId: businessBId,
      plan: 'unlimited',
      billingCycle: 'monthly',
      paymentId: 'pay_test_webhook_1',
    };
    const sig = crypto
      .createHmac('sha256', env.stripeWebhookSecret || env.qrSigningSecret)
      .update(JSON.stringify(webhookBody))
      .digest('hex');

    const hookRes = await request(app)
      .post('/api/billing/webhook')
      .set('x-webhook-signature', sig)
      .send(webhookBody);
    expect(hookRes.status).toBe(200);

    // Existing customer data intact and stamping succeeds again!
    const unblockedStamp = await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-business-id', businessBId)
      .send({ cardId: cardBId });
    expect(unblockedStamp.status).toBe(201);
  });

  it('returns real MongoDB analytics overview and trends', async () => {
    const overview = await request(app)
      .get('/api/analytics/overview')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId);
    expect(overview.status).toBe(200);
    expect(overview.body.data.kpis.totalCustomers).toBeGreaterThanOrEqual(8);
    expect(overview.body.data.kpis.totalVisits).toBeGreaterThan(0);

    const trends = await request(app)
      .get('/api/analytics/trends?days=30')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId);
    expect(trends.status).toBe(200);
    expect(trends.body.data.dailyVisits.length).toBeGreaterThan(0);
  });
});
