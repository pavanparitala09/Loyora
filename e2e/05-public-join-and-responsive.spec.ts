import { expect, test } from '@playwright/test';
import { API_BASE, seedActor, uniqueEmail } from './helpers/fixtures';

test.describe('05 · Public Join Form Validation, Customer Card & Responsive Parity', () => {
  test('JOIN-01: Public join page requires Full Name + 10-digit WhatsApp, optional Email, Month names dropdown', async ({ page, request }) => {
    const owner = await seedActor(request, {
      name: 'Join Shop Owner',
      email: uniqueEmail('join-shop'),
      businessName: 'Sunrise Coffee Bar',
    });

    await page.goto(`/join/${owner.business!.slug}`);
    await expect(page.getByLabel(/Full Name/i)).toBeVisible();
    await expect(page.getByLabel(/WhatsApp Number/i)).toBeVisible();
    await expect(page.getByLabel(/Email \(Optional\)/i)).toBeVisible();

    // Verify all 12 months appear in Birthday Month dropdown
    const monthSelect = page.getByLabel(/Birthday Month/i);
    await expect(monthSelect).toBeVisible();
    for (const month of ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']) {
      await expect(monthSelect.locator('option', { hasText: month })).toHaveCount(1);
    }

    // Backend rejects <10 or >10 digit WhatsApp
    const badJoin = await request.post(`${API_BASE}/api/customers/public/join/${owner.business!.slug}`, {
      data: { firstName: 'Test User', whatsapp: '12345', privacyConsent: true },
    });
    expect(badJoin.status()).toBe(400);

    // Valid submit without email redirects to customer card page (and NO Google Wallet View button)
    await page.getByLabel(/Full Name/i).fill('Ananya Sharma');
    await page.getByLabel(/WhatsApp Number/i).fill('9876543210');
    await monthSelect.selectOption('2');
    await page.getByLabel(/Birthday Day/i).fill('14');
    await page.locator('input[type="checkbox"]').check();
    await page.getByRole('button', { name: 'Get My Loyalty Card' }).click();

    await expect(page).toHaveURL(/\/card\/[a-f0-9]+/i);
    await expect(page.getByText(/You're in, Ananya Sharma/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Google Wallet View/i })).toHaveCount(0);
  });

  test('RESP-01: Mobile viewport (390x844) renders join, login, and homepage without overflow', async ({ page, request }) => {
    const owner = await seedActor(request, {
      name: 'Mobile Owner',
      email: uniqueEmail('mobile'),
      businessName: 'Mobile Roast Co',
    });

    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of ['/', '/pricing', '/login', `/join/${owner.business!.slug}`]) {
      await page.goto(route);
      await expect(page.locator('body')).toBeVisible();
      if (route.startsWith('/join/')) {
        await expect(page.getByLabel(/Full Name/i)).toBeVisible();
      }
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2,
      );
      expect(hasOverflow, `Mobile horizontal overflow on ${route}`).toBe(false);
    }
  });
});
