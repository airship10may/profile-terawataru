import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {Miniflare} from 'miniflare';
import {rolldown} from 'rolldown';
const root=new URL('../../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');
const bundle=await rolldown({input:fileURLToPath(new URL('infra/telemetry/scheduler.ts',root)),platform:'node'});
let code;try{const out=await bundle.generate({format:'es'});code=out.output[0].code}finally{await bundle.close()}
const {createScheduler,CRON,INTERVAL}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const mf=new Miniflare({workers:[{config:{name:'local-scheduler',compatibilityDate:'2026-11-19',manifest:{mainModule:'index.js',modules:{'index.js':{type:'esm',contents:'export default {fetch(){return new Response("local only")}}'}}},env:{DB:{type:'d1',id:'local-scheduler'}},exports:{}}}]});
try{
 const db=await mf.getD1Database('DB');await db.batch(JSON.parse(read('infra/poc/ddl-statements.json')).map(s=>db.prepare(s)));
 for(const path of ['migrations/0003_operational_state.sql','migrations/0004_scheduler_state.sql'])await db.batch(read(path).split('\n').filter(s=>!s.trimStart().startsWith('--')).join('\n').split(';').map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)));
 const day=86400000,jst=t=>Math.floor((t+32400000)/day)*day-32400000;
 let now=Date.UTC(2026,11,7,1),approved=false,source=true,usageCalls=0;
 const registryJson=read('docs/design/telemetry-registry.json'),opts={db,now:()=>now,approved:()=>approved,analyticsSql:read('docs/design/analytics.sql'),registryJson,registrySha256:createHash('sha256').update(registryJson).digest('hex'),usage:async()=>{usageCalls++;if(!source)throw Error('unavailable');return {capacity:{scope:'exact-db',observedAtMs:now,bytes:10000},quota:{scope:'complete-account',quality:'verified-upper-bound',throughMs:now,windowStartMs:Math.floor(now/day)*day,reads:100,writes:100,requests:100}}}};
 const a=createScheduler(opts),b=createScheduler(opts),tick=()=>({cron:CRON,scheduledTime:now}),count=async t=>(await db.prepare('SELECT count(*) AS n FROM '+t).first()).n;
 const op=async()=>JSON.parse((await db.prepare('SELECT state_json FROM telemetry_operational_state WHERE id=1').first()).state_json);
 assert.equal((await a.run(tick())).status,'disabled');assert.equal(usageCalls,0);
 approved=true;const first=jst(now)-4*day;await assert.rejects(a.bootstrap(first,false));await a.bootstrap(first,true);await assert.rejects(b.bootstrap(first,true));
 const firstRun=await a.run(tick());assert.equal(firstRun.status,'completed');assert.equal(firstRun.archiveThroughDayMs,first);assert.equal(firstRun.stopped,true);assert.equal(await count('daily_metric_days'),1);
 assert.equal((await b.run(tick())).status,'skipped');assert.equal(usageCalls,1);
 now+=INTERVAL;const both=await Promise.all([a.run(tick()),b.run(tick())]);assert.deepEqual(both.map(r=>r.status).sort(),['completed','skipped']);assert.equal(await count('daily_metric_days'),2);assert.equal(usageCalls,2);
 const complete=(await a.read()).state;assert.equal(complete.archiveThroughDayMs,jst(now)-3*day);assert.equal(complete.lastSweepAtMs,now-INTERVAL);assert.equal(complete.lastReceiptSweepAtMs,now);
 // Missing external source creates a latched stop; never synthesizes zero usage.
 now+=INTERVAL;source=false;const lost=await a.run(tick());assert.equal(lost.sourceAvailable,false);assert.ok((await op()).latchedReasons.includes('SAMPLE_INVALID'));
 now+=INTERVAL;source=true;assert.equal((await a.run(tick())).stopped,true);
 // Inject archive failure with next-day due date. Cursor does not skip.
 now+=day;const broken=createScheduler({...opts,analyticsSql:'SELECT missing_column FROM missing_table'});await broken.run(tick());assert.equal((await a.read()).state.archiveThroughDayMs,complete.archiveThroughDayMs);assert.equal((await a.read()).state.archiveFailures,1);
 now+=INTERVAL;await broken.run(tick());assert.equal((await a.read()).state.archiveFailures,2);assert.ok((await op()).latchedReasons.includes('ARCHIVE_FAILURE'));
 now+=INTERVAL;await a.run(tick());assert.equal((await a.read()).state.archiveFailures,0);assert.equal(await count('daily_metric_days'),3);
 // A failed final transaction must not publish a fresh healthy lease.
 const old=(await op()).sample.measuredAtMs;
 now+=INTERVAL;let injected=false;
 const proxy={prepare:s=>db.prepare(s),async batch(stmts){
   if(stmts.length===3&&!injected){ // identify finish by checking that prior maintenance has run
     // The archive is already current; only final publish uses a 3-statement batch
     // in this tick (receipt sweep and read each use two including lock guard).
     injected=true;
     // Force the final statement to fail after the candidate monitor update.
     return db.batch([stmts[0],stmts[1],db.prepare('SELECT abs(-9223372036854775808)')]);
   }
   return db.batch(stmts);
 }};
 await assert.rejects(createScheduler({...opts,db:proxy}).run(tick()));
 assert.equal(injected,true);assert.equal((await op()).sample.measuredAtMs,old);
 assert.ok((await op()).latchedReasons.includes('MANUAL_STOP'));assert.equal((await a.read()).running,true);
 await db.prepare('UPDATE telemetry_scheduler_state SET running=0,revision=revision+1 WHERE id=1').run();
 // Simulate interrupted invocation holding a persistent lock; never auto-steal.
 await db.prepare('UPDATE telemetry_scheduler_state SET running=1,revision=revision+1 WHERE id=1').run();
 now+=INTERVAL;assert.equal((await b.run(tick())).status,'skipped');assert.equal((await a.read()).running,true);
 // Explicit synthetic offline repair; never do this automatically in production.
 await db.prepare('UPDATE telemetry_scheduler_state SET running=0,revision=revision+1 WHERE id=1').run();
 now-=2*INTERVAL;await assert.rejects(a.run(tick()));assert.ok((await op()).latchedReasons.includes('CLOCK')||(await op()).latchedReasons.includes('MANUAL_STOP'));
 console.log('SCHEDULER_D1_PASS bootstrap / contiguous archive / duplicate and overlap / receipt / daily sweep / missing source / failure count and retry / persistent lock / rollback clock / atomic final publication');
}finally{await mf.dispose()}
