import test from'node:test';import assert from'node:assert/strict';import fs from'node:fs';import{DatabaseSync}from'node:sqlite';
import{COINS_DATA as D,COINS_DISTRIBUTION as F,COINS_BETS as B,COINS_DENOMS as DEN,coinsCycle,coinsSpin,coinsDraw,coinsPick,coinsStake,coinsBetAllowed}from'../lib/coins21.js';
import{COINS,coinsSchema,coinsPaid,coinsCollect,coinsProgress,coinsResume,coinsLast}from'../lib/coins-wallet21.js';import{fairRng}from'../lib/engines.js';import{engine21Spin,mulberry32}from'../lib/engine21.js';import{bonus21Options}from'../lib/bonus21.js';
import {treasuryMoments,Q,add,mul,GENERATOR_SLOT}from'../lib/coins-treasury-rules21.js';
import {treasuryPlan,encodeTreasury}from'../lib/coins-treasury21.js';
const base={bet:.05,betPerLine:1,denomination:.01,lines:5};
export function wallet(){const db=new DatabaseSync(':memory:');db.exec(`CREATE TABLE sim_accounts(user_id INTEGER PRIMARY KEY,tokens REAL,nonce INTEGER);CREATE TABLE sim_spins(id INTEGER PRIMARY KEY,user_id INTEGER,game_id TEXT,bet REAL,win REAL,nonce INTEGER,feature INTEGER,model_grade TEXT,result_json TEXT,created_at INTEGER);CREATE TABLE games(id TEXT PRIMARY KEY,plays INTEGER);INSERT INTO sim_accounts VALUES(1,10000,0),(2,10000,0);`);coinsSchema(db);return db;}
function seedFor(accept){for(let i=0;i<100000;i++){const s='coins-test-'+i;if(accept(D.cycles[coinsPick(fairRng(s,'coins-v1',0)())]))return s;}throw Error('seed not found');}
test('Coins imported whole cycles: one accepted pilot, both local Treasury paths, no envelope or credentials',()=>{
 assert.equal(COINS,'19-crown-coins');assert.equal(D.cycles.length,73);assert.equal(D.cycles.filter(c=>c.origin==='pilot-v2').length,56);assert.equal(D.cycles.filter(c=>c.kind==='treasury').length,3);
 const visit=v=>{if(v&&typeof v==='object')for(const[k,x]of Object.entries(v)){assert.doesNotMatch(k,/token|session|balance|player|cookie|header|url|requestId|traceId|round|created/i);visit(x);}};visit(D);
 for(const c of D.cycles){const g=c.frames.at(-1).payload.data;assert.equal(g.status,'FINISHED');assert.ok(g.features.every(f=>f.status==='FINISHED'));assert.equal(g.features.reduce((s,f)=>s+f.current_win,0),c.winCredits);assert.equal(c.frames[0].method,'START_GAME');const drum=c.frames[0].payload.data.features[0].last_step.reaction.spin_result.drum;assert.equal(drum.length,3);assert.ok(drum.every(col=>col.length===3));if(c.kind==='treasury')assert.equal(g.features[1].current_state.tries,0);}
});
test('Coins every native denomination/bet combination: exact96.06% BigInt, unchanged grids and bonus multipliers',()=>{
 let checked=0;for(const b of B)for(const d of DEN){const bet=Math.round(b*d*500)/100;if(!coinsBetAllowed(bet))continue;const stake={bet,betPerLine:b,denomination:d,lines:5};assert.deepEqual(coinsStake(stake),stake);assert.equal(bonus21Options(COINS,bet,false).stake,bet);let ev=Q(0);
  for(const [i,c]of D.cycles.entries()){const r=coinsCycle(c,stake,3),g=r.nativeReplies.at(-1).payload.data,winCents=c.winCredits*b*Math.round(d*100);assert.equal(Math.round(r.totalWin*100),winCents);assert.equal(g.features.reduce((s,f)=>s+f.current_win,0),c.winCredits*b);assert.equal(g.betting_param.denom,String(d));assert.deepEqual(r.nativeReplies[0].payload.data.features[0].last_step.reaction.spin_result.drum,c.frames[0].payload.data.features[0].last_step.reaction.spin_result.drum);if(c.kind==='treasury')assert.deepEqual(g.features[1].current_state.fields,c.frames.at(-1).payload.data.features[1].current_state.fields);ev=add(ev,mul(Q(F.weights[i]),i===GENERATOR_SLOT?mul(treasuryMoments().meanCredits,Q(b*Math.round(d*100))):Q(winCents)));checked++;}
  assert.equal(ev[0]*10000n,BigInt(Math.round(bet*100))*BigInt(F.totalWeight)*9606n*ev[1]);
 }assert.ok(checked>5000);
});
test('Coins base prize amounts/positions agree with original dynamic help, without fitting to an RTP',()=>{
 const pays=new Map(D.help.items.map(x=>[x.icon_number,x.wins[0].win]));let checked=0;
 for(const c of D.cycles){const f=c.frames[0].payload.data.features[0],spin=f.last_step.reaction.spin_result;let sum=0;for(const item of spin.items||[]){if(item.bonus_id!=='NO_BONUS')continue;assert.equal(item.win,pays.get(item.playing_symbol)*item.win_multiplier);assert.equal(item.positions.length,3);for(const [i,p]of item.positions.entries())assert.equal(spin.drum[p.xPos][p.yPos],item.icons[i]);sum+=item.win;checked++;}assert.equal(sum,f.current_win);}assert.ok(checked>10);
});
test('Coins RNG bounds/engine routing/stake guards and reachable2500 maximum',()=>{
 let low=0;for(const[i,w]of F.weights.entries()){assert.equal(coinsPick((low+.5)/F.totalWeight),i);assert.equal(coinsPick((low+w-.5)/F.totalWeight),i);low+=w;}for(const n of[-1,1,NaN,Infinity])assert.throws(()=>coinsPick(n));assert.deepEqual(engine21Spin(COINS,mulberry32(6),.05),coinsSpin(mulberry32(6),.05));assert.deepEqual(coinsSpin(mulberry32(5),.05,{targetRtp:1}),coinsSpin(mulberry32(5),.05,{targetRtp:99}));
 for(const extra of[{bet:'.05'},{bet:.06},{betPerLine:'1'},{denomination:.03},{lines:20},{buy:true},{ante:true},{fs:true},{forceFs:true},{gamble:true},{scenario:'treasury'},{sampleIndex:0},{win:2500},{heapLevel:8}])assert.throws(()=>coinsStake({...base,...extra}));assert.throws(()=>bonus21Options(COINS,.05,true));assert.equal(F.modelMaxWinX,2500);assert.equal(F.reportedProviderMaxX,2500);
});
test('Coins wallet: ordered idempotent native progression, reload, single debit/credit, persisted visual heap',()=>{
 const db=wallet();try{const seed=seedFor(c=>c.kind==='treasury'&&c.origin==='pilot-v2'),body={...base,requestId:'coins-first-once'},p=coinsPaid(db,1,body,()=>seed);assert.equal(p.win,1.3);assert.equal(p.balance,10001.25);assert.equal(p.pending,true);assert.equal(coinsResume(db,1).id,p.id);assert.equal(coinsPaid(db,1,body,()=>{throw Error('redraw')}).id,p.id);
 assert.throws(()=>coinsCollect(db,1,{id:p.id}),{status:409});assert.throws(()=>coinsPaid(db,1,{...body,requestId:'coins-next-pending'},()=>seed),{status:409});assert.throws(()=>coinsProgress(db,1,{id:p.id,step:2}),{status:409});assert.throws(()=>coinsProgress(db,2,{id:p.id,step:1}),{status:404});assert.throws(()=>coinsProgress(db,1,{id:p.id,step:1,win:99}),{status:400});
 for(let step=1;step<p.result.nativeReplies.length;step++){assert.equal(coinsProgress(db,1,{id:p.id,step}).balance,p.balance);assert.equal(coinsProgress(db,1,{id:p.id,step}).balance,p.balance);}assert.equal(coinsResume(db,1),null);assert.equal(coinsCollect(db,1,{id:p.id}).balance,p.balance);assert.throws(()=>coinsCollect(db,1,{id:p.id,win:99}),{status:400});assert.equal(coinsLast(db,1).status,'FINISHED');assert.equal(db.prepare('SELECT level FROM coins_state WHERE user_id=1').get().level,p.result.heapAfter);assert.equal(db.prepare('SELECT nonce FROM sim_accounts WHERE user_id=1').get().nonce,1);
 db.prepare('UPDATE sim_accounts SET tokens=0 WHERE user_id=1').run();assert.throws(()=>coinsPaid(db,1,{...body,requestId:'coins-empty-wallet'},()=>seed),{status:409});assert.equal(db.prepare('SELECT tokens FROM sim_accounts WHERE user_id=1').get().tokens,0);
 }finally{db.close();}
});
test('Coins wallet/heap rollback on storage failure, same key safely retries',()=>{const db=wallet();try{db.exec("CREATE TRIGGER coins_abort BEFORE INSERT ON coins_cycles BEGIN SELECT RAISE(ABORT,'test failure'); END;");const body={...base,requestId:'coins-rollback-key'};assert.throws(()=>coinsPaid(db,1,body,()=> 'rollback-seed'),/test failure/);assert.equal(db.prepare('SELECT tokens FROM sim_accounts WHERE user_id=1').get().tokens,10000);assert.equal(db.prepare('SELECT COUNT(*) n FROM coins_state').get().n,0);db.exec('DROP TRIGGER coins_abort');assert.equal(coinsPaid(db,1,body,()=> 'rollback-seed').nonce,1);}finally{db.close();}});
test('Coins bridge exposes no forced-play API, random outcome, auto topup or client-fitted payout',()=>{const s=fs.readFileSync('games/19-crown-coins/games-wgl/endorphina2/CrownCoins/offline/coins-bridge.js','utf8');assert.doesNotMatch(s,/Math\.random|spinK|AURUM\.k|api\/sync\/(?:settle|topup)|testInvoke|chooseBonus/);assert.match(s,/nativeReplies/);assert.match(s,/crypto\.randomUUID/);const ui=fs.readFileSync('games/19-crown-coins/game.html','utf8');assert.doesNotMatch(ui,/id="(?:bonus1|bonus2|reset)"/);assert.doesNotMatch(ui,/<header|Limitations/);assert.match(ui,/<html lang="en">/);});
import vm from'node:vm';
function bridgeHarness(fetcher){class XHR{open(){}send(){}}const nodes={},sandbox={URL,URLSearchParams,EventTarget,Event,MessageEvent,DOMException,XMLHttpRequest:XHR,crypto:{randomUUID:()=> 'coins-stable-test-request'},location:{search:'?__token=test',origin:'https://test.invalid',host:'test.invalid',href:'https://test.invalid/native',reload(){}},setTimeout:(f,ms)=>setTimeout(f,Math.min(ms,5)),console:{error(){}},document:{createElement:()=>({style:{},setAttribute(){},append(){}}),body:{append:n=>{nodes[n.id]=n}}},fetch:fetcher};sandbox.window=sandbox;vm.createContext(sandbox);vm.runInContext(fs.readFileSync('games/19-crown-coins/games-wgl/endorphina2/CrownCoins/offline/coins-fixtures.js','utf8'),sandbox);vm.runInContext(fs.readFileSync('games/19-crown-coins/games-wgl/endorphina2/CrownCoins/offline/coins-bridge.js','utf8'),sandbox);const socket=new sandbox.WebSocket('ws://test.invalid/offline/endpoint');let id=0;
 return{sandbox,nodes,socket,request:async(method,payload,requestId=String(++id))=>{while(socket.readyState!==1)await new Promise(r=>setTimeout(r,1));return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{socket.removeEventListener('message',cb);reject(Error('Native reply timeout'));},2000),cb=e=>{const p=JSON.parse(e.data);if(p.method===method&&p.requestId===String(requestId)){clearTimeout(timer);socket.removeEventListener('message',cb);resolve(p.payload);}};socket.addEventListener('message',cb);socket.send(JSON.stringify({method,payload,requestId}));});}};
}
const wireStake={'@type':'logic.api.gamelogic.slot.Slot_Betting_Parameters',bet_per_line:1,denom:.01,num_of_lines:5,extra_bet:0,bonusId:''};
const reply=c=>({id:17,balance:10001.25,tokens:10001.25,win:1.3,stake:base,pending:true,result:coinsCycle(c,base)});
test('Coins actual WS bridge: lost paid response retries stable ID, native retries cached, ordered reply frames',async()=>{
 const c=D.cycles.find(c=>c.kind==='treasury'&&c.origin==='pilot-v2'),o=reply(c),paid=[],steps=[];let attempt=0;
 const h=bridgeHarness(async(url,opts)=>{if(url.includes('/start?'))return Response.json({balance:10000});if(url.endsWith('/spin')){paid.push(JSON.parse(opts.body));if(!attempt++)throw Error('lost reply');return Response.json(o);}if(url.endsWith('/step')){steps.push(JSON.parse(opts.body).step);return Response.json(o);}if(url.endsWith('/finish'))return Response.json(o);throw Error('Unexpected call');});
 await h.request('GET_LAST_GAME',null);const start=await h.request('START_GAME',wireStake,'same-native-id'),dup=await h.request('START_GAME',wireStake,'same-native-id');assert.deepEqual(start,dup);assert.equal(paid.length,2);assert.deepEqual(paid[0],paid[1]);for(let i=1;i<c.frames.length;i++){const r=c.frames[i],p=r.method==='START_FEATURE'?['logic.api.gamelogic.FeatureID','RABBITS_WIN']:r.method==='STEP_FEATURE'?{'@type':'logic.api.gamelogic.rabbits.Rabbits_Action'}:null;await h.request(r.method,p);}
 const s=h.sandbox.__coinsVisualLab.getState();assert.equal(s.failed,false);assert.equal(s.cycleId,null);assert.equal(s.spins,1);assert.equal(s.displayCents,1000125);assert.equal(steps.length,c.frames.length-1);
});
test('Coins actual bridge: pending reload waits for native spin then replays with no paid API call',async()=>{
 const c=D.cycles.find(c=>c.kind==='treasury'&&c.origin==='pilot-v2'),o=reply(c);let paid=0;const h=bridgeHarness(async url=>{if(url.includes('/start?'))return Response.json({balance:o.balance,resume:{...o,progress:5}});if(url.endsWith('/spin')){paid++;throw Error('unexpected debit');}return Response.json(o);});
 const initial=await h.request('GET_LAST_GAME',null);assert.equal(initial.status,'FINISHED');assert.equal(initial.betting_param.denom,'0.01');await h.request('START_GAME',wireStake);for(let i=1;i<c.frames.length;i++){const r=c.frames[i],p=r.method==='START_FEATURE'?['logic.api.gamelogic.FeatureID','RABBITS_WIN']:r.method==='STEP_FEATURE'?{'@type':'logic.api.gamelogic.rabbits.Rabbits_Action'}:null;await h.request(r.method,p);}assert.equal(paid,0);assert.equal(h.sandbox.__coinsVisualLab.getState().failed,false);assert.equal(h.sandbox.__coinsVisualLab.getState().displayCents,1000125);
});
test('Coins actual bridge fails closed on paid API rejection, without topup or local outcome',async()=>{
 const calls=[],h=bridgeHarness(async(url)=>{calls.push(url);if(url.includes('/start?'))return Response.json({balance:10000});return Response.json({error:'no credit'},{status:409});});await h.request('GET_LAST_GAME',null);h.socket.send(JSON.stringify({method:'START_GAME',payload:wireStake,requestId:'bad-paid'}));await new Promise(r=>setTimeout(r,40));assert.equal(h.sandbox.__coinsVisualLab.getState().failed,true);assert.equal(h.sandbox.__coinsVisualLab.getState().spins,0);assert.ok(h.nodes['coins-server-error']);assert.equal(calls.filter(x=>x.endsWith('/spin')).length,1);assert.ok(!calls.some(x=>x.endsWith('/topup')));
});

