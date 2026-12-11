// Wild Bounty Showdown (game 135 / 15-wild-bounty-showdown) server generator and protobuf reply builder.
import {
  WBS_PROFILE,
  WBS_COLUMN_SAMPLERS,
  WBS_REFILL_SAMPLERS,
  WBS_MODE_SAMPLER,
  pickCdf,
} from './wbs-model21.js';
import {
  WBS_RULES,
  WBS_COINS,
  WBS_COLUMNS,
  WBS_SYMBOL_NAMES,
  WBS_POS_COORD,
  wbsCash,
  wbsGwt,
  wbsStake as rawStake,
  evaluateWbsGrid,
  applyWbsCascadeStep,
  buildWbsHashr,
} from './wbs-rules21.js';

export const WBS = '15-wild-bounty-showdown';
export { WBS_COINS };
export const WBS_RTP = Math.round(WBS_PROFILE.targetRtp * 10000) / 100;

function bad(message) {
  throw Object.assign(Error(message), { status: 400 });
}

function rejectOptions(o) {
  const forcing = [
    'win', 'profile', 'scenario', 'sampleIndex', 'grid', 'stops',
    'mode', 'forceBonus', 'forceFs', 'fs', 'gamble', 'bonusId', 'buyInId', 'ind',
  ];
  for (const k of forcing) {
    if (o[k] !== undefined) bad('Wild Bounty Showdown does not accept forced outcomes');
  }
  for (const k of ['buy', 'purchase', 'ante', 'featureBuy', 'fb', 'purchaseType']) {
    if (o[k] !== undefined && o[k] !== false && o[k] !== 0) {
      bad('Wild Bounty Showdown has no purchase or ante');
    }
  }
}

export function wbsStake(o) {
  rejectOptions(o);
  const { coin, level, bet } = o;
  if (!WBS_COINS.includes(coin)) bad('Invalid Wild Bounty Showdown coin');
  let s;
  try {
    s = rawStake(coin, level);
  } catch {
    bad('Invalid Wild Bounty Showdown level');
  }
  if (typeof bet !== 'number' || Math.abs(bet - s.bet) > 1e-8) {
    bad('Inconsistent Wild Bounty Showdown stake');
  }
  return { coin, level, bet: s.bet, coinCents: Math.round(coin * 100), unitCents: s.unitCents, betCents: s.betCents };
}

