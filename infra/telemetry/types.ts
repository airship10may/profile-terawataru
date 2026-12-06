// Local-only candidate boundary. No D1 or Cloudflare bindings here.
export type EventKind='enter'|'exhibit_view'|'detail_open'|'section_open'|'link_click'|'exhibit_duration';
export interface SessionInput {visitorId:string;requestId:string;createdAtMs:number;releaseId:string}
export interface EventInput {eventId:string;pageId:string;type:EventKind;exhibitId?:string;viewId?:string;detailId?:string;sectionId?:string;linkId?:string;source?:'common'|'related'|'inline';displayOrigin?:'auto'|'selected'|'resume';durationMs?:number;capped?:boolean}
export interface EventsInput {visitorId:string;sessionId:string;releaseId:string;events:EventInput[]}
export interface SessionResult {sessionId:string;totalRegistrations:number;newRegistration:boolean}
export interface EventsResult {accepted:number;duplicates:number}
export interface Registry {schema:number;contentSha256:string;exhibits:readonly {id:string;sections:readonly {id:string;kind:string}[];links:readonly {id:string;source:string;sectionId?:string}[]}[];common:readonly {id:string;source:string}[]}
export interface Release {id:string;registry:Registry;contentSha256:string}
export interface Config {origin:string;enabled:boolean;legalApproved:boolean;current?:Release;previous?:Release & {retiredAtMs:number}}
export type Scope='eligibility-ip'|'session-ip'|'session-visitor'|'events-ip'|'events-visitor'|'event-count-ip'|'event-count-visitor';
export interface Limiter {consume(scope:Scope,key:string,cost:number):Promise<boolean>}
export interface Repository {
  openSession(input:Omit<SessionInput,'visitorId'>&{visitorKey:string;receivedAtMs:number;candidateSessionId:string;requestDigest:string}):Promise<SessionResult>;
  recordEvents(input:Omit<EventsInput,'visitorId'>&{visitorKey:string;receivedAtMs:number;payloadDigests:readonly string[]}):Promise<EventsResult>;
}
export class RepoConflict extends Error {}
export interface Dependencies {
  config:()=>Config; now:()=>number;
  // These must be trusted server adapters, not arbitrary client headers.
  regionAllowed:(request:Request)=>boolean|Promise<boolean>;
  clientIp:(request:Request)=>string|undefined;
  limiter?:Limiter; repository?:Repository;
  // Optional only for isolated legacy fixtures. Environment adapter always supplies it.
  collectionAllowed?:()=>Promise<boolean>;
}
