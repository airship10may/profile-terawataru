import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {appendFileSync} from 'node:fs';
import {resolve} from 'node:path';
import './verify-staging-prebuilt.mjs';
assert.equal(process.env.GITHUB_REF,'refs/heads/feature/atelier-v2.0.0');
assert.deepEqual(process.argv.slice(2),['--promote-staging']);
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
const result=spawnSync('npx',['--no-install','cf','deploy','--mode','staging','--prebuilt','--no-provision','--message','Atelier SET04-3 verified prebuilt'],{cwd,env:process.env,encoding:'utf8',timeout:180000,maxBuffer:1024*1024});
// Do not print CLI output: it may include account identifiers or a private hostname.
const diagnostic=(result.stdout||'')+'\n'+(result.stderr||'');
const reason=result.error?'PROCESS_ERROR':/conflict|different configuration|remote changes/i.test(diagnostic)?'REMOTE_CONFLICT':/unauthorized|permission|forbidden|403/i.test(diagnostic)?'PERMISSION':/prebuilt|output specification/i.test(diagnostic)?'PREBUILT_ERROR':'CLI_ERROR';
let current;
try{
  current=await active();
  if(result.status!==0||!single(current)||single(current,prior)||!await routeOK()){
    if(single(current)&&!single(current,prior)){
      await api('/deployments','POST',{strategy:'percentage',versions:[{version_id:prior,percentage:100}],annotations:{'workers/message':'SET04-3 failed promotion restore'}});
      assert.ok(single(await active(),prior),'restore verification');
    }
    if(!await routeOK())await api('/subdomain','POST',{enabled:false,previews_enabled:false});
    throw Error('Promotion stopped: '+reason+' (exit '+String(result.status)+')');
  }
}catch(e){
  // Unknown current state is not a successful promotion; operator readback required.
  console.error('Promotion incomplete: '+String(e.message).replaceAll(account,'[account]'));
  process.exit(1);
}
const version=current[0].version_id;
assert.match(version,/^[0-9a-f-]{36}$/);
appendFileSync(process.env.GITHUB_OUTPUT,'version='+version+'\n');
console.log(JSON.stringify({target:'atelier-staging',version,prior,prebuilt:true}));
