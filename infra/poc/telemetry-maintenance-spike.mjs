import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,randomUUID as uid} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {Miniflare} from 'miniflare';
import {rolldown} from 'rolldown';
const root=new URL('../../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');
const bundle=await rolldown({input:fileURLToPath(new URL('infra/poc/maintenance-audit-entry.ts',root)),platform:'node'});
let code;try{const out=await bundle.generate({format:'es'});assert.equal(out.output.length,1);code=out.output[0].code}finally{await bundle.close()}
const {createMaintenance,DAY_MS:day,jstDay,auditArchive}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const mf=new Miniflare({workers:[{config:{name:'local-maintenance',compatibilityDate:'2026-11-19',manifest:{mainModule:'index.js',modules:{'index.js':{type:'esm',contents:'export default {fetch(){return new Response("local only")}}'}}},env:{DB:{type:'d1',id:'local-maintenance'}},exports:{}}}]});
try{
 const db=await mf.getD1Database('DB');await db.batch(JSON.parse(read('infra/poc/ddl-statements.json')).map(s=>db.prepare(s)));
 const hash=s=>createHash('sha256').update(s).digest('hex'),registry=read('docs/design/telemetry-registry.json');
 const start=jstDay(Date.UTC(2025,0,1)),sql=read('docs/design/analytics.sql');
 let now=start+3*day,approved=false;
 const opts={db,analyticsSql:sql,registryJson:registry,registrySha256:hash(registry),now:()=>now,approved:()=>approved};
 const m=await createMaintenance(opts),q=async(s,...a)=>db.prepare(s).bind(...a).first(),n=async t=>(await q('SELECT count(*) AS n FROM '+t)).n;
 const total=async()=>(await q('SELECT total_registrations AS n FROM visitor_counter')).n;
 const reject=async(p,code)=>assert.rejects(p,e=>e.code===code);
 await reject(m.archive(start),'DISABLED');await reject(m.sweep(),'DISABLED');await reject(m.sweepReceipts(),'DISABLED');
 await reject(createMaintenance({...opts,registrySha256:'f'.repeat(64)}),'REGISTRY');
 const bad=JSON.parse(registry);bad.exhibits.push(bad.exhibits[0]);const badRaw=JSON.stringify(bad);await reject(createMaintenance({...opts,registryJson:badRaw,registrySha256:hash(badRaw)}),'REGISTRY');
 approved=true;
 const s=JSON.parse(read('docs/design/session-batch.json')),event=read('docs/design/event-insert.sql');
 async function seed(at,count,crossDay=false){
  const key=hash(uid()),rid=uid(),candidate=uid(),d=hash(rid),args=[key,rid,at,candidate,d];
  const r=await db.batch(s.map(sql=>db.prepare(sql).bind(...args.slice(0,Math.max(...[...sql.matchAll(/\?(\d+)/g)].map(m=>Number(m[1])))))));
  const sid=r.at(-1).results[0].session_id;
  const events=Array.from({length:count},()=>{const page=uid();return [uid(),key,sid,'enter',at+1+(crossDay?1000:0),'a'.repeat(40),page,null,null,null,null,null,null,null,null,null,hash(page)]});
  for(let i=0;i<events.length;i+=20)await db.batch(events.slice(i,i+20).map(x=>db.prepare(event).bind(...x)));
  if(events.length){const alias=[...events[0]];alias[0]=uid();await db.batch([db.prepare(event).bind(...alias)])}
  return {key,sid};
 }
 // Seed a normal cohort and a session just before midnight with next-day activity.
 await seed(start+1000,105);await seed(start+day-500,1,true);await seed(start+2*day+1000,1);
 assert.equal(await total(),3);assert.equal(await n('visitor_events'),107);assert.equal(await n('event_aliases'),3);
 await reject(m.archive(start+1),'DAY');await reject(m.archive(start+day),'DAY');
 await reject(m.sweep(101),'DAY');await reject(m.sweepReceipts(0),'DAY');
 assert.deepEqual(await m.archive(start),{day:start,status:'finalized'});
 assert.deepEqual(await m.archive(start),{day:start,status:'already-finalized'});
 assert.equal((await q("SELECT value FROM daily_metrics WHERE day_start_ms=? AND metric='sessions'",start)).value,2);
 assert.equal((await q("SELECT value FROM daily_metrics WHERE day_start_ms=? AND metric='activity_events' AND dimension_id='enter'",start)).value,105);
 const alternate=JSON.stringify(JSON.parse(registry)),other=await createMaintenance({...opts,registryJson:alternate,registrySha256:hash(alternate)});
 await reject(other.archive(start),'ARCHIVE_CONFLICT');
 // Force an aggregate SQL error; marker must roll back.
 now=start+4*day;const broken=await createMaintenance({...opts,analyticsSql:'SELECT bad_column FROM no_such_table'});
 await reject(broken.archive(start+day),'DB_UNAVAILABLE');assert.equal(await n('daily_metric_days'),1);
 assert.deepEqual(await m.archive(start+day),{day:start+day,status:'finalized'});
 assert.equal((await q("SELECT value FROM daily_metrics WHERE day_start_ms=? AND metric='activity_events' AND dimension_id='enter'",start+day)).value,1);
 // Missing archive blocks raw sweep; no marker invented from expired data.
 now=start+5*day;assert.deepEqual(await m.archive(start+2*day),{day:start+2*day,status:'finalized'});
 const saved=(await db.prepare('SELECT * FROM daily_metrics WHERE day_start_ms=?').bind(start+2*day).all()).results;
 // Synthetic corruption only: remove a complete marker and its metrics from the test DB.
 // Never do this to repair an operational archive.
 await db.batch([db.prepare('DELETE FROM daily_metrics WHERE day_start_ms=?').bind(start+2*day),db.prepare('DELETE FROM daily_metric_days WHERE day_start_ms=?').bind(start+2*day)]);
 now=start+368*day;const blocked=await m.sweep();
 assert.equal(blocked.archiveBlocked,true);assert.equal(blocked.stopRequired,true);assert.equal(await n('visitor_events'),107);
 await reject(m.archive(start+2*day),'RAW_INCOMPLETE');
 assert.deepEqual(await m.sweepReceipts(2),{removed:2});assert.equal(await n('session_open_receipts'),1);
 assert.deepEqual(await m.sweepReceipts(),{removed:1});
 // Restore the exact previously captured synthetic snapshot, not a backdated raw recalculation.
 await db.prepare('INSERT INTO daily_metric_days VALUES(?,?,?,?)').bind(start+2*day,start+5*day,start+5*day,hash(registry)).run();
 for(let i=0;i<saved.length;i+=50)await db.batch(saved.slice(i,i+50).map(r=>db.prepare('INSERT INTO daily_metrics VALUES(?,?,?,?,?,?)').bind(r.day_start_ms,r.metric,r.dimension_id,r.subdimension_id,r.value,r.denominator)));
 // Partial marker is also blocked.
 const key=saved.find(r=>r.metric==='sessions'&&r.dimension_id==='');
 await db.prepare("DELETE FROM daily_metrics WHERE day_start_ms=? AND metric='sessions'").bind(start+2*day).run();
 assert.equal((await m.sweep()).archiveBlocked,true);assert.equal(await n('visitor_events'),107);
 await db.prepare('INSERT INTO daily_metrics VALUES(?,?,?,?,?,?)').bind(key.day_start_ms,key.metric,key.dimension_id,key.subdimension_id,key.value,key.denominator).run();
 const days=[0,1,2].map(i=>({day:start+i*day,registryJson:registry,sha:hash(registry)}));
 const audit=await auditArchive(db,days,now);assert.equal(audit.days,3);
 await assert.rejects(auditArchive(db,[days[0],days[2]],now));
 await assert.rejects(auditArchive(db,[{...days[0],sha:'f'.repeat(64)}],now));
 // A missing non-sessions metric previously passed the basic marker check.
 const savedView=saved.find(r=>r.metric==='exhibit_views');
 await db.prepare('DELETE FROM daily_metrics WHERE day_start_ms=? AND metric=? AND dimension_id=? AND subdimension_id=?').bind(savedView.day_start_ms,savedView.metric,savedView.dimension_id,savedView.subdimension_id).run();
 await assert.rejects(auditArchive(db,days,now));
 await db.prepare('INSERT INTO daily_metrics VALUES(?,?,?,?,?,?)').bind(savedView.day_start_ms,savedView.metric,savedView.dimension_id,savedView.subdimension_id,savedView.value,savedView.denominator).run();
 assert.deepEqual(await auditArchive(db,days,now),audit);
 const one=await m.sweep();assert.equal(one.archiveBlocked,false);assert.equal(one.removed.events,100);assert.equal(one.backlog.events,true);
 assert.equal(await n('visitor_events'),7);assert.equal(await total(),3);
 const two=await m.sweep();assert.equal(two.removed.events,7);assert.equal(two.backlog.events,false);assert.equal(await n('visitor_events'),0);assert.equal(await n('event_aliases'),0);assert.equal(await n('sessions'),0);assert.equal(await n('visitors'),0);assert.equal(await total(),3);
 assert.deepEqual((await m.sweep()).removed,{receipts:0,events:0,sessions:0,visitors:0});
 assert.equal((await q("SELECT value FROM daily_metrics WHERE day_start_ms=? AND metric='sessions'",start)).value,2);
 assert.deepEqual(await auditArchive(db,days,now),audit);
 console.log('ARCHIVE_AUDIT_PASS '+JSON.stringify(audit));
 now--;await reject(m.sweep(),'CLOCK');approved=false;await reject(m.sweep(),'DISABLED');
 console.log('MAINTENANCE_PASS '+JSON.stringify({archiveDays:await n('daily_metric_days'),rawEventsDeleted:107,firstSweep:one.removed,secondSweep:two.removed,counter:await total(),blocked:true,rollback:true}));
}finally{await mf.dispose()}
