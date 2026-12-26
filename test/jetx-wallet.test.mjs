import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { fairRng } from '../lib/engines.js';
import {
  JETX_COUNTDOWN_MS,
  JETX_ID,
  JETX_SEED_TAG,
  jetxCrashPoint,
  jetxMultiplierForElapsed,
  jetxPayout,
  jetxTargetElapsedMs,
} from '../lib/jetx-model24.js';
import {
  ensureJetXSchema,
  jetxCancelBet,
  jetxCashout,
  jetxJoinRound,
  jetxPublicConfig,
  jetxResumeRound,
  jetxRoundHistory,
  jetxStartRound,
} from '../lib/jetx-wallet24.js';
import { verifySpinBySeed } from '../lib/spin-seeds.js';

function makeDb(tokens = 100) {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY,
      username TEXT NOT NULL,
      server_seed TEXT NOT NULL,
      client_seed TEXT NOT NULL,
      seed_hash TEXT NOT NULL DEFAULT 'hash'
    );
    CREATE TABLE sim_accounts (
      user_id INTEGER PRIMARY KEY,
      tokens REAL NOT NULL DEFAULT 0,
      nonce INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE sim_spins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      game_id TEXT NOT NULL,
      bet REAL NOT NULL,
      win REAL NOT NULL,
      nonce INTEGER NOT NULL,
      feature INTEGER NOT NULL DEFAULT 0,
      model_grade TEXT NOT NULL DEFAULT 'approx',
      result_json TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE games (id TEXT PRIMARY KEY, plays INTEGER NOT NULL DEFAULT 0, enabled INTEGER NOT NULL DEFAULT 1);
    INSERT INTO users (id, username, server_seed, client_seed) VALUES (1, 'tester', 'server-test', 'client-test');
    INSERT INTO sim_accounts (user_id, tokens, nonce) VALUES (1, ${Number(tokens)}, 0);
  `);
  ensureJetXSchema(db);
  return db;
}

const baseUser = {
  id: 1,
  username: 'tester',
  server_seed: 'server-test',
  client_seed: 'client-test',
  seed_hash: 'test-hash',
};

function chosenUserForCrash(predicate) {
  for (let i = 0; i < 30_000; i++) {
    const candidate = { ...baseUser, server_seed: `server-${i}` };
    const derived = crypto.createHmac('sha256', candidate.server_seed)
      .update(`${JETX_SEED_TAG}:${candidate.client_seed}:1`).digest('hex');
    const point = jetxCrashPoint(fairRng(derived, JETX_SEED_TAG, 0));
    if (predicate(point)) return { candidate, point };
  }
  throw new Error('Could not find deterministic JetX test seed');
}

test('JetX charges and joins two isolated wallet slots, then settles auto/manual cashouts and saves a replay', () => {
  const db = makeDb(100);
  const { candidate, point } = chosenUserForCrash(value => value >= 3 && value < 20);
  try {
    const now = 1_000_000;
    const start = jetxStartRound(db, candidate, {
      requestId: 'jetx-start-slot-one', slot: 1, bet: 10, mode: 'auto', target: 2,
    }, now);
    assert.equal(start.status, 'betting');
    assert.equal(start.startAt, now + JETX_COUNTDOWN_MS);
    assert.equal(start.tokens, 90);
    assert.equal(start.nonce, 1);
    assert.equal(start.bets.length, 1);

    const retry = jetxStartRound(db, candidate, {
      requestId: 'jetx-start-slot-one', slot: 1, bet: 10, mode: 'auto', target: 2,
    }, now + 25);
    assert.equal(retry.roundId, start.roundId);
    assert.equal(retry.tokens, 90);
    assert.throws(() => jetxStartRound(db, candidate, {
      requestId: 'jetx-start-slot-one', slot: 1, bet: 11, mode: 'auto', target: 2,
    }, now + 30), { code: 'REQUEST_ID_REUSED' });
    assert.throws(() => jetxStartRound(db, candidate, {
      requestId: 'jetx-second-round-too-soon', slot: 2, bet: 1, mode: 'manual',
    }, now + 35), { code: 'ROUND_ACTIVE' });

    const joined = jetxJoinRound(db, candidate, {
      requestId: 'jetx-join-slot-two', roundId: start.roundId, slot: 2, bet: 5, mode: 'manual',
    }, now + 100);
    assert.equal(joined.status, 'betting');
    assert.equal(joined.betTotal, 15);
    assert.equal(joined.tokens, 85);
    assert.deepEqual(joined.bets.map(bet => [bet.slot, bet.bet, bet.autoTarget]), [[1, 10, 2], [2, 5, null]]);
    assert.equal(jetxPublicConfig().targetRtp, 96.5);
    assert.equal(jetxPublicConfig().gameId, JETX_ID);

    const targetElapsed = jetxTargetElapsedMs(2);
    const autoTime = start.startAt + targetElapsed;
    const afterAuto = jetxResumeRound(db, candidate, autoTime);
    assert.equal(afterAuto.round.status, 'flying');
    assert.equal(afterAuto.round.bets.find(bet => bet.slot === 1).status, 'collected');
    assert.equal(afterAuto.round.bets.find(bet => bet.slot === 1).collectedAt, 2);
    assert.equal(afterAuto.tokens, 105);

    const manualTime = autoTime + 100;
    const manualElapsed = manualTime - start.startAt;
    const manualMultiplier = jetxMultiplierForElapsed(manualElapsed);
    const cashout = jetxCashout(db, candidate, { roundId: start.roundId, slot: 2 }, manualTime);
    assert.equal(cashout.status, 'flying');
    assert.equal(cashout.bets.find(bet => bet.slot === 2).status, 'collected');
    assert.equal(cashout.bets.find(bet => bet.slot === 2).collectedAt, manualMultiplier);
    assert.equal(cashout.tokens, 105 + jetxPayout(5, manualMultiplier));
    assert.throws(() => jetxJoinRound(db, candidate, {
      requestId: 'jetx-too-late', roundId: start.roundId, slot: 2, bet: 5, mode: 'manual',
    }, manualTime), { code: 'BETTING_CLOSED' });

    const crashAt = db.prepare('SELECT crash_at FROM jetx_rounds WHERE id = ?').get(start.roundId).crash_at;
    assert.equal(point, db.prepare('SELECT crash_point FROM jetx_rounds WHERE id = ?').get(start.roundId).crash_point);
    const settled = jetxResumeRound(db, candidate, crashAt + 1);
    assert.equal(settled.active, false);
    assert.equal(settled.round.status, 'settled');
    assert.equal(settled.round.crashPoint, point);
    assert.equal(settled.round.bets.every(bet => bet.status === 'collected'), true);

    const spin = db.prepare('SELECT * FROM sim_spins WHERE game_id = ?').get(JETX_ID);
    assert.ok(spin);
    assert.equal(spin.bet, 15);
    assert.equal(spin.win, cashout.winTotal);
    assert.equal(db.prepare('SELECT count(*) n FROM games WHERE id = ?').get(JETX_ID).n, 1);
    const verification = verifySpinBySeed(db, { spinId: spin.id });
    assert.equal(verification.matched, true);
    assert.equal(verification.replayMatched, true);
    assert.equal(verification.jetxBets.length, 2);
    assert.equal(verification.crashPoint, point);

    const history = jetxRoundHistory(db, candidate, 10);
    assert.equal(history.rounds.length, 1);
    assert.equal(history.stats.rounds, 1);
    assert.equal(history.stats.wagered, 15);
    assert.equal(history.stats.returned, spin.win);
    assert.match(history.modelAssumptions, /not a certified or provider-confirmed RTP/i);
  } finally {
    db.close();
  }
});

test('JetX rejects wagers above the available virtual balance without consuming the round nonce', () => {
  const db = makeDb(50);
  try {
    assert.throws(() => jetxStartRound(db, baseUser, {
      requestId: 'jetx-over-balance', slot: 1, bet: 51, mode: 'manual',
    }, 1_500_000), { code: 'INSUFFICIENT_BALANCE' });
    assert.equal(db.prepare('SELECT tokens FROM sim_accounts WHERE user_id = 1').get().tokens, 50);
    assert.equal(db.prepare('SELECT nonce FROM sim_accounts WHERE user_id = 1').get().nonce, 0);
    assert.equal(db.prepare('SELECT count(*) n FROM jetx_rounds').get().n, 0);
  } finally {
    db.close();
  }
});

test('JetX countdown cancellation is idempotent and refunds only its own virtual stake', () => {
  const db = makeDb(30);
  try {
    const now = 2_000_000;
    const started = jetxStartRound(db, baseUser, {
      requestId: 'jetx-cancel-before-takeoff', slot: 1, bet: 12, mode: 'manual',
    }, now);
    assert.equal(started.tokens, 18);
    const cancelled = jetxCancelBet(db, baseUser, { roundId: started.roundId, slot: 1 }, now + 100);
    assert.equal(cancelled.status, 'cancelled');
    assert.equal(cancelled.tokens, 30);
    const retry = jetxCancelBet(db, baseUser, { roundId: started.roundId, slot: 1 }, now + 200);
    assert.equal(retry.status, 'cancelled');
    assert.equal(retry.tokens, 30);
    assert.equal(db.prepare('SELECT count(*) n FROM sim_spins WHERE game_id = ?').get(JETX_ID).n, 0);
    assert.equal(jetxResumeRound(db, baseUser, now + 300).active, false);
  } finally {
    db.close();
  }
});
