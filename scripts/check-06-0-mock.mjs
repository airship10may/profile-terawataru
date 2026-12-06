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
  const a=await rect('#counter'),b=await rect('.entrance-label'),d=await rect('#enter');
  const overlap=(x,y)=>x.x<y.x+y.width&&y.x<x.x+x.width&&x.y<y.y+y.height&&y.y<x.y+x.height;
  assert(!overlap(a,b),'counter overlaps brand '+width);
  assert.equal(await page.locator('#entrance .privacy-trigger').count(),0);
  assert(await page.locator('#base').evaluate(e=>e.inert));
  for(const r of [a,b,d])assert(r.x>=0&&r.y>=0&&r.x+r.width<=width+.5&&r.y+r.height<=height+.5,'offscreen '+width);
  assert.equal(await page.locator('.counter-label').textContent(),'来訪者数');
  assert.equal(await page.locator('#counter-digits .counter-digit').count(),4);
  assert.equal(await page.locator('#counter-digits').getAttribute('data-value'),'0128');
  assert.equal(await page.locator('#counter-plus').count(),0);
  assert((await rect('#counter-digits')).height<=22);
  assert(a.width<=112);
  assert(await page.locator('#counter').evaluate(e=>e.classList.contains('caption-panel')&&getComputedStyle(e).backgroundColor==='rgb(228, 224, 214)'));

  await page.screenshot({path:resolve(root,'screenshots',width+'x'+height+'-entrance.png')});
  await page.goto(url+'?case=new&hold=1&before=1');
  assert.equal(await page.locator('#counter-digits').getAttribute('data-value'),'0127');
  assert(await page.locator('#counter').isVisible());
  await page.screenshot({path:resolve(root,'screenshots',width+'x'+height+'-entrance-before.png')});
  await page.locator('#enter').click();
  assert(await page.locator('#privacy-room').isVisible());
  assert.equal(await page.evaluate(()=>document.activeElement.id),'room-title');
  assert.equal(await page.locator('#room-title').evaluate(e=>getComputedStyle(e).outlineStyle),'none');
  assert(!(await page.locator('#privacy-room').evaluate(e=>e.matches(':focus-visible'))));
  assert(await page.locator('.artwork-image').evaluate(i=>i.complete&&i.naturalWidth>0));
  assert((await rect('#privacy-room')).height>=44);
  assert.equal(await page.locator('#privacy-room').innerText(),'Privacy');
  assert.equal(await page.locator('#privacy-room').evaluate(e=>getComputedStyle(e).color),'rgb(145, 183, 214)');
  assert.equal(await page.locator('#privacy-room').evaluate(e=>getComputedStyle(e).backgroundColor),'rgba(0, 0, 0, 0)');
  await page.screenshot({path:resolve(root,'screenshots',width+'x'+height+'-room.png'),fullPage:true});
  await page.locator('#privacy-room').click();
  assert(await page.locator('#privacy').isVisible());
  assert.equal(await page.evaluate(()=>document.activeElement.id),'close-privacy');
  assert.equal(await page.locator('#privacy-title').textContent(),'Privacy');
  assert.equal(await page.locator('#privacy-disclosures details[open]').count(),0);
  assert.equal(await page.locator('#privacy-disclosures details').count(),2);
  assert(!(await page.locator('#privacy-body').innerText()).includes('記録の削除・お問い合わせ'));
  assert((await page.locator('#privacy-retention').textContent()).includes('自動的には削除されません'));
  await page.screenshot({path:resolve(root,'screenshots',width+'x'+height+'-privacy.png')});
  for(const id of ['privacy-records','privacy-retention']){
    await page.locator('#'+id+' summary').click();assert(await page.locator('#'+id).evaluate(e=>e.open));
    assert(await page.locator('#'+id+' .section-content').isVisible());
    await page.locator('#'+id+' summary').click();assert(!(await page.locator('#'+id).evaluate(e=>e.open)));
  }
  await page.locator('#privacy-toggle').click();
  assert.equal(await page.locator('#privacy-status').textContent(),'停止中');
  assert(!(await page.locator('#counter').isVisible()));
  await page.keyboard.press('Escape');
  assert(!(await page.locator('#privacy').isVisible()));
  assert.equal(await page.evaluate(()=>document.activeElement.id),'privacy-room');
  await page.locator('#privacy-room').click();
  assert.equal(await page.locator('#privacy-status').textContent(),'停止中');
  await page.locator('#privacy-toggle').click();
  assert.equal(await page.locator('#privacy-status').textContent(),'計測中');
  await page.locator('#close-privacy').click();
  assert.equal(await page.evaluate(()=>document.activeElement.id),'privacy-room');
  assert.equal(await page.locator('#privacy-room').innerText(),'Privacy');
  await page.locator('#guide-replay').click();
  assert(await page.locator('#welcome').isVisible());
  const compact=(width<=480&&height>width)||(width<=999&&height<=520&&width>height);
  const guideBottom=await rect('.welcome .dialogue');assert(height-guideBottom.y-guideBottom.height<=30,'guide anchored at bottom '+width);
  assert.equal(await page.locator('#guide-arrow').isVisible(),compact);
  assert.equal(await page.locator('#speech').textContent(),compact?'どうも、寺 航(てら わたる)と申します。ようこそ、私のアトリエへ':'どうも、寺 航(てら わたる)と申します。Atelierへようこそ。');
  if(compact){
    assert.equal(await page.locator('#guide-arrow').evaluate(e=>getComputedStyle(e).animationName),'guide-nudge');
    assert.equal(await page.locator('#guide-arrow path').evaluate(e=>getComputedStyle(e).fill),'rgb(36, 71, 97)');
    const before=await rect('#advance');
    const motion=await page.locator('#guide-arrow').evaluate(e=>{
      const a=e.getAnimations()[0];a.pause();a.currentTime=0;const start=e.getBoundingClientRect().x;
      a.currentTime=1296;const delta=e.getBoundingClientRect().x-start;
      a.play();return delta;
    });
    assert(motion>=2.9&&motion<=3.1,'guide triangle moves 3px');
    const after=await rect('#advance');assert.deepEqual(before,after);
    await page.emulateMedia({reducedMotion:'reduce'});
    assert.equal(await page.locator('#guide-arrow').evaluate(e=>getComputedStyle(e).animationName),'none');
    await page.emulateMedia({reducedMotion:'no-preference'});
  }
  await page.screenshot({path:resolve(root,'screenshots',width+'x'+height+'-guide.png')});
  const initial=await rect('.welcome .dialogue');
  await page.locator('#advance').click();
  assert.equal(await page.locator('#speech').textContent(),'ここでは、私を知ってもらうために、私の構成要素を絵画として紹介しています。');
  assert.deepEqual(await rect('.welcome .dialogue'),initial);
  const speech=await rect('#speech'),paper=await rect('.welcome .dialogue');
  assert(speech.y>=paper.y&&speech.y+speech.height<=paper.y+paper.height+1,'guide text fits '+width);
  if(compact){const arrow=await rect('#guide-arrow');assert(!overlap(speech,arrow),'text/arrow overlap '+width);}
  await page.screenshot({path:resolve(root,'screenshots',width+'x'+height+'-guide2.png')});
  for(let i=0;i<4;i++)await page.locator('#advance').click();
  assert(!(await page.locator('#welcome').isVisible()));
  assert.equal(await page.evaluate(()=>document.activeElement.id),'guide-replay');
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  await page.close();
 }
 const p=await browser.newPage({viewport:{width:320,height:568}});
 for(const c of ['late','disabled','unavailable']){
   await p.goto(url+'?case='+c+'&hold=1');assert(await p.locator('#counter').isVisible());assert.equal(await p.locator('#counter-digits').getAttribute('data-value'),'----');
   await p.locator('#enter').click();assert(await p.locator('#privacy-room').isVisible());
   await p.locator('#privacy-room').click();
   assert.equal(await p.locator('#privacy-status').textContent(),c==='disabled'?'停止中':'計測できません');
   await p.locator('#close-privacy').click();
 }
 await p.goto(url+'?case=returning&hold=1&before=1');assert(await p.locator('#counter').isVisible());assert.equal(await p.locator('#counter-digits').getAttribute('data-value'),'0128');
 await p.goto(url+'?case=new&hold=1&before=1');assert(await p.locator('#counter').isVisible());assert.equal(await p.locator('#counter-digits').getAttribute('data-value'),'0127');
 await p.goto(url+'?case=carry&hold=1&before=1');assert.equal(await p.locator('#counter-digits').getAttribute('data-value'),'0099');
 await p.goto(url+'?case=carry&hold=1');assert.equal(await p.locator('#counter-digits').getAttribute('data-value'),'0100');
 await p.goto(url+'?case=overflow&hold=1');assert.equal(await p.locator('#counter-digits').getAttribute('data-value'),'10000');
 await p.goto(url+'?case=large&hold=1');assert(await p.locator('#counter').isVisible());assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(url+'?case=new');assert.equal(await p.locator('#entrance .privacy-trigger').count(),0);await p.locator('#enter').click();assert(await p.locator('#privacy-room').isVisible());
 // Live entrance: prove the initial value, actual animated digits and final value.
 await p.goto(url+'?case=carry');assert.equal(await p.locator('#counter-digits').getAttribute('data-value'),'0099');
 await p.locator('#counter-digits[data-value="0100"]').waitFor({state:'visible',timeout:8000});
 assert.equal(await p.locator('.counter-roll').count(),3);
 const roll=await p.locator('.counter-roll').first().evaluate(e=>{const a=e.getAnimations()[0];a.pause();a.currentTime=0;const y=e.getBoundingClientRect().y;a.currentTime=190;const diff=e.getBoundingClientRect().y-y;a.play();return diff});
 assert(roll< -1,'actual digit moves up');
 await p.locator('.counter-roll').first().waitFor({state:'detached',timeout:3000});
 assert.equal(await p.locator('#counter-digits').getAttribute('data-value'),'0100');
 await p.locator('#entrance').waitFor({state:'hidden',timeout:5000});
 await p.goto(url+'?case=guide');
 await p.locator('#advance').click();
 for(const [width,height] of [[1440,900],[1024,768],[1000,768],[999,768],[768,768],[481,844],[480,844],[390,844],[320,568],[844,390],[1440,900]]){
   await p.setViewportSize({width,height});await p.waitForTimeout(100);
   const rect=await p.locator('.welcome .dialogue').boundingBox();
   assert(height-rect.y-rect.height<=30&&rect.y>=0,'resize bottom '+width+'x'+height);
   assert(await p.locator('#welcome').isVisible());
   assert.equal(await p.locator('#speech').textContent(),'ここでは、私を知ってもらうために、私の構成要素を絵画として紹介しています。');
 }
 await p.keyboard.press('Escape');assert(!(await p.locator('#welcome').isVisible()));
 await p.emulateMedia({reducedMotion:'reduce'});await p.goto(url+'?case=new');await p.locator('#entrance').waitFor({state:'hidden',timeout:3000});
 await p.close();
 console.log('SET06-0 mock: 6 viewports, 36 screenshots, privacy focus/escape/toggle, paper card/seven-segment numerals, disclosures, guide triangle and reduced motion, unavailable placeholders, fixed-width count, carry rollover, resize anchoring, large count, room-only privacy/skip, timed entrance and reduced motion PASS');
}finally{await browser.close()}
