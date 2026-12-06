import {test,expect,type Page} from '@playwright/test';
const key='profile-terawataru:welcome:v1';
async function room(page:Page){await page.addInitScript(k=>localStorage.setItem(k,'1'),key);await page.goto('./');await page.locator('#enter').click();await expect(page.locator('#base')).toHaveJSProperty('inert',false)}
async function open(page:Page){await page.locator('#privacy-room').click();await expect(page.locator('#privacy')).toBeVisible();await expect(page.locator('#privacy-status')).not.toHaveText('確認中')}
for(const [width,height] of [[1440,900],[1024,768],[768,1024],[844,390],[390,844],[320,568]] as const){
 test('06-4c privacy layout and disclosure '+width+'x'+height,async({page},info)=>{
   await page.setViewportSize({width,height});await room(page);
   const trigger=page.locator('#privacy-room'),layer=page.locator('#privacy'),status=page.locator('#privacy-status');
   expect(await page.locator('#entrance #privacy-room').count()).toBe(0);
   expect(await trigger.evaluate(e=>{const s=getComputedStyle(e);return [s.color,s.backgroundColor,s.borderTopWidth,e.getBoundingClientRect().height]})).toEqual(['rgb(145, 183, 214)','rgba(0, 0, 0, 0)','0px',44]);
   expect(await trigger.locator('span').evaluate(e=>getComputedStyle(e).textShadow)).toContain('rgb(27, 44, 58)');
   const a=(await trigger.boundingBox())!,b=(await page.locator('#guide').boundingBox())!;
   expect(a.x>=0&&a.x+a.width<=width&&a.x+a.width<=b.x).toBe(true);
   await trigger.scrollIntoViewIfNeeded();await info.attach('room-privacy',{body:await page.screenshot(),contentType:'image/png'});
   await open(page);await expect(status).toHaveText('計測できません');
   await expect(page.locator('#close-privacy')).toBeFocused();await expect(page.locator('#base')).toHaveJSProperty('inert',true);
   await expect(layer.locator('details')).toHaveCount(2);await expect(layer.locator('details[open]')).toHaveCount(0);
   await expect(layer.locator('.paper')).toBeInViewport();
   await info.attach('privacy-closed',{body:await page.screenshot(),contentType:'image/png'});
   for(const summary of await layer.locator('summary').all())await summary.click();
   await expect(layer.locator('details[open]')).toHaveCount(2);
   await expect(layer.getByText('氏名などから対象の記録を特定することはできません。',{exact:false})).toBeVisible();
   await info.attach('privacy-open',{body:await page.screenshot(),contentType:'image/png'});
   await page.keyboard.press('Escape');await expect(layer).toBeHidden();await expect(trigger).toBeFocused();
   await open(page);await expect(layer.locator('details[open]')).toHaveCount(0);await page.locator('#close-privacy').click();await expect(trigger).toBeFocused();
 });
}
test('06-4c actual IDB persistence, re-enable without ID creation or HTTP',async({page})=>{
 const requests:string[]=[];page.on('request',r=>{if(r.url().includes('/api/v1/'))requests.push(r.url())});
 await room(page);await open(page);const toggle=page.locator('#privacy-toggle'),status=page.locator('#privacy-status');
 await toggle.click();await expect(status).toHaveText('停止中');await expect(toggle).toHaveText('計測を許可する');
 await page.reload();await page.locator('#enter').click();await open(page);await expect(status).toHaveText('停止中');
 await toggle.click();await expect(status).toHaveText('計測できません');await expect(toggle).toHaveText('計測を停止する');
 const record=await page.evaluate(async()=>{const db=await new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open('profile-terawataru:telemetry:v1',1);req.onsuccess=()=>resolve(req.result);req.onerror=reject});try{return await new Promise((resolve,reject)=>{const r=db.transaction('settings').objectStore('settings').get('preference');r.onsuccess=()=>resolve(r.result);r.onerror=reject})}finally{db.close()}});
 expect(record).toEqual({mode:'allowed'});expect(requests).toEqual([]);
});
test('06-4c cross-tab preference sync and focus cycle',async({page,context})=>{
 await room(page);await open(page);const second=await context.newPage();await room(second);await open(second);
 await page.locator('#privacy-toggle').click();await expect(second.locator('#privacy-status')).toHaveText('停止中');
 await second.locator('#privacy-toggle').click();await expect(page.locator('#privacy-status')).toHaveText('計測できません');
 await page.locator('#close-privacy').focus();await page.keyboard.press('Shift+Tab');await expect(page.locator('#privacy summary').last()).toBeFocused();await page.keyboard.press('Tab');await expect(page.locator('#close-privacy')).toBeFocused();
 await page.mouse.click(2,2);await expect(page.locator('#privacy')).toBeHidden();await expect(page.locator('#privacy-room')).toBeFocused();await second.close();
});
test('06-4c storage denied never reports saved and cannot block exhibition',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(window,'indexedDB',{get(){throw Error('denied')}}));
 await room(page);await open(page);await page.locator('#privacy-toggle').click();await expect(page.locator('#privacy-status')).toHaveText('設定を保存できませんでした');
 await expect(page.locator('#privacy-toggle')).toHaveText('計測を停止する');await page.keyboard.press('Escape');await page.locator('#next').click();await expect(page.locator('#index')).toHaveText('02 / 05');
});
test('06-4c privacy is not activated through inert background in guide or detail',async({page})=>{
 await room(page);await page.locator('#guide').click();await page.locator('#privacy-room').evaluate((b:HTMLButtonElement)=>b.click());await expect(page.locator('#privacy')).toBeHidden();await page.keyboard.press('Escape');
 await page.locator('#detail').click();await page.locator('#privacy-room').evaluate((b:HTMLButtonElement)=>b.click());await expect(page.locator('#privacy')).toBeHidden();await page.keyboard.press('Escape');await open(page);await page.locator('#next').evaluate((b:HTMLButtonElement)=>b.click());await page.keyboard.press('Escape');await expect(page.locator('#index')).toHaveText('01 / 05');
});
