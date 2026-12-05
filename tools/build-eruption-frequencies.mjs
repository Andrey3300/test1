import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';
const bytes=fs.readFileSync('lib/eruption-observed21.json'),d=JSON.parse(bytes);
const gcd=(a,b)=>b?gcd(b,a%b):a,rat=(a,b=1n)=>{a=BigInt(a);b=BigInt(b);const g=gcd(a<0n?-a:a,b);return[a/g,b/g];},add=(a,b)=>rat(a[0]*b[1]+b[0]*a[1],a[1]*b[1]),mul=(a,b)=>rat(a[0]*b[0],a[1]*b[1]),neg=a=>[-a[0],a[1]];
const groups={zero:d.cycles.filter(c=>c.kind==='base'&&!c.winUnits),positive:d.cycles.filter(c=>c.kind==='base'&&c.winUnits),cash:d.cycles.filter(c=>c.kind==='cash'),free:d.cycles.filter(c=>c.kind==='free'),pattern:d.cycles.filter(c=>c.kind==='pattern')};
// Explicit approximate design assumptions, not estimated original frequencies.
// 1/150 cash, 1/180 FS, 1/100000 pattern. Solve ordinary hit frequency only;
// all line/scatter/jackpot/cycle payout amounts stay exactly unchanged.
const category={cash:rat(1,150),free:rat(1,180),pattern:rat(1,100000)};let rest=rat(96,100);
for(const k of ['cash','free','pattern'])rest=add(rest,neg(mul(category[k],rat(groups[k].reduce((s,c)=>s+c.winUnits,0),120*groups[k].length))));
const perPositive=mul(rest,rat(120,groups.positive.reduce((s,c)=>s+c.winUnits,0)));category.positive=mul(perPositive,rat(groups.positive.length));category.zero=add(rat(1),neg(Object.values(category).reduce(add,rat(0))));
const prob={positive:perPositive};for(const k of ['cash','free','pattern','zero'])prob[k]=mul(category[k],rat(1,groups[k].length));
const kind=c=>c.kind==='base'?(c.winUnits?'positive':'zero'):c.kind;
const denom=Object.values(prob).reduce((a,v)=>a/gcd(a,v[1])*v[1],1n),weights=d.cycles.map(c=>prob[kind(c)][0]*(denom/prob[kind(c)][1]));assert.ok(weights.every(w=>w>0n));const total=weights.reduce((s,w)=>s+w,0n);assert.equal(total,denom);assert.ok(total<BigInt(Number.MAX_SAFE_INTEGER));
assert.equal(weights.reduce((s,w,i)=>s+w*BigInt(d.cycles[i].winUnits),0n)*100n,total*120n*96n);
const out={version:'eruption-scene-frequencies-96-v1',kind:'approximate-whole-cycle-frequency-model',targetRtpPct:96,sourceSha256:crypto.createHash('sha256').update(bytes).digest('hex'),weights:weights.map(Number),totalWeight:Number(total),categoryProbabilities:Object.fromEntries(Object.entries(category).map(([k,r])=>[k,Number(r[0])/Number(r[1])])),note:'Own frequencies, NOT IGT probabilities. Fixed finite recorded support; pattern is rule-constructed. No payout multiplier, balance/time dependency or forced-outcome API.'};fs.writeFileSync('lib/eruption-frequencies21.json',JSON.stringify(out,null,2)+'\n');console.log(out);
