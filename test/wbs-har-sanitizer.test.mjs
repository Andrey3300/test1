import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const folder = 'tools/wild-bounty-har-sanitizer/';
const core = fs.readFileSync(folder + 'core.js', 'utf8');
const html = fs.readFileSync(folder + 'index.html', 'utf8');
const W = JSON.parse(fs.readFileSync('games/15-wild-bounty-showdown/offline/mock-data.json', 'utf8'));

function api() {
 const c = { TextDecoder, TextEncoder, URL, URLSearchParams, Uint8Array, DataView, atob };
 vm.runInNewContext(core + ';globalThis.api=WbsHarSanitizer;', c);
 return c.api;
}
const extract = h => JSON.parse(JSON.stringify(api().extract(h)));
const har = entries => ({ log: { entries } });

const urlV4 = 'https://PRIVATE_HOST.pgsoft.example/game-api/wild-bounty-sd/v4/Spin?atk=PRIVATE_QUERY_TOKEN&otk=PRIVATE_OTK';
const urlV2 = 'https://PRIVATE_HOST.pgsoft.example/game-api/wild-bounty-sd/v2/Spin?atk=PRIVATE_QUERY_TOKEN';
const sampleGrid = [9, 9, 2, 6, 2, 4, 6, 0, 5, 9, 8, 5, 0, 7, 6, 9, 4, 2, 7, 6, 2, 5, 9, 3];
const sampleOrl =  [9, 9, 2, 6, 2, 4, 6, 2, 5, 9, 8, 5, 2, 7, 6, 9, 4, 2, 7, 6, 2, 5, 9, 3];
const request = { cs: 0.3, ml: 2, atk: 'PRIVATE_TOKEN', wk: 'PRIVATE_WALLET_KEY', id: 'PRIVATE_TX_ID', password: 'PRIVATE_PASSWORD' };
const spin = {
 dt: {
  si: {
   sid: '9000000000000000001',
   psid: '9000000000000000001',
   st: 1,
   nst: 4,
   cs: 0.3,
   ml: 2,
   tb: 12,
   tbb: 12,
   tw: 36.0,
   aw: 36.0,
   ctw: 36.0,
   ssaw: 36.0,
   twbm: 36.0,
   np: 24.0,
   gwt: 1,
   rl: sampleGrid,
   orl: sampleOrl,
   wp: { 2: [2, 4, 7, 12, 17, 20] },
   lw: { 2: 36.0 },
   snww: { 2: 2 },
   rwsp: { 2: 30.0 },
   wpl: [2, 4, 7, 12, 17, 20],
   prbr: [2, 4, 17, 20],
   gsb: [7, 11, 12, 15],
   gs: [11, 15],
   wgs: [7, 12],
   rns: [[9], [5], [], [], [4, 5], []],
   ngs: [[0], [0], [], [], [0, 0], []],
   sc: 0,
   gm: 1,
   ngm: 2,
   imw: false,
   fstc: { 4: 1 },
   bl: 10000,
   blb: 10000,
   blab: 9988,
   hashr: 'PRIVATE_HASHR',
   wk: 'PRIVATE_WK',
   unknownSecret: 'PRIVATE_UNKNOWN_VAL',
   playerId: 'PRIVATE_PLAYER_ID'
  }
 },
 err: null
};

const entry = (req = request, res = spin, path = urlV4) => ({
 request: {
  method: 'POST',
  url: path,
  headers: [{ name: 'Cookie', value: 'PRIVATE_COOKIE=secret_pw' }, { name: 'Authorization', value: 'Bearer PRIVATE_JWT' }],
  postData: { text: JSON.stringify(req) }
 },
 response: {
  status: 200,
  headers: [{ name: 'Set-Cookie', value: 'PRIVATE_SET_COOKIE' }],
  content: { mimeType: 'application/json', text: JSON.stringify(res) }
 }
});

