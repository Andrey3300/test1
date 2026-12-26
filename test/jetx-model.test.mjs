import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JETX_HOUSE_EDGE,
  JETX_MAX_CRASH,
  JETX_MODEL_ASSUMPTIONS,
  JETX_SEED_TAG,
  jetxCrashElapsedMs,
  jetxCrashPoint,
  jetxExpectedGrossReturn,
  jetxLabSpin,
  jetxMultiplierForElapsed,
  jetxPayout,
  jetxProbabilityToReach,
  jetxReplaySpin,
  jetxTargetElapsedMs,
  jetxValidateTarget,
} from '../lib/jetx-model24.js';
import { mulberry32, seedFrom } from '../lib/engine21.js';
import { labAllConfigs, resolveLabMode } from '../lib/spin-seeds.js';

test('JetX local crash math is deterministic, bounded, and explicitly non-provider math', () => {
  assert.equal(JETX_HOUSE_EDGE, 0.035);
  assert.equal(jetxCrashPoint(() => 0), 0.96);
  assert.equal(jetxCrashPoint(() => 0.5), 1.93);
  assert.equal(jetxCrashPoint(() => 0.75), 3.86);
  assert.equal(jetxCrashPoint(() => 0.99999), JETX_MAX_CRASH);
  assert.throws(() => jetxCrashPoint(() => 1), /\[0, 1\)/);
  assert.throws(() => jetxCrashPoint(0.5), /function/);
  assert.match(JETX_MODEL_ASSUMPTIONS, /96\.5%/);
  assert.match(JETX_MODEL_ASSUMPTIONS, /not recovered SmartSoft\/JetX mathematics/i);
  assert.match(JETX_MODEL_ASSUMPTIONS, /Board\.aspx/);
});

test('fixed-target probability and expected return match the local 96.5% design target', () => {
  for (const target of [1.01, 1.5, 2, 3.75, 25, 100]) {
    assert.ok(Math.abs(jetxProbabilityToReach(target) - 0.965 / target) < 1e-12);
    assert.ok(Math.abs(jetxExpectedGrossReturn(10, target) - 9.65) < 1e-10);
    assert.equal(jetxValidateTarget(target), target);
  }
  assert.equal(jetxValidateTarget(1), null);
  assert.equal(jetxValidateTarget(100.01), null);
  assert.throws(() => jetxProbabilityToReach(1), /target/i);
});

test('display multiplier, time conversion, and cent-safe payout are consistent', () => {
  const elapsed = jetxTargetElapsedMs(2);
  assert.equal(jetxMultiplierForElapsed(elapsed), 2);
  assert.equal(jetxCrashElapsedMs(0.96), 0);
  assert.equal(jetxCrashElapsedMs(2), Math.round(5000 * Math.log(2)));
  assert.equal(jetxPayout(10, 1.99), 19.9);
  assert.throws(() => jetxTargetElapsedMs(1), /target/i);
});

test('auto and manual settlement replay verifies saved action details and rejects tampering', () => {
  const collected = jetxLabSpin(() => 0.75, 10, 2);
  assert.equal(collected.crashPoint, 3.86);
  assert.equal(collected.totalWin, 20);
  assert.equal(collected.bets[0].status, 'collected');
  assert.equal(jetxReplaySpin(() => 0.75, 10, { bets: collected.bets, totalWin: 20 }).replayMatched, true);
  assert.equal(jetxReplaySpin(() => 0.75, 10, {
    bets: [{ ...collected.bets[0], win: 19 }], totalWin: 19,
  }).replayMatched, false);

  const manualElapsed = 3600;
  const manualMultiplier = jetxMultiplierForElapsed(manualElapsed);
  const manualBet = {
    slot: 1,
    bet: 5,
    autoTarget: null,
    status: 'collected',
    settleType: 'manual',
    elapsedMs: manualElapsed,
    collectedAt: manualMultiplier,
    win: jetxPayout(5, manualMultiplier),
  };
  const manual = jetxReplaySpin(() => 0.75, 5, { bets: [manualBet], totalWin: manualBet.win });
  assert.equal(manual.replayMatched, true);
  const afterCrash = jetxReplaySpin(() => 0.75, 5, {
    bets: [{ ...manualBet, elapsedMs: jetxCrashElapsedMs(3.86) + 1 }], totalWin: manualBet.win,
  });
  assert.equal(afterCrash.replayMatched, false);
});

test('JetX is registered in the admin math lab and its theoretical sample converges near target', () => {
  const config = labAllConfigs()['24-jetx'];
  assert.deepEqual(config.modes.map(mode => mode.id), ['auto_1_5', 'auto_2', 'auto_3', 'auto_5', 'auto_10', 'auto_25', 'auto_50', 'auto_100']);
  assert.equal(resolveLabMode('24-jetx', 10, 'auto_2').modeObj.target, 2);
  assert.throws(() => resolveLabMode('24-jetx', 0.5, 'auto_2'), { status: 400 });

  const random = mulberry32(seedFrom('jetx-96.5-test', JETX_SEED_TAG, 1));
  const spins = 300_000;
  let returned = 0;
  for (let i = 0; i < spins; i++) returned += jetxLabSpin(random, 1, 2).totalWin;
  const sampleRtp = returned / spins;
  assert.ok(Math.abs(sampleRtp - 0.965) < 0.009, `Expected sample near 96.5%, got ${(sampleRtp * 100).toFixed(3)}%`);
});
