import {createTelemetryStorage,type TelemetryStorage} from '../telemetry/storage';
import type {PrivacyState} from '../components/privacy';
// Temporary preference-only port. No visitor ID or API requests, even on re-enable.
// Lazily open IDB only when the visitor opens Privacy.
export interface PrivacyPort{
 read():Promise<PrivacyState>;
 setAllowed(allowed:boolean):Promise<PrivacyState>;
 subscribe(fn:()=>void):()=>void;
 close():void;
}
export function createPrivacyPreference():PrivacyPort{
 let store:TelemetryStorage|undefined,unsub=()=>{},failed=false,closed=false;
 const listeners=new Set<()=>void>();
 const get=()=>{
   if(closed)throw Error('Privacy unavailable');
   if(!store){store=createTelemetryStorage();unsub=store.subscribe(()=>{for(const fn of listeners){try{fn()}catch{}}});}
   return store;
 };
 return {
   async read(){if(failed)return 'save-failed';return (await get().read()).mode==='stopped'?'stopped':'unavailable'},
   async setAllowed(allowed){try{await get().setPreference(allowed);failed=false;return allowed?'unavailable':'stopped'}catch{failed=true;return 'save-failed'}},
   subscribe(fn){listeners.add(fn);return ()=>{listeners.delete(fn)}},
   close(){closed=true;listeners.clear();unsub();store?.close();}
 };
}
