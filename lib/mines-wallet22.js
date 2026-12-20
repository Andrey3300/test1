import crypto from 'node:crypto';
import { ensureSpinSeedSchema, recordSpinSeed } from './spin-seeds.js';
import {
  MINES22_ID,
  MINES_BET_RANGE,
  MINES_MODEL_ASSUMPTIONS,
  minesApplyPick,
  minesCashOutRound,
  minesClientConfig,
  minesCreateRound,
  minesDisplayResult,
  minesFieldConfig,
  minesOdds,
  minesPublicRound,
  minesSettleRound,
} from './mines22.js';
import { fairRng } from './engines.js';

const round2 = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const toStatusError = (status, code, message, extra = {}) => Object.assign(new Error(message), { status, code, ...extra });

export function ensureMinesSchema(db) {
  if (!db) return;
  ensureSpinSeedSchema(db);
  db.exec(`
    CREATE TABLE IF NOT EXISTS mines_rounds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      request_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      nonce INTEGER NOT NULL,
      field_index INTEGER NOT NULL,
      bomb_count INTEGER NOT NULL,
      bet REAL NOT NULL,
      round_json TEXT NOT NULL,
      result_json TEXT,
      spin_id INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      settled_at INTEGER,
      UNIQUE(user_id, request_id)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_mines_rounds_active_user
      ON mines_rounds(user_id) WHERE status = 'active';
    CREATE INDEX IF NOT EXISTS idx_mines_rounds_user_created
      ON mines_rounds(user_id, created_at DESC);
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

function currentTokens(db, userId) {
  return round2(accountRow(db, userId).tokens);
}

function parseRound(row) {
  if (!row) return null;
  try { return JSON.parse(row.round_json); }
  catch { throw Object.assign(new Error('Saved Mines round data is invalid.'), { status: 500 }); }
}

function requestIdFrom(body) {
  const raw = String(body.requestId || crypto.randomUUID()).trim();
  if (!raw || raw.length > 120) throw toStatusError(400, 'BAD_REQUEST_ID', 'Mines request ID must be 1–120 characters.');
  return raw;
}

function autoPicksFromPicture(autoPicture, fieldIndex) {
  if (!Array.isArray(autoPicture) || autoPicture.length === 0) return null;
  const { n } = minesFieldConfig(fieldIndex, 1);
  if (autoPicture.length !== n) throw toStatusError(400, 'BAD_AUTO_PICTURE', 'Auto selection does not match the selected board size.');
  const picks = [];
  for (let col = 0; col < n; col++) {
    if (!Array.isArray(autoPicture[col]) || autoPicture[col].length !== n) {
      throw toStatusError(400, 'BAD_AUTO_PICTURE', 'Auto selection must be a square board.');
    }
    for (let row = 0; row < n; row++) {
      if (Number(autoPicture[col][row]) === 1) picks.push([col, row]);
      else if (Number(autoPicture[col][row]) !== 0) {
        throw toStatusError(400, 'BAD_AUTO_PICTURE', 'Auto selection may contain only unopened or selected squares.');
      }
    }
  }
  return picks;
}

function publicStart(row, balanceTokens, extra = {}) {
  const round = parseRound(row);
  return {
    roundId: row.id,
    bet: round.bet,
    fieldIndex: round.fieldIndex,
    fieldSize: round.n,
    bombCount: round.bombCount,
    hasAuto: !!round.hasAuto,
    tokens: round2(balanceTokens),
    nonce: row.nonce,
    ...extra,
  };
}

function activeRoundRow(db, userId) {
  return db.prepare("SELECT * FROM mines_rounds WHERE user_id = ? AND status = 'active' ORDER BY id DESC LIMIT 1").get(userId) || null;
}

function assertRoundId(row, body = {}) {
  const requestedRoundId = Number(body.roundId);
  if (!Number.isSafeInteger(requestedRoundId) || requestedRoundId < 1) {
    throw toStatusError(400, 'BAD_ROUND_ID', 'A valid Mines round ID is required.');
  }
  if (requestedRoundId !== Number(row.id)) {
    throw toStatusError(409, 'STALE_ROUND', 'This Mines action belongs to an older round.');
  }
}

function settleAndRecord(db, user, row, round, { refundOnNoPick = false } = {}) {
  if (!round.ended) {
    throw toStatusError(409, 'ROUND_NOT_ENDED', 'The Mines round is still active.');
  }
  if (!round.settled) minesSettleRound(round, { refundOnNoPick });
  const account = accountRow(db, user.id);
  const tokens = round2(account.tokens + round.totalWin);
  db.prepare('UPDATE sim_accounts SET tokens = ? WHERE user_id = ?').run(tokens, user.id);

  const result = minesDisplayResult(round);
  const now = Date.now();
  const spin = db.prepare(`
    INSERT INTO sim_spins (user_id, game_id, bet, win, nonce, feature, model_grade, result_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    user.id,
    MINES22_ID,
    round.bet,
    round.totalWin,
    row.nonce,
    round.giftCount > 0 ? 1 : 0,
    'approx',
    JSON.stringify(result),
    now,
  );
  const spinId = Number(spin.lastInsertRowid);
  db.prepare('INSERT OR IGNORE INTO games (id, plays) VALUES (?, 0)').run(MINES22_ID);
  db.prepare('UPDATE games SET plays = plays + 1 WHERE id = ?').run(MINES22_ID);
  recordSpinSeed(db, {
    spinId,
    userId: user.id,
    gameId: MINES22_ID,
    nonce: row.nonce,
    serverSeed: user.server_seed,
    clientSeed: user.client_seed,
    stake: round.bet,
    bet: round.bet,
    options: {
      fieldIndex: round.fieldIndex,
      bombCount: round.bombCount,
      picks: round.picks.map(p => [...p]),
      auto: !!round.hasAuto,
      settlement: round.finishReason,
    },
  });
  db.prepare(`
    UPDATE mines_rounds
    SET status = 'settled', round_json = ?, result_json = ?, spin_id = ?, updated_at = ?, settled_at = ?
    WHERE id = ? AND status = 'active'
  `).run(JSON.stringify(round), JSON.stringify(result), spinId, now, now, row.id);

  return {
    ...minesPublicRound(round, tokens, { timestamp: now }),
    roundId: row.id,
    id: spinId,
    spinId,
    bet: round.bet,
    win: round.totalWin,
    tokens,
    nonce: row.nonce,
    giftCount: round.giftCount,
    modelGrade: 'approx',
    result,
  };
}

function wireActive(db, row, round) {
  const tokens = currentTokens(db, row.user_id);
  return {
    ...minesPublicRound(round, tokens),
    roundId: row.id,
    bet: round.bet,
    tokens,
    nonce: row.nonce,
    fieldIndex: round.fieldIndex,
    fieldSize: round.n,
    bombCount: round.bombCount,
    hasAuto: !!round.hasAuto,
  };
}

function saveActive(db, row, round) {
  const now = Date.now();
  db.prepare(`
    UPDATE mines_rounds SET round_json = ?, updated_at = ?
    WHERE id = ? AND user_id = ? AND status = 'active'
  `).run(JSON.stringify(round), now, row.id, row.user_id);
}

function finalizeIfEnded(db, user, row, round, options = {}) {
  if (round.ended) return settleAndRecord(db, user, row, round, options);
  saveActive(db, row, round);
  return wireActive(db, row, round);
}

export function minesConfig() {
  return { gameId: MINES22_ID, ...minesClientConfig() };
}

export function minesOddsForRequest({ fieldIndex, bombCount }) {
  return minesOdds(fieldIndex, bombCount);
}

export function minesStartRound(db, user, body = {}) {
  ensureMinesSchema(db);
  if (!user || !Number.isInteger(Number(user.id))) throw toStatusError(401, 'UNAUTHORIZED', 'Sign in to play Mines.');
  const bet = round2(Number(body.bet));
  if (!Number.isFinite(bet) || !MINES_BET_RANGE.some(allowed => Math.abs(allowed - bet) < 1e-8)) {
    throw toStatusError(400, 'BAD_BET', `Choose a supported Mines bet: ${MINES_BET_RANGE.join(', ')}.`);
  }
  const field = minesFieldConfig(body.fieldIndex, body.bombCount);
  const requestId = requestIdFrom(body);
  const autoPicks = autoPicksFromPicture(body.autoPicture, field.fieldIndex);
  return withTransaction(db, () => {
    const prior = db.prepare('SELECT * FROM mines_rounds WHERE user_id = ? AND request_id = ?').get(user.id, requestId);
    if (prior) {
      if (prior.status !== 'active') throw toStatusError(409, 'ROUND_REQUEST_USED', 'This Mines start request has already been completed.');
      return publicStart(prior, currentTokens(db, user.id), { idempotent: true });
    }
    const active = activeRoundRow(db, user.id);
    if (active) throw toStatusError(409, 'ROUND_ACTIVE', 'Finish or cash out the current Mines round first.');
    const account = accountRow(db, user.id);
    if (account.tokens + 1e-9 < bet) {
      throw toStatusError(409, 'INSUFFICIENT_BALANCE', 'Insufficient balance. Top up or lower the bet.', {
        balance: round2(account.tokens), tokens: round2(account.tokens), balanceCents: Math.round(account.tokens * 100),
      });
    }
    const nonce = account.nonce + 1;
    const rng = fairRng(user.server_seed, user.client_seed, nonce);
    const round = minesCreateRound(rng, {
      fieldIndex: field.fieldIndex,
      bombCount: field.bombCount,
      bet,
      autoPicks,
    });
    const tokens = round2(account.tokens - bet);
    const now = Date.now();
    db.prepare('UPDATE sim_accounts SET tokens = ?, nonce = ? WHERE user_id = ?').run(tokens, nonce, user.id);
    const created = db.prepare(`
      INSERT INTO mines_rounds (user_id, request_id, status, nonce, field_index, bomb_count, bet, round_json, created_at, updated_at)
      VALUES (?, ?, 'active', ?, ?, ?, ?, ?, ?, ?)
    `).run(user.id, requestId, nonce, field.fieldIndex, field.bombCount, bet, JSON.stringify(round), now, now);
    const row = db.prepare('SELECT * FROM mines_rounds WHERE id = ?').get(Number(created.lastInsertRowid));
    return publicStart(row, tokens);
  });
}

function processAutoRound(db, user, row, round) {
  const picks = Array.isArray(round.autoPicks) ? round.autoPicks : [];
  for (const [col, r] of picks) {
    if (round.ended) break;
    minesApplyPick(round, col, r);
  }
  if (!round.ended) {
    if (round.step > 0) minesCashOutRound(round, 'auto-cashout');
    else {
      round.ended = true;
      round.finishReason = 'auto-no-picks';
    }
  }
  if (!round.settled) minesSettleRound(round);
  return settleAndRecord(db, user, row, round);
}

export function minesPickRound(db, user, body = {}) {
  ensureMinesSchema(db);
  if (!user || !Number.isInteger(Number(user.id))) throw toStatusError(401, 'UNAUTHORIZED', 'Sign in to play Mines.');
  return withTransaction(db, () => {
    const row = activeRoundRow(db, user.id);
    if (!row) throw toStatusError(409, 'NO_ACTIVE_ROUND', 'There is no active Mines round.');
    assertRoundId(row, body);
    const round = parseRound(row);
    if (round.hasAuto) return processAutoRound(db, user, row, round);
    minesApplyPick(round, body.colIndex, body.rowIndex);
    return finalizeIfEnded(db, user, row, round);
  });
}

export function minesCashout(db, user, body = {}) {
  ensureMinesSchema(db);
  if (!user || !Number.isInteger(Number(user.id))) throw toStatusError(401, 'UNAUTHORIZED', 'Sign in to play Mines.');
  return withTransaction(db, () => {
    const row = activeRoundRow(db, user.id);
    if (!row) throw toStatusError(409, 'NO_ACTIVE_ROUND', 'There is no active Mines round to cash out.');
    assertRoundId(row, body);
    const round = parseRound(row);
    if (round.hasAuto) throw toStatusError(409, 'AUTO_ROUND', 'Auto selections settle when the batch finishes.');
    minesCashOutRound(round, 'cashout');
    return settleAndRecord(db, user, row, round);
  });
}

export function minesResumeRound(db, user) {
  ensureMinesSchema(db);
  if (!user || !Number.isInteger(Number(user.id))) throw toStatusError(401, 'UNAUTHORIZED', 'Sign in to play Mines.');
  return withTransaction(db, () => {
    const row = activeRoundRow(db, user.id);
    if (!row) return { active: false, tokens: currentTokens(db, user.id) };
    const round = parseRound(row);
    if (round.hasAuto) return processAutoRound(db, user, row, round);
    if (round.step > 0) minesCashOutRound(round, 'disconnect');
    else {
      round.ended = true;
      round.finishReason = 'disconnect-refund';
    }
    if (!round.settled) minesSettleRound(round, { refundOnNoPick: round.step === 0 });
    const result = settleAndRecord(db, user, row, round);
    return { ...result, active: false, recovered: true };
  });
}
