// Reproducible offline audit of complete paid cycles, NOT a calibration applied
// to live spins. Each natural spin includes every FS it triggers. Bet is 1.
// Usage: node tools/audit-gates.mjs [spins-per-seed=500000] [--detailed]
// GAME=03-gates-olympus-1000 or GAME=04-gates-olympus selects the game; --ante audits its paid ante.
// --detailed retains round grids for a payout/orb breakdown (slower).
import { engine21Spin, mulberry32 } from '../lib/engine21.js';
import { bonus21Options } from '../lib/bonus21.js';

const spins = Number(process.argv[2] || 500000);
if (!Number.isSafeInteger(spins) || spins < 200 || spins > 2000000) {
  throw new Error('spins-per-seed must be an integer between 200 and 2000000');
}
const detailed = process.argv.includes('--detailed');
const seeds = [12345, 98765, 20261129, 3307];
const game = process.env.GAME || '08-gates-super-scatter';
if(!['03-gates-olympus-1000','04-gates-olympus','08-gates-super-scatter'].includes(game))throw new Error('Unsupported audit game');
const ante=process.argv.includes('--ante');
const {stake,options}=bonus21Options(game,1,false,0,ante);
const reports = [];
for (const seed of seeds) {
  const rng = mulberry32(seed);
  let total = 0, sq = 0, hits = 0, aboveStake = 0, triggers = 0, base = 0, fs = 0;
  let max = 0, batchWin = 0, profitBatches = 0;
  const batches = [];
  const detail = { baseSymbols:0, baseOrbUplift:0, baseScatters:0, baseOrbScreens:0, baseCollectedOrbs:0, superScatterScreens:0 };
  for (let i = 0; i < spins; i++) {
    const r = engine21Spin(game, rng, stake, {...options,light:!detailed});
    const win = r.totalWin;
    total += win; sq += win*win; base += r.baseWin; fs += r.featureWin;
    if (win > 0) hits++;
    if (win > 1) aboveStake++;
    if (r.fs) triggers++;
    max = Math.max(max,win);
    batchWin += win;
    if ((i+1)%200 === 0) {
      batches.push(batchWin/200);
      if (batchWin > 200) profitBatches++;
      batchWin = 0;
    }
    if (detailed) {
      const round = r.rounds[0];
      const symbols = round.steps.reduce((sum,s)=>sum+s.win,0);
      detail.baseSymbols += symbols;
      detail.baseScatters += round.scatter.pay;
      detail.baseOrbUplift += round.win - symbols - round.scatter.pay;
      if (round.orbSum > 0) detail.baseOrbScreens++;
      if (round.appliedMultiplier > 1) detail.baseCollectedOrbs++;
      if (round.scatter.superCount > 0) detail.superScatterScreens++;
    }
  }
  const rtp = total/spins;
  const se = Math.sqrt(Math.max(0,sq/spins-rtp*rtp)/spins);
  batches.sort((a,b)=>a-b);
  reports.push({seed,spins,rtp,confidence95NormalApprox:[rtp-1.96*se,rtp+1.96*se],hitRate:hits/spins,
    aboveStakeRate:aboveStake/spins,fsTriggerRate:triggers/spins,
    baseContribution:base/spins,fsContribution:fs/spins,maxWinX:max,
    nonOverlapping200SpinSessions:{count:batches.length,profitRate:profitBatches/batches.length,
      medianRtp:batches[Math.floor(batches.length/2)],p95Rtp:batches[Math.floor(batches.length*0.95)]},
    ...(detailed?{detail:Object.fromEntries(Object.entries(detail).map(([k,v])=>[k,v/spins]))}:{}),
  });
}
console.log(JSON.stringify({game,cost:1,mathStake:stake,ante,mode:'natural paid cycles including all triggered FS',
  note:'Synthetic estimated frequencies, not provider RTP. Normal-approximation confidence intervals can miss rare tails; short sessions are not guaranteed to lose.',
  reports,aggregateRtp:reports.reduce((s,r)=>s+r.rtp,0)/reports.length},null,2));
