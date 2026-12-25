import crypto from 'node:crypto';
import { ensureSpinSeedSchema, recordSpinSeed } from './spin-seeds.js';
import { fairRng } from './engines.js';
import {
  AVIATOR23_COUNTDOWN_MS,
  AVIATOR23_ID,
  AVIATOR23_MAX_BET,
  AVIATOR23_MAX_TARGET,
  AVIATOR23_MIN_BET,
  AVIATOR23_MIN_TARGET,
  AVIATOR23_MODEL_ASSUMPTIONS,
  AVIATOR23_SEED_TAG,
  aviatorCrashElapsedMs,
  aviatorCrashPoint,
  aviatorMultiplierForElapsed,
  aviatorTargetElapsedMs,
  aviatorPayout,
  aviatorRound2,
  aviatorValidateTarget,
} from './aviator-model23.js';

const toStatusError = (status, code, message, extra = {}) => Object.assign(new Error(message), { status, code, ...extra });

export function ensureAviatorSchema(db) {
  if (!db) return;
  ensureSpinSeedSchema(db);
  db.exec(`
    CREATE TABLE IF NOT EXISTS aviator_rounds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      request_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'betting',
      nonce INTEGER NOT NULL,
      start_at INTEGER NOT NULL,
      crash_point REAL NOT NULL,
      crash_at INTEGER NOT NULL,
      bet_total REAL NOT NULL DEFAULT 0,
      win_total REAL NOT NULL DEFAULT 0,
      result_json TEXT,
      spin_id INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      settled_at INTEGER,
      UNIQUE(user_id, request_id)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_aviator_active_user
      ON aviator_rounds(user_id) WHERE status IN ('betting', 'flying');
    CREATE INDEX IF NOT EXISTS idx_aviator_rounds_user_created
      ON aviator_rounds(user_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS aviator_bets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      round_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      slot INTEGER NOT NULL,
      request_id TEXT NOT NULL,
      bet REAL NOT NULL,
      auto_target REAL,
      status TEXT NOT NULL DEFAULT 'active',
      settle_type TEXT,
      elapsed_ms INTEGER,
      collected_at REAL,
      win REAL NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      UNIQUE(round_id, slot),
      UNIQUE(user_id, request_id)
    );
    CREATE INDEX IF NOT EXISTS idx_aviator_bets_round ON aviator_bets(round_id, id);
    CREATE INDEX IF NOT EXISTS idx_aviator_bets_user ON aviator_bets(user_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS aviator_queued_bets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      source_round_id INTEGER NOT NULL,
      next_round_id INTEGER,
      slot INTEGER NOT NULL,
      request_id TEXT NOT NULL,
      bet REAL NOT NULL,
      auto_target REAL,
      status TEXT NOT NULL DEFAULT 'queued',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      UNIQUE(user_id, request_id)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_aviator_queued_slot
      ON aviator_queued_bets(source_round_id, slot) WHERE status = 'queued';
    CREATE INDEX IF NOT EXISTS idx_aviator_queued_user ON aviator_queued_bets(user_id, status, source_round_id);
  `);
}

function withTransaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }
}

function accountRow(db, userId) {
  db.prepare('INSERT OR IGNORE INTO sim_accounts (user_id, tokens, nonce) VALUES (?, 0, 0)').run(userId);
  return db.prepare('SELECT user_id, tokens, nonce FROM sim_accounts WHERE user_id = ?').get(userId);
}

function tokensFor(db, userId) {
  return aviatorRound2(accountRow(db, userId).tokens);
}

function requestIdFrom(body) {
  const value = String(body.requestId || '').trim();
  if (!value || value.length > 120) throw toStatusError(400, 'BAD_REQUEST_ID', 'A unique Aviator request ID is required.');
  return value;
}

function parseBet(body, requestId) {
  const bet = Number(body.bet);
  if (!Number.isFinite(bet) || bet < AVIATOR23_MIN_BET || bet > AVIATOR23_MAX_BET || Math.abs(Math.round(bet * 100) - bet * 100) > 1e-6) {
    throw toStatusError(400, 'BAD_BET', `Aviator bet must be between ${AVIATOR23_MIN_BET} and ${AVIATOR23_MAX_BET} virtual USD, with up to two decimal places.`);
  }
  const slot = Number(body.slot);
  if (!Number.isInteger(slot) || slot < 1 || slot > 2) throw toStatusError(400, 'BAD_SLOT', 'Choose Aviator slot 1 or 2.');
  const mode = String(body.mode || 'manual');
  if (!['manual', 'auto'].includes(mode)) throw toStatusError(400, 'BAD_MODE', 'Choose manual or automatic cashout.');
  let autoTarget = null;
  if (mode === 'auto') {
    autoTarget = aviatorValidateTarget(body.target);
    if (autoTarget == null || autoTarget > AVIATOR23_MAX_TARGET || autoTarget < AVIATOR23_MIN_TARGET) {
      throw toStatusError(400, 'BAD_TARGET', `Automatic cashout must be between ${AVIATOR23_MIN_TARGET.toFixed(2)}× and ${AVIATOR23_MAX_TARGET.toFixed(2)}×.`);
    }
  }
  return { requestId, bet: aviatorRound2(bet), slot, autoTarget };
}

