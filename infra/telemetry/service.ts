import type {Repository,SessionInput,EventsInput} from './types';
export async function sha256(value:string):Promise<string>{
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
 return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
}
// Prepare all async work before the last policy check. No raw browser ID in repository arguments.
export async function prepareSession(input:SessionInput,now:number,visitorKey:string):Promise<Parameters<Repository['openSession']>[0]>{
 const {visitorId:_,...rest}=input;
 const requestDigest=await sha256(JSON.stringify([visitorKey,rest.requestId,rest.createdAtMs,rest.releaseId]));
 return {...rest,visitorKey,receivedAtMs:now,candidateSessionId:crypto.randomUUID(),requestDigest};
}
// Same semantic payload with a different eventId must have the same digest.
export async function prepareEvents(input:EventsInput,now:number,visitorKey:string):Promise<Parameters<Repository['recordEvents']>[0]>{
 const {visitorId:_,...rest}=input;
 const payloadDigests=await Promise.all(rest.events.map(e=>sha256(JSON.stringify([
   visitorKey,rest.sessionId,rest.releaseId,e.type,e.pageId,e.exhibitId??null,e.viewId??null,e.detailId??null,
   e.sectionId??null,e.linkId??null,e.source??null,e.displayOrigin??null,e.durationMs??null,e.capped??null
 ]))));
 return {...rest,visitorKey,receivedAtMs:now,payloadDigests};
}
