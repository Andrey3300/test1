// Explicit import of the usable sanitized500-cycle capture, NOT raw HAR or the
// later request-only diagnostic. Retain reviewed game data only, no transport.
import fs from 'node:fs';import assert from 'node:assert/strict';
const input=process.argv[2];assert.ok(input,'Pass local sanitized Hot capture');const x=JSON.parse(fs.readFileSync(input));
assert.equal(x.format,'habanero-hot-hot-fruit-extract/v1');for(const k of ['missingGameResponses','unmatchedGameResponses','gameRepliesWithoutGrid','rejectedValues'])assert.equal(x.stats[k],0,k);assert.ok(x.stats.gridReplies>0);
const requests=new Map(),cycles=[];let cycle=null,init=null;
const cash=n=>Math.round(Number(n)*100),sum=xs=>xs.reduce((s,x)=>s+x,0);
for(const e of x.entries){
 const d=e.data,p=d.portmessage;if(e.direction==='request'){requests.set(e.sequence,d);continue;}
 if(d.game.action==='init'){init=structuredClone(d.game.init);continue;}
 if(d.game.action!=='game')continue;const req=requests.get(e.replyTo)?.portmessage;assert.ok(req);
 if(req.gameMode==='base'){assert.equal(cycle,null);cycle={stakeCents:cash(req.coinValue*req.betLevel*req.numLines),frames:[]};assert.equal(req.numLines,15);}else assert.equal(req.gameMode,'free');
 assert.ok(cycle);assert.ok(p.reels.length===5&&p.reels.every(r=>r.length===3));assert.ok(p.virtualreels.length===5&&p.virtualreels.every(r=>r.length===7));
 const frame=structuredClone(p);cycle.frames.push(frame);
 assert.equal(cash(frame.linewinscash),sum((frame.linewins||[]).map(l=>cash(l.wincash))));assert.equal(cash(frame.wincash),cash(frame.linewinscash)+cash(frame.scatterwinscash));assert.equal(cash(frame.totalwincash),sum(cycle.frames.map(f=>cash(f.wincash))));
 if(frame.isgamedone){assert.equal(frame.nextgamestate,'main');cycles.push(cycle);cycle=null;}
}
assert.equal(cycle,null);assert.equal(cycles.length,x.stats.baseSpinRequests);assert.ok(init);
const data={version:'hot-observed-cycles-v1',grade:'calibrated-empirical-replay',note:'Complete observed cycles only, not fresh Habanero reel/paytable generation or recovered provider probabilities. Unseen extremes/retriggers not invented.',sourceLimitations:{unknownFieldsRemoved:x.stats.unknownFieldsRemoved,oversizedBodies:x.stats.oversizedBodies},init,cycles};
function privacy(v){if(v&&typeof v==='object')for(const [k,z]of Object.entries(v)){assert.doesNotMatch(k,/token|session|balance|player|cookie|header|url|pssid|gssid|friendlyid|timestamp/i);privacy(z);}}privacy(data);
fs.writeFileSync('lib/hot-observed21.json',JSON.stringify(data)+'\n');console.log(JSON.stringify({cycles:cycles.length,replies:sum(cycles.map(c=>c.frames.length)),bonuses:cycles.filter(c=>c.frames.length>1).length,stakeCents:sum(cycles.map(c=>c.stakeCents)),winCents:sum(cycles.flatMap(c=>c.frames.map(f=>cash(f.wincash))))},null,2));
