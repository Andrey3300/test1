import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { fairRng } from '../lib/engines.js';
import {
  AVIATOR23_COUNTDOWN_MS,
  AVIATOR23_ID,
  AVIATOR23_SEED_TAG,
  aviatorCrashElapsedMs,
  aviatorCrashPoint,
  aviatorMultiplierForElapsed,
  aviatorPayout,
  aviatorTargetElapsedMs,
} from '../lib/aviator-model23.js';
import {
  ensureAviatorSchema,
  aviatorCancelBet,
  aviatorCancelQueuedBet,
  aviatorCashout,
  aviatorJoinRound,
  aviatorPublicConfig,
  aviatorQueueNextBet,
  aviatorResumeRound,
  aviatorRoundHistory,
  aviatorStartRound,
} from '../lib/aviator-wallet23.js';
import { labAllConfigs, listLabRuns, runLabSimulation, verifySpinBySeed } from '../lib/spin-seeds.js';

function makeDb(tokens = 100) {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY,
      username TEXT NOT NULL,
      server_seed TEXT NOT NULL,
      client_seed TEXT NOT NULL,
      balance REAL NOT NULL DEFAULT 12345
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
  ensureAviatorSchema(db);
  return db;
}

const user = {
  id: 1,
  username: 'tester',
  server_seed: 'server-test',
  client_seed: 'client-test',
  seed_hash: 'test-hash',
};

function chosenUserForCrash(predicate) {
  for (let i = 0; i < 20_000; i++) {
    const candidate = { ...user, server_seed: `server-${i}` };
    const derived = crypto.createHmac('sha256', candidate.server_seed)
      .update(`${AVIATOR23_SEED_TAG}:${candidate.client_seed}:1`).digest('hex');
    const point = aviatorCrashPoint(fairRng(derived, AVIATOR23_SEED_TAG, 0));
    if (predicate(point)) return { candidate, point };
  }
  throw new Error('Could not find a deterministic test crash point');
}

test('Aviator starts and joins server rounds using only sim_accounts tokens, with idempotent request IDs', () => {
  const db = makeDb(50);
  try {
    const now = 1_000_000;
    const first = aviatorStartRound(db, user, {
      requestId: 'slot-one-start', slot: 1, bet: 10, mode: 'manual',
    }, now);
    assert.equal(first.status, 'betting');
    assert.equal(first.startAt, now + AVIATOR23_COUNTDOWN_MS);
    assert.equal(first.tokens, 40);
    assert.equal(first.bets.length, 1);
    assert.equal(first.bets[0].slot, 1);

    const duplicateStart = aviatorStartRound(db, user, {
      requestId: 'slot-one-start', slot: 1, bet: 10, mode: 'manual',
    }, now + 10);
    assert.equal(duplicateStart.roundId, first.roundId);
    assert.equal(duplicateStart.tokens, 40);
    assert.equal(db.prepare('SELECT nonce FROM sim_accounts WHERE user_id = 1').get().nonce, 1);

    const joinBody = {
      requestId: 'slot-two-join', roundId: first.roundId, slot: 2,
      bet: 5, mode: 'auto', target: 2,
    };
    const joined = aviatorJoinRound(db, user, joinBody, now + 100);
    assert.equal(joined.status, 'betting');
    assert.equal(joined.betTotal, 15);
    assert.equal(joined.tokens, 35);
    assert.deepEqual(joined.bets.map(bet => [bet.slot, bet.bet, bet.autoTarget]), [[1, 10, null], [2, 5, 2]]);

    const duplicateJoin = aviatorJoinRound(db, user, joinBody, now + 200);
    assert.equal(duplicateJoin.roundId, first.roundId);
    assert.equal(duplicateJoin.tokens, 35);
    assert.throws(() => aviatorJoinRound(db, user, { ...joinBody, bet: 6 }, now + 300), { code: 'REQUEST_ID_REUSED' });

    assert.throws(() => aviatorStartRound(db, user, {
      requestId: 'third-round-too-soon', slot: 1, bet: 1, mode: 'manual',
    }, now + 400), { code: 'ROUND_ACTIVE' });
    assert.throws(() => aviatorStartRound(db, user, {
      requestId: 'invalid-bet', slot: 1, bet: 0.5, mode: 'manual',
    }, now + 400), { code: 'BAD_BET' });
    assert.equal(db.prepare('SELECT tokens FROM sim_accounts WHERE user_id = 1').get().tokens, 35);
    assert.equal(db.prepare('SELECT balance FROM users WHERE id = 1').get().balance, 12345);

    const config = aviatorPublicConfig();
    assert.equal(config.gameId, AVIATOR23_ID);
    assert.match(config.modelAssumptions, /not official or recovered Spribe\/Aviator odds/i);
  } finally {
    db.close();
  }
});