function activeRoundRow(db, userId) {
  return db.prepare("SELECT * FROM aviator_rounds WHERE user_id = ? AND status IN ('betting', 'flying') ORDER BY id DESC LIMIT 1").get(userId) || null;
}

function roundRowById(db, userId, roundId) {
  const id = Number(roundId);
  if (!Number.isSafeInteger(id) || id < 1) throw toStatusError(400, 'BAD_ROUND_ID', 'A valid Aviator round ID is required.');
  return db.prepare('SELECT * FROM aviator_rounds WHERE id = ? AND user_id = ?').get(id, userId) || null;
}

function betRows(db, roundId) {
  return db.prepare('SELECT * FROM aviator_bets WHERE round_id = ? ORDER BY slot').all(roundId);
}

function publicBet(row) {
  return {
    id: Number(row.id),
    slot: Number(row.slot),
    bet: aviatorRound2(row.bet),
    autoTarget: row.auto_target == null ? null : Number(row.auto_target),
    status: String(row.status),
    settleType: row.settle_type || null,
    elapsedMs: row.elapsed_ms == null ? null : Number(row.elapsed_ms),
    collectedAt: row.collected_at == null ? null : Number(row.collected_at),
    win: aviatorRound2(row.win),
  };
}

function publicQueuedBet(row) {
  return {
    id: Number(row.id),
    sourceRoundId: Number(row.source_round_id),
    slot: Number(row.slot),
    bet: aviatorRound2(row.bet),
    autoTarget: row.auto_target == null ? null : Number(row.auto_target),
    status: String(row.status),
  };
}

function parseResult(row) {
  if (!row?.result_json) return null;
  try { return JSON.parse(row.result_json); }
  catch { throw toStatusError(500, 'CORRUPT_RESULT', 'Saved Aviator round result is invalid.'); }
}

function publicRound(db, row, now = Date.now()) {
  if (!row) return null;
  const result = parseResult(row);
  const status = String(row.status);
  const out = {
    roundId: Number(row.id),
    status,
    phase: status === 'betting' ? 'betting' : status === 'flying' ? 'flying' : status,
    startAt: Number(row.start_at),
    serverTime: Number(now),
    betTotal: aviatorRound2(row.bet_total),
    winTotal: aviatorRound2(row.win_total),
    bets: betRows(db, row.id).map(publicBet),
    queuedBets: db.prepare("SELECT * FROM aviator_queued_bets WHERE source_round_id = ? AND status = 'queued' ORDER BY slot").all(row.id).map(publicQueuedBet),
    tokens: tokensFor(db, row.user_id),
    nonce: Number(row.nonce),
    modelGrade: 'approx',
    modelAssumptions: AVIATOR23_MODEL_ASSUMPTIONS,
  };
  if (status === 'settled' && result) {
    out.crashPoint = Number(result.crashPoint);
    out.crash = Number(result.crashPoint);
    out.crashAt = Number(result.crashAt);
    out.result = result;
    out.spinId = row.spin_id == null ? null : Number(row.spin_id);
  }
  if (status === 'cancelled') out.cancelled = true;
  return out;
}

function updateBet(db, betId, { status, settleType = null, elapsedMs = null, collectedAt = null, win = 0 }, now) {
  db.prepare(`
    UPDATE aviator_bets
    SET status = ?, settle_type = ?, elapsed_ms = ?, collected_at = ?, win = ?, updated_at = ?
    WHERE id = ?
  `).run(status, settleType, elapsedMs, collectedAt, aviatorRound2(win), now, betId);
}

function credit(db, userId, amount) {
  const account = accountRow(db, userId);
  const tokens = aviatorRound2(account.tokens + amount);
  db.prepare('UPDATE sim_accounts SET tokens = ? WHERE user_id = ?').run(tokens, userId);
  return tokens;
}

