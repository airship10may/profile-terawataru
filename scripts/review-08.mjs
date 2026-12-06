import {chromium} from '@playwright/test';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
const address='http://127.0.0.1:4173/profile-terawataru/';
const out='review-08';mkdirSync(out,{recursive:true});
const results=[],stress=[],replay=[],symbolNames=[];
const browser=await chromium.launch();
try{
 for(const [width,height] of [[1440,900],[390,844],[390,660]]){
  const page=await browser.newPage({viewport:{width,height}});
  async function audit(state){
   await page.addScriptTag({path:process.env.AXE_PATH});
   const result=await page.evaluate(async()=>window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}}));
   results.push({width,height,state,version:result.testEngine.version,violations:result.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,failureSummary:n.failureSummary}))})),incomplete:result.incomplete.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))});
   await page.screenshot({path:join(out,width+'x'+height+'-'+state+'.png')});
  }
  await page.goto(address);
  await page.locator('#enter').waitFor({state:'visible'});
  await page.evaluate(()=>document.querySelectorAll('#steps .step').forEach(el=>el.getAnimations().forEach(a=>{a.pause();a.currentTime=3000;})));
  await audit('entrance');
  if(await page.locator('#entrance').isVisible())await page.locator('#enter').click();
  await page.locator('#welcome').waitFor({state:'visible'});
  for(let i=1;i<=5;i++){await audit('welcome-'+i);await page.locator('#advance').click();}
  await audit('room');await page.locator('#detail').click();await audit('detail-closed');
  for(const s of await page.locator('#detailLayer summary').all())await s.click();
  await audit('detail-expanded');await page.keyboard.press('Escape');
  await page.locator('#connect').click();await audit('links');await page.keyboard.press('Escape');
  // 06: 実原稿の関連リンクがある展示を含め、全展示の展開状態を監査する。
  // 同じ展示で再案内を完走し、現在位置・フォーカス・保存フラグを検証する。
  for(let i=0;i<7;i++){
   const index=await page.locator('#index').innerText();
   if(i>0){
    await page.locator('#detail').click();
    const related=page.locator('#detailLayer .related-links details');
    if(await related.count()&&await related.evaluate(el=>el.open))throw Error('Related links initially open '+index);
    for(const s of await page.locator('#detailLayer summary').all())await s.click();
    await audit('detail-'+(i+1)+'-expanded');
    if(await related.count()&&!await related.evaluate(el=>el.open))throw Error('Related links not expanded '+index);
    await page.keyboard.press('Escape');
   }
   await page.locator('#guide').click();
   for(let step=1;step<=5;step++){
    const advance=page.locator('#advance');
    if(!await page.locator('#base').evaluate(el=>el.inert)||await page.locator('#index').innerText()!==index)throw Error('Guide replay changed exhibit '+index);
    const label=await advance.getAttribute('aria-label');if(label!==(step===5?'展示へ':'次へ'))throw Error('Guide accessible name '+index);
    if(i===0)symbolNames.push({width,height,step,visible:await advance.innerText(),label});
    await advance.click();
   }
   if(!await page.locator('#welcome').isHidden()||await page.locator('#index').innerText()!==index||!await page.locator('#guide').evaluate(el=>el===document.activeElement)||await page.locator('#base').evaluate(el=>el.inert))throw Error('Guide replay restoration '+index);
   replay.push({width,height,exhibit:i+1,index,status:'PASS'});
   if(i<6)await page.locator('#next').click();
  }
  await page.close();
 }
 // 200%文字拡大相当のストレス試験。実ブラウザのズーム・実機とは区別する。
 for(const [width,height] of [[320,568],[390,844],[390,660],[844,390]]){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
  await page.goto(address);await page.locator('#welcome').waitFor({state:'visible'});
  // 後から生成される詳細本文も各状態で拡大する。親と子を重複して拡大しない。
  async function enlarge(){
   await page.evaluate(()=>{
    const nodes=[...document.querySelectorAll('button,a,summary,h1,h2,h3,p,span,strong,small,th,td,.num,.brand,.index')];
    nodes.forEach(e=>{if(e.dataset.originalFont)e.style.fontSize=e.dataset.originalFont+'px';});
    const sizes=nodes.map(e=>parseFloat(getComputedStyle(e).fontSize));
    nodes.forEach((e,i)=>{if(Number.isFinite(sizes[i])){e.dataset.originalFont=String(sizes[i]);e.style.fontSize=sizes[i]*2+'px';}});
   });
  }
  async function measure(state,selector){
   await enlarge();
   const observation=await page.evaluate(selector=>{
    const el=document.querySelector(selector),r=el.getBoundingClientRect();
    const visible=[...document.querySelectorAll('#base .sign, #base .sign .brand, #base #connect,#base .caption-panel,#base #number,#base #detail,#base #title,#base #tagline,#base .foot,#base #guide,.layer:not([hidden]) .dialogue,.layer:not([hidden]) button,.layer:not([hidden]) .paper,.layer:not([hidden]) .paper-body')].filter(n=>n.getClientRects().length>0&&!n.closest('[hidden]'));
    const clipped=visible.filter(n=>{const b=n.getBoundingClientRect();return b.left<-.5||b.right>innerWidth+.5||n.scrollWidth>n.clientWidth+1;}).map(n=>n.id||n.className);
    return {clipped,documentWidth:document.documentElement.scrollWidth,viewport:innerWidth,elementWidth:el.scrollWidth,clientWidth:el.clientWidth,elementHeight:el.scrollHeight,clientHeight:el.clientHeight,rect:{x:r.x,y:r.y,width:r.width,height:r.height},bodyHeight:innerHeight};
   },selector);
   stress.push({width,height,state,...observation});await page.screenshot({path:join(out,width+'x'+height+'-large-'+state+'.png'),fullPage:true});
  }
  for(let i=1;i<=5;i++){await measure('welcome-'+i,'.dialogue');await page.locator('#advance').click();}
  for(let i=0;i<7;i++){
   await measure('room-'+(i+1),'.caption-panel');
   if(i<6)await page.locator('#next').click();
  }
  await page.locator('#detail').click();await measure('detail','#detailLayer .paper-body');await page.keyboard.press('Escape');
  await page.locator('#connect').click();await measure('links','#linkLayer .paper-body');await page.close();
 }
}finally{
 writeFileSync(join(out,'axe.json'),JSON.stringify(results,null,2));
 writeFileSync(join(out,'text-resize.json'),JSON.stringify(stress,null,2));
 writeFileSync(join(out,'guide-replay.json'),JSON.stringify(replay,null,2));
 writeFileSync(join(out,'symbol-names.json'),JSON.stringify(symbolNames,null,2));
 await browser.close();
}
console.log('06 REPLAY '+replay.length+'/21; accessible labels '+symbolNames.length+'/15');
console.log('AXE RESULTS '+JSON.stringify(results.flatMap(r=>r.violations.map(v=>({state:r.state,width:r.width,id:v.id,impact:v.impact,nodes:v.nodes.length})))));
console.log('TEXT RESIZE RESULTS '+JSON.stringify(stress.filter(r=>r.documentWidth>r.viewport+1||r.elementWidth>r.clientWidth+1||r.clientHeight===0||r.clipped.length)));
const violations=results.flatMap(r=>r.violations);
if(replay.length!==21||symbolNames.length!==15||violations.length||stress.some(r=>r.documentWidth>r.viewport+1||r.elementWidth>r.clientWidth+1||r.clientHeight===0||r.clipped.length))process.exitCode=1;
