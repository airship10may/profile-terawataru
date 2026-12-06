import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID,createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {Miniflare} from 'miniflare';
import {rolldown} from 'rolldown';
const root=new URL('../../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');
const bundle=await rolldown({input:fileURLToPath(new URL('infra/telemetry/cloudflare-adapter.ts',root)),platform:'node'});
let code;try{const out=await bundle.generate({format:'es'});code=out.output[0].code}finally{await bundle.close()}
const {createCloudflareAdapter,RATE_BINDINGS}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const mf=new Miniflare({workers:[{config:{name:'local-gate',compatibilityDate:'2026-11-19',manifest:{mainModule:'index.js',modules:{'index.js':{type:'esm',contents:'export default {fetch(){return new Response("local only")}}'}}},env:{DB:{type:'d1',id:'local-gate'}},exports:{}}}]});
try{
 const db=await mf.getD1Database('DB');await db.batch(JSON.parse(read('infra/poc/ddl-statements.json')).map(s=>db.prepare(s)));
 await db.batch(read('migrations/0003_operational_state.sql').split('\n').filter(s=>!s.trimStart().startsWith('--')).join('\n').split(';').map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)));
 const origin='https://atelier.invalid',release='a'.repeat(40),registry=JSON.parse(read('docs/design/telemetry-registry.json')),day=86400000;
 const fetch=createCloudflareAdapter({origin,current:{id:release,registry,contentSha256:registry.contentSha256}},{session:JSON.parse(read('docs/design/session-batch.json')),event:read('docs/design/event-insert.sql')});
 const env={DB:db,COLLECTION_ENABLED:'true',LEGAL_APPROVED:'true',COUNTRY_ALLOWLIST:'JP'};
 for(const k of Object.values(RATE_BINDINGS))env[k]={limit:async()=>({success:true})};
 const req=(path,body)=>Object.assign(new Request(origin+'/api/v1/'+path,{...(body?{method:'POST',body:JSON.stringify(body),headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'}}:{headers:{'CF-Connecting-IP':'192.0.2.1'}})}),{cf:{country:'JP'}});
 const count=async table=>(await db.prepare('SELECT count(*) AS n FROM '+table).first()).n;
 const total=async()=>(await db.prepare('SELECT total_registrations AS n FROM visitor_counter').first()).n;
 const state=()=>{const t=Date.now()-50;return {version:1,decisionAtMs:t,sample:{measuredAtMs:t,dbBytes:1,quota:{windowStartMs:Math.floor(t/day)*day,reads:1,writes:1,requests:1},maintenance:{archiveThroughDayMs:Math.floor((t+32400000)/day)*day-32400000-3*day,archiveBlocked:false,archiveFailures:0,sweepFailures:0,lastSweepAtMs:t,lastReceiptSweepAtMs:t,rawBacklog:false,receiptBacklog:false}},history:[{at:t,bytes:1}],projectedBytes:null,rawSince:null,receiptSince:null,warnings:[],currentStops:[],latchedReasons:[]}};
 const write=async s=>db.prepare('UPDATE telemetry_operational_state SET revision=revision+1,state_json=? WHERE id=1').bind(JSON.stringify(s)).run();
 const fresh=()=>({visitorId:randomUUID(),requestId:randomUUID(),createdAtMs:Date.now(),releaseId:release});
 assert.deepEqual(await (await fetch(req('eligibility'),env)).json(),{eligible:false});
 await write(state());
 assert.deepEqual(await (await fetch(req('eligibility'),env)).json(),{eligible:true});
 const v=fresh(),s=await fetch(req('sessions',v),env);assert.equal(s.status,200);const receipt=await s.json();assert.equal(receipt.totalRegistrations,1);
 const event={visitorId:v.visitorId,sessionId:receipt.sessionId,releaseId:release,events:[{type:'enter',eventId:randomUUID(),pageId:randomUUID()}]};
 assert.equal((await fetch(req('events',event),env)).status,200);assert.equal(await count('visitor_events'),1);
 // A committed stop after the monitor read but before the guarded batch
 // invalidates the exact revision. No visitor/counter/event mutation survives.
 const race=()=>{let changed=false;return {prepare:s=>db.prepare(s),async batch(stmts){if(stmts.length>1&&!changed){changed=true;const stop=state();stop.currentStops=['MANUAL_STOP'];stop.latchedReasons=['MANUAL_STOP'];await write(stop)}return db.batch(stmts)}}};
 env.DB=race();assert.equal((await fetch(req('sessions',fresh()),env)).status,503);assert.equal(await count('visitors'),1);assert.equal(await total(),1);
 env.DB=db;await write(state());env.DB=race();assert.equal((await fetch(req('events',{...event,events:[{...event.events[0],eventId:randomUUID(),pageId:randomUUID()}]}),env)).status,503);assert.equal(await count('visitor_events'),1);
 // Exact state change even without revision increment is refused (corruption).
 env.DB=db;await write(state());env.DB={prepare:s=>db.prepare(s),async batch(stmts){if(stmts.length>1)await db.prepare("UPDATE telemetry_operational_state SET state_json='{}'").run();return db.batch(stmts)}};
 assert.equal((await fetch(req('sessions',fresh()),env)).status,503);assert.equal(await total(),1);
 env.DB=db;await write(state());env.COLLECTION_ENABLED='false';assert.equal((await fetch(req('sessions',fresh()),env)).status,403);assert.equal(await total(),1);
 // DB clock expiry is evaluated independently of Worker clock. Use a valid
 // historical sample for the Worker but expired relative to actual DB time.
 env.COLLECTION_ENABLED='true';const old=state(),shift=16*60000,t=old.sample.measuredAtMs-shift;
 old.decisionAtMs=t;old.sample.measuredAtMs=t;old.history[0].at=t;old.sample.quota.windowStartMs=Math.floor(t/day)*day;old.sample.maintenance.archiveThroughDayMs=Math.floor((t+32400000)/day)*day-32400000-3*day;old.sample.maintenance.lastSweepAtMs=t;old.sample.maintenance.lastReceiptSweepAtMs=t;
 await write(old);
 const historical=createCloudflareAdapter({origin,current:{id:release,registry,contentSha256:registry.contentSha256}},{session:JSON.parse(read('docs/design/session-batch.json')),event:read('docs/design/event-insert.sql')},()=>t);
 const input={...fresh(),createdAtMs:t};
 assert.equal((await historical(req('sessions',input),env)).status,503);assert.equal(await total(),1);
 console.log('WRITE_GATE_D1_PASS normal / revision race / event rollback / same-revision corruption / kill switch / DB-clock expiry');
}finally{await mf.dispose()}
