// Lucky Streak native visual cycle persistence. Outcomes/credits committed once at paid spin,
// collect/progress never accept a client win and never credit again.
import {streakDraw,streakStake,streakCash as cash,STREAK}from './streak21.js';
export {STREAK}from './streak21.js';
import {fairRng}from './engines.js';
import {ensureSpinSeedSchema,recordSpinSeed}from './spin-seeds.js';
export function streakSchema(db){db.exec(`CREATE TABLE IF NOT EXISTS streak_cycles(user_id INTEGER NOT NULL,request_id TEXT NOT NULL,spin_id INTEGER NOT NULL UNIQUE,stake_json TEXT NOT NULL,pending INTEGER NOT NULL,progress INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(user_id,request_id));CREATE UNIQUE INDEX IF NOT EXISTS streak_one_pending ON streak_cycles(user_id) WHERE pending=1;`);}
function fail(status,msg){throw Object.assign(Error(msg),{status});}
function response(db,uid,id){
 const row=db.prepare('SELECT * FROM sim_spins WHERE id=? AND user_id=? AND game_id=?').get(id,uid,STREAK),cycle=db.prepare('SELECT * FROM streak_cycles WHERE user_id=? AND spin_id=?').get(uid,id);
 if(!row||!cycle)fail(404,'Lucky Streak cycle not found');
 const a=db.prepare('SELECT * FROM sim_accounts WHERE user_id=?').get(uid),result=JSON.parse(row.result_json);
 return {id:row.id,tokens:a.tokens,balance:a.tokens,nonce:a.nonce,bet:row.bet,win:row.win,result,stake:JSON.parse(cycle.stake_json),pending:!!cycle.pending,progress:cycle.progress};
}
export function streakResume(db,uid){const c=db.prepare('SELECT spin_id FROM streak_cycles WHERE user_id=? AND pending=1').get(uid);return c?response(db,uid,c.spin_id):null;}
export function streakPaid(db,uid,body,seedFactory){
 const stake=streakStake(body),key=body.requestId;
 if(typeof key!=='string'||!/^[A-Za-z0-9_-]{8,100}$/.test(key))fail(400,'Lucky Streak requires a stable requestId');
 const old=db.prepare('SELECT * FROM streak_cycles WHERE user_id=? AND request_id=?').get(uid,key);
 if(old){if(old.stake_json!==JSON.stringify(stake))fail(409,'Lucky Streak requestId has different stake');return response(db,uid,old.spin_id);}
 if(streakResume(db,uid))fail(409,'Complete the pending Lucky Streak cycle first');
 const a=db.prepare('SELECT * FROM sim_accounts WHERE user_id=?').get(uid);if(!a||a.tokens<stake.bet)fail(409,'Insufficient Lucky Streak test tokens');
 const derivedSeed=seedFactory();
 const result=streakDraw(fairRng(derivedSeed,'streak-v1',0),stake);
 const win=result.totalWin,nonce=a.nonce+1,tokens=cash(a.tokens-stake.bet+win);
 ensureSpinSeedSchema(db);
 db.exec('BEGIN IMMEDIATE');try{
  db.prepare('UPDATE sim_accounts SET tokens=?,nonce=? WHERE user_id=?').run(tokens,nonce,uid);
  const row=db.prepare('INSERT INTO sim_spins(user_id,game_id,bet,win,nonce,feature,model_grade,result_json,created_at) VALUES(?,?,?,?,?,?,?,?,?)').run(uid,STREAK,stake.bet,win,nonce,0,'exact',JSON.stringify(result),Date.now());
  const id=Number(row.lastInsertRowid);db.prepare('INSERT INTO streak_cycles(user_id,request_id,spin_id,stake_json,pending) VALUES(?,?,?,?,?)').run(uid,key,id,JSON.stringify(stake),result.nativeReplies.length>1?1:0);
  recordSpinSeed(db,{spinId:id,userId:uid,gameId:STREAK,nonce,tag:'streak-v1',derivedSeed,stake,bet:stake.bet,options:{}});
  db.prepare('INSERT OR IGNORE INTO games(id,plays) VALUES(?,0)').run(STREAK);db.prepare('UPDATE games SET plays=plays+1 WHERE id=?').run(STREAK);db.exec('COMMIT');return response(db,uid,id);
 }catch(e){db.exec('ROLLBACK');throw e;}
}
export function streakCollect(db,uid,body){
 if(!Number.isInteger(body.id))fail(400,'Invalid Lucky Streak cycle id');response(db,uid,body.id);
 if(body.win!==undefined)fail(400,'Lucky Streak collect does not accept a client win');
 const o=response(db,uid,body.id);if(o.pending&&o.progress<o.result.nativeReplies.length-1)fail(409,'Consume all Lucky Streak steps first');
 db.prepare('UPDATE streak_cycles SET pending=0 WHERE user_id=? AND spin_id=?').run(uid,body.id);return response(db,uid,body.id);
}
export function streakProgress(db,uid,body){
 if(!Number.isInteger(body.id)||!Number.isInteger(body.step))fail(400,'Invalid Lucky Streak progress');
 if(body.win!==undefined)fail(400,'Lucky Streak progress does not accept client wins');
 const o=response(db,uid,body.id),last=o.result.nativeReplies.length-1;
 if(body.step<1||body.step>last)fail(400,'Lucky Streak progress out of range');
 if(body.step>o.progress+1)fail(409,'Lucky Streak steps must be consumed in order');
 // Repeating an acknowledged step returns the same committed result; no credit.
 db.prepare('UPDATE streak_cycles SET progress=MAX(progress,?),pending=CASE WHEN ?=? THEN 0 ELSE pending END WHERE user_id=? AND spin_id=?').run(body.step,body.step,last,uid,body.id);
 return response(db,uid,body.id);
}

export function streakLast(db,uid){const rows=db.prepare('SELECT result_json FROM sim_spins WHERE user_id=? AND game_id=? ORDER BY id DESC LIMIT 20').all(uid,STREAK);for(const row of rows){let r;try{r=JSON.parse(row.result_json);}catch{continue;}const p=Array.isArray(r?.nativeReplies)&&r.nativeReplies.length?r.nativeReplies.at(-1)?.payload:null;if(p)return structuredClone(p.data??p);}return null;}
