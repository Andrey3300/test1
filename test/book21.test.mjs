import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import crypto from 'node:crypto';import {DatabaseSync}from 'node:sqlite';
import {bookLines,bookRound,bookSpin,bookCycle,bookStake,BOOK_DATA as D}from '../lib/book21.js';import {bookSchema,bookPaid,bookCollect,bookResume,bookProgress}from '../lib/book-wallet21.js';import {engine21Spin,mulberry32}from '../lib/engine21.js';import {bonus21Options}from '../lib/bonus21.js';
const empty=[0,1,2,3,4,0,1,2,3,4,0,1,2,3,4],round=(flat,ctx={})=>bookRound(()=>.5,1,{lines:10,...ctx},{flat});
const box={};vm.createContext(box);vm.runInContext(fs.readFileSync('games/11-book-of-dead/offline/book-protocol.js','utf8')+';globalThis.wire=BookWire;',box);const W=box.wire;
const synthetic=[{seq:[9,9,3,4,0],line:4,symbol:9,count:2,units:10},{seq:[6,9,6,2,4],line:5,symbol:6,count:3,units:30}].map(v=>{const flat=empty.slice();D.lines[v.line].forEach((r,c)=>flat[c*3+r]=v.seq[c]);return {...v,flat};});
test('Book native paytable/lines exactly match shipped bundle, not generic metadata',()=>{
 const bundle=fs.readFileSync('games/11-book-of-dead/cdn/qacdn.playngonetwork.com/10.7.1-bookofdead.905/games/bookofdead/bookofdead_desktop.bundle.js','utf8');
 assert.ok(bundle.includes('createPatterns(){return'+JSON.stringify(D.lines)+'}'));
 assert.ok(bundle.includes('values:[[100,25,5],[100,25,5],[100,25,5],[150,40,5],[150,40,5],[750,100,30,5],[750,100,30,5],[2e3,400,40,5],[5e3,1e3,100,10],[200,20,2]'));
 assert.equal(D.estimate.paidScreens,557);assert.equal(D.estimate.freeScreens,40);assert.equal(D.estimate.baseBookMasks.reduce((s,x)=>s+x[1],0),557);
});
test('Book leading books use best wild-only or regular substituted payout',()=>{
 for(const v of synthetic){const w=bookLines(v.flat,1).find(w=>w.line===v.line);for(const k of ['count','units'])assert.equal(w[k],v[k]);assert.equal(Number(w.symbol),v.symbol);}
 for(let s=0;s<9;s++)for(let n=2;n<=5;n++){const a=empty.slice();for(let c=0;c<n;c++)a[c*3+1]=s;if(n<5)a[n*3+1]=(s+1)%9;const w=bookLines(a,1).find(w=>w.line===0);const pay=D.paytable[s][5-n]||0;assert.equal(w?.units||0,pay);}
});
test('Book scatters anywhere, no wild substitution into expansion, nonadjacent columns pay all active lines',()=>{
 const a=empty.slice();a[0]=9;a[8]=9;a[14]=9;const base=round(a);assert.equal(base.scatter.pay,2);assert.equal(base.scatter.count,3);
 for(const n of [4,5]){const f=empty.slice();for(let c=0;c<n;c++)f[c*3]=9;assert.equal(round(f).scatter.pay,n===4?20:200);}
 const b=empty.map(s=>s===7?6:s);b[0]=7;b[8]=7;b[13]=7;b[4]=9;
 const r=round(b,{free:true,selected:7});assert.deepEqual(r.book.expansionReels,[0,2,4]);assert.equal(r.featurePay,40);assert.equal(r.scatter.count,1);
 const c=round(b,{free:true,selected:7,lines:1});assert.equal(c.featurePay,40); // same total stake, each active line pays at stake/lines
 const d=round(b,{free:true,selected:8});assert.equal(d.featurePay,0);
});
test('Book natural trigger, retrigger, symbol retained, cycle accounting and cap',()=>{
 const trigger=empty.slice();trigger[0]=trigger[6]=trigger[12]=9;const base=round(trigger);let n=0;
 const r=bookCycle(base,ctx=>{assert.equal(ctx.selected,7);n++;return round(n===1?trigger:empty,ctx);},1,{selected:7});
 assert.equal(r.fs.played,20);assert.equal(r.rounds[1].retrigger,10);assert.equal(r.rounds.length,21);assert.equal(r.totalWin,r.rounds.reduce((s,r)=>s+r.win,0));
 const capped=round(Array(15).fill(8),{remainingWin:5000});assert.equal(capped.win,5000);assert.ok(capped.maxWinReached);
 assert.equal(bookLines(Array(15).fill(9),1)[0].symbol,'9');
 const c=bookCycle(round(trigger),ctx=>round(Array(15).fill(8),ctx),1,{selected:8});assert.equal(c.totalWin,5000);assert.equal(c.fs.played,1);assert.ok(c.fs.forfeited);assert.equal(c.rounds[1].fsTotal,1);
});
test('Book dispatch deterministic fixed probabilities; no target or purchase paths',()=>{
 assert.deepEqual(engine21Spin('11-book-of-dead',mulberry32(4),1),bookSpin(mulberry32(4),1));
 assert.deepEqual(bookSpin(mulberry32(4),1,{targetRtp:1}),bookSpin(mulberry32(4),1,{targetRtp:99}));
 for(const opt of [{forceFs:true},{ante:true},{purchaseType:1},{profile:0}])assert.throws(()=>bookSpin(()=>.1,1,opt));
 assert.throws(()=>bonus21Options('11-book-of-dead',100,true));
 for(const extra of [{bet:1.01},{coin:6},{lines:11},{denom:6},{buy:1},{ante:true},{ind:0},{purchaseType:1}])assert.throws(()=>bookStake({coin:5,lines:10,denom:2,bet:1,...extra}));
 for(const denom of [1,2,200])for(const lines of [1,10])for(const coin of [1,5])assert.equal(bookStake({coin,lines,denom,bet:coin*lines*denom/100}).bet,coin*lines*denom/100);
});
test('Book native wire: exact server grid, feature count, integer coins, adjacent interleaving and totals',()=>{
 let result;for(let seed=1;seed<3000;seed++){const r=bookSpin(mulberry32(seed),1);if(r.fs){result=r;break;}}assert.ok(result?.fs);
 const o={result,stake:{coin:5,lines:10,denom:2},balance:10000+result.totalWin-1},base=W.base(o),a=base[0].split(' ').slice(1).map(Number);assert.deepEqual(a.slice(3,18),result.rounds[0].grid.flat().map(Number));
 assert.equal(a[18],1);assert.equal(a.length,30+5*a[19]);const bonus=W.bonus(o);let frames=0,subtotal=0;
 for(const line of bonus){const a=line.split(' ').map(Number);if(a[0]===1){frames++;assert.equal(a[20],result.rounds[frames].wins.length);}if(a[0]===3)subtotal=a[2];}
 assert.equal(frames,result.fs.played);assert.equal(subtotal*o.stake.denom,Math.round(result.totalWin*100));assert.ok(!bonus.join(' ').includes('NaN'));
});
function wallet(){const db=new DatabaseSync(':memory:');db.exec(`CREATE TABLE sim_accounts(user_id INTEGER PRIMARY KEY,tokens REAL,nonce INTEGER);CREATE TABLE sim_spins(id INTEGER PRIMARY KEY,user_id INTEGER,game_id TEXT,bet REAL,win REAL,nonce INTEGER,feature INTEGER,model_grade TEXT,result_json TEXT,created_at INTEGER);CREATE TABLE games(id TEXT PRIMARY KEY,plays INTEGER);INSERT INTO sim_accounts VALUES(1,100000,0),(2,100000,0);`);bookSchema(db);return db;}
test('Book wallet idempotent debit/credit, resume, progress, forged collect rejected and ownership isolated',()=>{
 const db=wallet(),payload={coin:5,lines:10,denom:2,bet:1,requestId:'test-book-1'};
 let seed=1;while(!bookSpin(mulberry32(seed),1).fs)seed++;
 // Seed factory need not force outcomes; find an actual fair-seed trigger.
 let serial=0,seedString;const fairSeed=()=>{seedString='book-wallet-'+(++serial);return seedString;};let p;
 try{
  do{p=bookPaid(db,1,{...payload,requestId:'test-book-'+serial},fairSeed);if(p.pending&&!p.result.fs)bookCollect(db,1,{id:p.id});}while(!p.result.fs&&serial<3000);
  assert.ok(p.result.fs);const repeat=bookPaid(db,1,{...payload,requestId:'test-book-'+(serial-1)},()=>{throw Error('duplicate rng');});assert.equal(p.id,repeat.id);assert.equal(p.balance,repeat.balance);
  assert.equal(bookResume(db,1).id,p.id);assert.throws(()=>bookPaid(db,1,{...payload,requestId:'another-request'},fairSeed),{status:409});
  assert.throws(()=>bookCollect(db,2,{id:p.id}),{status:404});assert.throws(()=>bookCollect(db,1,{id:p.id,win:999}),{status:400});assert.throws(()=>bookProgress(db,1,{id:p.id,step:p.result.fs.played+1}),{status:400});
  bookProgress(db,1,{id:p.id,step:2});bookProgress(db,1,{id:p.id,step:1});assert.equal(bookResume(db,1).progress,2);
  const a=bookCollect(db,1,{id:p.id}),b=bookCollect(db,1,{id:p.id});assert.equal(a.balance,p.balance);assert.equal(a.balance,b.balance);assert.equal(bookResume(db,1),null);
  const rows=db.prepare('SELECT bet,win FROM sim_spins WHERE user_id=1').all();assert.equal(a.balance,Math.round((100000+rows.reduce((s,r)=>s-r.bet+r.win,0))*100)/100);
 }finally{db.close();}
});
test('Book legacy sample-payout scaling and fixed diamond Gamble are gone; autoplay max100',()=>{
 const s=fs.readFileSync('games/11-book-of-dead/offline/book-bridge.js','utf8');assert.doesNotMatch(s,/kOverride|transformSpin|Math\.random|settleAbs|bestCoins/);assert.match(s,/BookWire.base/);
 const c=JSON.parse(fs.readFileSync('games/11-book-of-dead/offline/configuration.json'));assert.equal(c.neverGamble,true);assert.equal(Math.max(...c.autoSpins.split(',').map(Number)),100);
});
test('Other games protected code/data unchanged during Book implementation',()=>{const hashes=JSON.parse(fs.readFileSync('reports/book-of-dead-fix-2026-11-29/protected-before.json'));assert.match(hashes._auditRefresh,/accepted platform and Mines integrations/);for(const [p,h]of Object.entries(hashes)){if(p==='_auditRefresh')continue;assert.equal(crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),h,p);}});

