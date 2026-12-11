// Fortune Ox (game 98 / 14-fortune-ox) server generator and native protobuf reply builder.
import {
  OX_PROFILE,
  OX_BASE_R1,
  OX_BASE_R2,
  OX_BASE_R3,
  OX_RESPIN_OUTER,
  OX_RESPIN_MID,
  OX_TRIGGER_OUTER,
  OX_TRIGGER_MID,
  OX_RESPIN_WINNING_PAIRS,
  OX_TRIGGER_NON_WIN_PROB,
  OX_EXPECTED_RTP,
} from './ox-model21.js';
import {
  evaluateOxLines,
  canFastMatch,
  oxStake as rawStake,
} from './ox-rules21.js';

export const OX = '14-fortune-ox';
export const OX_COINS = Object.freeze([0.03, 0.1, 0.3, 0.9]);
export const OX_RTP = Math.round(OX_EXPECTED_RTP * 10000) / 100;
export const oxCash = x => Math.round((x + Number.EPSILON) * 100) / 100;

function bad(message) {
  throw Object.assign(Error(message), { status: 400 });
}

function rejectOptions(o) {
  const forcing = [
    'win', 'profile', 'scenario', 'sampleIndex', 'grid', 'stops',
    'mode', 'forceBonus', 'forceFs', 'fs', 'gamble', 'bonusId', 'buyInId', 'ind',
  ];
  for (const k of forcing) {
    if (o[k] !== undefined) bad('Fortune Ox does not accept forced outcomes');
  }
  for (const k of ['buy', 'purchase', 'ante', 'featureBuy', 'purchaseType']) {
    if (o[k] !== undefined && o[k] !== false && o[k] !== 0) {
      bad('Fortune Ox has no purchase or ante');
    }
  }
}

export function oxStake(o) {
  rejectOptions(o);
  const { coin, level, bet } = o;
  if (!OX_COINS.includes(coin)) bad('Invalid Ox coin');
  let s;
  try {
    s = rawStake(coin, level);
  } catch {
    bad('Invalid Ox level');
  }
  if (typeof bet !== 'number' || Math.abs(bet - s.bet) > 1e-8) {
    bad('Inconsistent Ox stake');
  }
  return { coin, level, bet: s.bet };
}

function pickWeighted(rng, entries) {
  let total = 0;
  for (let i = 0; i < entries.length; i++) total += entries[i].weight;
  let r = rng() * total;
  for (let i = 0; i < entries.length; i++) {
    r -= entries[i].weight;
    if (r < 0) return entries[i];
  }
  return entries[entries.length - 1];
}

function makeRl(r1, r2, r3) {
  return [r1[0], r1[1], r1[2], 99, r2[0], r2[1], r2[2], r2[3], r3[0], r3[1], r3[2], 99];
}

function countActiveWilds(rl) {
  let n = 0;
  for (const idx of [0, 1, 2, 4, 5, 6, 7, 8, 9, 10]) {
    if (rl[idx] === 0) n++;
  }
  return n;
}

