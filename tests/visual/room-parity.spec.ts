import { test, expect, type Page } from '@playwright/test';
import { applyMobileReference } from './mobile-reference';

// 04c.6と同一のfixture・ブラウザ・DPRで、レイアウトと視覚差分を別々に評価する。
const sizes = [[1440,900],[1024,768],[768,1024],[844,390],[390,844],[320,568],[999,900],[1000,900],[1001,900]] as const;
const selectors = ['.room','.sign','.display','.art','.nav','.caption-panel','.tagline','.detailbtn','.foot'];
const maxLayoutDelta = 1; // CSS px。小数丸めのみ許容。
const maxChangedRatio = .005; // 16/255を超えるRGB差の画素が0.5%以内。
async function settle(page: Page) {
  await expect(page.locator('.caption-panel')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll<HTMLImageElement>('.room-base img, #base > header img, #base > section img')].every(i => i.complete && i.naturalWidth > 0))).toBe(true);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.mouse.move(0,0);
  await page.waitForTimeout(250); // hover/focus transition ends before comparison
}
async function rects(page: Page) {
  return page.evaluate(ss => Object.fromEntries(ss.map(s => { const r = document.querySelector(s)!.getBoundingClientRect(); return [s, [r.x,r.y,r.width,r.height]]; })), selectors);
}
for (const [width,height] of sizes) {
  test(`room parity ${width}x${height}`, async ({ page, context }, info) => {
    const baseline = await context.newPage();
    await baseline.setViewportSize({width,height}); await page.setViewportSize({width,height});
    const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
    await baseline.goto('http://127.0.0.1:4174/baseline/atelier-04c6.html');
    await baseline.addStyleTag({ content: '.lab{display:none!important}:root{--lab-height:0px!important}' });
    await baseline.evaluate(() => (window as unknown as {show: (s: string) => void}).show('room'));
    await page.goto('./');
    await page.locator('#enter').click(); await page.keyboard.press('Escape');
    await settle(baseline); await settle(page);
    if(width<=480&&height>width){
      await info.attach('historical-04c6',{body:await baseline.screenshot({animations:'disabled',fullPage:true}),contentType:'image/png'});
      await applyMobileReference(baseline);await settle(baseline);
    }
    // Compare frozen layout without the intentionally added Privacy trigger.
    await info.attach('room-v2-privacy',{body:await page.screenshot(),contentType:'image/png'});
    await page.locator('#privacy-room').evaluate(el=>el.style.display='none');
    const [br, cr] = await Promise.all([rects(baseline),rects(page)]);
    const delta = Math.max(...selectors.flatMap(s => br[s].map((v,i) => Math.abs(v-cr[s][i]))));
    const a = await baseline.screenshot({animations:'disabled'}); const b = await page.screenshot({animations:'disabled'});
    // PNGを同じブラウザのCanvasで読み、チャンネル差分を計算。画像処理依存を追加しない。
    const ratio = await page.evaluate(async ([a,b]) => {
      const pixels = async (png: string) => {
        const image = new Image(); image.src = 'data:image/png;base64,'+png; await image.decode();
        const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
        const ctx = canvas.getContext('2d')!; ctx.drawImage(image,0,0); return ctx.getImageData(0,0,canvas.width,canvas.height).data;
      };
      const pa = await pixels(a), pb = await pixels(b); if (pa.length !== pb.length) throw new Error('dimensions differ');
      let changed = 0;
      for (let i = 0; i < pa.length; i += 4) if (Math.max(Math.abs(pa[i]-pb[i]),Math.abs(pa[i+1]-pb[i+1]),Math.abs(pa[i+2]-pb[i+2])) > 16) changed++;
      return changed / (pa.length / 4);
    }, [a.toString('base64'), b.toString('base64')]);
    console.log(`${width}x${height} max delta=${delta.toFixed(3)}px changed=${(100*ratio).toFixed(3)}%`);
    await info.attach('comparison', {body:JSON.stringify({width,height,delta,ratio,threshold:maxChangedRatio},null,2),contentType:'application/json'});
    if (delta > maxLayoutDelta || ratio > maxChangedRatio || width === 1440 || width === 390) {
      await info.attach('baseline', {body:a,contentType:'image/png'}); await info.attach('candidate', {body:b,contentType:'image/png'});
    }
    expect(delta).toBeLessThanOrEqual(maxLayoutDelta); expect(ratio).toBeLessThanOrEqual(maxChangedRatio);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
    await baseline.close();
  });
}
