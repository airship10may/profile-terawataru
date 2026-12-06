import { mkdtempSync,cpSync,mkdirSync,copyFileSync,writeFileSync,readFileSync,readdirSync,rmSync,symlinkSync,existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join,resolve,sep,extname } from 'node:path';
import { createServer } from 'node:http';
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import {contentDigest,OGP_SHA256} from './content-validation.mjs';

// 本番モードの正経路を隔離した一時ディレクトリで検証する。テスト用承認を本体に書き込まない。
const root=fileURLToPath(new URL('../',import.meta.url));
const temp=mkdtempSync(join(tmpdir(),'atelier-release-test-'));
try{
  for(const path of ['src','scripts','index.html','vite.config.mjs','package.json','tsconfig.json'])cpSync(join(root,path),join(temp,path),{recursive:true});
  mkdirSync(join(temp,'docs/design'),{recursive:true});
  for(const name of ['telemetry-contract.json','telemetry-registry.json'])copyFileSync(join(root,'docs/design',name),join(temp,'docs/design',name));
  symlinkSync(join(root,'node_modules'),join(temp,'node_modules'),'dir');
  mkdirSync(join(temp,'public/assets/exhibits'),{recursive:true});
  copyFileSync(join(root,'public/assets/ogp.jpg'),join(temp,'public/assets/ogp.jpg'));
  copyFileSync(join(temp,'public/assets/ogp.jpg'),join(temp,'public/assets/exhibits/synthetic.jpg'));
  const content={title:'Atelier synthetic release check',description:'Synthetic metadata only',activityName:'Synthetic',welcomeSteps:[{message:'Synthetic welcome',mobileMessage:'Synthetic mobile welcome'}],links:[{label:'Test link',url:'https://openai.com/'}],exhibits:[{id:'synthetic',title:'Synthetic exhibit',lead:'Synthetic lead',artwork:{src:'assets/exhibits/synthetic.jpg',alt:'Synthetic artwork',sha256:OGP_SHA256},body:[{kind:'paragraph',content:['Synthetic body']}]}]};
  writeFileSync(join(temp,'src/content/public-site.json'),JSON.stringify({status:'approved',approval:{reference:'isolated test only',contentSha256:contentDigest(content)},content}));
  await build({root:temp,configFile:join(temp,'vite.config.mjs'),mode:'production',logLevel:'warn'});
  const dist=join(temp,'dist'),html=readFileSync(join(dist,'index.html'),'utf8');
  const required=['<title>Atelier synthetic release check</title>','name="twitter:card" content="summary_large_image"','https://airship10may.github.io/profile-terawataru/assets/ogp.jpg','/profile-terawataru/assets/'];
  if(required.some(s=>!html.includes(s))||html.includes('noindex'))throw Error('Static metadata missing');
  const names=readdirSync(join(dist,'assets'));
  const js=names.filter(n=>n.endsWith('.js')).map(n=>readFileSync(join(dist,'assets',n),'utf8')).join('\n');
  if(!js.includes('Synthetic exhibit')||/DESIGN PROTOTYPE|fixture-stress|fixture-1|仮展示/.test(js)||names.some(n=>/fixture|artwork-alt/.test(n)))throw Error('Public entry or fixture isolation failed');
  if(!existsSync(join(dist,'assets/exhibits/synthetic.jpg'))||!existsSync(join(dist,'assets/ogp.jpg')))throw Error('Public artwork missing');
  // 本番バンドルをPagesのbase配下でHTTP配信し、実際の入口・詳細・画像を検証。
  const base='/profile-terawataru/';
  const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.webp':'image/webp'};
  const server=createServer((req,res)=>{
    const path=new URL(req.url,'http://localhost').pathname;
    if(!path.startsWith(base)){res.writeHead(404).end();return;}
    const file=resolve(dist,path.slice(base.length)||'index.html');
    if(!file.startsWith(dist+sep)||!existsSync(file)){res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'}).end(readFileSync(file));
  });
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
  let browser;
  try{
    browser=await chromium.launch();
    const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
    const address='http://127.0.0.1:'+server.address().port+base;
    await page.goto(address);
    await page.locator('#welcome').waitFor({state:'visible'});
    if(!(await page.locator('#speech').innerText()).includes('Synthetic mobile welcome'))throw Error('Public welcome missing');
    if(!await page.locator('#skip').isHidden())throw Error('Mobile skip unexpectedly visible');
    if(!await page.locator('#advance .guide-arrow').isVisible())throw Error('Mobile guide indicator missing');
    await page.locator('.dialogue').click({position:{x:8,y:8}});
    if(!await page.locator('#welcome').isHidden())throw Error('Mobile guide not dismissed');
    if(await page.locator('#title').innerText()!=='Synthetic exhibit')throw Error('Public exhibit missing');
    await page.locator('#artwork').evaluate(img=>img.decode());
    await page.locator('#detail').click();
    if(!(await page.locator('#detailLayer').innerText()).includes('Synthetic body'))throw Error('Public body missing');
    await page.keyboard.press('Escape');
    await page.locator('#connect').click();
    if(await page.locator('#linkLayer a').getAttribute('href')!=='https://openai.com/')throw Error('Public LINK missing');
    if(errors.length)throw Error('Public browser errors: '+errors.join(', '));
  }finally{
    await browser?.close();
    await new Promise(ok=>server.close(ok));
  }
  console.log('Isolated production build: static metadata, approved entry, public images, HTTP browser flow, no fixture — PASS');
}finally{rmSync(temp,{recursive:true,force:true});}
