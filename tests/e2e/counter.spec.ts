import {test,expect,type Page} from '@playwright/test';
import type {CounterValue} from '../../src/components/entrance';
const value=(page:Page,x:CounterValue|null)=>page.evaluate(x=>(window as unknown as {__fixtureCounter:(x:CounterValue|null)=>void}).__fixtureCounter(x),x);
const arrive=(page:Page)=>page.locator('#steps .step').last().evaluate(el=>el.dispatchEvent(new AnimationEvent('animationend',{animationName:'walk-in',bubbles:true})));
const read=(page:Page)=>page.locator('#counter-digits');
async function setup(page:Page){await page.goto('./?fixture=counter');await expect(page.locator('#counter')).toBeVisible();await expect(read(page)).toHaveAttribute('data-value','----')}
for(const [width,height] of [[1440,900],[1024,768],[768,1024],[844,390],[390,844],[320,568]]){
 test('06-4b counter sign and receipt '+width+'x'+height,async({page},info)=>{
  await page.setViewportSize({width:width!,height:height!});await setup(page);
  const card=page.locator('#counter'),box=(await card.boundingBox())!,label=(await page.locator('.entrance-label').boundingBox())!,digits=(await read(page).boundingBox())!;
  expect(box.width).toBe(width!<=480?100:112);expect(digits.height).toBe(width!<=480?19:21);
  expect(box.x>=0&&box.y>=0&&box.x+box.width<=width!&&box.y+box.height<=height!).toBe(true);
  expect(box.x>=label.x+label.width||box.y>=label.y+label.height||box.x+box.width<=label.x||box.y+box.height<=label.y).toBe(true);
  expect(await card.evaluate(e=>getComputedStyle(e).pointerEvents)).toBe('none');
  expect(await card.locator('button,a,[tabindex]').count()).toBe(0);
  await value(page,{totalRegistrations:128,newRegistration:true});
  await expect(read(page)).toHaveAttribute('data-value','0127');
  await expect(card).toHaveAttribute('role','status');await expect(page.locator('#counter-number')).toContainText('登録ブラウザ');
  await info.attach('before',{body:await page.screenshot(),contentType:'image/png'});
  await arrive(page);await expect(read(page)).toHaveAttribute('data-value','0128');
  await expect(card.locator('.counter-roll')).toHaveCount(1);
  await expect(card.locator('.counter-roll')).toHaveCount(0);
  expect(await card.boundingBox()).toEqual(box);await info.attach('after',{body:await page.screenshot(),contentType:'image/png'});
  await page.locator('#enter').click();await expect(card).toBeHidden();
 });
}
test('06-4b carry, real roll displacement, one shot, reserved width',async({page})=>{
 await setup(page);await value(page,{totalRegistrations:100,newRegistration:true});await expect(read(page)).toHaveAttribute('data-value','0099');await arrive(page);
 const roll=page.locator('.counter-roll');await expect(roll).toHaveCount(3);
 const delta=await roll.first().evaluate(el=>{const a=el.getAnimations()[0]!;a.pause();a.currentTime=0;const x=el.getBoundingClientRect().y;a.currentTime=380;return el.getBoundingClientRect().y-x;});
 expect(delta).toBeLessThan(-10);await arrive(page);await value(page,{totalRegistrations:101,newRegistration:true});await expect(read(page)).toHaveAttribute('data-value','0100');await expect(roll).toHaveCount(0);
 await page.reload();await expect(page.locator('#counter')).toBeVisible();await value(page,{totalRegistrations:10000,newRegistration:true});await expect(read(page)).toHaveAttribute('data-value','9999');await expect(page.locator('.counter-digit')).toHaveCount(5);await arrive(page);await expect(read(page)).toHaveAttribute('data-value','10000');await expect(roll).toHaveCount(5);
});
test('06-4b revisit, invalid and safe max without truncation',async({page})=>{
 await setup(page);await value(page,{totalRegistrations:Number.MAX_SAFE_INTEGER,newRegistration:false});await expect(read(page)).toHaveAttribute('data-value','9007199254740991');await expect(page.locator('.counter-digit')).toHaveCount(16);await arrive(page);await expect(page.locator('.counter-roll')).toHaveCount(0);await value(page,null);await expect(read(page)).toHaveAttribute('data-value','----');await value(page,{totalRegistrations:5,newRegistration:false});await expect(read(page)).toHaveAttribute('data-value','----');
 await page.reload();await expect(page.locator('#counter')).toBeVisible();await value(page,{totalRegistrations:0,newRegistration:true});await expect(read(page)).toHaveAttribute('data-value','----');
});
test('06-4b real arrival, late response and skip never block entry',async({page})=>{
 await setup(page);await value(page,{totalRegistrations:128,newRegistration:true});await expect(read(page)).toHaveAttribute('data-value','0127');
 await expect(read(page)).toHaveAttribute('data-value','0128',{timeout:6000});await expect(page.locator('#entrance')).toBeHidden({timeout:5000});
 await page.reload();await expect(page.locator('#counter')).toBeVisible();await arrive(page);await value(page,{totalRegistrations:128,newRegistration:true});await expect(read(page)).toHaveAttribute('data-value','----');await page.locator('#enter').click();await expect(page.locator('#entrance')).toBeHidden();
});
test('06-4b revocation during roll, stale settle cannot restore number',async({page})=>{
 await setup(page);await value(page,{totalRegistrations:128,newRegistration:true});await arrive(page);await value(page,null);await expect(read(page)).toHaveAttribute('data-value','----');await page.waitForTimeout(550);await expect(read(page)).toHaveAttribute('data-value','----');await expect(page.locator('.counter-roll')).toHaveCount(0);
});
test('06-4b reduced motion does not delay entry or animate',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('./?fixture=counter');await expect(page.locator('#entrance')).toBeHidden({timeout:3000});await expect(page.locator('.counter-roll')).toHaveCount(0);await expect(page.locator('#welcome')).toBeVisible();
});
