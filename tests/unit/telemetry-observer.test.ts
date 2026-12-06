import {describe,it,expect,vi} from 'vitest';
import {createObserver,type Exposure} from '../../src/telemetry/observer';
import type {Observation,Snapshot} from '../../src/telemetry/coordinator';
import {transition,initialState,type Action} from '../../src/app/state';
import {createTelemetryRuntime} from '../../src/telemetry/runtime';
import {createTransport,type EventsRequest} from '../../src/telemetry/transport';
import type {Preference,TelemetryStorage} from '../../src/telemetry/storage';
import {eventsInput} from '../../infra/telemetry/validation';
import registry from '../../docs/design/telemetry-registry.json';
import type {Registry} from '../../infra/telemetry/types';
const activation={type:'click' as const,button:0,trusted:true};
function fixture(initial:Exposure={screen:'entrance',exhibitId:'exhibit-03'},visible=true){
 let t=1000;let state:Snapshot={status:'active',generation:0,counter:null,preferenceSaved:true};
 const events:Observation[]=[];
 const record=vi.fn((x:Observation)=>{events.push(x);return true});
 const port={record,activity:vi.fn(()=>state.status==='active'),finishEntrance:vi.fn(),pagehide:vi.fn(),pageshow:vi.fn(),destroy:vi.fn(),snapshot:()=>state};
 const o=createObserver({port,initial,visible,mono:()=>t});
 const set=(s:Partial<Snapshot>)=>{state={...state,...s};o.stateChanged(state)};
 const move=(screen:Exposure['screen'],exhibitId='exhibit-03')=>o.transition({screen,exhibitId});
 const advance=(ms:number)=>{t+=ms};
 o.stateChanged(state);
 return {o,port,events,set,move,advance};
}
describe('observer contract',()=>{
 it('counts entry once, first exhibit only after guide ends; actual state reducer',()=>{
   const f=fixture({screen:'entrance',exhibitId:'exhibit-01'});let s=initialState;
   const apply=(a:Action)=>{s=transition(s,a,{exhibits:7,welcomeSteps:2});f.o.transition({screen:s.screen,exhibitId:'exhibit-0'+(s.index+1)})};
   apply({type:'enter',seen:false});apply({type:'next-guide'});expect(f.events.map(e=>e.type)).toEqual(['enter']);
   apply({type:'next-guide'});apply({type:'move',delta:-1});expect(f.events.map(e=>e.type)).toEqual(['enter','exhibit_view']);expect(f.events[1]?.displayOrigin).toBe('auto');expect(f.port.finishEntrance).toHaveBeenCalledTimes(1);
 });
 it('revisit and skip record enter and auto view without double counting redraw',()=>{const f=fixture();f.move('room');f.move('room');expect(f.events.map(e=>e.type)).toEqual(['enter','exhibit_view']);expect(f.events[1]?.displayOrigin).toBe('auto')});
 it('moves exhibit, emits old duration and selected view with new ID',()=>{const f=fixture();f.move('room');f.advance(1234.9);f.move('room','exhibit-04');expect(f.events.map(e=>e.type)).toEqual(['enter','exhibit_view','exhibit_duration','exhibit_view']);expect(f.events[2]).toMatchObject({viewId:f.events[1]?.viewId,durationMs:1234,capped:false});expect(f.events[3]).toMatchObject({exhibitId:'exhibit-04',displayOrigin:'selected'});expect(f.events[3]?.viewId).not.toBe(f.events[1]?.viewId)});
 it('detail openings have new ID, sections only user close/open, related link uses context',()=>{const f=fixture();f.move('room');f.move('detail');f.o.sectionChanged('exhibit-03-running-record',true,false);f.o.sectionChanged('exhibit-03-running-record',true,true);f.o.sectionChanged('exhibit-03-running-record',false,true);f.o.sectionChanged('exhibit-03-running-record',true,true);f.o.sectionChanged('exhibit-03-running-record',true,true);f.o.linkActivated('marathon-8byte','related','exhibit-03-related-links',activation);const d=f.events.find(e=>e.type==='detail_open')!;expect(f.events.filter(e=>e.type==='section_open')).toHaveLength(1);expect(f.events.at(-1)).toMatchObject({type:'link_click',viewId:d.viewId,detailId:d.detailId,linkId:'marathon-8byte'});f.move('room');f.move('detail');expect(f.events.at(-1)?.detailId).not.toBe(d.detailId);expect(f.events.filter(e=>e.type==='exhibit_view')).toHaveLength(1)});
 it('inline/common/middle-button and keyboard click shapes, invalid or synthetic rejected',()=>{const f=fixture({screen:'room',exhibitId:'exhibit-04'});f.move('detail','exhibit-04');f.o.linkActivated('shumai-bento','inline','exhibit-04-recommended-articles',{type:'auxclick',button:1,trusted:true});f.o.linkActivated('shumai-bento','inline',undefined,activation);f.o.linkActivated('common-note','common',undefined,activation);f.o.linkActivated('kyoto-walk','inline','exhibit-04-recommended-articles',{...activation,trusted:false});f.o.linkActivated('kyoto-walk','inline','exhibit-04-recommended-articles',{type:'auxclick',button:2,trusted:true});f.move('room','exhibit-04');f.move('links','exhibit-04');f.o.linkActivated('common-note','common',undefined,activation);const links=f.events.filter(e=>e.type==='link_click');expect(links).toHaveLength(2);expect(links[0]).toMatchObject({source:'inline',linkId:'shumai-bento'});expect(links[1]).toEqual({type:'link_click',linkId:'common-note',source:'common',exhibitId:'exhibit-04'})});
 it('counts room/detail time, pauses guide/links/privacy/hidden, preserves same view',()=>{const f=fixture();f.move('room');f.advance(100);f.move('detail');f.advance(200);f.move('room');f.move('links');f.advance(1000);f.move('room');f.advance(300);f.move('welcome');f.advance(1000);f.move('room');f.move('privacy');f.advance(1000);f.move('room');f.o.visibility(false);f.advance(1000);f.o.visibility(true);f.advance(400);f.move('room','exhibit-04');expect(f.events.filter(e=>e.type==='exhibit_duration')).toEqual([{type:'exhibit_duration',exhibitId:'exhibit-03',viewId:f.events[1]?.viewId,durationMs:1000,capped:false}]);expect(f.events.filter(e=>e.type==='exhibit_view')).toHaveLength(2)});
 it('caps duration, preserves zero as observed',()=>{const f=fixture();f.move('room');f.move('room','exhibit-04');f.advance(2000000);f.move('room','exhibit-05');const d=f.events.filter(e=>e.type==='exhibit_duration');expect(d.map(e=>[e.durationMs,e.capped])).toEqual([[0,false],[1800000,true]])});
 it('no retroactive entry/detail on late eligibility; resumes current exposure',()=>{const f=fixture();f.set({status:'checking'});f.move('room');f.move('detail');f.advance(500);expect(f.events).toEqual([]);f.set({status:'active'});expect(f.events).toHaveLength(1);expect(f.events[0]).toMatchObject({type:'exhibit_view',displayOrigin:'resume'});f.o.sectionChanged('exhibit-03-running-record',true,true);expect(f.events.at(-1)).toMatchObject({type:'section_open',viewId:f.events[0]?.viewId});expect(f.events.some(e=>e.type==='detail_open')).toBe(false)});
 it('stop discards old context without duration; new generation resumes without replay',()=>{const f=fixture();f.move('room');f.advance(100);f.set({status:'stopped',generation:1});f.move('detail');f.set({status:'active',generation:2});expect(f.events.map(e=>e.type)).toEqual(['enter','exhibit_view','exhibit_view']);expect(f.events.at(-1)?.displayOrigin).toBe('resume');expect(f.events.at(-1)?.viewId).not.toBe(f.events[1]?.viewId)});
 it('normal idle close emits one duration and new generation resumes',()=>{const f=fixture();f.move('room');f.advance(1800000);f.port.activity.mockImplementation(()=>{f.o.sessionEnding();return false});f.move('room','exhibit-04');expect(f.events.map(e=>e.type)).toEqual(['enter','exhibit_view','exhibit_duration']);f.set({status:'checking',generation:1});f.set({status:'active'});expect(f.events.at(-1)).toMatchObject({type:'exhibit_view',exhibitId:'exhibit-04',displayOrigin:'resume'})});
 it('hidden initial view waits for exposure; hidden selection keeps selected origin',()=>{const f=fixture({screen:'entrance',exhibitId:'exhibit-03'},false);f.move('room');expect(f.events.map(e=>e.type)).toEqual(['enter']);f.o.visibility(true);expect(f.events.at(-1)?.displayOrigin).toBe('auto');f.o.visibility(false);f.move('room','exhibit-04');f.o.visibility(true);expect(f.events.at(-1)).toMatchObject({displayOrigin:'selected',exhibitId:'exhibit-04'})});
 it('pagehide finalizes before suspension, bfcache resumes new view only',()=>{const f=fixture();f.move('room');f.advance(100);f.port.pagehide.mockImplementation(()=>{expect(f.events.at(-1)?.type).toBe('exhibit_duration');f.set({status:'suspended',generation:1})});f.o.pagehide();f.o.pagehide();f.advance(1000);f.port.pageshow.mockImplementation(()=>f.set({status:'active',generation:2}));f.o.pageshow(true);expect(f.port.pagehide).toHaveBeenCalledTimes(1);expect(f.events.at(-1)).toMatchObject({type:'exhibit_view',displayOrigin:'resume'});expect(f.events.filter(e=>e.type==='enter')).toHaveLength(1)});
 it('unknown registry identifiers and rejected enqueue never fabricate parent context',()=>{const f=fixture();f.port.record.mockImplementationOnce(()=>true).mockImplementationOnce(()=>false);f.move('room');f.move('detail');f.o.sectionChanged('unknown',true,true);f.o.linkActivated('unknown','related','exhibit-03-related-links',activation);expect(f.events.some(e=>e.type==='section_open'||e.type==='link_click')).toBe(false);f.move('room','unknown');expect(f.events.some(e=>e.exhibitId==='unknown')).toBe(false)});
 it('clock/record exception isolated, destroy once, no later events',()=>{const f=fixture();f.move('room');f.advance(-1);expect(()=>f.move('links')).not.toThrow();f.port.record.mockImplementation(()=>{throw Error('failed')});expect(()=>f.move('room')).not.toThrow();f.o.destroy();f.o.destroy();expect(f.port.destroy).toHaveBeenCalledTimes(1);const n=f.events.length;f.move('detail');expect(f.events.length).toBe(n)});
});

