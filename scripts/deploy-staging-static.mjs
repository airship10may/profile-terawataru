import assert from 'node:assert/strict';
import {readFileSync,readdirSync,lstatSync} from 'node:fs';
import {join,resolve,relative} from 'node:path';
import {createHash} from 'node:crypto';
const sha=(x)=>createHash('sha256').update(x).digest('hex');
const root=resolve('approved-static');
const manifestBytes=readFileSync(join(root,'public-qa/cloudflare-static-manifest.json'));
assert.equal(sha(manifestBytes),'051af10bf1e8d69000f6b07ca8fa182b5fc5d38d2d4016e76ff9b04147b4b9ac','manifest digest');
const m=JSON.parse(manifestBytes);
assert.equal(m.commit,'f3f97a5638e56b7a0feb738892ef09723db2e85f');
assert.equal(m.contentSha256,'30bb259426dcd6cee3c765fce916c7cf37e0fde4941d8b26818b74425be47bf2');
assert.equal(m.fileCount,17);
assert.equal(m.totalBytes,1918902);
const dist=join(root,'dist-cloudflare');
const expected=new Set(m.files.map(f=>f.path));
assert.equal(expected.size,17);
const assets={},data=new Map();
for(const f of m.files){
  assert.match(f.path,/^(index\.html|assets\/[A-Za-z0-9_./-]+\.(webp|jpg|js|css))$/);
  assert.ok(!f.path.split('/').includes('..'));
  const file=join(dist,f.path),st=lstatSync(file);
  assert.ok(st.isFile()&&!st.isSymbolicLink());
  const b=readFileSync(file);
  assert.equal(b.length,f.bytes);
  assert.equal(sha(b),f.sha256);
  const ext=f.path.split('.').pop();
  const hash=sha(b.toString('base64')+ext).slice(0,32);
  assets['/'+f.path]={hash,size:b.length};
  data.set(hash,{b64:b.toString('base64'),type:{html:'text/html',js:'application/javascript',css:'text/css',jpg:'image/jpeg',webp:'image/webp'}[ext]});
}
function walk(dir){return readdirSync(dir).flatMap(n=>{const f=join(dir,n),st=lstatSync(f);assert.ok(!st.isSymbolicLink());return st.isDirectory()?walk(f):[relative(dist,f)];});}
assert.deepEqual(walk(dist).sort(),[...expected].sort());
console.log('Verified immutable CI artifact: 17 files / 1918902 bytes');
if(process.argv.length===2)process.exit(0);
assert.deepEqual(process.argv.slice(2),['--deploy-staging']);
assert.equal(process.env.GITHUB_REF,'refs/heads/feature/atelier-v2.0.0');
const token=process.env.CLOUDFLARE_API_TOKEN,account=process.env.CLOUDFLARE_ACCOUNT_ID;
if(!token||!account){console.error('BLOCKED: staging-only deployment credentials absent');process.exit(2);}
assert.match(account,/^[a-f0-9]{32}$/i,'account ID format');
const origin='https://api.cloudflare.com/client/v4/accounts/'+account;
const worker='/workers/scripts/atelier-staging';
async function api(path,method='GET',body,credential=token){
  const resp=await fetch(origin+path,{method,redirect:'error',signal:AbortSignal.timeout(120000),headers:{Authorization:'Bearer '+credential,...(body&&!(body instanceof FormData)?{'Content-Type':'application/json'}:{})},body:body instanceof FormData?body:body?JSON.stringify(body):undefined});
  let x;try{x=await resp.json()}catch{throw Error('Cloudflare API non-JSON HTTP '+resp.status);}
  if(!resp.ok||!x.success)throw Error('Cloudflare API HTTP '+resp.status+' code '+(x.errors||[]).map(e=>e.code).join(','));
  return x.result;
}
const prior='eace60bd-82ce-49ec-8fb6-93a395ffbb33';
async function preflight(){
  const sub=await api(worker+'/subdomain');
  assert.equal(sub.enabled,true,'staging route');
  assert.equal(sub.previews_enabled,false,'preview disabled');
  const deployments=await api(worker+'/deployments');
  const active=deployments.deployments[0]?.versions;
  assert.deepEqual(active,[{version_id:prior,percentage:100}],'unexpected current deployment; stop');
}
await preflight();
const session=await api(worker+'/assets-upload-session','POST',{manifest:assets});
let jwt=session.buckets.length===0?session.jwt:null;
for(const bucket of session.buckets){
  const form=new FormData();
  for(const hash of bucket){
    assert.ok(data.has(hash),'unknown asset hash');
    const f=data.get(hash);
    form.append(hash,new Blob([f.b64],{type:f.type}),hash);
  }
  const x=await api('/workers/assets/upload?base64=true','POST',form,session.jwt);
  if(x.jwt)jwt=x.jwt;
}
assert.ok(jwt,'no completion JWT');
await preflight();
const code='export default {async fetch(request){const headers={"Cache-Control":"no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};if(new URL(request.url).pathname==="/api/health")return Response.json({status:"ok",environment:"staging-static"},{headers});return new Response("Not found",{status:404,headers});}}';
const metadata={main_module:'worker.js',compatibility_date:'2026-11-26',bindings:[],assets:{jwt,config:{html_handling:'auto-trailing-slash',not_found_handling:'none',run_worker_first:['/api/*'],_headers:'/*\n  Cache-Control: no-store\n  X-Robots-Tag: noindex, nofollow\n  X-Content-Type-Options: nosniff\n'}},annotations:{'workers/message':'Atelier approved static candidate f3f97a5','workers/tag':'03-4-static-staging'}};
const form=new FormData();
form.append('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}));
form.append('worker.js',new Blob([code],{type:'application/javascript+module'}),'worker.js');
await api(worker,'PUT',form);
const after=await api(worker+'/subdomain');
if(after.previews_enabled!==false||after.enabled!==true){
  // Fail closed if the existing route settings changed.
  await api(worker+'/subdomain','POST',{enabled:false,previews_enabled:false});
  throw Error('Route changed; both routes disabled');
}
const deployments=await api(worker+'/deployments');
const active=deployments.deployments[0]?.versions;
assert.ok(active?.length===1&&active[0].percentage===100&&active[0].version_id!==prior,'new version not active');
console.log(JSON.stringify({target:'atelier-staging',version:active[0].version_id,files:m.fileCount,sha:m.commit}));
