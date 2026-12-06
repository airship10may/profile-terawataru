// Local-only browser -> HTTP proxy -> actual Worker handler -> local D1.
// No deployed resources, external network, or production enablement.
import assert from 'node:assert/strict';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {fileURLToPath} from 'node:url';
import {resolve,join,sep,extname} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {chromium} from '@playwright/test';
import {Miniflare} from 'miniflare';
import {rolldown} from 'rolldown';
const root=fileURLToPath(new URL('../../',import.meta.url)),read=p=>readFileSync(join(root,p),'utf8');
const registry=JSON.parse(read('docs/design/telemetry-registry.json')),manifest=JSON.parse(read('src/content/public-site.json'));
const content=manifest.content;
assert.equal(registry.contentSha256,manifest.approval.contentSha256);
assert.equal(createHash('sha256').update(JSON.stringify(content)).digest('hex'),registry.contentSha256);
const inline=blocks=>blocks.flatMap(b=>b.kind==='list'?b.items.flat():b.content??[]).filter(x=>typeof x==='object'&&x.kind==='link').map(x=>x.text);
const exactly=(items,predicate)=>{const matches=items.filter(predicate);assert.equal(matches.length,1);return matches[0]};
let sections=0,links=0;
assert.deepEqual(content.exhibits.map(e=>e.id),registry.exhibits.map(e=>e.id));
for(const e of content.exhibits){
 const g=exactly(registry.exhibits,x=>x.id===e.id),usedSections=[],usedLinks=[];
 for(const s of e.sections??[]){
  const match=exactly(g.sections,x=>x.kind==='section'&&x.title===s.title);usedSections.push(match.id);
  for(const label of inline(s.body))usedLinks.push(exactly(g.links,x=>x.source==='inline'&&x.label===label&&x.sectionId===match.id).id);
 }
 for(const label of inline(e.body))usedLinks.push(exactly(g.links,x=>x.source==='inline'&&x.label===label&&x.sectionId===undefined).id);
 if(e.links?.length)usedSections.push(exactly(g.sections,x=>x.kind==='related').id);
 for(const l of e.links??[])usedLinks.push(exactly(g.links,x=>x.source==='related'&&x.label===l.label).id);
 assert.deepEqual(usedSections.sort(),g.sections.map(s=>s.id).sort());
 assert.deepEqual(usedLinks.sort(),g.links.map(l=>l.id).sort());sections+=usedSections.length;links+=usedLinks.length;
}
assert.deepEqual(content.links.map(l=>exactly(registry.common,x=>x.label===l.label).id).sort(),registry.common.map(l=>l.id).sort());
console.log('REGISTRY_PASS '+JSON.stringify({exhibits:content.exhibits.length,sections,links:links+content.links.length}));
const integrated=process.argv.includes('--set07');
const bundle=await rolldown({input:join(root,integrated?'infra/poc/telemetry-set07-fixture.ts':'infra/poc/telemetry-http-fixture.ts'),platform:'neutral',plugins:[{name:'canonical-event-sql',resolveId(id){if(id.endsWith('/event-insert.sql?raw'))return '\0canonical-event-sql'},load(id){if(id==='\0canonical-event-sql')return 'export default '+JSON.stringify(read('docs/design/event-insert.sql'))}}]});
let code;try{const out=await bundle.generate({format:'es'});assert.equal(out.output.length,1);code=out.output[0].code}finally{await bundle.close()}
const mf=new Miniflare({workers:[{config:{name:'local-browser-telemetry',compatibilityDate:'2026-11-19',manifest:{mainModule:'index.js',modules:{'index.js':{type:'esm',contents:code}}},env:{DB:{type:'d1',id:'local-browser-telemetry'}},exports:{}}}]});
let server,browser,origin,disabled=false,seq=0,unknownRegion=false;
const requests=[],failures=[];
const prefix='/profile-terawataru/',dist=resolve(root,'dist-fixture');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml'};
try{
 const db=await mf.getD1Database('DB');await db.batch(JSON.parse(read('infra/poc/ddl-statements.json')).map(s=>db.prepare(s)));
 if(integrated){
  for(const path of ['migrations/0003_operational_state.sql','migrations/0004_scheduler_state.sql'])await db.batch(read(path).split('\n').filter(s=>!s.trimStart().startsWith('--')).join('\n').split(';').map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)));
  const day=86400000,t=Date.now()-100;
  const state={version:1,decisionAtMs:t,sample:{measuredAtMs:t,dbBytes:1000,quota:{windowStartMs:Math.floor(t/day)*day,reads:1,writes:1,requests:1},maintenance:{archiveThroughDayMs:Math.floor((t+32400000)/day)*day-32400000-3*day,archiveBlocked:false,archiveFailures:0,sweepFailures:0,lastSweepAtMs:t,lastReceiptSweepAtMs:t,rawBacklog:false,receiptBacklog:false}},history:[{at:t,bytes:1000}],projectedBytes:null,rawSince:null,receiptSince:null,warnings:[],currentStops:[],latchedReasons:[]};
  // Explicit synthetic authorization, confined to the disposable local database.
  await db.prepare('UPDATE telemetry_operational_state SET revision=revision+1,state_json=? WHERE id=1').bind(JSON.stringify(state)).run();
 }
 const q=async(sql,...args)=>db.prepare(sql).bind(...args).first();
 const all=async(sql,...args)=>(await db.prepare(sql).bind(...args).all()).results;
 const n=async(table)=>(await q('SELECT count(*) AS n FROM '+table)).n;
 const total=async()=>(await q('SELECT total_registrations AS n FROM visitor_counter')).n;
 const poll=async(fn,expected,label,timeout=10000)=>{const deadline=Date.now()+timeout;let got;do{got=await fn();if(got===expected)return;await sleep(80)}while(Date.now()<deadline);assert.equal(got,expected,label)};
 server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,origin);
   if(url.pathname.startsWith('/api/v1/')){
    if(!['/api/v1/eligibility','/api/v1/sessions','/api/v1/events'].includes(url.pathname)||url.search){res.writeHead(404).end();return}
    // Origin translation is a test-only adapter for the fixed Worker fixture host.
    // Reject mismatched browser origin BEFORE translation. Preserve method/body/site.
    if(req.method==='POST'&&req.headers.origin!==origin||req.headers.origin&&req.headers.origin!==origin){res.writeHead(403).end();return}
    const chunks=[];let bytes=0;
    for await(const chunk of req){bytes+=chunk.length;if(bytes>16384){res.writeHead(413).end();return}chunks.push(chunk)}
    const headers=new Headers({'x-fixture-now':String(Date.now()),'x-fixture-ip':'192.0.2.'+(++seq%250+1)});
    if(disabled)headers.set('x-fixture-disabled','1');
    if(unknownRegion)headers.set('x-fixture-region','unknown');
    if(req.headers.origin)headers.set('Origin','https://atelier.invalid');
    if(req.headers['sec-fetch-site'])headers.set('Sec-Fetch-Site',String(req.headers['sec-fetch-site']));
    if(req.headers['content-type'])headers.set('Content-Type',String(req.headers['content-type']));
    const response=await mf.dispatchFetch('https://atelier.invalid'+url.pathname,{method:req.method,headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})});
    requests.push({path:url.pathname,status:response.status});
    const body=await response.text();
    res.writeHead(response.status,{'content-type':response.headers.get('content-type')??'application/json','cache-control':'no-store',...(response.headers.get('retry-after')?{'retry-after':response.headers.get('retry-after')}:{})}).end(body);return;
   }
   if(!url.pathname.startsWith(prefix)){res.writeHead(404).end();return}
   const file=resolve(dist,decodeURIComponent(url.pathname.slice(prefix.length)||'index.html'));
   if(!file.startsWith(dist+sep)||!existsSync(file)||!statSync(file).isFile()){res.writeHead(404).end();return}
   res.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream'}).end(readFileSync(file));
  }catch{failures.push('local proxy error');if(!res.headersSent)res.writeHead(500);res.end()}
 });
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
 origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch();
 const newContext=async()=>{const ctx=await browser.newContext({viewport:{width:1440,height:900}});await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());return ctx};
 const address=origin+prefix+'?fixture=telemetry';
 const waitValue=(p,v)=>p.waitForFunction(v=>document.querySelector('#counter-digits')?.getAttribute('data-value')===v,v);
 const status=(p,v)=>p.waitForFunction(v=>document.querySelector('#privacy-status')?.textContent===v,v);
 const enter=async p=>{await p.locator('#enter').click();if(await p.locator('#welcome').isVisible())await p.keyboard.press('Escape');await p.waitForFunction(()=>document.querySelector('#base')?.inert===false)};
 const openPrivacy=async p=>{await p.locator('#privacy-room').click();await p.locator('#privacy').waitFor({state:'visible'})};
 const stored=async p=>p.evaluate(async()=>{
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('profile-terawataru:telemetry:v1',1);r.onsuccess=()=>resolve(r.result);r.onerror=reject});
  try{return await new Promise((resolve,reject)=>{const r=db.transaction('settings').objectStore('settings').get('preference');r.onsuccess=()=>resolve(r.result);r.onerror=reject})}finally{db.close()}
 });
 const hash=s=>createHash('sha256').update(s).digest('hex');
 const ctx=await newContext(),p=await ctx.newPage();
 await p.goto(address);await waitValue(p,'0000');await waitValue(p,'0001');
 assert.equal(await total(),1);assert.equal(await n('visitors'),1);
 const first=await stored(p);assert.equal(first.mode,'allowed');assert.equal((await q('SELECT visitor_key FROM visitors')).visitor_key,hash(first.visitorId));assert.equal(await n('sessions'),1);
 await enter(p);
 await p.locator('#next').click();await p.locator('#next').click();await p.locator('#detail').click();
 await p.locator('#detailLayer details summary').first().click();await p.locator('#detailLayer .related-links summary').click();
 await p.locator('#detailLayer .related-links a').click({modifiers:['Control']});await p.keyboard.press('Escape');
 await p.locator('#next').click();await p.locator('#detail').click();await p.locator('#detailLayer summary').click();
 await p.locator('#detailLayer a').first().click({modifiers:['Control']});await p.keyboard.press('Escape');
 await p.locator('#connect').click();await p.locator('#linkLayer a').first().click({modifiers:['Control']});await p.keyboard.press('Escape');
 await poll(async()=> (await q('SELECT count(DISTINCT event_type) AS n FROM visitor_events')).n,6,'all six persisted event types');
 await poll(async()=> (await q("SELECT count(*) AS n FROM visitor_events WHERE event_type='link_click'")).n,3,'three link sources');
 const linkRows=await all("SELECT link_id,link_source FROM visitor_events WHERE event_type='link_click' ORDER BY link_id");
 assert.deepEqual(linkRows,[{link_id:'common-note',link_source:'common'},{link_id:'marathon-8byte',link_source:'related'},{link_id:'shumai-bento',link_source:'inline'}]);
 assert.equal((await q("SELECT count(*) AS n FROM visitor_events WHERE event_type='enter'")).n,1);
 assert.equal((await q("SELECT count(DISTINCT page_id) AS n FROM visitor_events")).n,1);
 assert.equal((await q("SELECT count(*) AS n FROM visitor_events e WHERE e.event_type='exhibit_duration' AND NOT EXISTS(SELECT 1 FROM visitor_events v WHERE v.event_type='exhibit_view' AND v.view_id=e.view_id AND v.session_id=e.session_id)")).n,0);
 assert.equal((await q("SELECT count(*) AS n FROM visitor_events WHERE event_type='exhibit_duration' AND duration_ms>=0 AND duration_ms<1800000")).n,3);
 if(integrated){
  // Cover every registered link and section using actual native UI operations.
  // First three link IDs were already exercised above, so omit those exact links.
  const already=new Set(['common-note','marathon-8byte','shumai-bento']);
  for(let i=0;i<3;i++)await p.locator('#prev').click();
  for(let i=0;i<registry.exhibits.length;i++){
   await p.locator('#detail').click();
   for(const d of await p.locator('#detailLayer details').all()){
    await d.locator('summary').click();
    for(const a of await d.locator('a').all()){
     const id=new URL(await a.getAttribute('href')).pathname.slice(1);
     if(already.has(id))continue;
     if(id==='colored-pencil'){await a.focus();await p.keyboard.press('Enter')}
     else if(id==='kyoto-walk')await a.click({button:'middle'});
     else await a.click({modifiers:['Control']});
     already.add(id);
    }
   }
   await p.keyboard.press('Escape');if(i<registry.exhibits.length-1)await p.locator('#next').click();
   // Flush during the sweep to avoid overflowing the intentionally bounded queue.
   await sleep(2100);
  }
  await p.locator('#connect').click();
  for(const a of await p.locator('#linkLayer a').all()){
   const id=new URL(await a.getAttribute('href')).pathname.slice(1);
   if(!already.has(id)){await a.focus();await p.keyboard.press('Enter');already.add(id)}
  }
  await p.keyboard.press('Escape');
  await poll(async()=>(await q("SELECT count(DISTINCT link_id) AS n FROM visitor_events WHERE event_type='link_click'")).n,12,'all real link controls');
  await poll(async()=>(await q("SELECT count(DISTINCT section_id) AS n FROM visitor_events WHERE event_type='section_open'")).n,13,'all section controls');
  const expected=[...registry.common,...registry.exhibits.flatMap(e=>e.links)].map(l=>l.id).sort();
  assert.deepEqual((await all("SELECT DISTINCT link_id FROM visitor_events WHERE event_type='link_click' ORDER BY link_id")).map(r=>r.link_id),expected);
  console.log('SET07_ALL_HOOKS_PASS 7 exhibits / 13 sections / 12 links / keyboard / middle click');
  // Return from the final exhibit so the later stopped-tab move is real.
  await p.locator('#prev').click();await sleep(2100);
 }
 // A second tab reuses the persistent visitor and canonical session, not a new count.
 const p2=await ctx.newPage();await p2.goto(address);await waitValue(p2,'0001');await enter(p2);
 assert.equal(await total(),1);assert.equal(await n('sessions'),1);assert.deepEqual(await stored(p2),first);
 await p.bringToFront();await openPrivacy(p);await status(p,'計測中');
 await p2.bringToFront();await openPrivacy(p2);await status(p2,'計測中');
 await p2.locator('#privacy-toggle').click();await status(p2,'停止中');await status(p,'停止中');
 assert.deepEqual(await stored(p),{mode:'stopped'});
 await sleep(300);const before=await n('visitor_events'),postCount=requests.filter(x=>x.path.endsWith('/events')).length;
 await p.keyboard.press('Escape');await p.locator('#next').click();await p2.keyboard.press('Escape');await p2.locator('#next').click();await sleep(2400);
 assert.equal(await n('visitor_events'),before);assert.equal(requests.filter(x=>x.path.endsWith('/events')).length,postCount);
 await p2.reload();await p2.locator('#counter-digits').waitFor({state:'visible'});assert.equal(await p2.locator('#counter-digits').getAttribute('data-value'),'----');await enter(p2);await openPrivacy(p2);await status(p2,'停止中');
 await p2.locator('#privacy-toggle').click();await status(p2,'計測中');await poll(total,2,'new registration after re-enable');
 const fresh=await stored(p2);assert.notEqual(fresh.visitorId,first.visitorId);assert.equal(await n('visitors'),2);assert.equal(await n('sessions'),2);
 await p2.keyboard.press('Escape');await p2.locator('#next').click();await poll(async()=>(await q('SELECT count(*) AS n FROM visitor_events e JOIN sessions s ON s.session_id=e.session_id WHERE s.visitor_key=?',hash(fresh.visitorId))).n>0,true,'new identity events');
 // Explicitly exercise lifecycle hooks; native delivery on unload remains best effort.
 await p2.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
 await sleep(300);await p2.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
 await openPrivacy(p2);await status(p2,'計測中');assert.equal(await total(),2);
 await ctx.close();
 // Server policy rejection does not create identity/POST. New independent browser context.
 disabled=true;const denied=await newContext(),pd=await denied.newPage();const postBefore=requests.filter(x=>!x.path.endsWith('/eligibility')).length;
 await pd.goto(address);await pd.locator('#counter-digits').waitFor({state:'visible'});await enter(pd);await openPrivacy(pd);await status(pd,'計測できません');
 await sleep(2200);assert.equal(await stored(pd),undefined);assert.equal(await total(),2);assert.equal(requests.filter(x=>!x.path.endsWith('/eligibility')).length,postBefore);await denied.close();
 disabled=false;
 if(integrated){
  unknownRegion=true;const u=await newContext(),pu=await u.newPage();const beforeUnknown=requests.filter(x=>!x.path.endsWith('/eligibility')).length;
  await pu.goto(address);await enter(pu);await openPrivacy(pu);await status(pu,'計測できません');await sleep(2200);assert.equal(await stored(pu),undefined);assert.equal(requests.filter(x=>!x.path.endsWith('/eligibility')).length,beforeUnknown);await u.close();unknownRegion=false;
 }
 // Actual DB failure is not a fabricated count or blocked entrance.
 await db.prepare('DELETE FROM visitor_counter').run();const broken=await newContext(),pb=await broken.newPage();
 await pb.goto(address);await pb.locator('#counter-digits').waitFor({state:'visible'});await poll(async()=>requests.some(x=>x.path.endsWith('/sessions')&&x.status===503),true,'D1 failure 503');
 assert.equal(await pb.locator('#counter-digits').getAttribute('data-value'),'----');await enter(pb);await openPrivacy(pb);await status(pb,'計測できません');assert.equal(await n('visitors'),2);await broken.close();
 assert.deepEqual(failures,[]);
 assert.equal(requests.filter(x=>x.status!==200&&x.status!==503).length,0);
 console.log((integrated?'SET07_ADAPTER_BROWSER_D1_PASS ':'BROWSER_D1_PASS ')+JSON.stringify({requests:requests.length,visitors:await n('visitors'),sessions:await n('sessions'),events:await n('visitor_events'),policy:'denied no POST',failure:'503',lifecycle:'synthetic persisted events'}));
}finally{await browser?.close();if(server)await new Promise(ok=>server.close(ok));await mf.dispose()}