// Wild Bounty Showdown (game 135) transport shuffle: constant sum = 9
function shuffle135(bytes, key = 113) {
 const a = [...bytes];
 let x = BigInt(key + 9), y = x + 1n;
 for (let i = a.length - 1; i > 0; i--) {
  let z = x, w = y;
  x = w; z ^= z << 23n; z ^= z >> 17n; z ^= w; z ^= w >> 26n; y = z;
  const j = Number((w + z) % BigInt(i + 1));
  [a[i], a[j]] = [a[j], a[i]];
 }
 a.splice(9 % a.length, 0, key);
 return Buffer.from(a);
}
function vint(n) {
 let v = BigInt.asUintN(64, BigInt(n)), a = [];
 while (v > 127n) { a.push(Number(v & 127n) | 128); v >>= 7n; }
 a.push(Number(v));
 return Buffer.from(a);
}
function field(n, t, v) {
 return Buffer.concat([vint(n * 8 + t), t === 0 ? vint(v) : t === 2 ? Buffer.concat([vint(v.length), v]) : v]);
}
const f64 = v => { const b = Buffer.alloc(8); b.writeDoubleLE(v); return b; };
const reqBytes135 = (fb = 0) => Buffer.concat([
 field(5, 2, Buffer.from('PRIVATE_REQ_TX_ID')),
 field(12, 2, Buffer.from('PRIVATE_BINARY_WK')),
 field(21, 1, f64(0.3)),
 field(22, 0, 2),
 ...(fb ? [field(24, 0, fb)] : [])
]);
function binaryEntry(response, kind = 'Spin', key = 113, ver = 'v4', fb = 0) {
 return {
  request: {
   method: 'POST',
   url: `https://PRIVATE_HOST/game-api/wild-bounty-sd/${ver}/${kind}?atk=PRIVATE_BIN_ATK`,
   headers: [{ name: 'Cookie', value: 'PRIVATE_COOKIE' }],
   postData: { encoding: 'base64', text: shuffle135(reqBytes135(fb), key).toString('base64') }
  },
  response: {
   status: 200,
   content: { mimeType: 'application/octet-stream', encoding: 'base64', text: shuffle135(Buffer.from(response, 'base64'), key).toString('base64') }
  }
 };
}

test('WBS JSON v4/v2: preserves 24-cell 3-4-5-5-4-3 grid, symbol maps, gold frames, cascades, fb=2; strips all secrets/balances/IDs', () => {
 const r = extract(har([entry(request, spin, urlV4), entry({ cs: 0.3, ml: 2, fb: 2, atk: 'PRIVATE' }, spin, urlV2)]));
 const s = r.output.entries[1].data.si;
 assert.deepEqual(s.rl, sampleGrid);
 assert.deepEqual(s.orl, sampleOrl);
 assert.deepEqual(s.wp, { 2: [2, 4, 7, 12, 17, 20] });
 assert.deepEqual(s.lw, { 2: 36 });
 assert.deepEqual(s.snww, { 2: 2 });
 assert.deepEqual(s.rwsp, { 2: 30 });
 assert.deepEqual(s.wpl, [2, 4, 7, 12, 17, 20]);
 assert.deepEqual(s.prbr, [2, 4, 17, 20]);
 assert.deepEqual(s.gsb, [7, 11, 12, 15]);
 assert.deepEqual(s.gs, [11, 15]);
 assert.deepEqual(s.wgs, [7, 12]);
 assert.deepEqual(s.rns, [[9], [5], [], [], [4, 5], []]);
 assert.deepEqual(s.ngs, [[0], [0], [], [], [0, 0], []]);
 assert.equal(s.gm, 1);
 assert.equal(s.ngm, 2);
 assert.equal(s.ssaw, 36);
 assert.equal(s.twbm, 36);
 assert.equal(s.imw, false);
 assert.equal(s.sid, 'round-1');
 assert.equal(s.psid, 'round-1');
 assert.equal(r.output.entries[2].data.fb, 2);
 assert.equal(r.output.stats.gridReplies, 2);
 assert.equal(r.output.stats.spinRequests, 2);
 assert.ok(!r.serialized.includes('PRIVATE'));
 assert.ok(!r.serialized.includes('9000000000000000001'));
 for (const k of ['bl', 'blb', 'blab', 'hashr', 'wk', 'unknownSecret', 'playerId']) {
  assert.ok(!Object.hasOwn(s, k), `unexpected leaked key ${k}`);
 }
});

