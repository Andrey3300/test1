// Fortune Ox deterministic evaluator and settlement verifier.
// 3-4-3 active grid (12-slot native rl with dummy 99 at indices 3 and 11),
// 10 fixed bet lines, full-screen x10 multiplier modulo WILD (0),
// and synchronized outer reels (R1 === R3) respinning until a win occurs.
import fs from 'node:fs';

const native = JSON.parse(fs.readFileSync(new URL('./ox-rules21.json', import.meta.url), 'utf8'));

export const OX_PAYS = Object.freeze({ ...native.linePayoutMultipliers });
export const OX_LINES = Object.freeze(
  Object.fromEntries(Object.entries(native.lines).map(([n, p]) => [n, Object.freeze(p)]))
);
export const OX_LINE_ENTRIES = Object.freeze(
  Object.entries(native.lines).map(([n, p]) => [Number(n), Object.freeze(p)])
);
export const OX_ACTIVE_POSITIONS = Object.freeze([...native.activePositions]);
export const OX_VALID_SYMBOLS = new Set([0, 2, 3, 4, 5, 6, 7]);

const money = n => (n === 0 ? 0 : Math.round(n) / 100);

export function oxStake(coin, level) {
  if (
    typeof coin !== 'number' ||
    !Number.isFinite(coin) ||
    coin <= 0 ||
    coin > 1000000 ||
    Math.abs(coin * 100 - Math.round(coin * 100)) > 1e-7 ||
    !Number.isInteger(level) ||
    level < native.minLevel ||
    level > native.maxLevel
  ) {
    throw RangeError('Invalid Ox stake');
  }
  const lineCents = Math.round(coin * 100) * level;
  const betCents = lineCents * native.betLines;
  return { coin, level, lineCents, betCents, bet: money(betCents) };
}

export function canFastMatch(cells) {
  let target = null;
  for (let i = 0; i < cells.length; i++) {
    const s = cells[i];
    if (s === native.wild) continue;
    if (target === null) target = s;
    else if (s !== target) return false;
  }
  return true;
}

export function oxGwt(winCents, betCents) {
  if (!(winCents > 0) || !(betCents > 0)) return -1;
  const x = winCents / betCents;
  if (x < 3 - 1e-9) return -1;
  if (x < 5 - 1e-9) return 1;
  if (x < 15 - 1e-9) return 2;
  if (x < 35 - 1e-9) return 3;
  return 4;
}

export function assertValidOxGrid(rl) {
  if (!Array.isArray(rl) || rl.length !== 12) throw RangeError('Invalid Ox 12-slot reel layout');
  if (rl[3] !== native.dummy || rl[11] !== native.dummy) {
    throw RangeError('Invalid Ox dummy padding positions');
  }
  for (const idx of native.activePositions) {
    if (!OX_VALID_SYMBOLS.has(rl[idx])) throw RangeError('Invalid Ox symbol at index ' + idx);
  }
}

export function evaluateOxLines(rl, coin, level) {
  assertValidOxGrid(rl);
  const stake = oxStake(coin, level);
  const wins = [];
  let lineUnits = 0;

  for (const [line, positions] of OX_LINE_ENTRIES) {
    let target = null;
    let ok = true;
    for (let i = 0; i < 3; i++) {
      const s = rl[positions[i]];
      if (s === native.wild) continue;
      if (target === null) target = s;
      else if (s !== target) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    const symbol = target === null ? native.wild : target;
    const payout = OX_PAYS[symbol];
    if (payout === undefined) continue;
    const winCents = payout * stake.lineCents;
    lineUnits += payout;
    wins.push({
      line,
      positions: [...positions],
      symbol,
      payout,
      winCents,
      win: money(winCents),
    });
  }

  const activeSymbols = native.activePositions.map(i => rl[i]);
  const multiplierEligible = canFastMatch(activeSymbols);
  const multiplier = multiplierEligible ? native.screenMultiplier : 1;
  const lineWinCents = wins.reduce((sum, w) => sum + w.winCents, 0);
  const totalWinCents = lineWinCents * multiplier;
  const r1 = [rl[0], rl[1], rl[2]];
  const r2 = [rl[4], rl[5], rl[6], rl[7]];
  const r3 = [rl[8], rl[9], rl[10]];

  return {
    ...stake,
    grid: [...rl],
    r1,
    r2,
    r3,
    wins,
    lineUnits,
    totalUnits: lineUnits * multiplier,
    lineWinCents,
    lineWin: money(lineWinCents),
    multiplierEligible,
    multiplier,
    totalWinCents,
    totalWin: money(totalWinCents),
    gwt: oxGwt(totalWinCents, stake.betCents),
  };
}

export function calculateOxSettlement({ rl, coin, level, from, to }) {
  if (![1, 4].includes(from) || ![1, 4].includes(to)) {
    throw RangeError('Unknown Ox state');
  }
  const evaluated = evaluateOxLines(rl, coin, level);
  const debitCents = from === 1 ? evaluated.betCents : 0;
  const pending = to === 4;
  if (pending && evaluated.totalWinCents !== 0) {
    throw RangeError('Pending Ox state cannot have a non-zero win');
  }
  if (from === 4 && to === 1 && evaluated.totalWinCents === 0) {
    throw RangeError('Terminal Ox respin frame must win');
  }
  const creditCents = pending ? 0 : evaluated.totalWinCents;
  return {
    ...evaluated,
    from,
    to,
    pending,
    debitCents,
    debit: money(debitCents),
    creditCents,
    credit: money(creditCents),
    net: money(creditCents - debitCents),
  };
}
