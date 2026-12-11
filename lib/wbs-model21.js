// Wild Bounty Showdown 4+1 reel-set probabilistic profile (game 135 / 15-wild-bounty-showdown).
// Uses the empirically identified 4 base reel modes (A1, B1, A2, B2) and FS polarity (FS),
// Gold Frame placement rates on R3/R4, and cascade refill distributions calibrated to 96.75% RTP
// with zero arbitrary payout scaling.
import fs from 'node:fs';

const data = JSON.parse(fs.readFileSync(new URL('./wbs-data21.json', import.meta.url), 'utf8'));

function buildColumnSampler(rows) {
  const items = [];
  const cum = [];
  let totalWeight = 0;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const len = row.length - 1;
    const cells = Object.freeze(row.slice(0, len));
    const weight = row[len];
    items.push(cells);
    totalWeight += weight;
    cum.push(totalWeight);
  }
  return Object.freeze({
    items: Object.freeze(items),
    cum: Object.freeze(cum),
    totalWeight,
  });
}

function buildRefillSampler(initArr, rnsArr, rnsBlend, scRnsMult) {
  const initTot = initArr.reduce((a, b) => a + b, 0) || 1;
  const rnsTot = rnsArr.reduce((a, b) => a + b, 0) || 1;
  const items = [];
  const cum = [];
  let totalWeight = 0;
  for (let sym = 1; sym <= 9; sym++) {
    let p = (1 - rnsBlend) * (initArr[sym] / initTot) + rnsBlend * (rnsArr[sym] / rnsTot);
    if (sym === 1) p *= scRnsMult;
    if (p > 0) {
      items.push(sym);
      totalWeight += p;
      cum.push(totalWeight);
    }
  }
  return Object.freeze({
    items: Object.freeze(items),
    cum: Object.freeze(cum),
    totalWeight,
  });
}

export function pickCdf(sampler, u) {
  const target = u * sampler.totalWeight;
  const cum = sampler.cum;
  let lo = 0;
  let hi = cum.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (target < cum[mid]) hi = mid;
    else lo = mid + 1;
  }
  return sampler.items[lo];
}

export const WBS_PROFILE = Object.freeze({
  version: data.version,
  targetRtp: 0.9675,
  measuredRtpBasePct: 78.58,
  measuredRtpFsPct: 18.09,
  measuredRtpTotalPct: 96.67, // Stratified 24M base + 3.5M FS MC (direct 24M: 96.51% +/- 0.21%)
  measuredRtpStdErrPct: 0.19,
  maxWinX: 5000,
  pGsBase: data.params.pGsBase,
  pGsFs: data.params.pGsFs,
  pNgs: data.params.pNgs,
  rnsBlend: data.params.rnsBlend,
  scRnsMult: data.params.scRnsMult,
  maxCascadeSteps: 64,
});

export const WBS_MODES = Object.freeze(['A1', 'B1', 'A2', 'B2']);

export const WBS_MODE_SAMPLER = Object.freeze((() => {
  const items = [];
  const cum = [];
  let totalWeight = 0;
  for (const m of WBS_MODES) {
    items.push(m);
    totalWeight += data.modeWeights[m];
    cum.push(totalWeight);
  }
  return { items: Object.freeze(items), cum: Object.freeze(cum), totalWeight };
})());

export const WBS_MODE_WEIGHTS = Object.freeze({ ...data.modeWeights });

export const WBS_COLUMN_SAMPLERS = Object.freeze(
  Object.fromEntries(
    [...WBS_MODES, 'FS'].map(m => [
      m,
      Object.freeze(data.reelWindows[m].map(buildColumnSampler)),
    ])
  )
);

export const WBS_REFILL_SAMPLERS = Object.freeze(
  Object.fromEntries(
    [...WBS_MODES, 'FS'].map(m => [
      m,
      Object.freeze(
        data.initFreq[m].map((initArr, c) =>
          buildRefillSampler(initArr, data.rnsFreq[m][c], WBS_PROFILE.rnsBlend, WBS_PROFILE.scRnsMult)
        )
      ),
    ])
  )
);
