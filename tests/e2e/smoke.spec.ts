import { test, expect } from '@playwright/test';
test('07a: fixture is served at the Pages base path', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  const response = await page.goto('./');
  expect(response?.ok()).toBeTruthy();
  await expect(page.getByRole('heading', { name: 'Atelier — 開発基盤検証' })).toBeVisible();
  await expect(page.getByTestId('fixture-status')).toHaveText('FIXTURE 01');
  expect(errors).toEqual([]);
});