describe('observer and coordinator integration',()=>{
 it('late activation during the guide counts the actual first exhibition as auto, not a backdated entry',()=>{const f=fixture();f.set({status:'checking'});f.move('welcome');f.set({status:'active'});f.move('room');expect(f.events).toHaveLength(1);expect(f.events[0]).toMatchObject({type:'exhibit_view',displayOrigin:'auto'})});
 it('pagehide still suspends when timing fails',()=>{const f=fixture();f.move('room');f.advance(-1);f.o.pagehide();expect(f.port.pagehide).toHaveBeenCalledTimes(1);expect(f.events.some(e=>e.type==='exhibit_duration')).toBe(false)});
 it('passes actual runtime batches through the backend DTO/registry validation',async()=>{
   const release='a'.repeat(40),sessionId=crypto.randomUUID();let p:Preference={mode:'unset'},t=10000;const bodies:EventsRequest[]=[];
   const store:TelemetryStorage={
     read:async()=>p,acquire:async()=>{if(p.mode==='stopped')return null;if(!p.visitorId)p={mode:'allowed',visitorId:crypto.randomUUID()};return p.visitorId!},
     setPreference:async allow=>{p=allow?{mode:'allowed'}:{mode:'stopped'}},subscribe:()=>()=>{},close:()=>{}
   };
   const fetcher:typeof fetch=async(path,init)=>{
     if(String(path).endsWith('eligibility'))return Response.json({eligible:true});
     if(String(path).endsWith('sessions'))return Response.json({sessionId,totalRegistrations:1,newRegistration:true});
     const x=JSON.parse(String(init?.body)) as EventsRequest;
     eventsInput(x,{origin:'https://atelier.invalid',enabled:true,legalApproved:true,current:{id:release,registry:registry as Registry,contentSha256:registry.contentSha256}},1000000+t);
     bodies.push(x);return Response.json({accepted:x.events.length,duplicates:0});
   };
   const r=createTelemetryRuntime({enabled:true,releaseId:release,storage:store,transport:createTransport({fetcher,mono:()=>t}),mono:()=>t,wall:()=>1000000+t,initial:{screen:'entrance',exhibitId:'exhibit-03'}});
   const change=(screen:Exposure['screen'],exhibitId='exhibit-03')=>r.transition({screen,exhibitId});
   try{
     r.start();await vi.waitFor(()=>expect(r.snapshot().status).toBe('active'),{interval:1});
     await new Promise(res=>setTimeout(res,0));
     change('welcome');change('room');t+=100;change('detail');
     r.sectionChanged('exhibit-03-running-record',true,true);r.linkActivated('marathon-8byte','related','exhibit-03-related-links',activation);
     change('room');change('links');r.linkActivated('common-note','common',undefined,activation);change('room');
     change('room','exhibit-04');change('detail','exhibit-04');r.sectionChanged('exhibit-04-recommended-articles',true,true);r.linkActivated('shumai-bento','inline','exhibit-04-recommended-articles',activation);
     r.flush();await vi.waitFor(()=>expect(bodies.length).toBe(1),{interval:1});
     expect(new Set(bodies[0]?.events.map(e=>e.type)).size).toBe(6);
     expect(bodies[0]?.sessionId).toBe(sessionId);expect(new Set(bodies[0]?.events.map(e=>e.pageId)).size).toBe(1);
     const duration=bodies[0]?.events.find(e=>e.type==='exhibit_duration');expect(duration).toMatchObject({durationMs:100,capped:false});
     await r.setPreference(false);change('room','exhibit-04');change('room','exhibit-05');r.flush();expect(bodies.length).toBe(1);
   }finally{r.destroy()}
 });
});
