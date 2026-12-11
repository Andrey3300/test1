// Fortune Ox closed-form probabilistic profile (game 98 / 14-fortune-ox).
// Base reels use the 1,661 sanitized non-trigger frames plus minimal missing uniform
// stacks; respin reels roll synchronized outer reels (R1 === R3) and middle reel R2
// independently until a winning frame occurs.
// Expected RTP is computed in exact closed form over all reel-window cross products
// with zero arbitrary payout scaling.
import fs from 'node:fs';
import { OX_PAYS, OX_LINE_ENTRIES } from './ox-rules21.js';

const data = JSON.parse(fs.readFileSync(new URL('./ox-data21.json', import.meta.url), 'utf8'));

function packWindows(rows, len) {
  return rows.map(row => ({
    cells: Object.freeze(row.slice(0, len)),
    weight: row[len],
  }));
}

export const OX_BASE_R1 = Object.freeze(packWindows(data.baseR1, 3));
export const OX_BASE_R2 = Object.freeze(packWindows(data.baseR2, 4));
export const OX_BASE_R3 = Object.freeze(packWindows(data.baseR3, 3));
export const OX_RESPIN_OUTER = Object.freeze(packWindows(data.respinOuter, 3));
export const OX_RESPIN_MID = Object.freeze(packWindows(data.respinMid, 4));
export const OX_TRIGGER_OUTER = Object.freeze(packWindows(data.triggerOuter, 3));
export const OX_TRIGGER_MID = Object.freeze(packWindows(data.triggerMid, 4));

export const OX_PROFILE = Object.freeze({
  version: 'ox-v1',
  maxWinX: 2000,
  targetRtp: 0.9675,
  rtfProbability: 0.03, // ~49/1661 observed fake Ox teaser rate when !fs on 1->1
  maxDirectRespinSteps: 24,
});

// Fast zero-allocation evaluator over (r1[3], r2[4], r3[3]) returning raw payout units (bet = 10 units).
const PAY_BY_SYM = [OX_PAYS[0], 0, OX_PAYS[2], OX_PAYS[3], OX_PAYS[4], OX_PAYS[5], OX_PAYS[6], OX_PAYS[7]];
const LINE_IDX = OX_LINE_ENTRIES.map(([, p]) => [
  p[0],
  p[1] - 4,
  p[2] - 8,
]);

function evalTupleUnits(r1, r2, r3) {
  let units = 0;
  for (let l = 0; l < 10; l++) {
    const line = LINE_IDX[l];
    const a = r1[line[0]];
    const b = r2[line[1]];
    const c = r3[line[2]];
    let t = a !== 0 ? a : b !== 0 ? b : c;
    if (a !== 0 && a !== t) continue;
    if (b !== 0 && b !== t) continue;
    if (c !== 0 && c !== t) continue;
    units += PAY_BY_SYM[t];
  }
  if (units === 0) return { units: 0, x10: false };

  let t = 0;
  let x10 = true;
  for (let i = 0; i < 3; i++) {
    const s = r1[i];
    if (s !== 0) {
      if (t === 0) t = s;
      else if (s !== t) { x10 = false; break; }
    }
  }
  if (x10) {
    for (let i = 0; i < 4; i++) {
      const s = r2[i];
      if (s !== 0) {
        if (t === 0) t = s;
        else if (s !== t) { x10 = false; break; }
      }
    }
  }
  if (x10) {
    for (let i = 0; i < 3; i++) {
      const s = r3[i];
      if (s !== 0) {
        if (t === 0) t = s;
        else if (s !== t) { x10 = false; break; }
      }
    }
  }
  return { units: x10 ? units * 10 : units, x10 };
}

