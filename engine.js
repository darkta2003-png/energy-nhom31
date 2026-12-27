(function(root){
 'use strict';
 const H=[1,3,6,24], HOUR=3600000;
 const ts=s=>Date.parse(String(s).replace(' ','T').replace(/Z$/,'')+'Z');
 const date=t=>new Date(t).toISOString().slice(0,10);
 const stamp=t=>new Date(t).toISOString().slice(0,16).replace('T',' ');
 const fmtDate=t=>date(t).split('-').reverse().join('/')+' '+new Date(t).toISOString().slice(11,16);
 function stats(a,n){let v=a.slice(-n).filter(x=>x!==null&&Number.isFinite(x));if(!v.length)return [null,null];let m=v.reduce((s,x)=>s+x,0)/v.length;return [m,v.length>1?Math.sqrt(v.reduce((s,x)=>s+(x-m)**2,0)/(v.length-1)):null]}
 function features(history,origin,h){
  if(history.length<168)throw Error('Cần dữ liệu lịch sử tối thiểu 168 mốc giờ liên tiếp.');
  if(history.at(-1)===null||!Number.isFinite(history.at(-1)))throw Error('Giờ quan sát cuối phải có giá trị điện năng hợp lệ.');
  const t=new Date(origin+h*HOUR),hr=t.getUTCHours(),dow=(t.getUTCDay()+6)%7;
  const a=history.slice(-168),v={lag_1:a.at(-1),lag_24:a.at(-24),lag_168:a.at(-168),hour:hr,day_of_week:dow,seasonal:a.at(-(25-h)),hour_sin:Math.sin(2*Math.PI*hr/24),hour_cos:Math.cos(2*Math.PI*hr/24),weekend:+(dow>=5)};
  [3,24,168].forEach(n=>{const [mean,std]=stats(a,n);v['mean_'+n]=mean;v['std_'+n]=std});return v;
 }
 function leaf(tree,x){while(Array.isArray(tree)){tree=x[tree[0]]<Math.fround(tree[1])?tree[2]:tree[3]}return Math.fround(tree)}
 function predict(bundle,history,origin,h){const f=features(history,origin,h),x=bundle.columns.map((c,i)=>Math.fround(f[c]===null||!Number.isFinite(f[c])?bundle.impute[i]:f[c]));let total=Math.fround(bundle.base);for(const tree of bundle.trees)total=Math.fround(total+leaf(tree,x));return Math.max(0,total)}
 function historyAt(data,origin){const i=(origin-ts(data.start))/HOUR;if(!Number.isInteger(i)||i<167||i>=data.values.length)throw Error('Mốc quan sát nằm ngoài phạm vi dữ liệu.');return data.values.slice(i-167,i+1)}
 function actualAt(data,t){const i=(t-ts(data.start))/HOUR;return Number.isInteger(i)&&i>=0&&i<data.values.length?data.values[i]:null}
 function run(data,history,t,hs,actual=true){return hs.map(h=>({h,target:fmtDate(t+h*HOUR),prediction:predict(data.models[h],history,t,h),actual:actual?actualAt(data,t+h*HOUR):null,model:data.models[h].name}))}
 function parseCSV(raw){
  const lines=raw.replace(/^\uFEFF/,'').trim().split(/\r?\n/);if(lines.length<169)throw Error('CSV cần có ít nhất 168 hàng dữ liệu theo giờ.');
  const header=lines.shift().split(',').map(x=>x.trim().replace(/^"|"$/g,''));const di=header.indexOf('datetime'),ei=header.indexOf('energy_kwh');if(di<0||ei<0)throw Error('CSV phải có cột datetime và energy_kwh.');
  const seen=new Map();for(const l of lines){if(!l.trim())continue;const c=l.split(',').map(x=>x.trim().replace(/^"|"$/g,'')),s=c[di];if(!/^\d{4}-\d{2}-\d{2}[ T]\d{2}:00(:00)?$/.test(s))throw Error('Thời gian phải đúng dạng YYYY-MM-DD HH:00:00.');const t=ts(s);if(!Number.isFinite(t)||stamp(t)!==s.replace('T',' ').slice(0,16)||seen.has(t))throw Error('Thời gian không hợp lệ hoặc trùng nhau.');const v=c[ei];const n=v===''?null:Number(v);if(v===undefined||n!==null&&(!Number.isFinite(n)||n<0))throw Error('Điện năng phải là số hữu hạn, không âm, hoặc ô trống.');seen.set(t,n)}
  const times=[...seen.keys()].sort((a,b)=>a-b),end=times.at(-1);if(times.length<168||(end-times[0])/HOUR<167)throw Error('Cần ít nhất 168 mốc dữ liệu theo giờ.');
  const hist=Array.from({length:168},(_,i)=>seen.get(end-(167-i)*HOUR)??null);if(hist.at(-1)===null)throw Error('Giờ mới nhất bị thiếu điện năng.');return {history:hist,origin:end};
 }
 const api={H,HOUR,ts,date,stamp,fmtDate,features,predict,historyAt,actualAt,run,parseCSV};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.EnergyEngine=api;
})(typeof window==='undefined'?globalThis:window);
