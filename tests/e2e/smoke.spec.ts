import { test, expect } from '@playwright/test';

test('07b: Pages base配下で独立素材・共通部品をロード', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  expect((await page.goto('./'))?.ok()).toBeTruthy();
  await page.locator('#enter').click(); await page.locator('#skip').click();
  await expect(page.getByRole('heading', { name: '私について' })).toBeVisible();
  await expect(page.locator('#index')).toHaveText('01 / 05');
  await expect(page.locator('.sign .brand-avatar')).toBeVisible();
  await expect.poll(() => page.evaluate(() => [...document.images].every(i => i.complete && i.naturalWidth > 0 && new URL(i.src).pathname.startsWith('/profile-terawataru/assets/')))).toBe(true);
  expect(errors).toEqual([]);
});

test('07b: 子部品は入力更新とイベント通知を担う（fixtureホスト）', async ({ page }) => {
  await page.goto('./');
  await page.locator('#enter').click(); await page.locator('#skip').click();
  await expect(page.locator('#prev')).toBeDisabled();
  await page.locator('#next').click();
  await expect(page.locator('#title')).toHaveText('文章');
  await expect(page.locator('#index')).toHaveText('02 / 05');
  await expect(page.locator('#prev')).toBeEnabled();
  for (let i = 0; i < 3; i++) await page.locator('#next').click();
  await expect(page.locator('#next')).toBeDisabled();
  await expect(page.locator('#index')).toHaveText('05 / 05');
  // タイトル／本文の実DOMはオーバーレイに覆われるため、座標でクリックを検証する。
  const lead = await page.locator('#tagline').boundingBox();
  if (!lead) throw new Error('missing lead');
  await page.locator('#tagline').scrollIntoViewIfNeeded();
  const box = (await page.locator('#tagline').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator('#app')).toHaveAttribute('data-last-action', 'detail');
  await page.locator('#connect').click();
  await expect(page.locator('#app')).toHaveAttribute('data-last-action', 'links');
  await page.locator('#detail').focus(); await page.keyboard.press('Enter');
  await expect(page.locator('#app')).toHaveAttribute('data-last-action', 'detail');
  await page.locator('#guide').click();
  await expect(page.locator('#app')).toHaveAttribute('data-last-action', 'guide');
  await expect(page.locator('#welcome')).toBeVisible(); await page.locator('#skip').click();
  await expect(page.locator('#index')).toHaveText('05 / 05');
});

test('07b: 絵画のHTTP取得失敗でも解説と操作は残る', async ({ page }) => {
  await page.route('**/artwork-*.svg', r => r.abort());
  await page.goto('./');
  await page.locator('#enter').click(); await page.locator('#skip').click();
  await expect(page.locator('.artwork-fallback')).toBeVisible();
  await expect(page.locator('.artwork-fallback')).toContainText('絵画を表示できません');
  await expect(page.locator('#title')).toHaveText('私について');
  await page.locator('#detail').focus(); await page.keyboard.press('Enter');
  await expect(page.locator('#app')).toHaveAttribute('data-last-action', 'detail');
  await page.locator('#next').click(); await expect(page.locator('#title')).toHaveText('文章');
});
