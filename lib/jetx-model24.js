import {
  JETX_ID,
  JETX_MAX_BET,
  JETX_MIN_BET,
  JETX_MAX_CRASH,
  JETX_TIME_CONSTANT_MS,
  JETX_MIN_TARGET,
  JETX_MAX_TARGET,
  JETX_HOUSE_EDGE,
  JETX_MODEL_ASSUMPTIONS,
  JETX_SEED_TAG,
  jetxCrashElapsedMs,
  jetxCrashPoint,
  jetxMultiplierForElapsed,
  jetxPayout,
  jetxTargetElapsedMs,
  jetxValidateTarget,
  jetxRound2,
} from './jetx-model24-core.js';

export {
  JETX_ID,
  JETX_MAX_BET,
  JETX_MIN_BET,
  JETX_MAX_CRASH,
  JETX_TIME_CONSTANT_MS,
  JETX_MIN_TARGET,
  JETX_MAX_TARGET,
  JETX_HOUSE_EDGE,
  JETX_MODEL_ASSUMPTIONS,
  JETX_SEED_TAG,
  jetxCrashElapsedMs,
  jetxCrashPoint,
  jetxMultiplierForElapsed,
  jetxPayout,
  jetxTargetElapsedMs,
  jetxValidateTarget,
  jetxRound2,
};

export const JETX_COUNTDOWN_MS = 1800;
export const JETX_LAB_MODES = Object.freeze([
  { id: 'auto_1_5', label: 'Auto cashout · 1.50×', target: 1.5, mult: 1 },
  { id: 'auto_2', label: 'Auto cashout · 2.00×', target: 2, mult: 1 },
  { id: 'auto_3', label: 'Auto cashout · 3.00×', target: 3, mult: 1 },
  { id: 'auto_5', label: 'Auto cashout · 5.00×', target: 5, mult: 1 },
  { id: 'auto_10', label: 'Auto cashout · 10.00×', target: 10, mult: 1 },
  { id: 'auto_25', label: 'Auto cashout · 25.00×', target: 25, mult: 1 },
  { id: 'auto_50', label: 'Auto cashout · 50.00×', target: 50, mult: 1 },
  { id: 'auto_100', label: 'Auto cashout · 100.00×', target: 100, mult: 1 },
]);

export const JETX_META = Object.freeze({
  id: JETX_ID,
  name: 'JetX',
  provider: 'SmartSoft',
  engine: 'crash',
  grid: 'single crash round',
  lines: 0,
  payBasis: 'bet',
  syms: [],
  fs: 'Two local virtual-bet slots, manual collection or a fixed auto-cashout target. The site server generates the round and settles every bet.',
  specials: JETX_MODEL_ASSUMPTIONS,
  rtpPub: null,
  hitFreq: null,
  vol: 'Model-dependent',
  maxWinX: JETX_MAX_CRASH,
  source: 'Independent local JetX-style crash model; the archived client did not include the original Board.aspx game backend.',
});

/** Probability the local crash model reaches an auto-cashout target. */
export function jetxProbabilityToReach(target) {
  const value = jetxValidateTarget(target);
  if (value == null) throw new RangeError('Invalid JetX auto-cashout target');
  return Math.min(1, (1 - JETX_HOUSE_EDGE) / value);
}

/** Idealized gross return before cent rounding, for a fixed target. */
export function jetxExpectedGrossReturn(bet, target) {
  const stake = Number(bet);
  const value = jetxValidateTarget(target);
  if (!Number.isFinite(stake) || stake < 0 || value == null) throw new RangeError('Invalid JetX expected-return inputs');
  return stake * value * jetxProbabilityToReach(value);
}

export function jetxLabSpin(random, bet, target) {
  const stake = jetxRound2(bet);
  const cashoutTarget = jetxValidateTarget(target);
  if (!Number.isFinite(stake) || stake < JETX_MIN_BET || stake > JETX_MAX_BET || cashoutTarget == null) {
    throw new RangeError('Invalid JetX simulation inputs');
  }
  const crashPoint = jetxCrashPoint(random);
  const collected = crashPoint >= cashoutTarget;
  const win = collected ? jetxPayout(stake, cashoutTarget) : 0;
  return {
    totalWin: win,
    baseWin: win,
    featureWin: 0,
    crashPoint,
    modelGrade: 'approx',
    model: JETX_MODEL_ASSUMPTIONS,
    modelAssumptions: JETX_MODEL_ASSUMPTIONS,
    bets: [{
      slot: 1,
      bet: stake,
      autoTarget: cashoutTarget,
      status: collected ? 'collected' : 'lost',
      settleType: collected ? 'auto' : 'crash',
      elapsedMs: collected ? jetxTargetElapsedMs(cashoutTarget) : null,
      collectedAt: collected ? cashoutTarget : null,
      win,
    }],
  };
}

/** Replays a settled JetX-style round from the saved seed and player actions. */
export function jetxReplaySpin(random, bet, options = {}) {
  const crashPoint = jetxCrashPoint(random);
  const crashElapsedMs = jetxCrashElapsedMs(crashPoint);
  const rawBets = Array.isArray(options.bets) ? options.bets : [];
  const seenSlots = new Set();
  let totalWin = 0;
  let matched = rawBets.length > 0;
  const bets = rawBets.map(raw => {
    const stake = jetxRound2(raw.bet);
    const slot = Number(raw.slot);
    const autoTarget = raw.autoTarget == null ? null : jetxValidateTarget(raw.autoTarget);
    const status = String(raw.status || 'lost');
    let multiplier = null;
    let win = 0;

    if (!Number.isInteger(slot) || slot < 1 || slot > 2 || seenSlots.has(slot)) matched = false;
    seenSlots.add(slot);
    if (!Number.isFinite(stake) || stake < JETX_MIN_BET || stake > JETX_MAX_BET ||
        !['collected', 'lost'].includes(status) || (raw.autoTarget != null && autoTarget == null)) matched = false;

    if (status === 'collected') {
      if (raw.settleType === 'auto') {
        const expectedElapsed = autoTarget == null ? null : jetxTargetElapsedMs(autoTarget);
        if (autoTarget == null || crashPoint < autoTarget || Number(raw.elapsedMs) !== expectedElapsed ||
            Number(raw.collectedAt) !== autoTarget) matched = false;
        else multiplier = autoTarget;
      } else if (raw.settleType === 'manual') {
        const elapsedMs = Number(raw.elapsedMs);
        if (!Number.isSafeInteger(elapsedMs) || elapsedMs < 0 || elapsedMs >= crashElapsedMs) matched = false;
        else multiplier = jetxMultiplierForElapsed(elapsedMs);
        if (multiplier != null && Number(raw.collectedAt) !== multiplier) matched = false;
      } else {
        matched = false;
      }
      if (multiplier != null) win = jetxPayout(stake, multiplier);
    } else if (raw.settleType !== 'crash' || raw.elapsedMs != null || raw.collectedAt != null) {
      matched = false;
    }

    if (jetxRound2(raw.win) !== win) matched = false;
    totalWin = jetxRound2(totalWin + win);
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
  if (!Number.isFinite(expectedTotal) || Math.abs(totalWin - jetxRound2(expectedTotal)) > 0.001) matched = false;
  return {
    totalWin,
    baseWin: totalWin,
    featureWin: 0,
    crashPoint,
    crashElapsedMs,
    bets,
    modelGrade: 'approx',
    model: JETX_MODEL_ASSUMPTIONS,
    modelAssumptions: JETX_MODEL_ASSUMPTIONS,
    replayMatched: matched,
  };
}
