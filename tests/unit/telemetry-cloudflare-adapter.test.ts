import {describe,it,expect,vi} from 'vitest';
import {createCloudflareAdapter,cloudflareLimiter,RATE_BINDINGS,type Environment} from '../../infra/telemetry/cloudflare-adapter';
import {initialMonitor,observe,manualResume,type Sample} from '../../infra/telemetry/monitor';
import {sha256} from '../../infra/telemetry/service';
import type {D1Binding,D1Statement} from '../../infra/telemetry/d1-repository';
import type {Registry} from '../../infra/telemetry/types';
import registry from '../../docs/design/telemetry-registry.json';
import session from '../../docs/design/session-batch.json';
const origin='https://atelier.invalid',release='a'.repeat(40),now=Date.UTC(2026,11,7,1),day=86400000;
const sample:Sample={measuredAtMs:now,dbBytes:1,quota:{windowStartMs:Math.floor(now/day)*day,reads:1,writes:1,requests:1},maintenance:{archiveThroughDayMs:Math.floor((now+32400000)/day)*day-32400000-3*day,archiveBlocked:false,archiveFailures:0,sweepFailures:0,lastSweepAtMs:now,lastReceiptSweepAtMs:now,rawBacklog:false,receiptBacklog:false}};
function fixture(){
 const state=manualResume(observe(initialMonitor(),sample,now),now,true);
 const batch=vi.fn<D1Binding['batch']>(async()=>[{success:true,results:[{revision:1,state_json:JSON.stringify(state)}]}]);
 const prepare=vi.fn((_s:string)=>{const p:D1Statement={bind:()=>p};return p});
 const limit=vi.fn(async (_x:{key:string;delta:number})=>({success:true}));
 const env:Environment={DB:{prepare,batch},COLLECTION_ENABLED:'true',LEGAL_APPROVED:'true',COUNTRY_ALLOWLIST:'JP'};
 for(const n of Object.values(RATE_BINDINGS))env[n]={limit};
 const fetch=createCloudflareAdapter({origin,current:{id:release,registry:registry as Registry,contentSha256:registry.contentSha256}},{session,event:'SELECT 1'},()=>now);
 const request=(country:unknown='JP',headers:Record<string,string>={'CF-Connecting-IP':'192.0.2.1'})=>Object.assign(new Request(origin+'/api/v1/eligibility',{headers}),{cf:{country}});
 return {env,fetch,request,limit,batch};
}
describe('candidate Cloudflare adapter',()=>{
 it('approved region, valid metadata and current monitor can permit',async()=>{const f=fixture();expect(await (await f.fetch(f.request(),f.env)).json()).toEqual({eligible:true});expect(f.limit).toHaveBeenCalledWith({key:await sha256('192.0.2.1'),delta:1});expect(f.batch).toHaveBeenCalledTimes(1)});
 it.each(['COLLECTION_ENABLED','LEGAL_APPROVED'] as const)('missing %s fails before rate and DB',async k=>{const f=fixture();delete f.env[k];expect(await (await f.fetch(f.request(),f.env)).json()).toEqual({eligible:false});expect(f.limit).not.toHaveBeenCalled();expect(f.batch).not.toHaveBeenCalled()});
 it.each(['XX','US','T1',undefined,null])('unknown/unapproved region %s denied',async country=>{const f=fixture();const request=Object.assign(new Request(origin+'/api/v1/eligibility',{headers:{'CF-Connecting-IP':'192.0.2.1','CF-IPCountry':'JP'}}),{cf:{country}});expect(await (await f.fetch(request,f.env)).json()).toEqual({eligible:false});expect(f.batch).not.toHaveBeenCalled()});
 it.each(['','1.2.3.999','192.0.2.1, 192.0.2.2','2a06:98c0:3600::103','not-an-ip'])('invalid IP %s denied',async value=>{const f=fixture();expect(await (await f.fetch(f.request('JP',{'CF-Connecting-IP':value,'X-Forwarded-For':'192.0.2.1'}),f.env)).json()).toEqual({eligible:false});expect(f.batch).not.toHaveBeenCalled()});
 it('rejects worker subrequest and missing bindings',async()=>{const f=fixture();const r=Object.assign(f.request(),{cf:{country:'JP',worker:{upstream_zone:'example.invalid'}}});expect(await (await f.fetch(r,f.env)).json()).toEqual({eligible:false});delete f.env.RL_EVENT_COUNT_IP;expect(await (await f.fetch(f.request(),f.env)).json()).toEqual({eligible:false});expect(f.batch).not.toHaveBeenCalled()});
 it('weighted binding receives cost once and hashes IP, fails closed on invalid success',async()=>{const f=fixture();const limiter=cloudflareLimiter(f.env);expect(await limiter.consume('event-count-ip','192.0.2.1',20)).toBe(true);expect(f.limit).toHaveBeenCalledExactlyOnceWith({key:await sha256('192.0.2.1'),delta:20});expect(await limiter.consume('event-count-ip','192.0.2.1',21)).toBe(false);f.limit.mockResolvedValueOnce({success:1 as unknown as boolean});expect(await limiter.consume('events-ip','192.0.2.1',1)).toBe(false)});
 it('monitor missing or stopped denies eligibility',async()=>{const f=fixture();f.batch.mockResolvedValueOnce([{success:true,results:[]}]);expect(await (await f.fetch(f.request(),f.env)).json()).toEqual({eligible:false});f.batch.mockResolvedValueOnce([{success:true,results:[{revision:0,state_json:JSON.stringify(initialMonitor())}]}]);expect(await (await f.fetch(f.request(),f.env)).json()).toEqual({eligible:false})});
});
