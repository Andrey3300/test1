/*
 * Server-side Mines math model.
 *
 * The supplied rules establish board sizes, bomb limits, the initial gift-box
 * spot table, and the existence of four gift tiers. They do not establish the
 * original multiplier formula, gift odds, tier payouts, or RTP. The model below
 * therefore keeps the combinatorial survival probabilities exact, while
 * explicitly treating the 96% board-return factor and gift values/rates as
 * provisional sandbox assumptions inherited from the old offline shim.
 */

export const MINES22_ID = '22-mines';
export const MINES_FIELD_SIZES = Object.freeze([3, 4, 5, 6]);
export const MINES_BOMB_LIMITS = Object.freeze([8, 15, 24, 35]);
export const MINES_BET_RANGE_CENTS = Object.freeze([20, 50, 100, 200, 500, 1000, 2000, 5000, 10000]);
export const MINES_BET_RANGE = Object.freeze(MINES_BET_RANGE_CENTS.map(c => c / 100));
export const MINES_DEFAULT_BET_CENTS = 100;

export const MINES_SYMBOLS = Object.freeze({
  NOT_STEPPED: 0,
  STEPPED: 1,
  BOMB_NOT_STEPPED: 2,
  BOMB_STEPPED: 3,
  GIFT_MINI: 4,
  GIFT_MINOR: 5,
  GIFT_MAJOR: 6,
  GIFT_GRAND: 7,
  FLAG: 8,
});

export const MINES_MODEL_ASSUMPTIONS = Object.freeze({
  boardReturnFactor: 0.96,
  giftPayoutMultipliers: Object.freeze([5, 15, 50, 250]),
  giftOddsPerThousand: Object.freeze([50, 20, 10, 2]),
  giftTiers: Object.freeze(['Mini', 'Minor', 'Major', 'Grand']),
  giftMilestonePolicy: 'The exact supplied first-spot table starts tier order; additional tier spots are spread evenly through the remaining safe-pick positions.',
});

export const MINES_MODEL_DISCLOSURE = 'Server-side Mines model. Survival probabilities are exact without replacement. The 96% board-return factor and gift assumptions (5×/15×/50×/250× with 50/20/10/2 chances per 1,000 at modeled milestones) are provisional sandbox values, not recovered original-game odds, payouts, or RTP. The supplied rules do provide the initial gift-box spot table.';

export const MINES22_META = Object.freeze({
  id: MINES22_ID,
  name: 'Mines',
  provider: 'Fa Chai Gaming',
  engine: 'mines',
  grid: '3×3–6×6',
  lines: 0,
  payBasis: 'bet',
  syms: Object.freeze([]),
  fs: 'Manual, Random, and Auto picks; Take Win after at least one pick; unfinished rounds cash out on disconnect. Gift points are credited when the round ends.',
  specials: MINES_MODEL_DISCLOSURE,
  rtpPub: null,
  vol: 'Strategy-dependent',
  maxWinX: null,
  source: 'Supplied Mines rules/screenshots for board limits and initial gift spots; exact original gift odds, payouts, and RTP are not specified.',
});

// Rows are the supplied Comparison Table values for mine counts 1–35;
// columns are 3×3, 4×4, 5×5, and 6×6. null means the table shows “—”.
const INITIAL_GIFT_SPOT_ROWS = Object.freeze([
  [6, 11, 17, 24],
  [4, 7, 11, 15],
  [3, 5, 8, 11],
  [2, 4, 6, 9],
  [2, 3, 5, 7],
  [1, 3, 4, 6],
  [1, 2, 4, 5],
  [1, 2, 3, 5],
  [null, 2, 3, 4],
  [null, 2, 3, 4],
  [null, 1, 2, 3],
  [null, 1, 2, 3],
  [null, 1, 2, 3],
  [null, 1, 2, 3],
  [null, 1, 2, 2],
  [null, 1, 2, 2],
  [null, null, 1, 2],
  [null, null, 1, 2],
  [null, null, 1, 2],
  [null, null, 1, 2],
  [null, null, 1, 2],
  [null, null, 1, 2],
  [null, null, 1, 2],
  [null, null, 1, 1],
  [null, null, null, 1],
  [null, null, null, 1],
  [null, null, null, 1],
  [null, null, null, 1],
  [null, null, null, 1],
  [null, null, null, 1],
  [null, null, null, 1],
  [null, null, null, 1],
  [null, null, null, 1],
  [null, null, null, 1],
  [null, null, null, 1],
]);

