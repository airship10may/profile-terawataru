import {readFileSync,readdirSync,lstatSync,mkdirSync,writeFileSync} from 'node:fs';
import {join,relative,resolve,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import {loadPublicContent,sha256,OGP_SHA256} from './content-validation.mjs';

// 公開物を許可されたファイル種別・元画像ハッシュに限定し、検証済みdist全体を証跡化する。
export function inspectDist(root,dist,commit){
  const content=loadPublicContent(root);
  const common=JSON.parse(readFileSync(join(root,'docs/ASSET_MANIFEST.json'),'utf8'));
  const expected=new Map([['assets/ogp.jpg',OGP_SHA256],...content.exhibits.map(e=>[e.artwork.src,e.artwork.sha256])]);
  const commonNames=new Map(common.map(a=>[basename(a.path,'.webp'),a.sha256]));
  const check=(v,msg)=>{if(!v)throw Error('Invalid dist: '+msg);};
  const files=dir=>readdirSync(dir).flatMap(name=>{
    const p=join(dir,name),s=lstatSync(p);check(!s.isSymbolicLink(),'symlink '+name);
    if(s.isDirectory())return files(p);
    check(s.isFile()&&s.nlink===1,'nonregular or hardlink '+name);return [p];
  });
  const manifest=[];const seenCommon=new Set();const seen=new Set();const entryNames=new Set();
  for(const path of files(dist)){
    const rel=relative(dist,path).replaceAll('\\','/'),bytes=readFileSync(path),hash=sha256(bytes);
    if(expected.has(rel)){check(hash===expected.get(rel),'image hash '+rel);seen.add(rel);}
    else if(rel==='index.html'){seen.add(rel);}
    else {
      const image=/^assets\/(wall|canvas-grain|paper|portrait|frame)-[A-Za-z0-9_-]+\.webp$/.exec(rel);
      if(image){check(commonNames.get(image[1])===hash&&!seenCommon.has(image[1]),'common image '+rel);seenCommon.add(image[1]);}
      else {
        const code=/^assets\/(index|public-entry)-[A-Za-z0-9_-]+\.(js|css)$/.exec(rel);
        check(code,'unlisted file '+rel);
        const key=code[1]+'.'+code[2];check(['index.js','index.css','public-entry.js'].includes(key)&&!entryNames.has(key),'unexpected entry '+rel);
        entryNames.add(key);
        if(code[2]==='js')check(!/DESIGN PROTOTYPE|fixture-stress|仮展示|Synthetic exhibit|example\.com|example\.org/.test(bytes.toString('utf8')),'fixture content '+rel);
      }
    }
    manifest.push({path:rel,bytes:bytes.length,sha256:hash});
  }
  check(seen.has('index.html')&&[...expected.keys()].every(k=>seen.has(k)),'missing entry or public image');
  check(seenCommon.size===commonNames.size&&entryNames.size===3,'missing common assets or code');
  manifest.sort((a,b)=>a.path.localeCompare(b.path,'en'));
  return {commit,contentSha256:sha256(JSON.stringify(content)),fileCount:manifest.length,totalBytes:manifest.reduce((n,f)=>n+f.bytes,0),files:manifest};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const root=process.cwd(),dist=resolve(root,'dist'),commit=process.env.GITHUB_SHA??'local';
  const report=inspectDist(root,dist,commit);
  mkdirSync('public-qa',{recursive:true});
  writeFileSync('public-qa/dist-manifest.json',JSON.stringify(report,null,2)+'\n');
  console.log('Dist inventory: '+report.fileCount+' files, '+report.totalBytes+' bytes — PASS');
}
