import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {appendFileSync} from 'node:fs';
import {resolve} from 'node:path';
import './verify-staging-prebuilt.mjs';
assert.equal(process.env.GITHUB_REF,'refs/heads/feature/atelier-v2.0.0');
assert.deepEqual(process.argv.slice(2),['--one-time-api-to-cli-migration']);
const account=process.env.CLOUDFLARE_ACCOUNT_ID,token=process.env.CLOUDFLARE_API_TOKEN;
if(!account||!token){console.error('BLOCKED: fresh short-lived staging prebuilt credentials absent');process.exit(2);}
assert.match(account,/^[0-9a-f]{32}$/i);
const prior='4be141a1-d838-47f2-8b7f-674b1f739df1';
const base='https://api.cloudflare.com/client/v4/accounts/'+account+'/workers/scripts/atelier-staging';
async function api(suffix,method='GET',body){
  const r=await fetch(base+suffix,{method,redirect:'error',signal:AbortSignal.timeout(30000),headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
  const j=await r.json();
  if(!r.ok||!j.success)throw Error('Cloudflare API '+r.status+' codes '+(j.errors||[]).map(e=>e.code).join(','));
  return j.result;
}
const active=async()=>(await api('/deployments')).deployments[0].versions;
const single=(v,id)=>v.length===1&&v[0].percentage===100&&(!id||v[0].version_id===id);
const routeOK=async()=>{const s=await api('/subdomain');return s.enabled===true&&s.previews_enabled===false;};
assert.ok(single(await active(),prior),'stale prior version');
assert.ok(await routeOK(),'route config changed');
const cwd=resolve('infra/release');
const beforeVersions=new Set((await api('/versions')).items.map(v=>v.id));
assert.deepEqual([...beforeVersions].sort(),[prior,'eace60bd-82ce-49ec-8fb6-93a395ffbb33','25104135-3ddf-4b9f-8036-a986a6270be9'].sort(),'one-time migration: version inventory changed');
function verifyRuntime(detail){
  const r=detail.resources;
  assert.deepEqual(r.bindings,[],'unexpected bindings');
  const rt=r.script_runtime,a=rt.assets;
  assert.equal(rt.compatibility_date,'2026-11-26');
  assert.equal(a.base_path,'/');
  assert.equal(a.html_handling,'auto-trailing-slash');
  assert.equal(a.not_found_handling,'none');
  assert.equal(a.serve_directly,true);
  assert.deepEqual(a.raw_run_worker_first,['/api/*']);
  assert.deepEqual(a.headers.rules['/*'].set,{'cache-control':'no-store','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow'});
  assert.deepEqual(Object.keys(a.headers.rules),['/*']);
}
const old=await api('/versions/'+prior);
assert.equal(old.resources.script.last_deployed_from,'api');
verifyRuntime(old);
const cliEnv={...process.env,CLOUDFLARE_DEPENDENCIES_INSTRUMENTATION:'false'};
const help=spawnSync('npx',['--no-install','cf','workers','versions','create','--help'],{cwd,env:cliEnv,encoding:'utf8',timeout:30000});
assert.equal(help.status,0,'versions create help');
assert.ok(help.stdout.includes('--prebuilt'),'prebuilt version upload unsupported');
assert.ok(help.stdout.includes('--force'),'force unsupported for version upload');
const args=['--no-install','cf','workers','versions','create','--mode','staging','--prebuilt','--force','--message','Atelier SET04-3 approved one-time API-to-CLI migration'];
if(help.stdout.includes('--provision'))args.push('--no-provision');
// Exact validated config has no bindings or resource provisioning declarations.
const result=spawnSync('npx',args,{cwd,env:cliEnv,encoding:'utf8',timeout:180000,maxBuffer:1024*1024});
const diagnostic=(result.stdout||'')+'\n'+(result.stderr||'');
const reason=result.error?'PROCESS_ERROR':/conflict|different configuration|remote changes/i.test(diagnostic)?'REMOTE_CONFLICT':/unauthorized|permission|forbidden|403/i.test(diagnostic)?'PERMISSION':/prebuilt|output specification/i.test(diagnostic)?'PREBUILT_ERROR':'CLI_ERROR';
assert.ok(single(await active(),prior),'unexpected deployment during upload');
assert.ok(await routeOK(),'route config changed during upload');
if(result.status!==0){console.error('Version upload stopped: '+reason+' (exit '+String(result.status)+')');process.exit(1);}
const added=(await api('/versions')).items.filter(v=>!beforeVersions.has(v.id));
assert.equal(added.length,1,'exactly one newly uploaded version required');
const version=added[0].id;
assert.match(version,/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
assert.ok(diagnostic.includes(version),'CLI output must identify uploaded version');
const detail=await api('/versions/'+version);
assert.equal(detail.id,version);
verifyRuntime(detail);
assert.ok(single(await active(),prior)&&await routeOK(),'pre-promotion state changed');
try{
  await api('/deployments','POST',{strategy:'percentage',versions:[{version_id:version,percentage:100}],annotations:{'workers/message':'SET04-3 verified CLI prebuilt promotion'}});
  assert.ok(single(await active(),version)&&await routeOK(),'promotion readback mismatch');
}catch(e){
  if(single(await active(),version)){
    await api('/deployments','POST',{strategy:'percentage',versions:[{version_id:prior,percentage:100}],annotations:{'workers/message':'SET04-3 restore after failed readback'}});
    assert.ok(single(await active(),prior),'restore verification');
  }
  throw e;
}
appendFileSync(process.env.GITHUB_OUTPUT,'version='+version+'\n');
console.log(JSON.stringify({target:'atelier-staging',version,prior,prebuilt:true,method:'one-time-approved-force-version-create-then-deploy'}));
