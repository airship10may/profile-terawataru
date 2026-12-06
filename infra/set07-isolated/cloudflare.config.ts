// Offline schema/build probe, never a deployment target. No live resource IDs.
import {bindings,defineConfig,triggers} from 'cf/config';
import {readFileSync} from 'node:fs';
// cf evaluates this config directly in Node ESM; keep runtime module imports out.
const contract=JSON.parse(readFileSync(new URL('../../docs/design/telemetry-contract.json',import.meta.url),'utf8'));
const rates=Object.entries(contract.rateLimitsProposed).filter(([scope])=>scope!=='windowMs');
export default defineConfig(({mode,isPreview})=>{
 if(mode!=='set07-offline'||isPreview)throw Error('Offline SET07 mode only');
 return {worker:{
  name:'atelier-set07-offline-do-not-deploy',compatibilityDate:'2026-11-26',entrypoint:'./worker.ts',
  workersDev:false,previewUrls:false,observability:{enabled:false},
  env:{
   DB:bindings.d1({id:'00000000-0000-4000-8000-000000000007'}),
   COLLECTION_ENABLED:bindings.text('false'),LEGAL_APPROVED:bindings.text('false'),MAINTENANCE_APPROVED:bindings.text('false'),COUNTRY_ALLOWLIST:bindings.text(''),
   ...Object.fromEntries(rates.map(([scope,limit],i)=>['RL_'+scope.replaceAll('-','_').toUpperCase(),bindings.rateLimit({namespace:String(700001+i),simple:{limit:Number(limit),period:60}})]))
  },
  triggers:[triggers.scheduled({schedule:'*/5 * * * *'})],
  assets:{notFoundHandling:'none',runWorkerFirst:['/api/*']}
 }};
});
