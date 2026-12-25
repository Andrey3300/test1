import {
  DEMO_HOUSE_EDGE,
  DEMO_MAX_CRASH,
  DEMO_TIME_CONSTANT_MS,
  crashPointFromUniform,
  multiplierAt,
} from '../games/23-aviator/demo-model.mjs';

export const AVIATOR23_ID = '23-aviator';
export const AVIATOR23_SEED_TAG = 'aviator-local-v1';
export const AVIATOR23_COUNTDOWN_MS = 1400;
export const AVIATOR23_TIME_CONSTANT_MS = DEMO_TIME_CONSTANT_MS;
export const AVIATOR23_MIN_BET = 1;
export const AVIATOR23_MAX_BET = 1000;
export const AVIATOR23_MIN_TARGET = 1.01;
export const AVIATOR23_MAX_TARGET = 50;
export const AVIATOR23_MODEL_ASSUMPTIONS =
  'Independent local FUN MODE model: C = min(1000, 0.97 / (1 − U)), a chosen 3% teaching margin (97% idealized RTP), and exponential display growth. These are sandbox assumptions, not official or recovered Spribe/Aviator odds, payouts, or RTP.';

export const AVIATOR23_LAB_MODES = Object.freeze([
  { id: 'auto_1_5', label: 'Auto cashout · 1.50×', target: 1.5, mult: 1 },
  { id: 'auto_2', label: 'Auto cashout · 2.00×', target: 2, mult: 1 },
  { id: 'auto_3', label: 'Auto cashout · 3.00×', target: 3, mult: 1 },
  { id: 'auto_5', label: 'Auto cashout · 5.00×', target: 5, mult: 1 },
  { id: 'auto_10', label: 'Auto cashout · 10.00×', target: 10, mult: 1 },
  { id: 'auto_50', label: 'Auto cashout · 50.00×', target: 50, mult: 1 },
]);

export const aviatorRound2 = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export function aviatorValidateTarget(value) {
  const target = Number(value);
  if (!Number.isFinite(target) || target < AVIATOR23_MIN_TARGET || target > AVIATOR23_MAX_TARGET) return null;
  return Math.round(target * 100) / 100;
}

export function aviatorCrashPoint(random) {
  if (typeof random !== 'function') throw new TypeError('random must be a function');
  return crashPointFromUniform(random(), DEMO_HOUSE_EDGE);
}

export function aviatorCrashElapsedMs(crashPoint) {
  const crash = Number(crashPoint);
  if (!Number.isFinite(crash) || crash < 0 || crash > DEMO_MAX_CRASH) throw new RangeError('Invalid Aviator crash point');
  if (crash < 1) return 0;
  return Math.round(AVIATOR23_TIME_CONSTANT_MS * Math.log(crash));
}

export function aviatorTargetElapsedMs(target) {
  const value = aviatorValidateTarget(target);
  if (value == null) throw new RangeError('Invalid Aviator auto-cashout target');
  return Math.round(AVIATOR23_TIME_CONSTANT_MS * Math.log(value));
}

export function aviatorMultiplierForElapsed(elapsedMs) {
  const value = Math.min(DEMO_MAX_CRASH, multiplierAt(Math.max(0, Number(elapsedMs) || 0), AVIATOR23_TIME_CONSTANT_MS));
  return Math.max(1, Math.floor((value + 1e-10) * 100) / 100);
}

export function aviatorPayout(bet, multiplier) {
  const amount = Number(bet) * Number(multiplier);
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError('Invalid Aviator payout');
  return Math.floor((amount + 1e-9) * 100) / 100;
}

