import {createTelemetryRuntime} from '../telemetry/runtime';
import {createTelemetryStorage} from '../telemetry/storage';
import {createTransport} from '../telemetry/transport';
import type {Snapshot} from '../telemetry/coordinator';
import type {Exposure} from '../telemetry/observer';
import type {PrivacyPort} from './privacy-preference';
import type {PrivacyState} from '../components/privacy';
export interface TelemetryConfig {enabled:boolean;releaseId:string}
export function createTelemetryBridge(config:TelemetryConfig,initial:Exposure,onState:(s:Snapshot)=>void){
 const store=createTelemetryStorage(),listeners=new Set<()=>void>();
 let closed=false;
 const runtime=createTelemetryRuntime({...config,initial,visible:document.visibilityState==='visible',storage:store,transport:createTransport(),onState:s=>{
   if(closed)return;
   try{onState(s)}catch{}
   for(const fn of listeners){try{fn()}catch{}}
 }});
 async function read():Promise<PrivacyState>{
   if(!runtime.snapshot().preferenceSaved)return 'save-failed';
   const preference=await store.read(),s=runtime.snapshot();
   if(!s.preferenceSaved)return 'save-failed';
   if(preference.mode==='stopped'||s.status==='stopped')return 'stopped';
   if(s.status==='active')return 'active';
   // During checking the visitor can still stop; never describe eligibility as consent.
   return 'unavailable';
 }
 const privacy:PrivacyPort={read,async setAllowed(allowed){if(!await runtime.setPreference(allowed))return 'save-failed';return read()},subscribe(fn){listeners.add(fn);return ()=>{listeners.delete(fn)}},close(){/* runtime owns storage */}};
 const visible=()=>runtime.visibility(document.visibilityState==='visible');
 const hide=()=>runtime.pagehide();
 const show=(e:PageTransitionEvent)=>{if(e.persisted)runtime.pageshow(document.visibilityState==='visible')};
 return {runtime,privacy,start(){if(closed)return;document.addEventListener('visibilitychange',visible);window.addEventListener('pagehide',hide);window.addEventListener('pageshow',show);runtime.start()},destroy(){if(closed)return;closed=true;document.removeEventListener('visibilitychange',visible);window.removeEventListener('pagehide',hide);window.removeEventListener('pageshow',show);listeners.clear();runtime.destroy()}};
}
