// Independent from the welcome flag. Nothing is written until the caller
// explicitly acquires an ID after server eligibility or changes preference.
export const TELEMETRY_DB='profile-terawataru:telemetry:v1';
const STORE='settings',KEY='preference',CHANNEL=TELEMETRY_DB+':changed';
export type Preference={mode:'unset'|'allowed';visitorId?:string}|{mode:'stopped'};
export interface TelemetryStorage{
 read():Promise<Preference>;
 acquire():Promise<string|null>;
 setPreference(allowed:boolean):Promise<void>;
 subscribe(fn:()=>void):()=>void;
 close():void;
}
const uuid=(x:unknown):x is string=>typeof x==='string'&&x.length===36&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x);
const unavailable=()=>new Error('Telemetry storage unavailable');
function decode(x:unknown):Preference{
 if(x===undefined)return {mode:'unset'};
 if(!x||typeof x!=='object'||Array.isArray(x))throw unavailable();
 const r=x as Record<string,unknown>;
 if(r.mode==='stopped'&&Object.keys(r).length===1)return {mode:'stopped'};
 if(r.mode==='allowed'&&Object.keys(r).every(k=>k==='mode'||k==='visitorId')&&(!Object.hasOwn(r,'visitorId')||uuid(r.visitorId)))
   return r.visitorId===undefined?{mode:'allowed'}:{mode:'allowed',visitorId:r.visitorId as string};
 throw unavailable(); // never treat corrupt/unknown records as fresh consent
}
export function createTelemetryStorage(options:{
 factory?:()=>IDBFactory; channel?:()=>BroadcastChannel; id?:()=>string; timeoutMs?:number;
}={}):TelemetryStorage{
 const timeout=options.timeoutMs??3000;
 let db:IDBDatabase|undefined,opening:Promise<IDBDatabase>|undefined,closed=false;
 let channel:BroadcastChannel|undefined,localStop=false,epoch=0;
 const listeners=new Set<()=>void>();
 const notify=()=>{for(const fn of listeners){try{fn()}catch{/* observer isolated */}}};
 try{channel=(options.channel??(()=>new BroadcastChannel(CHANNEL)))();channel.onmessage=e=>{if(e.data==='changed')notify()}}catch{/* before-send storage read remains mandatory */}
 function broadcast(){notify();try{channel?.postMessage('changed')}catch{/* no identity in message */}}
 function open():Promise<IDBDatabase>{
   if(closed)return Promise.reject(unavailable());
   if(db)return Promise.resolve(db);
   if(opening)return opening;
   opening=new Promise<IDBDatabase>((resolve,reject)=>{
     let req:IDBOpenDBRequest,done=false;
     const finish=(value?:IDBDatabase)=>{if(done){value?.close();return}done=true;clearTimeout(timer);if(value&&!closed){db=value;value.onversionchange=()=>{value.close();if(db===value)db=undefined;notify()};resolve(value)}else{value?.close();reject(unavailable())}};
     const timer=setTimeout(()=>finish(),timeout);
     try{req=(options.factory??(()=>indexedDB))().open(TELEMETRY_DB,1)}catch{finish();return}
     req.onupgradeneeded=()=>{if(done||closed){req.transaction?.abort();return}try{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE)}catch{req.transaction?.abort()}};
     req.onsuccess=()=>finish(req.result);req.onerror=()=>finish();req.onblocked=()=>finish();
   }).finally(()=>{opening=undefined});
   return opening;
 }
 async function transaction<T>(mode:IDBTransactionMode,update:(p:Preference)=>{value:T;write?:Preference}):Promise<T>{
   const database=await open();
   if(closed)throw unavailable();
   return new Promise<T>((resolve,reject)=>{
     let tx:IDBTransaction,done=false,result:T;
     try{tx=database.transaction(STORE,mode)}catch{reject(unavailable());return}
     const finish=(ok:boolean)=>{if(done)return;done=true;clearTimeout(timer);if(ok&&!closed)resolve(result);else reject(unavailable())};
     const cancel=()=>{try{tx.abort()}catch{/* already completed */}finish(false)};
     const timer=setTimeout(cancel,timeout);
     tx.oncomplete=()=>finish(true);tx.onerror=()=>finish(false);tx.onabort=()=>finish(false);
     const store=tx.objectStore(STORE),get=store.get(KEY);
     get.onsuccess=()=>{
       try{
         if(closed)throw unavailable();
         const next=update(decode(get.result));result=next.value;
         if(next.write)store.put(next.write,KEY);
       }catch{cancel()}
     };
   });
 }
 return {
   async read(){if(localStop)return {mode:'stopped'};const p=await transaction('readonly',p=>({value:p}));return localStop?{mode:'stopped'}:p},
   async acquire(){
     if(localStop)return null;const generation=epoch;
     const id=await transaction<string|null>('readwrite',p=>{
       if(localStop||epoch!==generation||p.mode==='stopped')return {value:null};
       if(p.visitorId)return {value:p.visitorId};
       const visitorId=(options.id??(()=>crypto.randomUUID()))();
       if(!uuid(visitorId))throw unavailable();
       return {value:visitorId,write:{mode:'allowed',visitorId}};
     });
     return localStop||epoch!==generation?null:id;
   },
   async setPreference(allowed){
     const generation=++epoch;
     // Stop immediately in this tab; persist the preference before reporting success.
     localStop=true;notify();
     try{
       await transaction('readwrite',p=>{
         if(epoch!==generation)throw unavailable();
         return {value:undefined,write:allowed?(p.mode==='allowed'?p:{mode:'allowed'}):{mode:'stopped'}};
       });
       // The committed record is authoritative even after another tab re-enables.
       if(epoch===generation){localStop=false;broadcast()}
     }catch(e){if(epoch===generation){localStop=true;notify()}throw e}
   },
   subscribe(fn){if(closed)return ()=>{};listeners.add(fn);return ()=>{listeners.delete(fn)}},
   close(){closed=true;epoch++;localStop=true;listeners.clear();try{channel?.close()}catch{}db?.close();db=undefined}
 };
}