function finalizeRound(db, user, row, now) {
  const allBets = betRows(db, row.id);
  const includedBets = allBets.filter(bet => bet.status !== 'cancelled');
  const result = {
    gameId: AVIATOR23_ID,
    modelGrade: 'approx',
    modelAssumptions: AVIATOR23_MODEL_ASSUMPTIONS,
    startAt: Number(row.start_at),
    crashAt: Number(row.crash_at),
    crashPoint: Number(row.crash_point),
    betTotal: aviatorRound2(row.bet_total),
    totalWin: aviatorRound2(row.win_total),
    bets: includedBets.map(publicBet),
  };
  const spin = db.prepare(`
    INSERT INTO sim_spins (user_id, game_id, bet, win, nonce, feature, model_grade, result_json, created_at)
    VALUES (?, ?, ?, ?, ?, 0, 'approx', ?, ?)
  `).run(user.id, AVIATOR23_ID, result.betTotal, result.totalWin, row.nonce, JSON.stringify(result), now);
  const spinId = Number(spin.lastInsertRowid);
  db.prepare('INSERT OR IGNORE INTO games (id, plays, enabled) VALUES (?, 0, 1)').run(AVIATOR23_ID);
  db.prepare('UPDATE games SET plays = plays + 1 WHERE id = ?').run(AVIATOR23_ID);
  const replayBets = includedBets.map(bet => ({
    slot: Number(bet.slot),
    bet: aviatorRound2(bet.bet),
    autoTarget: bet.auto_target == null ? null : Number(bet.auto_target),
    status: String(bet.status),
    settleType: bet.settle_type || null,
    elapsedMs: bet.elapsed_ms == null ? null : Number(bet.elapsed_ms),
    collectedAt: bet.collected_at == null ? null : Number(bet.collected_at),
    win: aviatorRound2(bet.win),
  }));
  recordSpinSeed(db, {
    spinId,
    userId: user.id,
    gameId: AVIATOR23_ID,
    nonce: row.nonce,
    tag: AVIATOR23_SEED_TAG,
    derivedSeed: crypto.createHmac('sha256', user.server_seed).update(`${AVIATOR23_SEED_TAG}:${user.client_seed}:${row.nonce}`).digest('hex'),
    serverSeed: user.server_seed,
    clientSeed: user.client_seed,
    stake: result.betTotal,
    bet: result.betTotal,
    options: { bets: replayBets, totalWin: result.totalWin },
  });
  db.prepare(`
    UPDATE aviator_rounds
    SET status = 'settled', result_json = ?, spin_id = ?, updated_at = ?, settled_at = ?
    WHERE id = ? AND status = 'flying'
  `).run(JSON.stringify(result), spinId, now, now, row.id);
  return result;
}

function advanceRound(db, user, row, now) {
  if (!row || !['betting', 'flying'].includes(row.status)) return row;
  if (row.status === 'betting') {
    if (now < Number(row.start_at)) return row;
    db.prepare("UPDATE aviator_rounds SET status = 'flying', updated_at = ? WHERE id = ? AND status = 'betting'").run(now, row.id);
    row = db.prepare('SELECT * FROM aviator_rounds WHERE id = ?').get(row.id);
  }

  let winTotal = aviatorRound2(row.win_total);
  const autoBets = db.prepare(`
    SELECT * FROM aviator_bets
    WHERE round_id = ? AND status = 'active' AND auto_target IS NOT NULL
    ORDER BY auto_target, slot
  `).all(row.id);
  for (const bet of autoBets) {
    const target = Number(bet.auto_target);
    const targetAt = Number(row.start_at) + aviatorTargetElapsedMs(target);
    if (targetAt > now || Number(row.crash_point) < target) continue;
    const win = aviatorPayout(bet.bet, target);
    updateBet(db, bet.id, { status: 'collected', settleType: 'auto', elapsedMs: targetAt - Number(row.start_at), collectedAt: target, win }, now);
    winTotal = aviatorRound2(winTotal + win);
    credit(db, user.id, win);
  }

  if (now >= Number(row.crash_at)) {
    const activeBets = db.prepare("SELECT * FROM aviator_bets WHERE round_id = ? AND status = 'active'").all(row.id);
    for (const bet of activeBets) updateBet(db, bet.id, { status: 'lost', settleType: 'crash', win: 0 }, now);
    db.prepare('UPDATE aviator_rounds SET win_total = ?, updated_at = ? WHERE id = ?').run(winTotal, now, row.id);
    row = db.prepare('SELECT * FROM aviator_rounds WHERE id = ?').get(row.id);
    finalizeRound(db, user, row, now);
  } else {
    db.prepare('UPDATE aviator_rounds SET win_total = ?, updated_at = ? WHERE id = ?').run(winTotal, now, row.id);
  }
  return db.prepare('SELECT * FROM aviator_rounds WHERE id = ?').get(row.id);
}

function assertSameBet(existing, parsed) {
  if (Number(existing.slot) !== parsed.slot || Math.abs(Number(existing.bet) - parsed.bet) > 1e-8 ||
      (existing.auto_target == null ? null : Number(existing.auto_target)) !== parsed.autoTarget) {
    throw toStatusError(409, 'REQUEST_ID_REUSED', 'This Aviator request ID was already used for a different bet.');
  }
}

function assertRoundId(row, body) {
  const requested = Number(body.roundId);
  if (!Number.isSafeInteger(requested) || requested < 1) throw toStatusError(400, 'BAD_ROUND_ID', 'A valid Aviator round ID is required.');
  if (requested !== Number(row.id)) throw toStatusError(409, 'STALE_ROUND', 'This Aviator action belongs to an older round.');
}

