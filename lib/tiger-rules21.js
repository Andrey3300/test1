// Fortune Tiger deterministic reference calculator, NOT a deployed spin generator.
// Native payouts; line layout verified against captures. No RNG/frequency fitting,
// scene selection, wallet changes or recovery claims for unreadable responses.
import fs from 'node:fs';
const native=JSON.parse(fs.readFileSync(new URL('./tiger-rules21.json',import.meta.url)));
export const TIGER_PAYS=Object.freeze({...native.linePayoutMultipliers});
export const TIGER_LINES=Object.freeze(Object.fromEntries(Object.entries(native.lines).map(([n,p])=>[n,Object.freeze(p)])));
const money=n=>n/100;
export function tigerStake(coin,level){
 if(typeof coin!=='number'||!Number.isFinite(coin)||coin<=0||coin>1000000||Math.abs(coin*100-Math.round(coin*100))>1e-7||!Number.isInteger(level)||level<1||level>10)throw RangeError('Invalid Tiger stake');
 const lineCents=Math.round(coin*100)*level;return{coin,level,lineCents,betCents:lineCents*5,bet:money(lineCents*5)};
}
export function evaluateTigerLines(grid,coin,level){
 if(!Array.isArray(grid)||grid.length!==9||Array.from(grid).some(v=>!Number.isInteger(v)||v<0||v>7))throw RangeError('Invalid Tiger 3x3 grid');
 const stake=tigerStake(coin,level),wins=[];
 for(const [line,positions]of Object.entries(TIGER_LINES)){
  const icons=positions.map(i=>grid[i]),symbols=[...new Set(icons.filter(v=>v!==native.wild))];
  if(symbols.length>1)continue;
  const symbol=symbols.length?symbols[0]:native.wild,payout=TIGER_PAYS[symbol];
  if(payout===undefined)continue;
  const winCents=payout*stake.lineCents;
  wins.push({line:Number(line),positions:[...positions],symbol,payout,winCents,win:money(winCents)});
 }
 const lineWinCents=wins.reduce((n,w)=>n+w.winCents,0),uniform=grid.every(v=>v===grid[0]);
 // Client animates x10 if all three horizontal lines win. Non-uniform cases,
 // including mixed wild screens, have not been verified in the supplied capture.
 const ambiguousScreen=!uniform&&[1,2,3].every(n=>wins.some(w=>w.line===n));
 return{...stake,grid:[...grid],wins,lineWinCents,lineWin:money(lineWinCents),uniform,ambiguousScreen};
}
export function calculateTigerSettlement({grid,coin,level,from,to}){
 if(![1,4].includes(from)||![1,4].includes(to))throw RangeError('Unknown Tiger state');
 const evaluated=evaluateTigerLines(grid,coin,level),debitCents=from===1?evaluated.betCents:0;
 const base={...evaluated,from,to,debitCents,debit:money(debitCents)};
 // A trigger's line wins are shown/sticky, not credited as a separate paid win.
 // Unreadable intermediate responses cannot justify a continuation settlement.
 if(from===4&&to===4)return{...base,supported:false,pending:true,reason:'unverified-continuation',multiplier:null,creditCents:null,credit:null,net:null};
 if(to===4)return{...base,supported:true,pending:true,multiplier:null,creditCents:0,credit:0,net:-money(debitCents)};
 if(evaluated.ambiguousScreen||from===4&&!evaluated.uniform)return{...base,supported:false,pending:false,reason:'unverified-terminal-screen',multiplier:null,creditCents:null,credit:null,net:null};
 const multiplier=evaluated.uniform&&evaluated.wins.length?native.observedUniformScreenMultiplier:1;
 const creditCents=evaluated.lineWinCents*multiplier;
 return{...base,supported:true,pending:false,multiplier,creditCents,credit:money(creditCents),net:money(creditCents-debitCents)};
}