const round2 = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const roundMultiplier = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

function badRequest(message) {
  return Object.assign(new Error(message), { status: 400 });
}

function checkFieldIndex(fieldIndex) {
  const fi = Number(fieldIndex);
  if (!Number.isInteger(fi) || fi < 0 || fi >= MINES_FIELD_SIZES.length) {
    throw badRequest('Choose a supported Mines board size.');
  }
  return fi;
}

export function minesFieldConfig(fieldIndex, bombCount) {
  const fi = checkFieldIndex(fieldIndex);
  const n = MINES_FIELD_SIZES[fi];
  const limit = MINES_BOMB_LIMITS[fi];
  const bombs = Number(bombCount);
  if (!Number.isInteger(bombs) || bombs < 1 || bombs > limit) {
    throw badRequest(`Choose between 1 and ${limit} mines for the ${n}×${n} board.`);
  }
  return { fieldIndex: fi, n, bombCount: bombs, totalCells: n * n, maxSafe: n * n - bombs };
}

export function minesInitialGiftSpot(fieldIndex, bombCount) {
  const { fieldIndex: fi, bombCount: bombs } = minesFieldConfig(fieldIndex, bombCount);
  return INITIAL_GIFT_SPOT_ROWS[bombs - 1]?.[fi] ?? null;
}

export function minesGiftMilestones(fieldIndex, bombCount) {
  const config = minesFieldConfig(fieldIndex, bombCount);
  const firstSpot = minesInitialGiftSpot(config.fieldIndex, config.bombCount);
  if (firstSpot == null || firstSpot > config.maxSafe) return [];
  const opportunities = config.maxSafe - firstSpot + 1;
  const count = Math.min(4, opportunities);
  return Array.from({ length: count }, (_, tier) => ({
    tier,
    step: firstSpot + Math.floor(tier * opportunities / count),
    oddsPerThousand: MINES_MODEL_ASSUMPTIONS.giftOddsPerThousand[tier],
    payoutMultiplier: MINES_MODEL_ASSUMPTIONS.giftPayoutMultipliers[tier],
  }));
}

export function minesNextWinList(fieldIndex, bombCount) {
  const { totalCells, maxSafe } = minesFieldConfig(fieldIndex, bombCount);
  const list = [];
  let survivalProbability = 1;
  for (let safePicks = 1; safePicks <= maxSafe; safePicks++) {
    survivalProbability *= (maxSafe - safePicks + 1) / (totalCells - safePicks + 1);
    list.push(roundMultiplier(MINES_MODEL_ASSUMPTIONS.boardReturnFactor / survivalProbability));
  }
  return list;
}

export function minesOdds(fieldIndex, bombCount) {
  const config = minesFieldConfig(fieldIndex, bombCount);
  const nextWinList = minesNextWinList(config.fieldIndex, config.bombCount);
  const milestones = minesGiftMilestones(config.fieldIndex, config.bombCount);
  const jpLevelIndex = [-1, -1, -1, -1];
  for (const milestone of milestones) jpLevelIndex[milestone.tier] = milestone.step - 1;
  return {
    fieldIndex: config.fieldIndex,
    fieldSize: config.n,
    bombCount: config.bombCount,
    maxSafe: config.maxSafe,
    nextWinList,
    jpLevelIndex,
    initialSpot: minesInitialGiftSpot(config.fieldIndex, config.bombCount),
    giftMilestones: milestones,
    assumptions: MINES_MODEL_DISCLOSURE,
  };
}

export function minesClientConfig() {
  const jackPotPrice = MINES_BET_RANGE_CENTS.map(betCents =>
    MINES_MODEL_ASSUMPTIONS.giftPayoutMultipliers.map(mult => Math.round(betCents * mult))
  );
  return {
    betRange: [...MINES_BET_RANGE_CENTS],
    defaultBet: MINES_DEFAULT_BET_CENTS,
    probData: {
      fieldSize: [...MINES_FIELD_SIZES],
      bombCountUpperLimit: [...MINES_BOMB_LIMITS],
      jackPotPrice,
      firstNexWinList: MINES_FIELD_SIZES.map((_, fieldIndex) => minesNextWinList(fieldIndex, 1)),
      initialGiftSpotTable: INITIAL_GIFT_SPOT_ROWS.map(row => [...row]),
    },
    modelDisclosure: MINES_MODEL_DISCLOSURE,
  };
}

