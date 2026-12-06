import registry from '../../docs/design/telemetry-registry.json';
import type {Exposure} from '../telemetry/observer';
import type {Observer} from '../telemetry/observer';
type Hooks=Pick<Observer,'sectionChanged'|'linkActivated'>;
type Source='common'|'related'|'inline';
const one=<T>(matches:T[])=>matches.length===1?matches[0]:undefined;
// Read only approved registry IDs, never forward DOM text, URL or arbitrary attributes.
// Scoped label/title matching avoids positional mapping and fails closed on ambiguity.
export function bindTelemetryDom(detail:HTMLElement,links:HTMLElement,current:()=>Exposure,hooks:Hooks){
 const pending=new Map<HTMLDetailsElement,{open:boolean;at:number}>();
 const exhibit=()=>registry.exhibits.find(e=>e.id===current().exhibitId);
 function section(d:HTMLDetailsElement){
   const title=d.querySelector(':scope > summary')?.textContent;
   const related=!!d.closest('.related-links');
   return one(exhibit()?.sections.filter(s=>related?s.kind==='related':s.kind==='section'&&'title' in s&&s.title===title)??[])?.id;
 }
 function click(e:MouseEvent){
   try{
     if(current().screen!=='detail'||!(e.target instanceof Element))return;
     const summary=e.target.closest('summary'),d=summary?.parentElement;
     if(d instanceof HTMLDetailsElement&&detail.contains(d)){
       if(e.isTrusted&&e.button===0&&!e.defaultPrevented)pending.set(d,{open:!d.open,at:performance.now()});
       else pending.delete(d);
     }
   }catch{}
 }
 // Native toggle may arrive after a subsequent close/navigation. Observe the actual
 // committed DOM before leaving the detail screen, never the predicted click alone.
 function flush(){
   for(const [d,p] of pending){
     pending.delete(d);
     if(current().screen!=='detail'||!detail.contains(d)||performance.now()-p.at>500||p.open!==d.open)continue;
     const id=section(d);if(id)hooks.sectionChanged(id,d.open,true);
   }
 }
 function toggle(e:Event){
   try{
     const d=e.target;if(!(d instanceof HTMLDetailsElement)||!detail.contains(d)||current().screen!=='detail')return;
     const p=pending.get(d);pending.delete(d);const id=section(d);
     if(id)hooks.sectionChanged(id,d.open,!!p&&p.open===d.open&&performance.now()-p.at<=500);
   }catch{}
 }
 function link(e:MouseEvent){
   try{
     if(!e.isTrusted||e.defaultPrevented||!(e.target instanceof Element))return;
     const a=e.target.closest('a');if(!a||!a.href)return;
     flush();
     const screen=current().screen;let source:Source,sectionId:string|undefined,id:string|undefined;
     if(screen==='links'&&links.contains(a)){
       source='common';id=one(registry.common.filter(l=>a.getAttribute('aria-label')===l.label+'を開く（新しいタブ）'))?.id;
     }else if(screen==='detail'&&detail.contains(a)){
       const d=a.closest('details');source=a.closest('.related-links')?'related':'inline';
       if(d){sectionId=section(d);if(!sectionId||!d.open)return}
       if(source==='related'&&!sectionId)return;
       id=one(exhibit()?.links.filter(l=>l.source===source&&l.label===a.textContent&&(source==='related'||('sectionId' in l?l.sectionId:undefined)===sectionId))??[])?.id;
     }else return;
     if(id)hooks.linkActivated(id,source,sectionId,{type:e.type==='auxclick'?'auxclick':'click',button:e.button,trusted:e.isTrusted});
   }catch{}
 }
 detail.addEventListener('click',click);detail.addEventListener('toggle',toggle,true);
 for(const node of [detail,links]){node.addEventListener('click',link);node.addEventListener('auxclick',link)}
 return {flush,destroy(){pending.clear();detail.removeEventListener('click',click);detail.removeEventListener('toggle',toggle,true);for(const node of [detail,links]){node.removeEventListener('click',link);node.removeEventListener('auxclick',link)}}};
}
