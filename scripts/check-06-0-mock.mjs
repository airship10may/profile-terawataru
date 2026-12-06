import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
const browser=await chromium.launch();const root=resolve('mock-06-0-output'),url=pathToFileURL(resolve(root,'atelier-06-0.html')).href;
mkdirSync(resolve(root,'screenshots'),{recursive:true});
try{
 for(const [width,height] of [[1440,900],[1024,768],[768,1024],[844,390],[390,844],[320,568]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  const errors=[],network=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
  await page.goto(url+'?case=new&hold=1');
  await page.locator('#counter').waitFor({state:'visible'});
  await page.waitForTimeout(350);
  const rect=async s=>page.locator(s).boundingBox();
  const a=await rect('#counter'),b=await rect('.entrance-label'),c=await rect('#privacy-entry'),d=await rect('#enter');
  const overlap=(x,y)=>x.x<y.x+y.width&&y.x<x.x+x.width&&x.y<y.y+y.height&&y.y<x.y+x.height;
  assert(!overlap(a,b),'counter overlaps brand '+width);
  assert(!overlap(c,d),'privacy overlaps entrance '+width);
  for(const r of [a,b,c,d])assert(r.x>=0&&r.y>=0&&r.x+r.width<=width+.5&&r.y+r.height<=height+.5,'offscreen '+width);
  assert(c.height>=44);
  await page.screenshot({path:resolve(root,'screenshots',width+'x'+height+'-entrance.png')});
  await page.locator('#privacy-entry').click();
  assert(await page.locator('#privacy').isVisible());
  assert.equal(await page.evaluate(()=>document.activeElement.id),'close-privacy');
  await page.screenshot({path:resolve(root,'screenshots',width+'x'+height+'-privacy.png')});
  await page.locator('#privacy-toggle').click();
  assert.equal(await page.locator('#privacy-status').textContent(),'停止中');
  assert(!(await page.locator('#counter').isVisible()));
  await page.keyboard.press('Escape');
  assert(!(await page.locator('#privacy').isVisible()));
  assert.equal(await page.evaluate(()=>document.activeElement.id),'privacy-entry');
  await page.locator('#enter').click();
  assert(await page.locator('#privacy-room').isVisible());
  assert(await page.locator('.artwork-image').evaluate(i=>i.complete&&i.naturalWidth>0));
  await page.screenshot({path:resolve(root,'screenshots',width+'x'+height+'-room.png'),fullPage:true});
  await page.locator('#privacy-room').click();
  assert.equal(await page.locator('#privacy-status').textContent(),'停止中');
  await page.locator('#privacy-toggle').click();
  assert.equal(await page.locator('#privacy-status').textContent(),'計測中');
  await page.locator('#close-privacy').click();
  assert.equal(await page.evaluate(()=>document.activeElement.id),'privacy-room');
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  await page.close();
 }
 const p=await browser.newPage({viewport:{width:320,height:568}});
 for(const c of ['late','disabled','unavailable']){
   await p.goto(url+'?case='+c+'&hold=1');assert(!(await p.locator('#counter').isVisible()));
   await p.locator('#privacy-entry').click();
   assert.equal(await p.locator('#privacy-status').textContent(),c==='disabled'?'停止中':'計測できません');
   await p.locator('#close-privacy').click();
   await p.locator('#enter').click();assert(await p.locator('#privacy-room').isVisible());
 }
 await p.goto(url+'?case=returning&hold=1');assert(await p.locator('#counter').isVisible());assert(!(await p.locator('#counter-plus').isVisible()));
 await p.goto(url+'?case=large&hold=1');assert(await p.locator('#counter').isVisible());assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(url+'?case=new');await p.locator('#privacy-entry').click();await p.waitForTimeout(8000);assert(await p.locator('#entrance').isVisible());await p.locator('#close-privacy').click();await p.locator('#enter').click();assert(await p.locator('#privacy-room').isVisible());
 await p.goto(url+'?case=new');await p.locator('#counter').waitFor({state:'visible',timeout:8000});await p.locator('#entrance').waitFor({state:'hidden',timeout:5000});
 await p.emulateMedia({reducedMotion:'reduce'});await p.goto(url+'?case=new');await p.locator('#entrance').waitFor({state:'hidden',timeout:3000});
 await p.close();
 console.log('SET06-0 mock: 6 viewports, 18 screenshots, privacy focus/escape/toggle, hidden states, large count, pause/skip, timed entrance and reduced motion PASS');
}finally{await browser.close()}
