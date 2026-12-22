import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { Subscription, User } from './models/index.js';
import { createTestOwnerWithBusiness } from './testHelpers.js';
import { signAccessToken } from './utils/crypto.js';

describe('LOYORA SaaS Full Integration Suite', () => {
  let replSet: MongoMemoryReplSet;
  const app = createApp();

  let ownerAToken = '';
  let businessAId = '';
  let businessASlug = '';

  let ownerBToken = '';
  let businessBId = '';

  let adminToken = '';

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await connectDatabase(replSet.getUri());
    await Promise.all(
      Object.values(mongoose.models).map((m) => m.createCollection().catch(() => {})),
    );
    await Promise.all(
      Object.values(mongoose.models).map((m) => m.init().catch(() => {})),
    );

    const adminUser = await User.create({
      name: 'Platform Admin',
      email: env.adminEmail,
      phone: '9876543200',
      googleSub: 'vitest-admin-sub',
      role: 'super_admin',
      accountTypeSelected: true,
      emailVerified: true,
      isActive: true,
    });
    adminToken = signAccessToken({
      sub: adminUser._id.toString(),
      email: adminUser.email,
      role: adminUser.role,
    });
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (replSet) await replSet.stop();
  });

  it('provisions Business A & Business B via Google-auth test helper and completes onboarding', async () => {
    const bizA = await createTestOwnerWithBusiness({
      name: 'Alice Owner',
      email: 'alice@nocturne.test',
      businessName: 'Nocturne Roasters',
      category: 'cafe',
    });
    ownerAToken = bizA.accessToken;
    businessAId = bizA.business._id.toString();
    businessASlug = bizA.business.slug;

    const onboardRes = await request(app)
      .post('/api/businesses/onboarding')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({
        name: 'Nocturne Roasters',
        category: 'cafe',
        address: '248 Mercer St',
        contactPhone: '9876543211',
        timezone: 'UTC',
        averageTicketCents: 1500,
        googleReviewUrl: 'https://g.page/r/nocturne',
        googleReviewThresholdVisits: 2,
      });
    expect(onboardRes.status).toBe(200);
    expect(onboardRes.body.data.onboardingCompleted).toBe(true);

    // Provision Tenant B for isolation tests
    const bizB = await createTestOwnerWithBusiness({
      name: 'Bob Owner',
      email: 'bob@crownblade.test',
      businessName: 'Crown Barber',
      category: 'barber',
    });
    ownerBToken = bizB.accessToken;
    businessBId = bizB.business._id.toString();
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
        whatsapp: '9876543212',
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
        whatsapp: '9876543213',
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
      .send({ firstName: 'Temp Delete', whatsapp: '9876543214' });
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
    // Upgrade Business A to Premium via admin approval so multiple loyalty cards are allowed
    const upReq = await request(app)
      .post('/api/billing/request-premium')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ plan: 'twelve_month', paymentReference: 'UTRVITEST12M' });
    expect(upReq.status).toBe(201);
    const upApprove = await request(app)
      .post(`/api/admin/premium-requests/${upReq.body.data._id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ adminNote: 'Vitest verified' });
    expect(upApprove.status).toBe(200);

    let phoneSeq = 9876543300;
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
        .send({ firstName, whatsapp: String(phoneSeq++), privacyConsent: true, programId });
      expect(res.status).toBe(201);
      return res.body.data.card as { _id: string; publicToken: string };
    };

    // 1. Spin to Win (stamp card -> full -> spin -> card restarts at 0)
    const spinProgId = await createProgram({
      name: 'Prize Wheel',
      cardType: 'spin_to_win',
      spinToWinConfig: {
        visitsRequiredPerSpin: 2,
        prizes: [
          { id: 'p1', label: 'Free Latte', probabilityWeight: 50, inventory: 5, color: '#8B5CF6' },
          { id: 'p2', label: '10% Off', probabilityWeight: 50, inventory: null, color: '#06B6D4' },
        ],
      },
    });
    const spinCard = await joinProgram(spinProgId, 'SpinGuest');
    const firstSpinStamp = await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ cardId: spinCard._id, bypassCooldown: true });
    expect(firstSpinStamp.body.data.outcome.currentStamps).toBe(1);
    expect(firstSpinStamp.body.data.outcome.spinCredits).toBe(0);

    const secondSpinStamp = await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ cardId: spinCard._id, bypassCooldown: true });
    expect(secondSpinStamp.body.data.outcome.currentStamps).toBe(2);
    expect(secondSpinStamp.body.data.outcome.spinCredits).toBe(1);

    const spinResult = await request(app).post(`/api/loyalty-cards/public/${spinCard.publicToken}/spin`);
    expect(spinResult.status).toBe(200);
    expect(spinResult.body.data.prize.label).toBeTruthy();
    expect(spinResult.body.data.cardRestarted).toBe(true);
    expect(spinResult.body.data.currentStamps).toBe(0);
    expect(spinResult.body.data.visitsTowardSpin).toBe(0);

    // Owner can also spin once stamps are filled again
    await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId)
      .send({ cardId: spinCard._id, stampCount: 2, bypassCooldown: true });
    const ownerSpinResult = await request(app)
      .post(`/api/loyalty-cards/${spinCard._id}/spin`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-business-id', businessAId);
    expect(ownerSpinResult.status).toBe(200);
    expect(ownerSpinResult.body.data.prize.label).toBeTruthy();
    expect(ownerSpinResult.body.data.currentStamps).toBe(0);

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
    // Create staff member (Google-only auth: mint signed token for the created staff user)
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

    const staffUser = await User.findOne({ email: 'sam@nocturne.test' });
    expect(staffUser).toBeTruthy();
    const staffToken = signAccessToken({
      sub: staffUser!._id.toString(),
      email: staffUser!.email,
      role: staffUser!.role,
    });

    // Staff cannot request/upgrade billing plan (owner-only)
    const forbiddenBilling = await request(app)
      .post('/api/billing/request-premium')
      .set('Authorization', `Bearer ${staffToken}`)
      .set('x-business-id', businessAId)
      .send({ plan: 'three_month', paymentReference: 'STAFFILLEGAL1' });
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

    // Billing free allowance enforcement + admin approval workflow
    await Subscription.updateOne(
      { businessId: businessBId },
      { $set: { freeStampsUsed: 100, freeStampAllowance: 100 } },
    );

    const joinB = await request(app)
      .post('/api/customers/public/join/crown-barber')
      .send({ firstName: 'Dan', whatsapp: '9876543999', privacyConsent: true });
    expect(joinB.status).toBe(201);
    const cardBId = joinB.body.data.card._id;

    const blockedStamp = await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-business-id', businessBId)
      .send({ cardId: cardBId });
    expect(blockedStamp.status).toBe(402);

    // Upgrade via owner request + admin verification approval
    const prB = await request(app)
      .post('/api/billing/request-premium')
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-business-id', businessBId)
      .send({ plan: 'three_month', paymentReference: 'UTRVITESTB999' });
    expect(prB.status).toBe(201);

    const approveB = await request(app)
      .post(`/api/admin/premium-requests/${prB.body.data._id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ adminNote: 'Approved in Vitest' });
    expect(approveB.status).toBe(200);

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
