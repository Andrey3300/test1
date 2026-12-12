import fs from 'node:fs';
import {
  BANDIT_COLS,
  BANDIT_ROWS,
  BANDIT_CELLS,
  BANDIT_MAX_WIN_X,
  BANDIT_DEFAULT_REELS,
  BANDIT_FS_REELS,
  BANDIT_RULES,
  banditCashVal,
  evalBanditClusters,
  applyBanditGravity,
} from './bandit-rules21.js';

export const BANDIT_DATA = Object.freeze(
  JSON.parse(fs.readFileSync(new URL('./bandit-data21.json', import.meta.url), 'utf8'))
);

export const BANDIT_PROFILE = Object.freeze({
  version: BANDIT_DATA.version,
  targetRtp: Object.freeze({ ...BANDIT_DATA.targetRtp }),
  maxWinX: BANDIT_MAX_WIN_X,
  maxCollectsPerEvent: BANDIT_DATA.maxCollectsPerEvent,
  maxCascades: BANDIT_DATA.maxCascades,
});

function buildCdf(entries) {
  const items = [];
  const cum = [];
  let total = 0;
  for (const [val, w] of entries) {
    if (w > 0) {
      items.push(val);
      total += w;
      cum.push(total);
    }
  }
  return Object.freeze({ items: Object.freeze(items), cum: Object.freeze(cum), total });
}

export function sampleCdf(cdf, u) {
  const t = u * cdf.total;
  const cum = cdf.cum;
  let lo = 0;
  let hi = cum.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (t < cum[mid]) hi = mid;
    else lo = mid + 1;
  }
  return cdf.items[lo];
}

export const BANDIT_SAMPLERS = Object.freeze({
  cloverMult: buildCdf(BANDIT_DATA.cloverMult),
  baseCell: buildCdf(BANDIT_DATA.baseCell),
  bonusCell: buildCdf(BANDIT_DATA.bonusCell),
  bonusCellNoCollect: buildCdf(BANDIT_DATA.bonusCell.filter(([id]) => id !== 50)),
  baseCellNoCollect: buildCdf(BANDIT_DATA.baseCell.filter(([id]) => id !== 50)),
  epicCell: buildCdf(BANDIT_DATA.epicCell),
  scCdf: Object.freeze(
    Object.fromEntries(Object.entries(BANDIT_DATA.scCdf).map(([k, v]) => [k, buildCdf(v)]))
  ),
});

function runRainbow(grid, gold, cellSampler, cellNoCollectSampler, rng, capture) {
  const replaced = Int32Array.from(grid);
  const val = new Float64Array(BANDIT_CELLS);
  const typ = new Int32Array(BANDIT_CELLS);

  const rollCell = (p, allowCollect) => {
    const s = sampleCdf(allowCollect ? cellSampler : cellNoCollectSampler, rng());
    typ[p] = s;
    val[p] = s >= 22 && s <= 36 ? banditCashVal(s) : 0;
    replaced[p] = s;
  };

  for (let p = 0; p < BANDIT_CELLS; p++) {
    if (gold[p]) rollCell(p, true);
  }

  const waves = capture ? [] : null;
  const replace1 = capture ? Int32Array.from(replaced) : null;
  let collects = 0;

  while (true) {
    const multOps = capture ? [] : null;
    for (let p = 0; p < BANDIT_CELLS; p++) {
      if (!gold[p] || typ[p] !== 40) continue;
      const m = sampleCdf(BANDIT_SAMPLERS.cloverMult, rng());
      const r0 = (p / BANDIT_COLS) | 0;
      const c0 = p % BANDIT_COLS;
      const hitPos = [];
      const hitAmts = [];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const r = r0 + dr;
          const c = c0 + dc;
          if (r < 0 || r >= BANDIT_ROWS || c < 0 || c >= BANDIT_COLS) continue;
          const q = r * BANDIT_COLS + c;
          if (gold[q] && ((typ[q] >= 22 && typ[q] <= 36) || typ[q] === 51)) {
            val[q] = Math.round(val[q] * m);
            if (capture) {
              hitPos.push(q);
              hitAmts.push(Math.round(val[q]));
            }
          }
        }
      }
      if (capture) multOps.push({ p, m, hitPos, hitAmts });
    }

    let collectPos = -1;
    for (let p = 0; p < BANDIT_CELLS; p++) {
      if (gold[p] && typ[p] === 50) { collectPos = p; break; }
    }
    if (collectPos < 0 || collects >= BANDIT_DATA.maxCollectsPerEvent) {
      if (capture && multOps.length) waves.push({ multOps, collect: null, afterReplace: null });
      break;
    }

    let sum = 0;
    const absorbed = capture ? new Uint8Array(BANDIT_CELLS) : null;
    for (let p = 0; p < BANDIT_CELLS; p++) {
      if (!gold[p] || p === collectPos || typ[p] === 40 || typ[p] === 50) continue;
      sum += val[p];
      if (capture && ((typ[p] >= 22 && typ[p] <= 36) || typ[p] === 51)) absorbed[p] = 1;
    }

    typ[collectPos] = 51;
    val[collectPos] = sum;
    replaced[collectPos] = 51;
    collects++;

    const allowNextCollect = collects < BANDIT_DATA.maxCollectsPerEvent;
    for (let p = 0; p < BANDIT_CELLS; p++) {
      if (gold[p] && p !== collectPos && typ[p] !== 50) {
        rollCell(p, allowNextCollect);
      }
    }

    if (capture) {
      waves.push({
        multOps,
        collect: { p: collectPos, collectedCash: Math.round(sum), absorbed },
        afterReplace: Int32Array.from(replaced),
      });
    }
  }

  let cashSum = 0;
  for (let p = 0; p < BANDIT_CELLS; p++) {
    if (gold[p] && ((typ[p] >= 22 && typ[p] <= 36) || typ[p] === 51)) {
      cashSum += val[p];
    }
  }

  return {
    cashUnits: Math.round(cashSum),
    replace1,
    waves,
    goldEnd: capture ? Uint8Array.from(gold) : null,
  };
}

