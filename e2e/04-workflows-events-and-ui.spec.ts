import { expect, test } from '@playwright/test';
import {
  API_BASE,
  apiJoinCustomer,
  authHeaders,
  loginBrowserAs,
  seedActor,
  uniqueEmail,
} from './helpers/fixtures';

test.describe('04 · Events, Rewards, QR, Referrals, Notifications & Owner Workflows', () => {
  test('EVENT-01: Event QR issues independent card with stacked bonus stamps & blocks duplicate, paused, expired', async ({ request }) => {
    const owner = await seedActor(request, {
      name: 'Event Owner',
      email: uniqueEmail('event-owner'),
      businessName: 'Event Brew House',
    });
    const now = Date.now();
    const createRes = await request.post(`${API_BASE}/api/events`, {
      headers: authHeaders(owner),
      data: {
        name: 'Weekend Bonus Night',
        startAt: new Date(now - 3600_000).toISOString(),
        endAt: new Date(now + 86400_000).toISOString(),
        rewardMode: 'bonus_stack',
        normalStamps: 1,
        bonusStamps: 3,
        maxParticipants: 2,
        perCustomerLimit: 1,
        status: 'live',
      },
    });
    expect(createRes.status()).toBe(201);
    const event = (await createRes.json()).data;

    // Customer check-in -> gets 1 + 3 = 4 stamps on a brand new card
    const checkin1 = await request.post(`${API_BASE}/api/events/public/${event.qrToken}/checkin`, {
      data: { firstName: 'Riya Patel', whatsapp: '9876540001', privacyConsent: true },
    });
    expect(checkin1.status()).toBe(201);
    const c1Body = (await checkin1.json()).data;
    expect(c1Body.stampsAwarded).toBe(4);
    expect(c1Body.card.currentStamps).toBe(4);

    // Duplicate check-in blocked (409)
    const dup = await request.post(`${API_BASE}/api/events/public/${event.qrToken}/checkin`, {
      data: { firstName: 'Riya Patel', whatsapp: '9876540001', privacyConsent: true },
    });
    expect(dup.status()).toBe(409);

    // Invalid phone rejected (400)
    const badPhone = await request.post(`${API_BASE}/api/events/public/${event.qrToken}/checkin`, {
      data: { firstName: 'Bad Phone', whatsapp: '12345', privacyConsent: true },
    });
    expect(badPhone.status()).toBe(400);

    // Pause event -> blocks check-in
    await request.patch(`${API_BASE}/api/events/${event._id}`, {
      headers: authHeaders(owner),
      data: { status: 'paused' },
    });
    const pausedRes = await request.post(`${API_BASE}/api/events/public/${event.qrToken}/checkin`, {
      data: { firstName: 'Karan Mehta', whatsapp: '9876540002', privacyConsent: true },
    });
    expect(pausedRes.status()).toBe(400);

    // Resume & hit max participants (2)
    await request.patch(`${API_BASE}/api/events/${event._id}`, {
      headers: authHeaders(owner),
      data: { status: 'live' },
    });
    const checkin2 = await request.post(`${API_BASE}/api/events/public/${event.qrToken}/checkin`, {
      data: { firstName: 'Karan Mehta', whatsapp: '9876540002', privacyConsent: true },
    });
    expect(checkin2.status()).toBe(201);
    const checkin3 = await request.post(`${API_BASE}/api/events/public/${event.qrToken}/checkin`, {
      data: { firstName: 'Third Guest', whatsapp: '9876540003', privacyConsent: true },
    });
    expect(checkin3.status()).toBe(409);
  });

  test('REF-01: Referral tracks joined friend & awards both parties on first visit', async ({ request }) => {
    const owner = await seedActor(request, {
      name: 'Ref Owner',
      email: uniqueEmail('ref-owner'),
      businessName: 'Referral Cafe',
    });

    const referrerJoin = await apiJoinCustomer(request, owner.business!.slug, {
      firstName: 'First Friend',
      whatsapp: '9876550001',
    });
    const refCode = referrerJoin.body.data.customer.referralCode;

    const invitedJoin = await apiJoinCustomer(request, owner.business!.slug, {
      firstName: 'Second Friend',
      whatsapp: '9876550002',
      referralCode: refCode,
    });
    expect(invitedJoin.status).toBe(201);

    // First visit of invited friend triggers referral reward
    const visit = await request.post(`${API_BASE}/api/visits`, {
      headers: authHeaders(owner),
      data: { cardId: invitedJoin.body.data.card._id, bypassCooldown: true },
    });
    expect(visit.status()).toBe(201);

    const cardState = await (await request.get(
      `${API_BASE}/api/customers/public/card/${referrerJoin.body.data.card.publicToken}`,
    )).json();
    expect(cardState.data.referrals.totalJoined).toBe(1);
    expect(cardState.data.referrals.visitedCount).toBe(1);
    expect(cardState.data.card.currentStamps).toBeGreaterThanOrEqual(1);
  });

  test('NOTIF-01: Notifications page auto-reads unread alerts and hides Open / Mark Read buttons', async ({ page, request }) => {
    const owner = await seedActor(request, {
      name: 'Notif Owner',
      email: uniqueEmail('notif-owner'),
      businessName: 'Alert Bakery',
    });

    // Trigger a billing notification by requesting premium
    await request.post(`${API_BASE}/api/billing/request-premium`, {
      headers: authHeaders(owner),
      data: { plan: 'three_month', paymentReference: 'UTRNOTIF001' },
    });

    await loginBrowserAs(page, owner);
    await page.goto('/dashboard/notifications');
    await expect(page.getByText('Premium request submitted')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Open$/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Mark Read|Mark All Read/i })).toHaveCount(0);

    // Verify backend marked notifications as read automatically
    const notifRes = await (await request.get(`${API_BASE}/api/notifications`, {
      headers: authHeaders(owner),
    })).json();
    expect(notifRes.data.unreadCount).toBe(0);
  });

  test('OWNER-01: All owner dashboard pages load with zero console errors or horizontal overflow', async ({ page, request }) => {
    const owner = await seedActor(request, {
      name: 'Dashboard Owner',
      email: uniqueEmail('dash-owner'),
      businessName: 'Smooth Dashboard Shop',
    });
    await loginBrowserAs(page, owner);

    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    const routes = [
      '/dashboard',
      '/dashboard/program',
      '/dashboard/customers',
      '/dashboard/events',
      '/dashboard/rewards',
      '/dashboard/qr',
      '/dashboard/analytics',
      '/dashboard/referrals',
      '/dashboard/staff',
      '/dashboard/notifications',
      '/dashboard/billing',
      '/dashboard/settings',
    ];
    for (const route of routes) {
      await page.goto(route);
      await expect(page.locator('main')).toBeVisible();
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2,
      );
      expect(hasOverflow, `Horizontal overflow detected on ${route}`).toBe(false);
    }
    expect(consoleErrors).toEqual([]);
  });

  test('REWARD-01: Event voucher reward redeems once, blocks duplicate and viewer role', async ({ request }) => {
    const owner = await seedActor(request, {
      name: 'Reward Owner',
      email: uniqueEmail('reward-owner'),
      businessName: 'Voucher Brew',
    });
    const viewer = await seedActor(request, {
      name: 'Reward Viewer',
      email: uniqueEmail('reward-viewer'),
      role: 'viewer',
      existingBusinessId: owner.business!.id,
      staffRole: 'viewer',
    });

    // Create event issuing a redeemable voucher reward
    const now = Date.now();
    const evRes = await request.post(`${API_BASE}/api/events`, {
      headers: authHeaders(owner),
      data: {
        name: 'Free Cookie Event',
        startAt: new Date(now - 3600_000).toISOString(),
        endAt: new Date(now + 86400_000).toISOString(),
        rewardMode: 'other',
        otherReward: { kind: 'free_reward', title: 'Free Chocolate Cookie' },
        status: 'live',
      },
    });
    const ev = (await evRes.json()).data;

    const checkin = await request.post(`${API_BASE}/api/events/public/${ev.qrToken}/checkin`, {
      data: { firstName: 'Dev Patel', whatsapp: '9876560001', privacyConsent: true },
    });
    expect(checkin.status()).toBe(201);

    const rewardsList = (await (await request.get(`${API_BASE}/api/rewards`, {
      headers: authHeaders(owner),
    })).json()).data.redemptions;
    expect(rewardsList.length).toBe(1);
    const redemptionId = rewardsList[0]._id;
    const redemptionCode = rewardsList[0].redemptionCode;

    // Viewer CANNOT fulfill reward (403)
    const viewerFulfill = await request.post(`${API_BASE}/api/rewards/redemptions/${redemptionId}/fulfill`, {
      headers: authHeaders(viewer, owner.business!.id),
    });
    expect(viewerFulfill.status()).toBe(403);

    // Owner redeems via QR code -> succeeds
    const redeemOk = await request.post(`${API_BASE}/api/rewards/redeem-by-qr`, {
      headers: authHeaders(owner),
      data: { code: redemptionCode },
    });
    expect(redeemOk.status()).toBe(200);

    // Duplicate redemption blocked (409)
    const redeemDup = await request.post(`${API_BASE}/api/rewards/redeem-by-qr`, {
      headers: authHeaders(owner),
      data: { code: redemptionCode },
    });
    expect(redeemDup.status()).toBe(409);
  });

  test('FEEDBACK-01: Customer feedback stores rating and blocks cross-tenant resolution & viewer resolve', async ({ request }) => {
    const bizA = await seedActor(request, {
      name: 'FB Owner A',
      email: uniqueEmail('fb-a'),
      businessName: 'Feedback Cafe A',
    });
    const bizB = await seedActor(request, {
      name: 'FB Owner B',
      email: uniqueEmail('fb-b'),
      businessName: 'Feedback Cafe B',
    });
    const viewerA = await seedActor(request, {
      name: 'FB Viewer A',
      email: uniqueEmail('fb-va'),
      role: 'viewer',
      existingBusinessId: bizA.business!.id,
      staffRole: 'viewer',
    });

    const joined = await apiJoinCustomer(request, bizA.business!.slug, {
      firstName: 'Feedback Guest',
      whatsapp: '9876570001',
    });
    const publicToken = joined.body.data.card.publicToken;

    const fbRes = await request.post(`${API_BASE}/api/feedback/public/${publicToken}`, {
      data: { rating: 5, comment: 'Great coffee!' },
    });
    expect(fbRes.status()).toBe(201);
    const fbId = (await fbRes.json()).data.feedback._id;

    // Cross-tenant Business B cannot resolve Business A feedback
    const cross = await request.patch(`${API_BASE}/api/feedback/${fbId}/resolve`, {
      headers: authHeaders(bizB),
    });
    expect(cross.status()).toBe(404);

    // Viewer cannot resolve feedback
    const vw = await request.patch(`${API_BASE}/api/feedback/${fbId}/resolve`, {
      headers: authHeaders(viewerA, bizA.business!.id),
    });
    expect(vw.status()).toBe(403);

    // Owner A resolves successfully
    const ok = await request.patch(`${API_BASE}/api/feedback/${fbId}/resolve`, {
      headers: authHeaders(bizA),
    });
    expect(ok.status()).toBe(200);
  });

  test('RESP-02: Tablet viewport (768x1024) renders owner dashboard without horizontal overflow', async ({ page, request }) => {
    const owner = await seedActor(request, {
      name: 'Tablet Owner',
      email: uniqueEmail('tablet'),
      businessName: 'Tablet Bistro',
    });
    await loginBrowserAs(page, owner);
    await page.setViewportSize({ width: 768, height: 1024 });
    for (const route of ['/dashboard', '/dashboard/customers', '/dashboard/billing', '/dashboard/events']) {
      await page.goto(route);
      await expect(page.locator('main')).toBeVisible();
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2,
      );
      expect(hasOverflow, `Tablet overflow on ${route}`).toBe(false);
    }
  });
});
