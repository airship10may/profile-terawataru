import contract from '../../docs/design/telemetry-contract.json';
import type {EventInput,EventKind,EventsInput,Registry,SessionInput,SessionResult,EventsResult,Config,Release} from './types';
import {HttpError} from './strict-json';
export const LIMIT=contract.limits;
export const uuid=(x:unknown):x is string=>typeof x==='string'&&x.length===36&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x);
const sha=(x:unknown,n:number):x is string=>typeof x==='string'&&x.length===n&&/^[0-9a-f]+$/.test(x);
const integer=(x:unknown,min:number,max:number):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=min&&x<=max;
type Obj=Record<string,unknown>;
function require(ok:unknown):asserts ok {if(!ok)throw new HttpError(400)}
function object(x:unknown):x is Obj{return typeof x==='object'&&x!==null&&!Array.isArray(x)}
function shape(x:unknown,required:readonly string[],optional:readonly string[]=[]):asserts x is Obj {
 require(object(x)&&required.every(k=>Object.hasOwn(x,k))&&Object.keys(x).every(k=>required.includes(k)||optional.includes(k)));
}
// Registry is server-side approved data. Validate shape/uniqueness and pin its
// semantic content for each request; manifest authenticity is a later gate.
const stableId=(x:unknown):x is string=>typeof x==='string'&&x.length>=1&&x.length<=64&&x.trim()===x&&/^[a-z0-9][a-z0-9-]*$/.test(x);
export function registryFingerprint(r:Registry):string{
 if(!object(r)||r.schema!==1||!sha(r.contentSha256,64)||!Array.isArray(r.exhibits)||!Array.isArray(r.common))throw new Error('invalid registry');
 const exhibits=new Set<string>(),sections=new Set<string>(),links=new Set<string>();
 const unique=(set:Set<string>,id:unknown)=>{if(!stableId(id)||set.has(id))throw new Error('invalid registry id');set.add(id);return id};
 const ex=r.exhibits.map(e=>{
   if(!object(e)||!Array.isArray(e.sections)||!Array.isArray(e.links))throw new Error('invalid registry exhibit');
   const id=unique(exhibits,e.id),local=new Set<string>();
   const ss=e.sections.map(s=>{
     if(!object(s)||(s.kind!=='section'&&s.kind!=='related'))throw new Error('invalid section');
     const sid=unique(sections,s.id);local.add(sid);
     if(s.kind==='related'&&sid!==id+'-related-links')throw new Error('invalid related section');
     return [sid,s.kind];
   });
   const ls=e.links.map(l=>{
     if(!object(l)||(l.source!=='related'&&l.source!=='inline'))throw new Error('invalid link');
     const lid=unique(links,l.id);
     if(l.source==='related'&&(Object.hasOwn(l,'sectionId')||!local.has(id+'-related-links')))throw new Error('invalid related link');
     if(Object.hasOwn(l,'sectionId')&&(!stableId(l.sectionId)||!local.has(l.sectionId)))throw new Error('invalid inline link');
     return [lid,l.source,l.sectionId??null];
   });
   return [id,ss,ls];
 });
 const common=r.common.map(l=>{
   if(!object(l)||l.source!=='common'||Object.hasOwn(l,'sectionId'))throw new Error('invalid common link');
   return unique(links,l.id);
 });
 return JSON.stringify([r.contentSha256,ex,common]);
}
export function releaseFor(config:Config,id:unknown,now:number):Release {
 require(sha(id,40));const current=config.current,prev=config.previous;
 const valid=(r:Release|undefined):r is Release=>!!r&&sha(r.id,40)&&sha(r.contentSha256,64)&&r.registry.schema===1&&r.registry.contentSha256===r.contentSha256;
 if(valid(current)&&current.id===id){registryFingerprint(current.registry);return current;}
 if(valid(current)&&valid(prev)&&prev.id!==current.id&&prev.id===id&&integer(prev.retiredAtMs,0,now)&&now-prev.retiredAtMs<LIMIT.releaseGraceMaxMs){registryFingerprint(prev.registry);return prev;}
 throw new HttpError(400);
}
export function sessionInput(x:unknown,config:Config,now:number):SessionInput{
 shape(x,['visitorId','requestId','createdAtMs','releaseId']);
 require(uuid(x.visitorId)&&uuid(x.requestId)&&integer(x.createdAtMs,Math.max(0,now-LIMIT.requestAgeMs),Math.min(Number.MAX_SAFE_INTEGER,now+LIMIT.futureSkewMs)));
 releaseFor(config,x.releaseId,now);
 return x as unknown as SessionInput;
}
function eventInput(x:unknown,r:Registry):EventInput{
 require(object(x)&&typeof x.type==='string'&&Object.hasOwn(contract.events,x.type));
 const type=x.type as EventKind,rule=contract.events[type];
 shape(x,[...contract.commonEventFields,...rule.required],rule.optional);
 for(const k of ['eventId','pageId','viewId','detailId'])if(Object.hasOwn(x,k))require(uuid(x[k]));
 const ex=r.exhibits.find(e=>e.id===x.exhibitId);
 if(Object.hasOwn(x,'exhibitId'))require(ex);
 if(type==='exhibit_view')require(typeof x.displayOrigin==='string'&&contract.displayOrigins.includes(x.displayOrigin));
 if(type==='section_open')require(ex?.sections.some(s=>s.id===x.sectionId));
 if(type==='exhibit_duration')require(integer(x.durationMs,0,LIMIT.durationMaxMs)&&typeof x.capped==='boolean'&&x.capped===(x.durationMs===LIMIT.durationMaxMs));
 if(type==='link_click'){
   require(typeof x.source==='string'&&contract.linkSources.includes(x.source));
   if(x.source==='common'){
     require(!['viewId','detailId','sectionId'].some(k=>Object.hasOwn(x,k)));
     require(r.common.some(l=>l.id===x.linkId&&l.source==='common'));
   }else{
     require(ex&&uuid(x.viewId)&&uuid(x.detailId));
     const matches=ex.links.filter(l=>l.id===x.linkId&&l.source===x.source);
     require(matches.length===1);
     const expected=x.source==='related'?ex.id+'-related-links':matches[0]!.sectionId;
     require(expected===undefined?!Object.hasOwn(x,'sectionId'):x.sectionId===expected&&ex.sections.some(s=>s.id===expected));
   }
 }
 return x as unknown as EventInput;
}
export function eventsInput(x:unknown,config:Config,now:number):EventsInput{
 shape(x,['visitorId','sessionId','releaseId','events']);
 require(uuid(x.visitorId)&&uuid(x.sessionId)&&Array.isArray(x.events)&&x.events.length>=1&&x.events.length<=LIMIT.batchEvents);
 const r=releaseFor(config,x.releaseId,now);
 return {visitorId:x.visitorId,sessionId:x.sessionId,releaseId:r.id,events:x.events.map(e=>eventInput(e,r.registry))};
}
export function sessionResult(x:unknown):SessionResult{
 if(!object(x)||!uuid(x.sessionId)||!integer(x.totalRegistrations,1,Number.MAX_SAFE_INTEGER)||typeof x.newRegistration!=='boolean')throw new Error('invalid repository result');
 return {sessionId:x.sessionId,totalRegistrations:x.totalRegistrations,newRegistration:x.newRegistration};
}
export function eventsResult(x:unknown,count:number):EventsResult{
 if(!object(x)||!integer(x.accepted,0,count)||!integer(x.duplicates,0,count)||x.accepted+x.duplicates!==count)throw new Error('invalid repository result');
 return {accepted:x.accepted,duplicates:x.duplicates};
}