function chooseDistinctCells(rng, count, blocked, preferredDistinctCols = false) {
  if (count <= 0) return [];
  if (preferredDistinctCols && count <= BANDIT_COLS) {
    const cols = [0, 1, 2, 3, 4, 5];
    const picked = [];
    for (let i = 0; i < count; i++) {
      const idx = i + Math.floor(rng() * (cols.length - i));
      const c = cols[idx];
      cols[idx] = cols[i];
      const rows = [];
      for (let r = 0; r < BANDIT_ROWS; r++) {
        const p = r * BANDIT_COLS + c;
        if (!blocked[p]) rows.push(p);
      }
      if (rows.length > 0) {
        const cell = rows[Math.floor(rng() * rows.length)];
        blocked[cell] = 1;
        picked.push(cell);
      }
    }
    return picked;
  }
  const avail = [];
  for (let p = 0; p < BANDIT_CELLS; p++) if (!blocked[p]) avail.push(p);
  const picked = [];
  for (let i = 0; i < count && i < avail.length; i++) {
    const idx = i + Math.floor(rng() * (avail.length - i));
    const cell = avail[idx];
    avail[idx] = avail[i];
    blocked[cell] = 1;
    picked.push(cell);
  }
  return picked;
}

// Unified single-trajectory RNG core shared by Monte Carlo and server game draws.
export function drawBanditCore(rawRng, opts = {}) {
  if (typeof rawRng !== 'function') throw TypeError('Le Bandit RNG must be a function');
  const rng = () => {
    const u = rawRng();
    if (typeof u !== 'number' || !Number.isFinite(u) || u < 0 || u >= 1) {
      throw RangeError('Invalid Le Bandit RNG draw');
    }
    return u;
  };
  const buyBonus = opts.buyBonus || null;
  const capture = !opts.light;
  const maxWinUnits = BANDIT_MAX_WIN_X * 10; // 100,000 units at baseBetLevel=10
  let cumUnits = 0;
  let maxWinReached = false;

  const eventsLog = capture ? [] : null;

  const clampAdd = units => {
    if (units <= 0) return 0;
    const rem = maxWinUnits - cumUnits;
    if (units >= rem) {
      cumUnits = maxWinUnits;
      maxWinReached = true;
      return rem;
    }
    cumUnits += units;
    return units;
  };

  function playSingleGrid(modeName, isFree, gold) {
    const cfg = BANDIT_DATA.modes[modeName];
    const strips = isFree ? BANDIT_FS_REELS : BANDIT_DEFAULT_REELS;
    const stops = new Int32Array(BANDIT_COLS);
    const grid = new Int32Array(BANDIT_CELLS);
    for (let c = 0; c < BANDIT_COLS; c++) {
      const s = Math.floor(rng() * strips[c].length);
      stops[c] = s;
      for (let r = 0; r < BANDIT_ROWS; r++) {
        grid[r * BANDIT_COLS + c] = strips[c][(s + r) % strips[c].length];
      }
    }

    const blocked = new Uint8Array(BANDIT_CELLS);
    const scSampler = BANDIT_SAMPLERS.scCdf[modeName];
    const scCount = scSampler ? sampleCdf(scSampler, rng()) : 0;
    const scPositions = chooseDistinctCells(rng, scCount, blocked, true);
    for (const p of scPositions) grid[p] = 12;

    if (cfg.forcedW > 0) {
      for (const p of chooseDistinctCells(rng, cfg.forcedW, blocked, false)) grid[p] = 0;
    } else if (cfg.pW_rev > 0) {
      for (let p = 0; p < BANDIT_CELLS; p++) {
        if (!blocked[p] && rng() < cfg.pW_rev) { grid[p] = 0; blocked[p] = 1; }
      }
    }

    let hasActivator = false;
    if (cfg.forcedAct > 0) {
      for (const p of chooseDistinctCells(rng, cfg.forcedAct, blocked, false)) {
        grid[p] = 13;
        hasActivator = true;
      }
    } else if (cfg.pActRev > 0 && rng() < cfg.pActRev) {
      for (const p of chooseDistinctCells(rng, 1, blocked, false)) {
        grid[p] = 13;
        hasActivator = true;
      }
    }

    const useBonusCell = isFree || modeName === 'mod_activator';
    const cellSampler = modeName === 'fs_epic'
      ? BANDIT_SAMPLERS.epicCell
      : useBonusCell
        ? BANDIT_SAMPLERS.bonusCell
        : BANDIT_SAMPLERS.baseCell;
    const cellNoCol = modeName === 'fs_epic'
      ? BANDIT_SAMPLERS.epicCell
      : useBonusCell
        ? BANDIT_SAMPLERS.bonusCellNoCollect
        : BANDIT_SAMPLERS.baseCellNoCollect;

    let spinWinUnits = 0;
    const steps = capture ? [] : null;
    let upgradedOnSpin = false;
    let retriggerAdd = 0;
    if (isFree) {
      if (modeName === 'fs_consume' && scCount === 4) {
        upgradedOnSpin = true;
        retriggerAdd = BANDIT_RULES.retrigger['4'];
      } else if (scCount >= 2 && modeName !== 'fs_epic') {
        retriggerAdd = BANDIT_RULES.retrigger[String(Math.min(4, scCount))] || 0;
      }
    }

    for (let casc = 0; casc < BANDIT_DATA.maxCascades; casc++) {
      const evGrid = capture ? Int32Array.from(grid) : null;
      const evStops = capture && casc === 0 ? Array.from(stops) : null;
      const { winUnits, clusters, removeFlags, removeMask } = evalBanditClusters(grid);

      if (clusters.length > 0) {
        for (const cl of clusters) {
          for (const p of cl.cells) gold[p] = 1;
        }
        const added = clampAdd(winUnits);
        spinWinUnits += added;

        if (capture) {
          steps.push({
            kind: casc === 0 ? 'reveal' : 'collapse',
            modeName,
            grid: evGrid,
            stops: evStops,
            clusters,
            removeMask: maxWinReached ? null : removeMask,
            rainbow: null,
            winUnits: added,
            cumUnits,
            maxWinHitNow: maxWinReached,
          });
        }
        if (maxWinReached) break;

        applyBanditGravity(grid, stops, removeFlags, strips, (p, baseSym) => {
          if (cfg.pW_col > 0 && rng() < cfg.pW_col) return 0;
          if (!hasActivator && cfg.pActCol > 0 && rng() < cfg.pActCol) {
            hasActivator = true;
            return 13;
          }
          return baseSym;
        });
      } else {
        let rainbow = null;
        let cashAdded = 0;
        let actPos = -1;
        if (hasActivator) {
          for (let p = 0; p < BANDIT_CELLS; p++) if (grid[p] === 13) { actPos = p; break; }
        }
        const anyGold = gold.some(Boolean);
        if (actPos >= 0 && anyGold) {
          const rb = runRainbow(grid, gold, cellSampler, cellNoCol, rng, capture);
          cashAdded = clampAdd(rb.cashUnits);
          spinWinUnits += cashAdded;
          if (capture) rainbow = { ...rb, actPos, cashWinUnits: cashAdded };
          if (!cfg.persistentSq && !upgradedOnSpin) gold.fill(0);
        }

        if (capture) {
          steps.push({
            kind: casc === 0 ? 'reveal' : 'collapse',
            modeName,
            grid: evGrid,
            stops: evStops,
            clusters: [],
            removeMask: null,
            rainbow,
            winUnits: cashAdded,
            cumUnits,
            maxWinHitNow: maxWinReached,
          });
        }
        break;
      }
    }

    return {
      spinWinUnits,
      scCount,
      scPositions,
      upgradedOnSpin,
      retriggerAdd,
      steps,
    };
  }

  let baseWinUnits = 0;
  let featureMode = null;
  let fsAwarded = 0;
  let fsPlayed = 0;
  let fsRemaining = 0;
  let fsWinUnits = 0;
  let fsSeedPositions = [];
  let baseMode = 'base';

  if (buyBonus === 'fs_consume' || buyBonus === 'fs_progressive') {
    baseMode = buyBonus;
    featureMode = buyBonus;
    const initCount = buyBonus === 'fs_consume' ? 3 : 4;
    fsAwarded = BANDIT_RULES.bonusGames[buyBonus].spins;
    fsRemaining = fsAwarded;

    const blocked = new Uint8Array(BANDIT_CELLS);
    const stops = new Int32Array(BANDIT_COLS);
    const grid = new Int32Array(BANDIT_CELLS);
    for (let c = 0; c < BANDIT_COLS; c++) {
      const s = Math.floor(rng() * BANDIT_DEFAULT_REELS[c].length);
      stops[c] = s;
      for (let r = 0; r < BANDIT_ROWS; r++) {
        grid[r * BANDIT_COLS + c] = BANDIT_DEFAULT_REELS[c][(s + r) % BANDIT_DEFAULT_REELS[c].length];
      }
    }
    fsSeedPositions = chooseDistinctCells(rng, initCount, blocked, true);
    for (const p of fsSeedPositions) grid[p] = 12;

    if (capture) {
      eventsLog.push({
        type: 'base_bonus_entry',
        grid: Int32Array.from(grid),
        stops: Array.from(stops),
        scPositions: fsSeedPositions,
        bfw: buyBonus,
        bfc: fsAwarded,
      });
    }
  } else {
    baseMode = buyBonus || 'base';
    const baseGold = new Uint8Array(BANDIT_CELLS);
    const baseRes = playSingleGrid(baseMode, false, baseGold);
    baseWinUnits = baseRes.spinWinUnits;

    if (!maxWinReached && baseRes.scCount >= 3) {
      featureMode = baseRes.scCount === 3 ? 'fs_consume' : baseRes.scCount === 4 ? 'fs_progressive' : 'fs_epic';
      fsAwarded = featureMode === 'fs_consume' ? 8 : 12;
      fsRemaining = fsAwarded;
      fsSeedPositions = baseRes.scPositions;
    }
    if (capture) {
      eventsLog.push({
        type: 'base_spin',
        steps: baseRes.steps,
        scPositions: baseRes.scPositions,
        bfw: featureMode,
        bfc: fsAwarded,
      });
    }
  }

  if (featureMode && !maxWinReached) {
    let curMode = featureMode;
    const fsGold = new Uint8Array(BANDIT_CELLS);
    for (const p of fsSeedPositions) fsGold[p] = 1;
    if (capture) {
      eventsLog.push({
        type: 'feature_enter',
        bfw: curMode,
        bfc: fsAwarded,
        activePositions: fsSeedPositions,
      });
    }

    while (fsRemaining > 0 && !maxWinReached && fsPlayed < 200) {
      fsRemaining--;
      fsPlayed++;
      const res = playSingleGrid(curMode, true, fsGold);
      fsWinUnits += res.spinWinUnits;
      if (!maxWinReached && res.retriggerAdd > 0) {
        fsRemaining += res.retriggerAdd;
        fsAwarded += res.retriggerAdd;
      }
      const didUpgrade = !maxWinReached && res.upgradedOnSpin;
      if (capture) {
        eventsLog.push({
          type: 'fs_spin',
          fsIndex: fsPlayed,
          modeName: curMode,
          steps: res.steps,
          scPositions: res.scPositions,
          retriggerAdd: maxWinReached ? 0 : res.retriggerAdd,
          upgradedTo: didUpgrade ? 'fs_progressive' : null,
        });
      }
      if (didUpgrade) curMode = 'fs_progressive';
    }

    if (capture) {
      eventsLog.push({
        type: maxWinReached ? 'fs_max_win' : 'feature_exit',
        cumUnits,
      });
    }
  } else if (capture && maxWinReached) {
    eventsLog.push({ type: 'base_max_win', cumUnits });
  }

  return {
    baseMode,
    featureMode,
    totalUnits: cumUnits,
    baseUnits: baseWinUnits,
    fsUnits: fsWinUnits,
    maxWinReached,
    fs: featureMode
      ? { kind: featureMode, awarded: fsAwarded, played: fsPlayed, forfeited: maxWinReached ? fsRemaining : 0 }
      : null,
    eventsLog,
  };
}
