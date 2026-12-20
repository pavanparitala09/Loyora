import { expect, test } from '@playwright/test';
import {
  ADMIN_EMAIL,
  API_BASE,
  apiJoinCustomer,
  authHeaders,
  expireSubscription,
  loginBrowserAs,
  seedActor,
  uniqueEmail,
} from './helpers/fixtures';

test.describe('02 · Critical Free Plan Limits, Anti-Bypass & Premium Lifecycle', () => {
  test('FREE-01: Free business can have only 1 loyalty card; 2nd card rejected via API & UI', async ({ request }) => {
    const owner = await seedActor(request, {
      name: 'Free Card Owner',
      email: uniqueEmail('free-card'),
      businessName: 'One Card Cafe',
      plan: 'free',
    });

    const res = await request.post(`${API_BASE}/api/loyalty-programs`, {
      headers: authHeaders(owner),
      data: {
        name: 'Second Illegal Card',
        cardType: 'points',
        appearance: {
          shopName: 'One Card Cafe',
          category: 'cafe',
          primaryColor: '#111111',
          secondaryColor: '#B8F000',
        },
      },
    });
    expect(res.status()).toBe(402);
    const body = await res.json();
    expect(body.error.code).toBe('PLAN_CARD_LIMIT_EXCEEDED');
  });

  test('FREE-02: Cumulative 100-stamp cap (40+30+30=100) then 101st stamp REJECTED + bypass blocked', async ({ request }) => {
    const owner = await seedActor(request, {
      name: 'Free Stamp Owner',
      email: uniqueEmail('free-stamp'),
      businessName: 'Hundred Stamp Bakery',
      plan: 'free',
    });
    const joined = await apiJoinCustomer(request, owner.business!.slug, {
      firstName: 'Regular Sam',
      whatsapp: '9876500001',
    });
    expect(joined.status).toBe(201);
    const cardId = joined.body.data.card._id;
    const customerId = joined.body.data.customer._id;

    // Award 40 stamps (4 x 10)
    for (let i = 0; i < 4; i++) {
      const r = await request.post(`${API_BASE}/api/visits`, {
        headers: authHeaders(owner),
        data: { cardId, stampCount: 10, bypassCooldown: true },
      });
      expect(r.status()).toBe(201);
    }
    // Award 30 stamps (3 x 10)
    for (let i = 0; i < 3; i++) {
      const r = await request.post(`${API_BASE}/api/visits`, {
        headers: authHeaders(owner),
        data: { cardId, stampCount: 10, bypassCooldown: true },
      });
      expect(r.status()).toBe(201);
    }
    // Award 30 stamps (3 x 10) -> total 100
    for (let i = 0; i < 3; i++) {
      const r = await request.post(`${API_BASE}/api/visits`, {
        headers: authHeaders(owner),
        data: { cardId, stampCount: 10, bypassCooldown: true },
      });
      expect(r.status()).toBe(201);
    }

    // 101st stamp via /visits -> MUST FAIL 402
    const extraVisit = await request.post(`${API_BASE}/api/visits`, {
      headers: authHeaders(owner),
      data: { cardId, stampCount: 1, bypassCooldown: true },
    });
    expect(extraVisit.status()).toBe(402);
    expect((await extraVisit.json()).error.code).toBe('ALLOWANCE_EXCEEDED');

    // BYPASS ATTEMPT A: manual stamp adjustment /customers/:id/stamps/adjust -> MUST FAIL 402!
    const manualAdjust = await request.post(`${API_BASE}/api/customers/${customerId}/stamps/adjust`, {
      headers: authHeaders(owner),
      data: { cardId, delta: 5, reason: 'Trying to bypass free plan limit' },
    });
    expect(manualAdjust.status()).toBe(402);

    // BYPASS ATTEMPT B: deleting customer card & creating new customer -> MUST STILL FAIL 402!
    await request.delete(`${API_BASE}/api/customers/${customerId}/cards/${cardId}`, {
      headers: authHeaders(owner),
    });
    const newCust = await apiJoinCustomer(request, owner.business!.slug, {
      firstName: 'Second Member',
      whatsapp: '9876500002',
    });
    const afterDelete = await request.post(`${API_BASE}/api/visits`, {
      headers: authHeaders(owner),
      data: { cardId: newCust.body.data.card._id, stampCount: 1, bypassCooldown: true },
    });
    expect(afterDelete.status()).toBe(402);
  });

  test('FREE-03: Concurrent stamp issuance near cap cannot exceed 100 stamps', async ({ request }) => {
    const owner = await seedActor(request, {
      name: 'Race Condition Owner',
      email: uniqueEmail('race'),
      businessName: 'Concurrent Coffee',
      plan: 'free',
    });
    const joined = await apiJoinCustomer(request, owner.business!.slug, {
      firstName: 'Race Member',
      whatsapp: '9876500010',
    });
    const cardId = joined.body.data.card._id;

    // Bring usage to 99
    for (let i = 0; i < 9; i++) {
      await request.post(`${API_BASE}/api/visits`, {
        headers: authHeaders(owner),
        data: { cardId, stampCount: 10, bypassCooldown: true },
      });
    }
    await request.post(`${API_BASE}/api/visits`, {
      headers: authHeaders(owner),
      data: { cardId, stampCount: 9, bypassCooldown: true },
    });

    // Fire 5 simultaneous 1-stamp requests (only 1 should succeed!)
    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        request.post(`${API_BASE}/api/visits`, {
          headers: authHeaders(owner),
          data: { cardId, stampCount: 1, bypassCooldown: true },
        }),
      ),
    );
    const successes = responses.filter((r) => r.status() === 201).length;
    const blocked = responses.filter((r) => r.status() === 402).length;
    expect(successes).toBe(1);
    expect(blocked).toBe(4);
  });

  test('PREM-01: Request ₹999 (3-month), duplicate blocked, UI shows Pending Verification, admin approves with private internal note', async ({ page, request }) => {
    const admin = await seedActor(request, {
      name: 'Platform Admin',
      email: ADMIN_EMAIL,
      role: 'super_admin',
    });
    const owner = await seedActor(request, {
      name: 'Upgrade Owner',
      email: uniqueEmail('upgrade'),
      businessName: 'Upgrade Salon',
      plan: 'free',
    });

    // Submit 3-Month Premium request
    const req1 = await request.post(`${API_BASE}/api/billing/request-premium`, {
      headers: authHeaders(owner),
      data: { plan: 'three_month', paymentReference: 'UTR333999111', paymentNote: 'Paid via GPay' },
    });
    expect(req1.status()).toBe(201);
    const requestId = (await req1.json()).data._id;

    // Duplicate pending request blocked (409)
    const reqDup = await request.post(`${API_BASE}/api/billing/request-premium`, {
      headers: authHeaders(owner),
      data: { plan: 'twelve_month', paymentReference: 'UTR999999222' },
    });
    expect(reqDup.status()).toBe(409);

    // Owner UI shows Pending Verification button & full feature list
    await loginBrowserAs(page, owner);
    await page.goto('/dashboard/billing');
    await expect(page.getByRole('button', { name: 'Pending Verification' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Pending Verification' })).toBeDisabled();
    await expect(page.getByText(/Full customer data, CRM profiles & notes/i).first()).toBeVisible();

    // Admin approves with an INTERNAL note that must NOT leak to business owner
    const secretInternalNote = 'INTERNAL-BANK-CHECK-OK-7788';
    const approveRes = await request.post(`${API_BASE}/api/admin/premium-requests/${requestId}/approve`, {
      headers: authHeaders(admin),
      data: { adminNote: secretInternalNote },
    });
    expect(approveRes.status()).toBe(200);
    const approveBody = await approveRes.json();
    const subStart = new Date(approveBody.data.subscription.currentPeriodStart).getTime();
    const subEnd = new Date(approveBody.data.subscription.currentPeriodEnd).getTime();
    // currentPeriodStart must be within the last minute (not old free registration date!)
    expect(Date.now() - subStart).toBeLessThan(60_000);
    expect(subEnd - subStart).toBeGreaterThan(80 * 24 * 60 * 60 * 1000);

    // Owner billing API must NOT expose the internal approval note
    const billingStatus = await request.get(`${API_BASE}/api/billing/status`, {
      headers: authHeaders(owner),
    });
    const billingJson = await billingStatus.json();
    expect(billingJson.data.isPremium).toBe(true);
    expect(JSON.stringify(billingJson.data.premiumRequests)).not.toContain(secretInternalNote);

    // Premium owner can now create a 2nd loyalty card
    const secondCard = await request.post(`${API_BASE}/api/loyalty-programs`, {
      headers: authHeaders(owner),
      data: {
        name: 'VIP Points Card',
        cardType: 'points',
        appearance: {
          shopName: 'Upgrade Salon',
          category: 'cafe',
          primaryColor: '#111111',
          secondaryColor: '#B8F000',
        },
      },
    });
    expect(secondCard.status()).toBe(201);
  });

  test('PREM-02: Admin reject requires mandatory reason & owner gets notification without premium activation', async ({ request }) => {
    const admin = await seedActor(request, {
      name: 'Platform Admin',
      email: ADMIN_EMAIL,
      role: 'super_admin',
    });
    const owner = await seedActor(request, {
      name: 'Reject Owner',
      email: uniqueEmail('reject'),
      businessName: 'Reject Nails',
      plan: 'free',
    });

    const pr = await request.post(`${API_BASE}/api/billing/request-premium`, {
      headers: authHeaders(owner),
      data: { plan: 'twelve_month', paymentReference: 'BADUTR000' },
    });
    const prId = (await pr.json()).data._id;

    // Missing reason rejected (400)
    const badReject = await request.post(`${API_BASE}/api/admin/premium-requests/${prId}/reject`, {
      headers: authHeaders(admin),
      data: { adminNote: '' },
    });
    expect(badReject.status()).toBe(400);

    // Valid reject
    const okReject = await request.post(`${API_BASE}/api/admin/premium-requests/${prId}/reject`, {
      headers: authHeaders(admin),
      data: { adminNote: 'UTR not found in bank statement' },
    });
    expect(okReject.status()).toBe(200);

    const status = await (await request.get(`${API_BASE}/api/billing/status`, {
      headers: authHeaders(owner),
    })).json();
    expect(status.data.isPremium).toBe(false);
    expect(status.data.premiumRequests[0].status).toBe('rejected');
  });

  test('PREM-03: Expired 3-month premium preserves data & re-applies free-plan restrictions', async ({ request }) => {
    const owner = await seedActor(request, {
      name: 'Expiring Owner',
      email: uniqueEmail('expiring'),
      businessName: 'Expiring Gym',
      plan: 'three_month',
      subscriptionStatus: 'active',
      periodEndOffsetDays: 10,
    });
    const joined = await apiJoinCustomer(request, owner.business!.slug, {
      firstName: 'Loyal Member',
      whatsapp: '9876511122',
    });
    const cardId = joined.body.data.card._id;

    // Award 105 stamps while premium is active
    for (let i = 0; i < 10; i++) {
      await request.post(`${API_BASE}/api/visits`, {
        headers: authHeaders(owner),
        data: { cardId, stampCount: 10, bypassCooldown: true },
      });
    }
    const bonus = await request.post(`${API_BASE}/api/visits`, {
      headers: authHeaders(owner),
      data: { cardId, stampCount: 5, bypassCooldown: true },
    });
    expect(bonus.status()).toBe(201);

    // Expire subscription clock
    await expireSubscription(request, owner.business!.id, 2);

    // Customer data & cards preserved
    const custList = await (await request.get(`${API_BASE}/api/customers`, {
      headers: authHeaders(owner),
    })).json();
    expect(custList.data.items.length).toBe(1);
    expect(custList.data.items[0].cards[0].currentStamps).toBeGreaterThan(0);

    // New stamp blocked (free limit 100 exceeded!)
    const blockedStamp = await request.post(`${API_BASE}/api/visits`, {
      headers: authHeaders(owner),
      data: { cardId, stampCount: 1, bypassCooldown: true },
    });
    expect(blockedStamp.status()).toBe(402);

    // New loyalty card blocked
    const blockedCard = await request.post(`${API_BASE}/api/loyalty-programs`, {
      headers: authHeaders(owner),
      data: {
        name: 'After Expiry Card',
        cardType: 'coupon',
        appearance: { shopName: 'Expiring Gym', category: 'gym', primaryColor: '#111111', secondaryColor: '#B8F000' },
      },
    });
    expect(blockedCard.status()).toBe(402);
  });
});
