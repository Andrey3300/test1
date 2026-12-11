// Pure API round serializer, shared by the server and protocol regressions.
const round2 = x => Math.round(x * 100) / 100;

// Блок 3.1: нормализованный протокол результата — каждый раунд (база/фриспин) отдаётся
// клиенту в единой форме: сетка, выигрыши с ячейками, скаттеры, feature-шаги, fs-контекст.
export function normRounds(result) {
  if (!result || !Array.isArray(result.rounds)) return [];
  const normWins = wins => (Array.isArray(wins) ? wins.map(w => ({
    symbol: w.symbol ?? null, label: w.label ?? null, line: w.line ?? null,
    count: w.count ?? null, ways: w.ways ?? null, cells: Array.isArray(w.cells) ? w.cells : [],
    pay: round2(Number(w.pay) || 0), uncappedPay:w.uncappedPay,
    ...(w.basePay==null?{}:{basePay:round2(w.basePay),multiplier:w.multiplier}),
  })) : []);
  const normSteps = steps => (Array.isArray(steps) ? steps.map(s => ({
    grid: s.grid || null, wins: normWins(s.wins), win: round2(Number(s.win) || 0),
    ...(s.spots?{spots:s.spots}:{}),
    ...(s.splash?{splash:s.splash,scatter:s.scatter,maxWinReached:s.maxWinReached}:{}),
    multiplier: s.multiplier ?? null, orbs: Array.isArray(s.orbs) ? s.orbs : undefined,
  })) : undefined);
  const fsTotal = result.fs ? Number(result.fs.played ?? result.fs.awarded ?? 0) : 0;
  return result.rounds.map(r => ({
    ...(r.splash?{splash:r.splash}:{}),
    ...(r.bonanza?{bonanza:r.bonanza}:{}),
    ...(r.fallen?{fallen:r.fallen}:{}),
    ...(r.book?{book:r.book}:{}),
    ...(r.hot?{hot:r.hot}:{}),
    ...(r.crown?{crown:r.crown}:{}),
    ...(r.coins?{coins:r.coins}:{}),
    ...(r.tiger?{tiger:r.tiger}:{}),
    ...(r.ox?{ox:r.ox}:{}),
    ...(r.eruption?{eruption:r.eruption}:{}),
    mode: r.mode || 'base',
    fsIndex: Number(r.fsIndex) || 0,
    fsTotal: r.fsTotal == null ? fsTotal : Number(r.fsTotal),
    grid: r.grid || null,
    wins: normWins(r.wins),
    scatter: { count: Number(r.scatter?.count) || 0, cells: r.scatter?.cells || [], pay: round2(Number(r.scatter?.pay) || 0), stepIndex:r.scatter?.stepIndex, superCount:r.scatter?.superCount, superCells:r.scatter?.superCells, uncappedPay:r.scatter?.uncappedPay },
    retrigger:r.retrigger, fsTotalBefore:r.fsTotalBefore, maxWinReached:r.maxWinReached, uncappedWin:r.uncappedWin,
    multiplierBefore:r.multiplierBefore, multiplierAfter:r.multiplierAfter, appliedMultiplier:r.appliedMultiplier,
    featurePay: round2(Number(r.featurePay) || 0),
    win: round2(Number(r.win) || 0),
    steps: normSteps(r.steps),
    ...(r.profile==null?{}:{profile:r.profile,reelSet:r.reelSet,initialGrid:r.initialGrid,expansions:r.expansions,sticky:r.sticky}),
  }));
}