function computeBaseExpectation() {
  const w1 = OX_BASE_R1.reduce((s, x) => s + x.weight, 0);
  const w2 = OX_BASE_R2.reduce((s, x) => s + x.weight, 0);
  const w3 = OX_BASE_R3.reduce((s, x) => s + x.weight, 0);
  const totalWeight = w1 * w2 * w3;

  let weightedUnits = 0;
  let hitWeight = 0;
  let x10Weight = 0;

  for (let i = 0; i < OX_BASE_R1.length; i++) {
    const x1 = OX_BASE_R1[i];
    for (let k = 0; k < OX_BASE_R3.length; k++) {
      const x3 = OX_BASE_R3[k];
      const w13 = x1.weight * x3.weight;
      // Check whether ANY payline can even potentially align between R1 and R3.
      let anyPossible = false;
      for (let l = 0; l < 10; l++) {
        const a = x1.cells[LINE_IDX[l][0]];
        const c = x3.cells[LINE_IDX[l][2]];
        if (a === 0 || c === 0 || a === c) { anyPossible = true; break; }
      }
      if (!anyPossible) continue;

      for (let j = 0; j < OX_BASE_R2.length; j++) {
        const x2 = OX_BASE_R2[j];
        const res = evalTupleUnits(x1.cells, x2.cells, x3.cells);
        if (res.units > 0) {
          const w = w13 * x2.weight;
          weightedUnits += w * res.units;
          hitWeight += w;
          if (res.x10) x10Weight += w;
        }
      }
    }
  }

  return Object.freeze({
    baseRtp: weightedUnits / totalWeight / 10,
    baseHitProbability: hitWeight / totalWeight,
    baseX10Probability: x10Weight / totalWeight,
    totalCombinations: OX_BASE_R1.length * OX_BASE_R2.length * OX_BASE_R3.length,
  });
}

function computeFeatureExpectation() {
  const wo = OX_RESPIN_OUTER.reduce((s, x) => s + x.weight, 0);
  const wm = OX_RESPIN_MID.reduce((s, x) => s + x.weight, 0);
  const totalWeight = wo * wm;

  let winWeight = 0;
  let weightedUnits = 0;
  let x10Weight = 0;
  let maxUnits = 0;
  const winningPairs = [];

  for (let i = 0; i < OX_RESPIN_OUTER.length; i++) {
    const o = OX_RESPIN_OUTER[i];
    for (let j = 0; j < OX_RESPIN_MID.length; j++) {
      const m = OX_RESPIN_MID[j];
      const res = evalTupleUnits(o.cells, m.cells, o.cells);
      if (res.units > 0) {
        const w = o.weight * m.weight;
        winWeight += w;
        weightedUnits += w * res.units;
        if (res.x10) x10Weight += w;
        if (res.units > maxUnits) maxUnits = res.units;
        winningPairs.push({ outerIdx: i, midIdx: j, weight: w });
      }
    }
  }

  const stepWinProbability = winWeight / totalWeight;
  const meanBetX = weightedUnits / winWeight / 10;

  return {
    expectation: Object.freeze({
      stepWinProbability,
      meanSteps: 1 / stepWinProbability,
      meanBetX,
      x10Share: x10Weight / winWeight,
      maxBetX: maxUnits / 10,
      winningPairCount: winningPairs.length,
    }),
    winningPairs: Object.freeze(winningPairs),
  };
}

export const OX_BASE_EXPECTATION = computeBaseExpectation();
const FEATURE_DATA = computeFeatureExpectation();
export const OX_FEATURE_EXPECTATION = FEATURE_DATA.expectation;
export const OX_RESPIN_WINNING_PAIRS = FEATURE_DATA.winningPairs;

// Exact non-winning base trigger probability yielding target RTP 0.9675 without payout scaling.
export const OX_TRIGGER_NON_WIN_PROB =
  (OX_PROFILE.targetRtp - OX_BASE_EXPECTATION.baseRtp) /
  ((1 - OX_BASE_EXPECTATION.baseHitProbability) * OX_FEATURE_EXPECTATION.meanBetX);

export const OX_TRIGGER_OVERALL_PROB =
  (1 - OX_BASE_EXPECTATION.baseHitProbability) * OX_TRIGGER_NON_WIN_PROB;

export const OX_EXPECTED_RTP =
  OX_BASE_EXPECTATION.baseRtp +
  OX_TRIGGER_OVERALL_PROB * OX_FEATURE_EXPECTATION.meanBetX;
