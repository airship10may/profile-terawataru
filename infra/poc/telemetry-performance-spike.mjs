// Local D1 rows_read / rows_written, no Cloudflare account requests.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,randomUUID as uid} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {Miniflare} from 'miniflare';
import {rolldown} from 'rolldown';
const root=new URL('../../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');
const bundle=await rolldown({input:fileURLToPath(new URL('infra/telemetry/scheduler.ts',root)),platform:'node'});
let code;try{const out=await bundle.generate({format:'es'});code=out.output[0].code}finally{await bundle.close()}
const {createScheduler,CRON}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const mf=new Miniflare({workers:[{config:{name:'local-performance',compatibilityDate:'2026-11-19',manifest:{mainModule:'index.js',modules:{'index.js':{type:'esm',contents:'export default {fetch(){return new Response("local only")}}'}}},env:{DB:{type:'d1',id:'local-performance'}},exports:{}}}]});
try{
 const db=await mf.getD1Database('DB');await db.batch(JSON.parse(read('infra/poc/ddl-statements.json')).map(s=>db.prepare(s)));
 for(const path of ['migrations/0003_operational_state.sql','migrations/0004_scheduler_state.sql'])await db.batch(read(path).split('\n').filter(s=>!s.trimStart().startsWith('--')).join('\n').split(';').map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)));
 const day=86400000,jst=t=>Math.floor((t+32400000)/day)*day-32400000,start=jst(Date.UTC(2026,0,1)),hash=s=>createHash('sha256').update(s).digest('hex'),registry=read('docs/design/telemetry-registry.json'),sql=read('docs/design/analytics.sql'),ops=JSON.parse(read('docs/design/retention-batch.json')),session=JSON.parse(read('docs/design/session-batch.json')),event=read('docs/design/event-insert.sql');
 const sum=rs=>({queries:rs.length,reads:rs.reduce((n,r)=>n+(r.meta?.rows_read??0),0),writes:rs.reduce((n,r)=>n+(r.meta?.rows_written??0),0)});
 const metric=(a,b)=>({queries:a.queries+b.queries,reads:a.reads+b.reads,writes:a.writes+b.writes});
 const zero=()=>({queries:0,reads:0,writes:0});
 let now=start+3*day+32400000,active=zero();
 const metered={prepare:s=>db.prepare(s),async batch(ss){const r=await db.batch(ss);active=metric(active,sum(r));return r}};
 const scheduler=createScheduler({db:metered,now:()=>now,approved:()=>true,analyticsSql:sql,registryJson:registry,registrySha256:hash(registry),usage:async()=>({capacity:{scope:'exact-db',observedAtMs:now,bytes:1},quota:{scope:'complete-account',quality:'verified-upper-bound',throughMs:now,windowStartMs:Math.floor(now/day)*day,reads:1,writes:1,requests:1}})});
 await scheduler.bootstrap(start,true);
 // 31 days at 50 sessions/day, 20 canonical events + one semantic alias.
 // Seed locally only. SQL transactions stay within the normal per-batch limit.
 let register,events,alias;
 const bind=(s,a)=>a.slice(0,Math.max(...[...s.matchAll(/\?(\d+)/g)].map(m=>+m[1])));
 for(let i=0;i<1550;i++){
  const at=start+Math.floor(i/50)*day+(i%50)*60000+1000,key=hash(uid()),rid=uid(),sid=uid(),args=[key,rid,at,sid,hash(rid)];
  const r=await db.batch(session.map(s=>db.prepare(s).bind(...bind(s,args))));register=sum(r);
  const page=uid(),es=[];
  const add=(type,offset,ex=null,view=null,detail=null,sec=null,link=null,source=null,origin=null,duration=null,capped=null)=>{const v=[uid(),key,sid,type,at+offset,'a'.repeat(40),page,ex,view,detail,sec,link,source,origin,duration,capped,hash(uid())];es.push(v)};
  add('enter',1);
  for(const [ex,sec] of [['exhibit-03','exhibit-03-running-record'],['exhibit-04','exhibit-04-recommended-articles'],['exhibit-05','exhibit-05-aloha-shirt'],['exhibit-07','exhibit-07-favorites']]){
   const v=uid(),d=uid();add('exhibit_view',2,ex,v,null,null,null,null,'selected');add('detail_open',3,ex,v,d);add('section_open',4,ex,v,d,sec);add('exhibit_duration',5,ex,v,null,null,null,null,null,18000,0);
  }
  for(let j=0;j<3;j++)add('link_click',6,null,null,null,null,'common-note','common');
  assert.equal(es.length,20);
  events=sum(await db.batch(es.map(e=>db.prepare(event).bind(...e))));
  const a=[...es[0]];a[0]=uid();alias=sum(await db.batch([db.prepare(event).bind(...a)]));
  if(i%50===49)await db.prepare('DELETE FROM session_open_receipts WHERE received_at_ms<?').bind(at-300000).run();
 }
 const report=async days=>{const t=performance.now(),r=await db.batch([db.prepare(sql).bind(start,start+days*day,start+(days+2)*day,registry)]);assert.equal(r[0].results.find(x=>x.metric==='sessions').val,50*days);return {...sum(r),wallMs:Math.round(performance.now()-t),metrics:r[0].results.length}};
 // D1 result column names come from SELECT aliases in combined CTEs.
 const daily=await report(1),monthly=await report(31);
 active=zero();const first=await scheduler.run({cron:CRON,scheduledTime:now});assert.equal(first.status,'completed');const tickArchiveRaw=active;
 now+=300000;active=zero();await scheduler.run({cron:CRON,scheduledTime:now});const tickNormal=active;
 // Guarded session + batch: 1 monitor read and 1 transaction guard per POST.
 const perSession={queries:register.queries+events.queries+alias.queries+7,reads:register.reads+events.reads+alias.reads+7,writes:register.writes+events.writes+alias.writes};
 const estimate={reads:50*perSession.reads+287*tickNormal.reads+tickArchiveRaw.reads+monthly.reads,writes:50*perSession.writes+287*tickNormal.writes+tickArchiveRaw.writes+monthly.writes,requests:50*4+288};
 console.log('SET07_D1_PERFORMANCE '+JSON.stringify({sessions:1550,events:31000,aliases:1550,register,eventsBatch:events,alias,perSession,daily,monthly,tickArchiveRaw,tickNormal,estimate,notes:'local metadata, synthetic 50/day; no edge CPU or shared-account quota guarantee; one monthly report/day for stress'}));
 assert.ok(tickArchiveRaw.queries<=50&&tickNormal.queries<=50);
 // Scale to the full retained year using synthetic bulk INSERTs through the
 // same physical tables/triggers (not a benchmark of the registration API).
 // Each day has the same 50x20 event mix and one alias per session.
 const bulk=(table,columns,rows)=>db.prepare("INSERT INTO "+table+"("+columns.join(",")+") SELECT "+columns.map((_,i)=>"json_extract(value,'$["+i+"]')").join(",")+" FROM json_each(?1)").bind(JSON.stringify(rows));
 const exs=[['exhibit-03','exhibit-03-running-record'],['exhibit-04','exhibit-04-recommended-articles'],['exhibit-05','exhibit-05-aloha-shirt'],['exhibit-07','exhibit-07-favorites']];
 for(let dayIndex=31;dayIndex<365;dayIndex++){
  const visitors=[],sessions=[],ev=[],aliases=[];
  for(let i=0;i<50;i++){
   const at=start+dayIndex*day+i*60000+1000,key=hash(uid()),sid=uid(),page=uid();
   visitors.push([key,at,at,sid,sid]);sessions.push([sid,key,at,at,'first']);
   const add=(type,offset,ex=null,view=null,detail=null,sec=null,link=null,source=null,origin=null,duration=null,capped=null)=>{const row=[uid(),sid,type,at+offset,'a'.repeat(40),page,ex,view,detail,sec,link,source,origin,duration,capped,hash(uid())];ev.push(row);return row};
   const e=add('enter',1);aliases.push([uid(),e[0],e[15]]);
   for(const [ex,sec] of exs){const v=uid(),d=uid();add('exhibit_view',2,ex,v,null,null,null,null,'selected');add('detail_open',3,ex,v,d);add('section_open',4,ex,v,d,sec);add('exhibit_duration',5,ex,v,null,null,null,null,null,18000,0)}
   for(let j=0;j<3;j++)add('link_click',6,null,null,null,null,'common-note','common');
  }
  await db.batch([
   bulk('visitors',['visitor_key','first_seen_at_ms','last_seen_at_ms','first_session_id','current_session_id'],visitors),
   bulk('sessions',['session_id','visitor_key','started_at_ms','last_activity_at_ms','visit_kind'],sessions),
   ...Array.from({length:10},(_,i)=>bulk('visitor_events',['event_id','session_id','event_type','received_at_ms','release_id','page_id','exhibit_id','view_id','detail_id','section_id','link_id','link_source','display_origin','duration_ms','duration_capped','payload_digest'],ev.slice(i*100,i*100+100))),
   bulk('event_aliases',['event_id','canonical_event_id','payload_digest'],aliases)
  ]);
 }
 const count=async table=>(await db.prepare('SELECT count(*) AS n FROM '+table).first()).n;
 assert.equal(await count('sessions'),18250);assert.equal(await count('visitor_events'),365000);assert.equal(await count('event_aliases'),18250);
 const reportAt=async (offset,days)=>{const t=performance.now(),a=start+offset*day,r=await db.batch([db.prepare(sql).bind(a,a+days*day,a+(days+2)*day,registry)]);assert.equal(r[0].results.find(x=>x.metric==='sessions').val,50*days);return {...sum(r),wallMs:Math.round(performance.now()-t),metrics:r[0].results.length}};
 const fullDaily=await reportAt(363,1),fullMonthly=await reportAt(334,31);
 // Actual expired-row sweep, not the empty initial sweep: first day is
 // already archived by the scheduler. Only that day is beyond cutoff.
 const sweep=await db.batch(ops.steps.map((s,i)=>db.prepare(s.sql).bind(i===0?start+366*day-300000:start+day,100)));
 assert.equal(await count('visitor_events'),364900);
 console.log('SET07_FULL_YEAR '+JSON.stringify({sessions:18250,events:365000,aliases:18250,daily:fullDaily,monthly:fullMonthly,sweep100:sum(sweep),note:'bulk synthetic rows through DDL triggers; local rows metadata only, not edge CPU or actual account usage'}));

}finally{await mf.dispose()}
