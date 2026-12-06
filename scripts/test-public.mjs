import {readFileSync,existsSync,readdirSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join,sep,extname} from 'node:path';
import {createServer} from 'node:http';
import {chromium} from '@playwright/test';
import {loadPublicContent,sha256,OGP_SHA256} from './content-validation.mjs';

// 実原稿を含む完全なRepositoryのdistを検証する。外部サイトへは遷移しない。
import {publicQaTarget} from './public-qa-target.mjs';
const target=publicQaTarget(process.argv.slice(2));
const content=loadPublicContent(process.cwd()),dist=resolve(target.dist),out=resolve(target.out);
mkdirSync(out,{recursive:true});
const check=(v,msg)=>{if(!v)throw Error(msg);};
const html=readFileSync(join(dist,'index.html'),'utf8');
for(const token of ['name="description"','rel="canonical"','property="og:title"','property="og:description"','property="og:image"','name="twitter:card"','summary_large_image',target.siteUrl+'assets/ogp.jpg'])check(html.includes(token),'Missing metadata '+token);
check(html.includes('rel="canonical" href="'+target.siteUrl+'"'),'Canonical mismatch');
check(html.includes('property="og:url" content="'+target.siteUrl+'"'),'OG URL mismatch');
check(!html.includes('noindex'),'Production noindex');
check(sha256(readFileSync(join(dist,'assets/ogp.jpg')))===OGP_SHA256,'OGP bytes mismatch');
const files=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(join(dir,e.name)):[join(dir,e.name)]);
const all=files(dist);
const js=all.filter(n=>n.endsWith('.js')).map(n=>readFileSync(n,'utf8')).join('\n');
check(!/DESIGN PROTOTYPE|fixture-stress|仮展示|Synthetic exhibit|example\.com|example\.org/.test(js),'Fixture text in production bundle');
check(!all.some(n=>/fixture|artwork-alt|\/docs\/|\/tests\/|\/prototypes\//.test(n)),'Fixture files in production');
for(const e of content.exhibits)check(sha256(readFileSync(join(dist,e.artwork.src)))===e.artwork.sha256,'Artwork bytes mismatch '+e.id);
const base=target.base;
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png'};
const server=createServer((req,res)=>{
  try{
    const path=new URL(req.url,'http://localhost').pathname;
    if(!path.startsWith(base)){res.writeHead(404).end();return;}
    const file=resolve(dist,path.slice(base.length)||'index.html');
    if(!file.startsWith(dist+sep)||!existsSync(file)){res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'}).end(readFileSync(file));
  }catch{res.writeHead(404).end();}
});
await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
const report=[],captionReport=[],mobileReport=[],guideReport=[];let browser;
const inlineText=items=>items.map(x=>typeof x==='string'?x:x.text).join('');
const blockTexts=blocks=>blocks.flatMap(b=>b.kind==='list'?b.items.map(inlineText):b.kind==='table'?[...b.headers,...b.rows.flat()]:[inlineText(b.content)]);
const urlsIn=blocks=>blocks.flatMap(b=>b.kind==='table'?[]:(b.kind==='list'?b.items:[b.content]).flatMap(items=>items.filter(v=>typeof v==='object'&&v.kind==='link').map(v=>v.url)));
// 既存6条件に加え、カード幅・文字サイズの切替境界と代表小画面を確認する。
const sizes=[[1440,900],[1024,768],[768,1024],[844,390],[390,844],[320,568],[360,740],[390,660],[375,620],[360,640],[480,800],[481,800],[780,900],[999,900],[1000,900],[1001,900]];
try{
  browser=await chromium.launch();
  for(const [width,height] of sizes){
    const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce',deviceScaleFactor:1});const page=await context.newPage();const errors=[],apiRequests=[];
    page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/v1/'))apiRequests.push(r.url())});
    page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
    const address='http://127.0.0.1:'+server.address().port+base;
    await page.goto(address);await page.locator('#counter').waitFor({state:'attached'});check(await page.locator('#counter-digits').getAttribute('data-value')==='----','Default-disabled counter fabricated a value');await page.locator('#welcome').waitFor({state:'visible'});
    await page.evaluate(()=>document.fonts.ready);
    let firstGuide;
    const compact=width<=480&&height>=width||width<1000&&height<=520&&width>height;
    const initialScroll=await page.evaluate(()=>scrollY);
    for(const [i,step] of content.welcomeSteps.entries()){
      check(await page.locator('#speech').innerText()===(compact?(step.mobileMessage??step.message):step.message),'Welcome text mismatch');
      check(await page.locator('#welcome').getAttribute('data-spotlight')===(step.spotlight??'none'),'Welcome spotlight mismatch');
      check(await page.locator('#base').evaluate(el=>el.inert),'Welcome background active');
      await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
      const g=await page.evaluate(spot=>{
        const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};};
        const card=rect('.dialogue'),advance=rect('#advance'),skip=rect('#skip'),speech=rect('#speech'),avatar=rect('.portrait'),title=rect('#title');
        const target=spot?rect(spot==='caption'?'.caption-panel':'.nav'):null;
        const hole=spot?rect('.welcome-spotlight'):null;
        const overlaps=target&&!(card.right<=target.x||card.x>=target.right||card.bottom<=target.y||card.y>=target.bottom);
        const visibleRatio=r=>Math.max(0,Math.min(r.bottom,innerHeight,card.y)-Math.max(0,r.y))/r.h;
        return {card,advance,skip,speech,avatar,title,target,hole,overlaps,visibleTarget:target?visibleRatio(target):null,visibleTitle:visibleRatio(title),height:innerHeight,width:innerWidth,scrollY};
      },step.spotlight);
      const same=(a,b)=>['x','y','w','h'].every(k=>Math.abs(a[k]-b[k])<=1);
      firstGuide??=g;check(same(g.card,firstGuide.card)&&same(g.advance,firstGuide.advance)&&same(g.skip,firstGuide.skip),'Guide geometry shifted '+width+'x'+height+' step '+(i+1)+' '+JSON.stringify(g));
      check(g.card.x>=-.5&&g.card.y>=-.5&&g.card.right<=width+.5&&g.card.bottom<=height+.5,'Guide card outside viewport');
      check(g.advance.bottom<=g.card.bottom+.5&&g.advance.h>=44&&g.skip.bottom<=g.card.bottom+.5,'Guide controls clipped');
      check(await page.locator('#skip').isHidden()===compact,'Guide skip mode mismatch');
      const nextLabel=i===content.welcomeSteps.length-1?'展示へ':'次へ';
      check(await page.locator('#advance').getAttribute('aria-label')===nextLabel,'Guide action accessible label');
      if(compact){
        check(await page.locator('#advance .guide-arrow').isVisible(),'Guide triangle missing');
        check(await page.locator('.dialogue').evaluate(el=>{const r=el.getBoundingClientRect(),b=el.querySelector('#advance');return [[8,8],[r.width-8,8],[8,r.height-8],[r.width-8,r.height-8],[r.width/2,r.height/2]].every(([x,y])=>b?.contains(document.elementFromPoint(r.left+x,r.top+y)));}),'Guide full card hit area');
      }
      check(Math.abs(g.avatar.y+g.avatar.h/2-g.card.y-g.card.h/2)<=1,'Guide avatar alignment');
      check(Math.abs(g.scrollY-initialScroll)<=1,'Guide moved the room');check(Math.abs(height-g.card.bottom-(width>=1000&&height>=521?28:height<=520&&width>height?8:12))<=1,'Guide bottom anchor');
      if(compact)check(g.card.h>=111&&g.speech.bottom<=g.card.bottom+.5,'Compact guide height/text '+JSON.stringify(g.card));
      if(step.spotlight){
        const onScreen=g.target.right+5>0&&g.target.x-5<width&&g.target.bottom+5>0&&g.target.y-5<height;
        check(await page.locator('.welcome-spotlight').isVisible()===onScreen,'Spotlight visibility '+step.spotlight+' '+width+'x'+height);
        if(onScreen)check(g.hole.x<=Math.max(0,g.target.x)+.5&&g.hole.y<=Math.max(0,g.target.y)+.5&&g.hole.right>=Math.min(width,g.target.right)-.5&&g.hole.bottom>=Math.min(height,g.target.bottom)-.5,'Guide spotlight geometry '+width+'x'+height+' '+step.spotlight+' '+JSON.stringify(g));
      }
      guideReport.push({width,height,step:i+1,spotlight:step.spotlight??null,...g});
      if(width===390||width===1440||width===320||height===390)await page.screenshot({path:join(out,width+'x'+height+'-guide-'+(i+1)+'.png')});
      if(compact)await page.locator('.dialogue').click({position:{x:8,y:8}});else await page.locator('#advance').click();
    }
    check(await page.locator('#welcome').isHidden(),'Welcome not dismissed');
    await page.evaluate(()=>document.fonts.ready);
    let referenceHeight;
    for(const [i,e] of content.exhibits.entries()){
      check(await page.locator('#title').innerText()===e.title,'Title mismatch '+e.id);
      check(await page.locator('#tagline').innerText()===e.lead,'Lead mismatch '+e.id);
      // 文字を切り捨てず、全展示で自然な3行と同一カード高を検証する。
      const caption=await page.locator('#tagline').evaluate(el=>{
        const style=getComputedStyle(el),box=el.getBoundingClientRect();
        const height=box.height-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom);
        return {lines:Math.round(height/parseFloat(style.lineHeight)),cardHeight:el.closest('.caption-panel').getBoundingClientRect().height,leadWidth:box.width};
      });
      captionReport.push({width,height,id:e.id,...caption});
      check(caption.lines===3,'Lead must wrap naturally to 3 lines: '+e.id+' '+width+'px: '+caption.lines);
      referenceHeight??=caption.cardHeight;
      check(Math.abs(caption.cardHeight-referenceHeight)<=1,'Caption height differs: '+e.id+' '+width+'px');
      check(await page.locator('#index').innerText()===String(i+1).padStart(2,'0')+' / '+String(content.exhibits.length).padStart(2,'0'),'Number mismatch');
      await page.locator('#artwork').evaluate(img=>img.decode());
      check(await page.locator('#artwork').getAttribute('alt')===e.artwork.alt,'Alt mismatch');
      check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Room overflow');
      if(width<=480&&height>width){
        const layout=await page.evaluate(()=>{
          const selectors=['.sign','.art','.nav','.caption-panel','.foot'];
          const boxes=selectors.map(s=>{const r=document.querySelector(s).getBoundingClientRect();return {s,top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height};});
          const controls=['#connect','#prev','#next','#detail','#guide','#privacy-room'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return {s,height:r.height,width:r.width};});
          return {boxes,controls,documentHeight:document.documentElement.scrollHeight,visibleHeight:window.visualViewport?.height??innerHeight,scrollY:window.scrollY};
        });
        mobileReport.push({width,height,id:e.id,...layout});
        check(layout.documentHeight<=layout.visibleHeight+1,'Mobile room requires scroll '+e.id+' '+width+'x'+height+' '+JSON.stringify(layout));
        check(layout.boxes.every((b,j)=>b.top>=-.5&&b.bottom<=layout.visibleHeight+1&&b.left>=-.5&&b.right<=width+.5&&(!j||b.top>=layout.boxes[j-1].bottom-.5)),'Mobile room overlap or outside viewport '+e.id);
        check(layout.controls.every(c=>c.height>=44&&c.width>=44),'Mobile target too small '+e.id);
        check(layout.boxes[0].height<=52,'Mobile header too tall');
      }
      if(width===1440||width===390)await page.screenshot({path:join(out,width+'x'+height+'-'+e.id+'-room.png'),fullPage:true});
      await page.locator('#detail').click();const layer=page.locator('#detailLayer');await layer.waitFor({state:'visible'});
      check(await page.locator('#detailTitle').innerText()===e.title,'Detail title mismatch');
      const body=layer.locator('.paper-body');
      const bodyText=await body.innerText();
      for(const text of blockTexts(e.body))check(bodyText.includes(text),'Missing body '+e.id);
      const sections=layer.locator('details');
      check(await sections.count()===(e.sections?.length??0)+(e.links?.length?1:0),'Section count mismatch');
      check(await layer.locator('details[open]').count()===0,'Disclosure initially open');
      for(const [j,s] of (e.sections??[]).entries()){
        const el=sections.nth(j);check(await el.locator('summary').innerText()===s.title,'Section title mismatch');
        check(await el.getAttribute('open')===null,'Section initially open');
        await el.locator('summary').click();const actual=await el.innerText();
        for(const text of blockTexts(s.body))check(actual.includes(text),'Missing section content '+e.id);
        if(e.id==='exhibit-01')check(await el.locator('tbody tr').count()===7,'Profile table row count');
      }
      if(e.links?.length){
        const related=layer.locator('.related-links details');
        check(await related.locator('summary').innerText()==='関連リンク','Related summary mismatch');
        check(await related.getAttribute('open')===null,'Related links initially open');
        check(await related.locator('a:visible').count()===0,'Collapsed links visible');
        await related.locator('summary').click();
        const names=await related.locator('a').allTextContents();
        check(JSON.stringify(names)===JSON.stringify(e.links.map(l=>l.label)),'Related title anchor mismatch');
        check(await related.locator('a:visible').count()===e.links.length,'Related links not visible');
      }
      const box=await layer.locator('.paper').boundingBox();
      check(box&&box.x>=-0.5&&box.y>=-0.5&&box.x+box.width<=width+.5&&box.y+box.height<=height+.5,'Dialog out of viewport '+e.id);
      check(await body.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Body horizontal overflow '+e.id);
      if(width===1440||width===390){await body.evaluate(el=>{el.scrollTop=0;});await page.screenshot({path:join(out,width+'x'+height+'-'+e.id+'-detail.png')});}
      const expected=[...(e.links??[]).map(l=>l.url),...urlsIn(e.body),...(e.sections??[]).flatMap(s=>urlsIn(s.body))].map(u=>new URL(u).href).sort();
      const actual=(await layer.locator('a[href]').evaluateAll(els=>els.map(a=>a.href))).sort();
      check(JSON.stringify(actual)===JSON.stringify(expected),'Related link mismatch '+e.id);
      await page.keyboard.press('Escape');check(await layer.isHidden(),'Detail still open');
      if(i<content.exhibits.length-1)await page.locator('#next').click();else check(await page.locator('#next').isDisabled(),'Last next enabled');
      report.push({width,height,id:e.id,status:'PASS'});
    }
    await page.locator('#connect').click();const urls=await page.locator('#linkLayer a').evaluateAll(els=>els.map(a=>a.href));
    check(JSON.stringify(urls)===JSON.stringify(content.links.map(l=>new URL(l.url).href)),'LINK mismatch');
    check((await page.locator('#linkLayer a').allTextContents()).every(s=>s==='開く'),'LINK action text mismatch');
    check(JSON.stringify(await page.locator('#linkLayer .link-mark').evaluateAll(nodes=>nodes.map(n=>n.dataset.icon)))===JSON.stringify(content.links.filter(l=>l.icon).map(l=>l.icon)),'LINK icon mismatch');
    check(await page.locator('#linkLayer .link-mark svg[aria-hidden="true"]').count()===content.links.filter(l=>l.icon).length,'LINK icon missing');
    await page.keyboard.press('Escape');
    check(await page.locator('#entrance #privacy-room').count()===0,'Privacy in entrance');
    await page.locator('#privacy-room').click();await page.waitForFunction(()=>document.querySelector('#privacy-status')?.textContent==='計測できません');
    check(await page.locator('#privacy details').count()===2,'Privacy disclosures');
    check(await page.locator('#privacy details[open]').count()===0,'Privacy initially expanded');
    if(width===390||width===1440||height===390)await page.screenshot({path:join(out,width+'x'+height+'-privacy.png')});
    await page.keyboard.press('Escape');check(await page.locator('#privacy-room').evaluate(el=>el===document.activeElement),'Privacy focus restoration');
    await page.reload();await page.waitForFunction(()=>document.querySelector('#base')?.inert===false&&document.querySelector('#entrance')?.hidden===true);check(await page.locator('#welcome').isHidden(),'Return visit guide repeated');
    check(apiRequests.length===0,'Default-disabled production emitted API requests');
    check(!errors.length,'Browser errors: '+errors.join(', '));await context.close();
  }
  console.log('Actual production: '+report.length+'/'+(sizes.length*content.exhibits.length)+' exhibit/viewport checks PASS; metadata, assets, welcome, table, links, fixture exclusion');
}finally{writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2));writeFileSync(join(out,'caption-layout.json'),JSON.stringify(captionReport,null,2));writeFileSync(join(out,'mobile-layout.json'),JSON.stringify(mobileReport,null,2));writeFileSync(join(out,'guide-layout.json'),JSON.stringify(guideReport,null,2));await browser?.close();await new Promise(ok=>server.close(ok));}
