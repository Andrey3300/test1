// Isolated virtual tokens only. The whole round is committed once; the client then
// reveals the committed result step by step without moving money.
import { RABBIT, rabbitStake, rabbitDraw } from './rabbit21.js';
import { rabbitCash as cash } from './rabbit-rules21.js';
import { fairRng } from './engines.js';
import { ensureSpinSeedSchema, recordSpinSeed } from './spin-seeds.js';
export { RABBIT } from './rabbit21.js';

export function rabbitSchema(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS rabbit_cycles(user_id INTEGER NOT NULL,request_id TEXT NOT NULL,spin_id INTEGER NOT NULL UNIQUE,stake_json TEXT NOT NULL,pending INTEGER NOT NULL,progress INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(user_id,request_id));CREATE UNIQUE INDEX IF NOT EXISTS rabbit_one_pending ON rabbit_cycles(user_id) WHERE pending=1;`);
}

function fail(status, message) { throw Object.assign(Error(message), { status }); }

function response(db, uid, id) {
  const row = db.prepare('SELECT * FROM sim_spins WHERE id=? AND user_id=? AND game_id=?').get(id, uid, RABBIT);
  const c = db.prepare('SELECT * FROM rabbit_cycles WHERE user_id=? AND spin_id=?').get(uid, id);
  if (!row || !c) fail(404, 'Rabbit cycle not found');
  const a = db.prepare('SELECT * FROM sim_accounts WHERE user_id=?').get(uid);
  return { id: row.id, tokens: a.tokens, balance: a.tokens, nonce: a.nonce, bet: row.bet, win: row.win, result: JSON.parse(row.result_json), stake: JSON.parse(c.stake_json), pending: !!c.pending, progress: c.progress };
}

export function rabbitResume(db, uid) {
  const c = db.prepare('SELECT spin_id FROM rabbit_cycles WHERE user_id=? AND pending=1').get(uid);
  return c ? response(db, uid, c.spin_id) : null;
}

export function rabbitLast(db, uid) {
  const rows = db.prepare('SELECT result_json FROM sim_spins WHERE user_id=? AND game_id=? ORDER BY id DESC LIMIT 20').all(uid, RABBIT);
  for (const r of rows) {
    let j;
    try { j = JSON.parse(r.result_json); } catch { continue; }
    if (Array.isArray(j?.rounds) && j.rounds.length) return j;
  }
  return null;
}

export function rabbitPaid(db, uid, body, seedFactory) {
  const stake = rabbitStake(body), key = body.requestId;
  if (typeof key !== 'string' || !/^[A-Za-z0-9_-]{8,100}$/.test(key)) fail(400, 'Rabbit requires a stable requestId');
  ensureSpinSeedSchema(db);
  db.exec('BEGIN IMMEDIATE');
  try {
    const old = db.prepare('SELECT * FROM rabbit_cycles WHERE user_id=? AND request_id=?').get(uid, key);
    if (old) {
      if (old.stake_json !== JSON.stringify(stake)) fail(409, 'Rabbit requestId has a different stake');
      db.exec('COMMIT');
      return response(db, uid, old.spin_id);
    }
    if (rabbitResume(db, uid)) fail(409, 'Complete the pending Rabbit cycle first');
    const a = db.prepare('SELECT * FROM sim_accounts WHERE user_id=?').get(uid);
    if (!a || a.tokens < stake.bet) fail(409, 'Insufficient Rabbit test tokens');
    const nonce = a.nonce + 1;
    const roundId = String(9000000000000000000n + BigInt(uid) * 1000000000n + BigInt(nonce) * 10n);
    const derivedSeed = seedFactory();
    const result = rabbitDraw(fairRng(derivedSeed, 'rabbit-v1', 0), stake, {
      roundId,
    });
    const tokens = cash(a.tokens - stake.bet + result.totalWin);
    db.prepare('UPDATE sim_accounts SET tokens=?,nonce=? WHERE user_id=?').run(tokens, nonce, uid);
    const row = db.prepare('INSERT INTO sim_spins(user_id,game_id,bet,win,nonce,feature,model_grade,result_json,created_at) VALUES(?,?,?,?,?,?,?,?,?)')
      .run(uid, RABBIT, stake.bet, result.totalWin, nonce, result.fs ? 1 : 0, result.modelGrade, JSON.stringify(result), Date.now());
    const id = Number(row.lastInsertRowid);
    const steps = result.rounds ? result.rounds.length : 1;
    db.prepare('INSERT INTO rabbit_cycles(user_id,request_id,spin_id,stake_json,pending) VALUES(?,?,?,?,?)')
      .run(uid, key, id, JSON.stringify(stake), steps > 1 ? 1 : 0);
    recordSpinSeed(db, { spinId: id, userId: uid, gameId: RABBIT, nonce, tag: 'rabbit-v1', derivedSeed, stake, bet: stake.bet, options: { roundId } });
    db.prepare('INSERT OR IGNORE INTO games(id,plays) VALUES(?,0)').run(RABBIT);
    db.prepare('UPDATE games SET plays=plays+1 WHERE id=?').run(RABBIT);
    db.exec('COMMIT');
    return response(db, uid, id);
  } catch (e) { if (db.isTransaction) db.exec('ROLLBACK'); throw e; }
}

export function rabbitProgress(db, uid, body) {
  if (!Number.isInteger(body.id) || !Number.isInteger(body.step) || body.win !== undefined) fail(400, 'Invalid Rabbit progress');
  const o = response(db, uid, body.id), last = (o.result.rounds ? o.result.rounds.length : 1) - 1;
  if (body.step < 1 || body.step > last) fail(400, 'Rabbit step out of range');
  if (body.step > o.progress + 1) fail(409, 'Consume Rabbit steps in order');
  db.prepare('UPDATE rabbit_cycles SET progress=MAX(progress,?),pending=CASE WHEN ?=? THEN 0 ELSE pending END WHERE user_id=? AND spin_id=?')
    .run(body.step, body.step, last, uid, body.id);
  return response(db, uid, body.id);
}

export function rabbitCollect(db, uid, body) {
  if (!Number.isInteger(body.id) || body.win !== undefined) fail(400, 'Invalid Rabbit finish');
  const o = response(db, uid, body.id), last = (o.result.rounds ? o.result.rounds.length : 1) - 1;
  if (o.progress < last) fail(409, 'Consume all Rabbit steps first');
  db.prepare('UPDATE rabbit_cycles SET pending=0 WHERE user_id=? AND spin_id=?').run(uid, body.id);
  return response(db, uid, body.id);
}
