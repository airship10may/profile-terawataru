import {test,expect} from '@playwright/test';
for(const [width,height] of [[1440,900],[390,844],[390,660],[320,568],[844,390]]){
 test(`M02/M03 stable guide and spotlight ${width}x${height}`,async({page})=>{
  await page.setViewportSize({width,height});await page.goto('./');await page.locator('#enter').click();
  const guide=page.locator('#welcome'),card=guide.locator('.dialogue'),advance=guide.locator('#advance'),skip=guide.locator('#skip');
  await page.evaluate(()=>document.fonts.ready);
  const compact=width<=480||height<=520;
  const first=await card.boundingBox(),firstNext=await advance.boundingBox(),firstSkip=await skip.boundingBox();
  const initialScroll=await page.evaluate(()=>scrollY);
  if(compact){await expect(skip).toBeHidden();await expect(advance.locator('.guide-arrow')).toBeVisible();await expect(advance).toHaveAccessibleName('次へ');await page.keyboard.press('Tab');await expect(advance).toBeFocused();}else await expect(skip).toBeVisible();
  for(const [i,target] of ['none','caption','navigation'].entries()){
    await expect(guide).toHaveAttribute('data-spotlight',target);
    await expect(page.locator('#base')).toHaveJSProperty('inert',true);
    for(const [el,old] of [[card,first],[advance,firstNext],...(!compact?[[skip,firstSkip] as const]:[])] as const){
      const now=await el.boundingBox();expect(now).not.toBeNull();
      for(const key of ['x','y','width','height'] as const)expect(Math.abs(now![key]-old![key])).toBeLessThanOrEqual(1);
    }
    const a=(await guide.locator('.portrait').boundingBox())!,c=(await card.boundingBox())!;
    expect(Math.abs(a.y+a.height/2-c.y-c.height/2)).toBeLessThanOrEqual(1);
    expect(Math.abs(height-c.y-c.height-(width>=1000&&height>=521?28:height<=520&&width>height?8:12))).toBeLessThanOrEqual(1);expect(await page.evaluate(()=>scrollY)).toBe(initialScroll);
    if(target!=='none'){
      const spot=guide.locator('.welcome-spotlight'),focus=page.locator(target==='caption'?'.caption-panel':'.nav');
      await expect.poll(async()=>{
        const t=await focus.boundingBox(),s=await spot.boundingBox();if(!t)return false;
        const visible=t.x+t.width+5>0&&t.x-5<width&&t.y+t.height+5>0&&t.y-5<height;
        return !visible?!s:!!s&&s.y<=Math.max(0,t.y)+.5&&s.y+s.height>=Math.min(height,t.y+t.height)-.5;
      }).toBe(true);
      // An overlapping card is intentionally tappable; click outside the card to test inertness.
      await page.mouse.click(width-4,4);
      await expect(guide).toBeVisible();await expect(page.locator('#index')).toHaveText('01 / 05');
      await expect(page.locator('#detailLayer')).toBeHidden();
    }
    if(compact){await expect(advance.locator('.guide-arrow')).toBeVisible();await expect(advance).toHaveAccessibleName(i===2?'展示へ':'次へ');await card.click({position:{x:8,y:8}});}else await advance.click();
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
 await expect(page.locator('#skip')).toBeHidden();await page.keyboard.press('Escape');await expect(page.locator('.welcome-spotlight')).toBeHidden();
});

test('03b switches copy and skip on resize without advancing or allowing outside tap',async({page})=>{
 await page.setViewportSize({width:1440,height:900});await page.goto('./');await page.locator('#enter').click();
 await expect(page.locator('#speech')).toContainText('Atelier');await page.locator('#skip').focus();
 await page.setViewportSize({width:390,height:844});await expect(page.locator('#speech')).toHaveText('ようこそ、仮の展示室へ。');await expect(page.locator('#advance')).toBeFocused();
 await page.mouse.click(100,100);await expect(page.locator('#welcome')).toBeVisible();await expect(page.locator('#speech')).toHaveText('ようこそ、仮の展示室へ。');
 await page.setViewportSize({width:1440,height:900});await expect(page.locator('#speech')).toContainText('Atelier');await expect(page.locator('#skip')).toBeVisible();await expect(page.locator('#advance')).toHaveText('次へ →');
});

test('03c the entire compact card advances exactly one step, including keyboard and final action',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('./');await page.locator('#enter').click();
 const card=page.locator('#welcome .dialogue'),advance=page.locator('#advance');
 const surface=await card.evaluate(el=>{const r=el.getBoundingClientRect(),b=el.querySelector('#advance');return [[8,8],[r.width-8,8],[8,r.height-8],[r.width-8,r.height-8],[r.width/2,r.height/2]].every(([x,y])=>b?.contains(document.elementFromPoint(r.left+x,r.top+y)));});
 expect(surface).toBe(true);await expect(advance.locator('.guide-arrow')).toBeVisible();
 await card.click({position:{x:8,y:8}});await expect(page.locator('#speech')).toHaveText('額縁の解説ボードから詳しく読めます。');
 await advance.focus();await page.keyboard.press('Space');await expect(page.locator('#speech')).toHaveText('左右の矢印で展示を切り替えられます。');
 await expect(advance).toHaveAccessibleName('展示へ');await page.keyboard.press('Enter');await expect(page.locator('#welcome')).toBeHidden();await expect(page.locator('#detail')).toBeFocused();
});

test('06-4a keeps guide bottom anchored through eleven viewport widths, no step loss, motion preference',async({page})=>{
 await page.setViewportSize({width:1440,height:900});await page.goto('./');await page.locator('#enter').click();await page.locator('#advance').click();
 const card=page.locator('#welcome .dialogue'),arrow=page.locator('.guide-arrow');
 for(const [width,height] of [[1440,900],[1200,900],[1000,900],[999,900],[900,900],[768,900],[600,900],[481,900],[480,900],[390,844],[320,568],[844,390]]){
   await page.setViewportSize({width,height});
   await expect.poll(async()=>{const r=await card.boundingBox();return r?Math.abs(height-r.y-r.height-(width>=1000&&height>=521?28:height<=520&&width>height?8:12)):999}).toBeLessThanOrEqual(1);
   await expect(page.locator('#welcome')).toHaveAttribute('data-spotlight','caption');
 }
 await expect(arrow).toBeVisible();
 const nudge=await arrow.evaluate(el=>{const a=el.getAnimations()[0]!;a.pause();a.currentTime=0;const x=el.getBoundingClientRect().x;a.currentTime=1296;return el.getBoundingClientRect().x-x;});
 expect(nudge).toBeCloseTo(3,1);
 await page.emulateMedia({reducedMotion:'reduce'});await expect.poll(()=>arrow.evaluate(el=>el.getAnimations().length)).toBe(0);
});
