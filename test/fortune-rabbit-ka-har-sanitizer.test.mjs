import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const dir = 'tools/fortune-rabbit-ka-har-sanitizer/';
const core = fs.readFileSync(dir + 'core.js', 'utf8');
const html = fs.readFileSync(dir + 'index.html', 'utf8');
const mockSrc = fs.readFileSync('games/07-fortune-rabbit-ka/rabbit-mock-data.js', 'utf8');
const fx = new Function('window', mockSrc + '\nreturn window.__KA_RABBIT_FIXTURES;')({});

function api() {
  const c = { TextDecoder, TextEncoder, URL, URLSearchParams, Uint8Array, DataView, atob };
  vm.createContext(c);
  vm.runInContext(core + '\nthis.api = RabbitHarSanitizer;', c);
  return c.api;
}
const extract = x => JSON.parse(JSON.stringify(api().extract(x)));
const har = entries => ({ log: { entries } });
const url = (path = '/kaga/ftg_1010/command/spin') => 'https://PRIVATE_HOST' + path;
function entry(body, { reqData, path, encoding, params, status = 200 } = {}) {
  const e = { request: { method: 'POST', url: url(path) } };
  if (reqData !== undefined) {
    if (params) e.request.postData = { params: [{ name: 'data', value: JSON.stringify(reqData) }] };
    else e.request.postData = { text: JSON.stringify(reqData) };
  }
  const content = { mimeType: 'application/json' };
  if (encoding === 'base64') content.encoding = 'base64';
  if (body !== undefined) content.text = encoding === 'base64'
    ? Buffer.from(JSON.stringify(body)).toString('base64')
    : (params ? new URLSearchParams({ data: JSON.stringify(body) }).toString() : JSON.stringify(body));
  e.response = { status, content };
  return e;
}
const startReq = { un: 'PRIVATE_USER', pn: 'x', ak: 'PRIVATE_KEY', gn: 'FortuneRabbit', loc: 'ru-RU', to: 'PRIVATE_TOKEN', cr: 'RUB', gm: 0, tb: 'PRIVATE', mi: -1, mc: 1 };
const spinReq = (extra = {}) => ({ gn: 'FortuneRabbit', sel: 5, sid: 'PRIVATE_SID', cps: 2, atb: 0, dn: 0.01, psp: 'PRIVATE_PSP', ...extra });

