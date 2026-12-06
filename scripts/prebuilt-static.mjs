import assert from 'node:assert/strict';
import {readFileSync,readdirSync,lstatSync,mkdirSync,writeFileSync,cpSync,rmSync} from 'node:fs';
import {resolve,join,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {releaseTarget,assetHeaders} from '../infra/release/targets.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const expectedSource='f3f97a5638e56b7a0feb738892ef09723db2e85f';
const expectedManifest='051af10bf1e8d69000f6b07ca8fa182b5fc5d38d2d4016e76ff9b04147b4b9ac';
const expectedLock='94fb2a0ef3667ec5c28f413480a858f052824d4ca6add1bc765155aafa872be1';
const contentDigest='30bb259426dcd6cee3c765fce916c7cf37e0fde4941d8b26818b74425be47bf2';
const lock=readFileSync('infra/poc/package-lock.json');
assert.equal(sha(lock),expectedLock,'CLI lock digest');
const mb=readFileSync('approved-static/public-qa/cloudflare-static-manifest.json');
assert.equal(sha(mb),expectedManifest,'static manifest digest');
const approved=JSON.parse(mb);
assert.equal(approved.commit,expectedSource);
assert.equal(approved.contentSha256,contentDigest);
assert.equal(approved.fileCount,17);
assert.equal(approved.totalBytes,1918902);
const source=resolve('approved-static/dist-cloudflare');
const output=resolve('infra/release/.cloudflare/output/v1');
const assetDir='workers/default/assets';
const configPath='workers/default/worker.config.json';
const bundlePath='workers/default/bundle/index.js';
function inventory(root){
  assert.ok(lstatSync(root).isDirectory()&&!lstatSync(root).isSymbolicLink(),'root directory');
  const files=[];
  function walk(dir){
    for(const n of readdirSync(dir)){
      const f=join(dir,n),s=lstatSync(f);
      assert.ok(!s.isSymbolicLink(),'symlink refused');
      if(s.isDirectory()){walk(f);continue;}
      assert.ok(s.isFile()&&s.nlink===1,'nonregular/hardlink');
      const b=readFileSync(f);
      files.push({path:relative(root,f),bytes:b.length,sha256:sha(b)});
    }
  }
  walk(root);
  return files.sort((a,b)=>a.path.localeCompare(b.path,'en'));
}
const compare=(a,b)=>assert.deepEqual(a,b,'inventory mismatch');
compare(inventory(source),approved.files);
function checkConfig(root,mode){
  const target=releaseTarget(mode);
  const cfg=JSON.parse(readFileSync(join(root,'config.json')));
  assert.deepEqual(cfg,{producer:{name:'@cloudflare/vite-plugin',version:'2.0.0-rc.3'},buildContext:{isPreview:false,mode}},'build context');
  const worker=JSON.parse(readFileSync(join(root,configPath)));
  assert.deepEqual(worker,{name:target.name,compatibilityDate:'2026-11-26',assets:{notFoundHandling:'none',runWorkerFirst:['/api/*']},workersDev:target.workersDev,previewUrls:false,manifest:{type:'partial',mainModule:'index.js',modules:{}}},'worker config exact allowlist');
}
const mode=process.argv[3],action=process.argv[2];
releaseTarget(mode);
const pkg=resolve('prebuilt-release',mode);
const packagingSha=process.env.GITHUB_SHA;
assert.match(packagingSha||'',/^[0-9a-f]{40}$/,'packaging commit required');
function expectedPaths(mode){
  return ['config.json',configPath,bundlePath,bundlePath+'.map',assetDir+'/_headers',...approved.files.map(f=>assetDir+'/'+f.path)].sort();
}
function verifyTree(root,mode){
  checkConfig(root,mode);
  const files=inventory(root);
  assert.deepEqual(files.map(f=>f.path).sort(),expectedPaths(mode),'unexpected build output files');
  const staticFiles=files.filter(f=>f.path.startsWith(assetDir+'/')&&f.path!==assetDir+'/_headers').map(f=>({...f,path:f.path.slice(assetDir.length+1)}));
  compare(staticFiles,approved.files);
  assert.equal(readFileSync(join(root,assetDir,'_headers'),'utf8'),assetHeaders(mode),'headers');
  const bundle=readFileSync(join(root,bundlePath),'utf8');
  assert.ok(bundle.includes('atelier-static')&&!bundle.includes('ATELIER_ASSEMBLY_SENTINEL_NOT_FOR_RELEASE'),'worker content');
  return files;
}
function makeManifest(files,mode){
  return {schema:1,mode,worker:releaseTarget(mode).name,sourceCommit:expectedSource,sourceRun:47636919978,sourceArtifact:15982267847,sourceManifestSha256:expectedManifest,packagingCommit:packagingSha,contentSha256:contentDigest,lockSha256:expectedLock,cli:'1.0.0-rc.7',plugin:'2.0.0-rc.3',vite:'8.4.1',node:process.version,files};
}
function verifyPackage(mode){
  const root=join(pkg,'.cloudflare/output/v1');
  const manifest=JSON.parse(readFileSync(join(pkg,'manifest.json')));
  assert.deepEqual(manifest,makeManifest(verifyTree(root,mode),mode),'prebuilt manifest mismatch');
  return manifest;
}
if(action==='assemble'){
  checkConfig(output,mode);
  const skeleton=inventory(output).map(f=>f.path).sort();
  assert.deepEqual(skeleton,['config.json',configPath,bundlePath,bundlePath+'.map',assetDir+'/index.html'].sort(),'unexpected assembly skeleton');
  assert.ok(readFileSync(join(output,assetDir,'index.html'),'utf8').includes('ATELIER_ASSEMBLY_SENTINEL_NOT_FOR_RELEASE'));
  rmSync(join(output,assetDir),{recursive:true});
  cpSync(source,join(output,assetDir),{recursive:true});
  writeFileSync(join(output,assetDir,'_headers'),assetHeaders(mode));
  const manifest=makeManifest(verifyTree(output,mode),mode);
  rmSync(pkg,{recursive:true,force:true});
  mkdirSync(join(pkg,'.cloudflare/output'),{recursive:true});
  cpSync(output,join(pkg,'.cloudflare/output/v1'),{recursive:true});
  writeFileSync(join(pkg,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  verifyPackage(mode);
  console.log('Assemble '+mode+' PASS: '+manifest.files.length+' entries, static bytes unchanged');
}else if(action==='verify'){
  const m=verifyPackage(mode);
  console.log('Verify '+mode+' PASS: '+sha(readFileSync(join(pkg,'manifest.json')))+' '+m.files.length+' entries');
}else if(action==='negative'){
  verifyPackage(mode);
  const root=join(pkg,'.cloudflare/output/v1');
  function reject(label,path,transform){
    const f=join(root,path),b=readFileSync(f);
    try{writeFileSync(f,transform(b));assert.throws(()=>verifyPackage(mode));console.log('Reject '+label+' PASS');}
    finally{writeFileSync(f,b);}
  }
  reject('asset tamper',assetDir+'/index.html',b=>Buffer.concat([b,Buffer.from('tamper')]));
  reject('worker tamper',bundlePath,b=>Buffer.concat([b,Buffer.from('\n//tamper')]));
  reject('opposite target',configPath,b=>JSON.stringify({...JSON.parse(b),name:releaseTarget(mode==='staging'?'prod':'staging').name}));
  reject('preview enabled',configPath,b=>JSON.stringify({...JSON.parse(b),previewUrls:true}));
  reject('binding injection',configPath,b=>JSON.stringify({...JSON.parse(b),bindings:[{name:'DB',type:'d1'}]}));
  reject('headers tamper',assetDir+'/_headers',()=> '/*\n');
  const extra=join(root,assetDir,'unexpected.txt');
  try{writeFileSync(extra,'unexpected');assert.throws(()=>verifyPackage(mode));console.log('Reject unlisted asset PASS');}finally{rmSync(extra,{force:true});}
  verifyPackage(mode);
}else throw Error('Explicit assemble/verify/negative required');
