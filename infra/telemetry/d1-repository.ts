import type {Repository,SessionResult,EventsResult} from './types';
import {RepoConflict} from './types';
import {LIMIT,uuid,sessionResult} from './validation';
// Minimal structural subset of D1. No production binding or deployment here.
export type SqlValue=string|number|null;
export interface D1Statement {bind(...args:SqlValue[]):D1Statement}
export interface D1Result {success:boolean;results:unknown[];meta?:{rows_read?:number;rows_written?:number}}
export interface D1Binding {prepare(sql:string):D1Statement;batch(statements:D1Statement[]):Promise<D1Result[]>}
export interface SqlContract {session:readonly string[];event:string}
const conflicts=new Set(['RECEIPT_CONFLICT','SESSION_INVALID','EVENT_CONFLICT','SEMANTIC_CONFLICT','VIEW_CONTEXT_CONFLICT','DETAIL_CONTEXT_CONFLICT']);
const digest=(s:unknown)=>typeof s==='string'&&s.length===64&&/^[a-f0-9]+$/.test(s);
function fail():never{throw new Error('Repository unavailable')}
function classify(e:unknown):never{
 // Only fixed SQL trigger codes are recognized; never forward the DB message.
 const seen=new Set<unknown>();let x=e;
 while(x instanceof Error&&!seen.has(x)){
   seen.add(x);
   const tokens=x.message.match(/[A-Z][A-Z_]{2,}/g)??[];
   if(tokens.some(t=>conflicts.has(t)))throw new RepoConflict('conflict');
   x=x.cause;
 }
 return fail();
}
export class D1Repository implements Repository{
 private readonly sql:SqlContract;
 constructor(private readonly db:D1Binding,sql:SqlContract){
   if(sql.session.length!==7||!sql.event.trim())fail();
   this.sql={session:Object.freeze([...sql.session]),event:sql.event};
 }
 private async batch(statements:D1Statement[]):Promise<D1Result[]>{
   let out:D1Result[];
   try{out=await this.db.batch(statements)}catch(e){return classify(e)}
   if(!Array.isArray(out)||out.length!==statements.length||out.some(x=>!x||x.success!==true||!Array.isArray(x.results)))return fail();
   return out;
 }
 private bind(sql:string,args:SqlValue[]){
   const n=Math.max(0,...Array.from(sql.matchAll(/\?(\d+)/g),m=>Number(m[1])));
   if(n>args.length||n>100)fail();
   return this.db.prepare(sql).bind(...args.slice(0,n));
 }
 async openSession(x:Parameters<Repository['openSession']>[0]):Promise<SessionResult>{
   if(!digest(x.visitorKey)||!digest(x.requestDigest)||!uuid(x.requestId)||!uuid(x.candidateSessionId)||!Number.isSafeInteger(x.receivedAtMs)||x.receivedAtMs<0)fail();
   const args=[x.visitorKey,x.requestId,x.receivedAtMs,x.candidateSessionId,x.requestDigest];
   const result=await this.batch(this.sql.session.map(s=>this.bind(s,args)));
   const rows=result[6]!.results;
   if(rows.length!==1||!rows[0]||typeof rows[0]!=='object')return fail();
   const r=rows[0] as Record<string,unknown>;
   if(r.new_registration!==0&&r.new_registration!==1)fail();
   return sessionResult({sessionId:r.session_id,totalRegistrations:r.total_registrations,newRegistration:r.new_registration===1});
 }
 async recordEvents(x:Parameters<Repository['recordEvents']>[0]):Promise<EventsResult>{
   if(!digest(x.visitorKey)||!uuid(x.sessionId)||!Number.isSafeInteger(x.receivedAtMs)||x.receivedAtMs<0||
      x.events.length<1||x.events.length>LIMIT.batchEvents||x.payloadDigests.length!==x.events.length||!x.payloadDigests.every(digest))fail();
   const statements=x.events.map((e,i)=>this.bind(this.sql.event,[e.eventId,x.visitorKey,x.sessionId,e.type,x.receivedAtMs,x.releaseId,e.pageId,
    e.exhibitId??null,e.viewId??null,e.detailId??null,e.sectionId??null,e.linkId??null,e.source??null,e.displayOrigin??null,e.durationMs??null,e.capped===undefined?null:Number(e.capped),x.payloadDigests[i]!]));
   const result=await this.batch(statements);
   let accepted=0;
   for(let i=0;i<result.length;i++){
     const rows=result[i]!.results;
     if(rows.length===0)continue;
     if(rows.length!==1||!rows[0]||typeof rows[0]!=='object'||(rows[0] as Record<string,unknown>).event_id!==x.events[i]!.eventId)fail();
     accepted++;
   }
   return {accepted,duplicates:x.events.length-accepted};
 }
}
