import contract from '../../docs/design/telemetry-contract.json';
import type {Dependencies,Config,Scope} from './types';
import {RepoConflict} from './types';
import {HttpError,readJson} from './strict-json';
import {LIMIT,sessionInput,eventsInput} from './validation';
import {register,ingest,sha256} from './service';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'};
const codes=contract.errorCodes as Record<string,string>;
function error(status:number,extra?:Record<string,string>){return Response.json({error:codes[String(status)]??codes['503']},{status,headers:{...headers,...extra}})}
function json(body:unknown){return Response.json(body,{headers})}
function authorizedOrigin(request:Request,url:URL,cfg:Config,post:boolean){
 if(url.origin!==cfg.origin)return false;
 const origin=request.headers.get('origin'),site=request.headers.get('sec-fetch-site');
 return (post?origin===cfg.origin:origin===null||origin===cfg.origin)&&(site===null||site==='same-origin');
}
async function allowed(deps:Dependencies,config:Config,req:Request){return config.enabled===true&&config.legalApproved===true&&(await deps.regionAllowed(req))===true}
async function rate(deps:Dependencies,scope:Scope,key:string,cost=1){
 if(!deps.limiter)throw new HttpError(503);
 if(await deps.limiter.consume(scope,key,cost)!==true)throw new HttpError(429);
}
// Pure fetch boundary; not wired to the static release worker in SET06-1b.
export function createTelemetryHandler(deps:Dependencies){
 return async (request:Request):Promise<Response>=>{
  try{
   const url=new URL(request.url);
   const route=contract.endpoints.find(e=>url.pathname===contract.basePath+e.path);
   if(!route)return error(404);
   if(request.method!==route.method)return error(405,{Allow:route.method});
   if(url.search||request.url.endsWith('?'))return error(400);
   const cfg=deps.config(),post=route.method==='POST';
   if(!authorizedOrigin(request,url,cfg,post))return error(403);
   if(!await allowed(deps,cfg,request))return post?error(403):json({eligible:false});
   const ip=deps.clientIp(request);
   // IP is only used transiently for limiting. No body, logs, DB or response.
   if(typeof ip!=='string'||!ip.trim()||ip.length>128)return post?error(403):json({eligible:false});
   if(!deps.limiter||!deps.repository)return post?error(503):json({eligible:false});
   if(!post){await rate(deps,'eligibility-ip',ip);return json({eligible:true})}
   const now=deps.now();
   if(!Number.isSafeInteger(now)||now<0)return error(503);
   const session=route.path==='/sessions';
   await rate(deps,session?'session-ip':'events-ip',ip);
   const body=await readJson(request,LIMIT.bodyBytes);
   if(session){
     const input=sessionInput(body,cfg,now);
     await rate(deps,'session-visitor',await sha256(input.visitorId));
     // Re-evaluate policy after async validation/limiter, before repository.
     if(!await allowed(deps,deps.config(),request))return error(403);
     return json(await register(deps.repository,input,now));
   }
   const input=eventsInput(body,cfg,now),key=await sha256(input.visitorId);
   await rate(deps,'events-visitor',key);
   await rate(deps,'event-count-ip',ip,input.events.length);
   await rate(deps,'event-count-visitor',key,input.events.length);
   if(!await allowed(deps,deps.config(),request))return error(403);
   return json(await ingest(deps.repository,input,now));
  }catch(e){
   if(e instanceof HttpError)return error(e.status,e.status===429?{'Retry-After':'30'}:undefined);
   if(e instanceof RepoConflict)return error(409);
   return error(503); // never serialize exception, request, headers or SQL
  }
 };
}
