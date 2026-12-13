// Crown Coins native visual cycle persistence. Outcomes/credits committed once at paid spin,
// collect/progress never accept a client win and never credit again.
import {coinsDraw,coinsStake,coinsCash as cash}from './coins21.js';
import {fairRng}from './engines.js';
import {ensureSpinSeedSchema,recordSpinSeed}from './spin-seeds.js';
export const COINS='19-crown-coins';
export function coinsSchema(db){db.exec(`CREATE TABLE IF NOT EXISTS coins_state(user_id INTEGER PRIMARY KEY,level INTEGER NOT NULL DEFAULT 0);CREATE TABLE IF NOT EXISTS coins_cycles(user_id INTEGER NOT NULL,request_id TEXT NOT NULL,spin_id INTEGER NOT NULL UNIQUE,stake_json TEXT NOT NULL,pending INTEGER NOT NULL,progress INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(user_id,request_id));CREATE UNIQUE INDEX IF NOT EXISTS coins_one_pending ON coins_cycles(user_id) WHERE pending=1;`);}
function fail(status,msg){throw Object.assign(Error(msg),{status});}
function response(db,uid,id){
 const row=db.prepare('SELECT * FROM sim_spins WHERE id=? AND user_id=? AND game_id=?').get(id,uid,COINS),cycle=db.prepare('SELECT * FROM coins_cycles WHERE user_id=? AND spin_id=?').get(uid,id);
 if(!row||!cycle)fail(404,'Crown Coins cycle not found');
 const a=db.prepare('SELECT * FROM sim_accounts WHERE user_id=?').get(uid),result=JSON.parse(row.result_json);
 return {id:row.id,tokens:a.tokens,balance:a.tokens,nonce:a.nonce,bet:row.bet,win:row.win,result,stake:JSON.parse(cycle.stake_json),pending:!!cycle.pending,progress:cycle.progress};
}
export function coinsResume(db,uid){const c=db.prepare('SELECT spin_id FROM coins_cycles WHERE user_id=? AND pending=1').get(uid);return c?response(db,uid,c.spin_id):null;}
export function coinsPaid(db,uid,body,seedFactory){
 const stake=coinsStake(body),key=body.requestId;
 if(typeof key!=='string'||!/^[A-Za-z0-9_-]{8,100}$/.test(key))fail(400,'Crown Coins requires a stable requestId');
 const old=db.prepare('SELECT * FROM coins_cycles WHERE user_id=? AND request_id=?').get(uid,key);
 if(old){if(old.stake_json!==JSON.stringify(stake))fail(409,'Crown Coins requestId has different stake');return response(db,uid,old.spin_id);}
 if(coinsResume(db,uid))fail(409,'Complete the pending Crown Coins cycle first');
 const a=db.prepare('SELECT * FROM sim_accounts WHERE user_id=?').get(uid);if(!a||a.tokens<stake.bet)fail(409,'Insufficient Crown Coins test tokens');
 const level=db.prepare('SELECT level FROM coins_state WHERE user_id=?').get(uid)?.level||0;
 const derivedSeed=seedFactory();
 const result=coinsDraw(fairRng(derivedSeed,'coins-v1',0),stake,level);
 const win=result.totalWin,nonce=a.nonce+1,tokens=cash(a.tokens-stake.bet+win);
 ensureSpinSeedSchema(db);
 db.exec('BEGIN IMMEDIATE');try{
  db.prepare('INSERT INTO coins_state(user_id,level) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET level=excluded.level').run(uid,result.heapAfter);
  db.prepare('UPDATE sim_accounts SET tokens=?,nonce=? WHERE user_id=?').run(tokens,nonce,uid);
  const row=db.prepare('INSERT INTO sim_spins(user_id,game_id,bet,win,nonce,feature,model_grade,result_json,created_at) VALUES(?,?,?,?,?,?,?,?,?)').run(uid,COINS,stake.bet,win,nonce,result.feature==='treasury'?1:0,'approx',JSON.stringify(result),Date.now());
  const id=Number(row.lastInsertRowid);db.prepare('INSERT INTO coins_cycles(user_id,request_id,spin_id,stake_json,pending) VALUES(?,?,?,?,?)').run(uid,key,id,JSON.stringify(stake),result.nativeReplies.length>1?1:0);
  recordSpinSeed(db,{spinId:id,userId:uid,gameId:COINS,nonce,tag:'coins-v1',derivedSeed,stake,bet:stake.bet,options:{level}});
  db.prepare('INSERT OR IGNORE INTO games(id,plays) VALUES(?,0)').run(COINS);db.prepare('UPDATE games SET plays=plays+1 WHERE id=?').run(COINS);db.exec('COMMIT');return response(db,uid,id);
 }catch(e){db.exec('ROLLBACK');throw e;}
}
export function coinsCollect(db,uid,body){
 if(!Number.isInteger(body.id))fail(400,'Invalid Crown Coins cycle id');response(db,uid,body.id);
 if(body.win!==undefined)fail(400,'Crown Coins collect does not accept a client win');
 const o=response(db,uid,body.id);if(o.pending&&o.progress<o.result.nativeReplies.length-1)fail(409,'Consume all Crown Coins steps first');
 db.prepare('UPDATE coins_cycles SET pending=0 WHERE user_id=? AND spin_id=?').run(uid,body.id);return response(db,uid,body.id);
}
export function coinsProgress(db,uid,body){
 if(!Number.isInteger(body.id)||!Number.isInteger(body.step))fail(400,'Invalid Crown Coins progress');
 if(body.win!==undefined)fail(400,'Crown Coins progress does not accept client wins');
 const o=response(db,uid,body.id),last=o.result.nativeReplies.length-1;
 if(body.step<1||body.step>last)fail(400,'Crown Coins progress out of range');
 if(body.step>o.progress+1)fail(409,'Crown Coins steps must be consumed in order');
 // Repeating an acknowledged step returns the same committed result; no credit.
 db.prepare('UPDATE coins_cycles SET progress=MAX(progress,?),pending=CASE WHEN ?=? THEN 0 ELSE pending END WHERE user_id=? AND spin_id=?').run(body.step,body.step,last,uid,body.id);
 return response(db,uid,body.id);
}

export function coinsLast(db,uid){const rows=db.prepare('SELECT result_json FROM sim_spins WHERE user_id=? AND game_id=? ORDER BY id DESC LIMIT 20').all(uid,COINS);for(const row of rows){let r;try{r=JSON.parse(row.result_json);}catch{continue;}const p=Array.isArray(r?.nativeReplies)&&r.nativeReplies.length?r.nativeReplies.at(-1)?.payload:null;if(p)return structuredClone(p.data??p);}return null;}
