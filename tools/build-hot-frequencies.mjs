// Explicit user-authorized calibration of whole-cycle frequencies, not payouts.
// Offline build step, never called by the wallet or exposed to client settings.
import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';
const path=new URL('../lib/hot-observed21.json',import.meta.url),bytes=fs.readFileSync(path),data=JSON.parse(bytes),targetPct=95;
const stakes=new Set(data.cycles.map(c=>c.stakeCents));assert.equal(stakes.size,1);
const stake=[...stakes][0],wins=data.cycles.map(c=>c.frames.reduce((s,r)=>s+Math.round(r.wincash*100),0)),positive=wins.filter(w=>w>0).length,zero=wins.length-positive,sum=wins.reduce((s,w)=>s+w,0);
// Common positive weight a and zero weight b, preserving ALL conditional
// frequencies within each group. Solve a*sum / (stake*(positive*a+zero*b))=95/100.
let a=targetPct*stake*zero,b=100*sum-targetPct*stake*positive;assert.ok(a>0&&b>0);
const gcd=(a,b)=>b?gcd(b,a%b):a,g=gcd(a,b);a/=g;b/=g;
const config={version:'hot-calibrated-cycles-v1',kind:'calibrated-empirical-replay',targetRtpPct:targetPct,sourceSha256:crypto.createHash('sha256').update(bytes).digest('hex'),cycleCount:wins.length,positiveCycleWeight:a,zeroCycleWeight:b,note:'User-requested frequency calibration of complete recorded cycles. Payouts/grids unchanged. Not recovered Habanero probabilities, reels, volatility or provider RTP.'};
assert.equal(a*sum*100,targetPct*stake*(positive*a+zero*b));
fs.writeFileSync(new URL('../lib/hot-frequencies21.json',import.meta.url),JSON.stringify(config,null,2)+'\n');console.log(JSON.stringify({...config,positiveCycles:positive,zeroCycles:zero,hitPct:100*positive*a/(positive*a+zero*b)},null,2));
