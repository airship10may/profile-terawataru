import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID as uid,createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {Miniflare} from 'miniflare';
import {rolldown} from 'rolldown';
const root=new URL('../../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');
const ddl=JSON.parse(read('infra/poc/ddl-statements.json'));
const bundle=await rolldown({input:fileURLToPath(new URL('infra/poc/telemetry-http-fixture.ts',root)),platform:'neutral',plugins:[{name:'canonical-event-sql',resolveId(id){if(id.endsWith('/event-insert.sql?raw'))return '\0canonical-event-sql'},load(id){if(id==='\0canonical-event-sql')return 'export default '+JSON.stringify(read('docs/design/event-insert.sql'))}}]});
let code;
try{const out=await bundle.generate({format:'es'});assert.equal(out.output.length,1);code=out.output[0].code}finally{await bundle.close()}
const mf=new Miniflare({workers:[{config:{name:'local-http-telemetry',compatibilityDate:'2026-11-19',manifest:{mainModule:'index.js',modules:{'index.js':{type:'esm',contents:code}}},env:{DB:{type:'d1',id:'local-http-telemetry'}},exports:{}}}]});
try{
 const db=await mf.getD1Database('DB');await db.batch(ddl.map(s=>db.prepare(s)));
 const origin='https://atelier.invalid',release='a'.repeat(40),base=10000000;
 const hash=s=>createHash('sha256').update(s).digest('hex');
 const q=async(sql,...args)=>db.prepare(sql).bind(...args).first();
 const count=async table=>(await q('SELECT count(*) AS n FROM '+table)).n;
 const total=async()=>(await q('SELECT total_registrations AS n FROM visitor_counter')).n;
 let seq=0,lastMeta; const stats={requests:0};
 async function request(path,body,time=base,extra={}){
   const headers={'x-fixture-now':String(time),'x-fixture-ip':'192.0.2.'+(++seq%250+1),...extra};
   const opts=body===undefined?{headers}:{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify(body)};
   const res=await mf.dispatchFetch(origin+'/api/v1/'+path,opts);const data=await res.json();
   assert.equal(res.headers.get('cache-control'),'no-store');lastMeta=JSON.parse(res.headers.get('x-fixture-meta'));stats.requests++;return {status:res.status,data};
 }
 const session=(visitorId=uid(),t=base)=>({visitorId,requestId:uid(),createdAtMs:t,releaseId:release});
 const ev=(type,extra={})=>({eventId:uid(),pageId:uid(),type,...extra});
 const env=(v,s,events)=>({visitorId:v,sessionId:s,releaseId:release,events});
 const ok=async(p,b,t,h)=>{const r=await request(p,b,t,h);assert.equal(r.status,200,JSON.stringify(r));return r.data};
 const err=async(p,b,t,status,h)=>{const r=await request(p,b,t,h);assert.equal(r.status,status,JSON.stringify(r));assert.equal(Object.keys(r.data).join(','),'error')};
 assert.deepEqual(await ok('eligibility',undefined,base),{eligible:true});
 assert.deepEqual(await ok('eligibility',undefined,base,{'x-fixture-disabled':'1'}),{eligible:false});
 const a=session(),ar=await ok('sessions',a,base);assert.equal(ar.totalRegistrations,1);assert.equal(ar.newRegistration,true);const registrationMeta={...lastMeta};assert.equal(registrationMeta.queries,7);
 const b=session(),br=await ok('sessions',b,base+1);assert.equal(br.totalRegistrations,2);
 assert.deepEqual(await ok('sessions',a,base+2),ar);
 const revisit=await ok('sessions',{...a,requestId:uid(),createdAtMs:base+3},base+3);
 assert.deepEqual(revisit,{sessionId:ar.sessionId,totalRegistrations:2,newRegistration:false});
 await err('sessions',{...a,visitorId:uid()},base+4,409);
 assert.equal(await total(),2);
 assert.equal((await q('SELECT visitor_key FROM visitors WHERE first_session_id=?',ar.sessionId)).visitor_key,hash(a.visitorId));
 // Parallel distinct logical requests and exact retries. Scope below proposed 10/min.
 const c=uid(),parallel=Array.from({length:6},()=>session(c,base+60000));
 const results=await Promise.all(parallel.map(x=>ok('sessions',x,base+60000)));
 assert.equal(new Set(results.map(x=>x.sessionId)).size,1);assert.equal(results.filter(x=>x.newRegistration).length,1);assert.equal(await total(),3);
 const d=session(uid(),base+120000);
 const retries=await Promise.all(Array.from({length:6},()=>ok('sessions',d,base+120000)));
 assert(retries.every(x=>JSON.stringify(x)===JSON.stringify(retries[0])));assert.equal(await total(),4);
 // Full event set, same-page semantic alias and exact replay, no extra activity.
 const p=uid(),v=uid(),detail=uid(),ctx={pageId:p,exhibitId:'exhibit-03',viewId:v};
 const events=[ev('enter',{pageId:p}),ev('exhibit_view',{...ctx,displayOrigin:'auto'}),ev('detail_open',{...ctx,detailId:detail}),ev('section_open',{...ctx,detailId:detail,sectionId:'exhibit-03-running-record'}),ev('link_click',{...ctx,detailId:detail,sectionId:'exhibit-03-related-links',source:'related',linkId:'marathon-8byte'}),ev('link_click',{pageId:p,source:'common',linkId:'common-note'}),ev('exhibit_duration',{...ctx,durationMs:1234,capped:false})];
 assert.deepEqual(await ok('events',env(a.visitorId,ar.sessionId,events),base+10),{accepted:7,duplicates:0});
 assert.deepEqual(await ok('events',env(a.visitorId,ar.sessionId,events.map(e=>Object.fromEntries(Object.entries(e).reverse()))),base+11),{accepted:0,duplicates:7});
 const alias={...events[0],eventId:uid()};
 assert.deepEqual(await ok('events',env(a.visitorId,ar.sessionId,[alias,alias]),base+12),{accepted:0,duplicates:2});
 assert.equal(await count('event_aliases'),1);assert.equal((await q('SELECT last_activity_at_ms AS n FROM sessions WHERE session_id=?',ar.sessionId)).n,base+10);
 const fresh=ev('enter'),conflict={...events[0],pageId:uid()};
 await err('events',env(a.visitorId,ar.sessionId,[fresh,conflict]),base+13,409);
 assert.equal(await count('visitor_events'),7);
 assert.equal((await q('SELECT last_activity_at_ms AS n FROM sessions WHERE session_id=?',ar.sessionId)).n,base+10);
 await err('events',env(a.visitorId,ar.sessionId,[{...events[1],eventId:uid(),displayOrigin:'selected'}]),base+14,409);
 await err('events',env(b.visitorId,ar.sessionId,[ev('enter')]),base+15,409);
 await err('events',env(a.visitorId,ar.sessionId,[ev('detail_open',{...ctx,pageId:uid(),detailId:uid()})]),base+16,409);
 const twenty=Array.from({length:20},()=>ev('enter'));
 assert.deepEqual(await ok('events',env(a.visitorId,ar.sessionId,twenty),base+20),{accepted:20,duplicates:0});
 const eventMeta={...lastMeta};assert.equal(eventMeta.queries,20);assert.equal(await count('visitor_events'),27);
 await err('events',env(a.visitorId,ar.sessionId,[ev('enter')]),base+20+1800000,409);
 assert.deepEqual(await ok('events',env(a.visitorId,ar.sessionId,[ev('exhibit_duration',{exhibitId:'exhibit-01',viewId:uid(),durationMs:0,capped:false})]),base+20+1920000),{accepted:1,duplicates:0});
 await err('events',env(a.visitorId,ar.sessionId,[ev('exhibit_duration',{exhibitId:'exhibit-01',viewId:uid(),durationMs:0,capped:false})]),base+20+1920001,409);
 const next=await ok('sessions',session(a.visitorId,base+20+1920002),base+20+1920002);
 assert.notEqual(next.sessionId,ar.sessionId);assert.equal(next.newRegistration,false);
 const before=await count('visitors');
 await err('sessions',session(),base,403,{'x-fixture-disabled':'1'});
 await err('sessions',session(),base,403,{'x-fixture-region':'unknown'});
 await err('sessions',session(),base,403,{Origin:'https://other.invalid'});
 await err('sessions',{...session(),releaseId:'b'.repeat(40)},base,400);
 await err('sessions',a,base+120001,400);
 assert.equal(await count('visitors'),before);
 // Event count budget: 120/visitor/min, including duplicates; seventh batch denied before D1.
 const quotaTime=base+2400000,quotaVisitor=session(uid(),quotaTime),quotaSession=await ok('sessions',quotaVisitor,quotaTime);
 const quotaEvents=Array.from({length:20},()=>ev('enter'));
 const quotaBefore=await count('visitor_events');
 for(let i=0;i<6;i++){
   assert.deepEqual(await ok('events',env(quotaVisitor.visitorId,quotaSession.sessionId,quotaEvents),quotaTime+i),i===0?{accepted:20,duplicates:0}:{accepted:0,duplicates:20});
 }
 await err('events',env(quotaVisitor.visitorId,quotaSession.sessionId,[ev('enter')]),quotaTime+6,429);
 assert.equal(lastMeta.queries,0);assert.equal(await count('visitor_events'),quotaBefore+20);
 // IP limiter: 10 accepted unique synthetic visitors, 11th blocked.
 const t=base+3000000,ip={'x-fixture-ip':'192.0.2.254'};
 for(let i=0;i<10;i++)await ok('sessions',session(uid(),t),t,ip);
 await err('sessions',session(uid(),t),t,429,ip);
 assert.equal(await total(),15);
 // DB failure -> safe 503; existing visitors/receipts not mutated.
 await db.prepare('DELETE FROM visitor_counter').run();
 await err('sessions',session(a.visitorId,t+60000),t+60000,503);
 assert.equal(await count('visitors'),15);
 console.log('HTTP_D1_META '+JSON.stringify({register:registrationMeta,new20:eventMeta,requests:stats.requests}));
 console.log('HTTP_D1_PASS eligibility, registration/receipt, concurrent requests, event variants, aliases, rollback, expiry/grace, policy, rate, DB failure');
}finally{await mf.dispose()}
