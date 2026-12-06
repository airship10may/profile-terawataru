import {test,expect,type Page,type BrowserContext} from '@playwright/test';
import type * as Validation from '../../infra/telemetry/validation';
import {createServer} from 'vite';
import {readFileSync} from 'node:fs';
import type {Registry} from '../../infra/telemetry/types';
import type {EventsRequest,SessionRequest} from '../../src/telemetry/transport';
const registry=JSON.parse(readFileSync(new URL('../../docs/design/telemetry-registry.json',import.meta.url),'utf8')) as Registry;
let validation:typeof Validation;
test.beforeAll(async()=>{const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:'custom'});try{validation=await server.ssrLoadModule('/infra/telemetry/validation.ts') as typeof Validation}finally{await server.close()}});
const release='a'.repeat(40);
async function mock(context:BrowserContext){
 const sessions:SessionRequest[]=[],batches:EventsRequest[]=[],errors:string[]=[];
 const ids=new Map<string,string>();
 let total=127,eligible=true;
 const config={origin:'http://127.0.0.1:4173',enabled:true,legalApproved:true,current:{id:release,registry:registry as Registry,contentSha256:registry.contentSha256}};
 await context.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin!=='http://127.0.0.1:4173'){await route.abort();return}
   if(!url.pathname.startsWith('/api/v1/')){await route.continue();return}
   try{
     if(url.pathname.endsWith('/eligibility')){await route.fulfill({json:{eligible}});return}
     if(url.pathname.endsWith('/sessions')){
       const x=validation.sessionInput(req.postDataJSON(),config,Date.now());sessions.push(x);
       const existing=ids.get(x.visitorId),sessionId=existing??crypto.randomUUID();if(!existing){ids.set(x.visitorId,sessionId);total++}
       await route.fulfill({json:{sessionId,totalRegistrations:total,newRegistration:!existing}});return;
     }
     const x=validation.eventsInput(req.postDataJSON(),config,Date.now());batches.push(x);
     if(ids.get(x.visitorId)!==x.sessionId)throw Error('ownership');
     await route.fulfill({json:{accepted:x.events.length,duplicates:0}});
   }catch(e){errors.push(String(e));await route.fulfill({status:400,json:{error:'INVALID_REQUEST'}})}
 });
 return {sessions,batches,errors,events:()=>batches.flatMap(b=>b.events),deny:()=>{eligible=false}};
}
async function start(page:Page){await page.goto('./?fixture=telemetry');await expect(page.locator('#counter-digits')).toHaveAttribute('data-value','0127');await page.locator('#enter').click();await page.keyboard.press('Escape');await expect(page.locator('#base')).toHaveJSProperty('inert',false)}
test('06-4d.1 real DOM -> runtime -> backend DTO, all event kinds and registry contexts',async({page,context})=>{
 const m=await mock(context);await start(page);
 await page.locator('#next').click();await page.locator('#next').click();
 await page.locator('#detail').click();
 const summary=page.locator('#detailLayer details summary').first();await summary.click();
 await expect(summary.locator('..')).toHaveJSProperty('open',true);
 await page.locator('#detailLayer .related-links summary').click();
 await page.locator('#detailLayer .related-links a').click({modifiers:['Control']});
 await page.keyboard.press('Escape');await page.locator('#next').click();await page.locator('#detail').click();
 await page.locator('#detailLayer summary').click();await page.locator('#detailLayer a').first().click({modifiers:['Control']});
 await page.keyboard.press('Escape');await page.locator('#connect').click();await page.locator('#linkLayer a').first().click({modifiers:['Control']});await page.keyboard.press('Escape');
 await page.locator('#privacy-room').click();await expect(page.locator('#privacy-status')).toHaveText('計測中');await page.keyboard.press('Escape');
 await expect.poll(()=>new Set(m.events().map(e=>e.type)).size).toBe(6);
 expect(m.errors).toEqual([]);
 expect(m.events().filter(e=>e.type==='enter')).toHaveLength(1);
 expect(m.events().filter(e=>e.type==='link_click').map(e=>e.linkId)).toEqual(['marathon-8byte','shumai-bento','common-note']);
 expect(m.events().filter(e=>e.type==='section_open').map(e=>e.sectionId)).toEqual(['exhibit-03-running-record','exhibit-03-related-links','exhibit-04-recommended-articles']);
 expect(new Set(m.events().map(e=>e.pageId)).size).toBe(1);
 expect(m.sessions).toHaveLength(1);
});
test('06-4d.1 programmatic section/link excluded, stop and re-enable new ID',async({page,context})=>{
 const m=await mock(context);await start(page);await page.locator('#detail').click();
 const d=page.locator('#detailLayer details').first();await d.evaluate((el:HTMLDetailsElement)=>el.open=true);await page.waitForTimeout(100);
 await d.evaluate((el:HTMLDetailsElement)=>el.open=false);await page.waitForTimeout(100);await d.locator('summary').click();
 await page.keyboard.press('Escape');await page.locator('#connect').click();await page.locator('#linkLayer a').first().evaluate((a:HTMLAnchorElement)=>a.click());await page.keyboard.press('Escape');
 await expect.poll(()=>m.events().filter(e=>e.type==='section_open').length).toBe(1);expect(m.events().filter(e=>e.type==='link_click')).toHaveLength(0);
 await page.locator('#privacy-room').click();await expect(page.locator('#privacy-status')).toHaveText('計測中');
 await page.locator('#privacy-toggle').click();await expect(page.locator('#privacy-status')).toHaveText('停止中');
 const before=m.batches.length;await page.keyboard.press('Escape');await page.locator('#next').click();await page.waitForTimeout(2200);expect(m.batches.length).toBe(before);
 await page.locator('#privacy-room').click();await page.locator('#privacy-toggle').click();await expect(page.locator('#privacy-status')).toHaveText('計測中');
 expect(m.sessions).toHaveLength(2);expect(m.sessions[1]?.visitorId).not.toBe(m.sessions[0]?.visitorId);
 await page.keyboard.press('Escape');await page.locator('#next').click();await expect.poll(()=>m.batches.some(b=>b.visitorId===m.sessions[1]?.visitorId)).toBe(true);
 expect(m.errors).toEqual([]);
});
test('06-4d.1 denied eligibility has no POST, no ID, no blocked entry',async({page,context})=>{
 const m=await mock(context);m.deny();await page.goto('./?fixture=telemetry');await expect(page.locator('#counter-digits')).toHaveAttribute('data-value','----');await page.locator('#enter').click();await page.keyboard.press('Escape');await page.locator('#privacy-room').click();await expect(page.locator('#privacy-status')).toHaveText('計測できません');await page.keyboard.press('Escape');await page.locator('#next').click();await page.waitForTimeout(2200);
 expect(m.sessions).toHaveLength(0);expect(m.batches).toHaveLength(0);
});