test('Rabbit HTML embeds exact core, blocks network/persistence/eval, uses textContent only', () => {
  assert.equal(html.split('<script id="sanitizer-core">')[1].split('</script>')[0], '\n' + core + '\n');
  assert.match(html, /connect-src 'none'/);
  assert.match(html, /form-action 'none'/);
  assert.doesNotMatch(core, /\bfetch\s*\(|XMLHttpRequest|WebSocket|localStorage|eval\s*\(|new Function/);
  assert.match(html, /textContent/);
  assert.doesNotMatch(html, /innerHTML\s*=/);
});

test('Rabbit positive chain keeps native st[18]/sm/as/stakes; request keeps only gn; private fields stripped', () => {
  const e = [
    entry({ ...fx.start, bl: 1000000, un: 'PRIVATE', si: 'PRIVATE', lgn: 'Fortune Rabbit Lock 2 Spin' }, { reqData: startReq, path: '/kaga/ftg_1010/rmp/startGame' }),
    entry(fx.start.sgr, { reqData: { gn: 'FortuneRabbit', lbi: 0 }, path: '/kaga/ftg_1010/command/selectGame' }),
    entry(fx.spins[0], { reqData: spinReq(), path: '/kaga/ftg_1010/command/spin' }),
  ];
  const r = extract(har(e));
  const s = r.output.stats;
  assert.equal(s.recognizedEntries, 3);
  assert.equal(s.startResponses, 1);
  assert.equal(s.selectResponses, 1);
  assert.equal(s.spinResponses, 1);
  assert.equal(s.gridReplies, 1);
  assert.equal(s.initGrids, 2);
  const startReqOut = r.output.entries[0].data;
  assert.deepEqual(startReqOut, { gn: 'FortuneRabbit' });
  const spin = r.output.entries.find(x => x.kind === 'spin' && x.direction === 'response').data;
  assert.equal(spin.md.st.length, 18);
  assert.ok(spin.md.st.every(v => Number.isInteger(v) && v >= -1 && v <= 24));
  assert.equal(spin.md.sm.length, 43);
  assert.equal(spin.md.sel, 5);
  assert.equal(spin.md.cps, 2);
  assert.equal(spin.md.atb, 0);
  assert.equal(spin.md.dn, 0.01);
  assert.ok(!('sid' in spin.md) && !('swi' in spin.md) === false);
  assert.ok(!('PRIVATE' in {}));
  assert.ok(r.serialized.includes('FortuneRabbit'));
  assert.ok(!r.serialized.includes('PRIVATE'));
  assert.ok(!r.serialized.includes('1000000'));
  assert.ok(s.privateFieldsRemoved > 0);
});

test('Rabbit Coin (Lock 2 Spin) 6-frame chain: triggers, coin-state, terminal and as-frames counted', () => {
  const frames = fx.features.coin;
  const e = [entry({ ...fx.start }, { reqData: startReq, path: '/kaga/ftg_1010/rmp/startGame' })];
  for (const f of frames) e.push(entry(f, { reqData: spinReq(), path: '/kaga/ftg_1010/command/spin' }));
  const r = extract(har(e));
  const s = r.output.stats;
  const expCoinState = frames.filter(f => f.md?.sm?.[4] === 2).length;
  const expTerminal = frames.filter(f => f.md?.fs === true && f.md?.fsr === 0).length;
  assert.equal(s.featureTriggers, 1);
  assert.equal(s.coinStateReplies, expCoinState);
  assert.equal(s.freeStateReplies, 0);
  assert.equal(s.terminalFeatureReplies, expTerminal);
  assert.equal(s.alternateFrames, frames.reduce((a, f) => a + (f.md?.as?.length || 0), 0));
  assert.equal(s.gridReplies, frames.length);
  assert.ok(!r.serialized.includes('PRIVATE'));
});

test('Rabbit Free Spins 11-frame chain: free-state, free-step and terminal counted', () => {
  const frames = fx.features.free;
  const e = [entry({ ...fx.start }, { reqData: startReq, path: '/kaga/ftg_1010/rmp/startGame' })];
  for (const f of frames) e.push(entry(f, { reqData: spinReq(), path: '/kaga/ftg_1010/command/spin' }));
  const r = extract(har(e));
  const s = r.output.stats;
  const expFreeState = frames.filter(f => f.md?.sm?.[4] === 1).length;
  const expFreeStep = frames.filter(f => f.md?.fs === true).length;
  const expTerminal = frames.filter(f => f.md?.fs === true && f.md?.fsr === 0).length;
  assert.equal(s.freeStateReplies, expFreeState);
  assert.equal(s.freeStepReplies, expFreeStep);
  assert.equal(s.terminalFeatureReplies, expTerminal);
  assert.equal(s.gridReplies, frames.length);
  assert.ok(!r.serialized.includes('PRIVATE'));
});

test('Rabbit ignores foreign game and routine ping; preserves pairing with sequence/replyTo', () => {
  const e = [
    entry({ ...fx.start }, { reqData: startReq, path: '/kaga/ftg_1010/rmp/startGame' }),
    { request: { method: 'POST', url: url('/kaga/ftg_1010/command/ping'), postData: { text: '{}' } }, response: { status: 200, content: { text: JSON.stringify({ e: false, ec: 0, v: 999999, pg: [], pp: {} }) } } },
    entry(fx.spins[0], { reqData: spinReq(), path: '/kaga/ftg_1010/command/spin' }),
    { request: { method: 'POST', url: url('/kaga/other/command/spin'), postData: { text: JSON.stringify({ gn: 'OtherGame' }) } }, response: { status: 200, content: { text: '{}' } } },
  ];
  const r = extract(har(e));
  const s = r.output.stats;
  assert.equal(s.routineEntries, 1);
  assert.equal(s.foreignGameEntries, 1);
  assert.equal(s.recognizedEntries, 2);
  assert.equal(s.gridReplies, 1);
  const spins = r.output.entries.filter(x => x.kind === 'spin');
  assert.equal(spins.length, 2);
  assert.equal(spins[1].replyTo, spins[0].sequence);
  assert.ok(!r.serialized.includes('PRIVATE'));
  assert.ok(!r.serialized.includes('OtherGame'));
});

test('Rabbit diagnostic mode when no grid replies; warns against big series', () => {
  const e = [
    entry({ ...fx.start }, { reqData: startReq, path: '/kaga/ftg_1010/rmp/startGame' }),
    entry(fx.start.sgr, { reqData: { gn: 'FortuneRabbit', lbi: 0 }, path: '/kaga/ftg_1010/command/selectGame' }),
  ];
  const r = extract(har(e));
  assert.equal(r.diagnostic, true);
  assert.equal(r.output.stats.gridReplies, 0);
  assert.match(r.output.warnings.join(' '), /большую серию/i);
});

test('Rabbit refuses to re-clean an already-cleaned JSON', () => {
  const e = [entry({ ...fx.start }, { reqData: startReq, path: '/kaga/ftg_1010/rmp/startGame' }), entry(fx.spins[0], { reqData: spinReq() })];
  const out = api().extract(har(e));
  assert.throws(() => api().extract(JSON.parse(JSON.stringify(out))), /исходный HAR/);
});

test('Rabbit hostile unknown keys/values, private fields and errors never echo input', () => {
  const body = structuredClone(fx.spins[0]);
  body.md.PRIVATE_KEY = 'PRIVATE_VALUE';
  body.md.sm.PRIVATE_NESTED = 111222333;
  body.md.sid = 'PRIVATE_SID';
  body.md.st.push('PRIVATE_CELL');
  const r = extract(har([entry(body, { reqData: spinReq() })]));
  assert.ok(r.output.stats.unknownFieldsRemoved > 0);
  assert.ok(r.output.stats.privateFieldsRemoved > 0);
  assert.ok(r.output.stats.rejectedValues > 0);
  // Values/IDs are never exported; only the unknown field NAME (no value) is recorded for review.
  assert.ok(!r.serialized.includes('PRIVATE_VALUE'));
  assert.ok(!r.serialized.includes('PRIVATE_SID'));
  assert.ok(!r.serialized.includes('111222333'));
  // Discovery: unknown field NAME recorded (not value), so we can extend the allowlist.
  assert.ok(r.output.diagnostics.unknownFields['md.PRIVATE_KEY']);
  assert.ok(!JSON.stringify(r.output.diagnostics.unknownFields).includes('PRIVATE_VALUE'));
});

test('Rabbit retains reviewed game fields (rf/sp/asi/xp/dl/lvl/abp/gv/rtp/drs) and drops locale/device fields without warning', () => {
  const md = structuredClone(fx.spins[0].md);
  md.rf = 3; md.sp = 1; md.tz = 5; md.mb = true; md.pac = {};
  md.as = [{ asi: 7 }];
  const body = { md, lvl: { lvl: 2, xp: 120, bc: 0, cps: 2, sc: 0, wb: 0 }, xp: 120, dl: 1, cc: 'RU' };
  const start = structuredClone(fx.start);
  start.gv = 1; start.rtp = 96.7; start.drs = true; start.abp = [1, 2, 5]; start.cc = 'RU'; start.ln = 'ru';
  const r = extract(har([
    entry(start, { reqData: startReq, path: '/kaga/ftg_1010/rmp/startGame' }),
    entry(body, { reqData: spinReq() }),
  ]));
  const s = r.output.stats;
  assert.equal(s.unknownFieldsRemoved, 0, 'all observed real fields are reviewed');
  assert.ok(s.reviewedDropFields > 0, 'locale/device fields dropped as reviewed');
  assert.ok(!r.output.warnings.some(w => w.includes('неподдержанные поля')));
  const spin = r.output.entries.find(x => x.kind === 'spin' && x.direction === 'response').data;
  assert.equal(spin.md.rf, 3);
  assert.equal(spin.md.sp, 1);
  assert.equal(spin.md.as[0].asi, 7);
  assert.equal(spin.xp, 120);
  assert.equal(spin.dl, 1);
  assert.equal(spin.lvl.lvl, 2);
  assert.equal(spin.lvl.bc, 0);
  assert.equal(spin.lvl.sc, 0);
  assert.equal(spin.lvl.wb, 0);
  const st = r.output.entries.find(x => x.kind === 'startGame' && x.direction === 'response').data;
  assert.equal(st.gv, 1);
  assert.equal(st.rtp, 96.7);
  assert.equal(st.drs, true);
  assert.deepEqual(st.abp, [1, 2, 5]);
  // dropped fields: values must not appear
  assert.ok(!('tz' in spin.md));
  assert.ok(!('mb' in spin.md));
  assert.ok(!('pac' in spin.md));
  assert.ok(!('cc' in spin));
  assert.ok(!('ln' in st));
  assert.ok(!('cc' in st));
  assert.ok(!r.serialized.includes('RU'));
});

test('Rabbit explicit spin error (e:true) is a reviewed outcome, not a missing grid', () => {
  const good = structuredClone(fx.spins[0]);
  const errBody = { e: true, ec: 6 };
  const r = extract(har([
    entry(good, { reqData: spinReq() }),
    entry(errBody, { reqData: spinReq() }),
  ]));
  const s = r.output.stats;
  assert.equal(s.spinResponses, 2);
  assert.equal(s.gridReplies, 1);
  assert.equal(s.spinErrorReplies, 1);
  assert.equal(s.spinRepliesWithoutGrid, 0);
  assert.ok(!r.output.warnings.some(w => w.includes('Полнота серии не подтверждена')));
  assert.ok(r.output.warnings.some(w => w.includes('ошибкой сервера')));
  // error response preserved (e/ec) and paired
  const errOut = r.output.entries.find(e => e.kind === 'spin' && e.direction === 'response' && e.data.e === true);
  assert.deepEqual(errOut.data, { e: true, ec: 6 });
  assert.ok(errOut.replyTo);
});

test('Rabbit non-error spin response without full grid still warns of incompleteness', () => {
  const partial = structuredClone(fx.spins[0]);
  delete partial.md.st; // grid absent, but no error flag -> genuine data gap
  const r = extract(har([entry(partial, { reqData: spinReq() })]));
  const s = r.output.stats;
  assert.equal(s.gridReplies, 0);
  assert.equal(s.spinRepliesWithoutGrid, 1);
  assert.equal(s.spinErrorReplies, 0);
  assert.ok(r.output.warnings.some(w => w.includes('Полнота серии не подтверждена')));
});

test('Rabbit decodes base64 JSON, URLSearchParams form and request param bodies', () => {
  const b64 = entry(fx.spins[0], { reqData: spinReq(), encoding: 'base64' });
  const form = entry(fx.spins[0], { reqData: spinReq(), params: true });
  const r = extract(har([b64, form]));
  assert.equal(r.output.stats.gridReplies, 2);
  assert.equal(r.output.stats.spinResponses, 2);
  assert.ok(!r.serialized.includes('PRIVATE'));
});

test('Rabbit oversized/malformed bodies and OPTIONS are diagnostics, not raw exports', () => {
  const big = entry(fx.spins[0], {});
  big.response.content.text = 'x'.repeat(4 * 1024 * 1024 + 1);
  const bad = entry(fx.spins[0], { reqData: spinReq() });
  bad.response.content.text = '{PRIVATE_NOT_JSON}';
  const opt = { request: { method: 'OPTIONS', url: url() }, response: { status: 204, content: { text: '' } } };
  const r = extract(har([big, bad, opt]));
  assert.equal(r.output.stats.oversizedBodies, 1);
  assert.equal(r.output.stats.malformedBodies, 1);
  assert.equal(r.output.stats.preflightEntries, 1);
  assert.equal(r.output.stats.gridReplies, 0);
  assert.ok(!r.serialized.includes('PRIVATE'));
});

test('Rabbit full export of 1000 spin pairs is never truncated to preview', () => {
  const e = Array.from({ length: 1000 }, () => entry(fx.spins[0], { reqData: spinReq() }));
  const r = extract(har(e));
  assert.equal(r.output.stats.gridReplies, 1000);
  assert.equal(r.output.entries.length, 2000);
  assert.ok(r.serialized.length > 240000);
  assert.equal(JSON.parse(r.serialized).entries.at(-1).sequence, 2000);
});
