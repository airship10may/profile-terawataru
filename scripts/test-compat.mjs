import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {join,resolve,sep,extname} from 'node:path';
import {createServer} from 'node:http';
import {chromium,firefox,webkit} from '@playwright/test';
import {loadPublicContent} from './content-validation.mjs';

// 実ブラウザエンジンで主要操作を比較する。エミュレーションはスマートフォン実機ではない。
import {publicQaTarget} from './public-qa-target.mjs';
const target=publicQaTarget(process.argv.slice(2));
const content=loadPublicContent(process.cwd()),dist=resolve(target.dist),out=resolve(target.out);
mkdirSync(out,{recursive:true});
const base=target.base;
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png'};
const server=createServer((req,res)=>{
  try{
    const path=new URL(req.url,'http://localhost').pathname;
    if(!path.startsWith(base)){res.writeHead(404).end();return;}
    const file=resolve(dist,path.slice(base.length)||'index.html');
    if(!file.startsWith(dist+sep)||!existsSync(file)){res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'}).end(readFileSync(file));
  }catch{res.writeHead(404).end();}
});
await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
const address='http://127.0.0.1:'+server.address().port+base,report=[];
const check=(v,msg)=>{if(!v)throw Error(msg);};
try{
  for(const [name,engine] of [['chromium',chromium],['firefox',firefox],['webkit',webkit]]){
    const browser=await engine.launch();
    try{
      for(const [width,height] of [[1440,900],[390,844],[390,660]]){
        const mobile=width===390;
        const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,reducedMotion:mobile?'reduce':'no-preference',...(name!=='firefox'&&mobile?{hasTouch:true,isMobile:true}:{})});
        const page=await context.newPage(),errors=[],requests=[];
        page.setDefaultTimeout(12000);
        page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));page.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
        // 低速相当の作品取得を再現しても案内・詳細操作が画像の完了に依存しないことを確認。
        if(name==='chromium'&&mobile)await page.route('**/assets/exhibits/*',async r=>{await new Promise(ok=>setTimeout(ok,700));await r.continue();});
        await page.goto(address,{waitUntil:'domcontentloaded'});
        if(!mobile){
          await page.locator('#enter').waitFor({state:'visible'});
          await page.locator('#entrance').waitFor({state:'hidden',timeout:10000});await page.locator('#welcome').waitFor({state:'visible'});
        }else await page.locator('#welcome').waitFor({state:'visible'});
        check(await page.locator('#base').evaluate(el=>el.inert),'Guide background not inert');
        check(await page.locator('#skip').isHidden()===mobile,'Guide skip mode mismatch');
        for(const step of content.welcomeSteps){
          check(await page.locator('#speech').innerText()===(mobile?(step.mobileMessage??step.message):step.message),'Guide text mismatch');
          check(await page.locator('#welcome').getAttribute('data-spotlight')===(step.spotlight??'none'),'Guide spotlight mismatch');
          if(step.spotlight){
            const onScreen=await page.locator(step.spotlight==='caption'?'.caption-panel':'.nav').evaluate(el=>{const r=el.getBoundingClientRect();return r.right+5>0&&r.left-5<innerWidth&&r.bottom+5>0&&r.top-5<innerHeight;});
            check(await page.locator('.welcome-spotlight').isVisible()===onScreen,'Spotlight visibility mismatch');
          }
          if(mobile){check(await page.locator('#advance .guide-arrow').isVisible(),'Guide triangle missing');if(name==='firefox')await page.locator('.dialogue').click({position:{x:8,y:8}});else await page.locator('.dialogue').tap({position:{x:8,y:8}});}else await page.locator('#advance').click();
        }
        check(await page.locator('#welcome').isHidden(),'Guide did not finish');
        for(const [i,e] of content.exhibits.entries()){
          check(await page.locator('#title').innerText()===e.title,'Exhibit title mismatch');
          await page.locator('#detail').focus();await page.keyboard.press('Enter');
          const layer=page.locator('#detailLayer');await layer.waitFor({state:'visible'});
          check(await page.locator('#detailTitle').innerText()===e.title,'Detail title mismatch');
          check(await page.locator('#close').evaluate(el=>el===document.activeElement),'Modal focus missing');
          if(await layer.locator('summary').count()){
            await layer.locator('summary').first().click();
            check(await layer.locator('details').first().evaluate(el=>el.open),'Disclosure failed');
          }
          const rect=await layer.locator('.paper').boundingBox();
          check(rect&&rect.x>=-.5&&rect.y>=-.5&&rect.x+rect.width<=width+.5&&rect.y+rect.height<=height+.5,'Dialog outside viewport');
          await page.keyboard.press('Escape');await layer.waitFor({state:'hidden'});
          check(await page.locator('#detail').evaluate(el=>el===document.activeElement),'Focus restoration failed');
          await page.locator('#artwork').evaluate(img=>img.decode());
          check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow');
          if(mobile)check(await page.evaluate(()=>document.documentElement.scrollHeight<=(window.visualViewport?.height??innerHeight)+1),'Mobile vertical overflow '+e.id+' '+height);
          if(i<content.exhibits.length-1)await page.locator('#next').click();
          else check(await page.locator('#next').isDisabled(),'Last next enabled');
        }
        await page.locator('#connect').click();await page.locator('#linkLayer').waitFor({state:'visible'});
        check(await page.locator('#linkLayer a').count()===content.links.length,'LINK count mismatch');
        if(mobile&&name!=='firefox')await page.touchscreen.tap(2,2);else await page.mouse.click(2,2);
        await page.locator('#linkLayer').waitFor({state:'hidden'});
        await page.reload({waitUntil:'domcontentloaded'});
        if(!mobile){await page.locator('#enter').waitFor({state:'visible'});await page.locator('#enter').click();}
        await page.waitForFunction(()=>document.querySelector('#base')?.inert===false&&document.querySelector('#entrance')?.hidden===true);await page.locator('#title').waitFor({state:'visible'});
        check(await page.locator('#welcome').isHidden(),'Guide repeated after reload');
        check(!errors.length,'Browser errors '+errors.join(', '));
        check(requests.every(u=>u.startsWith(address)||u.startsWith('data:')),'Unexpected external request');
        report.push({engine:name,version:browser.version(),width,height,exhibits:content.exhibits.length,status:'PASS'});
        console.log('Compatibility: '+name+' '+width+'x'+height+' — PASS');
        await context.close();
      }
    }finally{await browser.close();}
  }
}finally{writeFileSync(join(out,'compatibility.json'),JSON.stringify(report,null,2)+'\n');await new Promise(ok=>server.close(ok));}
