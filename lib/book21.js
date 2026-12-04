// Book of Dead: native values/lines, observed structural estimate. No RTP fitting.
import fs from 'node:fs';
export const BOOK_DATA=JSON.parse(fs.readFileSync(new URL('./book-data21.json',import.meta.url)));
const D=BOOK_DATA,F=D.estimate;
export const bookCash=n=>Math.round((n+Number.EPSILON)*100)/100;
const cash=bookCash;
export const bookFlat=g=>g.flatMap(c=>c.map(Number));
const grid=a=>Array.from({length:5},(_,c)=>a.slice(3*c,3*c+3).map(String));
function choose(rng,list,weight=x=>x.at(-1)){let n=rng()*list.reduce((s,x)=>s+weight(x),0);for(const x of list){n-=weight(x);if(n<0)return x;}return list.at(-1);}
function regular(rng,c,selected){return choose(rng,F.regularCounts[c].map((w,s)=>[s,s===selected?0:w]))[0];}
const value=(s,n)=>n>0?D.paytable[s]?.[5-n]||0:0;
export function bookLines(flat,bet,lines=10){
 const wins=[];
 for(let line=0;line<lines;line++){
  const path=D.lines[line].map((r,c)=>3*c+r),seq=path.map(p=>flat[p]);
  const symbol=seq.find(s=>s!==9)??9;let count=0;while(count<5&&(seq[count]===symbol||seq[count]===9))count++;
  let units=symbol===9?0:value(symbol,count),paidSymbol=symbol;
  let books=0;while(books<5&&seq[books]===9)books++;
  // A leading book run has its own Rich-equivalent pay if greater than the
  // resolved regular combination. Confirmed twice in the recorded sample.
  const wildPay=value(8,books);if(wildPay>units){units=wildPay;paidSymbol=9;count=books;}
  if(units)wins.push({line,symbol:String(paidSymbol),count,units,flags:seq.slice(0,count).filter(s=>s===9).length,cells:path.slice(0,count).map(p=>[Math.floor(p/3),p%3]),pay:cash(units*bet/lines)});
 }return wins;
}
export function bookRound(rng,bet,ctx={},hooks={}){
 const lines=ctx.lines??10,selected=ctx.free?ctx.selected:null;let flat;
 if(hooks.flat)flat=hooks.flat.slice();
 else{
  flat=Array.from({length:15},(_,p)=>regular(rng,Math.floor(p/3),selected));
  if(ctx.free){
   const [,special]=choose(rng,F.freeRoleMasks),[books]=choose(rng,F.baseBookMasks);
   // Base book-mask prior for unobserved FS retriggers; no measured FS odds claim.
   for(let i=0;i<15;i++)if(special&(1<<i))flat[i]=selected;
   for(let i=0;i<15;i++)if(books&(1<<i))flat[i]=9;
  }else{const [mask]=choose(rng,F.baseBookMasks);for(let i=0;i<15;i++)if(mask&(1<<i))flat[i]=9;}
 }
 if(flat.length!==15||flat.some(s=>!Number.isInteger(s)||s<0||s>9))throw RangeError('Book requires15 native symbols');
 let budget=cash(ctx.remainingWin??bet*D.maxWinX),uncappedWin=0;
 const cap=n=>{n=cash(n);uncappedWin=cash(uncappedWin+n);const paid=cash(Math.min(n,Math.max(0,budget)));budget=cash(budget-paid);return paid;};
 const wins=bookLines(flat,bet,lines).map(w=>{const pay=cap(w.pay);return {...w,pay,...(pay<w.pay?{uncappedPay:w.pay}:{})};}).filter(w=>w.pay>0);
 const books=flat.flatMap((s,p)=>s===9?[p]:[]),scatterPay=cap((D.paytable[9][5-Math.min(5,books.length)]||0)*(books.length>=3?bet:0));
 const reels=ctx.free?Array.from({length:5},(_,c)=>c).filter(c=>flat.slice(3*c,3*c+3).includes(selected)):[];
 const expansionUnits=ctx.free?value(selected,reels.length):0,expansionPay=cap(expansionUnits*bet);
 return {grid:grid(flat),wins,scatter:{count:books.length,cells:books.map(p=>[Math.floor(p/3),p%3]),pay:scatterPay},featurePay:expansionPay,
  win:cash(wins.reduce((s,w)=>s+w.pay,0)+scatterPay+expansionPay),uncappedWin,maxWinReached:budget<=0,
  book:{selected,lines,expansionReels:expansionUnits?reels:[],expansionPay,expansionUnits,sa:hooks.sa||flat.filter((_,i)=>i%3===0),sb:hooks.sb||flat.filter((_,i)=>i%3===2)}};
}
export function bookCycle(base,play,bet,opts={}){
 const limit=cash(bet*D.maxWinX);
 const rounds=opts.light?[]:[base],initial=base.scatter.count>=3&&!base.maxWinReached?10:0;
 let count=initial,played=0,total=base.win,freeWin=0;const selected=initial?opts.selected:null;
 base.mode='base';base.fsTotal=initial;
 while(played<count&&total<limit){
  const before=count,r=play({free:true,selected,lines:opts.lines??10,remainingWin:cash(limit-total)});played++;
  const more=r.scatter.count>=3&&!r.maxWinReached?10:0;count+=more;r.mode='fs';r.fsIndex=played;r.fsTotalBefore=before;r.fsTotal=r.maxWinReached?played:count;r.retrigger=more;
  total=cash(total+r.win);freeWin=cash(freeWin+r.win);if(!opts.light)rounds.push(r);
 }
 return {rounds,totalWin:total,baseWin:base.win,featureWin:freeWin,stake:bet,selected,lines:opts.lines??10,maxWinReached:total>=limit,
 fs:initial?{awarded:initial,played,win:freeWin,...(played<count?{forfeited:count-played}:{})}:null,
 model:D.version,modelGrade:'approx',approximate:true,symbolNames:opts.light?undefined:Object.fromEntries(D.nativeSymbolNames.map((s,i)=>[i,s]))};
}
export function bookSpin(rng,bet,opts={}){
 if(!Number.isFinite(bet)||bet<=0||opts.forceFs||opts.ante||opts.profile!==undefined||opts.purchaseType!==undefined)throw RangeError('Book has no purchase/ante/profile');
 const lines=opts.lines??10;if(!Number.isInteger(lines)||lines<1||lines>10)throw RangeError('Invalid Book lines');
 const base=bookRound(rng,bet,{lines});const selected=base.scatter.count>=3?Math.floor(rng()*9):null;
 return bookCycle(base,ctx=>bookRound(rng,bet,ctx),bet,{...opts,selected,lines});
}
export const BOOK_DENOMS=Object.freeze([1,2,3,4,5,7,10,20,30,40,50,70,100,150,200]);
export function bookBetAllowed(bet){return Number.isFinite(bet)&&BOOK_DENOMS.some(d=>Array.from({length:5},(_,c)=>c+1).some(c=>Array.from({length:10},(_,l)=>l+1).some(l=>Math.abs(bet-c*l*d/100)<1e-9)));}
export function bookStake(body){
 if(body.fs||body.fsIndex!==undefined||body.forceFs||body.win!==undefined||body.buy||body.purchase||body.ante||body.ind!==undefined||body.profile!==undefined||body.purchaseType!==undefined&&body.purchaseType!==0)throw Object.assign(Error('Book has no bonus purchase or ante'),{status:400});
 const {coin,lines,denom}=body;
 if(!Number.isInteger(coin)||coin<1||coin>5||!Number.isInteger(lines)||lines<1||lines>10||!BOOK_DENOMS.includes(denom)||typeof body.bet!=='number'||!Number.isFinite(body.bet)||Math.abs(body.bet-coin*lines*denom/100)>1e-9)throw Object.assign(Error('Invalid Book native stake'),{status:400});
 return {coin,lines,denom,bet:cash(body.bet)};
}