test('cancelling both betting slots refunds site virtual credits and releases the round', () => {
  const db = makeDb(25);
  try {
    const now = 2_000_000;
    const first = aviatorStartRound(db, user, { requestId: 'cancel-a', slot: 1, bet: 5, mode: 'manual' }, now);
    const joined = aviatorJoinRound(db, user, {
      requestId: 'cancel-b', roundId: first.roundId, slot: 2, bet: 5, mode: 'manual',
    }, now + 100);

    assert.throws(() => aviatorCancelBet(db, user, { roundId: joined.roundId, slot: 3 }, now + 150), { code: 'BAD_SLOT' });
    const oneCancelled = aviatorCancelBet(db, user, { roundId: joined.roundId, slot: 1 }, now + 200);
    assert.equal(oneCancelled.status, 'betting');
    assert.equal(oneCancelled.tokens, 20);
    assert.equal(oneCancelled.betTotal, 5);
    assert.equal(oneCancelled.bets.find(bet => bet.slot === 1).status, 'cancelled');
    const duplicateFirstCancel = aviatorCancelBet(db, user, { roundId: joined.roundId, slot: 1 }, now + 250);
    assert.equal(duplicateFirstCancel.status, 'betting');
    assert.equal(duplicateFirstCancel.tokens, 20);
    assert.equal(duplicateFirstCancel.betTotal, 5);

    const allCancelled = aviatorCancelBet(db, user, { roundId: joined.roundId, slot: 2 }, now + 300);
    assert.equal(allCancelled.status, 'cancelled');
    assert.equal(allCancelled.tokens, 25);
    assert.equal(allCancelled.betTotal, 0);
    const duplicateLastCancel = aviatorCancelBet(db, user, { roundId: joined.roundId, slot: 2 }, now + 350);
    assert.equal(duplicateLastCancel.status, 'cancelled');
    assert.equal(duplicateLastCancel.tokens, 25);
    assert.equal(duplicateLastCancel.betTotal, 0);
    assert.equal(aviatorResumeRound(db, user, now + 400).active, false);
    assert.equal(aviatorRoundHistory(db, user).rounds.length, 0);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sim_spins').get().n, 0);

    const nextRound = aviatorStartRound(db, user, {
      requestId: 'after-cancel', slot: 1, bet: 1, mode: 'manual',
    }, now + 500);
    assert.equal(nextRound.status, 'betting');
    assert.equal(nextRound.nonce, 2);
    assert.equal(nextRound.tokens, 24);
  } finally {
    db.close();
  }
});

