// Walking native visual cycle persistence. Outcomes/credits committed once at paid spin,
// collect/progress never accept a client win and never credit again.
import {walkingSpin,walkingStake,walkingCash as cash}from './walking21.js';
import {fairRng}from './engines.js';
import {ensureSpinSeedSchema,recordSpinSeed}from './spin-seeds.js';
export const WALKING='13-walking-dead-2';
export function walkingSchema(db){db.exec(`CREATE TABLE IF NOT EXISTS walking_cycles(user_id INTEGER NOT NULL,request_id TEXT NOT NULL,spin_id INTEGER NOT NULL UNIQUE,stake_json TEXT NOT NULL,pending INTEGER NOT NULL,progress INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(user_id,request_id));CREATE UNIQUE INDEX IF NOT EXISTS walking_one_pending ON walking_cycles(user_id) WHERE pending=1;`);}
function fail(status,msg){throw Object.assign(Error(msg),{status});}
function response(db,uid,id){
 const row=db.prepare('SELECT * FROM sim_spins WHERE id=? AND user_id=? AND game_id=?').get(id,uid,WALKING),cycle=db.prepare('SELECT * FROM walking_cycles WHERE user_id=? AND spin_id=?').get(uid,id);
 if(!row||!cycle)fail(404,'Walking cycle not found');
 const a=db.prepare('SELECT * FROM sim_accounts WHERE user_id=?').get(uid),result=JSON.parse(row.result_json);
 return {id:row.id,tokens:a.tokens,balance:a.tokens,nonce:a.nonce,bet:row.bet,win:row.win,result,stake:JSON.parse(cycle.stake_json),pending:!!cycle.pending,progress:cycle.progress};
}
export function walkingResume(db,uid){const c=db.prepare('SELECT spin_id FROM walking_cycles WHERE user_id=? AND pending=1').get(uid);return c?response(db,uid,c.spin_id):null;}
export function walkingPaid(db,uid,body,seedFactory){
 const stake=walkingStake(body),key=body.requestId;
 if(typeof key!=='string'||!/^[A-Za-z0-9_-]{8,100}$/.test(key))fail(400,'Walking requires a stable requestId');
 const old=db.prepare('SELECT * FROM walking_cycles WHERE user_id=? AND request_id=?').get(uid,key);
 if(old){if(old.stake_json!==JSON.stringify(stake))fail(409,'Walking requestId has different stake');return response(db,uid,old.spin_id);}
 if(walkingResume(db,uid))fail(409,'Complete the pending Walking cycle first');
 const a=db.prepare('SELECT * FROM sim_accounts WHERE user_id=?').get(uid);if(!a||a.tokens<stake.bet)fail(409,'Insufficient Walking test tokens');
 const derivedSeed=seedFactory();
 const result=walkingSpin(fairRng(derivedSeed,'walking-v1',0),stake.bet);
 const win=result.totalWin,nonce=a.nonce+1,tokens=cash(a.tokens-stake.bet+win);
 ensureSpinSeedSchema(db);
 db.exec('BEGIN IMMEDIATE');try{
  db.prepare('UPDATE sim_accounts SET tokens=?,nonce=? WHERE user_id=?').run(tokens,nonce,uid);
  const row=db.prepare('INSERT INTO sim_spins(user_id,game_id,bet,win,nonce,feature,model_grade,result_json,created_at) VALUES(?,?,?,?,?,?,?,?,?)').run(uid,WALKING,stake.bet,win,nonce,result.fs?1:0,'approx',JSON.stringify(result),Date.now());
  const id=Number(row.lastInsertRowid);db.prepare('INSERT INTO walking_cycles(user_id,request_id,spin_id,stake_json,pending) VALUES(?,?,?,?,?)').run(uid,key,id,JSON.stringify(stake),result.nativeReplies.length>1?1:0);
  recordSpinSeed(db,{spinId:id,userId:uid,gameId:WALKING,nonce,tag:'walking-v1',derivedSeed,stake:stake.bet,bet:stake.bet,options:{}});
  db.prepare('INSERT OR IGNORE INTO games(id,plays) VALUES(?,0)').run(WALKING);db.prepare('UPDATE games SET plays=plays+1 WHERE id=?').run(WALKING);db.exec('COMMIT');return response(db,uid,id);
 }catch(e){db.exec('ROLLBACK');throw e;}
}
export function walkingCollect(db,uid,body){
 if(!Number.isInteger(body.id))fail(400,'Invalid Walking cycle id');response(db,uid,body.id);
 if(body.win!==undefined)fail(400,'Walking collect does not accept a client win');
 db.prepare('UPDATE walking_cycles SET pending=0 WHERE user_id=? AND spin_id=?').run(uid,body.id);return response(db,uid,body.id);
}
export function walkingProgress(db,uid,body){
 if(!Number.isInteger(body.id)||!Number.isInteger(body.step))fail(400,'Invalid Walking progress');
 if(body.win!==undefined)fail(400,'Walking progress does not accept client wins');
 const o=response(db,uid,body.id),last=o.result.nativeReplies.length-1;
 if(body.step<1||body.step>last)fail(400,'Walking progress out of range');
 if(body.step>o.progress+1)fail(409,'Walking steps must be consumed in order');
 // Repeating an acknowledged step returns the same committed result; no credit.
 db.prepare('UPDATE walking_cycles SET progress=MAX(progress,?),pending=CASE WHEN ?=? THEN 0 ELSE pending END WHERE user_id=? AND spin_id=?').run(body.step,body.step,last,uid,body.id);
 return response(db,uid,body.id);
}
