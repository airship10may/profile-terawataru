import { test,expect } from '@playwright/test';
const key='profile-terawataru:welcome:v1';
test('T02: ten steps, automatic entry on last disappearance, no repeat',async({page})=>{
  await page.addInitScript(()=>{const log:string[]=[];(window as any).__walkLog=log;document.addEventListener('animationend',e=>{if(e.animationName==='walk-out'&&(e.target as Element).classList.contains('step')){log.push('out');if(log.length===10)queueMicrotask(()=>{(window as any).__enteredAtLastOut=(document.querySelector('#entrance') as HTMLElement).hidden;});}},true);});
  await page.goto('./');await expect(page.locator('#enter')).toBeVisible();await expect(page.locator('#enter')).toBeInViewport();
  await expect(page.locator('#steps .step')).toHaveCount(10);
  expect(await page.locator('#steps .step').evaluateAll(nodes=>nodes.map(n=>(n as SVGElement).dataset.side))).toEqual(['left','right','left','right','left','right','left','right','left','right']);
  await expect(page.locator('#base')).toHaveJSProperty('inert',true);
  await expect(page.locator('#welcome')).toBeVisible({timeout:9000});
  expect(await page.evaluate(()=>(window as any).__walkLog.length)).toBe(10);
  expect(await page.evaluate(()=>(window as any).__enteredAtLastOut)).toBe(true);
  await expect(page.locator('#entrance')).toBeHidden();
  await expect(page.locator('#advance')).toBeFocused();
  await page.locator('#skip').click();await expect(page.locator('#base')).toHaveJSProperty('inert',false);
  await page.locator('#next').click();await expect(page.locator('#entrance')).toBeHidden();
});
test('T03/T04/T05: immediate skip, guide steps, real persistence and reload',async({page})=>{
  await page.goto('./');await page.locator('#enter').click();await expect(page.locator('#welcome')).toBeVisible();
  await expect(page.locator('#base')).toHaveJSProperty('inert',true);
  expect(await page.evaluate(k=>localStorage.getItem(k),key)).toBeNull();
  await expect(page.locator('#speech')).toContainText('ようこそ');
  await page.locator('#advance').click();await expect(page.locator('#speech')).toContainText('額縁');
  await page.locator('#advance').click();await expect(page.locator('#advance')).toHaveText('展示へ →');
  await page.locator('#advance').click();await expect(page.locator('#welcome')).toBeHidden();await expect(page.locator('#detail')).toBeFocused();
  expect(await page.evaluate(()=>Object.entries(localStorage))).toEqual([[key,'1']]);
  await page.reload();await expect(page.locator('#enter')).toBeVisible();await page.locator('#enter').click();await expect(page.locator('#welcome')).toBeHidden();await expect(page.locator('#base')).toHaveJSProperty('inert',false);
  await page.locator('#next').click();await page.locator('#guide').click();await expect(page.locator('#welcome')).toBeVisible();await expect(page.locator('#speech')).toContainText('ようこそ');
  await page.keyboard.press('Escape');await expect(page.locator('#guide')).toBeFocused();await expect(page.locator('#index')).toHaveText('02 / 05');
  await page.evaluate(()=>localStorage.clear());await page.reload();await page.locator('#enter').click();await expect(page.locator('#welcome')).toBeVisible();
});
test('T04: unfinished guide is shown again; focus trap and Escape',async({page})=>{
  await page.goto('./');await page.locator('#enter').focus();await page.keyboard.press('Tab');await expect(page.locator('#enter')).toBeFocused();
  await page.keyboard.press('Escape');await expect(page.locator('#advance')).toBeFocused();
  await page.keyboard.press('Tab');await expect(page.locator('#skip')).toBeFocused();
  await page.keyboard.press('Shift+Tab');await expect(page.locator('#advance')).toBeFocused();
  await page.locator('#advance').click();await page.reload();await page.locator('#enter').click();await expect(page.locator('#speech')).toContainText('ようこそ');
});
test('T05: storage getter denied does not block entrance or guide',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('denied');}}));
  await page.goto('./');await page.locator('#enter').click();await page.locator('#skip').click();await expect(page.locator('#base')).toHaveJSProperty('inert',false);await page.reload();await page.locator('#enter').click();await expect(page.locator('#welcome')).toBeVisible();
});
test('T03: reduced motion proceeds without a long animation',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});await page.goto('./');await expect(page.locator('#welcome')).toBeVisible({timeout:3000});await expect(page.locator('#entrance')).toBeHidden();
});
test('T02: fallback if animations are disabled by environment',async({page})=>{
  await page.goto('./');await page.addStyleTag({content:'.entrance .step{animation:none!important}'});
  await expect(page.locator('#welcome')).toBeVisible({timeout:10000});await expect(page.locator('#entrance')).toBeHidden();
});
test('T03: repeated input cannot restart entrance',async({page})=>{
  await page.goto('./');await page.locator('#enter').evaluate((b:HTMLButtonElement)=>{b.click();b.click();b.click();});await expect(page.locator('#welcome')).toBeVisible();
  await page.locator('#skip').click();await page.locator('#next').click();await expect(page.locator('#index')).toHaveText('02 / 05');await expect(page.locator('#entrance')).toBeHidden();
});
