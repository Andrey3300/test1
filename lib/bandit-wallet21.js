// Isolated virtual tokens only. The complete Le Bandit round
// (all base cascades, Rainbow activations, triggered/purchased/retriggered/upgraded
// free spins, and 10,000x cap) is committed atomically once; win_presentation_complete
// transitions pending=1 -> 0 without extra debit/credit.
import { BANDIT, banditStake, banditDraw } from './bandit21.js';
import { banditCash as cash } from './bandit-rules21.js';
import { fairRng } from './engines.js';
import { ensureSpinSeedSchema, recordSpinSeed } from './spin-seeds.js';

export { BANDIT } from './bandit21.js';

export function banditSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS bandit_cycles(
      user_id INTEGER NOT NULL,
      request_id TEXT NOT NULL,
      spin_id INTEGER NOT NULL UNIQUE,
      stake_json TEXT NOT NULL,
      round_id TEXT NOT NULL,
      pending INTEGER NOT NULL,
      PRIMARY KEY(user_id, request_id)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS bandit_one_pending ON bandit_cycles(user_id) WHERE pending=1;
  `);
}

function fail(status, message) {
  throw Object.assign(Error(message), { status });
}

function response(db, uid, id) {
  const row = db.prepare('SELECT * FROM sim_spins WHERE id=? AND user_id=? AND game_id=?').get(id, uid, BANDIT);
  const c = db.prepare('SELECT * FROM bandit_cycles WHERE user_id=? AND spin_id=?').get(uid, id);
  if (!row || !c) fail(404, 'Le Bandit round not found');
  const a = db.prepare('SELECT * FROM sim_accounts WHERE user_id=?').get(uid);
  const result = JSON.parse(row.result_json);
  const stake = JSON.parse(c.stake_json);
  return {
    id: row.id,
    roundId: c.round_id,
    tokens: a.tokens,
    balance: a.tokens,
    balanceCents: Math.round(a.tokens * 100),
    nonce: a.nonce,
    bet: row.bet,
    win: row.win,
    result,
    stake,
    pending: !!c.pending,
  };
}

export function banditResume(db, uid) {
  const c = db.prepare('SELECT spin_id FROM bandit_cycles WHERE user_id=? AND pending=1').get(uid);
  return c ? response(db, uid, c.spin_id) : null;
}

export function banditLast(db, uid) {
  const rows = db
    .prepare('SELECT result_json FROM sim_spins WHERE user_id=? AND game_id=? ORDER BY id DESC LIMIT 20')
    .all(uid, BANDIT);
  for (const r of rows) {
    let j;
    try { j = JSON.parse(r.result_json); } catch { continue; }
    if (Array.isArray(j?.rounds) && j.rounds.length) return j;
  }
  return null;
}

export function banditPaid(db, uid, body, seedFactory) {
  const key = body?.requestId;
  if (typeof key !== 'string' || !/^[A-Za-z0-9_-]{8,100}$/.test(key)) {
    fail(400, 'Le Bandit requires a stable requestId');
  }
  const s = banditStake(body);
  const stake = {
    betCents: s.betCents,
    totalCostCents: s.totalCostCents,
    bet: s.bet,
    totalCost: s.totalCost,
    buyBonus: s.buyBonus,
    multiplier: s.multiplier,
  };

  ensureSpinSeedSchema(db);
  db.exec('BEGIN IMMEDIATE');
  try {
    const old = db.prepare('SELECT * FROM bandit_cycles WHERE user_id=? AND request_id=?').get(uid, key);
    if (old) {
      if (old.stake_json !== JSON.stringify(stake)) {
        fail(409, 'Le Bandit requestId has different stake');
      }
      db.exec('COMMIT');
      return response(db, uid, old.spin_id);
    }
    if (banditResume(db, uid)) fail(409, 'Complete the pending Le Bandit round first');

    const a = db.prepare('SELECT * FROM sim_accounts WHERE user_id=?').get(uid);
    const balCents = Math.round((a?.tokens || 0) * 100);
    if (!a || balCents < s.totalCostCents) fail(409, 'Insufficient Le Bandit test tokens');

    const nonce = a.nonce + 1;
    const roundId = String(1309000000000n + BigInt(uid) * 10000000n + BigInt(nonce));
    const derivedSeed = seedFactory();
    const result = banditDraw(fairRng(derivedSeed, 'bandit-v1', 0), stake);

    const newBalCents = balCents - s.totalCostCents + result.totalWinCents;
    const tokens = cash(newBalCents);
    const isWfwpc = result.roundStatus === 'wfwpc';

    db.prepare('UPDATE sim_accounts SET tokens=?, nonce=? WHERE user_id=?').run(tokens, nonce, uid);
    const row = db
      .prepare(
        'INSERT INTO sim_spins(user_id,game_id,bet,win,nonce,feature,model_grade,result_json,created_at) VALUES(?,?,?,?,?,?,?,?,?)'
      )
      .run(
        uid,
        BANDIT,
        s.totalCost,
        result.totalWin,
        nonce,
        result.fs ? 1 : 0,
        'approx',
        JSON.stringify(result),
        Date.now()
      );
    const id = Number(row.lastInsertRowid);

    db.prepare(
      'INSERT INTO bandit_cycles(user_id,request_id,spin_id,stake_json,round_id,pending) VALUES(?,?,?,?,?,?)'
    ).run(uid, key, id, JSON.stringify(stake), roundId, isWfwpc ? 1 : 0);
    recordSpinSeed(db, { spinId: id, userId: uid, gameId: BANDIT, nonce, tag: 'bandit-v1', derivedSeed, stake, bet: s.totalCost, options: {} });

    db.prepare('INSERT OR IGNORE INTO games(id,plays) VALUES(?,0)').run(BANDIT);
    db.prepare('UPDATE games SET plays=plays+1 WHERE id=?').run(BANDIT);
    db.exec('COMMIT');
    return response(db, uid, id);
  } catch (e) {
    if (db.isTransaction) db.exec('ROLLBACK');
    throw e;
  }
}

export function banditFinish(db, uid, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || body.win !== undefined) {
    fail(400, 'Invalid Le Bandit finish request');
  }
  const hasId = Number.isInteger(body.id);
  const hasRoundId = typeof body.roundId === 'string' && /^\d{1,30}$/.test(body.roundId);
  if (!hasId && !hasRoundId) fail(400, 'Invalid Le Bandit round identifier');

  const c = hasId
    ? db.prepare('SELECT * FROM bandit_cycles WHERE user_id=? AND spin_id=?').get(uid, body.id)
    : db.prepare('SELECT * FROM bandit_cycles WHERE user_id=? AND round_id=?').get(uid, body.roundId);
  if (!c) fail(404, 'Le Bandit round not found');
  if (hasRoundId && String(c.round_id) !== String(body.roundId)) fail(409, 'Le Bandit roundId mismatch');

  db.prepare('UPDATE bandit_cycles SET pending=0 WHERE user_id=? AND spin_id=?').run(uid, c.spin_id);
  return response(db, uid, c.spin_id);
}
