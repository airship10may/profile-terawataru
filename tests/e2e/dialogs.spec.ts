import { test,expect,type Page } from '@playwright/test';
async function enter(page:Page,path='./'){await page.goto(path);await page.locator('#enter').click();await page.keyboard.press('Escape');}
test('T08: disclosure, keyboard, outside and drag, restore',async({page})=>{
  await enter(page);await page.locator('#detail').focus();await page.keyboard.press('Space');
  const layer=page.locator('#detailLayer');await expect(layer).toBeVisible();await expect(page.locator('#base')).toHaveJSProperty('inert',true);
  await expect(page.locator('#close')).toBeFocused();await expect(layer.locator('details[open]')).toHaveCount(0);
  await page.keyboard.press('Shift+Tab');await expect(layer.locator('summary').last()).toBeFocused();
  await page.keyboard.press('Tab');await expect(page.locator('#close')).toBeFocused();
  await layer.locator('summary').first().click();await expect(layer.locator('details').first()).toHaveAttribute('open','');
  await layer.locator('summary').first().click();await expect(layer.locator('details[open]')).toHaveCount(0);
  await layer.locator('.paper-head h2').click();await expect(layer).toBeVisible();
  const box=(await layer.locator('.paper').boundingBox())!;await page.mouse.move(box.x+box.width/2,box.y+30);await page.mouse.down();await page.mouse.move(2,2);await page.mouse.up();await expect(layer).toBeVisible();
  await page.mouse.click(2,2);await expect(layer).toBeHidden();await expect(page.locator('#detail')).toBeFocused();
  await expect(page.locator('#base')).toHaveJSProperty('inert',false);
  await page.locator('#detail').click();await expect(layer.locator('details[open]')).toHaveCount(0);
  await page.keyboard.press('Escape');await expect(layer).toBeHidden();await expect(page.locator('#index')).toHaveText('01 / 05');
});
test('T09: LINK and related links are separate, safe, and preserve position',async({page})=>{
  await enter(page);await page.locator('#next').click();
  await page.locator('#connect').click();const layer=page.locator('#linkLayer');await expect(layer).toBeVisible();
  await expect(page.locator('#detailLayer')).toBeHidden();await expect(layer.locator('a')).toHaveCount(2);
  await expect(layer.locator('a')).toHaveText(['開く','開く']);
  await expect(layer.locator('.link-mark[data-icon="article"] svg')).toHaveCount(1);
  await expect(layer.locator('.link-mark[data-icon="message"] svg')).toHaveCount(1);
  await expect(layer.locator('a').first()).toHaveAttribute('href','https://example.com/');
  await expect(layer.locator('a').first()).toHaveAttribute('rel','noopener noreferrer');
  await expect(layer.locator('a').first()).toHaveAttribute('target','_blank');
  await page.context().route('https://example.com/**',r=>r.fulfill({status:503,body:'test'}));
  const [popup]=await Promise.all([page.waitForEvent('popup'),layer.locator('a').first().click()]);
  await popup.waitForLoadState();await popup.close();await expect(layer).toBeVisible();
  await page.locator('#closeLinks').click();await expect(page.locator('#connect')).toBeFocused();
  await expect(page.locator('#index')).toHaveText('02 / 05');
  await page.locator('#detail').click();await expect(page.locator('#detailTitle')).toHaveText('文章');
  const related=page.locator('#detailLayer .related-links details');
  await expect(related).not.toHaveAttribute('open','');
  const link=related.getByRole('link',{name:'検証用リンク（新しいタブで開く）',includeHidden:true});
  await expect(link).toBeHidden();
  await related.locator('summary').click();await expect(link).toBeVisible();
  await expect(link).toHaveText('検証用リンク');await expect(link).toHaveAttribute('href','https://example.org/');
  await expect(link).toHaveAttribute('target','_blank');await expect(link).toHaveAttribute('rel','noopener noreferrer');
  await page.keyboard.press('Escape');await page.locator('#detail').click();
  await expect(related).not.toHaveAttribute('open','');await page.keyboard.press('Escape');
  await expect(page.locator('#detail')).toBeFocused();
});
test('T06/T08/T10/T11: single exhibit, long content, safe text and scroll',async({page})=>{
  await page.setViewportSize({width:320,height:568});await enter(page,'./?fixture=single');
  await expect(page.locator('#prev')).toBeDisabled();await expect(page.locator('#next')).toBeDisabled();await expect(page.locator('#index')).toHaveText('01 / 01');
  await page.locator('#detail').click();const layer=page.locator('#detailLayer');await expect(layer).toBeVisible();
  await expect(layer.locator('strong').first()).toHaveText('強調');await expect(layer.locator('ol li')).toHaveCount(2);
  await expect(layer.locator('.paper-body')).toContainText('<script>not executable</script>');
  await expect(layer.locator('script')).toHaveCount(0);await expect(layer.locator('a[href^="javascript:"]')).toHaveCount(0);
  await expect(layer.locator('.paper-body')).toContainText('無効リンク');
  const body=layer.locator('.paper-body');expect(await body.evaluate(el=>el.scrollHeight>el.clientHeight)).toBe(true);
  await body.evaluate(el=>{el.scrollTop=el.scrollHeight;});expect(await body.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
  await layer.locator('summary').last().click();await expect(layer.locator('details').last()).toHaveAttribute('open','');
  await expect(layer.locator('.paper')).toBeInViewport();await page.locator('#close').click();await expect(page.locator('#detail')).toBeFocused();
  await page.locator('#detail').click();expect(await body.evaluate(el=>el.scrollTop)).toBe(0);await expect(layer.locator('details[open]')).toHaveCount(0);
  await page.keyboard.press('Escape');await page.locator('#connect').click();await expect(page.locator('#linkLayer')).toContainText('掲載中のリンクはありません。');
  await page.keyboard.press('Escape');await expect(page.locator('#connect')).toBeFocused();
});
for(const [width,height] of [[1440,900],[1024,768],[768,1024],[844,390],[390,844],[320,568],[999,900],[1000,900],[1001,900]]){
  test(`T11 dialog layout ${width}x${height}`,async({page})=>{
    await page.setViewportSize({width,height});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await enter(page);
    for(const [trigger,layer] of [['#detail','#detailLayer'],['#connect','#linkLayer']]){
      await page.locator(trigger).click();await expect(page.locator(layer)).toBeVisible();
      const rect=(await page.locator(layer+' .paper').boundingBox())!;
      expect(rect.x).toBeGreaterThanOrEqual(0);expect(rect.y).toBeGreaterThanOrEqual(0);
      expect(rect.x+rect.width).toBeLessThanOrEqual(width+.5);expect(rect.y+rect.height).toBeLessThanOrEqual(height+.5);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await page.keyboard.press('Escape');await expect(page.locator(trigger)).toBeFocused();
    }
    expect(errors).toEqual([]);
  });
}
test('T08: touch backdrop dismisses without moving exhibit',async({browser})=>{
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const page=await context.newPage();await page.goto('http://127.0.0.1:4173/profile-terawataru/');await page.locator('#enter').tap();await page.keyboard.press('Escape');
  await page.locator('#next').tap();await page.locator('#detail').tap();await expect(page.locator('#detailLayer')).toBeVisible();
  await page.touchscreen.tap(2,2);await expect(page.locator('#detailLayer')).toBeHidden();await expect(page.locator('#index')).toHaveText('02 / 05');await context.close();
});