export function wbsDraw(rng, stake, { light = false, roundId = '9000000000000000000' } = {}) {
  const s = wbsStake(stake);
  const random = () => {
    const v = rng();
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v >= 1) {
      throw RangeError('Invalid Wild Bounty Showdown RNG');
    }
    return v;
  };

  const baseMode = pickCdf(WBS_MODE_SAMPLER, random());
  const maxWinCents = s.betCents * WBS_RULES.maxWinX;

  let awCents = 0;
  let fsAwCents = 0;
  let fsTriggered = false;
  let fsAwarded = 0;
  let fsTotal = 0;
  let fsRemaining = 0;
  let fsPlayed = 0;
  let imwReached = false;
  let frameIndex = 0;
  const stateCounts = {};

  const frames = light ? null : [];
  const rounds = light ? null : [];

  function runSubCycle(modeName, isFs, startMult, pGs) {
    const colSamplers = WBS_COLUMN_SAMPLERS[modeName];
    const rnsSamplers = WBS_REFILL_SAMPLERS[modeName];
    let orl = new Array(24);
    let gsb = [];

    for (let c = 0; c < 6; c++) {
      const colCells = pickCdf(colSamplers[c], random());
      const positions = WBS_COLUMNS[c];
      for (let k = 0; k < positions.length; k++) {
        const p = positions[k];
        const sym = colCells[k];
        orl[p] = sym;
        if ((c === 2 || c === 3) && sym !== 1 && random() < pGs) {
          gsb.push(p);
        }
      }
    }
    gsb.sort((a, b) => a - b);

    let st = isFs ? 21 : 1;
    let gm = startMult;
    let rnsCols = null;
    let ngsCols = null;
    let ssawCents = 0;
    let cwc = 0;
    let pcwc = 0;
    let retriggerAs = 0;
    let roundWinCents = 0;
    const steps = light ? null : [];
    const initialGridCols = light ? null : WBS_COLUMNS.map(col => col.map(p => orl[p]));
    let lastWinList = [];
    let finalSc = 0;
    let finalScCells = [];
    const fsTotalBefore = fsTotal;

    for (let cascadeStep = 0; cascadeStep < WBS_PROFILE.maxCascadeSteps; cascadeStep++) {
      const ev = evaluateWbsGrid(orl, s.unitCents, gm, maxWinCents - awCents);

      if (ev.twbmCents > 0) {
        const prevOrl = orl;
        const prevGsb = gsb;
        const nextRnsCols = Array.from({ length: 6 }, () => []);
        const nextNgsCols = Array.from({ length: 6 }, () => []);
        const prbrCounts = [0, 0, 0, 0, 0, 0];
        const gsbSet = new Set(prevGsb);
        for (const p of ev.wpl) {
          if (!gsbSet.has(p)) prbrCounts[WBS_POS_COORD[p][0]]++;
        }
        const imw = awCents + ev.twCents >= maxWinCents;
        const nst = imw ? 1 : isFs ? 22 : 4;
        const ngm = imw ? 1 : Math.min(WBS_RULES.maxMultiplier, gm * 2);

        awCents += ev.twCents;
        ssawCents += ev.twCents;
        roundWinCents += ev.twCents;
        if (isFs) fsAwCents += ev.twCents;
        cwc++;
        if (st === 1 && cascadeStep === 0) pcwc = 1;
        if (imw) imwReached = true;

        let rl;
        let gs;
        let wgs;
        let prbr;
        if (!imw) {
          for (let c = 0; c < 6; c++) {
            for (let k = 0; k < prbrCounts[c]; k++) {
              const sym = pickCdf(rnsSamplers[c], random());
              nextRnsCols[c].push(sym);
              const isGold = (c === 2 || c === 3) && sym !== 1 ? (random() < WBS_PROFILE.pNgs ? 1 : 0) : 0;
              nextNgsCols[c].push(isGold);
            }
          }
          const cas = applyWbsCascadeStep(prevOrl, prevGsb, ev.wpl, nextRnsCols, nextNgsCols);
          rl = cas.rl;
          gs = cas.gs;
          wgs = cas.wgs;
          prbr = cas.prbr;
          orl = cas.nextOrl;
          gsb = cas.nextGsb;
        } else {
          rl = prevOrl.slice();
          wgs = [];
          prbr = [];
          for (const p of ev.wpl) {
            if (gsbSet.has(p)) {
              wgs.push(p);
              rl[p] = 0;
            } else {
              prbr.push(p);
            }
          }
          const wgsSet = new Set(wgs);
          gs = prevGsb.filter(p => !wgsSet.has(p));
        }

        if (st !== 1) stateCounts[st] = (stateCounts[st] || 0) + 1;

        if (!light) {
          let allocCents = 0;
          const stepWins = ev.wp.map((w, idx) => {
            let winShareCents;
            if (ev.twCents === ev.uncappedTwCents) {
              winShareCents = ev.lw[idx].winCents * gm;
            } else if (idx === ev.wp.length - 1) {
              winShareCents = ev.twCents - allocCents;
            } else {
              winShareCents = Math.round((ev.twCents * ev.lw[idx].winCents) / ev.twbmCents);
              allocCents += winShareCents;
            }
            return {
              symbol: String(w.symbol),
              label: WBS_SYMBOL_NAMES[w.symbol],
              count: Math.max(...w.positions.map(p => WBS_POS_COORD[p][0])) + 1,
              ways: ev.snww[idx].ways,
              cells: w.positions.map(p => [...WBS_POS_COORD[p]]),
              basePay: ev.lw[idx].win,
              multiplier: gm,
              pay: wbsCash(winShareCents),
            };
          });
          if (!lastWinList.length) lastWinList = stepWins;
          steps.push({
            grid: WBS_COLUMNS.map(col => col.map(p => rl[p])),
            wins: stepWins,
            multiplier: gm,
            win: ev.tw,
          });
          frames.push({
            frameIndex: frameIndex++,
            st,
            nst,
            isFs,
            stepIndex: cascadeStep,
            rl,
            orl: prevOrl,
            gsb: prevGsb,
            gs,
            wgs,
            wpl: ev.wpl,
            prbr,
            rns: rnsCols,
            ngs: ngsCols,
            wp: ev.wp,
            lw: ev.lw,
            snww: ev.snww,
            rwsp: ev.rwsp,
            twCents: ev.twCents,
            twbmCents: ev.twbmCents,
            awCents,
            ssawCents,
            cwc,
            pcwc: st === 1 && cascadeStep === 0 ? 1 : 0,
            fstc: st === 1 ? null : { ...stateCounts },
            gm,
            ngm,
            sc: ev.scatterCount,
            imw,
            fsInfo: isFs
              ? {
                  s: fsRemaining,
                  ts: fsTotal,
                  as: 0,
                  awCents: fsAwCents,
                }
              : null,
          });
        }

        if (imw) {
          finalSc = ev.scatterCount;
          finalScCells = ev.scatterPositions.map(p => [...WBS_POS_COORD[p]]);
          break;
        }
        st = isFs ? 22 : 4;
        gm = ngm;
        rnsCols = nextRnsCols;
        ngsCols = nextNgsCols;
      } else {
        // Terminal frame of this sub-cycle (no wins on grid)
        finalSc = ev.scatterCount;
        finalScCells = ev.scatterPositions.map(p => [...WBS_POS_COORD[p]]);
        if (st !== 1) stateCounts[st] = (stateCounts[st] || 0) + 1;

        let nst = 1;
        let ngm = 1;
        if (!isFs) {
          if (ev.scatterCount >= WBS_RULES.freeSpinsMinScatter) {
            fsTriggered = true;
            fsAwarded = WBS_RULES.freeSpinsBaseCount + WBS_RULES.freeSpinsExtraPerScatter * (ev.scatterCount - WBS_RULES.freeSpinsMinScatter);
            fsTotal = fsAwarded;
            fsRemaining = fsAwarded;
            nst = 21;
            ngm = 1;
          }
        } else {
          if (ev.scatterCount >= WBS_RULES.freeSpinsMinScatter) {
            retriggerAs = WBS_RULES.freeSpinsBaseCount + WBS_RULES.freeSpinsExtraPerScatter * (ev.scatterCount - WBS_RULES.freeSpinsMinScatter);
            fsTotal += retriggerAs;
            fsRemaining += retriggerAs;
          }
          if (fsRemaining > 0) {
            nst = 21;
            ngm = WBS_RULES.fsStartMultiplier;
          }
        }

        if (!light) {
          steps.push({
            grid: WBS_COLUMNS.map(col => col.map(p => orl[p])),
            wins: [],
            multiplier: gm,
            win: 0,
          });
          frames.push({
            frameIndex: frameIndex++,
            st,
            nst,
            isFs,
            stepIndex: cascadeStep,
            rl: orl,
            orl,
            gsb,
            gs: gsb,
            wgs: null,
            wpl: null,
            prbr: null,
            rns: rnsCols,
            ngs: ngsCols,
            wp: [],
            lw: [],
            snww: [],
            rwsp: null,
            twCents: 0,
            twbmCents: 0,
            awCents,
            ssawCents,
            cwc: 0,
            pcwc: 0,
            fstc: st === 1 ? null : { ...stateCounts },
            gm,
            ngm,
            sc: ev.scatterCount,
            imw: false,
            fsInfo: nst === 21 || isFs
              ? {
                  s: fsRemaining,
                  ts: fsTotal,
                  as: retriggerAs,
                  awCents: fsAwCents,
                }
              : null,
          });
        }
        break;
      }
    }

    if (!light) {
      rounds.push({
        mode: isFs ? 'fs' : 'base',
        fsIndex: isFs ? fsPlayed : 0,
        fsTotalBefore: isFs ? fsTotalBefore : 0,
        fsTotal: imwReached ? fsPlayed : fsTotal,
        retrigger: retriggerAs,
        maxWinReached: imwReached,
        grid: initialGridCols,
        wins: lastWinList,
        scatter: {
          count: finalSc,
          cells: finalScCells,
          pay: 0,
        },
        win: wbsCash(roundWinCents),
        steps,
      });
    }
  }

  runSubCycle(baseMode, false, WBS_RULES.baseStartMultiplier, WBS_PROFILE.pGsBase);

  while (fsRemaining > 0 && !imwReached) {
    fsRemaining--;
    fsPlayed++;
    runSubCycle('FS', true, WBS_RULES.fsStartMultiplier, WBS_PROFILE.pGsFs);
  }

  const totalWin = wbsCash(awCents);
  const featureWin = wbsCash(fsAwCents);
  const baseWin = wbsCash(awCents - fsAwCents);
  if (awCents > maxWinCents) throw Error('Wild Bounty Showdown payout bound');

  const result = {
    totalWin,
    baseWin,
    featureWin,
    model: WBS_PROFILE.version,
    modelGrade: 'approx',
    approximate: true,
    configuredRtpPct: WBS_RTP,
    reportedRtpPct: 96.75,
    modelMaxWinX: WBS_RULES.maxWinX,
    maxWinReached: imwReached,
    baseMode,
    feature: fsTriggered ? 'freespins' : 'base',
    fs: fsTriggered
      ? {
          kind: 'freespins',
          awarded: fsAwarded,
          played: fsPlayed,
          forfeited: imwReached ? fsRemaining : 0,
          win: featureWin,
        }
      : null,
  };

  if (light) return { ...result, rounds: [] };

  const root = BigInt(roundId);
  result.nativeReplies = frames.map((f, i) => {
    const fields = {
      3: f.st,
      4: f.nst,
      5: 1,
      8: 'C',
      9: '0_C',
      16: s.bet,
      21: [f.nst === 21 ? 2 : 1, 11],
      51: s.level,
      52: s.coin,
      53: f.rl,
      59: buildWbsHashr(f.stepIndex, f.rl, f.wp, s.bet, f.gm, wbsCash(f.twCents)),
      71: f.twCents > 0 ? wbsGwt(f.twCents, s.betCents) : -1,
      106: f.orl,
      109: f.gm,
      110: f.ngm,
      sid: String(root + BigInt(i)),
      psid: String(root),
    };

    if (i === 0) {
      fields[15] = s.bet;
      fields[18] = wbsCash(f.twCents - s.betCents);
    } else if (f.twCents > 0) {
      fields[18] = wbsCash(f.twCents);
    }

    if (f.awCents > 0) fields[6] = wbsCash(f.awCents);
    if (f.ssawCents > 0) fields[115] = wbsCash(f.ssawCents);
    if (f.twCents > 0) {
      const tw = wbsCash(f.twCents);
      fields[17] = tw;
      fields[54] = tw;
      fields[117] = wbsCash(f.twbmCents);
    }
    if (f.cwc > 0) fields[55] = f.cwc;
    if (f.pcwc > 0) fields[57] = f.pcwc;
    if (f.fstc) fields[56] = f.fstc;
    if (f.rwsp) fields[58] = f.rwsp;
    if (f.wp.length) {
      fields[101] = f.wp;
      fields[102] = f.lw.map(x => ({ symbol: x.symbol, win: x.win }));
      fields[103] = f.snww;
    }
    if (f.wpl?.length) fields[104] = f.wpl;
    if (f.prbr?.length) fields[105] = f.prbr;
    if (f.rns) fields[107] = f.rns;
    if (f.ngs) fields[113] = f.ngs;
    if (f.sc > 0) fields[108] = f.sc;
    if (f.gsb.length) fields[111] = f.gsb;
    if (f.gs.length) fields[112] = f.gs;
    if (f.wgs?.length) fields[114] = f.wgs;
    if (f.imw) fields[118] = true;
    if (f.fsInfo) {
      const fsObj = { ts: f.fsInfo.ts };
      if (f.fsInfo.s > 0) fsObj.s = f.fsInfo.s;
      if (f.fsInfo.as > 0) fsObj.as = f.fsInfo.as;
      if (f.fsInfo.awCents > 0) fsObj.aw = wbsCash(f.fsInfo.awCents);
      fields[119] = fsObj;
    }

    return { fields };
  });

  result.symbolNames = { ...WBS_SYMBOL_NAMES };
  result.rounds = rounds;
  return result;
}

export function wbsSpin(rng, bet, opts = {}) {
  rejectOptions(opts);
  let stake = opts.stake;
  if (!stake) {
    outer: for (const coin of WBS_COINS) {
      for (let level = 1; level <= 10; level++) {
        const b = wbsCash(Math.round(coin * 100) * level * WBS_RULES.betBase);
        if (Math.abs(b - bet) < 1e-8) {
          stake = { coin, level, bet: b };
          break outer;
        }
      }
    }
  }
  if (!stake) bad('Unsupported Wild Bounty Showdown stake');
  if (Math.abs(stake.bet - bet) > 1e-8) bad('Wild Bounty Showdown stake mismatch');
  return wbsDraw(rng, stake, { light: !!opts.light });
}

export function wbsBetAllowed(bet) {
  return (
    typeof bet === 'number' &&
    WBS_COINS.some(c =>
      Array.from({ length: 10 }, (_, i) => wbsCash(Math.round(c * 100) * (i + 1) * WBS_RULES.betBase)).some(
        x => Math.abs(x - bet) < 1e-8
      )
    )
  );
}
