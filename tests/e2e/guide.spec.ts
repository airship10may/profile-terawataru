import {test,expect} from '@playwright/test';
for(const [width,height] of [[1440,900],[390,844],[390,660],[320,568],[844,390]]){
 test(`M02/M03 stable guide and spotlight ${width}x${height}`,async({page})=>{
  await page.setViewportSize({width,height});await page.goto('./');await page.locator('#enter').click();
  const guide=page.locator('#welcome'),card=guide.locator('.dialogue'),advance=guide.locator('#advance'),skip=guide.locator('#skip');
  await page.evaluate(()=>document.fonts.ready);
  const first=await card.boundingBox(),firstNext=await advance.boundingBox(),firstSkip=await skip.boundingBox();
  for(const [i,target] of ['none','caption','navigation'].entries()){
    await expect(guide).toHaveAttribute('data-spotlight',target);
    await expect(page.locator('#base')).toHaveJSProperty('inert',true);
    for(const [el,old] of [[card,first],[advance,firstNext],[skip,firstSkip]] as const){
      const now=await el.boundingBox();expect(now).not.toBeNull();
      for(const key of ['x','y','width','height'] as const)expect(Math.abs(now![key]-old![key])).toBeLessThanOrEqual(1);
    }
    if(target!=='none'){
      const spot=guide.locator('.welcome-spotlight'),focus=page.locator(target==='caption'?'.caption-panel':'.nav');
      await expect(spot).toBeVisible();
      await expect.poll(async()=>{const t=await focus.boundingBox(),c=await card.boundingBox(),s=await spot.boundingBox();return !!(t&&c&&s&&t.y>=-.5&&t.y+t.height<=height+.5&&(t.y>=c.y+c.height||t.x>=c.x+c.width||t.x+t.width<=c.x)&&s.y<=t.y+.5&&s.y+s.height>=t.y+t.height-.5);}).toBe(true);
      const r=(await focus.boundingBox())!;await page.mouse.click(r.x+r.width/2,r.y+r.height/2);
      await expect(guide).toBeVisible();await expect(page.locator('#index')).toHaveText('01 / 05');
      await expect(page.locator('#detailLayer')).toBeHidden();
    }
    await advance.click();
  }
  await expect(guide).toBeHidden();await expect(page.locator('#base')).toHaveJSProperty('inert',false);
  await expect(page.locator('#detail')).toBeFocused();
  await page.locator('#next').click();await page.locator('#guide').click();await advance.click();await expect(guide).toHaveAttribute('data-spotlight','caption');
  await page.keyboard.press('Escape');await expect(page.locator('#guide')).toBeFocused();await expect(page.locator('#index')).toHaveText('02 / 05');
 });
}
test('M03 spotlight recalculates after viewport resize',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('./');await page.locator('#enter').click();await page.locator('#advance').click();
 await page.setViewportSize({width:390,height:660});
 await expect.poll(async()=>{const t=await page.locator('.caption-panel').boundingBox(),s=await page.locator('.welcome-spotlight').boundingBox();return !!(t&&s&&s.y<=t.y&&s.y+s.height>=t.y+t.height-.5);}).toBe(true);
 await page.locator('#skip').click();await expect(page.locator('.welcome-spotlight')).toBeHidden();
});
