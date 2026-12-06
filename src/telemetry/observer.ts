import registry from '../../docs/design/telemetry-registry.json';
import {LIMIT} from './transport';
import type {Observation,Snapshot,Coordinator} from './coordinator';
export type Screen='entrance'|'welcome'|'room'|'detail'|'links'|'privacy';
export interface Exposure{screen:Screen;exhibitId:string}
type Origin='auto'|'selected'|'resume';
type Source='common'|'related'|'inline';
interface View{id:string;exhibitId:string;total:number;since:number|null}
interface Detail{id:string;opened:Set<string>}
type Port=Pick<Coordinator,'record'|'activity'|'finishEntrance'|'pagehide'|'pageshow'|'destroy'|'snapshot'>;
export interface ObserverOptions{port:Port;initial:Exposure;visible?:boolean;mono?:()=>number;id?:()=>string}
const exhibits=new Map(registry.exhibits.map(e=>[e.id,e]));
const visibleScreen=(s:Screen)=>s==='room'||s==='detail';
const uuid=(s:string)=>s.length===36&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(s);
export function createObserver(o:ObserverOptions){
 const clock=o.mono??(()=>performance.now()),randomId=o.id??(()=>crypto.randomUUID());
 let exposure={...o.initial},visible=o.visible!==false,hiddenPage=false,disposed=false,entered=exposure.screen!=='entrance';
 let generation=-1,active=false,ending=false,view:View|undefined,detail:Detail|undefined;
 let pending:Origin='auto',firstExposure=visibleScreen(exposure.screen);
 const emit=(e:Observation)=>o.port.record(e);
 const time=()=>{const t=clock();if(!Number.isFinite(t)||t<0)throw Error('invalid clock');return t};
 const id=()=>{const s=randomId();if(!uuid(s))throw Error('invalid id');return s};
 const allowed=()=>!disposed&&!hiddenPage&&visible&&visibleScreen(exposure.screen)&&exhibits.has(exposure.exhibitId);
 // No measurement exception escapes into the UI, and no previous view is replayed.
 function safe(fn:()=>void){if(disposed)return;try{fn()}catch{view=undefined;detail=undefined;pending='resume'}}
 function pause(){
   if(!view||view.since===null)return;
   const delta=time()-view.since;if(delta<0)throw Error('clock reversed');
   view.total=Math.min(LIMIT.durationMaxMs,view.total+delta);view.since=null;
 }
 function finish(){
   pause();const v=view;view=undefined;detail=undefined;
   if(v&&active){
     const durationMs=Math.min(LIMIT.durationMaxMs,Math.floor(v.total));
     emit({type:'exhibit_duration',exhibitId:v.exhibitId,viewId:v.id,durationMs,capped:durationMs===LIMIT.durationMaxMs});
   }
 }
 function ensureView(origin:Origin){
   if(!active||ending||!allowed())return;
   if(view&&view.exhibitId!==exposure.exhibitId)finish();
   if(!view){
     const v:View={id:id(),exhibitId:exposure.exhibitId,total:0,since:null};
     if(!emit({type:'exhibit_view',exhibitId:v.exhibitId,viewId:v.id,displayOrigin:origin}))return;
     view=v;
   }
   if(view.since===null)view.since=time();
   if(exposure.screen==='detail'&&!detail)detail={id:id(),opened:new Set()};
 }
 function sync(state:Snapshot){
   if(state.generation!==generation||state.status!=='active'){
     // Revocation is a discard, never a final send to an invalid generation.
     view=undefined;detail=undefined;ending=false;
     generation=state.generation;active=false;
   }
   if(state.status==='active'&&!active){
     active=true;pending=exposure.screen==='entrance'?'auto':'resume';
     ensureView(pending);
   }
 }
 function stateChanged(state:Snapshot){safe(()=>sync(state))}
 function activity(){
   sync(o.port.snapshot());
   const can=o.port.activity();
   if(!can){if(active&&!ending){view=undefined;detail=undefined;ending=true}return false}
   return active&&!ending;
 }
 function transition(next:Exposure){safe(()=>{
   if(next.screen===exposure.screen&&next.exhibitId===exposure.exhibitId)return;
   const old=exposure;
   // Committed transition only. No activity from welcome step redraws.
   const can=next.screen!=='entrance'&&activity();
   const move=old.exhibitId!==next.exhibitId;
   // Preserve the committed UI state even if duration measurement fails.
   try{if(move){finish();pending='selected'}else if(!visibleScreen(next.screen))pause()}
   catch{view=undefined;detail=undefined;pending=move?'selected':'resume'}
   if(old.screen==='detail'&&next.screen!=='detail')detail=undefined;
   exposure={...next};
   if(old.screen==='entrance'&&next.screen!=='entrance'){
     o.port.finishEntrance();
     if(!entered){entered=true;if(can)emit({type:'enter'})}
     pending='auto';
   }
   if(visibleScreen(next.screen)&&!firstExposure){firstExposure=true;if(!move)pending='auto'}
   if(!can||!allowed())return;
   const actualOpen=old.screen==='room'&&next.screen==='detail'&&!move;
   ensureView(pending);
   if(actualOpen&&view){
     // An actual open, not a late-registration resume.
     detail={id:id(),opened:new Set()};
     if(!emit({type:'detail_open',exhibitId:view.exhibitId,viewId:view.id,detailId:detail.id}))detail=undefined;
   }
 });}
 function visibility(isVisible:boolean){safe(()=>{
   if(visible===isVisible)return;
   if(!isVisible){try{pause()}finally{visible=false}return}
   visible=true;
   if(!hiddenPage&&visibleScreen(exposure.screen)&&activity())ensureView(pending);
 });}
 function sectionChanged(sectionId:string,open:boolean,userInitiated:boolean){safe(()=>{
   if(exposure.screen!=='detail'||!allowed()||!detail||!view)return;
   const e=exhibits.get(exposure.exhibitId);if(!e?.sections.some(s=>s.id===sectionId))return;
   if(!open){detail.opened.delete(sectionId);return}
   if(detail.opened.has(sectionId))return;
   detail.opened.add(sectionId);
   if(!userInitiated||!activity()||!view||!detail)return;
   emit({type:'section_open',exhibitId:view.exhibitId,viewId:view.id,detailId:detail.id,sectionId});
 });}
 function linkActivated(linkId:string,source:Source,sectionId:string|undefined,activation:{type:'click'|'auxclick';button:number;trusted:boolean}){safe(()=>{
   if(!activation.trusted||!((activation.type==='click'&&activation.button===0)||(activation.type==='auxclick'&&activation.button===1))||!visible||hiddenPage)return;
   if(source==='common'){
     if(exposure.screen!=='links'||sectionId!==undefined||!registry.common.some(l=>l.id===linkId))return;
     if(!activity())return;
     emit({type:'link_click',linkId,source,...(exhibits.has(exposure.exhibitId)?{exhibitId:exposure.exhibitId}:{})});return;
   }
   if(exposure.screen!=='detail'||!allowed()||!view||!detail)return;
   const e=exhibits.get(exposure.exhibitId);
   const link=e?.links.find(l=>l.id===linkId&&l.source===source);
   if(!link)return;
   const expected=source==='related'?exposure.exhibitId+'-related-links':('sectionId' in link&&typeof link.sectionId==='string'?link.sectionId:undefined);
   if(sectionId!==expected)return;
   if(!activity()||!view||!detail)return;
   emit({type:'link_click',exhibitId:view.exhibitId,viewId:view.id,detailId:detail.id,linkId,source,...(expected===undefined?{}:{sectionId:expected})});
 });}
 function sessionEnding(){safe(()=>{try{finish()}finally{ending=true;pending='resume'}})}
 function pagehide(){safe(()=>{
   if(hiddenPage)return;
   try{finish()}finally{hiddenPage=true;pending='resume';o.port.pagehide()}
 });}
 function pageshow(isVisible:boolean){safe(()=>{
   if(!hiddenPage)return;
   hiddenPage=false;visible=isVisible;pending='resume';o.port.pageshow();
 });}
 function destroy(){
   if(disposed)return;
   safe(()=>finish());disposed=true;view=undefined;detail=undefined;
   try{o.port.destroy()}catch{}
 }
 return {stateChanged,transition,visibility,sectionChanged,linkActivated,sessionEnding,pagehide,pageshow,destroy};
}
export type Observer=ReturnType<typeof createObserver>;
