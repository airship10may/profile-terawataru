// LOCAL ONLY. No real Cloudflare credentials/route, no production entrypoint.
// Exercise the actual candidate Cloudflare adapter in workerd. Synthetic
// edge metadata and rate bindings are supplied only by the local harness.
import {createCloudflareAdapter,RATE_BINDINGS,type Environment} from '../telemetry/cloudflare-adapter';
import type {D1Binding} from '../telemetry/d1-repository';
import type {Scope,Registry} from '../telemetry/types';
import registry from '../../docs/design/telemetry-registry.json';
import contract from '../../docs/design/telemetry-contract.json';
import session from '../../docs/design/session-batch.json';
import event from '../../docs/design/event-insert.sql?raw';
const origin='https://atelier.invalid',release='a'.repeat(40);
const handle=createCloudflareAdapter({origin,current:{id:release,registry:registry as Registry,contentSha256:registry.contentSha256}},{session,event});
const buckets=new Map<string,number>();
export default {async fetch(req:Request,env:{DB:D1Binding}){
 const headers=new Headers(req.headers);
 headers.set('CF-Connecting-IP',req.headers.get('x-fixture-ip')??'192.0.2.1');
 const r=new Request(req,{headers});
 Object.defineProperty(r,'cf',{value:{country:req.headers.get('x-fixture-region')==='unknown'?'XX':'JP'}});
 const bindings:Environment={DB:env.DB,COLLECTION_ENABLED:req.headers.get('x-fixture-disabled')==='1'?'false':'true',LEGAL_APPROVED:'true',COUNTRY_ALLOWLIST:'JP'};
 for(const [scope,name] of Object.entries(RATE_BINDINGS)){
  bindings[name]={async limit({key,delta}){
   const bucket=JSON.stringify([scope,key,Math.floor(Date.now()/60000)]),next=(buckets.get(bucket)??0)+delta;
   if(next>contract.rateLimitsProposed[scope as Scope])return {success:false};
   buckets.set(bucket,next);return {success:true};
  }};
 }
 return handle(r,bindings);
}};
