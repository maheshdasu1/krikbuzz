import { test, expect } from '@playwright/test';
test('dashboard renders and account navigation works', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Real cricket scores')).toBeVisible();
  await expect(page.getByText('THE SIMULATOR')).toBeVisible();
  await expect(page.locator('#root')).not.toBeEmpty();
  await page.getByRole('link', { name: /join free/i }).click();
  await expect(page.getByRole('heading', { name: /join the stands/i })).toBeVisible();
});
test('privacy policy is linked from the home page', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await page.getByRole('link', { name: 'Privacy Policy' }).click();
  await expect(page.getByRole('heading', { name: 'Privacy Policy' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
