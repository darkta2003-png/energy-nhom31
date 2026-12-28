// Energy Lab household API. D1 binding DB; scoped bearer sessions.
const allowed=new Set(['https://energy-nhom31.pages.dev','https://darkta2003-png.github.io']);
const encoder=new TextEncoder();
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const unhex=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
const digest=async s=>hex(await crypto.subtle.digest('SHA-256',encoder.encode(s)));
async function passwordHash(p,s){const k=await crypto.subtle.importKey('raw',encoder.encode(p),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:unhex(s),iterations:100000},k,256))}
function equal(a,b){if(!a||!b||a.length!==b.length)return false;let x=0;for(let i=0;i<a.length;i++)x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0}
const SCHEMA=[
'CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, name TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, tariff REAL NOT NULL DEFAULT 2500, budget REAL NOT NULL DEFAULT 10)',
'CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, uid TEXT NOT NULL, expires INTEGER NOT NULL)',
'CREATE INDEX IF NOT EXISTS session_uid ON sessions(uid)',
'CREATE TABLE IF NOT EXISTS readings (uid TEXT NOT NULL, time TEXT NOT NULL, kwh REAL NOT NULL, PRIMARY KEY(uid,time))',
'CREATE TABLE IF NOT EXISTS forecasts (id TEXT PRIMARY KEY, uid TEXT NOT NULL, created TEXT NOT NULL, origin TEXT NOT NULL, payload TEXT NOT NULL)',
'CREATE INDEX IF NOT EXISTS forecast_uid ON forecasts(uid,created)',
'CREATE TABLE IF NOT EXISTS limits (key TEXT PRIMARY KEY, bucket INTEGER NOT NULL, count INTEGER NOT NULL)'
];
let initialized=false;
async function init(db){if(!initialized){await db.batch(SCHEMA.map(x=>db.prepare(x)));initialized=true}}
function invalid(message,status=400){throw Object.assign(new Error(message),{status})}
const timePattern=/^\d{4}-\d{2}-\d{2} \d{2}:00$/;
function validTime(t){if(typeof t!=='string'||!timePattern.test(t))return false;const n=Date.parse(t.replace(' ','T')+':00Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,16).replace('T',' ')===t}
function boundedNum(n,min,max){return typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max}
function validateUser(x){const username=String(x.username||'').trim().toLowerCase();const p=x.password;if(!/^[a-z0-9_.-]{4,40}$/.test(username)||typeof p!=='string'||p.length<12||p.length>128)invalid('Tên đăng nhập 4–40 ký tự chữ/số/._-; mật khẩu 12–128 ký tự.');return [username,p]}
async function rate(db,req,username,kind){const ip=req.headers.get('CF-Connecting-IP')||'local';const b=Math.floor(Date.now()/900000);
 for(const key of [await digest(kind+':ip:'+ip),await digest(kind+':user:'+username)]){
  const rec=await db.prepare('INSERT INTO limits(key,bucket,count) VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN bucket=excluded.bucket THEN count+1 ELSE 1 END,bucket=excluded.bucket RETURNING count').bind(key,b).first();
  if(rec.count>(kind==='register'?5:10))invalid('Quá nhiều lần thử. Hãy thử lại sau 15 phút.',429);
 }}
async function createSession(db,id){const token=random(32);await db.prepare('INSERT INTO sessions(hash,uid,expires) VALUES(?,?,?)').bind(await digest(token),id,Date.now()+8*3600000).run();return token}
async function auth(db,req){const token=(req.headers.get('Authorization')||'').match(/^Bearer ([a-f0-9]{64})$/)?.[1];if(!token)invalid('Bạn cần đăng nhập.',401);
 const u=await db.prepare('SELECT u.id,u.username,u.name,u.tariff,u.budget FROM sessions s JOIN users u ON s.uid=u.id WHERE s.hash=? AND s.expires>?').bind(await digest(token),Date.now()).first();if(!u)invalid('Phiên đã hết hạn. Hãy đăng nhập lại.',401);return [u,token]}
async function body(req){const raw=await req.text();if(raw.length>450000)invalid('Dữ liệu quá lớn.',413);try{return JSON.parse(raw)}catch{invalid('JSON không hợp lệ.')}}
export default {async fetch(req,env){
 const origin=req.headers.get('Origin');const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin'};
 if(origin&&allowed.has(origin))Object.assign(headers,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, DELETE, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization'});
 const out=(x,status=200)=>new Response(JSON.stringify(x),{status,headers});
 if(origin&&!allowed.has(origin))return out({error:'Nguồn truy cập không được phép.'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 try{
 const db=env.DB;if(!db)return out({error:'Cơ sở dữ liệu chưa được kết nối.'},503);
 await init(db);
 const path=new URL(req.url).pathname,m=req.method;
 if(path==='/health'&&m==='GET'){await db.prepare('SELECT 1 AS ok').first();return out({ok:true,service:'Energy Lab household'})}
 if((path==='/register'||path==='/login')&&m==='POST'){
  const x=await body(req),[username,p]=validateUser(x);await rate(db,req,username,path.slice(1));
  if(path==='/register'){
   const name=String(x.name||'').trim();if(!name||name.length>80)invalid('Tên hộ gia đình phải có 1–80 ký tự.');
   if(await db.prepare('SELECT id FROM users WHERE username=?').bind(username).first())invalid('Tên đăng nhập đã được sử dụng.',409);
   const id=crypto.randomUUID(),salt=random(16),hash=await passwordHash(p,salt);
   try{await db.prepare('INSERT INTO users(id,username,name,salt,hash) VALUES(?,?,?,?,?)').bind(id,username,name,salt,hash).run()}catch(e){if(String(e).includes('UNIQUE'))invalid('Tên đăng nhập đã được sử dụng.',409);throw e}
   return out({token:await createSession(db,id),user:{name,username,tariff:2500,budget:10}},201)
  }
  const u=await db.prepare('SELECT * FROM users WHERE username=?').bind(username).first();
  const h=await passwordHash(p,u?.salt||'00000000000000000000000000000000');
  if(!u||!equal(h,u.hash))invalid('Tên đăng nhập hoặc mật khẩu không đúng.',401);
  return out({token:await createSession(db,u.id),user:{name:u.name,username:u.username,tariff:u.tariff,budget:u.budget}})
 }
 const [u,token]=await auth(db,req);
 if(path==='/logout'&&m==='POST'){await db.prepare('DELETE FROM sessions WHERE hash=?').bind(await digest(token)).run();return out({ok:true})}
 if(path==='/me'&&m==='GET'){
  const {results:readings}=await db.prepare('SELECT time,kwh FROM readings WHERE uid=? ORDER BY time DESC LIMIT 8784').bind(u.id).all();
  const {results:forecasts}=await db.prepare('SELECT id,created,origin,payload FROM forecasts WHERE uid=? ORDER BY created DESC LIMIT 100').bind(u.id).all();
  return out({user:{name:u.name,username:u.username,tariff:u.tariff,budget:u.budget},readings:readings.reverse(),forecasts:forecasts.map(r=>({...r,payload:JSON.parse(r.payload)}))})
 }
 if(path==='/settings'&&m==='POST'){const x=await body(req);if(!boundedNum(x.tariff,0,100000)||!boundedNum(x.budget,0.01,100000))invalid('Đơn giá hoặc ngưỡng không hợp lệ.');await db.prepare('UPDATE users SET tariff=?,budget=? WHERE id=?').bind(x.tariff,x.budget,u.id).run();return out({ok:true})}
 if(path==='/readings'&&m==='POST'){
  const x=await body(req);const rows=x.rows;if(!Array.isArray(rows)||rows.length<1||rows.length>1000)invalid('Mỗi yêu cầu nhận 1–1000 hàng.');
  const seen=new Set();for(const r of rows){if(!validTime(r.time)||!boundedNum(r.kwh,0,100000)||seen.has(r.time))invalid('Dữ liệu thời gian hoặc kWh không hợp lệ/trùng.');seen.add(r.time)}
  // D1 batch size kept small by frontend; cap account to at most one year of hourly data.
  const c=await db.prepare('SELECT COUNT(*) AS n FROM readings WHERE uid=?').bind(u.id).first();if(c.n+rows.length>8784)invalid('Tối đa 8.784 bản ghi mỗi tài khoản (kể cả đợt nhập này).');
  for(let i=0;i<rows.length;i+=50)await db.batch(rows.slice(i,i+50).map(r=>db.prepare('INSERT INTO readings(uid,time,kwh) VALUES(?,?,?) ON CONFLICT(uid,time) DO UPDATE SET kwh=excluded.kwh').bind(u.id,r.time,r.kwh)));
  return out({saved:rows.length})
 }
 if(path==='/readings'&&m==='DELETE'){const x=await body(req);if(!validTime(x.time))invalid('Mốc giờ không hợp lệ.');await db.prepare('DELETE FROM readings WHERE uid=? AND time=?').bind(u.id,x.time).run();return out({ok:true})}
 if(path==='/forecasts'&&m==='POST'){
  const x=await body(req);if(!validTime(x.origin)||!Array.isArray(x.rows)||x.rows.length!==4||new Set(x.rows.map(r=>r.h)).size!==4||x.rows.some(r=>![1,3,6,24].includes(r.h)||!boundedNum(r.prediction,0,100000)))invalid('Dự báo không hợp lệ.');
  const clean=x.rows.map(r=>({h:r.h,prediction:r.prediction}));await db.prepare('INSERT INTO forecasts(id,uid,created,origin,payload) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),u.id,new Date().toISOString(),x.origin,JSON.stringify(clean)).run();
  await db.prepare('DELETE FROM forecasts WHERE uid=? AND id NOT IN (SELECT id FROM forecasts WHERE uid=? ORDER BY created DESC LIMIT 100)').bind(u.id,u.id).run();return out({ok:true})
 }
 if(path==='/account'&&m==='DELETE'){
  const x=await body(req),row=await db.prepare('SELECT salt,hash FROM users WHERE id=?').bind(u.id).first();
  if(typeof x.password!=='string'||x.password.length>128||!equal(await passwordHash(x.password,row.salt),row.hash))invalid('Mật khẩu không đúng.',401);
  await db.batch(['DELETE FROM forecasts WHERE uid=?','DELETE FROM readings WHERE uid=?','DELETE FROM sessions WHERE uid=?','DELETE FROM users WHERE id=?'].map(q=>db.prepare(q).bind(u.id)));return out({ok:true})
 }
 return out({error:'Không tìm thấy chức năng.'},404)
 }catch(e){if(!e.status)console.error('Household API:',e?.message||'error');return out({error:e.status?e.message:'Hệ thống tạm thời gặp lỗi.'},e.status||500)}
}};
