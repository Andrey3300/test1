// Crown native visual cycle persistence. Outcomes/credits committed once at paid spin,
// collect/progress never accept a client win and never credit again.
import {crownSpin,crownStake,crownCash as cash}from './crown21.js';
import {fairRng}from './engines.js';
import {ensureSpinSeedSchema,recordSpinSeed}from './spin-seeds.js';
export const CROWN='16-shining-crown';
export function crownSchema(db){db.exec(`CREATE TABLE IF NOT EXISTS crown_cycles(user_id INTEGER NOT NULL,request_id TEXT NOT NULL,spin_id INTEGER NOT NULL UNIQUE,stake_json TEXT NOT NULL,pending INTEGER NOT NULL,progress INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(user_id,request_id));CREATE UNIQUE INDEX IF NOT EXISTS crown_one_pending ON crown_cycles(user_id) WHERE pending=1;`);}
function fail(status,msg){throw Object.assign(Error(msg),{status});}
function response(db,uid,id){
 const row=db.prepare('SELECT * FROM sim_spins WHERE id=? AND user_id=? AND game_id=?').get(id,uid,CROWN),cycle=db.prepare('SELECT * FROM crown_cycles WHERE user_id=? AND spin_id=?').get(uid,id);
 if(!row||!cycle)fail(404,'Crown cycle not found');
 const a=db.prepare('SELECT * FROM sim_accounts WHERE user_id=?').get(uid),result=JSON.parse(row.result_json);
 return {id:row.id,tokens:a.tokens,balance:a.tokens,nonce:a.nonce,bet:row.bet,win:row.win,result,stake:JSON.parse(cycle.stake_json),pending:!!cycle.pending,progress:cycle.progress};
}
export function crownResume(db,uid){const c=db.prepare('SELECT spin_id FROM crown_cycles WHERE user_id=? AND pending=1').get(uid);return c?response(db,uid,c.spin_id):null;}
export function crownPaid(db,uid,body,seedFactory){
 const stake=crownStake(body),key=body.requestId;
 if(typeof key!=='string'||!/^[A-Za-z0-9_-]{8,100}$/.test(key))fail(400,'Crown requires a stable requestId');
 const old=db.prepare('SELECT * FROM crown_cycles WHERE user_id=? AND request_id=?').get(uid,key);
 if(old){if(old.stake_json!==JSON.stringify(stake))fail(409,'Crown requestId has different stake');return response(db,uid,old.spin_id);}
 if(crownResume(db,uid))fail(409,'Complete the pending Crown cycle first');
 const a=db.prepare('SELECT * FROM sim_accounts WHERE user_id=?').get(uid);if(!a||a.tokens<stake.bet)fail(409,'Insufficient Crown test tokens');
 const derivedSeed=seedFactory();
 const result=crownSpin(fairRng(derivedSeed,'crown-v1',0),stake.bet);
 const win=result.totalWin,nonce=a.nonce+1,tokens=cash(a.tokens-stake.bet+win);
 ensureSpinSeedSchema(db);
 db.exec('BEGIN IMMEDIATE');try{
  db.prepare('UPDATE sim_accounts SET tokens=?,nonce=? WHERE user_id=?').run(tokens,nonce,uid);
  const row=db.prepare('INSERT INTO sim_spins(user_id,game_id,bet,win,nonce,feature,model_grade,result_json,created_at) VALUES(?,?,?,?,?,?,?,?,?)').run(uid,CROWN,stake.bet,win,nonce,result.fs?1:0,'approx',JSON.stringify(result),Date.now());
  const id=Number(row.lastInsertRowid);db.prepare('INSERT INTO crown_cycles(user_id,request_id,spin_id,stake_json,pending) VALUES(?,?,?,?,?)').run(uid,key,id,JSON.stringify(stake),result.nativeFrames.length>1?1:0);
  recordSpinSeed(db,{spinId:id,userId:uid,gameId:CROWN,nonce,tag:'crown-v1',derivedSeed,stake:stake.bet,bet:stake.bet,options:{}});
  db.prepare('INSERT OR IGNORE INTO games(id,plays) VALUES(?,0)').run(CROWN);db.prepare('UPDATE games SET plays=plays+1 WHERE id=?').run(CROWN);db.exec('COMMIT');return response(db,uid,id);
 }catch(e){db.exec('ROLLBACK');throw e;}
}
export function crownCollect(db,uid,body){
 if(!Number.isInteger(body.id))fail(400,'Invalid Crown cycle id');response(db,uid,body.id);
 if(body.win!==undefined)fail(400,'Crown collect does not accept a client win');
 db.prepare('UPDATE crown_cycles SET pending=0 WHERE user_id=? AND spin_id=?').run(uid,body.id);return response(db,uid,body.id);
}