function createRoundFromReservedBets(db, user, bets, now) {
  if (!Array.isArray(bets) || bets.length === 0) return null;
  const account = accountRow(db, user.id);
  const nonce = Number(account.nonce) + 1;
  const derivedSeed = crypto.createHmac('sha256', user.server_seed).update(`${AVIATOR23_SEED_TAG}:${user.client_seed}:${nonce}`).digest('hex');
  const crashPoint = aviatorCrashPoint(fairRng(derivedSeed, AVIATOR23_SEED_TAG, 0));
  const startAt = Number(now) + AVIATOR23_COUNTDOWN_MS;
  const crashAt = startAt + aviatorCrashElapsedMs(crashPoint);
  const betTotal = aviatorRound2(bets.reduce((sum, bet) => sum + Number(bet.bet), 0));
  db.prepare('UPDATE sim_accounts SET nonce = ? WHERE user_id = ?').run(nonce, user.id);
  const created = db.prepare(`
    INSERT INTO aviator_rounds (user_id, request_id, status, nonce, start_at, crash_point, crash_at, bet_total, win_total, created_at, updated_at)
    VALUES (?, ?, 'betting', ?, ?, ?, ?, ?, 0, ?, ?)
  `).run(user.id, bets[0].requestId, nonce, startAt, crashPoint, crashAt, betTotal, now, now);
  const roundId = Number(created.lastInsertRowid);
  for (const bet of bets) {
    db.prepare(`
      INSERT INTO aviator_bets (round_id, user_id, slot, request_id, bet, auto_target, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?)
    `).run(roundId, user.id, bet.slot, bet.requestId, bet.bet, bet.autoTarget, now, now);
  }
  return db.prepare('SELECT * FROM aviator_rounds WHERE id = ?').get(roundId);
}

function startQueuedRound(db, user, sourceRound, now) {
  if (!sourceRound || !['settled', 'cancelled'].includes(String(sourceRound.status))) return null;
  const queued = db.prepare("SELECT * FROM aviator_queued_bets WHERE user_id = ? AND source_round_id = ? AND status = 'queued' ORDER BY slot").all(user.id, sourceRound.id);
  if (!queued.length) return null;
  const bets = queued.map(row => ({
    requestId: String(row.request_id),
    slot: Number(row.slot),
    bet: aviatorRound2(row.bet),
    autoTarget: row.auto_target == null ? null : Number(row.auto_target),
  }));
  const nextRound = createRoundFromReservedBets(db, user, bets, now);
  db.prepare(`
    UPDATE aviator_queued_bets
    SET status = 'started', next_round_id = ?, updated_at = ?
    WHERE user_id = ? AND source_round_id = ? AND status = 'queued'
  `).run(nextRound.id, now, user.id, sourceRound.id);
  return nextRound;
}

function responseAfterSettlement(db, row, settledRow, now) {
  const response = publicRound(db, row, now);
  if (settledRow && Number(settledRow.id) !== Number(row.id)) response.settledRound = publicRound(db, settledRow, now);
  return response;
}

export function aviatorStartRound(db, user, body = {}, now = Date.now()) {
  ensureAviatorSchema(db);
  if (!user || !Number.isInteger(Number(user.id))) throw toStatusError(401, 'UNAUTHORIZED', 'Sign in to play Aviator.');
  const requestId = requestIdFrom(body);
  const parsed = parseBet(body, requestId);
  return withTransaction(db, () => {
    let row = db.prepare('SELECT * FROM aviator_rounds WHERE user_id = ? AND request_id = ?').get(user.id, requestId);
    if (row) {
      const oldBet = db.prepare('SELECT * FROM aviator_bets WHERE user_id = ? AND request_id = ?').get(user.id, requestId);
      if (!oldBet) throw toStatusError(409, 'REQUEST_ID_REUSED', 'This Aviator request ID was already used.');
      assertSameBet(oldBet, parsed);
      row = advanceRound(db, user, row, now);
      return publicRound(db, row, now);
    }
    if (activeRoundRow(db, user.id)) throw toStatusError(409, 'ROUND_ACTIVE', 'Finish the current Aviator round before starting another.');
    const account = accountRow(db, user.id);
    if (Number(account.tokens) + 1e-9 < parsed.bet) {
      const balance = aviatorRound2(account.tokens);
      throw toStatusError(409, 'INSUFFICIENT_BALANCE', 'Insufficient virtual site balance. Top up or lower the bet.', { balance, tokens: balance, nonce: Number(account.nonce) });
    }
    const nonce = Number(account.nonce) + 1;
    const derivedSeed = crypto.createHmac('sha256', user.server_seed).update(`${AVIATOR23_SEED_TAG}:${user.client_seed}:${nonce}`).digest('hex');
    const crashRng = fairRng(derivedSeed, AVIATOR23_SEED_TAG, 0);
    const crashPoint = aviatorCrashPoint(crashRng);
    const startAt = Number(now) + AVIATOR23_COUNTDOWN_MS;
    const crashAt = startAt + aviatorCrashElapsedMs(crashPoint);
    const tokens = aviatorRound2(Number(account.tokens) - parsed.bet);
    db.prepare('UPDATE sim_accounts SET tokens = ?, nonce = ? WHERE user_id = ?').run(tokens, nonce, user.id);
    const created = db.prepare(`
      INSERT INTO aviator_rounds (user_id, request_id, status, nonce, start_at, crash_point, crash_at, bet_total, win_total, created_at, updated_at)
      VALUES (?, ?, 'betting', ?, ?, ?, ?, ?, 0, ?, ?)
    `).run(user.id, requestId, nonce, startAt, crashPoint, crashAt, parsed.bet, now, now);
    const roundId = Number(created.lastInsertRowid);
    db.prepare(`
      INSERT INTO aviator_bets (round_id, user_id, slot, request_id, bet, auto_target, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?)
    `).run(roundId, user.id, parsed.slot, requestId, parsed.bet, parsed.autoTarget, now, now);
    row = db.prepare('SELECT * FROM aviator_rounds WHERE id = ?').get(roundId);
    return publicRound(db, row, now);
  });
}

