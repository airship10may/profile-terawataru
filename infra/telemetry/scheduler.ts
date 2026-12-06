import {createMaintenance,jstDay,DAY_MS} from './maintenance';
import {createMonitorStore} from './monitor-store';
import {MONITOR,observe,type Sample,type MonitorState} from './monitor';
import type {D1Binding,D1Statement,D1Result} from './d1-repository';
import contract from '../../docs/design/telemetry-contract.json';
export const CRON='*/5 * * * *',INTERVAL=300000;
const MAX=Number.MAX_SAFE_INTEGER;
const READ='SELECT revision,running,state_json FROM telemetry_scheduler_state WHERE id=1';
const GUARD="SELECT CASE WHEN EXISTS(SELECT 1 FROM telemetry_scheduler_state WHERE id=1 AND revision=?1 AND running=1) THEN 1 ELSE abs(-9223372036854775808) END AS permitted";
const BOOT="INSERT INTO telemetry_scheduler_state(id,revision,running,state_json) SELECT 1,0,0,?1 WHERE NOT EXISTS(SELECT 1 FROM telemetry_scheduler_state) AND NOT EXISTS(SELECT 1 FROM visitors) AND NOT EXISTS(SELECT 1 FROM sessions) AND NOT EXISTS(SELECT 1 FROM visitor_events) AND NOT EXISTS(SELECT 1 FROM daily_metric_days) AND NOT EXISTS(SELECT 1 FROM daily_metrics) AND EXISTS(SELECT 1 FROM visitor_counter WHERE id=1 AND total_registrations=0) AND EXISTS(SELECT 1 FROM telemetry_operational_state WHERE id=1 AND revision=0) RETURNING revision";
const safe=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const exact=(x:unknown,keys:string[]):x is Record<string,unknown>=>obj(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const fail=():never=>{throw Error('SCHEDULER_UNAVAILABLE')};
export interface SchedulerState{
 firstDayMs:number;archiveThroughDayMs:number;lastTickMs:number;lastNowMs:number;
 archiveFailures:number;sweepFailures:number;lastSweepAtMs:number;lastReceiptSweepAtMs:number;
 archiveBlocked:boolean;rawBacklog:boolean;receiptBacklog:boolean;
}
const stateKeys=['firstDayMs','archiveThroughDayMs','lastTickMs','lastNowMs','archiveFailures','sweepFailures','lastSweepAtMs','lastReceiptSweepAtMs','archiveBlocked','rawBacklog','receiptBacklog'];
function decode(x:unknown):SchedulerState{
 if(!exact(x,stateKeys)||!stateKeys.slice(0,8).every(k=>safe(x[k]))||!stateKeys.slice(8).every(k=>typeof x[k]==='boolean'))return fail();
 const s=x as unknown as SchedulerState;
 if(s.firstDayMs<DAY_MS||jstDay(s.firstDayMs)!==s.firstDayMs||jstDay(s.archiveThroughDayMs)!==s.archiveThroughDayMs||s.archiveThroughDayMs<s.firstDayMs-DAY_MS||s.archiveThroughDayMs>jstDay(s.lastNowMs)-3*DAY_MS||s.lastTickMs%INTERVAL!==0||s.lastTickMs>s.lastNowMs||s.lastSweepAtMs>s.lastNowMs||s.lastReceiptSweepAtMs>s.lastNowMs)return fail();
 return {...s};
}
type Stored={revision:number;running:boolean;state:SchedulerState};
async function batch(db:D1Binding,ss:D1Statement[]):Promise<D1Result[]>{
 const r=await db.batch(ss);if(r.length!==ss.length||r.some(x=>x.success!==true||!Array.isArray(x.results)))return fail();return r;
}
function one(r:D1Result){if(r.results.length!==1||!obj(r.results[0]))return fail();return r.results[0]}
function flag(x:unknown){if(x!==0&&x!==1)return fail();return x===1}
function clock(now:()=>number){const t=now();if(!safe(t)||t<366*DAY_MS||t>MAX-4*DAY_MS)return fail();return t}
export function createSchedulerStore(db:D1Binding,now:()=>number){
 async function read():Promise<Stored>{
  const r=one((await batch(db,[db.prepare(READ)]))[0]!);
  if(!safe(r.revision)||typeof r.state_json!=='string'||r.state_json.length>4096)return fail();
  return {revision:r.revision,running:flag(r.running),state:decode(JSON.parse(r.state_json))};
 }
 return {
  read,
  async bootstrap(firstDayMs:number,approved:boolean){
   const t=clock(now);
   if(approved!==true||!safe(firstDayMs)||jstDay(firstDayMs)!==firstDayMs||firstDayMs>jstDay(t)-3*DAY_MS||firstDayMs<t-365*DAY_MS)return fail();
   const s=decode({firstDayMs,archiveThroughDayMs:firstDayMs-DAY_MS,lastTickMs:0,lastNowMs:t,archiveFailures:0,sweepFailures:0,lastSweepAtMs:0,lastReceiptSweepAtMs:0,archiveBlocked:false,rawBacklog:false,receiptBacklog:false});
   if(one((await batch(db,[db.prepare(BOOT).bind(JSON.stringify(s))]))[0]!).revision!==0)return fail();
   return s;
  },
  async acquire(tick:number){
   const t=clock(now),p=await read();
   if(t<p.state.lastNowMs)return fail();
   if(!safe(tick)||tick%INTERVAL!==0||tick>t||t-tick>=INTERVAL||tick<=p.state.lastTickMs||p.running)return null;
   const s=decode({...p.state,lastTickMs:tick,lastNowMs:t});
   const r=(await batch(db,[db.prepare('UPDATE telemetry_scheduler_state SET running=1,revision=revision+1,state_json=?1 WHERE id=1 AND revision=?2 AND running=0 AND revision<9007199254740990 RETURNING revision').bind(JSON.stringify(s),p.revision)]))[0]!;
   if(!r.results.length)return null;
   if(one(r).revision!==p.revision+1)return fail();
   return {revision:p.revision+1,state:s};
  },
  guarded(revision:number):D1Binding{
   return {prepare:s=>db.prepare(s),async batch(ss){
    const r=await batch(db,[db.prepare(GUARD).bind(revision),...ss]);
    if(one(r[0]!).permitted!==1)return fail();
    return r.slice(1);
   }};
  },
  async finish(revision:number,s:SchedulerState,prior:{revision:number;serialized:string},decision:MonitorState){
   const t=clock(now);if(t<s.lastNowMs||t<decision.decisionAtMs||prior.revision>=MAX||revision>=MAX)return fail();
   const next=decode({...s,lastNowMs:t}),serialized=JSON.stringify(decision);
   if(serialized.length>16384)return fail();
   // Both compare-and-swap predicates are evaluated inside the transaction.
   // A competing stop, interrupted lock or failed update must never publish a fresh lease.
   const guard="SELECT CASE WHEN EXISTS(SELECT 1 FROM telemetry_scheduler_state WHERE id=1 AND revision=?1 AND running=1) AND EXISTS(SELECT 1 FROM telemetry_operational_state WHERE id=1 AND revision=?2 AND state_json=?3) THEN 1 ELSE abs(-9223372036854775808) END AS permitted";
   const r=await batch(db,[
    db.prepare(guard).bind(revision,prior.revision,prior.serialized),
    db.prepare('UPDATE telemetry_operational_state SET revision=revision+1,state_json=?1 WHERE id=1 AND revision=?2 RETURNING revision').bind(serialized,prior.revision),
    db.prepare('UPDATE telemetry_scheduler_state SET running=0,revision=revision+1,state_json=?1 WHERE id=1 AND revision=?2 AND running=1 RETURNING revision').bind(JSON.stringify(next),revision)
   ]);
   if(one(r[0]!).permitted!==1||one(r[1]!).revision!==prior.revision+1||one(r[2]!).revision!==revision+1)return fail();
  }
 };
}
// Source contract: trusted internal collector, complete account quota upper bounds,
// exact target DB size and explicit source watermarks. Never accept sampled estimates
// as exact limits. This module does not fetch or invent external account metrics.
export interface UsageEvidence{
 capacity:{scope:'exact-db';observedAtMs:number;bytes:number};
 quota:{scope:'complete-account';quality:'verified-upper-bound';throughMs:number;windowStartMs:number;reads:number;writes:number;requests:number};
}
export type UsageSource=(signal:AbortSignal)=>Promise<unknown>;
export function usageSample(e:unknown,s:SchedulerState,now:number):Sample|null{
 if(!exact(e,['capacity','quota']))return null;
 const c=e.capacity,q=e.quota;
 if(!exact(c,['scope','observedAtMs','bytes'])||c.scope!=='exact-db'||!safe(c.observedAtMs)||!safe(c.bytes))return null;
 if(!exact(q,['scope','quality','throughMs','windowStartMs','reads','writes','requests'])||q.scope!=='complete-account'||q.quality!=='verified-upper-bound'||!safe(q.throughMs)||!safe(q.windowStartMs)||!safe(q.reads)||!safe(q.writes)||!safe(q.requests))return null;
 if(!safe(now)||c.observedAtMs>now||q.throughMs>now||q.windowStartMs!==Math.floor(now/DAY_MS)*DAY_MS||q.throughMs<q.windowStartMs||c.observedAtMs<q.windowStartMs)return null;
 const at=Math.min(c.observedAtMs,q.throughMs);
 if(now-at>MONITOR.maxAgeMs)return null;
 // Conservative lower bounds for maintenance freshness; source lag never
 // extends the lease. The current blocked/failure/backlog facts are preserved.
 return {measuredAtMs:at,dbBytes:c.bytes,quota:{windowStartMs:q.windowStartMs,reads:q.reads,writes:q.writes,requests:q.requests},
 maintenance:{archiveThroughDayMs:Math.min(s.archiveThroughDayMs,jstDay(at)-3*DAY_MS),archiveBlocked:s.archiveBlocked,archiveFailures:s.archiveFailures,sweepFailures:s.sweepFailures,lastSweepAtMs:Math.min(s.lastSweepAtMs,at),lastReceiptSweepAtMs:Math.min(s.lastReceiptSweepAtMs,at),rawBacklog:s.rawBacklog,receiptBacklog:s.receiptBacklog}};
}
async function getUsage(source:UsageSource|undefined){
 if(!source)return null;
 const abort=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
 try{return await Promise.race([source(abort.signal),new Promise<null>(resolve=>{timer=setTimeout(()=>{abort.abort();resolve(null)},5000)})])}
 catch{return null}finally{clearTimeout(timer);abort.abort()}
}
export interface SchedulerOptions{
 db:D1Binding;now:()=>number;approved:()=>boolean;analyticsSql:string;registryJson:string;registrySha256:string;usage?:UsageSource;
}
export function createScheduler(o:SchedulerOptions){
 const store=createSchedulerStore(o.db,o.now),monitor=createMonitorStore(o.db,o.now);
 const stop=async()=>{try{await monitor.stop();return true}catch{return false}};
 async function run(event:{cron:string;scheduledTime:number}){
  if(event.cron!==CRON)return {status:'ignored' as const};
  if(o.approved()!==true)return {status:'disabled' as const};
  let lock:Awaited<ReturnType<typeof store.acquire>>;
  try{lock=await store.acquire(event.scheduledTime)}catch{await stop();throw Error('SCHEDULER_UNAVAILABLE')}
  if(!lock)return {status:'skipped' as const};
  const s={...lock.state},db=store.guarded(lock.revision);
  const checkedNow=()=>{const t=clock(o.now);if(t<s.lastNowMs)return fail();s.lastNowMs=t;return t};
  try{
   const m=await createMaintenance({...o,db,now:checkedNow});
   const due=jstDay(checkedNow())-3*DAY_MS;
   // At most one archive per invocation, always contiguous. Retry idempotently
   // after operator recovery; never jump the cursor over a failed day.
   if(s.archiveThroughDayMs<due){
    try{const day=s.archiveThroughDayMs+DAY_MS;await m.archive(day);s.archiveThroughDayMs=day;s.archiveFailures=0}
    catch{s.archiveFailures=Math.min(MAX,s.archiveFailures+1)}
   }
   let failed=false,rawAttempted=false;
   try{
    await m.sweepReceipts();s.lastReceiptSweepAtMs=checkedNow();
    const row=one((await batch(db,[db.prepare('SELECT EXISTS(SELECT 1 FROM session_open_receipts WHERE received_at_ms<?1) AS pending').bind(s.lastReceiptSweepAtMs-contract.limits.receiptRetentionMs)]))[0]!);
    s.receiptBacklog=flag(row.pending);
   }catch{failed=true}
   if(checkedNow()-s.lastSweepAtMs>=DAY_MS||s.rawBacklog||s.archiveBlocked||s.sweepFailures>0){
    rawAttempted=true;
    try{
     const r=await m.sweep();s.archiveBlocked=r.archiveBlocked;
     s.rawBacklog=r.backlog.events||r.backlog.sessions||r.backlog.visitors;
     s.receiptBacklog=r.backlog.receipts;
     if(!r.archiveBlocked)s.lastSweepAtMs=checkedNow();
     else if(!await stop())throw Error('STOP_UNAVAILABLE');
    }catch{failed=true}
   }
   if(failed)s.sweepFailures=Math.min(MAX,s.sweepFailures+1);
   else if(rawAttempted||s.sweepFailures===0)s.sweepFailures=0;
   // No valid usage evidence => latch SAMPLE_INVALID. A source cannot resume.
   const evidence=await getUsage(o.usage),at=checkedNow();
   if(o.approved()!==true)throw Error('SCHEDULER_DISABLED');
   const sample=usageSample(evidence,s,at);
   const prior=await monitor.read();
   const decision=observe(prior.state,sample,checkedNow());
   if(o.approved()!==true)throw Error('SCHEDULER_DISABLED');
   await store.finish(lock.revision,s,prior,decision);
   return {status:'completed' as const,archiveThroughDayMs:s.archiveThroughDayMs,stopped:decision.latchedReasons.length>0,sourceAvailable:sample!==null};
  }catch{
   // Do not unlock after an uncertain operation or state failure. Human
   // recovery with collection disabled and no active invocation is required.
   await stop();throw Error('SCHEDULER_UNAVAILABLE');
  }
 }
 return {run,bootstrap:store.bootstrap,read:store.read};
}
