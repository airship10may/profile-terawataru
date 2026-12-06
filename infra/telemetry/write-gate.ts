import type {D1Binding,D1Statement} from './d1-repository';
import {createMonitorStore} from './monitor-store';
import {collectionPermitted,MONITOR} from './monitor';
const DAY=86400000;
// SQLite CASE is lazy. A false guard deliberately raises INTEGER OVERFLOW,
// aborting the complete D1 transaction. No guard row is written or retained.
// Compare exact bytes as well as revision; compare the DB clock, not request arrival.
const GUARD="SELECT CASE WHEN EXISTS(SELECT 1 FROM telemetry_operational_state WHERE id=1 AND revision=?1 AND state_json=?2 AND CAST(unixepoch('subsec')*1000 AS INTEGER) BETWEEN ?3 AND ?4) THEN 1 ELSE abs(-9223372036854775808) END AS permitted";
export function createWriteGate(db:D1Binding,now:()=>number,enabled:()=>boolean){
 const store=createMonitorStore(db,now);
 let lease:{revision:number;serialized:string;from:number;until:number}|undefined;
 async function authorize(){
  lease=undefined;
  try{
   if(enabled()!==true)return false;
   const p=await store.read(),at=now();
   if(enabled()!==true||!collectionPermitted(p.state,at)||!p.state.sample)return false;
   const sample=p.state.sample;
   lease={revision:p.revision,serialized:p.serialized,from:p.state.decisionAtMs,until:Math.min(sample.measuredAtMs+MONITOR.maxAgeMs,sample.quota.windowStartMs+DAY-1)};
   return true;
  }catch{return false}
 }
 const guarded:D1Binding={
  prepare:s=>db.prepare(s),
  async batch(statements:D1Statement[]){
   const p=lease;lease=undefined;
   const at=now();
   if(!p||enabled()!==true||!Number.isSafeInteger(at)||at<p.from||at>p.until)throw Error('Collection unavailable');
   // Same primary D1 batch as all repository writes; no await between guard
   // construction and dispatch. A completed earlier transaction is irreversible.
   const out=await db.batch([db.prepare(GUARD).bind(p.revision,p.serialized,p.from,p.until),...statements]);
   const r=out[0];
   if(out.length!==statements.length+1||r?.success!==true||r.results.length!==1||(r.results[0] as Record<string,unknown>)?.permitted!==1)throw Error('Collection unavailable');
   return out.slice(1);
  }
 };
 return {authorize,db:guarded};
}
