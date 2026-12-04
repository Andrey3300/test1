/* Pure native wire encoder for server-authoritative Book cycles. No scene selection. */
const BookWire=(()=>{
 const packet=lines=>'d='+lines.join('\r\n')+'\r\n\r\n';
 const cash=n=>Math.round((n+Number.EPSILON)*100)/100;
 function context(o){const {coin,lines,denom}=o.stake;return {coin,lines,denom,coins:n=>{const v=n*100/denom;if(Math.abs(v-Math.round(v))>1e-6)throw Error('Book payout is not whole native coins');return Math.round(v);}};}
 function frame(r,o){const c=context(o),flat=r.grid.flatMap(col=>col.map(Number)),wins=r.wins||[];
  return [1,c.coin,c.lines,c.denom,...flat,(r.scatter.pay>0||r.retrigger?1:0)+(r.book.expansionPay>0?1:0),wins.length,...wins.flatMap(w=>[w.line,Number(w.symbol),w.count,w.flags??0,c.coins(w.pay)]),...r.book.sa.flatMap((s,i)=>[s,r.book.sb[i]])].join(' ');
 }
 function award(r,o,selected){const c=context(o),rows=[];
  if(r.scatter.pay>0||r.retrigger){rows.push(`2 0 0 9 ${r.scatter.count} 0`);if(r.scatter.pay)rows.push(`2 2 0 ${c.coins(r.scatter.pay)}`);if(r.retrigger)rows.push(`2 2 1 ${r.retrigger}`);rows.push('2 5 0');}
  if(r.book.expansionPay>0)rows.push(`2 0 0 ${selected} ${r.book.expansionReels.length} 0`,`2 2 0 ${c.coins(r.book.expansionPay)}`,'2 5 0');
  return rows;
 }
 function base(o){const r=o.result.rounds[0],c=context(o),rows=[frame(r,o)];
  if(o.result.fs){rows.push(`2 0 0 9 ${r.scatter.count} 0`,`2 2 0 ${c.coins(r.scatter.pay)}`,`2 2 1 ${o.result.fs.awarded}`,`2 2 6 ${o.result.selected}`,'2 5 1');}
  else{rows.push(...award(r,o,o.result.selected));rows.push(`3 0 ${c.coins(r.win)} ${Math.round(r.win*100)} 0 1`);if(!r.win)rows.push('6 0',`52 ${Math.round(o.balance*100)} 0 0`);}
  return rows;
 }
 function bonus(o){const c=context(o),result=o.result;if(!result.fs)throw Error('Book bonus missing');
  const rows=['2 6',`3 0 ${c.coins(result.baseWin)} ${Math.round(result.baseWin*100)} ${result.fs.awarded} 1`];let sum=result.baseWin;
  const free=result.rounds.slice(1);
  for(let i=0;i<free.length;i++){const r=free[i];sum=cash(sum+r.win);rows.push(frame(r,o),...award(r,o,result.selected),`3 0 ${c.coins(sum)} ${Math.round(sum*100)} ${Math.max(0,r.fsTotal-r.fsIndex)} 1`);}
  if(cash(sum)!==cash(result.totalWin))throw Error('Book round totals disagree');return rows;
 }
 return Object.freeze({packet,frame,base,bonus,context});
})();
