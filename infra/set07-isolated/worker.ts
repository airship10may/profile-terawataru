// This build is deliberately permanently OFF. It is not a release artifact.
import {createCloudflareAdapter,type Environment} from '../telemetry/cloudflare-adapter';
import {createScheduledAdapter,type ScheduledEnvironment} from '../telemetry/scheduled-adapter';
import {sha256} from '../telemetry/service';
import type {Registry} from '../telemetry/types';
import registry from '../../docs/design/telemetry-registry.json';
import registryJson from '../../docs/design/telemetry-registry.json?raw';
import session from '../../docs/design/session-batch.json';
import event from '../../docs/design/event-insert.sql?raw';
import analyticsSql from '../../docs/design/analytics.sql?raw';
const fetchCandidate=createCloudflareAdapter({origin:'https://atelier.invalid',current:{id:'a'.repeat(40),registry:registry as Registry,contentSha256:registry.contentSha256}},{session,event});
export default {
 async fetch(request:Request,env:Environment){
  if(new URL(request.url).pathname==='/api/health')return Response.json({status:'offline-only',collection:false},{headers:{'Cache-Control':'no-store'}});
  return fetchCandidate(request,{...env,COLLECTION_ENABLED:'false',LEGAL_APPROVED:'false',COUNTRY_ALLOWLIST:''});
 },
 async scheduled(event:{cron:string;scheduledTime:number},env:ScheduledEnvironment){
  const run=createScheduledAdapter({analyticsSql,registryJson,registrySha256:await sha256(registryJson)});
  await run(event,{...env,MAINTENANCE_APPROVED:'false'});
 }
};