test('WBS binary mock-data fixtures: decodes gameInfo + winStart/End + cascadeStart/Middle/End + all losses with sum=9 shuffle, zero secrets leaked', () => {
 const allFixtures = [
  binaryEntry(W.gameInfo, 'GameInfo/Get', 113, 'v2'),
  binaryEntry(W.winStart, 'Spin', 17, 'v4'),
  binaryEntry(W.winEnd, 'Spin', 53, 'v4'),
  binaryEntry(W.cascadeStart, 'Spin', 71, 'v4'),
  binaryEntry(W.cascadeMiddle, 'Spin', 91, 'v4'),
  binaryEntry(W.cascadeEnd, 'Spin', 107, 'v4'),
  ...W.losses.map((v, i) => binaryEntry(v, 'Spin', (i * 37 + 9) % 256, 'v4'))
 ];
 const r = extract(har(allFixtures)), s = r.output.stats;
 assert.equal(s.gameInfoResponses, 1);
 assert.equal(s.initGrids, 1);
 assert.equal(s.spinRequests, 5 + W.losses.length);
 assert.equal(s.spinResponses, 5 + W.losses.length);
 assert.equal(s.gridReplies, 5 + W.losses.length);
 assert.equal(s.binaryMessages, allFixtures.length * 2);
 assert.equal(s.unknownFieldsRemoved, 0);
 assert.equal(s.rejectedValues, 0);
 assert.ok(s.privateFieldsRemoved > 0);
 assert.ok(!r.serialized.includes('PRIVATE'));
 assert.ok(!r.serialized.includes('PGC'));
 assert.ok(!r.serialized.includes('100000'));
 assert.ok(!r.serialized.includes('#MV#'));

 const info = r.output.entries[1].data.fields[900];
 assert.deepEqual(info.coinValues, [0.03, 0.1, 0.3, 0.9]);
 assert.deepEqual(info.betLevels, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
 assert.equal(info.lines, 20);
 assert.equal(info.maxWinMultiplier, 5000);
 assert.equal(info.payoutFields[1], 3);
 assert.equal(info.payoutFields[4], 35);

 const winStart = r.output.entries[3].data.fields;
 assert.equal(winStart[17], 36);
 assert.equal(winStart[109], 1);
 assert.equal(winStart[110], 2);
 assert.deepEqual(winStart[101], [{ symbol: 2, positions: [2, 4, 7, 12, 17, 20] }]);
 assert.deepEqual(winStart[102], [{ symbol: 2, win: 36 }]);
 assert.deepEqual(winStart[103], [{ symbol: 2, ways: 2 }]);
 assert.deepEqual(winStart[105], [2, 4, 17, 20]);
 assert.deepEqual(winStart[114], [7, 12]);
 assert.equal(winStart[115], 36);
 assert.equal(winStart[117], 36);

 const winEnd = r.output.entries[5].data.fields;
 assert.deepEqual(winEnd[107], [[9], [5], [], [], [4, 5], []]);
 assert.deepEqual(winEnd[113], [[0], [0], [], [], [0, 0], []]);

 const cascadeEnd = r.output.entries[11].data.fields;
 assert.equal(cascadeEnd[3], 4);
 assert.equal(cascadeEnd[4], 1);
 assert.deepEqual(cascadeEnd[56], { 4: 2 });
 assert.equal(cascadeEnd[109], 4);
 assert.equal(cascadeEnd[115], 10.2);

 for (const row of r.output.entries.filter(x => x.direction === 'response')) {
  for (const k of [8, 9, 12, 13, 14, 59]) assert.equal(row.data.fields[k], undefined);
 }
});

test('WBS binary shuffle keys [0,1,9,113,255], fb tags 24/60, FreeSpin submessage 119, fstc 21/22, and GameInfo gcs.bf', () => {
 for (const key of [0, 1, 9, 113, 255]) {
  const r = extract(har([binaryEntry(W.winStart, 'Spin', key)]));
  assert.equal(r.output.stats.gridReplies, 1);
  assert.equal(r.output.entries[1].data.fields[17], 36);
  assert.equal(r.output.entries[1].data.fields.sid, 'round-1');
 }

 // Binary Free Spin step + Feature Buy request tag 24 + nullable tag 60 + fs tag 119 + fstc {21, 22}
 const fsSub = Buffer.concat([field(1, 0, 3), field(2, 0, 10), field(3, 0, 2), field(4, 1, f64(240))]);
 const fbVal = Buffer.concat([field(1, 0, 2)]);
 const fsPayload = Buffer.concat([
  field(1, 2, Buffer.from('555')),
  field(2, 2, Buffer.from('554')),
  field(3, 0, 21),
  field(4, 0, 22),
  field(17, 1, f64(96)),
  field(51, 0, 2),
  field(52, 1, f64(0.3)),
  field(53, 2, Buffer.from(sampleGrid)),
  field(56, 2, Buffer.concat([field(1, 0, 21), field(2, 0, 3)])),
  field(56, 2, Buffer.concat([field(1, 0, 22), field(2, 0, 1)])),
  field(60, 2, fbVal),
  field(108, 0, 3),
  field(109, 0, 16),
  field(110, 0, 32),
  field(118, 0, 1),
  field(119, 2, fsSub)
 ]);
 const rf = extract(har([binaryEntry(fsPayload.toString('base64'), 'Spin', 19, 'v4', 2)]));
 assert.equal(rf.output.entries[0].data.fb, 2);
 const f = rf.output.entries[1].data.fields;
 assert.equal(f[3], 21);
 assert.equal(f[4], 22);
 assert.equal(f[60], 2);
 assert.equal(f[109], 16);
 assert.equal(f[110], 32);
 assert.equal(f[118], true);
 assert.deepEqual(f[56], { 21: 3, 22: 1 });
 assert.deepEqual(f[119], { s: 3, ts: 10, as: 2, aw: 240 });

 // JSON GameInfo with gcs.bf + private stripping
 const giJson = {
  dt: {
   bl: 999999,
   cc: 'USD',
   cs: [0.03, 0.1, 0.3, 0.9],
   ml: [1, 2, 3],
   mxl: 20,
   maxwm: 5000,
   wt: { mw: 3, bw: 5, mgw: 15, smgw: 35 },
   gcs: { bf: { is: true, bm: 75, t: 1000, bms: [75], secretKey: 'PRIVATE' }, otherSecret: 'PRIVATE' }
  }
 };
 const rg = extract(har([entry({ cs: 0.3, ml: 2 }, giJson, 'https://PRIVATE/game-api/wild-bounty-sd/v4/GameInfo/Get')]));
 assert.deepEqual(rg.output.analytics.gameInfo[0].featureBuy, { is: true, bm: 75, t: 1000, bms: [75] });
 assert.ok(!rg.serialized.includes('PRIVATE'));
 assert.ok(!rg.serialized.includes('999999'));
 assert.ok(!rg.serialized.includes('USD'));
});

test('WBS skips unrelated slotslaunch/wallet/other games and handles proxy wrapper + form + base64 JSON', () => {
 const slotslaunchPage = { request: { url: 'https://slotslaunch.com/pocket-games-soft/wild-bounty-showdown?token=PRIVATE_SL_TOKEN', headers: [{ name: 'Cookie', value: 'PRIVATE_SL_COOKIE' }] }, response: { status: 200, content: { text: '<html>PRIVATE_HTML_PASSWORD</html>' } } };
 const walletCall = { request: { url: 'https://PRIVATE/web-api/game-proxy/GameWallet/Get?tk=PRIVATE_WALLET' }, response: { status: 200, content: { text: JSON.stringify({ dt: { cb: 123456, password: 'PRIVATE' } }) } } };
 const oxCall = entry(request, spin, 'https://PRIVATE/game-api/fortune-ox/v4/Spin');
 const proxied = entry(
  { cs: 0.3, ml: 2, wk: 'PRIVATE_WK' },
  spin,
  'https://slotslaunch.com/api/proxy?url=' + encodeURIComponent('https://PRIVATE_API/game-api/wild-bounty-sd/v4/Spin?atk=PRIVATE_ATK')
 );
 const formEntry = {
  request: { method: 'POST', url: urlV4, postData: { params: [{ name: 'cs', value: '0.3' }, { name: 'ml', value: '2' }, { name: 'fb', value: '2' }, { name: 'wk', value: 'PRIVATE_FORM_WK' }] } },
  response: { status: 200, content: { encoding: 'base64', text: Buffer.from(JSON.stringify(spin)).toString('base64') } }
 };
 const r = extract(har([slotslaunchPage, walletCall, oxCall, proxied, formEntry]));
 assert.equal(r.output.stats.ignoredEntries, 3);
 assert.equal(r.output.stats.recognizedEntries, 2);
 assert.equal(r.output.stats.gridReplies, 2);
 assert.equal(r.output.entries[2].data.fb, 2);
 assert.ok(!r.serialized.includes('PRIVATE'));
 assert.ok(!r.serialized.includes('slotslaunch.com'));
 assert.ok(!r.serialized.includes('123456'));
});

test('WBS 24-cell grid validation and invalid cascade/FS values fail closed', () => {
 // Invalid symbol 99 (no placeholder corners in WBS!) & negative int32 (-1) -> flagged null
 const badCells = Buffer.from([9, 9, 2, 6, 2, -1, 6, 0, 5, 9, 8, 5, 0, 7, 6, 9, 4, 2, 7, 6, 2, 5, 9, 99].map(v => v & 0xff));
 const packedBad = Buffer.concat([9, 9, 2, 6, 2, -1, 6, 0, 5, 9, 8, 5, 0, 7, 6, 9, 4, 2, 7, 6, 2, 5, 9, 99].map(v => vint(v)));
 const m1 = Buffer.concat([Buffer.from(W.losses[0], 'base64'), field(53, 2, packedBad)]);
 const r1 = extract(har([binaryEntry(m1.toString('base64'))]));
 assert.equal(r1.output.stats.gridReplies, 0);
 assert.equal(r1.output.stats.partialBinaryMessages, 1);
 assert.equal(r1.output.entries[1].data.fields[53][5], null);
 assert.equal(r1.output.entries[1].data.fields[53][23], null);
 assert.deepEqual(r1.output.entries[1].decodeDiagnostic.issues.map(x => x.code), ['negative-int32-cell', 'symbol-range']);

 // Wrong grid length (12 instead of 24) rejected cleanly
 const short12 = Buffer.concat(Array.from({ length: 12 }, () => vint(3)));
 const r2 = extract(har([binaryEntry(Buffer.concat([Buffer.from(W.losses[0], 'base64'), field(53, 2, short12)]).toString('base64'))]));
 assert.equal(r2.output.entries[1].data.fields[53], undefined);
 assert.equal(r2.output.entries[1].decodeDiagnostic.issues[0].code, 'grid-length');

 // Fail-closed invalid states/flags/snww
 const badMeta = Buffer.concat([
  Buffer.from(W.losses[0], 'base64'),
  field(3, 0, 99), // invalid state
  field(118, 0, 7), // invalid bool imw
  field(103, 2, Buffer.concat([field(1, 0, 2), field(2, 0, 99999)])) // >3600 ways
 ]);
 const r3 = extract(har([binaryEntry(badMeta.toString('base64'))]));
 assert.equal(r3.output.entries[1].data.fields[118], undefined);
 assert.equal(r3.output.entries[1].data.fields[103], undefined);
 assert.ok(!r3.serialized.includes('99999'));
 assert.ok(badCells.length === 24);
});

test('WBS analytics: tracks base cascades (1->4->1), natural FS + retrigger (1->21->22->1), Feature Buy separation (fb=2), and 6-reel symbol/gold frequencies', () => {
 const baseGrid = [2, 3, 4, 5, 6, 7, 8, 9, 2, 3, 4, 5, 6, 7, 8, 9, 2, 3, 4, 5, 6, 7, 8, 9];
 const mkSi = overrides => ({ sid: '100', psid: '100', st: 1, nst: 1, cs: 0.3, ml: 2, tb: 12, tw: 0, rl: baseGrid, orl: baseGrid, gm: 1, ngm: 1, sc: 0, gs: [7, 12], ...overrides });

 // 1. Base loss (paid 12, win 0)
 const loss1 = mkSi({ sid: '101', psid: '101' });
 // 2. Base cascade round: st=1 -> st=4 -> nst=1 (paid 12 once, win 6 + 18 = 24)
 const cas1 = mkSi({ sid: '102', psid: '102', st: 1, nst: 4, tw: 6, wgs: [7] });
 const cas2 = mkSi({ sid: '103', psid: '102', st: 4, nst: 1, tb: 0, tw: 18, gm: 2, ngm: 1, wgs: [12] });
 // 3. Natural FS trigger: st=1 -> st=21 (paid 12 once, win 0, 3 scatters) -> FS1 (st=21->22) -> FS1 cascade (st=22->21, retrigger +2, gm=16) -> FS2 end (st=21->1)
 const trig = mkSi({ sid: '104', psid: '104', st: 1, nst: 21, tw: 0, sc: 3, fs: { s: 0, ts: 10, as: 0, aw: 0 } });
 const fs1 = mkSi({ sid: '105', psid: '104', st: 21, nst: 22, tb: 0, tw: 40, gm: 8, ngm: 16, fs: { s: 1, ts: 10, as: 0, aw: 40 } });
 const fs1c = mkSi({ sid: '106', psid: '104', st: 22, nst: 21, tb: 0, tw: 80, gm: 16, ngm: 8, wgs: [8, 13], sc: 3, fs: { s: 1, ts: 12, as: 2, aw: 120 } });
 const fs2 = mkSi({ sid: '107', psid: '104', st: 21, nst: 1, tb: 0, tw: 0, gm: 8, ngm: 1, fs: { s: 2, ts: 12, as: 0, aw: 120 } });
 // 4. Feature Buy (fb=2, paid 900 = 75*12, FS1 win 450, ends immediately at 1 for brevity)
 const fbTrig = { req: { cs: 0.3, ml: 2, fb: 2 }, si: mkSi({ sid: '108', psid: '108', st: 1, nst: 21, fb: 2, tb: 900, tw: 0, sc: 3 }) };
 const fbFs = { req: null, si: mkSi({ sid: '109', psid: '108', st: 21, nst: 1, tb: 0, fb: 2, tw: 450, gm: 8, ngm: 1, fs: { s: 1, ts: 10, as: 0, aw: 450 } }) };

 const harEntries = [loss1, cas1, cas2, trig, fs1, fs1c, fs2].map(si => entry(request, { dt: { si } }))
  .concat([
   entry(fbTrig.req, { dt: { si: fbTrig.si } }),
   entry(request, { dt: { si: fbFs.si } })
  ]);

 const r = extract(har(harEntries));
 const a = r.output.analytics;

 // 3 normal paid rounds (36), 1 Feature Buy (900)
 assert.equal(a.spins.normalRootSpins, 3);
 assert.equal(a.spins.featureBuyRootSpins, 1);
 assert.equal(a.spins.baseCascadeSteps, 1);
 assert.equal(a.spins.freeSpinRootSteps, 3);
 assert.equal(a.spins.freeSpinCascadeSteps, 1);
 assert.equal(a.spins.normalBetSum, 36);
 assert.equal(a.spins.featureBuyBetSum, 900);
 assert.equal(a.spins.normalTotalWinSum, 144); // 24 + 120
 assert.equal(a.spins.featureBuyWinSum, 450);
 assert.equal(a.spins.totalWinSum, 594);
 assert.equal(a.spins.normalEmpiricalRtpPct, 400);
 assert.equal(a.spins.featureBuyEmpiricalRtpPct, 50);
 assert.equal(a.spins.maxWinMultiplier, 37.5); // 450 / 12 baseBet

 // Gold frames: all 9 steps had gs=[7,12] -> 18 gold frames (9 R3, 9 R4), wgs = 1+1+2 = 4
 assert.equal(a.cascadesAndMultipliers.goldFrames.totalGoldFramesSeen, 18);
 assert.equal(a.cascadesAndMultipliers.goldFrames.reel3Count, 9);
 assert.equal(a.cascadesAndMultipliers.goldFrames.reel4Count, 9);
 assert.equal(a.cascadesAndMultipliers.goldFrames.winningTransformsTotal, 4);
 assert.equal(a.cascadesAndMultipliers.goldFrames.winningTransformsBase, 2);
 assert.equal(a.cascadesAndMultipliers.goldFrames.winningTransformsFs, 2);

 // Free spin tracking
 assert.equal(a.freeSpinsAndFeatureBuy.naturalTriggers, 1);
 assert.equal(a.freeSpinsAndFeatureBuy.featureBuyTriggers, 1);
 assert.equal(a.freeSpinsAndFeatureBuy.retriggerEvents, 1);
 assert.equal(a.freeSpinsAndFeatureBuy.retriggerSpinsAwarded, 2);
 assert.equal(a.freeSpinsAndFeatureBuy.sessions.length, 2);
 assert.equal(a.freeSpinsAndFeatureBuy.sessions[0].totalWinBaseX, 10);
 assert.equal(a.freeSpinsAndFeatureBuy.sessions[0].maxMultiplier, 16);
 assert.equal(a.freeSpinsAndFeatureBuy.sessions[1].isFeatureBuy, true);
 assert.equal(a.freeSpinsAndFeatureBuy.sessions[1].totalWinPaidX, 0.5);

 // Symbol table counts only the 3 normal st=1 grids (3 * 24 = 72 cells), NOT FB or cascade steps
 assert.equal(a.symbols.normalCompleteGrids, 3);
 assert.equal(a.symbols.totalActiveCells, 72);
 assert.equal(a.symbols.perSymbol.reduce((acc, row) => acc + row.total, 0), 72);
});

test('WBS OPTIONS preflight, HTTP errors, unknown binary cap at 256, and >240k export completeness', () => {
 const preflight = { request: { url: urlV4, method: 'OPTIONS' }, response: { status: 204, content: { text: '' } } };
 const err502 = entry(); err502.response = { status: 502, content: { text: 'PRIVATE_BAD_GATEWAY' } };
 const extras = Array.from({ length: 300 }, (_, i) => field(1200 + i, 0, 987654321n));
 const capEntry = binaryEntry(W.losses[0]);
 capEntry.request.postData.text = shuffle135(Buffer.concat([reqBytes135(), ...extras])).toString('base64');

 const r = extract(har([preflight, err502, capEntry]));
 assert.equal(r.output.stats.preflightEntries, 1);
 assert.equal(r.output.stats.httpErrorEntries, 1);
 assert.equal(r.output.stats.requestsWithoutResponse, 1);
 assert.equal(r.output.entries[0].responseDiagnostic.httpStatus, 502);
 assert.equal(Object.keys(r.output.diagnostics.binaryUnknownFields).length, 256);
 assert.ok(!r.serialized.includes('PRIVATE'));
 assert.ok(!r.serialized.includes('987654321'));

 const big = extract(har(Array.from({ length: 600 }, () => entry())));
 assert.equal(big.output.stats.gridReplies, 600);
 assert.equal(big.output.entries.length, 1200);
 assert.ok(big.serialized.length > 240000);
});

test('WBS standalone HTML embeds exact core, blocks network via CSP, has zero storage/unsafe sinks, and executes UI flow cleanly in DOM mock', async () => {
 const scripts = [...html.matchAll(/<script(?: id="([^"]*)")?>([\s\S]*?)<\/script>/g)];
 assert.equal(scripts.length, 2);
 assert.equal(scripts[0][1], 'sanitizer-core');
 assert.equal(scripts[0][2].trim(), core.trim());
 assert.match(html, /connect-src 'none'/);
 assert.match(html, /form-action 'none'/);
 assert.doesNotMatch(html, /<script[^>]+src=|\bfetch\s*\(|XMLHttpRequest|localStorage|sessionStorage|innerHTML|indexedDB/);

 class MockEl {
  constructor(id = '', tag = 'div') {
   this.id = id; this.tagName = tag; this.children = []; this.listeners = {};
   this.hidden = false; this.disabled = false; this.checked = false; this.value = '';
   this.textContent = ''; this.className = ''; this.files = []; this.attributes = {};
   this.focused = false; this.selected = false;
  }
  append(...els) { this.children.push(...els); }
  replaceChildren(...els) { this.children = [...els]; }
  addEventListener(ev, fn) { (this.listeners[ev] ??= []).push(fn); }
  setAttribute(k, v) { this.attributes[k] = v; }
  focus() { this.focused = true; }
  select() { this.selected = true; }
  click() { if (this.listeners.click) for (const fn of this.listeners.click) fn({ target: this }); }
  remove() {}
 }
 const els = new Map();
 for (const id of [
  'file', 'clear', 'status', 'result', 'privacyStats', 'privacySummary', 'secretQuery', 'secretResult',
  'spinStats', 'warnings', 'bucketsTable', 'stakesTable', 'cascadeStats', 'depthsTable', 'bonusStats', 'sessionsTable',
  'symbolsTable', 'diagnostics', 'preview', 'previewNote', 'filename', 'confirmed', 'download',
  'copyJson', 'copySummary', 'toggleFullText', 'selectFullText', 'exportStatus', 'fullTextBox', 'fullTextArea', 'drop'
 ]) els.set(id, new MockEl(id));
 els.get('fullTextBox').hidden = true;
 const body = new MockEl('body');
 const downloads = [], copied = [];
 const mockDocument = {
  body,
  getElementById: id => els.get(id),
  execCommand: () => false,
  createElement: tag => {
   const el = new MockEl('', tag);
   el.click = () => { if (tag === 'a' && el.download) downloads.push({ filename: el.download, blob: blobs.get(el.href) }); };
   return el;
  }
 };
 const blobs = new Map();
 class MockURL extends URL {
  static createObjectURL(b) { const u = 'blob:mock-' + blobs.size; blobs.set(u, b); return u; }
  static revokeObjectURL() {}
 }
 const ctx = {
  TextDecoder, TextEncoder, URL: MockURL, URLSearchParams, Uint8Array, DataView, atob,
  Blob: class MockBlob { constructor(parts) { this.text = parts.join(''); } },
  navigator: { clipboard: { async writeText(t) { copied.push(t); } } },
  document: mockDocument,
  setTimeout: fn => fn(),
  console
 };

 vm.runInNewContext(scripts[0][2] + '\n' + scripts[1][2], ctx);

 const sampleHar = JSON.stringify(har([
  { request: { url: 'https://slotslaunch.com/pocket-games-soft/wild-bounty-showdown?user=SECRET_USER' }, response: { status: 200, content: { text: 'SECRET_HTML' } } },
  entry({ cs: 0.3, ml: 2, password: 'SUPER_SECRET_PASSWORD', wk: 'SECRET_WK' }, spin, urlV4)
 ]));
 await els.get('file').listeners.change[0]({ target: { files: [{ size: sampleHar.length, async text() { return sampleHar; } }] } });

 assert.equal(els.get('result').hidden, false);
 assert.equal(els.get('filename').textContent, 'wild-bounty-sanitized-v1.json');
 assert.equal(els.get('download').disabled, true);
 assert.equal(els.get('copyJson').disabled, true);
 assert.equal(els.get('copySummary').disabled, true);
 assert.equal(els.get('toggleFullText').disabled, true);
 assert.ok(els.get('privacyStats').children.length >= 6);
 assert.ok(els.get('spinStats').children.length >= 8);
 assert.ok(els.get('cascadeStats').children.length >= 4);
 assert.ok(els.get('bonusStats').children.length >= 5);
 assert.ok(els.get('symbolsTable').children.length === 2);

 els.get('secretQuery').value = 'SUPER_SECRET_PASSWORD';
 els.get('secretQuery').listeners.input[0]();
 assert.match(els.get('secretResult').textContent, /0 совпадений/);

 els.get('confirmed').checked = true;
 els.get('confirmed').listeners.change[0]();
 assert.equal(els.get('download').disabled, false);
 assert.equal(els.get('copyJson').disabled, false);
 els.get('download').click();
 assert.equal(downloads.length, 1);
 assert.equal(downloads[0].filename, 'wild-bounty-sanitized-v1.json');

 await els.get('copyJson').listeners.click[0]();
 await els.get('copySummary').listeners.click[0]();
 assert.equal(copied.length, 2);
 const parsed = JSON.parse(copied[0]);
 const summaryOnly = JSON.parse(copied[1]);
 assert.equal(parsed.version, 'wild-bounty-cleaner-1');
 assert.equal(parsed.stats.gridReplies, 1);
 assert.equal(summaryOnly.entries, undefined);
 assert.ok(summaryOnly.analytics);
 assert.ok(!copied[0].includes('SUPER_SECRET_PASSWORD'));
 assert.ok(!copied[0].includes('SECRET_WK'));
 assert.ok(!copied[0].includes('PRIVATE'));

 els.get('toggleFullText').click();
 assert.equal(els.get('fullTextBox').hidden, false);
 assert.equal(els.get('fullTextArea').value, downloads[0].blob.text);
 assert.equal(els.get('fullTextArea').selected, true);

 els.get('clear').click();
 assert.equal(els.get('result').hidden, true);
 assert.equal(els.get('download').disabled, true);
 assert.equal(els.get('copyJson').disabled, true);
 assert.equal(els.get('fullTextBox').hidden, true);
});
