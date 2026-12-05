import { mkdtempSync,cpSync,mkdirSync,copyFileSync,writeFileSync,readFileSync,readdirSync,rmSync,symlinkSync,existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join,resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import {contentDigest,OGP_SHA256} from './content-validation.mjs';

// 本番モードの正経路を隔離した一時ディレクトリで検証する。テスト用承認を本体に書き込まない。
const root=fileURLToPath(new URL('../',import.meta.url));
const temp=mkdtempSync(join(tmpdir(),'atelier-release-test-'));
try{
  for(const path of ['src','scripts','public','index.html','vite.config.mjs','package.json','tsconfig.json'])cpSync(join(root,path),join(temp,path),{recursive:true});
  symlinkSync(join(root,'node_modules'),join(temp,'node_modules'),'dir');
  mkdirSync(join(temp,'public/assets/exhibits'),{recursive:true});
  copyFileSync(join(temp,'public/assets/ogp.jpg'),join(temp,'public/assets/exhibits/synthetic.jpg'));
  const content={title:'Atelier synthetic release check',description:'Synthetic metadata only',activityName:'Synthetic',welcomeSteps:['Synthetic welcome'],links:[{label:'Test link',url:'https://openai.com/'}],exhibits:[{id:'synthetic',title:'Synthetic exhibit',lead:'Synthetic lead',artwork:{src:'assets/exhibits/synthetic.jpg',alt:'Synthetic artwork',sha256:OGP_SHA256},body:[{kind:'paragraph',content:['Synthetic body']}]}]};
  writeFileSync(join(temp,'src/content/public-site.json'),JSON.stringify({status:'approved',approval:{reference:'isolated test only',contentSha256:contentDigest(content)},content}));
  await build({root:temp,configFile:join(temp,'vite.config.mjs'),mode:'production',logLevel:'warn'});
  const dist=join(temp,'dist'),html=readFileSync(join(dist,'index.html'),'utf8');
  const required=['<title>Atelier synthetic release check</title>','name="twitter:card" content="summary_large_image"','https://airship10may.github.io/profile-terawataru/assets/ogp.jpg','/profile-terawataru/assets/'];
  if(required.some(s=>!html.includes(s))||html.includes('noindex'))throw Error('Static metadata missing');
  const names=readdirSync(join(dist,'assets'));
  const js=names.filter(n=>n.endsWith('.js')).map(n=>readFileSync(join(dist,'assets',n),'utf8')).join('\n');
  if(!js.includes('Synthetic exhibit')||/DESIGN PROTOTYPE|fixture-stress|fixture-1|仮展示/.test(js)||names.some(n=>/fixture|artwork-alt/.test(n)))throw Error('Public entry or fixture isolation failed');
  if(!existsSync(join(dist,'assets/exhibits/synthetic.jpg'))||!existsSync(join(dist,'assets/ogp.jpg')))throw Error('Public artwork missing');
  console.log('Isolated production build: static metadata, approved entry, public images, no fixture — PASS');
}finally{rmSync(temp,{recursive:true,force:true});}
