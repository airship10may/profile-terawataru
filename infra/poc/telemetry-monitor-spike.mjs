import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Miniflare} from 'miniflare';
import {rolldown} from 'rolldown';
const root=new URL('../../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');
const bundle=await rolldown({input:fileURLToPath(new URL('infra/telemetry/monitor-store.ts',root)),platform:'node'});
let code;try{const out=await bundle.generate({format:'es'});assert.equal(out.output.length,1);code=out.output[0].code}finally{await bundle.close()}
const {createMonitorStore}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const mf=new Miniflare({workers:[{config:{name:'local-monitor',compatibilityDate:'2026-11-19',manifest:{mainModule:'index.js',modules:{'index.js':{type:'esm',contents:'export default {fetch(){return new Response("local only")}}'}}},env:{DB:{type:'d1',id:'local-monitor'}},exports:{}}}]});
try{
 const db=await mf.getD1Database('DB');
 await db.batch(JSON.parse(read('infra/poc/ddl-statements.json')).map(s=>db.prepare(s)));
 // Keep original raw-capacity measurement fixture unchanged. Apply new tiny
 // operational singleton in this independent local test only.
 const migration=read('migrations/0003_operational_state.sql').split('\n').filter(s=>!s.trimStart().startsWith('--')).join('\n').split(';').map(s=>s.trim()).filter(Boolean);
 await db.batch(migration.map(s=>db.prepare(s)));
 let now=Date.UTC(2026,11,7,1);const day=86400000;
 const sample=(bytes=200000000)=>({measuredAtMs:now,dbBytes:bytes,quota:{windowStartMs:Math.floor(now/day)*day,reads:100,writes:100,requests:100},maintenance:{archiveThroughDayMs:Math.floor((now+32400000)/day)*day-32400000-3*day,archiveBlocked:false,archiveFailures:0,sweepFailures:0,lastSweepAtMs:now,lastReceiptSweepAtMs:now,rawBacklog:false,receiptBacklog:false}});
 const a=createMonitorStore(db,()=>now),b=createMonitorStore(db,()=>now);
 assert.equal(await a.permitted(),false);await a.sample(sample());assert.equal(await b.permitted(),false);await a.resume(true);assert.equal(await b.permitted(),true);
 now++;await a.sample(sample(400000000));assert.equal(await b.permitted(),false);await assert.rejects(b.resume(true));
 now++;await b.sample(sample());assert.equal(await a.permitted(),false);await a.resume(true);assert.equal(await b.permitted(),true);
 // Force a stale read before another adapter writes a stop. CAS cannot undo it.
 const stale=await a.read();let held=true;
 const proxy={prepare:s=>db.prepare(s),async batch(stmts){if(held){held=false;const old=await db.batch(stmts);await b.stop();return old}return db.batch(stmts)}};
 const race=createMonitorStore(proxy,()=>now);
 now++;await race.sample(sample());assert.equal(await a.permitted(),false);
 assert.equal((await a.read()).revision,stale.revision+2);
 // A concurrent stop losing its first CAS must retry on the latest revision.
 now++;await a.sample(sample());await a.resume(true);
 const beforeStop=await a.read();let stopHeld=true;
 const stopProxy={prepare:s=>db.prepare(s),async batch(stmts){if(stopHeld){stopHeld=false;const old=await db.batch(stmts);now++;await b.sample(sample());return old}return db.batch(stmts)}};
 await createMonitorStore(stopProxy,()=>now).stop();assert.equal(await b.permitted(),false);
 assert.equal((await a.read()).revision,beforeStop.revision+2);
 now++;await a.sample(sample());await a.resume(true);assert.equal(await b.permitted(),true);now+=900001;assert.equal(await b.permitted(),false);
 await db.prepare("UPDATE telemetry_operational_state SET state_json='{}' WHERE id=1").run();assert.equal(await a.permitted(),false);await assert.rejects(a.resume(true));
 await db.prepare('DELETE FROM telemetry_operational_state').run();assert.equal(await b.permitted(),false);
 console.log('MONITOR_D1_PASS default-off / shared latch / explicit resume / stale CAS / expired lease / corrupt and missing state');
}finally{await mf.dispose()}
