import contract from '../../docs/design/telemetry-contract.json';
import ops from '../../docs/design/retention-batch.json';
import type {D1Binding,D1Result,D1Statement,SqlValue} from './d1-repository';
import type {Registry} from './types';
import {registryFingerprint} from './validation';
import {sha256} from './service';

export const DAY_MS=86400000,JST_MS=32400000;
const RETENTION=contract.policies.localImplementationBaseline.retentionDays*DAY_MS;
const MAX=contract.limits.retentionBatchMax;
const names=['receipts','events','sessions','visitors'] as const;
type Step=typeof names[number];
type Counts=Record<Step,number>;
export type MaintenanceCode='DISABLED'|'CLOCK'|'DAY'|'RAW_INCOMPLETE'|'REGISTRY'|'ARCHIVE_CONFLICT'|'DB_UNAVAILABLE';
export class MaintenanceError extends Error{
 constructor(readonly code:MaintenanceCode){super(code)}
}
const fail=(code:MaintenanceCode):never=>{throw new MaintenanceError(code)};
const integer=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
const digest=(x:unknown):x is string=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)&&x.length===64;
export function jstDay(at:number){if(!integer(at)||at>Number.MAX_SAFE_INTEGER-JST_MS)fail('CLOCK');return Math.floor((at+JST_MS)/DAY_MS)*DAY_MS-JST_MS}
const MARKER="SELECT d.day_start_ms,d.observation_end_ms,d.finalized_at_ms,d.registry_sha256,EXISTS(SELECT 1 FROM daily_metrics m WHERE m.day_start_ms=d.day_start_ms AND m.metric='sessions' AND m.dimension_id='' AND m.subdimension_id='') AS complete FROM daily_metric_days d WHERE d.day_start_ms=?1";
const MISSING="SELECT EXISTS(SELECT 1 FROM visitor_events e JOIN sessions s USING(session_id) WHERE e.received_at_ms<?1 AND (NOT EXISTS(SELECT 1 FROM daily_metric_days d WHERE d.day_start_ms=e.received_at_ms-(e.received_at_ms+32400000)%86400000 AND EXISTS(SELECT 1 FROM daily_metrics m WHERE m.day_start_ms=d.day_start_ms AND m.metric='sessions' AND m.dimension_id='' AND m.subdimension_id='')) OR NOT EXISTS(SELECT 1 FROM daily_metric_days d WHERE d.day_start_ms=s.started_at_ms-(s.started_at_ms+32400000)%86400000 AND EXISTS(SELECT 1 FROM daily_metrics m WHERE m.day_start_ms=d.day_start_ms AND m.metric='sessions' AND m.dimension_id='' AND m.subdimension_id='')))) OR EXISTS(SELECT 1 FROM sessions s WHERE s.started_at_ms<?1 AND s.last_activity_at_ms<?1 AND NOT EXISTS(SELECT 1 FROM daily_metric_days d WHERE d.day_start_ms=s.started_at_ms-(s.started_at_ms+32400000)%86400000 AND EXISTS(SELECT 1 FROM daily_metrics m WHERE m.day_start_ms=d.day_start_ms AND m.metric='sessions' AND m.dimension_id='' AND m.subdimension_id=''))) AS blocked";
const BACKLOG="SELECT EXISTS(SELECT 1 FROM session_open_receipts WHERE received_at_ms<?1) AS receipts,EXISTS(SELECT 1 FROM visitor_events WHERE received_at_ms<?2) AS events,EXISTS(SELECT 1 FROM sessions WHERE started_at_ms<?2 AND last_activity_at_ms<?2) AS sessions,EXISTS(SELECT 1 FROM visitors WHERE last_seen_at_ms<?2) AS visitors";
export interface MaintenanceOptions{
 db:D1Binding;analyticsSql:string;now:()=>number;
 // Internal operator gate. No public API, cron or production binding in this set.
 // Must be explicitly approved; collection status alone cannot authorize deletion.
 approved:()=>boolean;
 // Trusted operator attests history coverage and pins the exact approved union bytes.
 registryJson:string;registrySha256:string;
}
export async function createMaintenance(o:MaintenanceOptions){
 if(!digest(o.registrySha256)||typeof o.registryJson!=='string'||o.registryJson.length>131072)fail('REGISTRY');
 try{registryFingerprint(JSON.parse(o.registryJson) as Registry);if(await sha256(o.registryJson)!==o.registrySha256)fail('REGISTRY')}catch{fail('REGISTRY')}
 const registryJson=o.registryJson,registrySha=o.registrySha256,sql=o.analyticsSql;
 if(!sql.trim()||ops.steps.length!==4||ops.steps.some((s,i)=>s.name!==names[i]))fail('DB_UNAVAILABLE');
 let lastNow=-1,busy=false;
 function clock(){const t=o.now();if(!integer(t)||t<lastNow||t>Number.MAX_SAFE_INTEGER-3*DAY_MS||t<RETENTION+JST_MS)fail('CLOCK');lastNow=t;return t}
 function gate(){if(o.approved()!==true)fail('DISABLED')}
 function statement(s:string,...args:SqlValue[]){return o.db.prepare(s).bind(...args)}
 async function batch(s:D1Statement[]):Promise<D1Result[]>{
  gate();
  try{const r=await o.db.batch(s);if(r.length!==s.length||r.some(x=>x.success!==true||!Array.isArray(x.results)))fail('DB_UNAVAILABLE');return r}
  catch{return fail('DB_UNAVAILABLE')}
 }
 function row(r:D1Result):Record<string,unknown>{if(r.results.length!==1||!r.results[0]||typeof r.results[0]!=='object')return fail('DB_UNAVAILABLE');return r.results[0] as Record<string,unknown>}
 function boolean(x:unknown){if(x!==0&&x!==1)fail('DB_UNAVAILABLE');return x===1}
 async function exclusive<T>(fn:()=>Promise<T>):Promise<T>{
  gate();if(busy)fail('DB_UNAVAILABLE');busy=true;
  try{return await fn()}catch(e){if(e instanceof MaintenanceError)throw e;return fail('DB_UNAVAILABLE')}finally{busy=false}
 }
 async function marker(day:number,now:number):Promise<boolean>{
  const r=(await batch([statement(MARKER,day)]))[0]!;
  if(!r.results.length)return false;
  const m=row(r);
  if(m.day_start_ms!==day||m.observation_end_ms!==day+3*DAY_MS||!integer(m.finalized_at_ms)||m.finalized_at_ms<day+3*DAY_MS||m.finalized_at_ms>now||m.registry_sha256!==registrySha||m.complete!==1)fail('ARCHIVE_CONFLICT');
  return true;
 }
 return {
  archive(day:number){return exclusive(async()=>{
   const now=clock();
   if(!integer(day)||jstDay(day)!==day||day+3*DAY_MS>now)fail('DAY');
   if(await marker(day,now))return {day,status:'already-finalized' as const};
   // An absent old marker must not be backfilled from possibly truncated raw data.
   if(day<now-RETENTION)fail('RAW_INCOMPLETE');
   // Atomic immutable marker + canonical aggregate. Unique conflict can be a
   // concurrent successful archive; only an exact complete marker is a no-op.
   try{await batch([
    statement(ops.finalizeMarker,day,day+3*DAY_MS,now,registrySha),
    statement(ops.archiveInsertPrefix+sql,day,day+DAY_MS,day+3*DAY_MS,registryJson)
   ])}catch(e){if(e instanceof MaintenanceError&&e.code==='DISABLED')throw e;if(await marker(day,now))return {day,status:'already-finalized' as const};throw e}
   if(!await marker(day,now))fail('ARCHIVE_CONFLICT');
   return {day,status:'finalized' as const};
  })},
  sweepReceipts(limit=MAX){return exclusive(async()=>{
   const now=clock();if(!integer(limit)||limit<1||limit>MAX)fail('DAY');
   const r=(await batch([statement(ops.steps[0]!.sql+' RETURNING 1 AS removed',now-contract.limits.receiptRetentionMs,limit)]))[0]!;
   if(r.results.length>limit||r.results.some(x=>!x||typeof x!=='object'||(x as Record<string,unknown>).removed!==1))fail('DB_UNAVAILABLE');
   return {removed:r.results.length};
  })},
  sweep(limit=MAX){return exclusive(async()=>{
   const now=clock();if(!integer(limit)||limit<1||limit>MAX)fail('DAY');
   const cutoff=now-RETENTION;
   // Detect missing required archives BEFORE deleting any raw row. Receipt
   // cleanup is separate and may still be run by the approved operator.
   const blocked=boolean(row((await batch([statement(MISSING,cutoff)]))[0]!).blocked);
   const removed:Counts={receipts:0,events:0,sessions:0,visitors:0};
   if(!blocked){
    const r=await batch(ops.steps.map((s,i)=>statement(s.sql+' RETURNING 1 AS removed',i===0?now-contract.limits.receiptRetentionMs:cutoff,limit)));
    for(let i=0;i<names.length;i++){
     const rows=r[i]!.results;if(rows.length>limit||rows.some(x=>!x||typeof x!=='object'||(x as Record<string,unknown>).removed!==1))fail('DB_UNAVAILABLE');removed[names[i]!]=rows.length;
    }
   }
   const b=row((await batch([statement(BACKLOG,now-contract.limits.receiptRetentionMs,cutoff)]))[0]!);
   return {removed,archiveBlocked:blocked,backlog:{receipts:boolean(b.receipts),events:boolean(b.events),sessions:boolean(b.sessions),visitors:boolean(b.visitors)},stopRequired:blocked};
  })}
 };
}