test('Aviator queues a next-round bet during flight and starts it after the current crash', () => {
  const db = makeDb(100);
  const { candidate, point } = chosenUserForCrash(value => value >= 4 && value < 1000);
  try {
    const now = 2_500_000;
    const started = aviatorStartRound(db, candidate, {
      requestId: 'queue-current-round', slot: 1, bet: 10, mode: 'manual',
    }, now);
    const inFlightAt = started.startAt + 100;
    assert.equal(aviatorResumeRound(db, candidate, inFlightAt).round.status, 'flying');
    const queueBody = {
      requestId: 'queue-next-slot-two', roundId: started.roundId,
      slot: 2, bet: 5, mode: 'auto', target: 2,
    };
    const queued = aviatorQueueNextBet(db, candidate, queueBody, inFlightAt + 100);
    assert.equal(queued.status, 'flying');
    assert.deepEqual(queued.queuedBets.map(bet => [bet.slot, bet.bet, bet.autoTarget]), [[2, 5, 2]]);
    assert.equal(queued.tokens, 85);

    const duplicate = aviatorQueueNextBet(db, candidate, queueBody, inFlightAt + 200);
    assert.equal(duplicate.tokens, 85);
    assert.equal(duplicate.queuedBets.length, 1);
    assert.throws(() => aviatorQueueNextBet(db, candidate, { ...queueBody, bet: 6 }, inFlightAt + 250), { code: 'REQUEST_ID_REUSED' });

    const crashAt = db.prepare('SELECT crash_at FROM aviator_rounds WHERE id = ?').get(started.roundId).crash_at;
    assert.equal(crashAt, started.startAt + aviatorCrashElapsedMs(point));
    const afterCrash = aviatorResumeRound(db, candidate, crashAt);
    assert.equal(afterCrash.active, true);
    assert.equal(afterCrash.settledRound.status, 'settled');
    assert.equal(afterCrash.settledRound.roundId, started.roundId);
    assert.equal(afterCrash.round.status, 'betting');
    assert.equal(afterCrash.round.nonce, 2);
    assert.deepEqual(afterCrash.round.bets.map(bet => [bet.slot, bet.bet, bet.autoTarget]), [[2, 5, 2]]);
    assert.equal(afterCrash.round.queuedBets.length, 0);
    assert.equal(afterCrash.tokens, 85);
    assert.equal(db.prepare("SELECT status FROM aviator_queued_bets WHERE request_id = 'queue-next-slot-two'").get().status, 'started');
    assert.equal(aviatorRoundHistory(db, candidate).rounds.length, 1);
  } finally {
    db.close();
  }
});

test('queued next-round bets cancel idempotently and refund the reserved virtual balance', () => {
  const db = makeDb(30);
  const { candidate } = chosenUserForCrash(value => value >= 4 && value < 1000);
  try {
    const now = 2_700_000;
    const started = aviatorStartRound(db, candidate, {
      requestId: 'queue-cancel-current', slot: 1, bet: 5, mode: 'manual',
    }, now);
    const inFlightAt = started.startAt + 100;
    aviatorResumeRound(db, candidate, inFlightAt);
    const body = {
      requestId: 'queue-cancel-next', roundId: started.roundId,
      slot: 2, bet: 4, mode: 'manual',
    };
    const queued = aviatorQueueNextBet(db, candidate, body, inFlightAt + 10);
    assert.equal(queued.tokens, 21);
    assert.equal(queued.queuedBets.length, 1);

    const cancelled = aviatorCancelQueuedBet(db, candidate, { roundId: started.roundId, slot: 2 }, inFlightAt + 20);
    assert.equal(cancelled.status, 'flying');
    assert.equal(cancelled.tokens, 25);
    assert.equal(cancelled.queuedBets.length, 0);
    const retry = aviatorCancelQueuedBet(db, candidate, { roundId: started.roundId, slot: 2 }, inFlightAt + 30);
    assert.equal(retry.tokens, 25);
    assert.equal(db.prepare("SELECT status FROM aviator_queued_bets WHERE request_id = 'queue-cancel-next'").get().status, 'cancelled');
  } finally {
    db.close();
  }
});

