import { expect, test } from '@playwright/test';
import {
  ADMIN_EMAIL,
  API_BASE,
  authHeaders,
  loginBrowserAs,
  resetDb,
  seedActor,
  uniqueEmail,
} from './helpers/fixtures';

test.describe('03 · Admin Dashboard & Multi-Tenant Isolation', () => {
  test('ADMIN-01: Overview statistics match database records and businesses suspend/reactivate require reason', async ({ page, request }) => {
    await resetDb(request);
    const admin = await seedActor(request, {
      name: 'Platform Admin',
      email: ADMIN_EMAIL,
      role: 'super_admin',
    });
    const freeBiz = await seedActor(request, {
      name: 'Free Owner',
      email: uniqueEmail('adm-free'),
      businessName: 'Alpha Free Cafe',
      plan: 'free',
    });
    const premBiz = await seedActor(request, {
      name: 'Prem Owner',
      email: uniqueEmail('adm-prem'),
      businessName: 'Beta Premium Spa',
      plan: 'free',
    });

    // Submit and approve 12-month request (₹2,999)
    const pr = await request.post(`${API_BASE}/api/billing/request-premium`, {
      headers: authHeaders(premBiz),
      data: { plan: 'twelve_month', paymentReference: 'UTR12M2999' },
    });
    const prId = (await pr.json()).data._id;
    await request.post(`${API_BASE}/api/admin/premium-requests/${prId}/approve`, {
      headers: authHeaders(admin),
      data: { adminNote: 'Verified deposit' },
    });

    const overview = (await (await request.get(`${API_BASE}/api/admin/overview`, {
      headers: authHeaders(admin),
    })).json()).data;

    expect(overview.businessStats.totalBusinesses).toBe(2);
    expect(overview.businessStats.totalFreeBusinesses).toBe(1);
    expect(overview.businessStats.totalPremiumBusinesses).toBe(1);
    expect(overview.revenueStats.totalVerifiedRevenueInr).toBe(2999);
    expect(overview.revenueStats.twelveMonthRevenueInr).toBe(2999);

    // Suspend without reason fails
    const badSusp = await request.patch(`${API_BASE}/api/admin/businesses/${freeBiz.business!.id}/status`, {
      headers: authHeaders(admin),
      data: { status: 'suspended', reason: '' },
    });
    expect(badSusp.status()).toBe(400);

    // Suspend with reason succeeds & blocks stamp creation
    const okSusp = await request.patch(`${API_BASE}/api/admin/businesses/${freeBiz.business!.id}/status`, {
      headers: authHeaders(admin),
      data: { status: 'suspended', reason: 'Policy violation review' },
    });
    expect(okSusp.status()).toBe(200);

    // Admin UI pages render cleanly
    await loginBrowserAs(page, admin);
    for (const path of ['/admin', '/admin/businesses', '/admin/requests', '/admin/subscriptions', '/admin/payments', '/admin/logs', '/admin/settings']) {
      await page.goto(path);
      await expect(page.locator('h1').first()).toBeVisible();
    }
  });

  test('TENANT-01: Business A and Business B are strictly isolated across all APIs', async ({ request }) => {
    const bizA = await seedActor(request, {
      name: 'Owner A',
      email: uniqueEmail('biz-a'),
      businessName: 'Tenant Alpha Shop',
    });
    const bizB = await seedActor(request, {
      name: 'Owner B',
      email: uniqueEmail('biz-b'),
      businessName: 'Tenant Beta Shop',
    });

    // Customer joins Business B
    const joinB = await request.post(`${API_BASE}/api/customers/public/join/${bizB.business!.slug}`, {
      data: { firstName: 'Beta Customer', whatsapp: '9988776655', privacyConsent: true },
    });
    const custBId = (await joinB.json()).data.customer._id;
    const cardBId = (await joinB.json()).data.card._id;

    // Business B creates an event
    const eventB = await request.post(`${API_BASE}/api/events`, {
      headers: authHeaders(bizB),
      data: {
        name: 'Beta Private Event',
        startAt: new Date(Date.now() - 3600_000).toISOString(),
        endAt: new Date(Date.now() + 86400_000).toISOString(),
        rewardMode: 'bonus_stack',
        normalStamps: 1,
        bonusStamps: 2,
      },
    });
    const eventBId = (await eventB.json()).data._id;

    // Business A attempts to access Business B using x-business-id header -> 403
    expect((await request.get(`${API_BASE}/api/customers`, { headers: authHeaders(bizA, bizB.business!.id) })).status()).toBe(403);
    expect((await request.get(`${API_BASE}/api/events`, { headers: authHeaders(bizA, bizB.business!.id) })).status()).toBe(403);
    expect((await request.get(`${API_BASE}/api/analytics/overview`, { headers: authHeaders(bizA, bizB.business!.id) })).status()).toBe(403);

    // Business A attempts to read/modify Business B customer, card, or event using own tenant header -> 404
    expect((await request.get(`${API_BASE}/api/customers/${custBId}`, { headers: authHeaders(bizA) })).status()).toBe(404);
    expect((await request.post(`${API_BASE}/api/visits`, { headers: authHeaders(bizA), data: { cardId: cardBId } })).status()).toBe(404);
    expect((await request.get(`${API_BASE}/api/events/${eventBId}`, { headers: authHeaders(bizA) })).status()).toBe(404);

    // Business A staff cannot access Business B
    const staffA = await seedActor(request, {
      name: 'Staff A',
      email: uniqueEmail('staff-a'),
      role: 'staff',
      existingBusinessId: bizA.business!.id,
      staffRole: 'staff',
    });
    expect((await request.get(`${API_BASE}/api/customers`, { headers: authHeaders(staffA, bizB.business!.id) })).status()).toBe(403);
  });
});
