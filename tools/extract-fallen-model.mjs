// Reproducible allowlisted input -> structural counts. No outcome/return fitting.
import fs from 'node:fs';
import crypto from 'node:crypto';
const root=new URL('../reports/fallen-sample-1000-2026-11-29/',import.meta.url);
const files=['recording.json','recording-enhanced-x10.json','recording-buy100.json'];
const recordings=files.map(f=>JSON.parse(fs.readFileSync(new URL(f,root))));
const init=recordings[0].entries[0].response;
const profiles={};
function add(name,g,active){
 const p=profiles[name]??={screens:0,regular:Array.from({length:5},()=>Array(12).fill(0)),roles:{}};
 let books=0,special=0;p.screens++;
 g.forEach((s,i)=>{if(s===1)books|=1<<i;else if(s===active)special|=1<<i;else p.regular[i%5][s]++;});
 const key=books+':'+special;p.roles[key]=(p.roles[key]||0)+1;
}
for(let f=0;f<3;f++){
 let active=null,free=false;
 for(const e of recordings[f].entries){
  const r=e.response;
  if(e.action==='doMysteryScatter'){active=Number(r.ms);free=true;continue;}
  if(e.action!=='doSpin')continue;
  const g=r.s.split(',').map(Number);
  const selected=free?active:f===1?6:null;
  add(free?(selected<=6?'freeHigh':'freeLow'):f===0?'base':f===1?'enhanced':'purchase',g,selected);
  if(r.fs_total){free=false;active=null;}
 }
}
for(const p of Object.values(profiles))p.roles=Object.entries(p.roles).map(([key,weight])=>[...key.split(':').map(Number),weight]);
const data={version:'fallen-structural-v1',note:'Native paytable and lines; empirical role masks + independent per-column regular symbols. Not provider RNG. Init reel strips do not reconstruct most recorded windows and are NOT treated as probability strips. Enhanced low symbols reuse the only captured enhanced (symbol 6) role distribution; FS high/low groups pooled. All-book line uses top-symbol convention (unobserved). Purchase regular pool uses base (four triggers insufficient). Reel-set IDs are presentation only.',
 sources:files.map((file,i)=>({file,sha256:crypto.createHash('sha256').update(JSON.stringify(recordings[i].entries)).digest('hex')})),
 lines:[[5,6,7,8,9],[0,1,2,3,4],[10,11,12,13,14],[0,6,12,8,4],[10,6,2,8,14],[5,1,2,3,9],[5,11,12,13,9],[0,1,7,13,14],[10,11,7,3,4],[5,11,7,3,9]],
 paytable:init.paytable.split(';').map(s=>s.split(',').map(Number)),scatterPay:[0,0,0,2,20,200],maxWinX:5000,
 coins:JSON.parse(fs.readFileSync(new URL('../games/20-book-of-the-fallen/offline/mock-data.json',import.meta.url))).init.sc.split(',').map(Number),capturedCoins:init.sc.split(',').map(Number),profiles};
fs.writeFileSync(new URL('../lib/fallen-data21.json',import.meta.url),JSON.stringify(data,null,2)+'\n');
console.log(Object.fromEntries(Object.entries(profiles).map(([k,p])=>[k,p.screens])));