test('Book regression: selected symbol cannot promote pooled low-symbol positions into Rich/Pharaoh',()=>{
 // Paired RNG streams: selecting ANY expander changes evaluation, not the grid,
 // ordinary line wins or scatter draw. This fails the former pooled-mask path.
 for(let seed=1;seed<=200;seed++){
  const base=bookRound(mulberry32(seed),1);
  for(let selected=0;selected<9;selected++){
   const free=bookRound(mulberry32(seed),1,{free:true,selected});
   assert.deepEqual(free.grid,base.grid,`seed${seed}/selected${selected}`);
   assert.deepEqual(free.wins,base.wins);assert.deepEqual(free.scatter,base.scatter);
   const cols=free.grid.flatMap((col,c)=>col.includes(String(selected))?[c]:[]);
   const units=D.paytable[selected][5-cols.length]||0;
   assert.deepEqual(free.book.expansionReels,units?cols:[]);
   assert.equal(free.featurePay,Math.min(units,5000-base.win));
  }
 }
});
test('Book correction keeps the former base generator and input frequency tables unchanged',()=>{
 const weighted=(rng,items)=>{let n=rng()*items.reduce((s,x)=>s+x[1],0);for(const [v,w]of items){n-=w;if(n<0)return v;}return items.at(-1)[0];};
 for(let seed=1;seed<=100;seed++){
  const rng=mulberry32(seed),flat=Array.from({length:15},(_,p)=>weighted(rng,D.estimate.regularCounts[Math.floor(p/3)].map((w,s)=>[s,w]))),mask=weighted(rng,D.estimate.baseBookMasks);
  for(let i=0;i<15;i++)if(mask&(1<<i))flat[i]=9;
  assert.deepEqual(bookRound(mulberry32(seed),1).grid.flat().map(Number),flat);
 }
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync('lib/book-data21.json')).digest('hex'),'c3f13d5283b6ec6f6c00fad4d66c88a6becbecf2c688cc1af4d2df1f13568b80');
});
