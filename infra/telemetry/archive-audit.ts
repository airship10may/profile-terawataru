import type {D1Binding} from './d1-repository';
import type {Registry} from './types';
import {registryFingerprint} from './validation';
import {sha256} from './service';
import {DAY_MS,jstDay} from './maintenance';
const events=['enter','exhibit_view','detail_open','section_open','link_click','exhibit_duration'];
const integer=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
const key=(m:string,d='',s='')=>JSON.stringify([m,d,s]);
type Row={metric:string;dimension_id:string;subdimension_id:string;value:number;denominator:number|null};
const fail=():never=>{throw Error('ARCHIVE_AUDIT_FAILED')};
// Run only on a quiescent isolated database. Required metric keys are generated
// from the exact historical registry bytes, not from the current display text.
// This checks completeness/shape and selected invariants, not historical truth.
export async function auditArchive(db:D1Binding,days:readonly {day:number;registryJson:string;sha:string}[],now:number){
 if(days.length<1||days.length>31||!integer(now))return fail();
 let metricRows=0;
 for(let i=0;i<days.length;i++){
  const d=days[i]!;
  if(!integer(d.day)||jstDay(d.day)!==d.day||d.day+3*DAY_MS>now||i>0&&d.day!==days[i-1]!.day+DAY_MS||d.registryJson.length>131072||await sha256(d.registryJson)!==d.sha)return fail();
  const r=JSON.parse(d.registryJson) as Registry;registryFingerprint(r);
  const required=new Map<string,boolean>(),optional=new Set<string>();
  const add=(m:string,dim='',sub='',den=false)=>required.set(key(m,dim,sub),den);
  for(const m of ['sessions','unique_browsers'])add(m);
  for(const m of ['returning_sessions','returning_browsers','entry_rate'])add(m,'','',true);
  for(const e of r.exhibits){
   for(const m of ['exhibit_views','exhibit_unique_browsers','duration_ms_sum','duration_samples'])add(m,e.id);
   for(const m of ['exhibit_reach','detail_rate','duration_capped','duration_missing'])add(m,e.id,'',true);
   for(const o of ['auto','selected','resume'])add('view_origin',e.id,o);
   for(const s of e.sections)add('section_rate',e.id,s.id,true);
   for(const l of e.links)for(const m of ['link_clicks','link_sessions'])add(m,l.id,l.source);
   optional.add(key('duration_median_twice_ms',e.id));
  }
  for(const l of r.common)for(const m of ['link_clicks','link_sessions'])add(m,l.id,l.source);
  for(const e of events)for(const m of ['activity_events','orphan_events'])optional.add(key(m,e));
  if(required.size+optional.size>4000)return fail();
  const out=await db.batch([
   db.prepare('SELECT day_start_ms,observation_end_ms,finalized_at_ms,registry_sha256 FROM daily_metric_days WHERE day_start_ms=?1').bind(d.day),
   db.prepare('SELECT metric,dimension_id,subdimension_id,value,denominator FROM daily_metrics WHERE day_start_ms=?1 LIMIT 4001').bind(d.day)
  ]);
  if(out.length!==2||out.some(x=>x.success!==true||!Array.isArray(x.results))||out[0]!.results.length!==1)return fail();
  const marker=out[0]!.results[0] as Record<string,unknown>;
  if(!marker||marker.day_start_ms!==d.day||marker.observation_end_ms!==d.day+3*DAY_MS||marker.registry_sha256!==d.sha||!integer(marker.finalized_at_ms)||marker.finalized_at_ms<d.day+3*DAY_MS||marker.finalized_at_ms>now)return fail();
  const seen=new Map<string,Row>();
  for(const row of out[1]!.results as Row[]){
   if(!row||typeof row.metric!=='string'||typeof row.dimension_id!=='string'||typeof row.subdimension_id!=='string'||!integer(row.value))return fail();
   const k=key(row.metric,row.dimension_id,row.subdimension_id);
   if(seen.has(k)||!required.has(k)&&!optional.has(k))return fail();
   if(required.get(k)===true){if(!integer(row.denominator)||row.value>row.denominator)return fail()}
   else if(row.denominator!==null)return fail();
   seen.set(k,row);
  }
  if([...required.keys()].some(k=>!seen.has(k)))return fail();
  const get=(m:string,dim='',sub='')=>seen.get(key(m,dim,sub));
  for(const e of r.exhibits){
   const views=get('exhibit_views',e.id)!.value,n=get('duration_samples',e.id)!.value,sum=get('duration_ms_sum',e.id)!.value,median=get('duration_median_twice_ms',e.id);
   if(n>views||get('duration_missing',e.id)!.value!==views-n||get('duration_missing',e.id)!.denominator!==views||get('duration_capped',e.id)!.denominator!==n||sum>n*1800000||(n===0)!==(median===undefined)||median&&median.value>3600000)return fail();
   if(['auto','selected','resume'].reduce((a,o)=>a+get('view_origin',e.id,o)!.value,0)!==views)return fail();
  }
  if(get('unique_browsers')!.value>get('sessions')!.value||get('returning_sessions')!.denominator!==get('sessions')!.value||get('entry_rate')!.denominator!==get('sessions')!.value||get('returning_browsers')!.denominator!==get('unique_browsers')!.value)return fail();
  metricRows+=seen.size;
 }
 return {days:days.length,metricRows};
}