/** One fixed-target sample used by the admin math lab and deterministic replay. */
export function aviatorLabSpin(random, bet, target) {
  const stake = aviatorRound2(bet);
  const cashoutTarget = aviatorValidateTarget(target);
  if (!Number.isFinite(stake) || stake <= 0 || cashoutTarget == null) throw new RangeError('Invalid Aviator simulation inputs');
  const crashPoint = aviatorCrashPoint(random);
  const collected = crashPoint >= cashoutTarget;
  const win = collected ? aviatorPayout(stake, cashoutTarget) : 0;
  return {
    totalWin: win,
    baseWin: win,
    featureWin: 0,
    crashPoint,
    modelGrade: 'approx',
    model: AVIATOR23_MODEL_ASSUMPTIONS,
    modelAssumptions: AVIATOR23_MODEL_ASSUMPTIONS,
    bets: [{ slot: 1, bet: stake, autoTarget: cashoutTarget, status: collected ? 'collected' : 'lost', settleType: collected ? 'auto' : 'crash', collectedAt: collected ? cashoutTarget : null, win }],
  };
}

/** Replays a settled cashout from a server seed plus the recorded player action times. */
export function aviatorReplaySpin(random, bet, options = {}) {
  const crashPoint = aviatorCrashPoint(random);
  const crashElapsedMs = aviatorCrashElapsedMs(crashPoint);
  const rawBets = Array.isArray(options.bets) ? options.bets : [];
  let totalWin = 0;
  let matched = rawBets.length > 0;
  const seenSlots = new Set();
  const bets = rawBets.map(raw => {
    const stake = aviatorRound2(raw.bet);
    const slot = Number(raw.slot);
    const autoTarget = raw.autoTarget == null ? null : aviatorValidateTarget(raw.autoTarget);
    let multiplier = null;
    let win = 0;
    const status = String(raw.status || 'lost');
    if (!Number.isInteger(slot) || slot < 1 || slot > 2 || seenSlots.has(slot)) matched = false;
    seenSlots.add(slot);
    if (!Number.isFinite(stake) || stake <= 0 || !['collected', 'lost'].includes(status) ||
        (raw.autoTarget != null && autoTarget == null)) matched = false;
    if (status === 'collected') {
      if (raw.settleType === 'auto') {
        const expectedElapsed = autoTarget == null ? null : aviatorTargetElapsedMs(autoTarget);
        if (autoTarget == null || crashPoint < autoTarget || Number(raw.elapsedMs) !== expectedElapsed ||
            Number(raw.collectedAt) !== autoTarget) matched = false;
        else multiplier = autoTarget;
      } else if (raw.settleType === 'manual') {
        const elapsedMs = Number(raw.elapsedMs);
        if (!Number.isSafeInteger(elapsedMs) || elapsedMs < 0 || elapsedMs >= crashElapsedMs) matched = false;
        else multiplier = aviatorMultiplierForElapsed(elapsedMs);
        if (multiplier != null && Number(raw.collectedAt) !== multiplier) matched = false;
      } else {
        matched = false;
      }
      if (multiplier != null) win = aviatorPayout(stake, multiplier);
    } else if (raw.settleType !== 'crash' || raw.elapsedMs != null || raw.collectedAt != null) {
      matched = false;
    }
    if (aviatorRound2(raw.win) !== win) matched = false;
    totalWin = aviatorRound2(totalWin + win);
    return {
      slot,
      bet: stake,
      autoTarget,
      status,
      settleType: raw.settleType || (status === 'lost' ? 'crash' : 'manual'),
      elapsedMs: raw.elapsedMs == null ? null : Number(raw.elapsedMs),
      collectedAt: multiplier,
      win,
    };
  });
  const expectedTotal = Number(options.totalWin);
  if (!Number.isFinite(expectedTotal) || Math.abs(totalWin - aviatorRound2(expectedTotal)) > 0.001) matched = false;
  return {
    totalWin,
    baseWin: totalWin,
    featureWin: 0,
    crashPoint,
    crashElapsedMs,
    bets,
    modelGrade: 'approx',
    model: AVIATOR23_MODEL_ASSUMPTIONS,
    modelAssumptions: AVIATOR23_MODEL_ASSUMPTIONS,
    replayMatched: matched,
  };
}
