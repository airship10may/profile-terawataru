import type {TelemetryStorage,Preference} from './storage';
import {COUNTER_ARRIVAL_MS} from '../content/walking';
import {LIMIT,TransportError,type TelemetryTransport,type EventPayload,type EventsRequest,type SessionResult} from './transport';
export type Status='idle'|'checking'|'active'|'stopped'|'unavailable'|'suspended';
export interface Snapshot{status:Status;generation:number;counter:Readonly<SessionResult>|null;preferenceSaved:boolean}
export type Observation=Omit<EventPayload,'eventId'|'pageId'>;
interface Item{event:EventPayload;at:number}
export interface CoordinatorOptions{
 enabled?:boolean;releaseId:string;storage:TelemetryStorage;transport:TelemetryTransport;
 wall?:()=>number;mono?:()=>number;id?:()=>string;
 onState?:(state:Snapshot)=>void;
 // Called only for normal idle transition, while old context remains active.
 // Observer may synchronously enqueue the final duration before renewal.
 onSessionEnding?:()=>void;
}
const validId=(s:string)=>s.length===36&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(s);
const maxAge=LIMIT.maxRetryAgeMs;
export function createCoordinator(o:CoordinatorOptions){
 const mono=o.mono??(()=>performance.now()),wall=o.wall??Date.now,id=o.id??(()=>crypto.randomUUID());
 const enabled=o.enabled===true&&o.releaseId.length===40&&/^[a-f0-9]{40}$/.test(o.releaseId);
 let status:Status='idle',generation=0,controller=new AbortController(),visitor:string|undefined,session:SessionResult|undefined,pageId:string|undefined;
 let lastActivity=0,queue:Item[]=[],sending=0,work:Promise<void>|undefined,refresh=false,started=false,suspended=false,disposed=false,changing=false,changeVersion=0,failedStop=false;
 let hiding=false,renewing=false;
 let timer:ReturnType<typeof setInterval>|undefined,unsub:()=>void=()=>{};
 let entranceOpen=true,entranceStarted=0,counter:Readonly<SessionResult>|null=null,initialRegistration=true;
 let saved=true;
 const snapshot=():Snapshot=>({status,generation,counter,preferenceSaved:saved});
 function publish(){try{o.onState?.(snapshot())}catch{/* never break the display */}}
 function setStatus(s:Status){status=s;publish()}
 const current=(g:number)=>!disposed&&g===generation&&!controller.signal.aborted;
 function invalidate(s:Status,clearCounter=true){
   generation++;renewing=false;controller.abort();controller=new AbortController();
   visitor=undefined;session=undefined;pageId=undefined;queue=[];if(clearCounter)counter=null;setStatus(s);
 }
 function uuid(){const x=id();if(!validId(x))throw Error('Invalid local ID');return x}
 function finiteTime(){const t=mono();if(!Number.isFinite(t)||t<0)throw Error('Invalid local clock');return t}
 function elapsed(at:number){const delta=finiteTime()-at;return delta<0?Infinity:delta}
 function matches(p:Preference,v:string){return p.mode==='allowed'&&p.visitorId===v}
 async function authorized(g:number,v:string){
   if(!current(g)||changing||failedStop||suspended)return false;
   try{
     const p=await o.storage.read();
     if(!current(g)||changing||failedStop||suspended)return false;
     if(!matches(p,v)){initialRegistration=false;invalidate(p.mode==='stopped'?'stopped':'idle');refresh=p.mode!=='stopped';return false}
     return true;
   }catch{if(current(g))invalidate('unavailable');return false}
 }
 function launch(fn:()=>Promise<void>){
   if(work||disposed)return;
   // Reserve before invoking any callback. All network operations share this slot.
   const workGeneration=generation;
   work=Promise.resolve().then(()=>current(workGeneration)?fn():undefined).catch(()=>{if(current(workGeneration))invalidate('unavailable')}).finally(()=>{
     work=undefined;
     if(disposed||suspended||hiding||changing||failedStop)return;
     if(refresh){refresh=false;startRegistration()}
     else if(status==='active'&&queue.length>=LIMIT.batchEvents)flush();
   });
 }
 function startRegistration(){
   if(!enabled||!started||disposed||suspended||hiding||changing||failedStop||work)return;
   const g=generation,signal=controller.signal;
   launch(async()=>{
     setStatus('checking');
     const p=await o.storage.read();
     if(!current(g))return;
     if(p.mode==='stopped'){setStatus('stopped');return}
     if(!await o.transport.eligibility({signal})||!current(g)){if(current(g)){initialRegistration=false;setStatus('unavailable')}return}
     const v=await o.storage.acquire();
     if(!current(g))return;
     if(v===null){setStatus('stopped');return}
     visitor=v;
     const createdAtMs=wall(),at=finiteTime();
     if(!Number.isSafeInteger(createdAtMs)||createdAtMs<0)throw Error('Invalid local clock');
     const res=await o.transport.session({visitorId:v,requestId:uuid(),createdAtMs,releaseId:o.releaseId},{signal,beforeAttempt:()=>authorized(g,v),ageMs:()=>Math.max(elapsed(at),wall()-createdAtMs)});
     if(!current(g)||!await authorized(g,v)||!current(g))return;
     session=res;pageId=uuid();lastActivity=at;
     if(initialRegistration&&entranceOpen&&elapsed(entranceStarted)<COUNTER_ARRIVAL_MS)counter=Object.freeze({...res});
     initialRegistration=false;setStatus('active');
   });
 }
 function restart(s:Status){
   invalidate(s);initialRegistration=false;
   if(!enabled||disposed||suspended||hiding||changing||failedStop)return;
   if(work)refresh=true;else startRegistration();
 }
 function onPreference(){
   if(disposed)return;
   // Broadcast contains no identifiers. Revoke the generation immediately.
   // A local setPreference is already revoking and handles its own commit.
   if(changing||failedStop)return;
   if(hiding){hiding=false;suspended=true;invalidate('suspended');return}
   restart('idle');
 }
 async function inspect(){
   if(!enabled||disposed||suspended||hiding||changing||failedStop||work)return;
   const g=generation;
   try{
     const p=await o.storage.read();if(!current(g)||changing||work)return;
     if(p.mode==='stopped'){if(status!=='stopped')invalidate('stopped');return}
     if(status==='active'&&visitor&&!matches(p,visitor)){restart('idle');return}
     if(status==='stopped')restart('idle');
   }catch{if(current(g))invalidate('unavailable')}
 }
 function expired(){return elapsed(lastActivity)>=LIMIT.sessionIdleMs}
 function validForSend(item:Item){
   const age=elapsed(item.at);if(age>maxAge)return false;
   const idle=elapsed(lastActivity);
   return idle<LIMIT.sessionIdleMs||(item.event.type==='exhibit_duration'&&idle<=LIMIT.sessionIdleMs+LIMIT.durationGraceMs);
 }
 function takeBatch(v:string,s:SessionResult):Item[]{
   queue=queue.filter(validForSend);
   const batch:Item[]=[];
   while(queue.length&&batch.length<LIMIT.batchEvents){
     const next=queue[0]!,events=[...batch,next].map(x=>x.event);
     if(new TextEncoder().encode(JSON.stringify({visitorId:v,sessionId:s.sessionId,releaseId:o.releaseId,events})).length>LIMIT.bodyBytes){
       if(batch.length)break;queue.shift();continue;
     }
     batch.push(queue.shift()!);
   }
   return batch;
 }
 async function transmit(g:number,v:string,s:SessionResult,keepalive=false){
   const batch=takeBatch(v,s);if(!batch.length)return;
   const at=finiteTime(),signal=controller.signal;
   const body:EventsRequest={visitorId:v,sessionId:s.sessionId,releaseId:o.releaseId,events:batch.map(x=>x.event)};
   sending=batch.length;
   try{
     const res=await o.transport.events(body,{signal,keepalive,beforeAttempt:async()=>await authorized(g,v)&&current(g)&&batch.every(validForSend),ageMs:()=>Math.max(...batch.map(x=>elapsed(x.at)))});
     if(!current(g))return;
     // Only an accepted non-duration is known to extend server activity.
     if(res.accepted>batch.filter(x=>x.event.type==='exhibit_duration').length)lastActivity=Math.max(lastActivity,at);
   }catch(e){
     if(!current(g))return;
     // Never move old events into a new session, even on ambiguous 409.
     if(e instanceof TransportError&&e.status===409){invalidate('idle');initialRegistration=false}
     else if(e instanceof TransportError&&e.reason==='cancelled'&&batch.some(x=>!validForSend(x))){/* expired batch: drop */}
     else invalidate('unavailable');
   }finally{sending=0}
 }
 function flush(){
   if(work||disposed||suspended||hiding||changing||status!=='active'||!visitor||!session||!queue.length)return;
   const g=generation,v=visitor,s=session;
   launch(()=>transmit(g,v,s));
 }
 function tick(){if(disposed||suspended||hiding||changing)return;void inspect();flush()}
 function start(){
   if(started||disposed)return;
   started=true;try{entranceStarted=finiteTime()}catch{setStatus('unavailable');return}
   if(!enabled){setStatus('unavailable');return}
   unsub=o.storage.subscribe(onPreference);
   timer=setInterval(tick,LIMIT.flushIntervalMs);
   startRegistration();
 }
 function record(observation:Observation):boolean{
   if(status!=='active'||disposed||suspended||changing||!session||!visitor||!pageId)return false;
   try{
     const at=finiteTime(),event={...observation,eventId:uuid(),pageId};
     if(!validForSend({event,at}))return false;
     // Copy known flat fields only. Unknown keys are rejected, not forwarded.
     const allowed=['type','exhibitId','viewId','detailId','sectionId','linkId','source','displayOrigin','durationMs','capped'];
     if(Object.keys(observation).some(k=>!allowed.includes(k)))return false;
     if(!['enter','exhibit_view','detail_open','section_open','link_click','exhibit_duration'].includes(observation.type))return false;
     if(Object.entries(observation).some(([k,v])=>v!==undefined&&(k==='durationMs'?typeof v!=='number'||!Number.isSafeInteger(v)||v<0||v>LIMIT.durationMaxMs:k==='capped'?typeof v!=='boolean':typeof v!=='string'||v.length>64||!/^[a-z0-9_-]+$/.test(v))))return false;
     if(queue.length+sending>=LIMIT.queueEvents){if(queue.length)queue.shift();else return false}
     queue.push({event,at});
     if(queue.length>=LIMIT.batchEvents&&!work&&!expired())flush();
     return true;
   }catch{return false}
 }
 function activity(){
   if(!enabled||!started||disposed||suspended||hiding||changing||failedStop)return false;
   if(status==='idle'){if(work)refresh=true;else startRegistration();return false}
   if(status!=='active'||renewing)return false;
   try{if(!expired())return true}catch{invalidate('unavailable');return false}
   // Caller is a real new operation/display resume, never a heartbeat.
   // Allow observer to finish the old view, then at most one bounded old-session batch.
   renewing=true;
   const endingGeneration=generation;
   try{o.onSessionEnding?.()}catch{}
   if(!current(endingGeneration)||status!=='active'||changing||!visitor||!session)return false;
   if(work){invalidate('idle',false);initialRegistration=false;refresh=true;return false}
   const g=generation,v=visitor!,s=session!;
   launch(async()=>{
     await transmit(g,v,s);
     if(current(g)){invalidate('idle',false);initialRegistration=false;refresh=true}
   });
   return false;
 }
 async function setPreference(allow:boolean):Promise<boolean>{
   if(disposed||!enabled)return false;
   const version=++changeVersion;changing=true;refresh=false;initialRegistration=false;
   invalidate(allow?'checking':'stopped');saved=false;publish();
   try{
     await o.storage.setPreference(allow);
     if(disposed||version!==changeVersion)return false;
     failedStop=false;saved=true;changing=false;setStatus(allow?'idle':'stopped');
     if(allow&&!suspended&&!hiding){if(work)refresh=true;else startRegistration()}
     return true;
   }catch{
     if(!disposed&&version===changeVersion){failedStop=true;changing=false;saved=false;invalidate('stopped')}
     return false;
   }
 }
 function finishEntrance(){entranceOpen=false}
 function pagehide(){
   if(disposed||suspended||hiding)return;
   entranceOpen=false;initialRegistration=false;refresh=false;
   // If a batch is already running, abandon it and the unsent queue; no concurrent keepalive.
   if(work||status!=='active'||!visitor||!session||!queue.length){suspended=true;invalidate('suspended');return}
   const g=generation,v=visitor,s=session;
   // Prevent new observations immediately, but allow this last authorization/read/send.
   hiding=true;setStatus('suspended');
   launch(async()=>{
     await transmit(g,v,s,true);
     if(hiding){hiding=false;suspended=true;invalidate('suspended')}
   });
 }
 function pageshow(){
   if(disposed||!started||!enabled||(!suspended&&!hiding))return;
   hiding=false;suspended=false;restart('idle');
 }
 function destroy(){
   if(disposed)return;
   disposed=true;refresh=false;controller.abort();generation++;queue=[];counter=null;
   if(timer!==undefined)clearInterval(timer);unsub();o.storage.close();
 }
 return {start,record,activity,flush,setPreference,finishEntrance,pagehide,pageshow,destroy,snapshot};
}
export type Coordinator=ReturnType<typeof createCoordinator>;
