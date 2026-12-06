import contract from '../../docs/design/telemetry-contract.json';
import type {EventInput,EventKind,EventsInput,Registry,SessionInput,SessionResult,EventsResult,Config,Release} from './types';
import {HttpError} from './strict-json';
export const LIMIT=contract.limits;
export const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x);
const sha=(x:unknown,n:number):x is string=>typeof x==='string'&&x.length===n&&/^[0-9a-f]+$/.test(x);
const integer=(x:unknown,min:number,max:number):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=min&&x<=max;
type Obj=Record<string,unknown>;
function require(ok:unknown):asserts ok {if(!ok)throw new HttpError(400)}
function object(x:unknown):x is Obj{return typeof x==='object'&&x!==null&&!Array.isArray(x)}
function shape(x:unknown,required:readonly string[],optional:readonly string[]=[]):asserts x is Obj {
 require(object(x)&&required.every(k=>Object.hasOwn(x,k))&&Object.keys(x).every(k=>required.includes(k)||optional.includes(k)));
}
export function releaseFor(config:Config,id:unknown,now:number):Release {
 require(sha(id,40));const current=config.current,prev=config.previous;
 const valid=(r:Release|undefined):r is Release=>!!r&&sha(r.id,40)&&sha(r.contentSha256,64)&&r.registry.schema===1&&r.registry.contentSha256===r.contentSha256;
 if(valid(current)&&current.id===id)return current;
 if(valid(current)&&valid(prev)&&prev.id!==current.id&&prev.id===id&&integer(prev.retiredAtMs,0,now)&&now-prev.retiredAtMs<LIMIT.releaseGraceMaxMs)return prev;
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
