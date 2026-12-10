import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const folder = 'tools/fortune-ox-har-sanitizer/';
const core = fs.readFileSync(folder + 'core.js', 'utf8');
const html = fs.readFileSync(folder + 'index.html', 'utf8');
const F = JSON.parse(fs.readFileSync('games/14-fortune-ox/offline/mock-data.json', 'utf8'));

function api() {
 const c = { TextDecoder, TextEncoder, URL, URLSearchParams, Uint8Array, DataView, atob };
 vm.runInNewContext(core + ';globalThis.api=OxHarSanitizer;', c);
 return c.api;
}
const extract = h => JSON.parse(JSON.stringify(api().extract(h)));
const har = entries => ({ log: { entries } });

const urlV4 = 'https://PRIVATE_HOST.pgsoft.example/game-api/fortune-ox/v4/Spin?atk=PRIVATE_QUERY_TOKEN&otk=PRIVATE_OTK';
const urlV2 = 'https://PRIVATE_HOST.pgsoft.example/game-api/fortune-ox/v2/Spin?atk=PRIVATE_QUERY_TOKEN';
const sampleGrid = [2, 2, 7, 99, 6, 5, 7, 5, 3, 3, 5, 99];
const request = { cs: 0.3, ml: 2, atk: 'PRIVATE_TOKEN', wk: 'PRIVATE_WALLET_KEY', id: 'PRIVATE_TX_ID', password: 'PRIVATE_PASSWORD' };
const spin = {
 dt: {
  si: {
   sid: '9000000000000000001',
   psid: '9000000000000000001',
   st: 1,
   nst: 1,
   cs: 0.3,
   ml: 2,
   tb: 6,
   tbb: 6,
   tw: 10.0,
   aw: 10.0,
   ctw: 10.0,
   np: 4.0,
   gwt: 0,
   rl: sampleGrid,
   orl: sampleGrid,
   wp: { 7: [1, 6, 10], 9: [2, 6, 10] },
   lw: { 7: 5.0, 9: 5.0 },
   rwsp: { 7: 5.0, 9: 5.0 },
   rf: false,
   rtf: false,
   fs: false,
   rc: 0,
   im: false,
   itw: true,
   wc: 3,
   fstc: { 1: 1 },
   bl: 10000,
   blb: 10000,
   blab: 9994,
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

// Fortune Ox (game 98) transport shuffle: constant sum = 17
function shuffle98(bytes, key = 113) {
 const a = [...bytes];
 let x = BigInt(key + 17), y = x + 1n;
 for (let i = a.length - 1; i > 0; i--) {
  let z = x, w = y;
  x = w; z ^= z << 23n; z ^= z >> 17n; z ^= w; z ^= w >> 26n; y = z;
  const j = Number((w + z) % BigInt(i + 1));
  [a[i], a[j]] = [a[j], a[i]];
 }
 a.splice(17 % a.length, 0, key);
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
const reqBytes98 = () => Buffer.concat([
 field(5, 2, Buffer.from('PRIVATE_REQ_TX_ID')),
 field(12, 2, Buffer.from('PRIVATE_BINARY_WK')),
 field(21, 1, f64(0.3)),
 field(22, 0, 2)
]);
function binaryEntry(response, kind = 'Spin', key = 113, ver = 'v4') {
 return {
  request: {
   method: 'POST',
   url: `https://PRIVATE_HOST/game-api/fortune-ox/${ver}/${kind}?atk=PRIVATE_BIN_ATK`,
   headers: [{ name: 'Cookie', value: 'PRIVATE_COOKIE' }],
   postData: { encoding: 'base64', text: shuffle98(reqBytes98(), key).toString('base64') }
  },
  response: {
   status: 200,
   content: { mimeType: 'application/octet-stream', encoding: 'base64', text: shuffle98(Buffer.from(response, 'base64'), key).toString('base64') }
  }
 };
}

test('Ox JSON v4/v2: preserves 12-cell 3-4-3 grid, 10 paylines, COXTransactionModel fields; strips all passwords/tokens/balances/IDs', () => {
 const r = extract(har([entry(request, spin, urlV4), entry(request, spin, urlV2)]));
 const s = r.output.entries[1].data.si;
 assert.deepEqual(s.rl, sampleGrid);
 assert.deepEqual(s.wp, { 7: [1, 6, 10], 9: [2, 6, 10] });
 assert.deepEqual(s.lw, { 7: 5.0, 9: 5.0 });
 assert.equal(s.tb, 6);
 assert.equal(s.tw, 10.0);
 assert.equal(s.rf, false);
 assert.equal(s.rtf, false);
 assert.equal(s.fs, false);
 assert.equal(s.rc, 0);
 assert.equal(s.im, false);
 assert.equal(s.itw, true);
 assert.equal(s.wc, 3);
 assert.equal(s.sid, 'round-1');
 assert.equal(s.psid, 'round-1');
 assert.equal(r.output.stats.gridReplies, 2);
 assert.equal(r.output.stats.spinRequests, 2);
 assert.ok(!r.serialized.includes('PRIVATE'));
 assert.ok(!r.serialized.includes('9000000000000000001'));
 for (const k of ['bl', 'blb', 'blab', 'hashr', 'wk', 'unknownSecret', 'playerId']) {
  assert.ok(!Object.hasOwn(s, k), `unexpected leaked key ${k}`);
 }
});

test('Ox binary mock-data fixtures: decodes gameInfo + all 8 losses + both wins with sum=17 shuffle, zero secrets/balances leaked', () => {
 const e = [
  binaryEntry(F.gameInfo, 'GameInfo/Get', 113, 'v2'),
  ...F.losses.map((v, i) => binaryEntry(v, 'Spin', (i * 37) % 256, 'v4')),
  ...F.wins.map((w, i) => binaryEntry(w.data, 'Spin', (i * 53 + 17) % 256, 'v4'))
 ];
 const r = extract(har(e)), s = r.output.stats;
 assert.equal(s.gameInfoResponses, 1);
 assert.equal(s.initGrids, 1);
 assert.equal(s.spinRequests, 10);
 assert.equal(s.spinResponses, 10);
 assert.equal(s.gridReplies, 10);
 assert.equal(s.binaryMessages, 22);
 assert.equal(s.unknownFieldsRemoved, 0);
 assert.equal(s.rejectedValues, 0);
 assert.ok(s.privateFieldsRemoved > 0);
 assert.ok(!r.serialized.includes('PRIVATE'));
 assert.ok(!r.serialized.includes('PGC'));
 assert.ok(!r.serialized.includes('100000'));

 const info = r.output.entries[1].data.fields[900];
 assert.deepEqual(info.coinValues, [0.03, 0.1, 0.3, 0.9]);
 assert.deepEqual(info.betLevels, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
 assert.equal(info.lines, 10);
 assert.equal(info.payoutFields[1], 3);
 assert.equal(info.payoutFields[4], 35);

 const win1 = r.output.entries.at(-1).data.fields;
 assert.equal(win1[17], 6);
 assert.equal(win1[71], -1);
 assert.equal(win1[108], true);
 assert.equal(win1[109], 3);
 assert.deepEqual(win1[101], [{ line: 7, positions: [1, 6, 10] }, { line: 9, positions: [2, 6, 10] }]);
 assert.deepEqual(win1[102], [{ line: 7, win: 3 }, { line: 9, win: 3 }]);
 for (const row of r.output.entries.filter(x => x.direction === 'response')) {
  for (const k of [8, 9, 12, 13, 14, 59]) assert.equal(row.data.fields[k], undefined);
 }
});

test('Ox binary shuffle uses embedded key across keys [0,1,17,113,255] and accepts GameInfo maxwm tag 23', () => {
 const infoPayload = Buffer.concat([
  Buffer.from(F.gameInfo, 'base64'),
 ]);
 for (const key of [0, 1, 17, 113, 255]) {
  const r = extract(har([binaryEntry(F.wins[0].data, 'Spin', key)]));
  assert.equal(r.output.stats.gridReplies, 1);
  assert.equal(r.output.entries[1].data.fields[17], 3);
  assert.equal(r.output.entries[1].data.fields.sid, 'round-1');
 }
 // Also test binary 900.23 (maxwm = 2000)
 const nested900 = Buffer.concat([field(1, 1, f64(999999)), field(4, 2, Buffer.from('USD')), field(13, 0, 10), field(23, 0, 2000)]);
 const gi = Buffer.concat([field(900, 2, nested900)]);
 const gr = extract(har([binaryEntry(gi.toString('base64'), 'GameInfo/Get', 42)]));
 assert.equal(gr.output.entries[1].data.fields[900].maxWinMultiplier, 2000);
 assert.equal(gr.output.entries[1].data.fields[900].lines, 10);
 assert.ok(!gr.serialized.includes('USD'));
 assert.ok(!gr.serialized.includes('999999'));
});

test('Ox supports slotslaunch proxy query wrapper, base64 JSON, form POST/params, and skips unrelated slotslaunch/wallet/other games', () => {
 const slotslaunchPage = { request: { url: 'https://slotslaunch.com/pocket-games-soft/fortune-ox?token=PRIVATE_SL_TOKEN', headers: [{ name: 'Cookie', value: 'PRIVATE_SL_COOKIE' }] }, response: { status: 200, content: { text: '<html>PRIVATE_HTML_PASSWORD</html>' } } };
 const walletCall = { request: { url: 'https://PRIVATE/web-api/game-proxy/GameWallet/Get?tk=PRIVATE_WALLET' }, response: { status: 200, content: { text: JSON.stringify({ dt: { cb: 123456, password: 'PRIVATE' } }) } } };
 const tigerCall = entry(request, spin, 'https://PRIVATE/game-api/fortune-tiger/v2/Spin');
 const proxied = entry(
  { cs: 0.3, ml: 2, wk: 'PRIVATE_WK' },
  spin,
  'https://slotslaunch.com/api/proxy?url=' + encodeURIComponent('https://PRIVATE_API/game-api/fortune-ox/v4/Spin?atk=PRIVATE_ATK')
 );
 const formEntry = {
  request: { method: 'POST', url: urlV4, postData: { params: [{ name: 'cs', value: '0.3' }, { name: 'ml', value: '2' }, { name: 'wk', value: 'PRIVATE_FORM_WK' }, { name: 'atk', value: 'PRIVATE_FORM_ATK' }] } },
  response: { status: 200, content: { encoding: 'base64', text: Buffer.from(JSON.stringify(spin)).toString('base64') } }
 };
 const r = extract(har([slotslaunchPage, walletCall, tigerCall, proxied, formEntry]));
 assert.equal(r.output.stats.ignoredEntries, 3);
 assert.equal(r.output.stats.recognizedEntries, 2);
 assert.equal(r.output.stats.gridReplies, 2);
 assert.ok(!r.serialized.includes('PRIVATE'));
 assert.ok(!r.serialized.includes('slotslaunch.com'));
 assert.ok(!r.serialized.includes('123456'));
});

test('Ox 12-cell grid validation: corner 99 valid at [3,11], negative int32 / 99 in active cell / >7 become null with exact diagnostics', () => {
 // Negative int32 (-1) at cell 5 during respin + valid final grid elsewhere
 const maskedCells = Buffer.concat([2, 2, 2, 99, 2, -1, 2, 2, 3, 3, 3, 99].map(v => vint(v)));
 const respinMasked = Buffer.concat([
  field(1, 2, Buffer.from('555111')),
  field(3, 0, 4),
  field(4, 0, 4),
  field(15, 1, f64(6)),
  field(51, 0, 2),
  field(52, 1, f64(0.3)),
  field(53, 2, maskedCells),
  field(103, 0, 1),
  field(106, 0, 1)
 ]);
 const r1 = extract(har([binaryEntry(respinMasked.toString('base64'))]));
 assert.equal(r1.output.stats.spinResponses, 1);
 assert.equal(r1.output.stats.gridReplies, 0);
 assert.equal(r1.output.stats.partialBinaryMessages, 1);
 assert.equal(r1.output.entries[1].data.fields[53][3], 99);
 assert.equal(r1.output.entries[1].data.fields[53][11], 99);
 assert.equal(r1.output.entries[1].data.fields[53][5], null);
 assert.deepEqual(r1.output.entries[1].decodeDiagnostic.issues, [{ stage: 'grid-validation', code: 'negative-int32-cell', field: 53 }]);

 // 99 in active cell index 4 -> empty-cell-99
 const active99 = Buffer.concat([2, 2, 2, 99, 99, 5, 6, 7, 3, 3, 3, 99].map(v => vint(v)));
 const r2 = extract(har([binaryEntry(Buffer.concat([Buffer.from(F.losses[0], 'base64'), field(53, 2, active99)]).toString('base64'))]));
 assert.equal(r2.output.entries[1].data.fields[53][4], null);
 assert.equal(r2.output.entries[1].decodeDiagnostic.issues[0].code, 'empty-cell-99');

 // Wrong grid length (9 instead of 12) rejected cleanly
 const short9 = Buffer.concat([2, 2, 2, 5, 5, 5, 3, 3, 3].map(v => vint(v)));
 const r3 = extract(har([binaryEntry(Buffer.concat([Buffer.from(F.losses[0], 'base64'), field(53, 2, short9)]).toString('base64'))]));
 assert.equal(r3.output.entries[1].data.fields[53], undefined);
 assert.equal(r3.output.entries[1].decodeDiagnostic.issues[0].code, 'grid-length');
});

test('Ox native COXTransactionModel tags 103..109 + fstc 56 + rwsp 58 decoded and fail-closed on invalid values', () => {
 const map56 = (k, v) => field(56, 2, Buffer.concat([field(1, 0, k), field(2, 0, v)]));
 const valid = Buffer.concat([
  Buffer.from(F.wins[0].data, 'base64'),
  field(103, 0, 1), // rf
  field(104, 0, 1), // rtf
  field(105, 0, 1), // fs
  field(106, 0, 2), // rc
  field(107, 0, 1), // im (x10)
  field(108, 0, 1), // itw
  field(109, 0, 4), // wc
  map56(1, 1),
  map56(4, 2)
 ]);
 const r = extract(har([binaryEntry(valid.toString('base64'))]));
 const f = r.output.entries[1].data.fields;
 assert.equal(f[103], true);
 assert.equal(f[104], true);
 assert.equal(f[105], true);
 assert.equal(f[106], 2);
 assert.equal(f[107], true);
 assert.equal(f[108], true);
 assert.equal(f[109], 4);
 assert.deepEqual(f[56], { 1: 1, 4: 2 });

 // Invalid flags & wc > 100 fail closed
 const bad = Buffer.concat([
  Buffer.from(F.losses[0], 'base64'),
  field(103, 0, 99999),
  field(107, 0, 2),
  field(109, 0, 555555),
  field(56, 2, Buffer.from('PRIVATE_MAP_BYTES'))
 ]);
 const rb = extract(har([binaryEntry(bad.toString('base64'))]));
 assert.equal(rb.output.entries[1].data.fields[103], undefined);
 assert.equal(rb.output.entries[1].data.fields[107], undefined);
 assert.equal(rb.output.entries[1].data.fields[109], undefined);
 assert.equal(rb.output.entries[1].data.fields[56], undefined);
 assert.ok(!rb.serialized.includes('PRIVATE'));
 assert.ok(!rb.serialized.includes('99999'));
 assert.ok(!rb.serialized.includes('555555'));
});

test('Ox analytics: reconstructs respin chains (1->4->4->1), triggers, teasers, x10, wc correlation, non-double-counted RTP, symbol frequencies', () => {
 const baseLoss = { sid: '100', psid: '100', st: 1, nst: 1, cs: 0.3, ml: 2, tb: 6, tw: 0, rl: [2, 3, 4, 99, 5, 6, 7, 2, 3, 4, 5, 99], rf: false, rtf: true, fs: false, rc: 0, im: false, itw: true, wc: 1 };
 const triggerSpin = { sid: '101', psid: '101', st: 1, nst: 4, cs: 0.3, ml: 2, tb: 6, tw: 0, rl: [5, 5, 5, 99, 2, 3, 4, 6, 5, 5, 5, 99], rf: true, rtf: true, fs: true, rc: 0, im: false, itw: true, wc: 2 };
 const respinStep1 = { sid: '102', psid: '101', st: 4, nst: 4, cs: 0.3, ml: 2, tb: 6, tw: 0, rl: [5, 5, 5, 99, 6, 7, 2, 3, 5, 5, 5, 99], rf: true, rtf: false, fs: false, rc: 1, im: false, itw: false, wc: 2 };
 const respinFinal = { sid: '103', psid: '101', st: 4, nst: 1, cs: 0.3, ml: 2, tb: 6, tw: 100, rl: [5, 5, 5, 99, 5, 5, 5, 5, 5, 5, 5, 99], rf: true, rtf: false, fs: false, rc: 2, im: true, itw: false, wc: 2, gwt: 3 };
 const full10xBase = { sid: '104', psid: '104', st: 1, nst: 1, cs: 0.3, ml: 2, tb: 6, tw: 50, rl: [6, 6, 6, 99, 6, 6, 6, 6, 6, 6, 6, 99], rf: false, rtf: false, fs: false, rc: 0, im: true, itw: false, wc: 0, gwt: 2 };

 const r = extract(har([baseLoss, triggerSpin, respinStep1, respinFinal, full10xBase].map(si => entry(request, { dt: { si } }))));
 const a = r.output.analytics;

 // 3 paid normal spins (100, 101, 104) = 18 bet; 2 respin steps (102, 103) NOT charged as extra paid bets
 assert.equal(a.spins.normalSpins, 3);
 assert.equal(a.spins.respinSpins, 2);
 assert.equal(a.spins.paidBetSum, 18);
 assert.equal(a.spins.totalWinSum, 150);
 assert.equal(a.spins.empiricalRtpPct, 833.33);
 assert.equal(a.spins.maxWinMultiplier, 16.67);
 assert.equal(a.spins.winBuckets['0x'], 1); // baseLoss
 assert.equal(a.spins.winBuckets['5_10x'], 1); // 50 / 6 = 8.33x
 assert.equal(a.spins.winBuckets['10_20x'], 1); // 100 / 6 = 16.67x

 // Bonus triggers & teasers
 assert.equal(a.bonusAndTriggers.respinTriggers, 1);
 assert.equal(a.bonusAndTriggers.respinTeasers.total, 2);
 assert.equal(a.bonusAndTriggers.respinTeasers.withTrigger, 1);
 assert.equal(a.bonusAndTriggers.respinTeasers.noTrigger, 1);
 assert.equal(a.bonusAndTriggers.multiplier10x.total, 2);
 assert.equal(a.bonusAndTriggers.multiplier10x.normal, 1);
 assert.equal(a.bonusAndTriggers.multiplier10x.respin, 1);
 assert.equal(a.bonusAndTriggers.triggerOuterReels.exactMatch, 1);

 // wc correlation table
 const wcMap = Object.fromEntries(a.bonusAndTriggers.wildCollect.wcDistribution.map(x => [x.wc, x]));
 assert.equal(wcMap[1].teasers, 1);
 assert.equal(wcMap[1].triggers, 0);
 assert.equal(wcMap[2].triggers, 1);

 // Respin chain reconstructed cleanly without real IDs
 assert.equal(a.bonusAndTriggers.respinChains.length, 1);
 const ch = a.bonusAndTriggers.respinChains[0];
 assert.equal(ch.triggerRound, 'round-2');
 assert.equal(ch.endRound, 'round-4');
 assert.equal(ch.steps, 2);
 assert.equal(ch.maxRc, 2);
 assert.equal(ch.outerSymbol, 5);
 assert.equal(ch.hadMultiplier10x, true);
 assert.equal(ch.finalWin, 100);
 assert.equal(ch.finalWinX, 16.67);
 assert.equal(ch.completed, true);

 // 3 normal complete grids = 30 active cells
 assert.equal(a.symbols.normalCompleteGrids, 3);
 assert.equal(a.symbols.totalActiveCells, 30);
 const totalSymCount = a.symbols.perSymbol.reduce((acc, row) => acc + row.total, 0);
 assert.equal(totalSymCount, 30);
});

test('Ox OPTIONS preflight, HTTP errors, malformed bodies, unknown binary cap at 256, and >240k export completeness', () => {
 const preflight = { request: { url: urlV4, method: 'OPTIONS' }, response: { status: 204, content: { text: '' } } };
 const err502 = entry(); err502.response = { status: 502, content: { text: 'PRIVATE_BAD_GATEWAY' } };
 const extras = Array.from({ length: 300 }, (_, i) => field(1200 + i, 0, 987654321n));
 const capEntry = binaryEntry(F.losses[0]);
 capEntry.request.postData.text = shuffle98(Buffer.concat([reqBytes98(), ...extras])).toString('base64');

 const r = extract(har([preflight, err502, capEntry]));
 assert.equal(r.output.stats.preflightEntries, 1);
 assert.equal(r.output.stats.httpErrorEntries, 1);
 assert.equal(r.output.stats.requestsWithoutResponse, 1);
 assert.equal(r.output.entries[0].responseDiagnostic.httpStatus, 502);
 assert.equal(Object.keys(r.output.diagnostics.binaryUnknownFields).length, 256);
 assert.ok(!r.serialized.includes('PRIVATE'));
 assert.ok(!r.serialized.includes('987654321'));

 const big = extract(har(Array.from({ length: 1000 }, () => entry())));
 assert.equal(big.output.stats.gridReplies, 1000);
 assert.equal(big.output.entries.length, 2000);
 assert.ok(big.serialized.length > 240000);
});

test('Ox standalone HTML embeds exact core, blocks network via CSP, has zero storage/unsafe sinks, and executes UI flow cleanly in DOM mock', async () => {
 const scripts = [...html.matchAll(/<script(?: id="([^"]*)")?>([\s\S]*?)<\/script>/g)];
 assert.equal(scripts.length, 2);
 assert.equal(scripts[0][1], 'sanitizer-core');
 assert.equal(scripts[0][2].trim(), core.trim());
 assert.match(html, /connect-src 'none'/);
 assert.match(html, /form-action 'none'/);
 assert.doesNotMatch(html, /<script[^>]+src=|\bfetch\s*\(|XMLHttpRequest|localStorage|sessionStorage|innerHTML|indexedDB/);

 // Mock DOM + run inline UI script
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
  'spinStats', 'warnings', 'bucketsTable', 'stakesTable', 'bonusStats', 'wcTable', 'chainsTable',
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
  { request: { url: 'https://slotslaunch.com/pocket-games-soft/fortune-ox?user=SECRET_USER' }, response: { status: 200, content: { text: 'SECRET_HTML' } } },
  entry({ cs: 0.3, ml: 2, password: 'SUPER_SECRET_PASSWORD', wk: 'SECRET_WK' }, spin, urlV4)
 ]));
 await els.get('file').listeners.change[0]({ target: { files: [{ size: sampleHar.length, async text() { return sampleHar; } }] } });

 assert.equal(els.get('result').hidden, false);
 assert.equal(els.get('filename').textContent, 'fortune-ox-sanitized-v1.json');
 assert.equal(els.get('download').disabled, true);
 assert.equal(els.get('copyJson').disabled, true);
 assert.equal(els.get('copySummary').disabled, true);
 assert.equal(els.get('toggleFullText').disabled, true);
 assert.ok(els.get('privacyStats').children.length >= 6);
 assert.ok(els.get('spinStats').children.length >= 8);
 assert.ok(els.get('bonusStats').children.length >= 8);
 assert.ok(els.get('symbolsTable').children.length === 2);

 // Interactive privacy self-check confirms 0 matches for user secrets
 els.get('secretQuery').value = 'SUPER_SECRET_PASSWORD';
 els.get('secretQuery').listeners.input[0]();
 assert.match(els.get('secretResult').textContent, /0 совпадений/);

 // Confirm & download + copy full JSON + copy summary + show full text
 els.get('confirmed').checked = true;
 els.get('confirmed').listeners.change[0]();
 assert.equal(els.get('download').disabled, false);
 assert.equal(els.get('copyJson').disabled, false);
 els.get('download').click();
 assert.equal(downloads.length, 1);
 assert.equal(downloads[0].filename, 'fortune-ox-sanitized-v1.json');

 await els.get('copyJson').listeners.click[0]();
 await els.get('copySummary').listeners.click[0]();
 assert.equal(copied.length, 2);
 const parsed = JSON.parse(copied[0]);
 const summaryOnly = JSON.parse(copied[1]);
 assert.equal(parsed.version, 'fortune-ox-cleaner-1');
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

 // Reset clears everything
 els.get('clear').click();
 assert.equal(els.get('result').hidden, true);
 assert.equal(els.get('download').disabled, true);
 assert.equal(els.get('copyJson').disabled, true);
 assert.equal(els.get('fullTextBox').hidden, true);
});
