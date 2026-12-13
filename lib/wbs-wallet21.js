// Isolated virtual tokens only. The complete Wild Bounty Showdown round
// (all cascades + any triggered/retriggered free spins) is committed atomically once;
// native steps reveal that precomputed sequence in order without extra debit/credit.
import { WBS, wbsStake, wbsDraw } from './wbs21.js';
import { wbsCash as cash } from './wbs-rules21.js';
import { fairRng } from './engines.js';
import { ensureSpinSeedSchema, recordSpinSeed } from './spin-seeds.js';

export { WBS } from './wbs21.js';

export function wbsSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS wbs_cycles(
      user_id INTEGER NOT NULL,
      request_id TEXT NOT NULL,
      spin_id INTEGER NOT NULL UNIQUE,
      stake_json TEXT NOT NULL,
      pending INTEGER NOT NULL,
      progress INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(user_id, request_id)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS wbs_one_pending ON wbs_cycles(user_id) WHERE pending=1;
  `);
}

function fail(status, message) {
  throw Object.assign(Error(message), { status });
}

function response(db, uid, id) {
  const row = db.prepare('SELECT * FROM sim_spins WHERE id=? AND user_id=? AND game_id=?').get(id, uid, WBS);
  const c = db.prepare('SELECT * FROM wbs_cycles WHERE user_id=? AND spin_id=?').get(uid, id);
  if (!row || !c) fail(404, 'Wild Bounty Showdown cycle not found');
  const a = db.prepare('SELECT * FROM sim_accounts WHERE user_id=?').get(uid);
  return {
    id: row.id,
    tokens: a.tokens,
    balance: a.tokens,
    nonce: a.nonce,
    bet: row.bet,
    win: row.win,
    result: JSON.parse(row.result_json),
    stake: JSON.parse(c.stake_json),
    pending: !!c.pending,
    progress: c.progress,
  };
}

export function wbsResume(db, uid) {
  const c = db.prepare('SELECT spin_id FROM wbs_cycles WHERE user_id=? AND pending=1').get(uid);
  return c ? response(db, uid, c.spin_id) : null;
}

export function wbsLast(db, uid) {
  const rows = db
    .prepare('SELECT result_json FROM sim_spins WHERE user_id=? AND game_id=? ORDER BY id DESC LIMIT 20')
    .all(uid, WBS);
  for (const r of rows) {
    let j;
    try { j = JSON.parse(r.result_json); } catch { continue; }
    if (Array.isArray(j?.nativeReplies) && j.nativeReplies.length) return j;
  }
  return null;
}

export function wbsPaid(db, uid, body, seedFactory) {
  const s = wbsStake(body);
  const stake = { coin: s.coin, level: s.level, bet: s.bet };
  const key = body.requestId;
  if (typeof key !== 'string' || !/^[A-Za-z0-9_-]{8,100}$/.test(key)) {
    fail(400, 'Wild Bounty Showdown requires a stable requestId');
  }

  ensureSpinSeedSchema(db);
  db.exec('BEGIN IMMEDIATE');
  try {
    const old = db.prepare('SELECT * FROM wbs_cycles WHERE user_id=? AND request_id=?').get(uid, key);
    if (old) {
      if (old.stake_json !== JSON.stringify(stake)) {
        fail(409, 'Wild Bounty Showdown requestId has different stake');
      }
      db.exec('COMMIT');
      return response(db, uid, old.spin_id);
    }
    if (wbsResume(db, uid)) fail(409, 'Complete the pending Wild Bounty Showdown cycle first');
    const a = db.prepare('SELECT * FROM sim_accounts WHERE user_id=?').get(uid);
    if (!a || a.tokens < stake.bet) fail(409, 'Insufficient Wild Bounty Showdown test tokens');

    const nonce = a.nonce + 1;
    const roundId = String(9000000000000000000n + BigInt(uid) * 1000000000n + BigInt(nonce) * 100n);
    const derivedSeed = seedFactory();
    const result = wbsDraw(fairRng(derivedSeed, 'wbs-v1', 0), stake, {
      roundId,
    });

    let display = Math.round((a.tokens - stake.bet) * 100);
    result.nativeReplies.forEach((r, i) => {
      r.fields[12] = cash(i ? display : Math.round(a.tokens * 100));
      r.fields[13] = cash(display);
      display += Math.round((r.fields[17] || 0) * 100);
      r.fields[14] = cash(display);
    });

    const tokens = cash(Math.round(a.tokens * 100) - s.betCents + Math.round(result.totalWin * 100));
    if (tokens !== cash(display)) throw Error('Wild Bounty Showdown display/ledger mismatch');

    db.prepare('UPDATE sim_accounts SET tokens=?, nonce=? WHERE user_id=?').run(tokens, nonce, uid);
    const row = db
      .prepare(
        'INSERT INTO sim_spins(user_id,game_id,bet,win,nonce,feature,model_grade,result_json,created_at) VALUES(?,?,?,?,?,?,?,?,?)'
      )
      .run(uid, WBS, stake.bet, result.totalWin, nonce, result.fs ? 1 : 0, 'approx', JSON.stringify(result), Date.now());
    const id = Number(row.lastInsertRowid);

    db.prepare('INSERT INTO wbs_cycles(user_id,request_id,spin_id,stake_json,pending) VALUES(?,?,?,?,?)').run(
      uid,
      key,
      id,
      JSON.stringify(stake),
      result.nativeReplies.length > 1 ? 1 : 0
    );
    recordSpinSeed(db, { spinId: id, userId: uid, gameId: WBS, nonce, tag: 'wbs-v1', derivedSeed, stake, bet: stake.bet, options: { roundId } });
    db.prepare('INSERT OR IGNORE INTO games(id,plays) VALUES(?,0)').run(WBS);
    db.prepare('UPDATE games SET plays=plays+1 WHERE id=?').run(WBS);
    db.exec('COMMIT');
    return response(db, uid, id);
  } catch (e) {
    if (db.isTransaction) db.exec('ROLLBACK');
    throw e;
  }
}

export function wbsProgress(db, uid, body) {
  if (!Number.isInteger(body.id) || !Number.isInteger(body.step) || body.win !== undefined) {
    fail(400, 'Invalid Wild Bounty Showdown progress');
  }
  const o = response(db, uid, body.id);
  const last = o.result.nativeReplies.length - 1;
  if (body.step < 1 || body.step > last) fail(400, 'Wild Bounty Showdown step out of range');
  if (body.step > o.progress + 1) fail(409, 'Consume Wild Bounty Showdown steps in order');
  db.prepare(
    'UPDATE wbs_cycles SET progress=MAX(progress,?),pending=CASE WHEN ?=? THEN 0 ELSE pending END WHERE user_id=? AND spin_id=?'
  ).run(body.step, body.step, last, uid, body.id);
  return response(db, uid, body.id);
}

export function wbsCollect(db, uid, body) {
  if (!Number.isInteger(body.id) || body.win !== undefined) {
    fail(400, 'Invalid Wild Bounty Showdown finish');
  }
  const o = response(db, uid, body.id);
  if (o.progress < o.result.nativeReplies.length - 1) {
    fail(409, 'Consume all Wild Bounty Showdown steps first');
  }
  db.prepare('UPDATE wbs_cycles SET pending=0 WHERE user_id=? AND spin_id=?').run(uid, body.id);
  return response(db, uid, body.id);
}
