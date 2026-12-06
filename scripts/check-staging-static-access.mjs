import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const sha=b=>createHash('sha256').update(b).digest('hex');
const manifestBytes=readFileSync('approved-static/public-qa/cloudflare-static-manifest.json');
assert.equal(sha(manifestBytes),'051af10bf1e8d69000f6b07ca8fa182b5fc5d38d2d4016e76ff9b04147b4b9ac');
const manifest=JSON.parse(manifestBytes);
assert.equal(manifest.fileCount,17);
assert.equal(manifest.commit,'f3f97a5638e56b7a0feb738892ef09723db2e85f');
let origin;
try{
  const u=new URL(process.env.ATELIER_STAGING_ORIGIN);
  assert.equal(u.protocol,'https:');
  assert.match(u.hostname,/^atelier-staging\.[a-z0-9-]+\.workers\.dev$/);
  assert.equal(u.pathname,'/');
  assert.ok(!u.port&&!u.username&&!u.password&&!u.search&&!u.hash);
  origin=u.origin;
}catch{console.error('BLOCKED: invalid staging origin');process.exit(2)}
const preview=new URL(origin);
const version=process.env.ATELIER_STAGING_VERSION||'738a92cb-8214-4361-b4ee-fe500846534c';
assert.match(version,/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
preview.hostname=version.slice(0,8)+'-'+preview.hostname;
const index=manifest.files.find(f=>f.path==='index.html');
const paths=[{path:'/',sha256:index.sha256},...manifest.files.map(f=>({...f,path:'/'+f.path})),{path:'/api/health'},{path:'/missing-static-check.txt'}];
let failed=false;
for(const [target,host] of [['primary',origin],['disabled-version',preview.origin]]){
  for(const item of paths){
    const path=item.path;
    try{
      const res=await fetch(host+path,{redirect:'manual',signal:AbortSignal.timeout(12000),cache:'no-store'});
      const bytes=Buffer.from(await res.arrayBuffer());
      const body=bytes.toString('utf8').slice(0,30000);
      const exposed=!!item.sha256&&sha(bytes)===item.sha256||/(?:environment["\s:]+staging-static|source["\s:]+atelier-static)|<div id="app"><\/div>/i.test(body);
      let accessRedirect=false;
      const loc=res.headers.get('location');
      if(loc&&[301,302,303,307,308].includes(res.status)){
        const u=new URL(loc,origin);
        accessRedirect=u.protocol==='https:'&&(u.hostname.endsWith('.cloudflareaccess.com')||u.origin===origin)&&u.pathname.startsWith('/cdn-cgi/access/login');
      }
      const accessDeny=[401,403].includes(res.status)&&/cloudflare access|access denied|cf-access/i.test(body);
      const errorPage=[403,404,410].includes(res.status)&&/cloudflare|workers\.dev|not found/i.test(body)&&!/^(?:image\/|text\/css|(?:text|application)\/javascript)/i.test(res.headers.get('content-type')||'');
      const pass=!exposed&&(target==='primary'?(accessRedirect||accessDeny):errorPage);
      console.log(JSON.stringify({target,path,status:res.status,accessRedirect,accessDeny,errorPage,exposed,result:pass?'PASS':'FAIL'}));
      if(!pass)failed=true;
    }catch{console.error(JSON.stringify({target,path,result:'FAIL',reason:'NETWORK_OR_RESPONSE_ERROR'}));failed=true;}
  }
}
if(failed)process.exitCode=1;
