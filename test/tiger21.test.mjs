import{normRounds}from'../lib/protocol21.js';
import test from'node:test';import assert from'node:assert/strict';import fs from'node:fs';import vm from'node:vm';import{DatabaseSync}from'node:sqlite';
import{TIGER,TIGER_COINS,tigerDraw,tigerSpin,tigerStake}from'../lib/tiger21.js';import{TIGER_EXPECTED_RTP,TIGER_WILD_PROBABILITY,TIGER_FEATURE_EXPECTATION}from'../lib/tiger-model21.js';
import{tigerSchema,tigerPaid,tigerResume,tigerProgress,tigerCollect,tigerLast}from'../lib/tiger-wallet21.js';import{evaluateTigerLines,evaluateTigerRespinFrame}from'../lib/tiger-rules21.js';import{fairRng,mulberry32}from'../lib/engines.js';import{engine21Spin}from'../lib/engine21.js';import{bonus21Options}from'../lib/bonus21.js';
const stake={coin:.3,level:2,bet:3};
function wallet(file=':memory:'){const db=new DatabaseSync(file);db.exec(`CREATE TABLE IF NOT EXISTS sim_accounts(user_id INTEGER PRIMARY KEY,tokens REAL,nonce INTEGER);CREATE TABLE IF NOT EXISTS sim_spins(id INTEGER PRIMARY KEY,user_id INTEGER,game_id TEXT,bet REAL,win REAL,nonce INTEGER,feature INTEGER,model_grade TEXT,result_json TEXT,created_at INTEGER);CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY,plays INTEGER);INSERT OR IGNORE INTO sim_accounts VALUES(1,10000,0),(2,10000,0);`);tigerSchema(db);return db;}
function seedFor(accept){for(let i=0;i<50000;i++){const s='tiger-test-'+i,r=tigerDraw(fairRng(s,'tiger-v1',0),stake);if(accept(r))return s;}throw Error('Missing Tiger test seed');}
test('Tiger own analytic96.81 model explicitly estimated; positive all-WILD path reaches x2500 without clamping or payout scaling',()=>{
 assert.equal(TIGER_EXPECTED_RTP,.9681);assert.ok(TIGER_FEATURE_EXPECTATION.totalProbability>1-1e-12);assert.ok(TIGER_WILD_PROBABILITY>0);
 let i=0;const r=tigerDraw(()=>i++===0?.9:0,stake);assert.equal(r.totalWin,7500);assert.equal(r.totalWin/stake.bet,2500);assert.deepEqual(r.nativeReplies[0].fields[53],Array(9).fill(0));assert.equal(r.approximate,true);assert.equal(r.modelGrade,'approx');assert.equal(r.configuredRtpPct,96.81);
 for(const x of[-.1,1,NaN,Infinity,'0.1'])assert.throws(()=>tigerDraw(()=>x,stake));
});
test('Tiger30000 generated cycles independently evaluated: all lines, mixed WILD x10, partial finals, held cells, bounded finite steps, deferred credits',()=>{
 let feature=0,partial=0,full=0,multi=0,wild=0,ten=0;const symbols=new Set();
 for(let seed=0;seed<30000;seed++){
  const r=tigerDraw(mulberry32(seed),stake),frames=r.nativeReplies;let sum=0,held;
  for(const[fidx,{fields:f}]of frames.entries()){
   const masked=f[53].includes(null),ev=masked?evaluateTigerRespinFrame(f[53],.3,2,f[106]):evaluateTigerLines(f[53],.3,2),win=f[4]===4?0:ev.lineWin*(ev.multiplierEligible?10:1);
   assert.equal(f[17]||0,Math.round(win*100)/100);assert.deepEqual(f[101]||[],ev.wins.map(w=>({line:w.line,positions:w.positions})));assert.deepEqual(f[102]||[],ev.wins.map(w=>({line:w.line,win:w.win})));sum+=f[17]||0;
   if(fidx===0){held=f[53].map(v=>v===0||v===f[106]?v:null);assert.equal(f[15],3);}else{assert.equal(f[15]||0,0);assert.equal(f[56][4],fidx);for(let i=0;i<9;i++)if(held[i]!==null)assert.equal(f[53][i],held[i]);const count=held.filter(v=>v!==null).length,newCount=f[53].filter(v=>v!==null).length;if(f[4]===4){assert.ok(newCount>count);assert.ok(newCount<9);}else assert.ok(newCount===9||newCount===count);held=f[53];}
   if(f[4]===4)assert.equal(f[6]||0,0);if(ev.wins.length>1)multi++;if(!f[4]||f[4]===1){if(ev.multiplierEligible)ten++;}if(f[53].includes(0))wild++;
  }
  assert.equal(Math.round(sum*100),Math.round(r.totalWin*100));assert.ok(r.totalWin<=7500);assert.equal(frames.at(-1).fields[4],1);
  if(r.feature==='respin'){feature++;symbols.add(frames[0].fields[106]);assert.ok(frames.length<=8);if(frames.at(-1).fields[53].includes(null))partial++;else full++;}
  assert.deepEqual(tigerDraw(mulberry32(seed),stake,{light:true}).totalWin,r.totalWin);
 }
 assert.ok(feature>50&&partial>0&&full>0&&multi>0&&wild>0&&ten>0);assert.deepEqual([...symbols].sort(),[2,3,4,5,6,7]);
});
test('Tiger40 native coin/level stakes, engine, no buy/ante, strict numeric inputs and rejected client forcing',()=>{
 let n=0;for(const coin of TIGER_COINS)for(let level=1;level<=10;level++){
  const s={coin,level,bet:Math.round(coin*level*500)/100};assert.deepEqual(tigerStake(s),s);let drawIndex=0;const maximum=tigerDraw(()=>drawIndex++===0?.9:0,s);assert.equal(Math.round(maximum.totalWin*100),Math.round(s.bet*250000));const r=tigerDraw(mulberry32(32),s);assert.equal(r.totalWin,Math.round(r.totalWin*100)/100);assert.deepEqual(engine21Spin(TIGER,mulberry32(32),s.bet,{stake:s}),r);assert.equal(bonus21Options(TIGER,s.bet,false).stake,s.bet);n++;
 }assert.equal(n,40);
 for(const x of[{coin:'.3'},{level:'2'},{bet:'3'},{level:0},{coin:.2},{bet:4},{buy:true},{purchase:1},{ante:true},{forceFs:true},{fs:true},{gamble:true},{profile:0},{scenario:'win'},{win:10},{grid:[]},{stops:[]},{ind:0}])assert.throws(()=>tigerStake({...stake,...x}));
 assert.throws(()=>bonus21Options(TIGER,3,true));assert.throws(()=>bonus21Options(TIGER,3,false,0,true));assert.throws(()=>tigerSpin(mulberry32(1),.11));assert.throws(()=>tigerSpin(mulberry32(1),3,{stake:{...stake,bet:6}}));
});
test('Tiger wallet exactly-once across retries, ownership, pending resume, ordered steps, collect and no client credit',()=>{
 const db=wallet();try{const seed=seedFor(r=>r.nativeReplies.length>=4),body={...stake,requestId:'tiger-one-paid-cycle'},r=tigerPaid(db,1,body,()=>seed);assert.ok(r.pending);assert.equal(r.result.nativeReplies[0].fields[14],9997);assert.equal(r.result.nativeReplies.at(-1).fields[14],r.balance);assert.equal(r.balance,Math.round((10000-3+r.win)*100)/100);
  assert.deepEqual(tigerPaid(db,1,body,()=>{throw Error('redraw');}),r);assert.equal(tigerResume(db,1).id,r.id);assert.throws(()=>tigerPaid(db,1,{...body,coin:.1,bet:1},()=>seed),{status:409});assert.throws(()=>tigerPaid(db,1,{...body,requestId:'tiger-next-pending'},()=>seed),{status:409});assert.throws(()=>tigerCollect(db,1,{id:r.id}),{status:409});assert.throws(()=>tigerProgress(db,1,{id:r.id,step:2}),{status:409});assert.throws(()=>tigerProgress(db,2,{id:r.id,step:1}),{status:404});assert.throws(()=>tigerProgress(db,1,{id:r.id,step:1,win:999}),{status:400});
  for(let step=1;step<r.result.nativeReplies.length;step++)for(let repeat=0;repeat<2;repeat++)assert.equal(tigerProgress(db,1,{id:r.id,step}).balance,r.balance);
  assert.equal(tigerResume(db,1),null);assert.equal(tigerCollect(db,1,{id:r.id}).balance,r.balance);assert.equal(tigerCollect(db,1,{id:r.id}).balance,r.balance);assert.throws(()=>tigerCollect(db,1,{id:r.id,win:999}),{status:400});assert.deepEqual(tigerLast(db,1),r.result);assert.equal(db.prepare('SELECT nonce FROM sim_accounts WHERE user_id=1').get().nonce,1);
 }finally{db.close();}
});
test('Tiger wallet transaction rollback and insufficient tokens never redraw/credit/topup; cycle survives actual DB reopen',()=>{
 const dir=fs.mkdtempSync('/tmp/tiger-wallet-'),file=dir+'/test.db';let db=wallet(file);try{db.exec("CREATE TRIGGER tiger_abort BEFORE INSERT ON tiger_cycles BEGIN SELECT RAISE(ABORT,'test failure'); END;");const body={...stake,requestId:'tiger-rollback-key'},seed=seedFor(r=>r.feature==='respin');assert.throws(()=>tigerPaid(db,1,body,()=>seed),/test failure/);assert.equal(db.prepare('SELECT tokens FROM sim_accounts WHERE user_id=1').get().tokens,10000);assert.equal(db.prepare('SELECT COUNT(*) n FROM sim_spins').get().n,0);db.exec('DROP TRIGGER tiger_abort');const r=tigerPaid(db,1,body,()=>seed);db.close();db=wallet(file);assert.deepEqual(tigerResume(db,1),r);assert.equal(tigerPaid(db,1,body,()=>{throw Error('redraw');}).id,r.id);
 db.exec('UPDATE sim_accounts SET tokens=0 WHERE user_id=2');assert.throws(()=>tigerPaid(db,2,body,()=>{throw Error('should not draw');}),{status:409});assert.equal(db.prepare('SELECT tokens FROM sim_accounts WHERE user_id=2').get().tokens,0);
 }finally{db.close();fs.rmSync(dir,{recursive:true,force:true});}
});
// Execute the actual browser adapter in a VM; drive its real binary XHR path.
const vint=value=>{let n=BigInt.asUintN(64,BigInt(value)),a=[];while(n>=128n){a.push(Number(n&127n)|128);n>>=7n;}return[...a,Number(n)];};
const cat=chunks=>Uint8Array.from(chunks.flatMap(c=>Array.from(c)));
const pack=fields=>cat(fields.map(({n,t,v})=>[...vint(n*8+t),...(t===0?vint(v):t===2?[...vint(v.length),...v]:v)]));
function rng(seed){let a=BigInt(seed),b=a+1n;return max=>{let x=a,y=b;a=y;x^=x<<23n;x^=x>>17n;x^=y;x^=y>>26n;b=x;return Number((y+x)%BigInt(max));};}
function shuffle(input,key=17){const a=Array.from(input),r=rng(key+9);for(let i=a.length-1;i>0;i--){let j=r(i+1);[a[i],a[j]]=[a[j],a[i]];}a.splice(9%a.length,0,key);return Uint8Array.from(a);}
function decodeNative(input,key=17){const a=Array.from(input);a.splice(9%(a.length-1),1);const r=rng(key+9),order=[];for(let i=a.length-1;i>0;i--)order[i-1]=r(i+1);for(let i=1;i<a.length;i++){const j=order[i-1];[a[i],a[j]]=[a[j],a[i]];}return parseWire(Uint8Array.from(a));}
function parseWire(b){let i=0;const out=[],read=()=>{let n=0n,s=0n;while(i<b.length){const x=b[i++];n|=BigInt(x&127)<<s;if(x<128)return n;s+=7n;}throw Error('Truncated varint');};while(i<b.length){const tag=Number(read()),n=tag>>3,t=tag&7;let v;if(t===0)v=read();else if(t===1){v=new DataView(b.buffer,b.byteOffset+i,8).getFloat64(0,true);i+=8;}else if(t===2){const len=Number(read());v=b.slice(i,i+len);i+=len;}else throw Error('Bad wire type');out.push({n,t,v});}return out;}
function harness(fetcher,stored={}){
 class XHR extends EventTarget{open(){}send(){}abort(){}getResponseHeader(){}getAllResponseHeaders(){}}
 class Script{};const sandbox={URL,URLSearchParams,Event,ProgressEvent:class extends Event{},EventTarget,ArrayBuffer,Uint8Array,DataView,TextEncoder,TextDecoder,HTMLScriptElement:Script,XMLHttpRequest:XHR,crypto:{randomUUID:()=> 'tiger-stable-native-id'},location:{search:'?__token=test',href:'https://test.invalid/126/',origin:'https://test.invalid',host:'test.invalid'},sessionStorage:{getItem:k=>stored[k],setItem:(k,v)=>{stored[k]=v},removeItem:k=>{delete stored[k]}},setTimeout,console:{error(){}},atob:v=>Buffer.from(v,'base64').toString('binary'),document:{getElementById(){},createElement:()=>({}),body:{append(){}}},fetch:async(u,o)=>{const path=String(u);if(path.startsWith('/offline/'))return Response.json(JSON.parse(fs.readFileSync('games/01-fortune-tiger'+path)));return fetcher(path,o);}};sandbox.window=sandbox;vm.createContext(sandbox);vm.runInContext(fs.readFileSync('games/01-fortune-tiger/offline/bridge.js','utf8'),sandbox);
 return{sandbox,stored,request:async(path,sid='native-first')=>{const b=new Uint8Array(8);new DataView(b.buffer).setFloat64(0,.3,true);const request=shuffle(pack([{n:3,t:0,v:1},{n:5,t:2,v:new TextEncoder().encode(sid)},{n:21,t:1,v:b},{n:22,t:0,v:2}]));const x=new XHR();x.responseType='arraybuffer';return new Promise((resolve,reject)=>{x.addEventListener('load',()=>resolve(new Uint8Array(x.response)));x.addEventListener('error',()=>reject(Error('native failure')));x.open('POST','/game-api/fortune-tiger/v2/'+path);x.send(request);});}};
}
const saved=r=>({id:17,balance:Math.round((9997+r.totalWin)*100)/100,win:r.totalWin,progress:0,pending:r.nativeReplies.length>1,result:r});
test('Tiger actual binary adapter: lost paid response same stable request, native retry caching, no-progress partial terminal steps no new debit',async()=>{
 const r=tigerDraw(fairRng(seedFor(r=>r.nativeReplies.length>=4&&r.nativeReplies.at(-1).fields[53].includes(null)),'tiger-v1',0),stake),o=saved(r),paid=[],steps=[];let attempt=0;
 const h=harness(async(u,opts)=>{if(u.includes('/start?'))return Response.json({balance:10000});if(u.endsWith('/spin')){paid.push(JSON.parse(opts.body));if(!attempt++)throw Error('response lost');return Response.json(o);}if(u.endsWith('/step')){steps.push(JSON.parse(opts.body).step);return Response.json(o);}throw Error('Unexpected '+u);});
 const [a,b]=await Promise.all([h.request('Spin'),h.request('Spin')]);assert.deepEqual(a,b);assert.equal(paid.length,2);assert.deepEqual(paid[0],paid[1]);for(let i=1;i<r.nativeReplies.length;i++){const bytes=await h.request('Spin','native-step-'+i),fields=decodeNative(bytes),count=fields.find(f=>f.n===56);assert.equal(count.t,2);assert.deepEqual(parseWire(count.v),[{n:1,t:0,v:4n},{n:2,t:0,v:BigInt(i)}]);assert.equal(fields.find(f=>f.n===3).v,4n);}
 const state=h.sandbox.__fortuneTigerVisualLab.getState();assert.equal(state.spins,1);assert.equal(state.pending,false);assert.deepEqual([...state.failures],[]);assert.deepEqual(steps,Array.from({length:r.nativeReplies.length-1},(_,i)=>i+1));assert.equal(Object.keys(h.stored).length,0);
});
test('Tiger adapter reload replays committed pending opening, no paid request; lost normal response intent is recovered exactly once',async()=>{
 const r=tigerDraw(fairRng(seedFor(r=>r.feature==='respin'),'tiger-v1',0),stake),o=saved(r);let paid=0;const h=harness(async u=>{if(u.includes('/start?'))return Response.json({balance:o.balance,resume:{...o,progress:1}});if(u.endsWith('/spin')){paid++;throw Error('new debit');}return Response.json(o);});await h.request('GameInfo/Get');for(let i=1;i<r.nativeReplies.length;i++)await h.request('Spin','resume-step-'+i);assert.equal(paid,0);assert.equal(h.sandbox.__fortuneTigerVisualLab.getState().pending,false);
 const normal=saved(tigerDraw(mulberry32(1),stake)),intent={...stake,game:TIGER,requestId:'tiger-old-lost-request'},store={'tiger.intent.v1.test':JSON.stringify(intent)};const k=harness(async(u,opts)=>{if(u.includes('/start?'))return Response.json({balance:normal.balance});assert.deepEqual(JSON.parse(opts.body),intent);paid++;return Response.json(normal);},store);await k.request('GameInfo/Get');assert.equal(paid,1);assert.equal(Object.keys(store).length,0);
});
test('Tiger actual bridge fails closed, persists ambiguous intent, and contains no random scene selection/scaling/topup/settle',async()=>{
 const calls=[],h=harness(async(u,o)=>{calls.push(u);if(u.includes('/start?'))return Response.json({balance:10000});return Response.json({message:'Insufficient tokens'},{status:409});});await assert.rejects(h.request('Spin'));assert.equal(h.sandbox.__fortuneTigerVisualLab.getState().spins,0);assert.equal(Object.keys(h.stored).length,1);assert.equal(calls.filter(u=>u.endsWith('/spin')).length,1);
 assert.doesNotMatch(fs.readFileSync('games/01-fortune-tiger/offline/bridge.js','utf8'),/Math\.random|AURUM_MULT|data\.wins|data\.losses|api\/sync\/(?:topup|settle)/);
});

test('Tiger normalized protocol preserves feature state, deferred lines, exact wins and multiplier',()=>{
 for(let seed=0;seed<500;seed++){
  const r=tigerDraw(mulberry32(seed),stake),rounds=normRounds(r);
  assert.equal(rounds.reduce((s,f)=>s+Math.round(f.win*100),0),Math.round(r.totalWin*100));
  for(const f of rounds){assert.ok(f.tiger);assert.equal(f.wins.reduce((s,w)=>s+Math.round(w.pay*100),0),Math.round(f.win*100));if(f.tiger.pending){assert.equal(f.win,0);assert.equal(f.tiger.multiplier,null);}for(const w of f.wins)assert.equal(w.cells.length,3);}
 }
});
