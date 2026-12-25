export const DEMO_HOUSE_EDGE = 0.03;
export const DEMO_MAX_CRASH = 1000;
export const DEMO_TIME_CONSTANT_MS = 5000;

function validateEdge(edge) {
  if (!Number.isFinite(edge) || edge < 0 || edge >= 1) {
    throw new RangeError('house edge must be in [0, 1)');
  }
}

/**
 * Map one uniform sample U in [0, 1) to this teaching model's crash point:
 * C = (1 - h) / (1 - U), capped at 1000x for the visual demo.
 */
export function crashPointFromUniform(uniform, edge = DEMO_HOUSE_EDGE) {
  validateEdge(edge);
  if (!Number.isFinite(uniform) || uniform < 0 || uniform >= 1) {
    throw new RangeError('uniform sample must be in [0, 1)');
  }
  return Math.min((1 - edge) / (1 - uniform), DEMO_MAX_CRASH);
}

export function sampleCrashPoint(random = Math.random, edge = DEMO_HOUSE_EDGE) {
  if (typeof random !== 'function') throw new TypeError('random must be a function');
  return crashPointFromUniform(random(), edge);
}

/** Probability the model reaches x before it crashes, for supported x >= 1. */
export function probabilityToReach(target, edge = DEMO_HOUSE_EDGE) {
  validateEdge(edge);
  if (!Number.isFinite(target) || target < 1 || target > DEMO_MAX_CRASH) {
    throw new RangeError(`target must be in [1, ${DEMO_MAX_CRASH}]`);
  }
  return Math.min(1, (1 - edge) / target);
}

/** Gross returned credits for a fixed auto-cashout target, before rounding. */
export function expectedGrossReturn(bet, target, edge = DEMO_HOUSE_EDGE) {
  if (!Number.isFinite(bet) || bet < 0) throw new RangeError('bet must be non-negative');
  return bet * target * probabilityToReach(target, edge);
}

export function multiplierAt(elapsedMs, timeConstantMs = DEMO_TIME_CONSTANT_MS) {
  if (!Number.isFinite(elapsedMs)) throw new RangeError('elapsed time must be finite');
  if (!Number.isFinite(timeConstantMs) || timeConstantMs <= 0) {
    throw new RangeError('time constant must be positive');
  }
  return Math.exp(Math.max(0, elapsedMs) / timeConstantMs);
}
