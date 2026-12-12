import {
  BANDIT,
  BANDIT_RULES,
  BANDIT_BASE_BET,
  BANDIT_DEFAULT_REELS,
  BANDIT_SYMBOL_NAMES,
  banditCash,
  banditStake,
  banditBetAllowed,
  encodeBanditGrid,
  gridToMatrix,
  maskOfPositions,
} from './bandit-rules21.js';
import { BANDIT_PROFILE, drawBanditCore } from './bandit-model21.js';

export { BANDIT, BANDIT_BET_LEVELS, BANDIT_BONUS_MODES, banditStake, banditBetAllowed } from './bandit-rules21.js';

function makeEvent(etn, waCents, awaCents, c, baCents = 0) {
  const ev = {
    et: 2,
    etn,
    en: '0',
    ba: String(baCents),
    bc: '0',
    wa: String(waCents),
    wc: '0',
    awa: String(awaCents),
    awc: '0',
  };
  if (c !== undefined) ev.c = c;
  return ev;
}

function buildStepsForRound(steps, isFree, opts, unitToCents) {
  const events = [];
  const aurumSteps = [];
  const lastIdx = steps.length - 1;

  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    const isLast = i === lastIdx;
    const prefix = isFree ? `${st.modeName}_` : '';
    const etn = `${prefix}${st.kind}`;
    const actions = [];

    if (isLast && opts.upgradedTo) {
      actions.push({
        at: 'bonusFeatureUpgrade',
        data: { h: maskOfPositions(flagsFromPositions(opts.scPositions)), s: String(opts.retriggerAdd) },
      });
    } else if (isLast && !opts.upgradedTo && opts.retriggerAdd > 0) {
      actions.push({
        at: 'retrigger',
        data: { s: opts.retriggerAdd, h: maskOfPositions(flagsFromPositions(opts.scPositions)) },
      });
    }

    for (const cl of st.clusters) {
      actions.push({
        at: 'gridwin',
        data: {
          winAmount: String(cl.winUnits * unitToCents),
          symbol: String(cl.symbol),
          mask: cl.mask,
          count: cl.count,
        },
      });
    }

    if (st.removeMask) {
      actions.push({
        at: 'remove',
        data: { mask: st.removeMask },
      });
    }

    if (st.rainbow) {
      const rb = st.rainbow;
      actions.push({ at: 'activator', data: { p: String(rb.actPos) } });
      actions.push({ at: 'replace', data: { g: encodeBanditGrid(rb.replace1) } });
      for (const wave of rb.waves) {
        for (const m of wave.multOps) {
          actions.push({
            at: 'mult',
            data: {
              p: String(m.p),
              m: String(m.m),
              hitPositions: m.hitPos.map(String),
              resultingWinAmounts: m.hitAmts.map(String),
            },
          });
        }
        if (wave.collect) {
          actions.push({
            at: 'collect',
            data: {
              collectedCash: wave.collect.collectedCash,
              p: String(wave.collect.p),
              h: maskOfPositions(wave.collect.absorbed),
            },
          });
          actions.push({ at: 'replace', data: { g: encodeBanditGrid(wave.afterReplace) } });
        }
      }
      actions.push({
        at: 'cashWin',
        data: {
          winAmount: String(rb.cashWinUnits * unitToCents),
          h: maskOfPositions(rb.goldEnd),
        },
      });
    }

    if (isLast && opts.bfw && !st.maxWinHitNow) {
      const scMask = maskOfPositions(flagsFromPositions(opts.scPositions));
      actions.push({
        at: 'gridwin',
        data: { winAmount: '0', symbol: '12', mask: scMask, count: opts.scPositions.length },
      });
      actions.push({
        at: 'bonusfeaturewon',
        data: { bfw: opts.bfw, bfc: opts.bfc },
      });
    }

    const c = {
      ...(actions.length ? { actions } : {}),
      reelSet: isFree ? 'fs' : 'default',
      ...(st.stops ? { stops: st.stops.map(String) } : {}),
      grid: encodeBanditGrid(st.grid),
    };
    const waCents = st.winUnits * unitToCents;
    const awaCents = st.cumUnits * unitToCents;
    events.push(makeEvent(etn, waCents, awaCents, c));

    const stepWins = st.clusters.map(cl => ({
      symbol: String(cl.symbol),
      label: BANDIT_SYMBOL_NAMES[String(cl.symbol)] || `Symbol ${cl.symbol}`,
      count: cl.count,
      cells: cl.cells,
      pay: banditCash(cl.winUnits * unitToCents),
    }));
    aurumSteps.push({
      grid: gridToMatrix(st.grid),
      wins: stepWins,
      win: banditCash(waCents),
    });
  }

  return { events, aurumSteps };
}

