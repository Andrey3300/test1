// Read sanitized extracts locally; stdout only aggregates, never grids/IDs.
import fs from 'node:fs';import assert from 'node:assert/strict';import {bookLines,bookRound}from '../lib/book21.js';
const paths=process.argv.slice(2);if(!paths.length)throw Error('Pass sanitized JSON capture paths (do not pass raw HAR)');
const seen=new Set(),report={note:'Unique paid entries only; no probabilities/RTP inferred.',paid:0,free:0,lineWins:0,lineChecks:0,expansionChecks:0,subtotalChecks:0,mismatches:0};
for(const path of paths){const x=JSON.parse(fs.readFileSync(path));assert.equal(x.format,'playngo-book-of-dead-extract/v1');let selected=null,cumulative=0,skip=false;
 for(const e of x.entries){
  const paid=e.commands.some(c=>c.code===1),free=e.commands.some(c=>c.code===2);
  if(paid){const rows=e.records.filter(r=>r.code===1);const key=JSON.stringify(rows);skip=seen.has(key);seen.add(key);if(!skip)report.paid++;}
  if(skip)continue;
  let spin=null;
  for(const r of e.records){const a=r.args;
   if(r.code===1){if(free)report.free++;spin=a;const actual=Array.from({length:a[19]},(_,i)=>a.slice(20+5*i,25+5*i));
    const expected=bookLines(a.slice(3,18),a[0]*a[1],a[1]).map(w=>[w.line,Number(w.symbol),w.count,w.flags,Math.round(w.pay)]);
    report.lineChecks++;report.lineWins+=actual.length;assert.deepEqual(expected,actual,'native line mismatch');
    if(paid)cumulative=0;cumulative+=actual.reduce((s,w)=>s+w[4],0);
   }else if(r.code===2&&a[0]===2&&a[1]===6)selected=a[2];
   else if(r.code===2&&a[0]===2&&a[1]===0){
    cumulative+=a[2];
    if(free&&spin){const b=bookRound(()=>.5,spin[0]*spin[1],{free:true,selected,lines:spin[1]},{flat:spin.slice(3,18)});assert.equal(b.featurePay,a[2],'expansion mismatch');report.expansionChecks++;}
   }else if(r.code===3){assert.equal(a[1],cumulative,'subtotal mismatch');report.subtotalChecks++;}
  }
 }
}
console.log(JSON.stringify(report,null,2));
