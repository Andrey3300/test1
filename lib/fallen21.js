// Book of the Fallen: native-rule evaluator + fixed structural estimate.
// No target RTP, win scaling, account/history inputs, or provider-RNG claim.
import fs from 'node:fs';
export const FALLEN_DATA=JSON.parse(fs.readFileSync(new URL('./fallen-data21.json',import.meta.url)));
const D=FALLEN_DATA;
function freeze(o){if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o);}return o;}
freeze(D);
export const fallenCash=x=>Math.round((x+Number.EPSILON)*100)/100;
const cash=fallenCash,cell=p=>[p%5,Math.floor(p/5)];
export const fallenFlat=g=>Array.from({length:15},(_,p)=>Number(g[p%5][Math.floor(p/5)]));
const grid=a=>Array.from({length:5},(_,c)=>Array.from({length:3},(_,r)=>String(a[r*5+c])));
function sampler(items,weights){const cumulative=[];let total=0;for(const w of weights)cumulative.push(total+=w);return rng=>{const x=rng()*total;let lo=0,hi=items.length-1;while(lo<hi){const m=(lo+hi)>>1;if(x<cumulative[m])hi=m;else lo=m+1;}return items[lo];};}
const compiled=new Map();
function profile(name,selected){
 const key=name+':'+selected;if(compiled.has(key))return compiled.get(key);
 const p=D.profiles[name],regular=(name==='purchase'?D.profiles.base:p).regular;
 const out={roles:sampler(p.roles,p.roles.map(r=>r[2])),regular:regular.map(w=>{const weights=w.map((v,s)=>s===selected?0:v);return sampler(weights.map((_,i)=>i),weights);})};
 compiled.set(key,out);return out;
}
export function fallenLines(flat,bet){
 const wins=[];
 D.lines.forEach((path,line)=>{
  // Resolve against the first non-book symbol, NOT the most lucrative short
  // wild prefix. This distinction is confirmed by six captured screens.
  const symbol=path.map(p=>flat[p]).find(s=>s!==1)??3;
  let count=0;while(count<5&&(flat[path[count]]===symbol||flat[path[count]]===1))count++;
  const coins=count?D.paytable[symbol][5-count]:0;
  if(coins)wins.push({line,symbol:String(symbol),count,cells:path.slice(0,count).map(cell),pay:cash(coins*bet/10)});
 });return wins;
}
export function fallenRound(rng,bet,ctx={},hooks={}){
 const selected=ctx.selected??null,name=ctx.free?(selected<=6?'freeHigh':'freeLow'):ctx.purchase?'purchase':selected?'enhanced':'base';
 const p=profile(name,selected);let flat;
 if(hooks.initialGrid)flat=hooks.initialGrid.map(Number);
 else{
  const [books,special]=p.roles(rng);
  const pCol=ctx.free?D.specialColProb?.free?.[selected]:selected?D.specialColProb?.enhanced?.[selected]:null;
  if(pCol!=null){
   flat=Array(15);
   for(let c=0;c<5;c++){
    const empty=[];
    for(let r=0;r<3;r++){const i=r*5+c;if(books&(1<<i))flat[i]=1;else empty.push(i);}
    const specIdx=empty.length>0&&rng()<pCol?empty[Math.floor(rng()*empty.length)]:-1;
    for(const i of empty)flat[i]=i===specIdx?selected:p.regular[c](rng);
   }
  }else flat=Array.from({length:15},(_,i)=>books&(1<<i)?1:special&(1<<i)?selected:p.regular[i%5](rng));
 }
 if(flat.length!==15||flat.some(s=>!Number.isInteger(s)||(s!==1&&(s<3||s>11))))throw new RangeError('Fallen requires fifteen native symbols');
 const books=flat.flatMap((s,i)=>s===1?[i]:[]),positions=selected?flat.flatMap((s,i)=>s===selected?[i]:[]):[];
 const reels=[...new Set(positions.map(p=>p%5))],coins=reels.length?D.paytable[selected][5-reels.length]:0;
 const expanded=coins?reels.flatMap(c=>[c,c+5,c+10]).filter(p=>flat[p]!==selected):[];
 const expandedGrid=flat.map((s,i)=>coins&&reels.includes(i%5)?selected:s);
 let remaining=cash(ctx.remainingWin??bet*D.maxWinX),uncappedWin=0;
 function cap(n){n=cash(n);uncappedWin=cash(uncappedWin+n);const pay=cash(Math.min(n,Math.max(0,remaining)));remaining=cash(remaining-pay);return pay;}
 const wins=fallenLines(flat,bet).map(w=>{const pay=cap(w.pay);return {...w,pay,...(pay<w.pay?{uncappedPay:w.pay}:{})};}).filter(w=>w.pay>0);
 const scatterNominal=cash((D.scatterPay[Math.min(5,books.length)]||0)*bet),scatterPay=cap(scatterNominal);
 const nominalExpansion=cash(coins*bet),expansionPay=cap(nominalExpansion),win=cash(wins.reduce((s,w)=>s+w.pay,0)+scatterPay+expansionPay);
 // sa/sb are presentation-only. They are not probability strips or hidden stops.
 const sa=hooks.sa||flat.slice(0,5),sb=hooks.sb||flat.slice(10);
 return {grid:grid(flat),wins,win,uncappedWin,featurePay:expansionPay,maxWinReached:remaining<=0,
 scatter:{count:books.length,cells:books.map(cell),pay:scatterPay,...(scatterPay<scatterNominal?{uncappedPay:scatterNominal}:{})},
 fallen:{selected,reelSet:ctx.reelSet??(ctx.free?20+selected-3:ctx.purchase?19:selected?10+selected-3:0),sa,sb,positions:coins?positions:[],expanded,expandedGrid:coins?expandedGrid:null,expansionPay,nominalExpansion}};
}
export function fallenSpin(rng,bet,opts={}){
 if(!Number.isFinite(bet)||bet<=0)throw new RangeError('Invalid Fallen stake');
 if(opts.ante||opts.profile!==undefined||opts.forceFs&&opts.enhanced)throw new RangeError('Unsupported Fallen mode');
 const enhanced=opts.enhanced===true;
 if(enhanced&&(!Number.isInteger(opts.ind)||opts.ind<0||opts.ind>8))throw new RangeError('Choose enhanced symbol 0..8');
 if(opts.fsSymbol!==undefined&&(!Number.isInteger(opts.fsSymbol)||opts.fsSymbol<3||opts.fsSymbol>11))throw new RangeError('Choose FS symbol 3..11');
 const base=fallenRound(rng,bet,{selected:enhanced?opts.ind+3:null,purchase:!!opts.forceFs});
 base.mode='base';const awarded=base.scatter.count>=3&&!base.maxWinReached?10:0;base.fsTotal=awarded;
 const rounds=opts.light?[]:[base];let total=base.win,freeWin=0,played=0,count=awarded;
 const common={approximate:true,modelGrade:'approx',model:D.version,baseWin:base.win,stake:bet,mode:opts.forceFs?'purchase':enhanced?'enhanced':'normal',ind:enhanced?opts.ind:null};
 if(awarded&&opts.deferChoice)return {...common,rounds,totalWin:total,featureWin:0,fs:{awarded,played:0,win:0},pendingChoice:true};
 const selected=awarded?(opts.fsSymbol??(3+Math.floor(rng()*9))):null;
 while(played<count&&total<bet*D.maxWinX){
  const r=fallenRound(rng,bet,{free:true,selected,remainingWin:cash(bet*D.maxWinX-total)});played++;
  const retrigger=r.scatter.count>=3&&!r.maxWinReached?10:0;const before=count;count+=retrigger;
  r.mode='fs';r.fsIndex=played;r.fsTotalBefore=before;r.fsTotal=r.maxWinReached?played:count;r.retrigger=retrigger;
  total=cash(total+r.win);freeWin=cash(freeWin+r.win);if(!opts.light)rounds.push(r);
 }
 return {...common,rounds,totalWin:total,featureWin:freeWin,maxWinReached:total>=bet*D.maxWinX,pendingChoice:false,selected,
 fs:awarded?{awarded,played,win:freeWin,...(played<count?{forfeited:count-played}:{})}:null};
}
