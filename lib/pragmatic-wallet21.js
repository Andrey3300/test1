/* Authoritative server wallet & idempotent cycle ledger for the 8 generic
   Pragmatic Play games. Enforces per-requestId idempotency, single-pending
   cycle per user/game, server-only settle, and reload recovery. */
import crypto from 'node:crypto';
import { normRounds } from './protocol21.js';
import { simAccount } from './db.js';
import { ensureSpinSeedSchema, recordSpinSeed } from './spin-seeds.js';

export const PRAGMATIC_GAMES = new Set([
  '03-gates-olympus-1000',
  '04-gates-olympus',
  '05-sugar-rush-1000',
  '06-big-bass-splash',
  '08-gates-super-scatter',
  '09-sweet-bonanza-1000',
  '10-big-bass-bonanza',
  '12-zeus-vs-hades',
]);

const round2 = x => Math.round((Number(x) + Number.EPSILON) * 100) / 100;
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const validRequestId = v => typeof v === 'string' && /^[A-Za-z0-9_-]{8,100}$/.test(v);
const readAccount = (db, uid) => db.prepare('SELECT user_id, tokens, nonce FROM sim_accounts WHERE user_id = ?').get(uid) || simAccount(uid);

export function pragmaticSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS pragmatic_cycles (
      user_id INTEGER NOT NULL,
      game_id TEXT NOT NULL,
      request_id TEXT NOT NULL,
      spin_id INTEGER NOT NULL UNIQUE,
      stake_json TEXT NOT NULL,
      pending INTEGER NOT NULL,
      progress INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, request_id)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS pragmatic_one_pending
      ON pragmatic_cycles(user_id, game_id) WHERE pending = 1;
  `);
}

function buildResponse(db, uid, spinId, user, mathGradeFn) {
  const row = db.prepare('SELECT * FROM sim_spins WHERE id = ? AND user_id = ?').get(spinId, uid);
  if (!row) fail(404, 'Spin not found');
  const a = readAccount(db, uid);
  const cycle = db.prepare('SELECT stake_json, pending, progress FROM pragmatic_cycles WHERE spin_id = ? AND user_id = ?').get(spinId, uid);
  const u = user || db.prepare('SELECT seed_hash, client_seed FROM users WHERE id = ?').get(uid) || {};
  const result = JSON.parse(row.result_json);
  const stake = cycle ? JSON.parse(cycle.stake_json) : null;
  const bought = !!(stake && stake.buy);
  return {
    id: row.id,
    balance: a.tokens,
    tokens: a.tokens,
    bet: row.bet,
    win: row.win,
    k: row.bet > 0 ? row.win / row.bet : 1,
    fs: !!result.fs,
    buy: bought,
    nonce: row.nonce,
    seedHash: u.seed_hash,
    clientSeed: u.client_seed,
    result,
    rounds: normRounds(result),
    pending: cycle ? !!cycle.pending : false,
    progress: cycle ? cycle.progress : 0,
    stake,
    replay: {
      bet: row.bet,
      win: row.win,
      fs: !!result.fs,
      buy: bought,
      grade: row.model_grade || (mathGradeFn ? mathGradeFn({ id: row.game_id }) : undefined),
    },
  };
}

export function pragmaticResume(db, uid, gameId) {
  const c = db.prepare('SELECT spin_id FROM pragmatic_cycles WHERE user_id = ? AND game_id = ? AND pending = 1').get(uid, gameId);
  return c ? buildResponse(db, uid, c.spin_id) : null;
}

export function pragmaticPaid(db, u, game, body, { fairRng, engine21Spin, bonus21Options, mathGrade }) {
  // Legacy step-by-step FS retrieval used by older HTTP regression scripts.
  if (body.fs) {
    const sess = db.prepare('SELECT * FROM fs_sessions WHERE user_id = ?').get(u.id);
    if (!sess || sess.game_id !== game.id) fail(409, 'Нет активной бонусной сессии для этой игры.');
  const account = readAccount(db, u.id);
  let rounds = [];
    try { rounds = JSON.parse(sess.rounds_json) || []; } catch {}
    const fsTotal = Number(sess.fs_total) || 0;
    const n = Number(body.fsIndex) || Number(sess.fs_index) || 1;
    if (!(n >= 1) || n > fsTotal || !rounds[n]) {
      db.prepare('DELETE FROM fs_sessions WHERE user_id = ?').run(u.id);
      return { balance: account.tokens, tokens: account.tokens, bet: 0, win: 0, fs: true, done: true, fsTotal, rounds: [] };
    }
    const round = rounds[n];
    const cum = round2(Number(sess.base_win) + rounds.slice(1, n + 1).reduce((s, r) => s + (Number(r.win) || 0), 0));
    db.prepare('UPDATE fs_sessions SET fs_index = ? WHERE user_id = ?').run(n + 1, u.id);
    return { balance: account.tokens, tokens: account.tokens, bet: 0, win: 0, fs: true, fsIndex: n, fsTotal, total: cum, round, rounds: [round], done: false, nonce: account.nonce };
  }

  const bet = round2(Number(body.bet));
  const bought = Number(body.buy) > 0 || Number(body.purchase) > 0;
  if (!(bet >= 0.1) || bet > (bought ? 1000000 : 1000)) {
    fail(400, bought ? 'Стоимость покупки должна быть до 1 000 000 жетонов.' : 'Ставка должна быть от 0,1 до 1000 жетонов.');
  }

  let purchase;
  try {
    purchase = bonus21Options(game.id, bet, bought, body.purchaseType ?? 0, body.ante ?? false, body.ind);
  } catch {
    fail(400, 'Неизвестный вариант ставки или покупки бонуса.');
  }

  const hasClientReqId = body.requestId != null;
  if (hasClientReqId && !validRequestId(body.requestId)) {
    fail(400, 'Invalid requestId');
  }
  const reqId = hasClientReqId ? body.requestId : 'srv_' + crypto.randomUUID().replaceAll('-', '');
  const stakeSpec = {
    bet,
    buy: bought ? 1 : 0,
    purchaseType: bought ? Number(body.purchaseType ?? 0) : 0,
    ante: !!body.ante,
    ...(body.ind != null ? { ind: Number(body.ind) } : {}),
  };
  const stakeJson = JSON.stringify(stakeSpec);

  ensureSpinSeedSchema(db);
  db.exec('BEGIN IMMEDIATE');
  try {
    if (hasClientReqId) {
      const existing = db.prepare('SELECT game_id, spin_id, stake_json FROM pragmatic_cycles WHERE user_id = ? AND request_id = ?').get(u.id, reqId);
      if (existing) {
        if (existing.game_id !== game.id || existing.stake_json !== stakeJson) {
          fail(409, 'requestId belongs to a different spin');
        }
        db.exec('COMMIT');
        return buildResponse(db, u.id, existing.spin_id, u, mathGrade);
      }
      const open = db.prepare('SELECT spin_id FROM pragmatic_cycles WHERE user_id = ? AND game_id = ? AND pending = 1').get(u.id, game.id);
      if (open) {
        fail(409, 'Complete the pending game cycle first');
      }
    }

    const account = readAccount(db, u.id);
    if (account.tokens < bet) {
      fail(409, 'Не хватает жетонов. Сбрось баланс в кабинете.');
    }

    const nonce = account.nonce + 1;
    const rng = fairRng(u.server_seed, u.client_seed, nonce);
    let result;
    try {
      result = engine21Spin(game.id, rng, purchase.stake, purchase.options);
    } catch (err) {
      console.error('sim spin failed', game.id, err);
      fail(500, 'Не удалось рассчитать спин.');
    }

    const win = round2(Math.max(0, Number(result.totalWin) || 0));
    const tokens = round2(account.tokens - bet + win);
    const now = Date.now();
    const rounds = normRounds(result);
    const needsCollect = hasClientReqId && !!(result.fs || rounds.length > 1 || win > 0);

    db.prepare('UPDATE sim_accounts SET tokens = ?, nonce = ? WHERE user_id = ?').run(tokens, nonce, u.id);
    const row = db.prepare('INSERT INTO sim_spins (user_id, game_id, bet, win, nonce, feature, model_grade, result_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(u.id, game.id, bet, win, nonce, result.fs ? 1 : 0, result.modelGrade || mathGrade(game), JSON.stringify(result), now);
    const spinId = Number(row.lastInsertRowid);

    if (result.fs && Number(result.fs.played ?? result.fs.awarded ?? 0) > 0) {
      const baseWin = round2(Number(rounds[0]?.win) || 0);
      const fsTotal = Number(result.fs.played ?? result.fs.awarded ?? 0);
      db.prepare('INSERT OR REPLACE INTO fs_sessions (user_id, game_id, bet, spin_id, rounds_json, fs_total, fs_index, base_win, total_win, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(u.id, game.id, bet, spinId, JSON.stringify(rounds), fsTotal, 1, baseWin, win, now);
    } else {
      db.prepare('DELETE FROM fs_sessions WHERE user_id = ?').run(u.id);
    }

    db.prepare('INSERT OR IGNORE INTO games (id, plays) VALUES (?, 0)').run(game.id);
    db.prepare('UPDATE games SET plays = plays + 1 WHERE id = ?').run(game.id);
    db.prepare('INSERT INTO pragmatic_cycles (user_id, game_id, request_id, spin_id, stake_json, pending) VALUES (?, ?, ?, ?, ?, ?)')
      .run(u.id, game.id, reqId, spinId, stakeJson, needsCollect ? 1 : 0);
    recordSpinSeed(db, {
      spinId,
      userId: u.id,
      gameId: game.id,
      nonce,
      serverSeed: u.server_seed,
      clientSeed: u.client_seed,
      stake: purchase.stake,
      bet,
      options: purchase.options,
    });

    db.exec('COMMIT');
    return buildResponse(db, u.id, spinId, u, mathGrade);
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }
}

export function pragmaticSettle(db, uid, body) {
  const spinId = body && body.id != null ? Number(body.id) : null;
  if (spinId != null && (!Number.isSafeInteger(spinId) || spinId <= 0)) {
    fail(400, 'Invalid spin id');
  }
  const clientWin = body && body.win != null ? round2(Number(body.win)) : NaN;
  let serverWin = null;
  if (spinId != null) {
    const row = db.prepare('SELECT win, user_id FROM sim_spins WHERE id = ?').get(spinId);
    if (!row || row.user_id !== uid) fail(404, 'Spin not found');
    serverWin = round2(Number(row.win) || 0);
    if (Number.isFinite(clientWin) && Math.abs(clientWin - serverWin) > 0.011) {
      console.log('settle win mismatch', { spinId, clientWin, serverWin });
    }
    db.prepare('UPDATE pragmatic_cycles SET pending = 0 WHERE user_id = ? AND spin_id = ?').run(uid, spinId);
  }
  const account = readAccount(db, uid);
  return {
    balance: account.tokens,
    tokens: account.tokens,
    nonce: account.nonce,
    id: spinId,
    win: serverWin,
    settled: true,
    pending: false,
  };
}
