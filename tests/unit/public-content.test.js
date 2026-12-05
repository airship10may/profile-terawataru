import {describe,it,expect,beforeEach,afterEach} from 'vitest';
import {mkdtempSync,mkdirSync,copyFileSync,writeFileSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {validatePublicManifest,contentDigest,sha256,OGP_SHA256} from '../../scripts/content-validation.mjs';
import {injectMetadata} from '../../scripts/metadata.mjs';
let root,content;
const approved=c=>({status:'approved',approval:{reference:'synthetic test only',contentSha256:contentDigest(c)},content:c});
beforeEach(()=>{
  root=mkdtempSync(join(tmpdir(),'atelier-content-test-'));
  mkdirSync(join(root,'public/assets/exhibits'),{recursive:true});
  const image='public/assets/ogp.jpg';
  copyFileSync(image,join(root,image));copyFileSync(image,join(root,'public/assets/exhibits/test.jpg'));
  content={title:'検証タイトル',description:'検証紹介',activityName:'検証用',welcomeSteps:['こんにちは'],links:[{label:'検証リンク',url:'https://openai.com/'}],exhibits:[{id:'test',title:'展示',lead:'紹介',artwork:{src:'assets/exhibits/test.jpg',alt:'画像',sha256:OGP_SHA256},body:[{kind:'paragraph',content:['本文']}]}]};
});
afterEach(()=>rmSync(root,{recursive:true,force:true}));
describe('release manifest',()=>{
  it('accepts complete synthetic input',()=>expect(validatePublicManifest(approved(content),root)).toEqual(content));
  it('rejects pending input',()=>expect(()=>validatePublicManifest({status:'pending',approval:null,content:null},root)).toThrow('approval pending'));
  it('rejects changed content after approval',()=>{const record=approved(content);content.title='変更';expect(()=>validatePublicManifest(record,root)).toThrow('digest mismatch');});
  it('rejects duplicate IDs',()=>{content.exhibits.push(content.exhibits[0]);expect(()=>validatePublicManifest(approved(content),root)).toThrow('duplicate');});
  it('rejects missing image',()=>{content.exhibits[0].artwork.src='assets/exhibits/missing.jpg';expect(()=>validatePublicManifest(approved(content),root)).toThrow();});
  it('rejects traversal',()=>{content.exhibits[0].artwork.src='assets/exhibits/../ogp.jpg';expect(()=>validatePublicManifest(approved(content),root)).toThrow('artwork.src');});
  it('rejects modified image',()=>{writeFileSync(join(root,'public/assets/exhibits/test.jpg'),'wrong');expect(()=>validatePublicManifest(approved(content),root)).toThrow('hash mismatch');});
  it('rejects unlisted public files',()=>{writeFileSync(join(root,'public/unapproved.txt'),'test');expect(()=>validatePublicManifest(approved(content),root)).toThrow('unlisted');});
  it('rejects modified OGP',()=>{writeFileSync(join(root,'public/assets/ogp.jpg'),'wrong');expect(()=>validatePublicManifest(approved(content),root)).toThrow('OGP hash mismatch');});
  it.each(['javascript:alert(1)','https://example.com/','https://sub.example.org/','https://localhost/',''])('rejects invalid or placeholder link %s',url=>{content.links[0].url=url;expect(()=>validatePublicManifest(approved(content),root)).toThrow();});
  it('rejects invalid nested link',()=>{content.exhibits[0].body[0].content=[{kind:'link',text:'危険',url:'javascript:alert(1)'}];expect(()=>validatePublicManifest(approved(content),root)).toThrow();});
  it('rejects placeholder text',()=>{content.exhibits[0].title='【記入】';expect(()=>validatePublicManifest(approved(content),root)).toThrow();});
  it('rejects unknown fields',()=>{content.privateNote='not public';expect(()=>validatePublicManifest(approved(content),root)).toThrow('unknown field');});
  it('rejects no exhibits',()=>{content.exhibits=[];expect(()=>validatePublicManifest(approved(content),root)).toThrow();});
  it('accepts semantic table blocks',()=>{content.exhibits[0].body.push({kind:'table',headers:['項目','内容'],rows:[['A','B']]});expect(validatePublicManifest(approved(content),root)).toEqual(content);});
  it('rejects uneven table rows',()=>{content.exhibits[0].body.push({kind:'table',headers:['項目','内容'],rows:[['A']]});expect(()=>validatePublicManifest(approved(content),root)).toThrow('column count');});
  it('rejects placeholder table cells',()=>{content.exhibits[0].body.push({kind:'table',headers:['項目','内容'],rows:[['A','【記入】']]});expect(()=>validatePublicManifest(approved(content),root)).toThrow();});
  it('rejects empty body',()=>{content.exhibits[0].body=[];expect(()=>validatePublicManifest(approved(content),root)).toThrow();});
});
describe('static metadata',()=>{
  it('escapes content and emits absolute canonical and image URLs',()=>{
    const html=readFileSync('index.html','utf8');content.title='A & <B> "$&"';content.share={title:'共有',description:'共有紹介'};
    const result=injectMetadata(html,content);
    expect(result).toContain('<title>A &amp; &lt;B&gt; &quot;$&amp;&quot;</title>');
    expect(result).toContain('property="og:title" content="共有"');
    expect(result).toContain('name="twitter:card" content="summary_large_image"');
    expect(result).toContain('https://airship10may.github.io/profile-terawataru/assets/ogp.jpg');
    expect(result).not.toContain('noindex');
  });
  it('rejects unexpected template',()=>expect(()=>injectMetadata('<html></html>',content)).toThrow());
});