test('Generated Treasury: new grids, all Gold denominations, locked Royal collection, reset3, native fields/history and exact2500 without clipping',()=>{
 const seen=new Set(),families=new Set();let maximum,late=false,checked=0;
 for(let seed=0;seed<30000;seed++){
  const plan=treasuryPlan(mulberry32(seed)),totals=new Map();families.add(plan.family);let tries=3;
  for(const[eIndex,e]of plan.events.entries()){
   for(const pos of e.added){assert.ok([1,4,7].includes(pos));assert.ok(!totals.has(pos));totals.set(pos,0);if(eIndex)late=true;}
   for(const g of e.gold){assert.ok([0,2,3,5,6,8].includes(g.position));seen.add(g.value);}
   const gain=e.gold.reduce((s,g)=>s+g.value,0);for(const[p,v]of totals)totals.set(p,v+gain);
   tries=e.gold.length||e.added.length?3:tries-1;assert.equal(e.tries,tries);assert.ok(tries>=0);assert.deepEqual(e.collectors,[...totals].map(([position,winX])=>({position,winX})));
  }
  assert.equal(tries,0);assert.equal(plan.winX,[...totals.values()].reduce((s,v)=>s+v,0));assert.ok(plan.winX<=2500);if(plan.winX===2500)maximum=plan;
  if(seed<100||plan.family!=='regular'){
   const c=encodeTreasury(D.cycles[53],plan),r=coinsCycle(c,base);assert.equal(r.totalWin,Math.round(plan.winX*5)/100);const end=c.frames.at(-1).payload.data;assert.equal(end.features.reduce((s,f)=>s+f.current_win,0),plan.winX*5);
   const steps=c.frames.filter(f=>f.method==='STEP_FEATURE');assert.equal(steps.length,plan.events.length-1);
   for(const[i,step]of steps.entries()){
    const e=plan.events[i+1],f=step.payload.state;assert.deepEqual(f,step.payload.historyItem.features[1]);assert.equal(f.current_state.tries,e.tries);assert.equal(f.current_win,e.collectors.reduce((s,c)=>s+c.winX*5,0));
    const fields=f.current_state.fields;for(const[p,field]of fields.entries())assert.equal(field.win,e.collectors.find(c=>c.position===p)?.winX||0);
    const flights=f.current_state.states.find(s=>s['@type'].endsWith('.CollectorExtensionState')).flights;assert.equal(flights.length,e.gold.length*e.collectors.length);
    for(const flight of flights){assert.ok(e.gold.some(g=>g.position===flight.from));assert.ok(e.collectors.some(c=>c.position===flight.to));}
   }checked++;
  }
 }
 assert.deepEqual([...seen].sort((a,b)=>a-b),[1,2,5,10,15,25,50,150,1000]);assert.equal(families.size,3);assert.ok(late);assert.ok(maximum);assert.ok(checked>300);
 // Every allowed native stake: no truncation, exactly2500x, scaled credits but unscaled coin nominals.
 const max=encodeTreasury(D.cycles[53],maximum);for(const b of B)for(const d of DEN){const bet=Math.round(b*d*500)/100;if(!coinsBetAllowed(bet))continue;const r=coinsCycle(max,{bet,betPerLine:b,denomination:d,lines:5});assert.equal(r.totalWin,bet*2500);assert.equal(r.nativeReplies.at(-1).payload.data.features[1].current_win,12500*b);}
});
test('Generated Treasury wallet persists/retries/reloads exact plan, progression does not redraw',()=>{
 const db=wallet();try{let seed;for(let i=0;i<100000;i++){const s='coins-generated-wallet-'+i;if(coinsPick(fairRng(s,'coins-v1',0)())===GENERATOR_SLOT){seed=s;break;}}assert.ok(seed);
 const full=coinsDraw(fairRng(seed,'coins-v1',0),base),light=coinsDraw(fairRng(seed,'coins-v1',0),base,0,true);for(const k of ['totalWin','featureWin','heapAfter','model'])assert.equal(full[k],light[k]);assert.deepEqual(light.generated,{version:full.generated.version,family:full.generated.family});
 const body={...base,requestId:'coins-generated-stable'},p=coinsPaid(db,1,body,()=>seed);assert.ok(p.result.generated);assert.equal(p.win,p.result.nativeReplies.at(-1).payload.data.features[1].current_win*.01);assert.deepEqual(coinsPaid(db,1,body,()=>{throw Error('redraw');}).result,p.result);assert.deepEqual(coinsResume(db,1).result,p.result);
 for(let step=1;step<p.result.nativeReplies.length;step++)coinsProgress(db,1,{id:p.id,step});assert.equal(coinsResume(db,1),null);assert.equal(coinsCollect(db,1,{id:p.id}).balance,p.balance);assert.equal(db.prepare('SELECT nonce FROM sim_accounts WHERE user_id=1').get().nonce,1);
 }finally{db.close();}
});
