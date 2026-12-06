import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join,basename} from 'node:path';
import {inspectDist} from './dist-manifest.mjs';
import {CLOUDFLARE_SITE_URL,staticTarget} from './static-target.mjs';
const root=process.cwd(),oldDir=resolve('dist'),newDir=resolve('dist-cloudflare');
const baseline=JSON.parse(readFileSync('docs/BASELINE_V1_1_0_MANIFEST.json','utf8'));
const old=inspectDist(root,oldDir,process.env.GITHUB_SHA??'local');
const candidate=inspectDist(root,newDir,process.env.GITHUB_SHA??'local');
assert.equal(old.contentSha256,baseline.contentSha256);
assert.deepEqual(old.files,baseline.files,'Legacy Pages output differs from baseline');
assert.equal(candidate.contentSha256,baseline.contentSha256,'Content changed');
const logical=p=>p.replace(/^assets\/(index|public-entry)-[A-Za-z0-9_-]+\.(js|css)$/,'assets/$1.$2');
const group=m=>new Map(m.files.map(f=>[logical(f.path),f]));
const left=group(old),right=group(candidate);
assert.equal(left.size,old.fileCount);
assert.equal(right.size,candidate.fileCount);
assert.deepEqual([...left.keys()].sort(),[...right.keys()].sort(),'Logical output inventory changed');
const oldSite=staticTarget('production').siteUrl;
function normalize(s,manifest,legacy){
  if(legacy)s=s.replaceAll(oldSite,CLOUDFLARE_SITE_URL).replaceAll('/profile-terawataru/','/');
  for(const f of manifest.files){
    const key=logical(f.path);
    if(key!==f.path)s=s.replaceAll(basename(f.path),basename(key));
  }
  return s;
}
const report=[];
for(const [key,prev] of left){
  const next=right.get(key);
  const equal=prev.sha256===next.sha256;
  if(/\.(webp|jpg)$/.test(key))assert.ok(equal,'Image changed '+key);
  else{
    const a=normalize(readFileSync(join(oldDir,prev.path),'utf8'),old,true);
    const b=normalize(readFileSync(join(newDir,next.path),'utf8'),candidate,false);
    assert.equal(a===b,true,'Non-allowlisted text change '+key+' (normalized lengths '+a.length+'/'+b.length+')');
  }
  report.push({logicalPath:key,oldPath:prev.path,newPath:next.path,exactBytes:equal,normalizedEqual:true,oldSha256:prev.sha256,newSha256:next.sha256});
}
mkdirSync('public-qa-cloudflare',{recursive:true});
writeFileSync('public-qa-cloudflare/static-parity.json',JSON.stringify({baseline:baseline.commit,commit:candidate.commit,contentSha256:candidate.contentSha256,files:report},null,2)+'\n');
console.log('Static parity PASS: '+report.length+' logical files, '+report.filter(f=>f.exactBytes).length+' exact, '+report.filter(f=>!f.exactBytes).length+' allowed normalized changes');
