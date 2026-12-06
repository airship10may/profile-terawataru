import { createHash } from 'node:crypto';
import { readFileSync,readdirSync,realpathSync } from 'node:fs';
import { join,resolve,sep } from 'node:path';
import { safeExternalUrl } from '../src/content/links.ts';

export const SITE_URL='https://airship10may.github.io/profile-terawataru/';
export const OGP_PATH='assets/ogp.jpg';
export const OGP_SHA256='c465e6aeb3fabc9f1baf3353e06d83b2ece8d0345c1632b1b2e044ce89259e94';
export const sha256=value=>createHash('sha256').update(value).digest('hex');
export const contentDigest=content=>sha256(JSON.stringify(content));
const assert=(condition,path)=>{if(!condition)throw new Error('Invalid public content: '+path);};
const object=(v,keys,path)=>{
  assert(v&&typeof v==='object'&&!Array.isArray(v),path);
  assert(Object.keys(v).every(k=>keys.includes(k)),path+' unknown field');
};
const string=(v,path)=>{
  assert(typeof v==='string'&&v.trim().length>0&&!/【[^】]*(?:記入|項目名|ここに|https:\/\/…)[^】]*】|\bFIXTURE\b|DESIGN PROTOTYPE|仮展示/u.test(v),path);
};
const optional=(v,path)=>{if(v!==undefined)string(v,path);};
const list=(v,path,nonempty=false)=>assert(Array.isArray(v)&&(!nonempty||v.length>0),path);
const digest=(v,path)=>assert(typeof v==='string'&&/^[a-f0-9]{64}$/.test(v),path);
function url(value,path){
  string(value,path);
  const safe=safeExternalUrl(value);assert(safe,path);
  const host=new URL(safe).hostname.toLowerCase().replace(/\.$/,'');
  assert(!/^(?:.*\.)?example\.(?:com|org|net)$|^(?:.*\.)?(?:localhost|invalid|test|example)$/.test(host),path+' placeholder URL');
}
function inline(items,path){
  list(items,path,true);
  for(const [i,item] of items.entries()){
    const p=path+'.'+i;
    if(typeof item==='string'){string(item,p);continue;}
    object(item,item?.kind==='link'?['kind','text','url']:['kind','text'],p);
    assert(['strong','em','link'].includes(item.kind),p+'.kind');string(item.text,p+'.text');
    if(item.kind==='link')url(item.url,p+'.url');
  }
}
function blocks(items,path){
  list(items,path,true);
  for(const [i,item] of items.entries()){
    const p=path+'.'+i;
    if(item?.kind==='list'){
      object(item,['kind','ordered','items'],p);assert(item.ordered===undefined||typeof item.ordered==='boolean',p+'.ordered');
      list(item.items,p+'.items',true);item.items.forEach((line,j)=>inline(line,p+'.items.'+j));
    }else if(item?.kind==='table'){
      object(item,['kind','headers','rows'],p);
      list(item.headers,p+'.headers',true);item.headers.forEach((v,j)=>string(v,p+'.headers.'+j));
      list(item.rows,p+'.rows',true);
      item.rows.forEach((row,j)=>{list(row,p+'.rows.'+j,true);assert(row.length===item.headers.length,p+'.rows.'+j+' column count');row.forEach((v,k)=>string(v,p+'.rows.'+j+'.'+k));});
    }else{
      object(item,['kind','content'],p);assert(['paragraph','heading'].includes(item.kind),p+'.kind');inline(item.content,p+'.content');
    }
  }
}
function links(items,path,required=false){
  list(items,path,required);
  for(const [i,item] of items.entries()){
    const p=path+'.'+i;object(item,['label','url','note','icon'],p);string(item.label,p+'.label');url(item.url,p+'.url');
    optional(item.note,p+'.note');if(item.icon!==undefined)assert(['link','article','message'].includes(item.icon),p+'.icon');
  }
}
function readAsset(root,path){
  const dir=realpathSync(join(root,'public'));
  const file=realpathSync(resolve(dir,path));
  assert(file.startsWith(dir+sep)&&file===resolve(dir,path),path+' symlink or outside public');
  return readFileSync(file);
}
function imageFormat(bytes,extension){
  if(extension==='png')return bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if(extension==='jpg'||extension==='jpeg')return bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  return bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
}
// public/はViteが全て配信する。明示的に認めた画像以外が混ざれば失敗させる。
function publicFiles(dir,prefix=''){
  return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
    const path=prefix+entry.name;
    assert(!entry.isSymbolicLink(),path+' symlink');
    if(entry.isDirectory())return publicFiles(join(dir,entry.name),path+'/');
    assert(entry.isFile(),path+' not a file');return [path];
  });
}
export function validatePublicManifest(record,root){
  object(record,['status','approval','content'],'manifest');
  assert(record.status==='approved','approval pending');
  object(record.approval,['reference','contentSha256'],'approval');string(record.approval.reference,'approval.reference');
  digest(record.approval.contentSha256,'approval.contentSha256');
  const c=record.content;
  object(c,['title','description','activityName','welcomeSteps','exhibits','links','share'],'content');
  for(const key of ['title','description','activityName'])string(c[key],key);
  list(c.welcomeSteps,'welcomeSteps',true);c.welcomeSteps.forEach((s,i)=>{const p='welcomeSteps.'+i;object(s,['message','mobileMessage','spotlight'],p);string(s.message,p+'.message');optional(s.mobileMessage,p+'.mobileMessage');if(s.spotlight!==undefined)assert(['caption','navigation'].includes(s.spotlight),p+'.spotlight');});
  links(c.links,'links',true);
  if(c.share!==undefined){object(c.share,['title','description','alt'],'share');for(const k of ['title','description','alt'])optional(c.share[k],'share.'+k);}
  list(c.exhibits,'exhibits',true);
  const ids=new Set(),allowed=new Set([OGP_PATH]);
  for(const [i,e] of c.exhibits.entries()){
    const p='exhibits.'+i;
    object(e,['id','title','lead','artwork','body','sections','links'],p);
    string(e.id,p+'.id');assert(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(e.id)&&!ids.has(e.id),p+'.id duplicate or invalid');ids.add(e.id);
    string(e.title,p+'.title');string(e.lead,p+'.lead');blocks(e.body,p+'.body');
    object(e.artwork,['src','alt','credit','sha256'],p+'.artwork');
    string(e.artwork.alt,p+'.artwork.alt');optional(e.artwork.credit,p+'.artwork.credit');
    string(e.artwork.src,p+'.artwork.src');const match=/^assets\/exhibits\/[a-z0-9][a-z0-9-]*\.(png|jpe?g|webp)$/.exec(e.artwork.src);
    assert(match,p+'.artwork.src');digest(e.artwork.sha256,p+'.artwork.sha256');
    const bytes=readAsset(root,e.artwork.src);assert(sha256(bytes)===e.artwork.sha256&&imageFormat(bytes,match[1]),p+'.artwork content/hash mismatch');allowed.add(e.artwork.src);
    if(e.sections!==undefined){
      list(e.sections,p+'.sections');e.sections.forEach((s,j)=>{object(s,['title','body'],p+'.sections.'+j);string(s.title,p+'.section.title');blocks(s.body,p+'.section.body');});
    }
    if(e.links!==undefined)links(e.links,p+'.links');
  }
  assert(sha256(readAsset(root,OGP_PATH))===OGP_SHA256,'approved OGP hash mismatch');
  assert(publicFiles(join(root,'public')).every(p=>allowed.has(p)),'unlisted public asset');
  assert(contentDigest(c)===record.approval.contentSha256,'approval digest mismatch');
  return c;
}
export function loadPublicContent(root){
  const record=JSON.parse(readFileSync(join(root,'src/content/public-site.json'),'utf8'));
  return validatePublicManifest(record,root);
}
