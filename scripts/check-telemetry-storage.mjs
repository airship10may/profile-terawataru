import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {chromium} from '@playwright/test';
const source=readFileSync(new URL('../src/telemetry/storage.ts',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const browser=await chromium.launch();
try{
 const ctx=await browser.newContext();
 await ctx.route('https://telemetry-fixture.invalid/**',route=>route.fulfill(route.request().url().endsWith('/storage.js')?{contentType:'text/javascript',body:code}:{contentType:'text/html',body:'<!doctype html><title>local synthetic storage fixture</title>'}));
 const pages=await Promise.all([ctx.newPage(),ctx.newPage()]);
 for(const page of pages){await page.goto('https://telemetry-fixture.invalid/');await page.evaluate(async()=>{const mod=await import('/storage.js');window.makeStore=mod.createTelemetryStorage;window.store=mod.createTelemetryStorage();window.notifications=0;window.store.subscribe(()=>window.notifications++);window.dbName=mod.TELEMETRY_DB})}
 const [a,b]=pages;
 assert.deepEqual(await a.evaluate(()=>window.store.read()),{mode:'unset'});
 const ids=await Promise.all(Array.from({length:24},(_,i)=>pages[i%2].evaluate(()=>window.store.acquire())));
 assert.equal(new Set(ids).size,1);assert.match(ids[0],/^[0-9a-f-]{36}$/);
 await a.evaluate(()=>window.store.setPreference(false));
 await b.waitForFunction(()=>window.notifications>0);
 assert.deepEqual(await b.evaluate(()=>window.store.read()),{mode:'stopped'});
 assert.equal(await b.evaluate(()=>window.store.acquire()),null);
 await a.reload();await a.evaluate(async()=>{const mod=await import('/storage.js');window.store=mod.createTelemetryStorage()});
 assert.deepEqual(await a.evaluate(()=>window.store.read()),{mode:'stopped'});
 await b.evaluate(()=>window.store.setPreference(true));
 assert.deepEqual(await a.evaluate(()=>window.store.read()),{mode:'allowed'});
 const fresh=await Promise.all(pages.map(p=>p.evaluate(()=>window.store.acquire())));
 assert.equal(fresh[0],fresh[1]);assert.notEqual(fresh[0],ids[0]);
 // The tab that wrote stopped must also observe a later re-enable by another tab, without reload.
 await b.evaluate(()=>window.store.setPreference(false));assert.deepEqual(await a.evaluate(()=>window.store.read()),{mode:'stopped'});
 await a.evaluate(()=>window.store.setPreference(true));assert.deepEqual(await b.evaluate(()=>window.store.read()),{mode:'allowed'});
 const again=await b.evaluate(()=>window.store.acquire());assert.notEqual(again,fresh[0]);
 assert.equal(await a.evaluate(()=>window.store.acquire()),again);
 assert.equal(await b.evaluate(async()=>{const s=window.makeStore({channel:()=>{throw Error('blocked')}});try{return await s.acquire()}finally{s.close()}}),again);
 await a.evaluate(()=>window.store.close());await b.evaluate(()=>window.store.close());
 // Corruption fails closed; no automatic ID creation or repair.
 await b.evaluate(async()=>{const req=indexedDB.open(window.dbName,1);const db=await new Promise((res,rej)=>{req.onsuccess=()=>res(req.result);req.onerror=rej});await new Promise((res,rej)=>{const tx=db.transaction('settings','readwrite');tx.objectStore('settings').put({mode:'unknown'},'preference');tx.oncomplete=res;tx.onerror=rej});db.close();window.store=window.makeStore()});
 assert.equal(await b.evaluate(async()=>{try{await window.store.acquire();return false}catch{return true}}),true);
 assert.equal(await b.evaluate(async()=>{const s=window.makeStore({factory:()=>{throw Error('blocked')}});try{await s.acquire();return false}catch{return true}finally{s.close()}}),true);
 await ctx.close();
 console.log('IDB PASS: real Chromium two-tab 24 concurrent acquires, persistent stop, re-enable/new ID, corrupt/denied storage');
}finally{await browser.close()}
