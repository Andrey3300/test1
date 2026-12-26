export const JETX_ID = '24-jetx';
export const JETX_SEED_TAG = 'jetx-local-v1';
export const JETX_MIN_BET = 1;
export const JETX_MAX_BET = 1000;
export const JETX_MAX_CRASH = 1000;
export const JETX_TIME_CONSTANT_MS = 5000;
export const JETX_MIN_TARGET = 1.01;
export const JETX_MAX_TARGET = 100;
export const JETX_HOUSE_EDGE = 0.035;
export const JETX_MODEL_ASSUMPTIONS =
  'Independent local JetX-style FUN MODE model, not recovered SmartSoft/JetX mathematics. Crash point C = floor-to-cent(min(1000, 0.965 / (1 − U))); fixed-target gross return is 96.5% before cash rounding for supported targets. The 96.5% is a local design target, not a certified or provider-confirmed RTP. The source archive contains client assets but no Board.aspx game backend.';

export const jetxRound2 = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export function jetxValidateTarget(value) {
  const target = Number(value);
  if (!Number.isFinite(target) || target < JETX_MIN_TARGET || target > JETX_MAX_TARGET) return null;
  return Math.round(target * 100) / 100;
}

export function jetxCrashPoint(random) {
  if (typeof random !== 'function') throw new TypeError('random must be a function');
  const uniform = Number(random());
  if (!Number.isFinite(uniform) || uniform < 0 || uniform >= 1) throw new RangeError('Random sample must be in [0, 1)');
  const raw = Math.min(JETX_MAX_CRASH, (1 - JETX_HOUSE_EDGE) / (1 - uniform));
  return Math.floor((raw + 1e-10) * 100) / 100;
}

export function jetxCrashElapsedMs(crashPoint) {
  const crash = Number(crashPoint);
  if (!Number.isFinite(crash) || crash < 0 || crash > JETX_MAX_CRASH) throw new RangeError('Invalid JetX crash point');
  if (crash < 1) return 0;
  return Math.round(JETX_TIME_CONSTANT_MS * Math.log(crash));
}

export function jetxTargetElapsedMs(target) {
  const value = jetxValidateTarget(target);
  if (value == null) throw new RangeError('Invalid JetX auto-cashout target');
  return Math.round(JETX_TIME_CONSTANT_MS * Math.log(value));
}

export function jetxMultiplierForElapsed(elapsedMs) {
  const elapsed = Number(elapsedMs);
  if (!Number.isFinite(elapsed)) throw new RangeError('Elapsed time must be finite');
  const value = Math.min(JETX_MAX_CRASH, Math.exp(Math.max(0, elapsed) / JETX_TIME_CONSTANT_MS));
  return Math.max(1, Math.floor((value + 1e-10) * 100) / 100);
}

export function jetxPayout(bet, multiplier) {
  const amount = Number(bet) * Number(multiplier);
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError('Invalid JetX payout');
  return Math.floor((amount + 1e-9) * 100) / 100;
}
