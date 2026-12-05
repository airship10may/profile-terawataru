import { test, expect } from '@playwright/test';
const sizes = [[1440,900],[1024,768],[768,1024],[844,390],[390,844],[320,568]] as const;
const states = ['entrance','welcome','room','detail','links'] as const;
// 04c.6の参照画像を取得する。07b以降に同条件の本番候補比較を追加する。
for (const [width,height] of sizes) {
  test(`baseline ${width}x${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('http://127.0.0.1:4174/baseline/atelier-04c6.html');
    await page.addStyleTag({content: '.lab{display:none!important} :root{--lab-height:0px!important}'});
    for (const state of states) {
      await page.evaluate(s => {
        (window as unknown as { show: (s: string) => void }).show(s);
      }, state);
      await page.evaluate(() => document.fonts.ready);
      if (state === 'entrance') {
        await page.evaluate(() => document.querySelectorAll('#steps .step').forEach(el => el.getAnimations().forEach(a => { a.pause(); a.currentTime = 3000; })));
      }
      await expect.poll(() => page.evaluate(() => [...document.images].every(i => i.complete && i.naturalWidth > 0))).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const path = info.outputPath(`${width}x${height}-${state}.png`);
      await page.screenshot({path, animations: 'allow'});
      await info.attach(state, {path, contentType: 'image/png'});
    }
    expect(errors).toEqual([]);
  });
}