function flagsFromPositions(positions) {
  const f = new Uint8Array(BANDIT_RULES.cells);
  for (const p of positions || []) f[p] = 1;
  return f;
}

export function banditDraw(rng, stakeInput, opts = {}) {
  const stake = stakeInput.betCents != null ? stakeInput : banditStake(stakeInput);
  const unitToCents = stake.betCents / BANDIT_BASE_BET;
  const light = !!opts.light;
  const core = drawBanditCore(rng, { buyBonus: stake.buyBonus, light });

  const totalWinCents = core.totalUnits * unitToCents;
  const baseWinCents = core.baseUnits * unitToCents;
  const fsWinCents = core.fsUnits * unitToCents;
  const maxWinCents = stake.betCents * BANDIT_RULES.maxWinX;
  if (totalWinCents > maxWinCents) throw Error('Le Bandit payout bound exceeded');

  const totalWin = banditCash(totalWinCents);
  const baseWin = banditCash(baseWinCents);
  const featureWin = banditCash(fsWinCents);

  const result = {
    totalWin,
    totalWinCents,
    baseWin,
    featureWin,
    betCents: stake.betCents,
    totalCost: stake.totalCost,
    totalCostCents: stake.totalCostCents,
    buyBonus: stake.buyBonus,
    model: BANDIT_PROFILE.version,
    modelGrade: 'approx',
    approximate: true,
    configuredRtpPct: BANDIT_PROFILE.targetRtp[stake.buyBonus || 'base'],
    reportedRtpPct: 96.34,
    modelMaxWinX: BANDIT_RULES.maxWinX,
    maxWinReached: core.maxWinReached,
    baseMode: core.baseMode,
    feature: core.featureMode || 'base',
    fs: core.fs ? { ...core.fs, win: featureWin } : null,
  };

  if (light) return { ...result, rounds: [] };

  const events = [];
  const rounds = [];

  for (const item of core.eventsLog) {
    if (item.type === 'base_bonus_entry') {
      const scMask = maskOfPositions(flagsFromPositions(item.scPositions));
      events.push(
        makeEvent('reveal', 0, 0, {
          actions: [
            { at: 'gridwin', data: { winAmount: '0', symbol: '12', mask: scMask, count: item.scPositions.length } },
            { at: 'bonusfeaturewon', data: { bfw: item.bfw, bfc: item.bfc } },
          ],
          reelSet: 'default',
          stops: item.stops.map(String),
          grid: encodeBanditGrid(item.grid),
        })
      );
      rounds.push({
        mode: 'base',
        fsIndex: 0,
        fsTotal: core.fs?.awarded || 0,
        grid: gridToMatrix(item.grid),
        wins: [],
        scatter: { count: item.scPositions.length, cells: item.scPositions, pay: 0 },
        win: 0,
        steps: [{ grid: gridToMatrix(item.grid), wins: [], win: 0 }],
      });
    } else if (item.type === 'base_spin') {
      const built = buildStepsForRound(item.steps, false, item, unitToCents);
      events.push(...built.events);
      const allWins = built.aurumSteps.flatMap(s => s.wins);
      rounds.push({
        mode: 'base',
        fsIndex: 0,
        fsTotal: core.fs?.awarded || 0,
        grid: built.aurumSteps[0]?.grid || null,
        wins: allWins,
        scatter: { count: item.scPositions.length, cells: item.scPositions, pay: 0 },
        maxWinReached: core.maxWinReached && !core.featureMode,
        win: baseWin,
        steps: built.aurumSteps,
      });
    } else if (item.type === 'feature_enter') {
      const mask = maskOfPositions(flagsFromPositions(item.activePositions));
      events.push(
        makeEvent('feature_enter', 0, baseWinCents, {
          actions: [{ at: 'activePositions', data: { mask } }],
          bonusFeatureWon: item.bfw,
          bonusFeatureCount: item.bfc,
        })
      );
    } else if (item.type === 'fs_spin') {
      const built = buildStepsForRound(item.steps, true, item, unitToCents);
      events.push(...built.events);
      if (item.upgradedTo) {
        const lastAwa = item.steps.at(-1).cumUnits * unitToCents;
        events.push(makeEvent('feature_upgrade', 0, lastAwa, { bonusFeatureWon: item.upgradedTo }));
      }
      const spinWinCents = item.steps.reduce((s, x) => s + x.winUnits * unitToCents, 0);
      rounds.push({
        mode: 'fs',
        fsIndex: item.fsIndex,
        fsTotal: core.fs?.awarded || 0,
        grid: built.aurumSteps[0]?.grid || null,
        wins: built.aurumSteps.flatMap(s => s.wins),
        scatter: { count: item.scPositions.length, cells: item.scPositions, pay: 0 },
        retrigger: item.retriggerAdd || undefined,
        win: banditCash(spinWinCents),
        steps: built.aurumSteps,
      });
    } else if (item.type === 'feature_exit') {
      events.push(makeEvent('feature_exit', 0, item.cumUnits * unitToCents, undefined));
    } else if (item.type === 'fs_max_win' || item.type === 'base_max_win') {
      events.push(makeEvent('max_win_reached', 0, item.cumUnits * unitToCents, {}));
    }
  }

  result.events = events;
  result.roundStatus = totalWinCents > 0 || !!core.fs ? 'wfwpc' : 'completed';
  result.rounds = rounds;
  result.symbolNames = { ...BANDIT_SYMBOL_NAMES };
  return result;
}

