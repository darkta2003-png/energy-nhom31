import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
const db=new DatabaseSync(':memory:');
const wrap=(sql,args=[])=>({bind:(...a)=>wrap(sql,a),first:async()=>db.prepare(sql).get(...args),all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>db.prepare(sql).run(...args)});
const env={DB:{prepare:wrap,batch:async a=>{db.exec('BEGIN');try{for(const s of a)await s.run();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}}};
let token;
async function req(path,method='GET',body,expected=200){const r=await worker.fetch(new Request('https://api.example'+path,{method,headers:{Origin:'https://energy-nhom31.pages.dev',...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),env);const j=await r.json();assert.equal(r.status,expected,JSON.stringify(j));return j;}
await req('/health');await req('/me','GET',undefined,401);
const a=await req('/register','POST',{username:'demo_test1',name:'Test A',password:'test-password-123456'},201);token=a.token;
await req('/readings','POST',{rows:[{time:'2026-12-01 01:00',kwh:2.4}]});await req('/settings','POST',{tariff:3000,budget:5});await req('/forecasts','POST',{origin:'2026-12-01 01:00',rows:[1,3,6,24].map(h=>({h,prediction:1.2}))});
assert.equal((await req('/me')).readings[0].kwh,2.4);assert.equal((await req('/me')).forecasts.length,1);
const b=await req('/register','POST',{username:'demo_test2',name:'Test B',password:'test-password-123456'},201);token=b.token;assert.equal((await req('/me')).readings.length,0);assert.equal((await req('/me')).forecasts.length,0);
await req('/readings','POST',{rows:[{time:'2026-02-30 01:00',kwh:0}]},400);await req('/logout','POST',{});await req('/me','GET',undefined,401);token=undefined;await req('/login','POST',{username:'demo_test1',password:'wrong-password-123456'},401);token=(await req('/login','POST',{username:'demo_test1',password:'test-password-123456'})).token;assert.equal((await req('/me')).user.tariff,3000);assert.equal((await req('/me')).readings.length,1);assert.notEqual(db.prepare('select hash from users limit 1').get().hash,'test-password-123456');
console.log('PASS: health, auth, isolation, readings, settings, forecast history, invalid input, logout, persistent re-login, password hash.');