export function aviatorJoinRound(db, user, body = {}, now = Date.now()) {
  ensureAviatorSchema(db);
  if (!user || !Number.isInteger(Number(user.id))) throw toStatusError(401, 'UNAUTHORIZED', 'Sign in to play Aviator.');
  const requestId = requestIdFrom(body);
  const parsed = parseBet(body, requestId);
  return withTransaction(db, () => {
    const existing = db.prepare('SELECT * FROM aviator_bets WHERE user_id = ? AND request_id = ?').get(user.id, requestId);
    if (existing) {
      assertSameBet(existing, parsed);
      const row = db.prepare('SELECT * FROM aviator_rounds WHERE id = ? AND user_id = ?').get(existing.round_id, user.id);
      return publicRound(db, advanceRound(db, user, row, now), now);
    }
    let row = db.prepare("SELECT * FROM aviator_rounds WHERE id = ? AND user_id = ? AND status IN ('betting', 'flying')").get(Number(body.roundId), user.id);
    if (!row) throw toStatusError(409, 'NO_ACTIVE_ROUND', 'There is no open Aviator betting round.');
    row = advanceRound(db, user, row, now);
    if (row.status !== 'betting' || now >= Number(row.start_at)) throw toStatusError(409, 'BETTING_CLOSED', 'The Aviator betting window is closed.');
    if (db.prepare('SELECT 1 FROM aviator_bets WHERE round_id = ? AND slot = ?').get(row.id, parsed.slot)) {
      throw toStatusError(409, 'SLOT_USED', 'This slot already has a bet in the current round.');
    }
    const account = accountRow(db, user.id);
    if (Number(account.tokens) + 1e-9 < parsed.bet) {
      const balance = aviatorRound2(account.tokens);
      throw toStatusError(409, 'INSUFFICIENT_BALANCE', 'Insufficient virtual site balance. Top up or lower the bet.', { balance, tokens: balance, nonce: Number(account.nonce) });
    }
    const tokens = aviatorRound2(Number(account.tokens) - parsed.bet);
    db.prepare('UPDATE sim_accounts SET tokens = ? WHERE user_id = ?').run(tokens, user.id);
    db.prepare(`
      INSERT INTO aviator_bets (round_id, user_id, slot, request_id, bet, auto_target, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?)
    `).run(row.id, user.id, parsed.slot, requestId, parsed.bet, parsed.autoTarget, now, now);
    db.prepare('UPDATE aviator_rounds SET bet_total = ?, updated_at = ? WHERE id = ?')
      .run(aviatorRound2(Number(row.bet_total) + parsed.bet), now, row.id);
    row = db.prepare('SELECT * FROM aviator_rounds WHERE id = ?').get(row.id);
    return publicRound(db, row, now);
  });
}

