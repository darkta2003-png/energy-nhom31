(() => {
'use strict';
const API='https://energy-nhom31-api.darkta2003.workers.dev';
const el=id=>document.getElementById('hh-'+id), E=window.EnergyEngine;
const money=v=>Math.round(v).toLocaleString('vi-VN')+' đ';
let token=sessionStorage.getItem('energy-household-token')||'', data=null, mode='login', busy=false;
const msg=(s,bad=false)=>{el('message').textContent=s;el('message').className=bad?'hh-message bad':'hh-message';};
async function call(path,method='GET',payload){
 const r=await fetch(API+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(payload?{'Content-Type':'application/json'}:{})},...(payload?{body:JSON.stringify(payload)}:{})});
 const j=await r.json();if(!r.ok){if(r.status===401&&path!='/login'){clear();}throw Error(j.error||'Không thể kết nối.');}return j;
}
function clear(){token='';data=null;sessionStorage.removeItem('energy-household-token');el('auth').hidden=false;el('dashboard').hidden=true;el('name').textContent='';el('rows').replaceChildren();el('history').replaceChildren();}
async function action(fn){if(busy)return;busy=true;el('root').setAttribute('aria-busy','true');msg('Đang xử lý…');try{await fn()}catch(e){msg(e.message||'Không thể kết nối API.',true)}finally{busy=false;el('root').removeAttribute('aria-busy')}}
function authMode(m){mode=m;el('register-name').hidden=m!=='register';el('house-name').required=m==='register';el('submit').textContent=m==='login'?'Đăng nhập':'Tạo tài khoản';el('login-mode').classList.toggle('primary',m==='login');el('register-mode').classList.toggle('primary',m==='register');el('password').autocomplete=m==='register'?'new-password':'current-password';msg('');}
el('login-mode').onclick=()=>authMode('login');el('register-mode').onclick=()=>authMode('register');
el('auth-form').onsubmit=e=>{e.preventDefault();action(async()=>{const p=el('password');let result;try{result=await call('/'+mode,'POST',{username:el('username').value,password:p.value,name:el('house-name').value})}finally{p.value=''}token=result.token;sessionStorage.setItem('energy-household-token',token);await load();msg('Đăng nhập thành công.');})};
el('logout').onclick=()=>action(async()=>{try{await call('/logout','POST',{})}finally{clear()}msg('Đã đăng xuất.');});
async function load(){data=await call('/me');el('auth').hidden=true;el('dashboard').hidden=false;el('name').textContent=data.user.name;el('tariff').value=data.user.tariff;el('budget').value=data.user.budget;render();}
function rows(container,values){container.replaceChildren();for(const v of values){const tr=document.createElement('tr');for(const cell of v){const td=document.createElement('td');td.textContent=cell;tr.append(td)}container.append(tr)}}
function render(){if(!data)return;const r=data.readings,u=data.user,last=r.at(-1)?.time;el('count').textContent=r.length.toLocaleString('vi-VN');el('reference').textContent=last?'Thống kê theo mốc mới nhất: '+last+' (giờ địa phương do người dùng ghi).':'Chưa có dữ liệu. Nhập tay hoặc tải CSV để bắt đầu.';
 const latest=last?E.ts(last):0,day=last?.slice(0,10),month=last?.slice(0,7);const d=r.filter(x=>x.time.startsWith(day||'!')),w=r.filter(x=>E.ts(x.time)>latest-168*E.HOUR),m=r.filter(x=>x.time.startsWith(month||'!'));const sum=a=>a.reduce((s,x)=>s+x.kwh,0);
 for(const [id,a] of [['day',d],['week',w],['month',m]]){el(id).textContent=r.length?fmt(sum(a),2)+' kWh':'—';el(id+'-hours').textContent=a.length+' giờ đã ghi';}
 el('cost').textContent=r.length?money(sum(m)*u.tariff):'—';el('alert').textContent=!r.length?'Chưa đủ dữ liệu để kiểm tra ngưỡng.':sum(d)>u.budget?'Cảnh báo: tổng lượng điện đã ghi trong ngày vượt ngưỡng '+u.budget+' kWh.':'Tổng điện đã ghi trong ngày chưa vượt ngưỡng '+u.budget+' kWh.';el('alert').classList.toggle('bad',sum(d)>u.budget);
 rows(el('rows'),r.slice(-24).reverse().map(x=>[x.time,fmt(x.kwh,3)]));
 rows(el('history'),data.forecasts.map(x=>[new Date(x.created).toLocaleString('vi-VN'),x.origin,...[1,3,6,24].map(h=>fmt(x.payload.find(p=>p.h===h)?.prediction,3))]));
 const recent=r.filter(x=>E.ts(x.time)>latest-168*E.HOUR);el('forecast-info').textContent=recent.length===168?'Đã đủ 168 giờ liên tiếp; sẵn sàng dự báo.':'Có '+recent.length+'/168 giờ trong cửa sổ mới nhất. Cần đủ 168 giờ liên tiếp để dự báo hộ gia đình.';el('predict').disabled=recent.length!==168;
 window.drawHousehold();}
