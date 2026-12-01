// Freeze descriptive counts, not a target-RTP fit. Only the unselected ordered
// 1000-spin sample is used; earlier selected feature captures are replay tests.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const root=new URL('../',import.meta.url),path=new URL('reports/splash-sample-1000-2026-11-29/recording.json',root);
const raw=fs.readFileSync(path),entries=JSON.parse(raw).entries;
const native=JSON.parse(fs.readFileSync(new URL('lib/splash-data21.json',root)));
const sets=Array(11).fill(0),scatter=Array.from({length:11},()=>Array(5).fill(0));
const masks=Array.from({length:11},()=>Array(32).fill(0));
const freeSetCounts={},collectionFishValueCounts={};let naturalFish=0;
const symbols=Array.from({length:5},()=>Array(13).fill(0)),fish={};
let free=false,down=false,paid=0,freeSpins=0,naturalFishermen=0,nativeFishermanExposure=0;
const compatibility={base:{columns:0,matches:0},free:{columns:0,matches:0}};
for(const e of entries){
 if(e.action==='doBonus'){free=true;continue;}
 if(e.action!=='doSpin')continue;
 const r=e.response,flat=(r.is||r.s).split(',').map(Number),set=Number(r.reel_set),first=!free&&!down;
 const kind=free?'free':'base';
 if(first||free)for(let c=0;c<5;c++){
  const reel=native.reelSets[set][c];compatibility[kind].columns++;
  if(reel.some((_,p)=>[0,1,2].every(y=>reel[(p+y)%reel.length]===flat[c+y*5])))compatibility[kind].matches++;
 }
 if(first){
  paid++;sets[set]++;let mask=0;for(let c=0;c<5;c++)if([0,1,2].some(y=>flat[5*y+c]===1))mask|=1<<c;masks[set][mask]++;
  for(let p=0;p<15;p++){const c=p%5,s=flat[p];if(s===1)scatter[set][c]++;else symbols[c][s]++;}
  for(const value of r.mo?.split(',').map(Number)||[])if(value>0)fish[value]=(fish[value]||0)+1;
 }
 if(free){
  freeSpins++;naturalFishermen+=flat.filter(s=>s===2).length;naturalFish+=flat.filter(s=>s===7).length;
  freeSetCounts[set]=(freeSetCounts[set]||0)+1;
  if(r.s.split(',').includes('2'))for(const value of r.mo?.split(',').map(Number)||[])if(value>0)collectionFishValueCounts[value]=(collectionFishValueCounts[value]||0)+1;
  nativeFishermanExposure+=native.reelSets[set].reduce((sum,reel)=>sum+3*reel.filter(s=>s===2).length/reel.length,0);
 }
 down='rs_p'in r;if('fs_total'in r)free=false;
}
assert.equal(paid,1000);assert.equal(freeSpins,72);
const out={source:'Ordered sanitized recording (7); descriptive counts only, not recovered provider RNG or an RTP target',recordingSha256:crypto.createHash('sha256').update(raw).digest('hex'),paidCycles:paid,baseSetCounts:sets,baseScatterMaskCounts:masks,baseScatterCountsBySetAndReel:scatter,baseRegularSymbolCountsByReel:symbols,baseFishValueCounts:fish,freeSpins,naturalFishermen,naturalFish,freeSetCounts,collectionFishValueCounts,nativeFishermanExposure,compatibility};
fs.writeFileSync(new URL('lib/splash-observed21.json',root),JSON.stringify(out,null,2)+'\n');
console.log(JSON.stringify(out,null,2));