export function aviatorQueueNextBet(db, user, body = {}, now = Date.now()) {
  ensureAviatorSchema(db);
  if (!user || !Number.isInteger(Number(user.id))) throw toStatusError(401, 'UNAUTHORIZED', 'Sign in to play Aviator.');
  const requestId = requestIdFrom(body);
  const parsed = parseBet(body, requestId);
  return withTransaction(db, () => {
    const existingQueue = db.prepare('SELECT * FROM aviator_queued_bets WHERE user_id = ? AND request_id = ?').get(user.id, requestId);
    if (existingQueue) {
      assertSameBet(existingQueue, parsed);
      const targetId = existingQueue.status === 'started' ? existingQueue.next_round_id : existingQueue.source_round_id;
      let row = targetId == null ? null : db.prepare('SELECT * FROM aviator_rounds WHERE id = ? AND user_id = ?').get(targetId, user.id);
      if (!row) row = activeRoundRow(db, user.id);
      if (existingQueue.status === 'queued' && row) {
        row = advanceRound(db, user, row, now);
        if (['settled', 'cancelled'].includes(row.status)) {
          const settled = row.status === 'settled' ? row : null;
          const next = startQueuedRound(db, user, row, now);
          if (next) return responseAfterSettlement(db, next, settled, now);
        }
      }
      return row ? publicRound(db, row, now) : { active: false, round: null, tokens: tokensFor(db, user.id), nonce: Number(accountRow(db, user.id).nonce), serverTime: Number(now) };
    }

    const existingBet = db.prepare('SELECT * FROM aviator_bets WHERE user_id = ? AND request_id = ?').get(user.id, requestId);
    if (existingBet) {
      assertSameBet(existingBet, parsed);
      const row = db.prepare('SELECT * FROM aviator_rounds WHERE id = ? AND user_id = ?').get(existingBet.round_id, user.id);
      return publicRound(db, row, now);
    }

    let row = activeRoundRow(db, user.id);
    if (!row) throw toStatusError(409, 'ROUND_NOT_ACTIVE', 'The current round has ended. Refresh the game before betting again.');
    assertRoundId(row, body);
    row = advanceRound(db, user, row, now);
    if (row.status !== 'flying') throw toStatusError(409, 'ROUND_NOT_FLYING', 'Next-round bets can be queued while the current round is flying. Refresh the game and try again.');

    const currentBet = db.prepare('SELECT * FROM aviator_bets WHERE round_id = ? AND slot = ?').get(row.id, parsed.slot);
    if (currentBet?.status === 'active') throw toStatusError(409, 'SLOT_BUSY', 'Cash out the current bet before queuing this slot for the next round.');
    const priorQueue = db.prepare("SELECT 1 FROM aviator_queued_bets WHERE source_round_id = ? AND slot = ? AND status = 'queued'").get(row.id, parsed.slot);
    if (priorQueue) throw toStatusError(409, 'SLOT_QUEUED', 'This slot already has a bet queued for the next round.');

    const account = accountRow(db, user.id);
    if (Number(account.tokens) + 1e-9 < parsed.bet) {
      const balance = aviatorRound2(account.tokens);
      throw toStatusError(409, 'INSUFFICIENT_BALANCE', 'Insufficient virtual site balance. Top up or lower the bet.', { balance, tokens: balance, nonce: Number(account.nonce) });
    }
    const tokens = aviatorRound2(Number(account.tokens) - parsed.bet);
    db.prepare('UPDATE sim_accounts SET tokens = ? WHERE user_id = ?').run(tokens, user.id);
    db.prepare(`
      INSERT INTO aviator_queued_bets (user_id, source_round_id, slot, request_id, bet, auto_target, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'queued', ?, ?)
    `).run(user.id, row.id, parsed.slot, requestId, parsed.bet, parsed.autoTarget, now, now);
    return publicRound(db, row, now);
  });
}

export function aviatorCancelQueuedBet(db, user, body = {}, now = Date.now()) {
  ensureAviatorSchema(db);
  if (!user || !Number.isInteger(Number(user.id))) throw toStatusError(401, 'UNAUTHORIZED', 'Sign in to play Aviator.');
  const sourceId = Number(body.roundId);
  const slot = Number(body.slot);
  if (!Number.isSafeInteger(sourceId) || sourceId < 1) throw toStatusError(400, 'BAD_ROUND_ID', 'A valid Aviator round ID is required.');
  if (!Number.isInteger(slot) || slot < 1 || slot > 2) throw toStatusError(400, 'BAD_SLOT', 'Choose Aviator slot 1 or 2.');
  return withTransaction(db, () => {
    const queued = db.prepare('SELECT * FROM aviator_queued_bets WHERE user_id = ? AND source_round_id = ? AND slot = ? ORDER BY id DESC LIMIT 1').get(user.id, sourceId, slot);
    if (!queued) throw toStatusError(409, 'NO_QUEUED_BET', 'There is no queued next-round bet in this slot.');
    const sourceRound = db.prepare('SELECT * FROM aviator_rounds WHERE id = ? AND user_id = ?').get(sourceId, user.id);
    if (queued.status === 'started') {
      const nextRound = db.prepare('SELECT * FROM aviator_rounds WHERE id = ? AND user_id = ?').get(queued.next_round_id, user.id);
      return nextRound ? publicRound(db, nextRound, now) : publicRound(db, sourceRound, now);
    }
    if (queued.status === 'cancelled') {
      const current = activeRoundRow(db, user.id) || sourceRound;
      return publicRound(db, current, now);
    }

    const advanced = advanceRound(db, user, sourceRound, now);
    db.prepare("UPDATE aviator_queued_bets SET status = 'cancelled', updated_at = ? WHERE id = ? AND status = 'queued'").run(now, queued.id);
    credit(db, user.id, Number(queued.bet));
    let resultRow = advanced;
    const settled = ['settled', 'cancelled'].includes(advanced.status) ? advanced : null;
    const next = settled ? startQueuedRound(db, user, advanced, now) : null;
    if (next) resultRow = next;
    return responseAfterSettlement(db, resultRow, settled?.status === 'settled' ? settled : null, now);
  });
}

