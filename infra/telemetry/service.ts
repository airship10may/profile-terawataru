import type {Repository,SessionInput,EventsInput} from './types';
import {sessionResult,eventsResult} from './validation';
export async function sha256(value:string):Promise<string>{
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
 return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
}
// Raw browser identifiers never cross the repository boundary.
export async function register(repo:Repository,input:SessionInput,now:number){
 const {visitorId,...rest}=input;
 const visitorKey=await sha256(visitorId);
 const requestDigest=await sha256(JSON.stringify([visitorKey,rest.requestId,rest.createdAtMs,rest.releaseId]));
 return sessionResult(await repo.openSession({...rest,visitorKey,receivedAtMs:now,candidateSessionId:crypto.randomUUID(),requestDigest}));
}
export async function ingest(repo:Repository,input:EventsInput,now:number){
 const {visitorId,...rest}=input;
 return eventsResult(await repo.recordEvents({...rest,visitorKey:await sha256(visitorId),receivedAtMs:now}),rest.events.length);
}