function randomIndex(rng, max) {
  const value = Number(rng());
  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new TypeError('Mines RNG must return a finite value in [0, 1).');
  }
  return Math.floor(value * max);
}

function emptyGrid(n, value) {
  return Array.from({ length: n }, () => Array(n).fill(value));
}

export function minesCreateRound(rng, { fieldIndex, bombCount, bet, autoPicks = null } = {}) {
  const config = minesFieldConfig(fieldIndex, bombCount);
  const stake = round2(Number(bet));
  if (!Number.isFinite(stake) || stake <= 0) throw badRequest('Enter a valid Mines bet.');
  const indices = Array.from({ length: config.totalCells }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = randomIndex(rng, i + 1);
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  const bombGrid = emptyGrid(config.n, false);
  for (const index of indices.slice(0, config.bombCount)) {
    bombGrid[Math.floor(index / config.n)][index % config.n] = true;
  }
  const nextWinList = minesNextWinList(config.fieldIndex, config.bombCount);
  const milestones = minesGiftMilestones(config.fieldIndex, config.bombCount);
  const giftAtStep = {};
  for (const milestone of milestones) {
    if (randomIndex(rng, 1000) < milestone.oddsPerThousand) giftAtStep[milestone.step] = milestone.tier;
  }
  return {
    ...config,
    bet: stake,
    bombGrid,
    picture: emptyGrid(config.n, MINES_SYMBOLS.NOT_STEPPED),
    nextWinList,
    milestones,
    giftAtStep,
    autoPicks: Array.isArray(autoPicks) ? autoPicks.map(p => [Number(p[0]), Number(p[1])]) : null,
    hasAuto: Array.isArray(autoPicks),
    picks: [],
    step: 0,
    boardWin: 0,
    jackpotTotalWin: 0,
    jackpotList: [],
    giftCount: 0,
    ended: false,
    settled: false,
    finishReason: null,
    totalWin: 0,
  };
}

function revealRemainingBombs(round) {
  for (let col = 0; col < round.n; col++) {
    for (let row = 0; row < round.n; row++) {
      if (round.bombGrid[col][row] && round.picture[col][row] === MINES_SYMBOLS.NOT_STEPPED) {
        round.picture[col][row] = MINES_SYMBOLS.BOMB_NOT_STEPPED;
      }
    }
  }
}

function displayPreviousGifts(round) {
  round.jackpotList = round.jackpotList.map(jp => ({ ...jp, isDisplay: true }));
}

export function minesApplyPick(round, col, row) {
  if (!round || round.ended || round.settled) {
    throw Object.assign(new Error('There is no active Mines round.'), { status: 409 });
  }
  const c = Number(col), r = Number(row);
  if (!Number.isInteger(c) || !Number.isInteger(r) || c < 0 || r < 0 || c >= round.n || r >= round.n) {
    throw badRequest('Choose an unopened square on the current Mines board.');
  }
  if (round.picture[c][r] !== MINES_SYMBOLS.NOT_STEPPED) {
    throw Object.assign(new Error('That Mines square has already been selected.'), { status: 409 });
  }
  displayPreviousGifts(round);
  for (let x = 0; x < round.n; x++) {
    for (let y = 0; y < round.n; y++) {
      if (round.picture[x][y] === MINES_SYMBOLS.FLAG) round.picture[x][y] = MINES_SYMBOLS.STEPPED;
    }
  }
  round.picks.push([c, r]);
  if (round.bombGrid[c][r]) {
    round.picture[c][r] = MINES_SYMBOLS.BOMB_STEPPED;
    round.boardWin = 0;
    round.ended = true;
    round.finishReason = 'mine';
    revealRemainingBombs(round);
    return round;
  }

  round.step++;
  const mult = round.nextWinList[round.step - 1] || 1;
  round.boardWin = round2(round.bet * mult);
  const tier = round.giftAtStep[round.step];
  if (tier != null) {
    const symbol = MINES_SYMBOLS.GIFT_MINI + tier;
    const giftWin = round2(round.bet * MINES_MODEL_ASSUMPTIONS.giftPayoutMultipliers[tier]);
    round.picture[c][r] = symbol;
    round.jackpotTotalWin = round2(round.jackpotTotalWin + giftWin);
    round.jackpotList.push({ isDisplay: false, jackpotType: symbol, tier, totalWin: giftWin });
    round.giftCount++;
  } else {
    round.picture[c][r] = round.step >= round.maxSafe ? MINES_SYMBOLS.STEPPED : MINES_SYMBOLS.FLAG;
  }
  if (round.step >= round.maxSafe) {
    round.ended = true;
    round.finishReason = 'full-clear';
    revealRemainingBombs(round);
  }
  return round;
}

export function minesCashOutRound(round, reason = 'cashout') {
  if (!round || round.ended || round.settled) {
    throw Object.assign(new Error('There is no active Mines round.'), { status: 409 });
  }
  if (round.step < 1) {
    throw Object.assign(new Error('Take Win is available after at least one square has been selected.'), { status: 409 });
  }
  displayPreviousGifts(round);
  round.ended = true;
  round.finishReason = reason;
  revealRemainingBombs(round);
  return round;
}

export function minesSettleRound(round, { refundOnNoPick = false } = {}) {
  if (!round || !round.ended || round.settled) {
    throw Object.assign(new Error('Mines round is not ready to settle.'), { status: 409 });
  }
  revealRemainingBombs(round);
  round.jackpotList = round.jackpotList.map(jp => ({ ...jp, isDisplay: true }));
  const refunded = refundOnNoPick && round.picks.length === 0;
  round.totalWin = refunded ? round.bet : round2(round.boardWin + round.jackpotTotalWin);
  if (refunded) round.finishReason = 'disconnect-refund';
  round.refunded = refunded;
  round.settled = true;
  return round;
}

function picksInRowMajorOrder(n) {
  const picks = [];
  for (let col = 0; col < n; col++) {
    for (let row = 0; row < n; row++) picks.push([col, row]);
  }
  return picks;
}

function normalizePicks(rawPicks, n) {
  if (!Array.isArray(rawPicks)) throw badRequest('Mines picks must be an array of board coordinates.');
  const seen = new Set();
  return rawPicks.map(pick => {
    if (!Array.isArray(pick) || pick.length < 2) throw badRequest('Each Mines pick must be a [column, row] pair.');
    const col = Number(pick[0]), row = Number(pick[1]);
    if (!Number.isInteger(col) || !Number.isInteger(row) || col < 0 || row < 0 || col >= n || row >= n) {
      throw badRequest('A Mines pick is outside the current board.');
    }
    const key = `${col}:${row}`;
    if (seen.has(key)) throw badRequest('Mines pick coordinates must be unique.');
    seen.add(key);
    return [col, row];
  });
}

function finishEmptyRound(round, reason) {
  round.ended = true;
  round.finishReason = reason;
  return minesSettleRound(round);
}

export function minesSimSpin(rng, bet, opts = {}) {
  const fieldIndex = opts.fieldIndex ?? 0;
  const bombCount = opts.bombCount ?? 1;
  const config = minesFieldConfig(fieldIndex, bombCount);
  const cashoutAfter = opts.cashoutAfter == null ? 1 : Number(opts.cashoutAfter);
  if (!Number.isInteger(cashoutAfter) || cashoutAfter < 1 || cashoutAfter > config.maxSafe) {
    throw badRequest(`Cashout target must be between 1 and ${config.maxSafe} safe picks.`);
  }
  const rawPicks = Array.isArray(opts.picks)
    ? opts.picks
    : opts.hasAuto && Array.isArray(opts.autoPicks)
      ? opts.autoPicks
      : picksInRowMajorOrder(config.n).slice(0, cashoutAfter);
  const picks = normalizePicks(rawPicks, config.n);
  const round = minesCreateRound(rng, {
    fieldIndex: config.fieldIndex,
    bombCount: config.bombCount,
    bet,
    autoPicks: opts.auto ? picks : null,
  });
  for (const [col, row] of picks) {
    if (round.ended) break;
    minesApplyPick(round, col, row);
  }

  if (!round.ended) {
    if (opts.settlement === 'disconnect-refund' && round.picks.length === 0) {
      finishEmptyRound(round, 'disconnect-refund');
      round.totalWin = round.bet;
      round.refunded = true;
    } else if (opts.settlement === 'auto-no-picks' && round.picks.length === 0) {
      finishEmptyRound(round, 'auto-no-picks');
    } else if (round.picks.length > 0 && (
      opts.settlement === 'cashout' ||
      opts.settlement === 'disconnect' ||
      opts.settlement === 'auto-cashout' ||
      opts.auto ||
      opts.cashoutAfter != null ||
      !Array.isArray(opts.picks)
    )) {
      minesCashOutRound(round, opts.settlement === 'disconnect' ? 'disconnect' : opts.auto ? 'auto-cashout' : 'cashout');
      minesSettleRound(round);
    } else if (!round.ended) {
      finishEmptyRound(round, opts.settlement || 'unsettled');
    }
  } else {
    minesSettleRound(round);
  }

  const grid = round.picture.map(col => col.slice());
  const symbolNames = {
    '0': 'Unopened', '1': 'Safe', '2': 'Mine', '3': 'Mine hit',
    '4': 'Mini gift', '5': 'Minor gift', '6': 'Major gift', '7': 'Grand gift', '8': 'Current safe pick',
  };
  const feature = round.giftCount > 0 ? 'gift' : 'base';
  const fs = round.giftCount > 0
    ? { awarded: round.giftCount, played: round.giftCount, win: round.jackpotTotalWin, feature: 'gift' }
    : null;
  if (opts.light) {
    return {
      totalWin: round.totalWin,
      baseWin: round.boardWin,
      featureWin: round.jackpotTotalWin,
      feature,
      fs,
      giftCount: round.giftCount,
      safePicks: round.step,
      bombCount: round.bombCount,
      fieldSize: round.n,
      finishReason: round.finishReason,
      modelGrade: 'approx',
      model: MINES_MODEL_DISCLOSURE,
      approximate: true,
      modelAssumptions: MINES_MODEL_DISCLOSURE,
    };
  }
  return {
    rounds: [{
      mode: 'base',
      win: round.totalWin,
      boardWin: round.boardWin,
      giftWin: round.jackpotTotalWin,
      giftCount: round.giftCount,
      safePicks: round.step,
      bombCount: round.bombCount,
      fieldSize: round.n,
      grid,
      steps: [{ grid, wins: [], win: round.totalWin }],
    }],
    totalWin: round.totalWin,
    baseWin: round.boardWin,
    featureWin: round.jackpotTotalWin,
    feature,
    fs,
    giftCount: round.giftCount,
    safePicks: round.step,
    bombCount: round.bombCount,
    fieldSize: round.n,
    finishReason: round.finishReason,
    modelGrade: 'approx',
    model: MINES_MODEL_DISCLOSURE,
    approximate: true,
    modelAssumptions: MINES_MODEL_DISCLOSURE,
    symbolNames,
  };
}

export function minesDisplayResult(round) {
  const grid = round.picture.map(col => col.slice());
  return {
    rounds: [{
      mode: 'base',
      win: round.totalWin,
      boardWin: round.boardWin,
      giftWin: round.jackpotTotalWin,
      giftCount: round.giftCount,
      safePicks: round.step,
      bombCount: round.bombCount,
      fieldSize: round.n,
      grid,
      steps: [{ grid, wins: [], win: round.totalWin }],
    }],
    totalWin: round.totalWin,
    baseWin: round.boardWin,
    featureWin: round.jackpotTotalWin,
    feature: round.giftCount > 0 ? 'gift' : 'base',
    fs: round.giftCount > 0
      ? { awarded: round.giftCount, played: round.giftCount, win: round.jackpotTotalWin, feature: 'gift' }
      : null,
    giftCount: round.giftCount,
    safePicks: round.step,
    bombCount: round.bombCount,
    fieldSize: round.n,
    finishReason: round.finishReason,
    modelGrade: 'approx',
    model: MINES_MODEL_DISCLOSURE,
    approximate: true,
    modelAssumptions: MINES_MODEL_DISCLOSURE,
    symbolNames: {
      '0': 'Unopened', '1': 'Safe', '2': 'Mine', '3': 'Mine hit',
      '4': 'Mini gift', '5': 'Minor gift', '6': 'Major gift', '7': 'Grand gift', '8': 'Current safe pick',
    },
  };
}

export function minesPublicRound(round, balanceTokens, { timestamp = Date.now() } = {}) {
  return {
    picture: round.picture.map(col => col.slice()),
    boardWin: Math.round(round.boardWin * 100),
    currentStep: Math.max(0, round.step - 1),
    jackPotTotalWin: Math.round(round.jackpotTotalWin * 100),
    jackpotList: round.jackpotList.map(jp => ({
      isDisplay: !!jp.isDisplay,
      jackpotType: jp.jackpotType,
      totalWin: Math.round(jp.totalWin * 100),
    })),
    timestamp,
    isEnd: !!round.ended,
    userPoint: Math.round(Number(balanceTokens || 0) * 100),
    ...(round.settled ? { roundWin: Math.round(round.totalWin * 100), finishReason: round.finishReason } : {}),
  };
}
