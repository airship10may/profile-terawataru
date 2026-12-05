import { test,expect,type Page } from '@playwright/test';
async function enter(page:Page){await page.goto('./');await page.locator('#enter').click();await page.locator('#skip').click();}
test('Pages base配下で独立素材・共通部品をロード',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
  await enter(page);await expect(page.getByRole('heading',{name:'私について'})).toBeVisible();
  await expect(page.locator('#index')).toHaveText('01 / 05');
  await expect.poll(()=>page.evaluate(()=>[...document.images].every(i=>i.complete&&i.naturalWidth>0&&new URL(i.src).pathname.startsWith('/profile-terawataru/assets/')))).toBe(true);
  expect(errors).toEqual([]);
});
test('展示切替・端点・カード全面・モーダルの連携',async({page})=>{
  await enter(page);await expect(page.locator('#prev')).toBeDisabled();
  const initial=await page.locator('#artwork').getAttribute('src');
  await page.locator('#next').click();await expect(page.locator('#title')).toHaveText('文章');
  await expect(page.locator('#index')).toHaveText('02 / 05');await expect(page.locator('#artwork')).not.toHaveAttribute('src',initial!);
  for(let i=0;i<3;i++)await page.locator('#next').click();
  await expect(page.locator('#next')).toBeDisabled();await expect(page.locator('#index')).toHaveText('05 / 05');
  await page.locator('#tagline').scrollIntoViewIfNeeded();const box=(await page.locator('#tagline').boundingBox())!;
  await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
  await expect(page.locator('#detailLayer')).toBeVisible();await expect(page.locator('#detailTitle')).toHaveText('近況');
  await page.locator('#close').click();await expect(page.locator('#detail')).toBeFocused();
  await page.locator('#connect').click();await expect(page.locator('#linkLayer')).toBeVisible();await page.keyboard.press('Escape');
  await expect(page.locator('#connect')).toBeFocused();
  await page.locator('#detail').focus();await page.keyboard.press('Enter');await expect(page.locator('#detailLayer')).toBeVisible();await page.keyboard.press('Escape');
  await page.locator('#guide').click();await expect(page.locator('#welcome')).toBeVisible();await page.locator('#skip').click();
  await expect(page.locator('#index')).toHaveText('05 / 05');
});
test('絵画のHTTP取得失敗でも解説と操作は残る',async({page})=>{
  // 最初の作品だけ取得失敗させ、次の正常な作品への復帰を検証する。
  await page.route(url=>/\/artwork-.*\.svg$/.test(url.pathname)&&!url.pathname.includes('/artwork-alt-'),r=>r.abort());await enter(page);
  await expect(page.locator('.artwork-fallback')).toBeVisible();await expect(page.locator('.artwork-fallback')).toContainText('絵画を表示できません');
  await expect(page.locator('#title')).toHaveText('私について');
  await page.locator('#detail').focus();await page.keyboard.press('Enter');await expect(page.locator('#detailLayer')).toBeVisible();await page.keyboard.press('Escape');
  await page.locator('#next').click();await expect(page.locator('#title')).toHaveText('文章');
  await expect(page.locator('#artwork')).toBeVisible();await expect.poll(()=>page.locator('#artwork').evaluate((i:HTMLImageElement)=>i.naturalWidth)).toBeGreaterThan(0);
});