window.drawHousehold=()=>{if(!data||!data.readings.length)return;const r=data.readings.slice(-48);chart('hh-chart',[{values:r.map(x=>x.kwh)}],r.map(x=>x.time.slice(5,13)),{bars:true});};
const parseTime=s=>{s=s.trim().replace('T',' ');if(!/^\d{4}-\d{2}-\d{2} \d{2}:00(:00)?$/.test(s)||!Number.isFinite(E.ts(s))||E.stamp(E.ts(s))!==s.slice(0,16))throw Error('Mốc thời gian cần đúng giờ: YYYY-MM-DD HH:00.');return s.slice(0,16);};
const energy=s=>{if(String(s).trim()===''||!Number.isFinite(+s)||+s<0||+s>100000)throw Error('Điện năng phải là số từ 0 đến 100.000 kWh.');return +s;};
el('manual').onsubmit=e=>{e.preventDefault();action(async()=>{await call('/readings','POST',{rows:[{time:parseTime(el('time').value),kwh:energy(el('kwh').value)}]});await load();msg('Đã lưu bản ghi.');})};
el('settings').onsubmit=e=>{e.preventDefault();action(async()=>{await call('/settings','POST',{tariff:+el('tariff').value,budget:+el('budget').value});await load();msg('Đã lưu cài đặt.');})};
el('import').onsubmit=e=>{e.preventDefault();action(async()=>{const f=el('csv').files[0];if(!f||f.size>2000000)throw Error('Chọn CSV nhỏ hơn 2 MB.');const lines=(await f.text()).replace(/^\uFEFF/,'').trim().split(/\r?\n/),split=s=>s.split(',').map(x=>x.trim().replace(/^"|"$/g,'')),head=split(lines.shift()),di=head.indexOf('datetime'),ei=head.indexOf('energy_kwh');if(di<0||ei<0)throw Error('CSV cần hai cột datetime,energy_kwh.');const rr=[],seen=new Set;let skipped=0;for(const l of lines){if(!l.trim())continue;const c=split(l),time=parseTime(c[di]||'');if(seen.has(time))throw Error('Trùng mốc giờ '+time);seen.add(time);if(c[ei]===''){skipped++;continue;}rr.push({time,kwh:energy(c[ei])})}if(!rr.length||rr.length>8784)throw Error('Cần 1–8.784 bản ghi hợp lệ.');let done=0;try{for(let i=0;i<rr.length;i+=50){const b=rr.slice(i,i+50);await call('/readings','POST',{rows:b});done+=b.length;}}catch(e){await load();throw Error('Đã lưu '+done+' dòng trước khi gặp lỗi: '+e.message)}await load();msg('Đã lưu '+done+' bản ghi'+(skipped?'; bỏ qua '+skipped+' ô thiếu':'')+'.');})};
el('predict').onclick=()=>action(async()=>{const r=data.readings,last=E.ts(r.at(-1).time),map=new Map(r.map(x=>[E.ts(x.time),x.kwh])),h=Array.from({length:168},(_,i)=>map.get(last-(167-i)*E.HOUR));if(h.some(x=>x===undefined))throw Error('Cần đủ 168 giờ liên tiếp.');const result=E.run(ENERGY,h,last,[1,3,6,24],false);await call('/forecasts','POST',{origin:E.stamp(last),rows:result.map(x=>({h:x.h,prediction:x.prediction}))});await load();msg('Đã dự báo và lưu 4 tầm. Kết quả ở bảng lịch sử.');});
el('download').onclick=()=>{if(!data?.readings.length){msg('Chưa có dữ liệu.',true);return;}const blob=new Blob(['datetime,energy_kwh\n'+data.readings.map(r=>r.time+':00,'+r.kwh).join('\n')],{type:'text/csv'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='dien-nang-ho-gia-dinh.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
if(token)action(async()=>{await load();msg('');});
})();
