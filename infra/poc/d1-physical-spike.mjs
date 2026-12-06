import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID,createHash} from 'node:crypto';
import {Miniflare} from 'miniflare';
const root=new URL('../../',import.meta.url);
const ddl=JSON.parse(readFileSync(new URL('infra/poc/ddl-statements.json',root)));
const session=JSON.parse(readFileSync(new URL('docs/design/session-batch.json',root)));
const event=readFileSync(new URL('docs/design/event-insert.sql',root),'utf8');
const uid=randomUUID,hash=x=>createHash('sha256').update(x).digest('hex');
const mf=new Miniflare({workers:[{config:{name:'local-telemetry',compatibilityDate:'2026-11-19',manifest:{mainModule:'index.js',modules:{'index.js':{type:'esm',contents:'export default {fetch(){return new Response("local-only")}}'}}},env:{DB:{type:'d1',id:'local-telemetry-design'}},exports:{}}}]});
try{
  const db=await mf.getD1Database('DB');
  await db.batch(ddl.map(s=>db.prepare(s)));
  const bind=(sql,args)=>db.prepare(sql).bind(...args.slice(0,Math.max(0,...[...sql.matchAll(/\?(\d+)/g)].map(x=>Number(x[1])))));
  const day=86400000,start=1000*day-32400000,end=start+day,cutoff=end+2*day;
  const key=hash(uid()),rid=uid(),now=start+1000;
  const open=async(k,r,t)=>db.batch(session.map(s=>bind(s,[k,r,t,uidCandidate,hash(k+r)])));
  let uidCandidate=uid();
  const reg=await open(key,rid,now);
  const row=reg.at(-1).results[0];
  assert.equal(row.total_registrations,1);assert.equal(row.session_id,uidCandidate);assert.equal(row.new_registration,1);
  const sid=row.session_id;
  uidCandidate=uid();
  assert.equal((await open(key,rid,now+100)).at(-1).results[0].session_id,sid);
  // Existing visitor and exact receipt retries cannot commit when counter is absent.
  await db.prepare('DELETE FROM visitor_counter WHERE id=1').run();
  await assert.rejects(open(key,rid,now+101));
  await assert.rejects(open(key,uid(),now+102));
  assert.equal((await db.prepare('SELECT last_activity_at_ms AS n FROM sessions').first()).n,now);
  assert.equal((await db.prepare('SELECT count(*) AS n FROM session_open_receipts').first()).n,1);
  await db.prepare('INSERT INTO visitor_counter VALUES(1,1)').run(); // synthetic test restoration only
  // Preserve the original one-visitor analytics fixture by testing counter
  // concurrency/snapshot/collision scenarios on an independent local binding later.
  assert.deepEqual((await open(key,rid,now+103)).at(-1).results[0],row);
  const make=(id=uid(),page=uid())=>[id,key,sid,'enter',now+1,'a'.repeat(40),page,null,null,null,null,null,null,null,null,null,hash(page)];
  const a=make(),b=[...a];b[0]=uid();
  const result=await db.batch([a,a,b,b].map(x=>db.prepare(event).bind(...x)));
  assert.deepEqual(result.map(x=>x.results.length),[1,0,0,0]);
  assert.equal((await db.prepare('SELECT count(*) AS n FROM visitor_events').first()).n,1);
  assert.equal((await db.prepare('SELECT count(*) AS n FROM event_aliases').first()).n,1);
  const fresh=make(),bad=[...fresh];bad[16]='f'.repeat(64);
  await assert.rejects(db.batch([fresh,bad].map(x=>db.prepare(event).bind(...x))));
  assert.equal((await db.prepare('SELECT count(*) AS n FROM visitor_events').first()).n,1);
  const many=await db.batch(Array.from({length:20},()=>db.prepare(event).bind(...make())));
  assert.equal(many.reduce((n,x)=>n+x.results.length,0),20);
  const sum=xs=>({queries:xs.length,rows_read:xs.reduce((n,x)=>n+(x.meta?.rows_read??0),0),rows_written:xs.reduce((n,x)=>n+(x.meta?.rows_written??0),0)});
  console.log('D1_LOCAL_META '+JSON.stringify({register:sum(reg),new20:sum(many),duplicateTrial:sum(result)}));
  console.log('D1 local binding batch/RETURNING/alias/rollback/20 events PASS');
  const analytics=readFileSync(new URL('docs/design/analytics.sql',root),'utf8');
  const registry=readFileSync(new URL('docs/design/telemetry-registry.json',root),'utf8');
  const ops=JSON.parse(readFileSync(new URL('docs/design/retention-batch.json',root)));
  const archive=(dayStart,reg)=>db.batch([
    db.prepare(ops.finalizeMarker).bind(dayStart,dayStart+3*day,dayStart+3*day,hash(reg)),
    db.prepare(ops.archiveInsertPrefix+analytics).bind(dayStart,dayStart+day,dayStart+3*day,reg)
  ]);
  // Retention cannot delete unarchived raw events.
  await db.prepare(ops.steps[1].sql).bind(end,100).run();
  assert.equal((await db.prepare('SELECT count(*) AS n FROM visitor_events').first()).n,21);
  await assert.rejects(archive(start,'{invalid'));
  assert.equal((await db.prepare('SELECT count(*) AS n FROM daily_metric_days').first()).n,0);
  const snap=await archive(start,registry);
  assert.equal((await db.prepare("SELECT value FROM daily_metrics WHERE metric='sessions'").first()).value,1);
  assert.equal((await db.prepare("SELECT value FROM daily_metrics WHERE metric='activity_events' AND dimension_id='enter'").first()).value,21);
  await assert.rejects(archive(start,registry));
  const removed=await db.batch(ops.steps.map(s=>db.prepare(s.sql).bind(end,100)));
  assert.equal((await db.prepare('SELECT count(*) AS n FROM visitor_events').first()).n,0);
  assert.equal((await db.prepare('SELECT count(*) AS n FROM event_aliases').first()).n,0);
  assert.equal((await db.prepare('SELECT count(*) AS n FROM visitors').first()).n,0);
  assert.equal((await db.prepare('SELECT total_registrations FROM visitor_counter').first()).total_registrations,1);
  assert.equal((await db.prepare("SELECT value FROM daily_metrics WHERE metric='sessions'").first()).value,1);
  console.log('D1_ANALYTICS_META '+JSON.stringify({archive:sum(snap),sweep:sum(removed)}));
  console.log('D1 local analytics/atomic archive/retention guard/cascade PASS');
  // After the archived cohort is removed, use fresh synthetic visitors.
  const ka=hash(uid()),kb=hash(uid()),ra=uid(),rb=uid(),time=cutoff+1000;
  uidCandidate=uid();const ca=uidCandidate;
  const a1=(await open(ka,ra,time)).at(-1).results[0];
  assert.deepEqual(a1,{session_id:ca,total_registrations:2,new_registration:1});
  uidCandidate=uid();const b1=(await open(kb,rb,time+1)).at(-1).results[0];
  assert.equal(b1.total_registrations,3);assert.equal(b1.new_registration,1);
  uidCandidate=uid();assert.deepEqual((await open(ka,ra,time+2)).at(-1).results[0],a1);
  uidCandidate=uid();const revisit=(await open(ka,uid(),time+3)).at(-1).results[0];
  assert.deepEqual(revisit,{session_id:ca,total_registrations:3,new_registration:0});
  uidCandidate=ca;await assert.rejects(open(ka,uid(),time+4));
  await db.prepare('DELETE FROM sessions WHERE session_id=?').bind(ca).run();
  await assert.rejects(open(ka,uid(),time+5));
  await assert.rejects(open(hash(uid()),uid(),time+5));
  assert.equal((await db.prepare('SELECT total_registrations FROM visitor_counter').first()).total_registrations,3);
  await db.prepare('UPDATE visitor_counter SET total_registrations=9007199254740991').run();
  uidCandidate=uid();await assert.rejects(open(hash(uid()),uid(),time+6));
  assert.equal((await db.prepare('SELECT count(*) AS n FROM visitors').first()).n,2);
  assert.equal((await db.prepare('SELECT total_registrations FROM visitor_counter').first()).total_registrations,9007199254740991);
  console.log('D1 local stable receipt snapshot/new-registration/collision/overflow rollback PASS');
}finally{await mf.dispose();}
