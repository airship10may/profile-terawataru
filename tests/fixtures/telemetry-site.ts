import registry from '../../docs/design/telemetry-registry.json';
import {fixtureExhibits} from './site';
import type {Exhibit,ExternalLink,TextBlock} from '../../src/content/types';
// Synthetic artwork, body and destinations. Only approved registry IDs/labels for mapping.
const url=(id:string)=>'https://example.invalid/'+id;
export const telemetryLinks:ExternalLink[]=registry.common.map(l=>({label:l.label,url:url(l.id)}));
export const telemetryExhibits:Exhibit[]=registry.exhibits.map((e,i)=>{
 const sections=e.sections.flatMap(s=>{
   if(s.kind!=='section'||!('title' in s)||typeof s.title!=='string')return [];
   const body:TextBlock[]=[{kind:'paragraph',content:['Synthetic detail.']}];
   for(const l of e.links)if(l.source==='inline'&&'sectionId' in l&&l.sectionId===s.id)body.push({kind:'paragraph',content:[{kind:'link',text:l.label,url:url(l.id)}]});
   return [{title:s.title,body}];
 });
 return {...fixtureExhibits[i%fixtureExhibits.length]!,id:e.id,sections,links:e.links.filter(l=>l.source==='related').map(l=>({label:l.label,url:url(l.id)}))};
});
