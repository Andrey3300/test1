import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { gameBootstrap } from '../lib/game-bootstrap.js';
import { MATH21 } from '../lib/games21.js';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const BRIDGE_FILES = [
  'games/01-fortune-tiger/offline/bridge.js',
  'games/02-hot-hot-fruit/offline/hot-bridge.js',
  'games/03-gates-olympus-1000/offline/gates-bridge.js',
  'games/04-gates-olympus/offline/gates-bridge.js',
  'games/05-sugar-rush-1000/offline/sugar-bridge.js',
  'games/06-big-bass-splash/offline/bass-bridge.js',
  'games/07-fortune-rabbit-ka/rabbit-bridge.js',
  'games/08-gates-super-scatter/offline/super-bridge.js',
  'games/09-sweet-bonanza-1000/offline/sweet-bridge.js',
  'games/10-big-bass-bonanza/offline/bonanza-bridge.js',
  'games/11-book-of-dead/offline/book-bridge.js',
  'games/12-zeus-vs-hades/offline/zeus-bridge.js',
  'games/13-walking-dead-2/offline/walking-bridge.js',
  'games/14-fortune-ox/offline/bridge.js',
  'games/15-wild-bounty-showdown/offline/bridge.js',
  'games/16-shining-crown/offline/crown-bridge.js',
  'games/17-le-bandit/1309/1.26.2/offline/bandit-bridge.js',
  'games/18-lucky-streak-3/games-wgl/endorphina2/LuckyStreak3/offline/streak-bridge.js',
  'games/19-crown-coins/games-wgl/endorphina2/CrownCoins/offline/coins-bridge.js',
  'games/20-book-of-the-fallen/offline/fallen-bridge.js',
  'games/21-cash-eruption/offline/eruption-bridge.js',
];

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else if (entry.isFile()) fs.copyFileSync(s, d);
  }
}

async function reqJson(base, p, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch(base + p, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try { data = await res.json(); } catch {}
  return { status: res.status, data };
}

function makeMockElement(tag, registry) {
  const attrs = new Map();
  const listeners = new Map();
  const children = [];
  const el = {
    tagName: tag.toUpperCase(),
    _id: '',
    style: { cssText: '' },
    textContent: '',
    disabled: false,
    onclick: null,
    children,
    set id(v) {
      if (this._id) registry.delete(this._id);
      this._id = String(v);
      if (this._id) registry.set(this._id, this);
    },
    get id() { return this._id; },
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.get(k) ?? null; },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatchEvent(ev) {
      for (const fn of listeners.get(ev.type) || []) fn(ev);
    },
    append(...nodes) {
      for (const n of nodes) children.push(n);
    },
    remove() {
      if (this._id) registry.delete(this._id);
    },
    focus() {},
    querySelector(sel) {
      const m = sel.match(/^\[([^=\]]+)(?:="([^"]*)")?\]$/);
      const matchFn = node => {
        if (!m) return false;
        const val = node.getAttribute?.(m[1]);
        return m[2] !== undefined ? val === m[2] : val != null;
      };
      const queue = [...children];
      while (queue.length) {
        const cur = queue.shift();
        if (matchFn(cur)) return cur;
        if (cur?.children) queue.push(...cur.children);
      }
      return null;
    },
  };
  return el;
}

