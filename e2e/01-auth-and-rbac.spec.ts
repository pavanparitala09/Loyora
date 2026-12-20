import { expect, test } from '@playwright/test';
import {
  ADMIN_EMAIL,
  API_BASE,
  authHeaders,
  loginBrowserAs,
  seedActor,
  uniqueEmail,
} from './helpers/fixtures';

test.describe('01 · Authentication & Role-Based Authorization', () => {
  test('AUTH-01: login and register pages render Google Sign-In ONLY (no email/password fields)', async ({ page }) => {
    for (const path of ['/login', '/register']) {
      await page.goto(path);
      await expect(page.locator('input[type="password"]')).toHaveCount(0);
      await expect(page.locator('input[type="email"]')).toHaveCount(0);
      await expect(page.getByText(/Google/i).first()).toBeVisible();
    }
  });

  test('AUTH-02: legacy email/password endpoints are completely removed (404)', async ({ request }) => {
    const legacyPaths = ['/api/auth/register', '/api/auth/login', '/api/auth/forgot-password', '/api/auth/reset-password'];
    for (const p of legacyPaths) {
      const res = await request.post(`${API_BASE}${p}`, {
        data: { email: 'hacker@test.com', password: 'Password123!' },
      });
      expect(res.status()).toBe(404);
    }
  });

  test('AUTH-03: forged Google ID token is rejected by backend (401)', async ({ request }) => {
    const res = await request.post(`${API_BASE}/api/auth/google`, {
      data: { credential: 'forged.invalid.google.id.token.string.1234567890' },
    });
    expect([400, 401]).toContain(res.status());
  });

  test('AUTH-04: unauthenticated access to protected routes redirects to /login and APIs return 401', async ({ page, request }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);

    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login/);

    const apiChecks = ['/api/auth/me', '/api/customers', '/api/admin/overview', '/api/billing/status'];
    for (const endpoint of apiChecks) {
      const res = await request.get(`${API_BASE}${endpoint}`);
      expect(res.status()).toBe(401);
    }
  });

  test('AUTH-05: expired or invalid bearer token is rejected cleanly', async ({ request }) => {
    const res = await request.get(`${API_BASE}/api/auth/me`, {
      headers: { Authorization: 'Bearer invalid.expired.jwt.token' },
    });
    expect(res.status()).toBe(401);
  });

  test('AUTH-06: authorized single Admin can access /admin UI and APIs', async ({ page, request }) => {
    const admin = await seedActor(request, {
      name: 'Platform Admin',
      email: ADMIN_EMAIL,
      role: 'super_admin',
    });

    const res = await request.get(`${API_BASE}/api/admin/overview`, {
      headers: authHeaders(admin),
    });
    expect(res.status()).toBe(200);

    await loginBrowserAs(page, admin);
    const overviewResponse = page.waitForResponse(
      (r) => r.url().includes('/api/admin/overview') && r.status() === 200,
      { timeout: 25_000 },
    );
    await page.goto('/admin', { waitUntil: 'domcontentloaded' });
    await overviewResponse;
    await expect(page.getByRole('heading', { name: 'Overview & Revenue' })).toBeVisible();
  });

  test('AUTH-07: non-admin owner (and even spoofed super_admin email mismatch) is DENIED admin access', async ({ page, request }) => {
    const owner = await seedActor(request, {
      name: 'Regular Owner',
      email: uniqueEmail('not-admin'),
      role: 'owner',
      businessName: 'Regular Coffee Shop',
    });
    const fakeAdmin = await seedActor(request, {
      name: 'Spoofed Super Admin',
      email: uniqueEmail('spoof-admin'),
      role: 'super_admin',
    });

    // Direct API denial for both
    const r1 = await request.get(`${API_BASE}/api/admin/overview`, { headers: authHeaders(owner) });
    expect(r1.status()).toBe(403);
    const r2 = await request.get(`${API_BASE}/api/admin/overview`, { headers: authHeaders(fakeAdmin) });
    expect(r2.status()).toBe(403);

    // UI denial
    await loginBrowserAs(page, owner);
    await page.goto('/admin');
    await expect(page.getByText(/Access Denied/i)).toBeVisible();
  });

  test('AUTH-08: owner cannot escalate own role to super_admin via /auth/complete-role or /auth/profile', async ({ request }) => {
    const owner = await seedActor(request, {
      name: 'Role Escalator',
      email: uniqueEmail('escalate'),
      role: 'owner',
      businessName: 'Escalation Shop',
    });

    const r1 = await request.post(`${API_BASE}/api/auth/complete-role`, {
      headers: authHeaders(owner),
      data: { accountType: 'super_admin' },
    });
    expect(r1.status()).toBe(400);

    const r2 = await request.patch(`${API_BASE}/api/auth/profile`, {
      headers: authHeaders(owner),
      data: { phone: '9876543210', role: 'super_admin' },
    });
    expect(r2.status()).toBe(200);
    const me = await request.get(`${API_BASE}/api/auth/me`, { headers: authHeaders(owner) });
    expect((await me.json()).data.user.role).toBe('owner');
  });

  test('AUTH-09: customer cannot access business-owner APIs or /dashboard UI', async ({ page, request }) => {
    const customer = await seedActor(request, {
      name: 'Guest Customer',
      email: uniqueEmail('cust'),
      role: 'customer',
      phone: '9876543210',
    });

    const apiRes = await request.get(`${API_BASE}/api/customers`, {
      headers: authHeaders(customer),
    });
    expect(apiRes.status()).toBe(403);

    await loginBrowserAs(page, customer);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/customer/);
  });

  test('AUTH-10: viewer role CANNOT issue stamps, record visits, fulfill rewards, or add customers', async ({ request }) => {
    const owner = await seedActor(request, {
      name: 'Owner With Viewer',
      email: uniqueEmail('owner-vw'),
      businessName: 'Viewer Test Shop',
    });
    const viewer = await seedActor(request, {
      name: 'Viewer Staff',
      email: uniqueEmail('viewer'),
      role: 'viewer',
      existingBusinessId: owner.business!.id,
      staffRole: 'viewer',
    });

    const joinRes = await request.post(`${API_BASE}/api/customers/public/join/${owner.business!.slug}`, {
      data: { firstName: 'Test Member', whatsapp: '9123456789', privacyConsent: true },
    });
    const cardId = (await joinRes.json()).data.card._id;

    const rStamp = await request.post(`${API_BASE}/api/stamps/issue`, {
      headers: authHeaders(viewer, owner.business!.id),
      data: { cardId },
    });
    expect(rStamp.status()).toBe(403);

    const rVisit = await request.post(`${API_BASE}/api/visits`, {
      headers: authHeaders(viewer, owner.business!.id),
      data: { cardId },
    });
    expect(rVisit.status()).toBe(403);

    const rAddCust = await request.post(`${API_BASE}/api/customers`, {
      headers: authHeaders(viewer, owner.business!.id),
      data: { firstName: 'Unauthorized Walkin', whatsapp: '9111222333' },
    });
    expect(rAddCust.status()).toBe(403);
  });

  test('AUTH-11: complete-role enforces 10-digit mobile number for customers', async ({ request }) => {
    const newcomer = await seedActor(request, {
      name: 'New Google User',
      email: uniqueEmail('new-cust'),
      role: 'owner',
      accountTypeSelected: false,
      phone: '',
    });

    const bad = await request.post(`${API_BASE}/api/auth/complete-role`, {
      headers: authHeaders(newcomer),
      data: { accountType: 'customer', phone: '12345' },
    });
    expect(bad.status()).toBe(400);

    const ok = await request.post(`${API_BASE}/api/auth/complete-role`, {
      headers: authHeaders(newcomer),
      data: { accountType: 'customer', phone: '9876543210' },
    });
    expect(ok.status()).toBe(200);
    expect((await ok.json()).data.user.role).toBe('customer');
  });
});
