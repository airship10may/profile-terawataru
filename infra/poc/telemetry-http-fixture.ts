// TEST ONLY: synthetic clock, policy and IP; NEVER import into a release Worker.
import {createTelemetryHandler} from '../telemetry/handler';
import {D1Repository,type D1Binding} from '../telemetry/d1-repository';
import type {Scope,Registry} from '../telemetry/types';
import contract from '../../docs/design/telemetry-contract.json';
import registry from '../../docs/design/telemetry-registry.json';
import session from '../../docs/design/session-batch.json';
import event from '../../docs/design/event-insert.sql?raw';
const origin='https://atelier.invalid',release='a'.repeat(40);
const buckets=new Map<string,number>();
export default {async fetch(req:Request,env:{DB:D1Binding}){
 const now=Number(req.headers.get('x-fixture-now')??10000000);
 const ip=req.headers.get('x-fixture-ip')??'192.0.2.1';
 // Test-only aggregate diagnostics; never add these headers to release responses.
 const metrics={queries:0,rows_read:0,rows_written:0};
 const observed:D1Binding={prepare:sql=>env.DB.prepare(sql),async batch(statements){
   const results=await env.DB.batch(statements);
   metrics.queries+=statements.length;
   for(const result of results){metrics.rows_read+=result.meta?.rows_read??0;metrics.rows_written+=result.meta?.rows_written??0}
   return results;
 }};
 const repo=new D1Repository(observed,{session,event});
 const limiter={async consume(scope:Scope,key:string,cost:number){
   const bucket=JSON.stringify([scope,key,Math.floor(now/60000)]),next=(buckets.get(bucket)??0)+cost;
   if(next>contract.rateLimitsProposed[scope])return false;
   buckets.set(bucket,next);return true;
 }};
 const handler=createTelemetryHandler({config:()=>({origin,enabled:req.headers.get('x-fixture-disabled')!=='1',legalApproved:true,current:{id:release,registry:registry as Registry,contentSha256:registry.contentSha256}}),now:()=>now,regionAllowed:()=>req.headers.get('x-fixture-region')!=='unknown',clientIp:()=>ip,limiter,repository:repo});
 const response=await handler(req);
 const headers=new Headers(response.headers);
 headers.set('X-Fixture-Meta',JSON.stringify(metrics));
 return new Response(response.body,{status:response.status,headers});
}};
