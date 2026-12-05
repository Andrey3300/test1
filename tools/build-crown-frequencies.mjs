// Frequency-only calibration. Exact integer expectation9637/10000, not payout scaling.
import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';
const bytes=fs.readFileSync(new URL('../lib/crown-observed21.json',import.meta.url)),d=JSON.parse(bytes),stake=d.cycles[0].stakeUnits;
assert.ok(d.cycles.every(c=>c.stakeUnits===stake));const positive=d.cycles.filter(c=>c.winUnits>0).length,zero=d.cycles.length-positive,sum=d.cycles.reduce((s,c)=>s+c.winUnits,0);
let a=9637*stake*zero,b=10000*sum-9637*stake*positive;assert.ok(a>0&&b>0);const gcd=(a,b)=>b?gcd(b,a%b):a,g=gcd(a,b);a/=g;b/=g;
assert.equal(a*sum*10000,9637*stake*(a*positive+b*zero));
const out={version:'crown-calibrated-scenes-v1',kind:'calibrated-empirical-replay',targetRtpPct:96.37,sourceSha256:crypto.createHash('sha256').update(bytes).digest('hex'),cycleCount:d.cycles.length,positiveCycleWeight:a,zeroCycleWeight:b,note:'User-requested96.37% expectation by frequencies of whole recorded scenes. Payouts/symbols unchanged apart from stake denomination. Not recovered Amusnet math; no unseen jackpot/gamble/tail. Model max38x.'};
fs.writeFileSync(new URL('../lib/crown-frequencies21.json',import.meta.url),JSON.stringify(out,null,2)+'\n');console.log({...out,positive,zero,hitPct:100*a*positive/(a*positive+b*zero)});
