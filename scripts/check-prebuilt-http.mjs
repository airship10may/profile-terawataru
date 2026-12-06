import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {releaseTarget} from '../infra/release/targets.mjs';
const mode=process.argv[2];releaseTarget(mode);
const m=JSON.parse(readFileSync('approved-static/public-qa/cloudflare-static-manifest.json'));
const origin='http://127.0.0.1:'+(mode==='staging'?4181:4182);
for(const f of [{...m.files.find(x=>x.path==='index.html'),path:''},...m.files.filter(f=>f.path!=='index.html')]){
  const r=await fetch(origin+'/'+f.path,{redirect:'manual',signal:AbortSignal.timeout(12000)});
  assert.equal(r.status,200,'HTTP '+f.path);
  const b=Buffer.from(await r.arrayBuffer());
  assert.equal(b.length,f.bytes);
  assert.equal(createHash('sha256').update(b).digest('hex'),f.sha256,'served byte digest '+f.path);
  assert.equal(r.headers.get('x-content-type-options'),'nosniff','asset headers '+f.path);
  if(mode==='staging'){
    assert.equal(r.headers.get('cache-control'),'no-store');
    assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow');
  }else assert.equal(r.headers.get('x-robots-tag'),null);
}
const api=await fetch(origin+'/api/health');
assert.equal(api.status,200);
assert.deepEqual(await api.json(),{status:'ok',source:'atelier-static'});
for(const path of ['/api/not-found','/missing-static-check.txt','/_headers','/workers/default/bundle/index.js']){
  assert.equal((await fetch(origin+path,{redirect:'manual'})).status,404,path);
}
console.log(mode+' real prebuilt local HTTP: 17 assets + API + 4 rejects PASS');
