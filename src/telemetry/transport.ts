import contract from '../../docs/design/telemetry-contract.json';
export const LIMIT=contract.limits;
export interface SessionRequest {visitorId:string;requestId:string;createdAtMs:number;releaseId:string}
export interface SessionResult {sessionId:string;totalRegistrations:number;newRegistration:boolean}
export interface EventPayload {eventId:string;pageId:string;type:'enter'|'exhibit_view'|'detail_open'|'section_open'|'link_click'|'exhibit_duration';exhibitId?:string;viewId?:string;detailId?:string;sectionId?:string;linkId?:string;source?:'common'|'related'|'inline';displayOrigin?:'auto'|'selected'|'resume';durationMs?:number;capped?:boolean}
export interface EventsRequest {visitorId:string;sessionId:string;releaseId:string;events:readonly EventPayload[]}
export interface EventsResult {accepted:number;duplicates:number}
export type Failure='cancelled'|'busy'|'expired'|'timeout'|'network'|'invalid'|'http';
export class TransportError extends Error{
 constructor(readonly reason:Failure,readonly status?:number,readonly retryAfterMs?:number){super('Telemetry request failed')}
}
export interface AttemptOptions{
 signal:AbortSignal;
 // Mandatory per-attempt authorization for POST. Must read persisted preference
 // and confirm the exact visitorId (plus caller generation); no cached permission.
 beforeAttempt?:()=>boolean|Promise<boolean>;
 ageMs?:()=>number;
 keepalive?:boolean;
}
const err=(reason:Failure,status?:number,retryAfterMs?:number)=>new TransportError(reason,status,retryAfterMs);
const uuid=(x:unknown)=>typeof x==='string'&&x.length===36&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x);
function shape(x:unknown,keys:string[]):x is Record<string,unknown>{
 return !!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
}
function retryAfter(header:string|null,now:number):number|undefined{
 if(header===null)return undefined;
 if(/^\d+$/.test(header))return Number(header)*1000;
 const date=Date.parse(header);return Number.isFinite(date)?Math.max(0,date-now):undefined;
}
function wait(ms:number,signal:AbortSignal):Promise<void>{
 return new Promise((resolve,reject)=>{
   if(signal.aborted){reject(err('cancelled'));return}
   const done=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort);resolve()};
   const abort=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort);reject(err('cancelled'))};
   const timer=setTimeout(done,ms);signal.addEventListener('abort',abort,{once:true});
 });
}
// A stalled/throwing storage gate is a cancellation, not a reason to transmit.
async function checkGate(opts:AttemptOptions):Promise<void>{
 if(!opts.beforeAttempt)return;
 if(opts.signal.aborted)throw err('cancelled');
 let rejectStop:(e:TransportError)=>void=()=>{};
 const stop=new Promise<never>((_,reject)=>{rejectStop=reject});
 const abort=()=>rejectStop(err('cancelled'));
 const timer=setTimeout(abort,LIMIT.requestTimeoutMs);
 opts.signal.addEventListener('abort',abort,{once:true});
 try{
   if(await Promise.race([Promise.resolve().then(()=>opts.beforeAttempt!()),stop])!==true)throw err('cancelled');
 }catch{throw err('cancelled')}
 finally{clearTimeout(timer);opts.signal.removeEventListener('abort',abort)}
}
async function decode(response:Response):Promise<unknown>{
 if(!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')??'')||!response.body)throw err('invalid');
 const reader=response.body.getReader(),bytes=new Uint8Array(4096);let total=0,chunks=0;
 try{
   for(;;){const {done,value}=await reader.read();if(done)break;
     if(++chunks>4096||total+value.length>bytes.length)throw err('invalid');
     bytes.set(value,total);total+=value.length;
   }
   return JSON.parse(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes.subarray(0,total))) as unknown;
 }catch{void reader.cancel().catch(()=>{});throw err('invalid')}finally{reader.releaseLock()}
}
export function createTransport(options:{
 fetcher?:typeof fetch; mono?:()=>number; wall?:()=>number; random?:()=>number; sleep?:(ms:number,signal:AbortSignal)=>Promise<void>;
}={}){
 const fetcher=options.fetcher??((input,init)=>fetch(input,init)),mono=options.mono??(()=>performance.now()),wall=options.wall??(()=>Date.now()),random=options.random??Math.random,sleep=options.sleep??wait;
 let busy=false;
 async function attempt(path:string,body:string|undefined,opts:AttemptOptions):Promise<unknown>{
   if(opts.signal.aborted)throw err('cancelled');
   const controller=new AbortController();
   let rejectStop:(e:TransportError)=>void=()=>{};
   const stop=new Promise<never>((_,reject)=>{rejectStop=reject});
   const abort=()=>{controller.abort();rejectStop(err('cancelled'))};
   const timer=setTimeout(()=>{rejectStop(err('timeout'));controller.abort()},LIMIT.requestTimeoutMs);
   opts.signal.addEventListener('abort',abort,{once:true});
   try{
     const run=async()=>{
       let response:Response;
       try{response=await fetcher(contract.basePath+path,{method:body===undefined?'GET':'POST',headers:body===undefined?undefined:{'Content-Type':'application/json'},body,credentials:'omit',mode:'same-origin',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal,keepalive:opts.keepalive===true})}catch{throw err('network')}
       if(response.status!==200){void response.body?.cancel().catch(()=>{});throw err('http',response.status,retryAfter(response.headers.get('retry-after'),wall()))}
       return decode(response);
     };
     return await Promise.race([run(),stop]);
   }finally{clearTimeout(timer);opts.signal.removeEventListener('abort',abort);controller.abort()}
 }
 async function send(path:string,input:unknown,opts:AttemptOptions):Promise<unknown>{
   if(busy)throw err('busy');
   if(input!==undefined&&!opts.beforeAttempt)throw err('cancelled');
   const body=input===undefined?undefined:JSON.stringify(input);
   if(body!==undefined&&new TextEncoder().encode(body).length>LIMIT.bodyBytes)throw err('invalid');
   const started=mono();
   const age=()=>Math.max(mono()-started,opts.ageMs?.()??0);
   const check=()=>{if(opts.signal.aborted)throw err('cancelled');const a=age();if(!Number.isFinite(a)||a<0||a>LIMIT.maxRetryAgeMs)throw err('expired')};
   busy=true;
   try{
     for(let n=0;;n++){
       check();await checkGate(opts);check();
       try{return await attempt(path,body,opts)}catch(e){
         if(opts.signal.aborted)throw err('cancelled');
         if(!(e instanceof TransportError)||opts.keepalive||n>=LIMIT.retryAttempts||!(e.reason==='timeout'||e.status===429||e.status===503))throw e;
         const delay=e.status===429&&e.retryAfterMs!==undefined?e.retryAfterMs:250*2**n+Math.floor(Math.max(0,Math.min(1,random()))*250);
         // Do not retry earlier than Retry-After. If >30s, abandon instead.
         if(!Number.isFinite(delay)||delay>30000||age()+delay>LIMIT.maxRetryAgeMs)throw e;
         await sleep(delay,opts.signal);
       }
     }
   }finally{busy=false}
 }
 return {
   async eligibility(opts:AttemptOptions){const x=await send('/eligibility',undefined,opts);if(!shape(x,['eligible'])||typeof x.eligible!=='boolean')throw err('invalid');return x.eligible},
   async session(input:SessionRequest,opts:AttemptOptions):Promise<SessionResult>{
     const x=await send('/sessions',input,opts);
     if(!shape(x,['sessionId','totalRegistrations','newRegistration'])||!uuid(x.sessionId)||typeof x.totalRegistrations!=='number'||!Number.isSafeInteger(x.totalRegistrations)||x.totalRegistrations<1||typeof x.newRegistration!=='boolean')throw err('invalid');
     return x as unknown as SessionResult;
   },
   async events(input:EventsRequest,opts:AttemptOptions):Promise<EventsResult>{
     const count=input.events.length;if(count<1||count>LIMIT.batchEvents)throw err('invalid');
     const x=await send('/events',input,opts);
     if(!shape(x,['accepted','duplicates'])||typeof x.accepted!=='number'||typeof x.duplicates!=='number'||!Number.isSafeInteger(x.accepted)||!Number.isSafeInteger(x.duplicates)||x.accepted<0||x.duplicates<0||x.accepted+x.duplicates!==count)throw err('invalid');
     return x as unknown as EventsResult;
   }
 };
}
export type TelemetryTransport=ReturnType<typeof createTransport>;