const BUY_MAP = ['mod_bonus', 'mod_activator', 'fs_consume', 'fs_progressive'];

export function banditSpin(rng, bet, opts = {}) {
  const allowed = new Set(['light', 'buyBonus', 'forceFs', 'purchaseType', 'stake']);
  for (const k of Object.keys(opts || {})) {
    if (!allowed.has(k)) throw RangeError(`Unsupported Le Bandit option: ${k}`);
  }
  let stake = opts.stake;
  if (!stake) {
    const betCents = Math.round(Number(bet) * 100);
    let buyBonus = opts.buyBonus || null;
    if (!buyBonus && opts.forceFs) {
      buyBonus = BUY_MAP[opts.purchaseType ?? 2];
    }
    stake = banditStake({ betAmount: betCents, ...(buyBonus ? { buyBonus } : {}) });
  }
  return banditDraw(rng, stake, { light: !!opts.light });
}

export function banditRandomReveal(rng) {
  const stops = Array.from({ length: BANDIT_DEFAULT_REELS.length }, (_, c) =>
    Math.floor(rng() * BANDIT_DEFAULT_REELS[c].length)
  );
  const grid = new Int32Array(BANDIT_RULES.cells);
  for (let c = 0; c < BANDIT_DEFAULT_REELS.length; c++) {
    for (let r = 0; r < BANDIT_RULES.rows; r++) {
      grid[r * BANDIT_RULES.cols + c] =
        BANDIT_DEFAULT_REELS[c][(stops[c] + r) % BANDIT_DEFAULT_REELS[c].length];
    }
  }
  return encodeBanditGrid(grid);
}
