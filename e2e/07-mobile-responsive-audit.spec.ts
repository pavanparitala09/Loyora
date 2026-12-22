import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import {
  ADMIN_EMAIL,
  API_BASE,
  apiJoinCustomer,
  authHeaders,
  loginBrowserAs,
  resetDb,
  seedActor,
  uniqueEmail,
} from './helpers/fixtures';

const VIEWPORTS = [
  { name: '320x700', width: 320, height: 700 },
  { name: '375x812', width: 375, height: 812 },
  { name: '390x844', width: 390, height: 844 },
  { name: '430x932', width: 430, height: 932 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1024x768', width: 1024, height: 768 },
  { name: '1440x900', width: 1440, height: 900 },
];

const AUDIT_PHASE = process.env.AUDIT_PHASE ?? '';
const SCREENSHOT_DIR = process.env.AUDIT_DIR ?? '';
const STRICT_ASSERT = AUDIT_PHASE !== 'before';

function saveShotPath(name: string): string | null {
  if (!AUDIT_PHASE || !SCREENSHOT_DIR) return null;
  const dir = path.join(SCREENSHOT_DIR, AUDIT_PHASE);
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, `${name}.png`);
}

test.describe('Mobile & Tablet Responsive UI Audit (All 7 Viewports)', () => {
  test.setTimeout(300_000);

  test('verifies overflow, navigation, card swipe, and captures screenshots across owner, admin, customer, and marketing routes', async ({
    page,
    request,
  }) => {
    await resetDb(request);

    const owner = await seedActor(request, {
      name: 'Maya Mobile',
      email: uniqueEmail('maya-mob'),
      role: 'owner',
      businessName: 'Sunrise Espresso',
      category: 'cafe',
      plan: 'free',
    });
    const admin = await seedActor(request, {
      name: 'Platform Admin',
      email: ADMIN_EMAIL,
      role: 'super_admin',
    });
    const customerUser = await seedActor(request, {
      name: 'Ravi Member',
      email: uniqueEmail('ravi-cust'),
      role: 'customer',
    });

    // Seed real data so lists/tables/cards render realistically
    const joined = await apiJoinCustomer(request, owner.business!.slug, {
      firstName: 'Ravi Kumar',
      whatsapp: '9876543210',
      email: customerUser.user.email,
      programId: owner.programId ?? undefined,
    });
    const publicCardUrl: string = joined.body.data?.publicCardUrl ?? '';

    await request.post(`${API_BASE}/api/events`, {
      headers: authHeaders(owner),
      data: {
        name: 'Weekend Latte Fest',
        description: 'Double stamps all Saturday morning!',
        startAt: new Date(Date.now() + 3600_000).toISOString(),
        endAt: new Date(Date.now() + 24 * 3600_000).toISOString(),
        rewardMode: 'bonus_stack',
        normalStamps: 1,
        bonusStamps: 3,
        status: 'scheduled',
      },
    });

    await request.post(`${API_BASE}/api/rewards`, {
      headers: authHeaders(owner),
      data: {
        programId: owner.programId,
        title: 'Free Cold Brew',
        description: 'Redeem any iced coffee drink.',
        category: 'free_product',
        stampsRequired: 6,
      },
    });

    await request.post(`${API_BASE}/api/billing/request-premium`, {
      headers: authHeaders(owner),
      data: {
        plan: 'three_month',
        paymentReference: 'UTR9876543210',
        paymentNote: 'Paid via PhonePe',
      },
    });

    const overflows: string[] = [];

    async function checkRoute(label: string, urlPath: string, shotName?: string) {
      await page.goto(urlPath, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(180);
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      }));
      if (metrics.overflow) {
        overflows.push(`${label} (${metrics.scrollWidth} > ${metrics.innerWidth})`);
      }
      if (shotName) {
        const p = saveShotPath(shotName);
        if (p) await page.screenshot({ path: p, fullPage: false });
      }
    }

    // 1. Public & Marketing routes across all 7 viewports (plus swipe test on /)
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await checkRoute(
        `marketing-home@${vp.name}`,
        '/',
        vp.name === '390x844' || vp.name === '768x1024' ? `home-${vp.name}` : undefined,
      );
      await checkRoute(
        `signup-chooser@${vp.name}`,
        '/signup',
        vp.name === '390x844' ? `signup-${vp.name}` : undefined,
      );
    }

    // Swipe test on CardCoverflow (/) at 390x844 (skip strict assertion during before capture)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const stage = page.locator('#design');
    await stage.scrollIntoViewIfNeeded();
    const initialCardTitle = await stage.locator('h3').textContent();
    const coverflowArea = stage.locator('[data-testid="card-coverflow-stage"]');
    if ((await coverflowArea.count()) > 0) {
      const box = (await coverflowArea.boundingBox())!;
      await page.mouse.move(box.x + box.width * 0.78, box.y + box.height * 0.5);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.22, box.y + box.height * 0.5, { steps: 10 });
      await page.mouse.up();
      await page.waitForTimeout(350);
      const nextCardTitle = await stage.locator('h3').textContent();
      if (STRICT_ASSERT) {
        expect(nextCardTitle).not.toBe(initialCardTitle);
      }
    }

    // Swipe test on Signup card chooser (/signup) at 390x844
    await page.goto('/signup', { waitUntil: 'domcontentloaded' });
    const signupStage = page.locator('[data-testid="card-coverflow-stage"]');
    await signupStage.waitFor({ state: 'visible' });
    const signupInitial = await page.locator('h2').first().textContent();
    const sbox = (await signupStage.boundingBox())!;
    await page.mouse.move(sbox.x + sbox.width * 0.78, sbox.y + sbox.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(sbox.x + sbox.width * 0.22, sbox.y + sbox.height * 0.5, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(350);
    const signupNext = await page.locator('h2').first().textContent();
    if (STRICT_ASSERT) {
      expect(signupNext).not.toBe(signupInitial);
    }

    // 2. Owner Dashboard routes across all 7 viewports
    const ownerPage = await page.context().newPage();
    await loginBrowserAs(ownerPage, owner);
    const ownerRoutes = [
      { key: 'dashboard', path: '/dashboard' },
      { key: 'program', path: '/dashboard/program' },
      { key: 'customers', path: '/dashboard/customers' },
      { key: 'events', path: '/dashboard/events' },
      { key: 'rewards', path: '/dashboard/rewards' },
      { key: 'qr', path: '/dashboard/qr' },
      { key: 'analytics', path: '/dashboard/analytics' },
      { key: 'referrals', path: '/dashboard/referrals' },
      { key: 'staff', path: '/dashboard/staff' },
      { key: 'billing', path: '/dashboard/billing' },
      { key: 'settings', path: '/dashboard/settings' },
    ];

    for (const vp of VIEWPORTS) {
      await ownerPage.setViewportSize({ width: vp.width, height: vp.height });
      for (const r of ownerRoutes) {
        await ownerPage.goto(r.path, { waitUntil: 'domcontentloaded' });
        await ownerPage.waitForTimeout(150);
        const m = await ownerPage.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        if (m.scrollWidth > m.innerWidth + 1) {
          overflows.push(`owner-${r.key}@${vp.name} (${m.scrollWidth} > ${m.innerWidth})`);
        }
        if (
          vp.name === '390x844' &&
          ['dashboard', 'customers', 'events', 'rewards', 'staff', 'billing'].includes(r.key)
        ) {
          const p = saveShotPath(`owner-${r.key}-${vp.name}`);
          if (p) await ownerPage.screenshot({ path: p, fullPage: false });
        }
      }
    }
    await ownerPage.close();

    // 3. Admin Dashboard routes across all 7 viewports
    const adminPage = await page.context().newPage();
    await loginBrowserAs(adminPage, admin);
    const adminRoutes = [
      { key: 'overview', path: '/admin' },
      { key: 'businesses', path: '/admin/businesses' },
      { key: 'requests', path: '/admin/requests' },
      { key: 'subscriptions', path: '/admin/subscriptions' },
      { key: 'payments', path: '/admin/payments' },
      { key: 'logs', path: '/admin/logs' },
      { key: 'settings', path: '/admin/settings' },
    ];

    for (const vp of VIEWPORTS) {
      await adminPage.setViewportSize({ width: vp.width, height: vp.height });
      for (const r of adminRoutes) {
        await adminPage.goto(r.path, { waitUntil: 'domcontentloaded' });
        await adminPage.waitForTimeout(150);
        const m = await adminPage.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        if (m.scrollWidth > m.innerWidth + 1) {
          overflows.push(`admin-${r.key}@${vp.name} (${m.scrollWidth} > ${m.innerWidth})`);
        }
        if (
          vp.name === '390x844' &&
          ['overview', 'businesses', 'requests', 'subscriptions', 'payments'].includes(r.key)
        ) {
          const p = saveShotPath(`admin-${r.key}-${vp.name}`);
          if (p) await adminPage.screenshot({ path: p, fullPage: false });
        }
      }
    }
    await adminPage.close();

    // 4. Customer routes across all 7 viewports
    const customerPage = await page.context().newPage();
    await loginBrowserAs(customerPage, customerUser);
    const custRoutes = [
      { key: 'dashboard', path: '/customer' },
      { key: 'join', path: `/join/${owner.business!.slug}` },
      ...(publicCardUrl ? [{ key: 'card', path: publicCardUrl }] : []),
    ];
    for (const vp of VIEWPORTS) {
      await customerPage.setViewportSize({ width: vp.width, height: vp.height });
      for (const r of custRoutes) {
        await customerPage.goto(r.path, { waitUntil: 'domcontentloaded' });
        await customerPage.waitForTimeout(150);
        const m = await customerPage.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        if (m.scrollWidth > m.innerWidth + 1) {
          overflows.push(`customer-${r.key}@${vp.name} (${m.scrollWidth} > ${m.innerWidth})`);
        }
        if (vp.name === '390x844') {
          const p = saveShotPath(`customer-${r.key}-${vp.name}`);
          if (p) await customerPage.screenshot({ path: p, fullPage: false });
        }
      }
    }
    await customerPage.close();

    if (overflows.length > 0) {
      console.log(`OVERFLOWS_FOUND (${overflows.length}):\n${overflows.join('\n')}`);
    } else {
      console.log('OVERFLOWS_FOUND (0)');
    }

    if (STRICT_ASSERT) {
      expect(overflows, `Horizontal overflows detected:\n${overflows.join('\n')}`).toHaveLength(0);
    }
  });
});