function createBootstrapSandbox({ topupResponse = { tokens: 100, nonce: 42 } } = {}) {
  const byId = new Map();
  const winListeners = new Map();
  const channels = [];
  const topupRequests = [];
  let reloads = 0;

  class MockBroadcastChannel {
    constructor(name) {
      this.name = name;
      this.onmessage = null;
      this.sent = [];
      channels.push(this);
    }
    postMessage(data) {
      this.sent.push(data);
    }
  }

  class MockElement {
    setAttribute() {}
  }

  const body = makeMockElement('body', byId);
  const store = new Map();
  const localStore = new Map();
  const mockLocation = {
    origin: 'http://127.0.0.1:8899',
    href: 'http://127.0.0.1:8899/__game/03-gates-olympus-1000/play/index.html?__token=tok_abc&__site=http%3A%2F%2F127.0.0.1%3A8899',
    pathname: '/__game/03-gates-olympus-1000/play/index.html',
    search: '?__token=tok_abc&__site=http%3A%2F%2F127.0.0.1%3A8899',
    hash: '',
    reload() { reloads++; },
  };

  const sandbox = {
    URL,
    URLSearchParams,
    Map,
    Set,
    Array,
    Object,
    Number,
    String,
    JSON,
    Math,
    Date,
    Promise,
    Error,
    navigator: {},
    setTimeout,
    clearTimeout,
    BroadcastChannel: MockBroadcastChannel,
    Element: MockElement,
    HTMLScriptElement: function () {},
    HTMLIFrameElement: function () {},
    HTMLImageElement: function () {},
    HTMLLinkElement: function () {},
    HTMLSourceElement: function () {},
    HTMLAudioElement: function () {},
    HTMLVideoElement: function () {},
    HTMLTrackElement: function () {},
    HTMLInputElement: function () {},
    HTMLFormElement: function () {},
    HTMLObjectElement: function () {},
    XMLHttpRequest: { prototype: { open() {}, send() {} } },
    Request: class Request { constructor(u) { this.url = String(u); } },
    history: { state: null, replaceState() {} },
    location: mockLocation,
    sessionStorage: {
      getItem: k => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, String(v)),
    },
    localStorage: {
      getItem: k => localStore.get(k) ?? null,
      setItem: (k, v) => localStore.set(k, String(v)),
    },
    document: {
      baseURI: mockLocation.href,
      body,
      createElement: tag => makeMockElement(tag, byId),
      getElementById: id => byId.get(id) ?? null,
    },
    fetch: async (url, init = {}) => {
      if (String(url).includes('/api/sim/topup')) {
        const bodyObj = JSON.parse(init.body || '{}');
        topupRequests.push({ url: String(url), headers: init.headers, body: bodyObj });
        return { ok: true, status: 200, json: async () => topupResponse };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    },
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    dispatchWindowEvent(type, ev) {
      for (const fn of winListeners.get(type) || []) fn(ev);
    },
  };
  sandbox.window = sandbox;
  sandbox.parent = sandbox;
  sandbox.top = sandbox;

  vm.runInNewContext(gameBootstrap('03-gates-olympus-1000'), sandbox);
  return {
    sandbox,
    byId,
    channels,
    topupRequests,
    getReloads: () => reloads,
  };
}