export function aviatorCancelBet(db, user, body = {}, now = Date.now()) {
  ensureAviatorSchema(db);
  if (!user || !Number.isInteger(Number(user.id))) throw toStatusError(401, 'UNAUTHORIZED', 'Sign in to play Aviator.');
  return withTransaction(db, () => {
    const row = roundRowById(db, user.id, body.roundId);
    if (!row) throw toStatusError(409, 'NO_ACTIVE_ROUND', 'Aviator round not found.');
    assertRoundId(row, body);
    const slot = Number(body.slot);
    if (!Number.isInteger(slot) || slot < 1 || slot > 2) throw toStatusError(400, 'BAD_SLOT', 'Choose Aviator slot 1 or 2.');
    const bet = db.prepare('SELECT * FROM aviator_bets WHERE round_id = ? AND slot = ?').get(row.id, slot);
    const advanced = advanceRound(db, user, row, now);
    if (!bet) {
      if (advanced.status !== 'betting' || now >= Number(advanced.start_at)) throw toStatusError(409, 'BETTING_CLOSED', 'The Aviator betting window is closed.');
      return publicRound(db, advanced, now);
    }
    // A retry after a successful refund returns the saved state without crediting twice.
    if (bet.status === 'cancelled') return publicRound(db, advanced, now);
    if (advanced.status !== 'betting' || now >= Number(advanced.start_at)) throw toStatusError(409, 'BETTING_CLOSED', 'The Aviator betting window is closed.');
    if (bet.status !== 'active') throw toStatusError(409, 'BET_NOT_CANCELLABLE', 'This Aviator bet can no longer be cancelled.');
    updateBet(db, bet.id, { status: 'cancelled', settleType: 'cancel', win: 0 }, now);
    credit(db, user.id, Number(bet.bet));
    const betTotal = aviatorRound2(Math.max(0, Number(advanced.bet_total) - Number(bet.bet)));
    const remaining = db.prepare("SELECT COUNT(*) AS count FROM aviator_bets WHERE round_id = ? AND status = 'active'").get(advanced.id).count;
    db.prepare('UPDATE aviator_rounds SET bet_total = ?, status = ?, updated_at = ? WHERE id = ?')
      .run(betTotal, remaining ? 'betting' : 'cancelled', now, advanced.id);
    return publicRound(db, db.prepare('SELECT * FROM aviator_rounds WHERE id = ?').get(advanced.id), now);
  });
}

export function aviatorCashout(db, user, body = {}, now = Date.now()) {
  ensureAviatorSchema(db);
  if (!user || !Number.isInteger(Number(user.id))) throw toStatusError(401, 'UNAUTHORIZED', 'Sign in to play Aviator.');
  return withTransaction(db, () => {
    const row = roundRowById(db, user.id, body.roundId);
    if (!row) throw toStatusError(409, 'NO_ACTIVE_ROUND', 'Aviator round not found.');
    assertRoundId(row, body);
    let advanced = advanceRound(db, user, row, now);
    if (advanced.status === 'settled' || advanced.status === 'cancelled') {
      const settled = advanced.status === 'settled' ? advanced : null;
      const next = startQueuedRound(db, user, advanced, now);
      return next ? responseAfterSettlement(db, next, settled, now) : publicRound(db, advanced, now);
    }
    if (advanced.status === 'betting' || now < Number(advanced.start_at)) throw toStatusError(409, 'ROUND_NOT_STARTED', 'The Aviator round has not started yet.');
    const slot = Number(body.slot);
    if (!Number.isInteger(slot) || slot < 1 || slot > 2) throw toStatusError(400, 'BAD_SLOT', 'Choose Aviator slot 1 or 2.');
    const bet = db.prepare('SELECT * FROM aviator_bets WHERE round_id = ? AND slot = ?').get(advanced.id, slot);
    if (!bet) throw toStatusError(404, 'BET_NOT_FOUND', 'No bet exists in that Aviator slot.');
    if (bet.status !== 'active') return publicRound(db, advanced, now);
    const elapsedMs = Math.max(0, Number(now) - Number(advanced.start_at));
    const multiplier = aviatorMultiplierForElapsed(elapsedMs);
    const win = aviatorPayout(bet.bet, multiplier);
    updateBet(db, bet.id, { status: 'collected', settleType: 'manual', elapsedMs, collectedAt: multiplier, win }, now);
    const winTotal = aviatorRound2(Number(advanced.win_total) + win);
    credit(db, user.id, win);
    db.prepare('UPDATE aviator_rounds SET win_total = ?, updated_at = ? WHERE id = ?').run(winTotal, now, advanced.id);
    advanced = db.prepare('SELECT * FROM aviator_rounds WHERE id = ?').get(advanced.id);
    return publicRound(db, advanced, now);
  });
}

