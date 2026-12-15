import { expect, test } from '@playwright/test';

test.describe('FourthVisit Reconstructed E2E & Responsive Smoke', () => {
  test('navigates across reconstructed public pages and tests interactive controls', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('#hero-title')).toContainText('INTO AGAIN');

    // Test 3D Coverflow carousel cycling
    await page.getByRole('button', { name: 'Next card' }).click();
    await expect(page.getByRole('heading', { name: 'Challenge' })).toBeVisible();

    // Navigate to /cards
    await page.getByRole('link', { name: 'Card types' }).first().click();
    await expect(page).toHaveURL(/\/cards$/);
    await expect(page.getByText('NINE KINDS OF CARD.')).toBeVisible();

    // Navigate to /pricing and toggle Yearly
    await page.getByRole('link', { name: 'Pricing' }).first().click();
    await expect(page).toHaveURL(/\/#?pricing/);
  });

  test('renders cleanly on mobile viewport and opens drawer', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Toggle navigation menu' });
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(page.getByRole('link', { name: 'Card types' }).last()).toBeVisible();
  });
});
