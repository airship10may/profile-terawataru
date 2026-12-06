import contract from '../../docs/design/telemetry-contract.json';
import {DAY_MS,JST_MS} from './maintenance';
export const MONITOR={
 warnBytes:contract.policies.localImplementationBaseline.capacityWarnBytes,
 stopBytes:contract.policies.localImplementationBaseline.capacityStopBytes,
 // Conditional Free-plan design baseline; verify the actual shared account in SET07.
 daily:{reads:5000000,writes:100000,requests:100000},
 maxAgeMs:15*60000,rawBacklogMs:DAY_MS,receiptBacklogMs:30*60000,
} as const;
const reasons=['NOT_APPROVED','MANUAL_STOP','CLOCK','SAMPLE_INVALID','SAMPLE_STALE','QUOTA_WINDOW','QUOTA_REGRESSION','CAPACITY','CAPACITY_FORECAST','READ_QUOTA','WRITE_QUOTA','REQUEST_QUOTA','ARCHIVE_BLOCKED','ARCHIVE_LATE','ARCHIVE_FAILURE','SWEEP_LATE','SWEEP_FAILURE','RAW_BACKLOG','RECEIPT_LATE','RECEIPT_BACKLOG'] as const;
export type StopReason=typeof reasons[number];
export type Warning='CAPACITY'|'CAPACITY_FORECAST'|'ARCHIVE_LATE'|'ARCHIVE_FAILURE'|'SWEEP_LATE'|'SWEEP_FAILURE'|'RAW_BACKLOG'|'RECEIPT_LATE'|'RECEIPT_BACKLOG';
export interface Sample{
 measuredAtMs:number;dbBytes:number;
 quota:{windowStartMs:number;reads:number;writes:number;requests:number};
 maintenance:{archiveThroughDayMs:number;archiveBlocked:boolean;archiveFailures:number;sweepFailures:number;lastSweepAtMs:number;lastReceiptSweepAtMs:number;rawBacklog:boolean;receiptBacklog:boolean};
}
interface Point{at:number;bytes:number}
export interface MonitorState{
 version:1;decisionAtMs:number;sample:Sample|null;history:Point[];
 projectedBytes:number|null;rawSince:number|null;receiptSince:number|null;
 warnings:Warning[];currentStops:StopReason[];latchedReasons:StopReason[];
}
const safe=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const keys=(x:unknown,ks:string[]):x is Record<string,unknown>=>obj(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const utcDay=(at:number)=>Math.floor(at/DAY_MS)*DAY_MS;
const jstDay=(at:number)=>Math.floor((at+JST_MS)/DAY_MS)*DAY_MS-JST_MS;
const validClock=(x:unknown):x is number=>safe(x)&&x>=4*DAY_MS&&x<=Number.MAX_SAFE_INTEGER-366*DAY_MS;
const uniq=<T>(xs:T[])=>[...new Set(xs)];
const warningValues=['CAPACITY','CAPACITY_FORECAST','ARCHIVE_LATE','ARCHIVE_FAILURE','SWEEP_LATE','SWEEP_FAILURE','RAW_BACKLOG','RECEIPT_LATE','RECEIPT_BACKLOG'];
function validSample(x:unknown):x is Sample{
 if(!keys(x,['measuredAtMs','dbBytes','quota','maintenance'])||!validClock(x.measuredAtMs)||!safe(x.dbBytes))return false;
 const q=x.quota,m=x.maintenance;
 if(!keys(q,['windowStartMs','reads','writes','requests'])||!safe(q.windowStartMs)||q.windowStartMs!==utcDay(q.windowStartMs)||![q.reads,q.writes,q.requests].every(safe))return false;
 if(!keys(m,['archiveThroughDayMs','archiveBlocked','archiveFailures','sweepFailures','lastSweepAtMs','lastReceiptSweepAtMs','rawBacklog','receiptBacklog']))return false;
 if(!safe(m.archiveThroughDayMs)||jstDay(m.archiveThroughDayMs)!==m.archiveThroughDayMs||m.archiveThroughDayMs>jstDay(x.measuredAtMs)-3*DAY_MS)return false;
 if(![m.archiveFailures,m.sweepFailures,m.lastSweepAtMs,m.lastReceiptSweepAtMs].every(safe)||!safe(m.lastSweepAtMs)||!safe(m.lastReceiptSweepAtMs)||m.lastSweepAtMs>x.measuredAtMs||m.lastReceiptSweepAtMs>x.measuredAtMs)return false;
 return [m.archiveBlocked,m.rawBacklog,m.receiptBacklog].every(v=>typeof v==='boolean');
}
export function initialMonitor():MonitorState{return {version:1,decisionAtMs:0,sample:null,history:[],projectedBytes:null,rawSince:null,receiptSince:null,warnings:[],currentStops:['NOT_APPROVED'],latchedReasons:['NOT_APPROVED']}}
const enumList=(x:unknown,values:readonly string[])=>Array.isArray(x)&&x.length<=values.length&&new Set(x).size===x.length&&x.every(v=>typeof v==='string'&&values.includes(v));
// Stored state is an internal trusted record, but unknown/corrupt shape is fail-closed.
// No strings other than fixed enumerations, no identifier or arbitrary payload fields.
export function decodeMonitor(x:unknown):MonitorState{
 if(!keys(x,['version','decisionAtMs','sample','history','projectedBytes','rawSince','receiptSince','warnings','currentStops','latchedReasons'])||x.version!==1||!safe(x.decisionAtMs)||!(x.decisionAtMs===0||validClock(x.decisionAtMs)))throw Error('MONITOR_STATE');
 if(!(x.sample===null||validSample(x.sample))||!Array.isArray(x.history)||x.history.length>32||!enumList(x.warnings,warningValues)||!enumList(x.currentStops,reasons)||!enumList(x.latchedReasons,reasons))throw Error('MONITOR_STATE');
 if(![x.projectedBytes,x.rawSince,x.receiptSince].every(v=>v===null||safe(v)))throw Error('MONITOR_STATE');
 const s=x as unknown as MonitorState;
 if(s.currentStops.some(r=>!s.latchedReasons.includes(r))||(!s.sample&&(s.latchedReasons.length===0||s.history.length>0))||s.sample&&s.sample.measuredAtMs>s.decisionAtMs)throw Error('MONITOR_STATE');
 if(s.history.some((p,i)=>!keys(p,['at','bytes'])||!validClock(p.at)||!safe(p.bytes)||p.at>s.decisionAtMs||(i>0&&utcDay(p.at)<=utcDay(s.history[i-1]!.at))))throw Error('MONITOR_STATE');
 if(s.sample&&(s.history.at(-1)?.at!==s.sample.measuredAtMs||s.history.at(-1)?.bytes!==s.sample.dbBytes))throw Error('MONITOR_STATE');
 if([s.rawSince,s.receiptSince].some(v=>v!==null&&(!s.sample||v>s.sample.measuredAtMs)))throw Error('MONITOR_STATE');
 return structuredClone(s);
}
function latch(s:MonitorState,code:StopReason,now=s.decisionAtMs):MonitorState{
 return {...s,decisionAtMs:now,currentStops:[code],latchedReasons:uniq([...s.latchedReasons,code])};
}
function forecast(history:Point[],sample:Sample):number|null{
 // A forward 365-day conservative linear scenario, not a quota guarantee.
 // Use >=29 days of observed net DB file growth, never assume future shrinkage.
 const oldest=history.find(p=>sample.measuredAtMs-p.at>=29*DAY_MS&&sample.measuredAtMs-p.at<=31*DAY_MS);
 if(!oldest)return null;
 const growth=Math.max(0,sample.dbBytes-oldest.bytes);
 return Math.min(Number.MAX_SAFE_INTEGER,Math.ceil(sample.dbBytes+growth*365*DAY_MS/(sample.measuredAtMs-oldest.at)));
}
export function observe(previous:MonitorState,input:unknown,now:number):MonitorState{
 const s=decodeMonitor(previous);
 if(!validClock(now)||now<s.decisionAtMs)return latch(s,'CLOCK');
 if(!validSample(input))return latch(s,'SAMPLE_INVALID',now);
 const x=structuredClone(input);
 if(x.measuredAtMs>now||now-x.measuredAtMs>MONITOR.maxAgeMs)return latch(s,'SAMPLE_STALE',now);
 if(x.quota.windowStartMs!==utcDay(x.measuredAtMs)||x.quota.windowStartMs!==utcDay(now))return latch(s,'QUOTA_WINDOW',now);
 if(s.sample&&x.measuredAtMs<=s.sample.measuredAtMs)return latch(s,'SAMPLE_STALE',now);
 if(s.sample&&x.quota.windowStartMs===s.sample.quota.windowStartMs&&(['reads','writes','requests'] as const).some(k=>x.quota[k]<s.sample!.quota[k]))return latch(s,'QUOTA_REGRESSION',now);
 const history=s.history.filter(p=>utcDay(p.at)<utcDay(x.measuredAtMs)&&x.measuredAtMs-p.at<=31*DAY_MS).concat({at:x.measuredAtMs,bytes:x.dbBytes}).slice(-32);
 const projectedBytes=forecast(history,x);
 const rawSince=x.maintenance.rawBacklog?s.rawSince??x.measuredAtMs:null,receiptSince=x.maintenance.receiptBacklog?s.receiptSince??x.measuredAtMs:null;
 const {warnings,currentStops}=assess(x,projectedBytes,rawSince,receiptSince);
 return {version:1,decisionAtMs:now,sample:x,history,projectedBytes,rawSince,receiptSince,warnings,currentStops,latchedReasons:uniq([...s.latchedReasons,...currentStops])};
}
function assess(x:Sample,projectedBytes:number|null,rawSince:number|null,receiptSince:number|null){
 const warnings:Warning[]=[],currentStops:StopReason[]=[];
 const check=(stop:boolean,warn:boolean,code:Warning)=>{if(stop)currentStops.push(code);else if(warn)warnings.push(code)};
 check(x.dbBytes>=MONITOR.stopBytes,x.dbBytes>=MONITOR.warnBytes,'CAPACITY');
 if(projectedBytes!==null)check(projectedBytes>=MONITOR.stopBytes,projectedBytes>=MONITOR.warnBytes,'CAPACITY_FORECAST');
 for(const [k,code] of [['reads','READ_QUOTA'],['writes','WRITE_QUOTA'],['requests','REQUEST_QUOTA']] as const)if(x.quota[k]>=MONITOR.daily[k]*.8)currentStops.push(code);
 const m=x.maintenance,at=x.measuredAtMs,lateDays=(jstDay(at)-3*DAY_MS-m.archiveThroughDayMs)/DAY_MS;
 if(m.archiveBlocked)currentStops.push('ARCHIVE_BLOCKED');
 check(lateDays>=2,lateDays>=1,'ARCHIVE_LATE');
 check(m.archiveFailures>=2,m.archiveFailures>=1,'ARCHIVE_FAILURE');
 check(at-m.lastSweepAtMs>=36*3600000,at-m.lastSweepAtMs>=26*3600000,'SWEEP_LATE');
 check(m.sweepFailures>=2,m.sweepFailures>=1,'SWEEP_FAILURE');
 check(at-m.lastReceiptSweepAtMs>=30*60000,at-m.lastReceiptSweepAtMs>=15*60000,'RECEIPT_LATE');
 if(rawSince!==null)check(at-rawSince>=MONITOR.rawBacklogMs,true,'RAW_BACKLOG');
 if(receiptSince!==null)check(at-receiptSince>=MONITOR.receiptBacklogMs,true,'RECEIPT_BACKLOG');
 return {warnings,currentStops};
}
function fresh(s:MonitorState,now:number){
 return validClock(now)&&now>=s.decisionAtMs&&!!s.sample&&now>=s.sample.measuredAtMs&&now-s.sample.measuredAtMs<=MONITOR.maxAgeMs&&s.sample.quota.windowStartMs===utcDay(now);
}
function healthy(s:MonitorState,now:number){
 if(!fresh(s,now)||!s.sample||s.currentStops.length)return false;
 const x=s.sample,projected=forecast(s.history,x);
 if(projected!==s.projectedBytes||x.maintenance.rawBacklog!==(s.rawSince!==null)||x.maintenance.receiptBacklog!==(s.receiptSince!==null))return false;
 const result=assess(x,projected,s.rawSince,s.receiptSince);
 return result.currentStops.length===0&&JSON.stringify(result.warnings)===JSON.stringify(s.warnings);
}
export function collectionPermitted(state:unknown,now:number):boolean{
 try{const s=decodeMonitor(state);return healthy(s,now)&&s.latchedReasons.length===0}catch{return false}
}
export function manualStop(previous:MonitorState,now:number):MonitorState{
 const s=decodeMonitor(previous);return validClock(now)&&now>=s.decisionAtMs?latch(s,'MANUAL_STOP',now):latch(s,'CLOCK');
}
export function manualResume(previous:MonitorState,now:number,approved:boolean,acknowledgeWarnings=false):MonitorState{
 const s=decodeMonitor(previous);
 // Explicit operator decision, never clear on a successful sample alone.
 if(approved!==true||!healthy(s,now)||s.warnings.length&&acknowledgeWarnings!==true)throw Error('MONITOR_RESUME_DENIED');
 return {...s,decisionAtMs:now,latchedReasons:[]};
}
