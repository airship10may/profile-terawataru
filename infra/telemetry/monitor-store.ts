import type {D1Binding} from './d1-repository';
import {decodeMonitor,collectionPermitted,observe,manualStop,manualResume,type MonitorState} from './monitor';
const SELECT='SELECT revision,state_json FROM telemetry_operational_state WHERE id=1';
const UPDATE='UPDATE telemetry_operational_state SET revision=revision+1,state_json=?1 WHERE id=1 AND revision=?2 AND revision<9007199254740991 RETURNING revision';
type Stored={revision:number;state:MonitorState;serialized:string};
class Conflict extends Error{constructor(){super('MONITOR_CAS_CONFLICT')}}
const fail=():never=>{throw Error('MONITOR_STORE_UNAVAILABLE')};
export function createMonitorStore(db:D1Binding,now:()=>number){
 async function read():Promise<Stored>{
  try{
   const out=await db.batch([db.prepare(SELECT)]),r=out[0];
   if(out.length!==1||r?.success!==true||r.results.length!==1)return fail();
   const row=r.results[0] as Record<string,unknown>;
   if(!row||typeof row.revision!=='number'||!Number.isSafeInteger(row.revision)||row.revision<0||typeof row.state_json!=='string'||row.state_json.length>16384)return fail();
   return {revision:row.revision,state:decodeMonitor(JSON.parse(row.state_json)),serialized:row.state_json};
  }catch{return fail()}
 }
 async function write(prior:Stored,state:MonitorState){
  try{
   const json=JSON.stringify(decodeMonitor(state));if(json.length>16384)return fail();
   const out=await db.batch([db.prepare(UPDATE).bind(json,prior.revision)]),r=out[0];
   if(out.length!==1||r?.success!==true)return fail();
   if(r.results.length===0&&prior.revision<Number.MAX_SAFE_INTEGER)throw new Conflict();
   if(r.results.length!==1||(r.results[0] as Record<string,unknown>)?.revision!==prior.revision+1)return fail();
   return state;
  }catch(e){if(e instanceof Conflict)throw e;return fail()}
 }
 // A stop may race a healthy update. Retry only against a freshly read revision;
 // never retry a resume, and never write the stale state. Bounded retry failure
 // is an operator alarm; the external kill switch remains required in SET06-5c.
 async function mutate(fn:(s:MonitorState)=>MonitorState,retry:boolean){
  for(let i=0;i<3;i++){
   const p=await read(),next=fn(p.state);
   try{return await write(p,next)}catch(e){if(!(e instanceof Conflict)||!retry)throw e}
  }
  return fail();
 }
 return {
  read,
  async permitted(){try{return collectionPermitted((await read()).state,now())}catch{return false}},
  async sample(input:unknown){return mutate(s=>observe(s,input,now()),true)},
  async stop(){return mutate(s=>manualStop(s,now()),true)},
  async resume(approved:boolean,ackWarnings=false){return mutate(s=>manualResume(s,now(),approved,ackWarnings),false)}
 };
}
