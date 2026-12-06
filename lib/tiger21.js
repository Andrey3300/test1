import{TIGER_PROFILE as P,TIGER_WILD_PROBABILITY as W,TIGER_EXPECTED_RTP}from'./tiger-model21.js';
import{evaluateTigerLines,evaluateTigerRespinFrame,tigerStake as rawStake}from'./tiger-rules21.js';
export const TIGER='01-fortune-tiger',TIGER_COINS=Object.freeze([.03,.1,.3,.9]),TIGER_RTP=TIGER_EXPECTED_RTP*100;
export const tigerCash=x=>Math.round((x+Number.EPSILON)*100)/100;
function bad(message){throw Object.assign(Error(message),{status:400});}
function options(o){
 const forcing=['win','profile','scenario','sampleIndex','grid','stops','mode','forceBonus','forceFs','fs','gamble','bonusId','buyInId','ind'];
 for(const k of forcing)if(o[k]!==undefined)bad('Tiger does not accept forced outcomes');
 for(const k of ['buy','purchase','ante','featureBuy','purchaseType'])if(o[k]!==undefined&&o[k]!==false&&o[k]!==0)bad('Tiger has no purchase or ante');
}
export function tigerStake(o){options(o);const{coin,level,bet}=o;if(!TIGER_COINS.includes(coin))bad('Invalid Tiger coin');let s;try{s=rawStake(coin,level);}catch{bad('Invalid Tiger level');}if(typeof bet!=='number'||Math.abs(bet-s.bet)>1e-8)bad('Inconsistent Tiger stake');return{coin,level,bet:s.bet};}
function weighted(rng,weights){let x=rng()*weights.reduce((a,b)=>a+b,0);for(let i=0;i<weights.length;i++){x-=weights[i];if(x<0)return i;}return weights.length-1;}
function fastLines(grid){let units=0,bits=0;for(let i=0;i<5;i++){const a=P.lines[i].map(j=>grid[j]);if(a.includes(null))continue;const s=a.find(v=>v!==0)??0;if(a.every(v=>v===0||v===s)){units+=s===0?250:P.pays[P.symbols.indexOf(s)];bits|=1<<i;}}return units*((bits&7)===7?10:1);}
export function tigerDraw(rng,stake,{light=false,roundId='9000000000000000000',wildCounter=0}={}){
 const s=tigerStake(stake),random=()=>{const v=rng();if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>=1)throw RangeError('Invalid Tiger RNG');return v;};
 const feature=random()<P.featureProbability;let grid,symbol,steps=[];
 if(!feature){grid=Array.from({length:9},()=>random()<W?0:P.symbols[weighted(random,P.baseNonwildWeights)]);}
 else{
  symbol=P.symbols[weighted(random,P.featureWeights)];const line=P.lines[Math.floor(random()*5)],free=Array.from({length:9},(_,i)=>i).filter(i=>!line.includes(i)),blank=free[Math.floor(random()*6)],rest=free.filter(i=>i!==blank),wild=random()<P.initialWildProbability?rest[Math.floor(random()*5)]:-1;
  grid=Array.from({length:9},(_,i)=>line.includes(i)?symbol:i===wild?0:i!==blank&&random()<P.initialMatchProbability?symbol:P.symbols.filter(v=>v!==symbol)[Math.floor(random()*5)]);
 }
 const original=[...grid];let final=grid,units;
 if(feature){let mask=grid.map(v=>v===0||v===symbol?v:null);
  // Each continued step strictly increases held cells; at most six additions and
  // one no-progress terminal. No arbitrary cap, repeated payouts or forced full grid.
  for(let count=1;count<=7;count++){let added=0;const next=mask.map(v=>v!==null?v:random()<P.fillProbability?(added++,symbol):null),done=added===0||!next.includes(null);steps.push({grid:next,from:4,to:done?1:4,count});mask=next;if(done){final=next;break;}}
  if(!steps.length||steps.at(-1).to!==1)throw Error('Tiger monotone respin bound');
  units=fastLines(final);
 }else units=fastLines(grid);
 const totalWin=tigerCash(units*s.coin*s.level),counter=original.includes(0)?0:wildCounter+1,result={totalWin,baseWin:feature?0:totalWin,featureWin:feature?totalWin:0,model:P.version,modelGrade:'approx',approximate:true,configuredRtpPct:TIGER_RTP,reportedRtpPct:96.81,modelMaxWinX:2500,feature:feature?'respin':'base',fs:feature?{kind:'respin',played:steps.length,win:totalWin}:null,wildCounterEnd:counter};
 if(totalWin>s.bet*2500+1e-6)throw Error('Tiger payout bound');if(light)return{...result,rounds:[]};
 const frames=[{grid:original,from:1,to:feature?4:1,count:0},...steps],root=BigInt(roundId);
 result.nativeReplies=frames.map((f,i)=>{const masked=f.grid.includes(null),ev=masked?evaluateTigerRespinFrame(f.grid,s.coin,s.level,symbol):evaluateTigerLines(f.grid,s.coin,s.level),pending=f.to===4,credit=pending?0:totalWin,fields={3:f.from,4:f.to,5:1,16:s.bet,21:[pending?4:1,11],51:s.level,52:s.coin,53:f.grid,sid:String(root+BigInt(i)),psid:String(root)};
  if(i===0){fields[15]=s.bet;fields[18]=tigerCash(credit-s.bet);fields[103]=counter;fields[105]=1;fields[107]=original;}else if(credit)fields[18]=credit;
  if(feature){fields[103]=counter;fields[106]=symbol;if(pending)fields[108]=true;if(i)fields[56]={4:f.count};}
  if(credit){fields[6]=credit;fields[17]=credit;fields[54]=credit;fields[55]=1;fields[57]=1;}fields[71]=-1;
  if(ev.wins.length){fields[58]=Object.fromEntries(ev.wins.map(w=>[w.line,w.payout]));fields[101]=ev.wins.map(w=>({line:w.line,positions:w.positions}));fields[102]=ev.wins.map(w=>({line:w.line,win:w.win}));}
  return{fields};
 });
 result.symbolNames={0:'WILD',2:'Ingots',3:'Ruyi',4:'Money bag',5:'Red packets',6:'Firecracker',7:'Orange',empty:'Empty'};
 result.rounds=frames.map((f,i)=>{const ev=f.grid.includes(null)?evaluateTigerRespinFrame(f.grid,s.coin,s.level,symbol):evaluateTigerLines(f.grid,s.coin,s.level),multiplier=f.to===4?1:ev.multiplierEligible?10:1;
  return{mode:i?'respin':'base',grid:[0,1,2].map(c=>f.grid.slice(c*3,c*3+3).map(v=>v===null?'empty':String(v))),wins:ev.wins.map(w=>({symbol:String(w.symbol),line:w.line,count:3,cells:w.positions.map(p=>({x:Math.floor(p/3),y:p%3})),pay:f.to===4?0:tigerCash(w.win*multiplier)})),win:f.to===4?0:totalWin,tiger:{from:f.from,to:f.to,count:f.count,symbol:symbol??null,pending:f.to===4,lineWin:ev.lineWin,multiplier:f.to===4?null:multiplier}};
 });return result;
}
export function tigerSpin(rng,bet,opts={}){options(opts);let stake=opts.stake;if(!stake){outer:for(const coin of TIGER_COINS)for(let level=1;level<=10;level++)if(Math.abs(coin*level*5-bet)<1e-8){stake={coin,level,bet};break outer;}}if(!stake)bad('Unsupported Tiger stake');if(Math.abs(stake.bet-bet)>1e-8)bad('Tiger stake mismatch');return tigerDraw(rng,stake,{light:!!opts.light});}

export function tigerBetAllowed(bet){return typeof bet==='number'&&TIGER_COINS.some(c=>Array.from({length:10},(_,i)=>c*(i+1)*5).some(x=>Math.abs(x-bet)<1e-8));}