export function oxDraw(rng, stake, { light = false, roundId = '9000000000000000000', wildCounter = 0 } = {}) {
  const s = oxStake(stake);
  const random = () => {
    const v = rng();
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v >= 1) {
      throw RangeError('Invalid Ox RNG');
    }
    return v;
  };

  const baseR1 = pickWeighted(random, OX_BASE_R1).cells;
  const baseR2 = pickWeighted(random, OX_BASE_R2).cells;
  const baseR3 = pickWeighted(random, OX_BASE_R3).cells;
  const baseRl = makeRl(baseR1, baseR2, baseR3);
  const baseEval = evaluateOxLines(baseRl, s.coin, s.level);

  const triggered = baseEval.totalWinCents === 0 && random() < OX_TRIGGER_NON_WIN_PROB;
  const frames = [];

  if (!triggered) {
    frames.push({ rl: baseRl, ev: baseEval, from: 1, to: 1, stepIndex: 0 });
  } else {
    const trigOuter = pickWeighted(random, OX_TRIGGER_OUTER).cells;
    const sym = trigOuter[0];
    const nonMatchingMid = OX_TRIGGER_MID.filter(m => !m.cells.includes(sym));
    const trigMid = pickWeighted(random, nonMatchingMid).cells;
    const trigRl = makeRl(trigOuter, trigMid, trigOuter);
    const trigEval = evaluateOxLines(trigRl, s.coin, s.level);
    if (trigEval.totalWinCents !== 0) throw Error('Ox trigger frame must not win');
    frames.push({ rl: trigRl, ev: trigEval, from: 1, to: 4, stepIndex: 0 });

    let won = false;
    for (let step = 1; step <= OX_PROFILE.maxDirectRespinSteps; step++) {
      const outer = pickWeighted(random, OX_RESPIN_OUTER).cells;
      const mid = pickWeighted(random, OX_RESPIN_MID).cells;
      const rl = makeRl(outer, mid, outer);
      const ev = evaluateOxLines(rl, s.coin, s.level);
      const done = ev.totalWinCents > 0;
      frames.push({ rl, ev, from: 4, to: done ? 1 : 4, stepIndex: step });
      if (done) {
        won = true;
        break;
      }
    }
    if (!won) {
      // Probability ~6e-8: draw directly from the exact conditional winning distribution
      // so termination is bounded with zero RTP distortion.
      const pair = pickWeighted(random, OX_RESPIN_WINNING_PAIRS);
      const outer = OX_RESPIN_OUTER[pair.outerIdx].cells;
      const mid = OX_RESPIN_MID[pair.midIdx].cells;
      const rl = makeRl(outer, mid, outer);
      const ev = evaluateOxLines(rl, s.coin, s.level);
      frames.push({ rl, ev, from: 4, to: 1, stepIndex: frames.length });
    }
  }

  // Draw optional cosmetic fake-teaser flag independently after outcome resolution.
  const rtfRoll = !triggered && baseEval.totalWinCents >= 0 ? random() : 1;

  const finalFrame = frames[frames.length - 1];
  const totalWin = oxCash(finalFrame.ev.totalWin);
  if (totalWin > s.bet * OX_PROFILE.maxWinX + 1e-6) {
    throw Error('Ox payout bound');
  }

  let wc = Number.isInteger(wildCounter) && wildCounter >= 0 ? wildCounter : 0;
  const frameWcs = frames.map(f => {
    const im = f.to === 1 && f.ev.multiplierEligible;
    wc = im ? 0 : wc + countActiveWilds(f.rl);
    return wc;
  });
  const wildCounterEnd = frameWcs[frameWcs.length - 1];

  const feature = triggered ? 'respin' : 'base';
  const result = {
    totalWin,
    baseWin: triggered ? 0 : totalWin,
    featureWin: triggered ? totalWin : 0,
    model: OX_PROFILE.version,
    modelGrade: 'approx',
    approximate: true,
    configuredRtpPct: OX_RTP,
    reportedRtpPct: 96.75,
    modelMaxWinX: OX_PROFILE.maxWinX,
    feature,
    fs: triggered ? { kind: 'respin', played: frames.length - 1, win: totalWin } : null,
    wildCounterEnd,
  };

  if (light) return { ...result, rounds: [] };

  const root = BigInt(roundId);
  result.nativeReplies = frames.map((f, i) => {
    const st = f.from;
    const nst = f.to;
    const ev = f.ev;
    const pending = nst === 4;
    const credit = pending ? 0 : oxCash(ev.totalWin);
    const im = !pending && ev.multiplierEligible;
    const fs = st === 1 && nst === 1 ? canFastMatch([...ev.r1, ...ev.r2]) : canFastMatch(ev.r1);
    const rtf = st === 1 && nst === 1 && !fs && rtfRoll < OX_PROFILE.rtfProbability;
    const frameWc = frameWcs[i];

    const fields = {
      3: st,
      4: nst,
      5: 1,
      16: s.bet,
      21: [pending ? 2 : im ? 3 : 1, 11],
      51: s.level,
      52: s.coin,
      53: ev.grid,
      71: pending ? -1 : ev.gwt,
      sid: String(root + BigInt(i)),
      psid: String(root),
    };

    if (i === 0) {
      fields[15] = s.bet;
      fields[18] = oxCash(credit - s.bet);
      fields[108] = 1;
    } else {
      fields[56] = { 4: i };
      if (credit > 0) fields[18] = credit;
    }

    if (triggered) {
      fields[106] = i + 1;
      if (pending) fields[103] = 1;
    }
    if (fs) fields[105] = 1;
    if (rtf) fields[104] = 1;
    if (im) fields[107] = 1;
    if (frameWc > 0) fields[109] = frameWc;

    if (credit > 0) {
      fields[6] = credit;
      fields[17] = credit;
      fields[54] = credit;
      fields[55] = 1;
      if (i === 0) fields[57] = 1;
    }

    if (ev.wins.length) {
      fields[58] = Object.fromEntries(ev.wins.map(w => [w.line, w.payout]));
      fields[101] = ev.wins.map(w => ({ line: w.line, positions: w.positions }));
      fields[102] = ev.wins.map(w => ({ line: w.line, win: w.win }));
    }

    return { fields };
  });

  result.symbolNames = {
    0: 'WILD',
    2: 'Gold Ingots',
    3: 'Gold Chest',
    4: 'Money Bag',
    5: 'Red Envelopes',
    6: 'Tangerines',
    7: 'Firecrackers',
    99: 'Empty',
  };

  result.rounds = frames.map((f, i) => {
    const st = f.from;
    const nst = f.to;
    const ev = f.ev;
    const pending = nst === 4;
    const im = !pending && ev.multiplierEligible;
    const fs = st === 1 && nst === 1 ? canFastMatch([...ev.r1, ...ev.r2]) : canFastMatch(ev.r1);
    const rtf = st === 1 && nst === 1 && !fs && rtfRoll < OX_PROFILE.rtfProbability;
    const multiplier = pending ? null : ev.multiplier;
    const cellCoord = pos => (pos < 3 ? [0, pos] : pos < 8 ? [1, pos - 4] : [2, pos - 8]);

    return {
      mode: i ? 'respin' : 'base',
      grid: [
        ev.r1.map(String),
        ev.r2.map(String),
        ev.r3.map(String),
      ],
      wins: ev.wins.map(w => ({
        symbol: String(w.symbol),
        line: w.line,
        count: 3,
        cells: w.positions.map(cellCoord),
        pay: pending ? 0 : oxCash(w.win * (im ? 10 : 1)),
      })),
      win: pending ? 0 : oxCash(ev.totalWin),
      ox: {
        from: st,
        to: nst,
        rc: triggered ? i + 1 : 0,
        im,
        fs,
        rtf,
        wc: frameWcs[i],
        lineWin: ev.lineWin,
        multiplier,
        pending,
      },
    };
  });

  return result;
}

export function oxSpin(rng, bet, opts = {}) {
  rejectOptions(opts);
  let stake = opts.stake;
  if (!stake) {
    outer: for (const coin of OX_COINS) {
      for (let level = 1; level <= 10; level++) {
        if (Math.abs(coin * level * 10 - bet) < 1e-8) {
          stake = { coin, level, bet: oxCash(coin * level * 10) };
          break outer;
        }
      }
    }
  }
  if (!stake) bad('Unsupported Ox stake');
  if (Math.abs(stake.bet - bet) > 1e-8) bad('Ox stake mismatch');
  return oxDraw(rng, stake, { light: !!opts.light });
}

export function oxBetAllowed(bet) {
  return (
    typeof bet === 'number' &&
    OX_COINS.some(c =>
      Array.from({ length: 10 }, (_, i) => c * (i + 1) * 10).some(x => Math.abs(x - bet) < 1e-8)
    )
  );
}