test('gameBootstrap: cross-tab BroadcastChannel/storage sync + __AURUM_SHOW_LOW_BALANCE string & function onTopup', async () => {
  const env = createBootstrapSandbox({ topupResponse: { tokens: 100.5, nonce: 77 } });
  const { sandbox, byId, channels, topupRequests, getReloads } = env;

  assert.equal(typeof sandbox.__AURUM_ON_BALANCE_SYNC, 'function');
  assert.equal(typeof sandbox.__AURUM_SHOW_LOW_BALANCE, 'function');

  // 1) Cross-tab BroadcastChannel listener registration & self-echo filtering
  const seen1 = [];
  const seen2 = [];
  sandbox.__AURUM_ON_BALANCE_SYNC(msg => seen1.push(msg.tokens));
  sandbox.__AURUM_ON_BALANCE_SYNC(msg => seen2.push(msg.tokens));

  const ch = channels[0];
  assert.ok(ch && ch.name === 'aurum-wallet-sync');

  // Trigger own syncHeader to capture own source id
  sandbox.__AURUM_SYNC_HEADER(50, 10);
  assert.equal(ch.sent.length, 1);
  const selfSource = ch.sent[0].source;
  assert.equal(ch.sent[0].type, 'sim-balance');
  assert.equal(ch.sent[0].tokens, 50);

  // Self-originated message must be ignored
  ch.onmessage({ data: { type: 'sim-balance', tokens: 50, source: selfSource } });
  assert.deepEqual(seen1, []);

  // Foreign BroadcastChannel message notifies all registered listeners
  ch.onmessage({ data: { type: 'sim-balance', tokens: 12.34, nonce: 11, source: 'other-tab' } });
  assert.deepEqual(seen1, [12.34]);
  assert.deepEqual(seen2, [12.34]);

  // Storage event fallback from another tab notifies listeners as well
  sandbox.dispatchWindowEvent('storage', {
    key: 'aurum.wallet.sync.v1',
    newValue: JSON.stringify({ type: 'sim-balance', tokens: 9.99, source: 'other-tab-2' }),
  });
  assert.deepEqual(seen1, [12.34, 9.99]);
  assert.deepEqual(seen2, [12.34, 9.99]);

  // 2) String onTopup: 'reload' must actually call location.reload() after topup
  sandbox.__AURUM_SHOW_LOW_BALANCE({ game: '01-fortune-tiger', balance: 0, bet: 1.5, onTopup: 'reload' });
  const modal = byId.get('aurum-low-balance-modal');
  assert.ok(modal, 'low balance modal should render');
  const btn100 = modal.querySelector('[data-aurum-topup="100"]');
  assert.ok(btn100, '+$100 button should render');
  btn100.onclick();
  await new Promise(r => setTimeout(r, 20));

  assert.equal(topupRequests.length, 1);
  assert.equal(topupRequests[0].body.amount, 100);
  assert.match(topupRequests[0].body.requestId, /^lb_/);
  assert.equal(getReloads(), 1, 'onTopup: "reload" string must trigger location.reload()');
  assert.equal(ch.sent.at(-1).tokens, 100.5, 'topup must broadcast new balance across tabs');

  // 3) Function onTopup callback runs cleanly without forcing reload unless it returns "reload"
  modal.remove();
  let callbackBal = null;
  let closedCount = 0;
  sandbox.__AURUM_SHOW_LOW_BALANCE({
    game: '03-gates-olympus-1000',
    balance: 0,
    bet: 2,
    onTopup: async bal => { callbackBal = bal; },
    onClose: () => { closedCount++; },
  });
  const styledModal = byId.get('aurum-low-balance-modal');
  assert.match(styledModal.style.cssText, /rgba\(21,\s*11,\s*54,\s*0\.76\)/, 'scrim should match site modal-scrim');
  const card = styledModal.children[0];
  assert.match(card.style.cssText, /background:\s*#ffffff/i, 'modal card should match site white modal-box');
  assert.match(card.style.cssText, /color:\s*#211b70/i, 'modal card text should match site navy');
  const btn1000 = styledModal.querySelector('[data-aurum-topup="1000"]');
  assert.match(btn1000.style.cssText, /#08e450/i, 'primary top-up CTA should match site green acc-btn');
  btn1000.onclick();
  await new Promise(r => setTimeout(r, 20));
  assert.equal(callbackBal, 100.5);
  assert.equal(getReloads(), 1, 'callback returning undefined should not reload');

  // 4) Escape key closes modal and runs onClose callback
  await new Promise(r => setTimeout(r, 360));
  assert.equal(byId.get('aurum-low-balance-modal'), undefined);
  assert.equal(closedCount, 1);

  sandbox.__AURUM_SHOW_LOW_BALANCE({
    game: '17-le-bandit',
    balance: 10,
    bet: 50,
    onClose: () => { closedCount++; },
  });
  assert.ok(byId.get('aurum-low-balance-modal'));
  sandbox.dispatchWindowEvent('keydown', { key: 'Escape' });
  assert.equal(byId.get('aurum-low-balance-modal'), undefined);
  assert.equal(closedCount, 2);
});

test('all 21 client bridges register __AURUM_ON_BALANCE_SYNC without overwriting or syncHeader loops, and handle 409/429', () => {
  assert.equal(BRIDGE_FILES.length, 21);
  for (const rel of BRIDGE_FILES) {
    const full = path.join(REPO_ROOT, rel);
    const src = fs.readFileSync(full, 'utf8');

    assert.equal(
      /__AURUM_ON_BALANCE_SYNC\s*=(?!=)/.test(src),
      false,
      `${rel} must NOT assign window.__AURUM_ON_BALANCE_SYNC = ... (would overwrite registrar)`
    );
    assert.ok(
      /__AURUM_ON_BALANCE_SYNC\s*\(/.test(src),
      `${rel} must register a listener via window.__AURUM_ON_BALANCE_SYNC(...)`
    );
    assert.ok(
      src.includes('msg.tokens') || src.includes('tokens??') || src.includes('tokens ??'),
      `${rel} balance sync listener should read msg.tokens ?? msg.balance`
    );

    const syncBlockMatch = src.match(/__AURUM_ON_BALANCE_SYNC\s*\(\s*msg\s*=>\s*\{[\s\S]*?\}\s*\)\s*;?/);
    assert.ok(syncBlockMatch, `${rel} should pass a clean arrow listener to __AURUM_ON_BALANCE_SYNC`);
    assert.equal(
      syncBlockMatch[0].includes('syncHeader'),
      false,
      `${rel} __AURUM_ON_BALANCE_SYNC callback must not call syncHeader (prevents cross-tab ping-pong)`
    );

    assert.ok(src.includes('insufficient_balance'), `${rel} must detect 409 insufficient_balance`);
    assert.ok(src.includes('__AURUM_SHOW_LOW_BALANCE'), `${rel} must trigger __AURUM_SHOW_LOW_BALANCE`);
    assert.ok(src.includes('429'), `${rel} must handle HTTP 429 rate-limit retries`);
  }
});

test('provider-specific low-balance suppression, reopen, and top-up recovery guards across bridges 01-21', () => {
  const read = rel => fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');

  // Pragmatic 03-06, 08-10, 12, 20: NOMM flag + UHTInterfaceBOSS.PostMessage wrapper (no defineProperty loop)
  for (const rel of [
    'games/03-gates-olympus-1000/offline/gates-bridge.js',
    'games/04-gates-olympus/offline/gates-bridge.js',
    'games/05-sugar-rush-1000/offline/sugar-bridge.js',
    'games/06-big-bass-splash/offline/bass-bridge.js',
    'games/08-gates-super-scatter/offline/super-bridge.js',
    'games/09-sweet-bonanza-1000/offline/sweet-bridge.js',
    'games/10-big-bass-bonanza/offline/bonanza-bridge.js',
    'games/12-zeus-vs-hades/offline/zeus-bridge.js',
    'games/20-book-of-the-fallen/offline/fallen-bridge.js',
  ]) {
    const s = read(rel);
    assert.ok(s.includes("'NOMM'"), `${rel} must set NOMM in init jr to suppress native Pragmatic no-money popup`);
    assert.ok(s.includes('__aurumWrapped') && s.includes('inBossLow'), `${rel} must wrap UHTInterfaceBOSS.PostMessage safely`);
    assert.equal(s.includes("defineProperty(window,'UHTInterfaceBOSS'"), false, `${rel} must not getter-trap UHTInterfaceBOSS`);
  }

  // PG Soft 01, 14, 15: transient busy flag instead of permanent alert suppression so modal reopens cleanly
  for (const rel of [
    'games/01-fortune-tiger/offline/bridge.js',
    'games/14-fortune-ox/offline/bridge.js',
    'games/15-wild-bounty-showdown/offline/bridge.js',
  ]) {
    const s = read(rel);
    assert.ok(s.includes('aurumBusy'), `${rel} must use transient dataset.aurumBusy flag on .slot_alert`);
    assert.equal(s.includes('__aurumHandled'), false, `${rel} must not permanently block alert reopening with __aurumHandled`);
  }

  // 11 Book of Dead: MESSAGE _id===5 listener + MODAL_OK & BALANCE_UPDATE integration
  const book = read('games/11-book-of-dead/offline/book-bridge.js');
  assert.ok(book.includes('__aurumMsgHooked') && book.includes('Number(ev._id)===5'), '11-book-of-dead must hook extcom MESSAGE _id===5');
  assert.ok(book.includes('MODAL_OK') && book.includes('BALANCE_UPDATE'), '11-book-of-dead must dispatch MODAL_OK and BALANCE_UPDATE');

  // 13 Walking Dead 2: UCIP integration + JSON-parsed UCIP envelopes + RefreshBalance
  const walkingHtml = read('games/13-walking-dead-2/index.html');
  assert.ok(walkingHtml.includes('integration=ucip'), '13-walking-dead-2/index.html must enable integration=ucip');
  const walking = read('games/13-walking-dead-2/offline/walking-bridge.js');
  assert.ok(walking.includes('w2gRefreshBalanceCommand') && walking.includes('RefreshBalance'), '13-walking-dead-2 bridge must handle RefreshBalance via UCIP');
  assert.ok(walking.includes('d=JSON.parse(d)'), '13-walking-dead-2 bridge must parse JSON-stringified UCIP envelopes');

  // 16 Shining Crown: hooks gameController.fire and updates Main.prototype.setData balance
  const crown = read('games/16-shining-crown/offline/crown-bridge.js');
  assert.ok(crown.includes('gameController') && crown.includes("command:'balance'"), '16-shining-crown bridge must hook gameController and update HUD balance');

  // 21 Cash Eruption: lowEx preserves init GameLogicResponse (PatternSliderInput) with GameStatus Initial
  const eruption = read('games/21-cash-eruption/offline/eruption-bridge.js');
  assert.ok(eruption.includes('GameLogicResponse') && eruption.includes("GameStatus='Initial'"), '21-cash-eruption lowEx must clone init GameLogicResponse with GameStatus Initial');
});

test('server concurrent exhaustion, standardized 409 payload, per-game rate-limit isolation, and idempotent topup', { timeout: 60000 }, async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aurum-conc-'));
  fs.copyFileSync(path.join(REPO_ROOT, 'server.js'), path.join(tmpDir, 'server.js'));
  fs.copyFileSync(path.join(REPO_ROOT, 'package.json'), path.join(tmpDir, 'package.json'));
  copyDir(path.join(REPO_ROOT, 'lib'), path.join(tmpDir, 'lib'));
  copyDir(path.join(REPO_ROOT, 'site'), path.join(tmpDir, 'site'));
  fs.mkdirSync(path.join(tmpDir, 'games'), { recursive: true });
  for (const g of MATH21) fs.mkdirSync(path.join(tmpDir, 'games', g.id), { recursive: true });
  const aviatorDir = path.join(tmpDir, 'games', '23-aviator');
  fs.mkdirSync(aviatorDir, { recursive: true });
  fs.copyFileSync(path.join(REPO_ROOT, 'games/23-aviator/demo-model.mjs'), path.join(aviatorDir, 'demo-model.mjs'));

  const port = 19100 + Math.floor(Math.random() * 500);
  const base = `http://127.0.0.1:${port}`;
  const srv = spawn(process.execPath, ['server.js'], {
    cwd: tmpDir,
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), NO_OPEN: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  t.after(() => {
    try { srv.kill('SIGKILL'); } catch {}
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  });

  await new Promise((resolve, reject) => {
    let out = '';
    const timer = setTimeout(() => reject(new Error('Server start timeout: ' + out)), 15000);
    srv.stdout.on('data', chunk => {
      out += chunk.toString();
      if (out.includes('Ready. Site:')) { clearTimeout(timer); resolve(); }
    });
    srv.stderr.on('data', chunk => { out += chunk.toString(); });
    srv.on('exit', code => { clearTimeout(timer); reject(new Error(`Server exited (${code}): ${out}`)); });
  });

  const reg = await reqJson(base, '/api/auth/register', {
    method: 'POST',
    body: { username: 'conc_user_' + Date.now().toString(36), password: 'isolated-password' },
  });
  assert.equal(reg.status, 200);
  const token = reg.data.token;
  assert.ok(token);

  // Drain starting $10,000 down below $1.00 using 17-le-bandit
  for (const amt of [200000, 100000, 50000, 10000, 5000, 1000, 500, 100, 20, 10]) {
    while (true) {
      const acc = await reqJson(base, '/api/sim/account', { token });
      if (acc.data.tokens < amt / 100) break;
      const r = await reqJson(base, '/api/sync/spin', {
        method: 'POST',
        token,
        body: { game: '17-le-bandit', betAmount: amt, requestId: `dr_${amt}_${Math.random().toString(36).slice(2)}` },
      });
      if (r.status === 409) break;
      assert.equal(r.status, 200);
      if (r.data.pending) {
        const fin = await reqJson(base, '/api/sync/bandit/finish', {
          method: 'POST',
          token,
          body: { id: r.data.id, roundId: String(r.data.roundId) },
        });
        assert.equal(fin.status, 200);
      }
    }
  }

  // Top up exact $3.00 with idempotent retry verification
  const rid = 'topup_idem_' + Date.now().toString(36);
  const t1 = await reqJson(base, '/api/sim/topup', { method: 'POST', token, body: { amount: 3, requestId: rid } });
  const t2 = await reqJson(base, '/api/sim/topup', { method: 'POST', token, body: { amount: 3, requestId: rid } });
  assert.equal(t1.status, 200);
  assert.equal(t2.status, 200);
  assert.equal(t1.data.tokens, t2.data.tokens, 'idempotent topup must not credit twice');

  // Concurrent multi-game spin burst across 8 distinct games until balance exhausts
  const burstReqs = [
    reqJson(base, '/api/sync/spin', { method: 'POST', token, body: { game: '01-fortune-tiger', coin: 0.1, level: 2, bet: 1, requestId: 'burst_01_0001' } }),
    reqJson(base, '/api/sync/spin', { method: 'POST', token, body: { game: '02-hot-hot-fruit', coinValue: 0.1, betLevel: 1, numLines: 15, bet: 1.5, requestId: 'burst_02_0001' } }),
    reqJson(base, '/api/sync/spin', { method: 'POST', token, body: { game: '03-gates-olympus-1000', bet: 1, requestId: 'burst_03_0001' } }),
    reqJson(base, '/api/sync/spin', { method: 'POST', token, body: { game: '07-fortune-rabbit-ka', bet: 1.5, requestId: 'burst_07_0001' } }),
    reqJson(base, '/api/sync/spin', { method: 'POST', token, body: { game: '13-walking-dead-2', bet: 1, requestId: 'burst_13_0001' } }),
    reqJson(base, '/api/sync/spin', { method: 'POST', token, body: { game: '17-le-bandit', betAmount: 100, requestId: 'burst_17_0001' } }),
    reqJson(base, '/api/sync/spin', { method: 'POST', token, body: { game: '18-lucky-streak-3', betPerLine: 2, denomination: 0.1, lines: 5, bet: 1, requestId: 'burst_18_0001' } }),
    reqJson(base, '/api/sync/spin', { method: 'POST', token, body: { game: '21-cash-eruption', betPerPattern: 5, lines: 20, bet: 1, requestId: 'burst_21_0001' } }),
  ];
  const burstRes = await Promise.all(burstReqs);
  for (const r of burstRes) {
    assert.ok(r.status === 200 || r.status === 409, `Expected 200 or 409 during exhaustion burst, got ${r.status}: ${JSON.stringify(r.data)}`);
    if (r.status === 409) {
      assert.equal(r.data.error, 'insufficient_balance');
      assert.equal(r.data.code, 'INSUFFICIENT_BALANCE');
      assert.equal(typeof r.data.balance, 'number');
      assert.equal(r.data.tokens, r.data.balance);
      assert.equal(r.data.balanceCents, Math.round(r.data.balance * 100));
      assert.ok(Number.isInteger(r.data.nonce));
    }
  }
  assert.ok(burstRes.some(r => r.status === 409), 'Concurrent burst over $3.00 across $1+ bets must hit 409 exhaustion');

  const accAfterBurst = await reqJson(base, '/api/sim/account', { token });
  assert.equal(accAfterBurst.status, 200);
  assert.ok(accAfterBurst.data.tokens >= 0, 'Balance must never go negative');

  // Standardized 409 on /api/sim/spin when bet exceeds remaining balance
  const simLow = await reqJson(base, '/api/sim/spin', {
    method: 'POST',
    token,
    body: { game: '03-gates-olympus-1000', bet: 100 },
  });
  assert.equal(simLow.status, 409);
  assert.equal(simLow.data.error, 'insufficient_balance');
  assert.equal(simLow.data.code, 'INSUFFICIENT_BALANCE');
  assert.equal(simLow.data.tokens, accAfterBurst.data.tokens);

  // Per-game /api/sync/spin rate limit (400/min) isolation across games
  await reqJson(base, '/api/sim/topup', { method: 'POST', token, body: { amount: 500, requestId: 'topup_rl_' + Date.now() } });
  const batch400 = [];
  for (let i = 0; i < 400; i++) {
    batch400.push(reqJson(base, '/api/sync/spin', {
      method: 'POST',
      token,
      body: { game: '08-gates-super-scatter', bet: 0.2, requestId: `ratelimit08_${String(i).padStart(4, '0')}` },
    }));
  }
  const res400 = await Promise.all(batch400);
  assert.ok(
    res400.every(r => r.status === 200 || r.status === 409),
    'First 400 spins on game 08 should never hit 429: ' + JSON.stringify(res400.filter(r => r.status !== 200 && r.status !== 409).slice(0, 3))
  );
  assert.ok(res400.some(r => r.status === 200), 'At least one spin on game 08 must succeed');

  const hit401 = await reqJson(base, '/api/sync/spin', {
    method: 'POST',
    token,
    body: { game: '08-gates-super-scatter', bet: 0.2, requestId: 'ratelimit08_0401' },
  });
  assert.equal(hit401.status, 429, '401st spin on game 08 within 1 min should hit per-game 429');

  const otherGame = await reqJson(base, '/api/sync/spin', {
    method: 'POST',
    token,
    body: { game: '10-big-bass-bonanza', bet: 0.1, requestId: 'ratelimit10_0001' },
  });
  assert.equal(otherGame.status, 200, 'Per-game 429 on game 08 must NOT throttle game 10');
});
