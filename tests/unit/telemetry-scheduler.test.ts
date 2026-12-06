import {describe,it,expect} from 'vitest';
import {usageSample,type SchedulerState,type UsageEvidence} from '../../infra/telemetry/scheduler';
const day=86400000,t=Date.UTC(2026,11,7,1),jst=(n:number)=>Math.floor((n+32400000)/day)*day-32400000;
const s:SchedulerState={firstDayMs:jst(t)-3*day,archiveThroughDayMs:jst(t)-3*day,lastTickMs:t,lastNowMs:t,archiveFailures:0,sweepFailures:0,lastSweepAtMs:t,lastReceiptSweepAtMs:t,archiveBlocked:false,rawBacklog:false,receiptBacklog:false};
const evidence=():UsageEvidence=>({capacity:{scope:'exact-db',observedAtMs:t,bytes:123},quota:{scope:'complete-account',quality:'verified-upper-bound',throughMs:t-1000,windowStartMs:Math.floor(t/day)*day,reads:5,writes:3,requests:1}});
describe('usage evidence',()=>{
 it('uses oldest watermark and conservative freshness; never invents a fresh observation',()=>{const x=usageSample(evidence(),s,t)!;expect(x.measuredAtMs).toBe(t-1000);expect(x.maintenance.lastSweepAtMs).toBe(t-1000);expect(x.quota.writes).toBe(3)});
 it('preserves blocked and failure facts even with older provider watermark',()=>{const x=usageSample(evidence(),{...s,archiveBlocked:true,archiveFailures:2,rawBacklog:true},t)!;expect(x.maintenance).toMatchObject({archiveBlocked:true,archiveFailures:2,rawBacklog:true})});
 it.each([null,{}, {capacity:{bytes:0},quota:{}}])('rejects missing source %j',e=>expect(usageSample(e,s,t)).toBeNull());
 it('rejects sampled/partial account, wrong DB scope, invalid numbers and extra fields',()=>{for(const e of [{...evidence(),quota:{...evidence().quota,quality:'sampled'}},{...evidence(),quota:{...evidence().quota,scope:'single-worker'}},{...evidence(),capacity:{...evidence().capacity,scope:'account'}},{...evidence(),quota:{...evidence().quota,reads:-1}},{...evidence(),secret:'x'}])expect(usageSample(e,s,t)).toBeNull()});
 it('rejects stale/future watermarks and previous UTC window',()=>{for(const e of [{...evidence(),capacity:{...evidence().capacity,observedAtMs:t-900001}},{...evidence(),quota:{...evidence().quota,throughMs:t+1}},{...evidence(),quota:{...evidence().quota,windowStartMs:t-day-3600000}}])expect(usageSample(e,s,t)).toBeNull()});
});
