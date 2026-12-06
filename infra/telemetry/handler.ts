import contract from '../../docs/design/telemetry-contract.json';
import type {Dependencies,Config,Scope} from './types';
import {RepoConflict} from './types';
import {HttpError,readJson} from './strict-json';
import {LIMIT,sessionInput,eventsInput,sessionResult,eventsResult,releaseFor,registryFingerprint} from './validation';
import {prepareSession,prepareEvents,sha256} from './service';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'};
const codes=contract.errorCodes as Record<string,string>;
function error(status:number,extra?:Record<string,string>){return Response.json({error:codes[String(status)]??codes['503']},{status,headers:{...headers,...extra}})}
function json(body:unknown){return Response.json(body,{headers})}
function authorizedOrigin(request:Request,url:URL,cfg:Config,post:boolean){
 if(url.origin!==cfg.origin)return false;
 const origin=request.headers.get('origin'),site=request.headers.get('sec-fetch-site');
 return (post?origin===cfg.origin:origin===null||origin===cfg.origin)&&(site===null||site==='same-origin');
}
function enabled(c:Config){return c.enabled===true&&c.legalApproved===true}
function clock(deps:Dependencies){const now=deps.now();if(!Number.isSafeInteger(now)||now<0)throw new HttpError(503);return now}
function aborted(req:Request){if(req.signal.aborted)throw new HttpError(400)}
// Not wired to static release worker. Adapter calls are trusted but fail closed.
export function createTelemetryHandler(deps:Dependencies){
 return async (request:Request):Promise<Response>=>{
  try{
   const url=new URL(request.url);
   const route=contract.endpoints.find(e=>url.pathname===contract.basePath+e.path);
   if(!route)return error(404);
   if(request.method!==route.method)return error(405,{Allow:route.method});
   if(url.search||request.url.endsWith('?'))return error(400);
   aborted(request);
   const cfg=deps.config(),post=route.method==='POST';
   if(!authorizedOrigin(request,url,cfg,post))return error(403);
   const denied=()=>post?error(403):json({eligible:false});
   if(!enabled(cfg)||await deps.regionAllowed(request)!==true)return denied();
   const ip=deps.clientIp(request);
   if(typeof ip!=='string'||!ip.trim()||ip.length>128)return denied();
   const repo=deps.repository,limiter=deps.limiter;
   if(!limiter||!repo)return post?error(503):json({eligible:false});
   const rate=async(scope:Scope,key:string,cost=1)=>{
     aborted(request);
     if(await limiter.consume(scope,key,cost)!==true)throw new HttpError(429);
   };
   // Final synchronous check is executed after the final asynchronous region
   // evaluation, immediately before repository invocation, with no further await.
   const finalConfig=()=>{
     aborted(request);
     const fresh=deps.config();
     if(!enabled(fresh)||!authorizedOrigin(request,url,fresh,post))throw new HttpError(403);
     if(deps.repository!==repo||deps.limiter!==limiter)throw new HttpError(503);
     return fresh;
   };
   if(!post){
     await rate('eligibility-ip',ip);
     if(deps.collectionAllowed&&await deps.collectionAllowed()!==true)return denied();
     if(await deps.regionAllowed(request)!==true)return denied();
     try{const fresh=finalConfig();if(!fresh.current)return denied();releaseFor(fresh,fresh.current.id,clock(deps))}
     catch(e){if(e instanceof HttpError&&e.status===403)return denied();if(e instanceof HttpError&&e.status===400)return denied();throw e}
     return json({eligible:true});
   }
   const now=clock(deps),session=route.path==='/sessions';
   await rate(session?'session-ip':'events-ip',ip);
   const body=await readJson(request,LIMIT.bodyBytes);
   const initial=finalConfig();
   if(session){
     const input=sessionInput(body,initial,now);
     const pinned=registryFingerprint(releaseFor(initial,input.releaseId,now).registry);
     const key=await sha256(input.visitorId);
     await rate('session-visitor',key);
     const prepared=await prepareSession(input,now,key);
     if(deps.collectionAllowed&&await deps.collectionAllowed()!==true)return denied();
     if(await deps.regionAllowed(request)!==true)return denied();
     const fresh=finalConfig(),at=clock(deps);
     sessionInput(body,fresh,at);
     if(registryFingerprint(releaseFor(fresh,input.releaseId,at).registry)!==pinned)return error(403);
     return json(sessionResult(await repo.openSession(prepared)));
   }
   const input=eventsInput(body,initial,now);
   const pinned=registryFingerprint(releaseFor(initial,input.releaseId,now).registry),key=await sha256(input.visitorId);
   await rate('events-visitor',key);
   await rate('event-count-ip',ip,input.events.length);
   await rate('event-count-visitor',key,input.events.length);
   const prepared=await prepareEvents(input,now,key);
   if(deps.collectionAllowed&&await deps.collectionAllowed()!==true)return denied();
   if(await deps.regionAllowed(request)!==true)return denied();
   const fresh=finalConfig(),at=clock(deps);
   eventsInput(body,fresh,at);
   if(registryFingerprint(releaseFor(fresh,input.releaseId,at).registry)!==pinned)return error(403);
   return json(eventsResult(await repo.recordEvents(prepared),input.events.length));
  }catch(e){
   if(e instanceof HttpError)return error(e.status,e.status===429?{'Retry-After':'30'}:undefined);
   if(e instanceof RepoConflict)return error(409);
   return error(503);
  }
 };
}