export function aviatorResumeRound(db, user, now = Date.now()) {
  ensureAviatorSchema(db);
  if (!user || !Number.isInteger(Number(user.id))) throw toStatusError(401, 'UNAUTHORIZED', 'Sign in to play Aviator.');
  return withTransaction(db, () => {
    let row = activeRoundRow(db, user.id);
    let settledRound = null;
    if (row) {
      row = advanceRound(db, user, row, now);
      if (['settled', 'cancelled'].includes(row.status)) {
        if (row.status === 'settled') settledRound = row;
        const next = startQueuedRound(db, user, row, now);
        if (next) row = next;
      }
    }
    if (!row) {
      row = db.prepare('SELECT * FROM aviator_rounds WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(user.id) || null;
      if (row && ['settled', 'cancelled'].includes(row.status)) {
        if (row.status === 'settled') settledRound = row;
        const next = startQueuedRound(db, user, row, now);
        if (next) row = next;
      }
    }
    const active = !!row && ['betting', 'flying'].includes(row.status);
    const response = {
      active,
      round: publicRound(db, row, now),
      tokens: tokensFor(db, user.id),
      nonce: Number(accountRow(db, user.id).nonce),
      serverTime: Number(now),
    };
    if (settledRound && Number(settledRound.id) !== Number(row?.id)) response.settledRound = publicRound(db, settledRound, now);
    return response;
  });
}

export function aviatorRoundHistory(db, user, limit = 18) {
  ensureAviatorSchema(db);
  if (!user || !Number.isInteger(Number(user.id))) throw toStatusError(401, 'UNAUTHORIZED', 'Sign in to play Aviator.');
  const n = Math.max(1, Math.min(100, Math.floor(Number(limit) || 18)));
  const rows = db.prepare("SELECT * FROM aviator_rounds WHERE user_id = ? AND status = 'settled' ORDER BY settled_at DESC, id DESC LIMIT ?").all(user.id, n);
  const stats = db.prepare(`
    SELECT COUNT(*) AS rounds,
      COALESCE(SUM(bet), 0) AS wagered,
      COALESCE(SUM(win), 0) AS returned
    FROM sim_spins WHERE user_id = ? AND game_id = ?
  `).get(user.id, AVIATOR23_ID);
  const betStats = db.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN b.status = 'collected' THEN 1 ELSE 0 END), 0) AS wins,
      COALESCE(SUM(CASE WHEN b.status = 'lost' THEN 1 ELSE 0 END), 0) AS losses
    FROM aviator_bets b JOIN aviator_rounds r ON r.id = b.round_id
    WHERE b.user_id = ? AND r.status = 'settled'
  `).get(user.id);
  return {
    rounds: rows.map(row => {
      const result = parseResult(row) || {};
      return {
        id: Number(row.id),
        roundId: Number(row.id),
        crashPoint: Number(result.crashPoint ?? row.crash_point),
        bet: aviatorRound2(row.bet_total),
        win: aviatorRound2(row.win_total),
        bets: Array.isArray(result.bets) ? result.bets : betRows(db, row.id).map(publicBet),
        createdAt: Number(row.created_at),
        settledAt: Number(row.settled_at),
        spinId: row.spin_id == null ? null : Number(row.spin_id),
      };
    }),
    stats: {
      rounds: Number(stats.rounds) || 0,
      wins: Number(betStats.wins) || 0,
      losses: Number(betStats.losses) || 0,
      wagered: aviatorRound2(stats.wagered),
      returned: aviatorRound2(stats.returned),
      net: aviatorRound2(Number(stats.returned) - Number(stats.wagered)),
    },
    modelAssumptions: AVIATOR23_MODEL_ASSUMPTIONS,
  };
}

export function aviatorPublicConfig() {
  return {
    gameId: AVIATOR23_ID,
    minBet: AVIATOR23_MIN_BET,
    maxBet: AVIATOR23_MAX_BET,
    minTarget: AVIATOR23_MIN_TARGET,
    maxTarget: AVIATOR23_MAX_TARGET,
    countdownMs: AVIATOR23_COUNTDOWN_MS,
    maxCrash: 1000,
    modelGrade: 'approx',
    modelAssumptions: AVIATOR23_MODEL_ASSUMPTIONS,
  };
}
