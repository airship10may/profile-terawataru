import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {appendFileSync} from 'node:fs';
import './verify-staging-prebuilt.mjs';
assert.equal(process.env.GITHUB_REF,'refs/heads/feature/atelier-v2.0.0');
assert.deepEqual(process.argv.slice(2),['--activate-existing-cli-version']);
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
const beforeVersions=new Set((await api('/versions')).items.map(v=>v.id));
const version='738a92cb-8214-4361-b4ee-fe500846534c';
assert.deepEqual([...beforeVersions].sort(),[prior,version,'eace60bd-82ce-49ec-8fb6-93a395ffbb33','25104135-3ddf-4b9f-8036-a986a6270be9'].sort(),'version inventory changed');
function verifyRuntime(detail){
  const r=detail.resources,rt=r.script_runtime,a=rt.assets;
  assert.deepEqual(r.bindings,[]);
  assert.equal(rt.compatibility_date,'2026-11-26');
  assert.equal(a.base_path,'/');
  // The documented default when html_handling is omitted is auto-trailing-slash.
  assert.equal(a.html_handling===undefined?'auto-trailing-slash':a.html_handling,'auto-trailing-slash');
  assert.equal(a.not_found_handling,'none');
  assert.equal(a.serve_directly,true);
  assert.deepEqual(a.raw_run_worker_first,['/api/*']);
  assert.deepEqual(a.headers.rules['/*'].set,{'cache-control':'no-store','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow'});
  assert.deepEqual(a.headers.rules['/*'].unset,[]);
  assert.deepEqual(Object.keys(a.headers.rules),['/*']);
}
const old=await api('/versions/'+prior),candidate=await api('/versions/'+version);
assert.equal(old.resources.script.last_deployed_from,'api');
assert.equal(candidate.id,version);
assert.equal(candidate.resources.script.last_deployed_from,'cf_cli');
verifyRuntime(old);
verifyRuntime(candidate);
assert.ok(single(await active(),prior)&&await routeOK(),'stale state before activation');
try{
  await api('/deployments','POST',{strategy:'percentage',versions:[{version_id:version,percentage:100}],annotations:{'workers/message':'SET04-3 activate verified CLI version; no new upload'}});
  assert.ok(single(await active(),version)&&await routeOK(),'activation readback');
  const check=spawnSync(process.execPath,['scripts/check-staging-static-access.mjs'],{env:{PATH:process.env.PATH,ATELIER_STAGING_ORIGIN:process.env.ATELIER_STAGING_ORIGIN,ATELIER_STAGING_VERSION:version},encoding:'utf8',timeout:300000,maxBuffer:1024*1024});
  process.stdout.write(check.stdout||'');
  assert.equal(check.status,0,'post-deploy anonymous verification failed');
  assert.ok(single(await active(),version)&&await routeOK(),'post-deploy state changed');
  assert.deepEqual((await api('/versions')).items.map(v=>v.id).sort(),[...beforeVersions].sort(),'unexpected upload');
}catch(e){
  try{
    const current=await active();
    if(single(current,version)){
      await api('/deployments','POST',{strategy:'percentage',versions:[{version_id:prior,percentage:100}],annotations:{'workers/message':'SET04-3 activation failure restore'}});
      assert.ok(single(await active(),prior),'restore verification');
      console.error('Restored prior version after activation failure');
    }else if(!single(current,prior))throw Error('unexpected active deployment; operator recovery required');
    if(!await routeOK()){await api('/subdomain','POST',{enabled:false,previews_enabled:false});console.error('Route mismatch; both routes disabled');}
  }catch(recovery){console.error('RECOVERY REQUIRED: '+String(recovery.message).replaceAll(account,'[account]'));process.exit(1);}
  console.error('Activation failed: '+String(e.message).replaceAll(account,'[account]'));process.exit(1);
}
appendFileSync(process.env.GITHUB_OUTPUT,'version='+version+'\n');
console.log(JSON.stringify({target:'atelier-staging',version,prior,prebuilt:true,source:'cf_cli',method:'activate-existing-cli-version-no-force'}));