test('server advances auto cashouts, settles manual cashouts, records history, and replays the same seed', () => {
  const db = makeDb(100);
  const { candidate, point } = chosenUserForCrash(value => value >= 4 && value < 1000);
  try {
    const now = 3_000_000;
    const started = aviatorStartRound(db, candidate, {
      requestId: 'settlement-auto', slot: 1, bet: 10, mode: 'auto', target: 2,
    }, now);
    const joined = aviatorJoinRound(db, candidate, {
      requestId: 'settlement-manual', roundId: started.roundId,
      slot: 2, bet: 5, mode: 'manual',
    }, now + 100);
    assert.equal(joined.tokens, 85);
    assert.ok(point > 2);

    const autoAt = started.startAt + aviatorTargetElapsedMs(2);
    const afterAuto = aviatorResumeRound(db, candidate, autoAt);
    assert.equal(afterAuto.round.status, 'flying');
    assert.equal(afterAuto.round.bets.find(bet => bet.slot === 1).status, 'collected');
    assert.equal(afterAuto.round.bets.find(bet => bet.slot === 1).elapsedMs, aviatorTargetElapsedMs(2));
    assert.equal(afterAuto.tokens, 105);

    const manualElapsed = 5_000;
    const manualAt = started.startAt + manualElapsed;
    const manual = aviatorCashout(db, candidate, { roundId: started.roundId, slot: 2 }, manualAt);
    const manualWin = aviatorPayout(5, aviatorMultiplierForElapsed(manualElapsed));
    assert.equal(manual.status, 'flying');
    assert.equal(manual.tokens, 105 + manualWin);
    assert.equal(manual.bets.find(bet => bet.slot === 2).win, manualWin);

    const crashAt = db.prepare('SELECT crash_at FROM aviator_rounds WHERE id = ?').get(started.roundId).crash_at;
    assert.equal(crashAt, started.startAt + aviatorCrashElapsedMs(point));
    const settled = aviatorResumeRound(db, candidate, crashAt);
    assert.equal(settled.active, false);
    assert.equal(settled.round.status, 'settled');
    assert.equal(settled.round.crashPoint, point);
    assert.equal(settled.tokens, 105 + manualWin);
    assert.equal(db.prepare('SELECT bet, win FROM sim_spins WHERE game_id = ?').get(AVIATOR23_ID).bet, 15);

    const history = aviatorRoundHistory(db, candidate);
    assert.equal(history.rounds.length, 1);
    assert.equal(history.stats.rounds, 1);
    assert.equal(history.stats.wins, 2);
    assert.equal(history.stats.losses, 0);
    assert.equal(history.stats.wagered, 15);
    assert.equal(history.stats.returned, 20 + manualWin);

    const spinId = settled.round.spinId;
    const replay = verifySpinBySeed(db, { spinId });
    assert.equal(replay.gameId, AVIATOR23_ID);
    assert.equal(replay.matched, true);
    assert.equal(replay.crashPoint, point);
    assert.equal(replay.totalWin, 20 + manualWin);
    assert.equal(replay.aviatorBets.length, 2);
    assert.match(replay.modelAssumptions, /not official or recovered Spribe\/Aviator odds/i);
  } finally {
    db.close();
  }
});

test('cashout at or after a sub-1× crash cannot win, and recorded loss replays correctly', () => {
  const db = makeDb(10);
  const { candidate, point } = chosenUserForCrash(value => value < 1);
  try {
    const started = aviatorStartRound(db, candidate, {
      requestId: 'instant-crash', slot: 1, bet: 5, mode: 'manual',
    }, 4_000_000);
    assert.ok(point < 1);
    const result = aviatorCashout(db, candidate, {
      roundId: started.roundId, slot: 1,
    }, started.startAt);
    assert.equal(result.status, 'settled');
    assert.equal(result.bets[0].status, 'lost');
    assert.equal(result.tokens, 5);
    const replay = verifySpinBySeed(db, { spinId: result.spinId });
    assert.equal(replay.matched, true);
    assert.equal(replay.totalWin, 0);
    assert.equal(replay.crashPoint, point);
  } finally {
    db.close();
  }
});

test('Aviator Math Lab exposes only the local model and notable samples replay deterministically', () => {
  const db = makeDb(10);
  try {
    const config = labAllConfigs()[AVIATOR23_ID];
    assert.deepEqual(config.bets, [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000]);
    assert.ok(config.modes.some(mode => mode.id === 'auto_2' && mode.target === 2));

    const run = runLabSimulation(db, 7, {
      gameId: AVIATOR23_ID, spins: 300, bet: 1, mode: 'auto_2', seed: 'aviator-lab-seed',
    });
    assert.equal(run.gameId, AVIATOR23_ID);
    assert.equal(run.spins, 300);
    assert.match(run.modelAssumptions, /not official or recovered Spribe\/Aviator odds/i);
    assert.equal(run.featureRateLabel, 'auto-target hit rate');
    assert.ok(Number.isFinite(run.totalRtp));

    const sample = run.notableSpins[0];
    assert.ok(sample);
    const replay = verifySpinBySeed(db, {
      gameId: AVIATOR23_ID, seed: sample.seed, bet: run.bet, mode: run.mode,
    });
    assert.equal(replay.gameId, AVIATOR23_ID);
    assert.equal(replay.totalWin, sample.win);
    assert.equal(replay.crashPoint, replay.rounds[0].crashPoint);
    assert.match(replay.modelAssumptions, /not official or recovered Spribe\/Aviator odds/i);
    assert.equal(listLabRuns(db, 1)[0].gameId, AVIATOR23_ID);
  } finally {
    db.close();
  }
});
