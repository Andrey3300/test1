// Isolated virtual tokens only. The complete Fortune Ox round (including all
// respin steps) is committed atomically once; native steps reveal that result
// in order without extra debit/credit or client money input.
import { OX, oxStake, oxDraw, oxCash as cash } from './ox21.js';
import { fairRng } from './engines.js';
import { ensureSpinSeedSchema, recordSpinSeed } from './spin-seeds.js';

export { OX } from './ox21.js';

export function oxSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS ox_cycles(
      user_id INTEGER NOT NULL,
      request_id TEXT NOT NULL,
      spin_id INTEGER NOT NULL UNIQUE,
      stake_json TEXT NOT NULL,
      pending INTEGER NOT NULL,
      progress INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(user_id, request_id)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS ox_one_pending ON ox_cycles(user_id) WHERE pending=1;
  `);
}

function fail(status, message) {
  throw Object.assign(Error(message), { status });
}

function response(db, uid, id) {
  const row = db.prepare('SELECT * FROM sim_spins WHERE id=? AND user_id=? AND game_id=?').get(id, uid, OX);
  const c = db.prepare('SELECT * FROM ox_cycles WHERE user_id=? AND spin_id=?').get(uid, id);
  if (!row || !c) fail(404, 'Ox cycle not found');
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

export function oxResume(db, uid) {
  const c = db.prepare('SELECT spin_id FROM ox_cycles WHERE user_id=? AND pending=1').get(uid);
  return c ? response(db, uid, c.spin_id) : null;
}

export function oxLast(db, uid) {
  const rows = db.prepare('SELECT result_json FROM sim_spins WHERE user_id=? AND game_id=? ORDER BY id DESC LIMIT 20').all(uid, OX);
  for (const r of rows) {
    let j;
    try { j = JSON.parse(r.result_json); } catch { continue; }
    if (Array.isArray(j?.nativeReplies) && j.nativeReplies.length) return j;
  }
  return null;
}

export function oxPaid(db, uid, body, seedFactory) {
  const stake = oxStake(body);
  const key = body.requestId;
  if (typeof key !== 'string' || !/^[A-Za-z0-9_-]{8,100}$/.test(key)) {
    fail(400, 'Ox requires a stable requestId');
  }

  ensureSpinSeedSchema(db);
  db.exec('BEGIN IMMEDIATE');
  try {
    const old = db.prepare('SELECT * FROM ox_cycles WHERE user_id=? AND request_id=?').get(uid, key);
    if (old) {
      if (old.stake_json !== JSON.stringify(stake)) {
        fail(409, 'Ox requestId has different stake');
      }
      db.exec('COMMIT');
      return response(db, uid, old.spin_id);
    }
    if (oxResume(db, uid)) fail(409, 'Complete the pending Ox cycle first');
    const a = db.prepare('SELECT * FROM sim_accounts WHERE user_id=?').get(uid);
    if (!a || a.tokens < stake.bet) fail(409, 'Insufficient Ox test tokens');

    const last = oxLast(db, uid);
    const nonce = a.nonce + 1;
    const wildCounter = last?.wildCounterEnd || 0;
    const roundId = String(9000000000000000000n + BigInt(uid) * 1000000000n + BigInt(nonce) * 10n);
    const derivedSeed = seedFactory();
    const result = oxDraw(fairRng(derivedSeed, 'ox-v1', 0), stake, {
      wildCounter,
      roundId,
    });

    let display = cash(a.tokens - stake.bet);
    result.nativeReplies.forEach((r, i) => {
      r.fields[12] = i ? display : a.tokens;
      r.fields[13] = display;
      display = cash(display + (r.fields[17] || 0));
      r.fields[14] = display;
    });

    const tokens = cash(a.tokens - stake.bet + result.totalWin);
    if (tokens !== display) throw Error('Ox display/ledger mismatch');

    db.prepare('UPDATE sim_accounts SET tokens=?, nonce=? WHERE user_id=?').run(tokens, nonce, uid);
    const row = db
      .prepare(
        'INSERT INTO sim_spins(user_id,game_id,bet,win,nonce,feature,model_grade,result_json,created_at) VALUES(?,?,?,?,?,?,?,?,?)'
      )
      .run(uid, OX, stake.bet, result.totalWin, nonce, result.feature === 'respin' ? 1 : 0, 'approx', JSON.stringify(result), Date.now());
    const id = Number(row.lastInsertRowid);

    db.prepare('INSERT INTO ox_cycles(user_id,request_id,spin_id,stake_json,pending) VALUES(?,?,?,?,?)').run(
      uid,
      key,
      id,
      JSON.stringify(stake),
      result.nativeReplies.length > 1 ? 1 : 0
    );
    recordSpinSeed(db, { spinId: id, userId: uid, gameId: OX, nonce, tag: 'ox-v1', derivedSeed, stake, bet: stake.bet, options: { wildCounter, roundId } });
    db.prepare('INSERT OR IGNORE INTO games(id,plays) VALUES(?,0)').run(OX);
    db.prepare('UPDATE games SET plays=plays+1 WHERE id=?').run(OX);
    db.exec('COMMIT');
    return response(db, uid, id);
  } catch (e) {
    if (db.isTransaction) db.exec('ROLLBACK');
    throw e;
  }
}

export function oxProgress(db, uid, body) {
  if (!Number.isInteger(body.id) || !Number.isInteger(body.step) || body.win !== undefined) {
    fail(400, 'Invalid Ox progress');
  }
  const o = response(db, uid, body.id);
  const last = o.result.nativeReplies.length - 1;
  if (body.step < 1 || body.step > last) fail(400, 'Ox step out of range');
  if (body.step > o.progress + 1) fail(409, 'Consume Ox steps in order');
  db.prepare(
    'UPDATE ox_cycles SET progress=MAX(progress,?),pending=CASE WHEN ?=? THEN 0 ELSE pending END WHERE user_id=? AND spin_id=?'
  ).run(body.step, body.step, last, uid, body.id);
  return response(db, uid, body.id);
}

export function oxCollect(db, uid, body) {
  if (!Number.isInteger(body.id) || body.win !== undefined) fail(400, 'Invalid Ox finish');
  const o = response(db, uid, body.id);
  if (o.progress < o.result.nativeReplies.length - 1) {
    fail(409, 'Consume all Ox steps first');
  }
  db.prepare('UPDATE ox_cycles SET pending=0 WHERE user_id=? AND spin_id=?').run(uid, body.id);
  return response(db, uid, body.id);
}
