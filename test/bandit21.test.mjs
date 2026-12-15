import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { DatabaseSync } from 'node:sqlite';
import {
  BANDIT,
  BANDIT_BET_LEVELS,
  BANDIT_BONUS_MODES,
  banditBetAllowed,
  banditDraw,
  banditSpin,
  banditStake,
} from '../lib/bandit21.js';
import {
  BANDIT_RULES,
  BANDIT_DEFAULT_REELS,
  BANDIT_FS_REELS,
  BANDIT_BASE_BET,
  BANDIT_MAX_WIN_X,
  BANDIT_CASH_VALUES,
  decodeBanditGrid,
  evalBanditClusters,
  applyBanditGravity,
  maskOfPositions,
} from '../lib/bandit-rules21.js';
import { BANDIT_PROFILE, drawBanditCore } from '../lib/bandit-model21.js';
import { banditSchema, banditResume, banditPaid, banditFinish, banditLast } from '../lib/bandit-wallet21.js';
import { fairRng, mulberry32 } from '../lib/engines.js';
import { engine21Spin } from '../lib/engine21.js';
import { bonus21Options } from '../lib/bonus21.js';

function wallet() {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE IF NOT EXISTS sim_accounts(user_id INTEGER PRIMARY KEY, tokens REAL, nonce INTEGER);
    CREATE TABLE IF NOT EXISTS sim_spins(id INTEGER PRIMARY KEY, user_id INTEGER, game_id TEXT, bet REAL, win REAL, nonce INTEGER, feature INTEGER, model_grade TEXT, result_json TEXT, created_at INTEGER);
    CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY, plays INTEGER);
    INSERT OR IGNORE INTO sim_accounts VALUES(1, 10000, 0), (2, 10000, 0);
  `);
  banditSchema(db);
  return db;
}

function maskToPositions(mask) {
  const out = [];
  for (let i = 0; i < mask.length; i++) if (mask[i] === '1') out.push(i);
  return out;
}

test('Le Bandit calibrated spec, authentic strip lengths, 43 bet levels, strict stake/mode validation, bad RNG rejected', () => {
  assert.equal(BANDIT, '17-le-bandit');
  assert.equal(BANDIT_PROFILE.targetRtp.base, 96.34);
  assert.equal(BANDIT_PROFILE.maxWinX, 10000);
  assert.equal(BANDIT_MAX_WIN_X, 10000);
  assert.equal(BANDIT_BASE_BET, 10);
  assert.equal(BANDIT_BET_LEVELS.length, 43);
  assert.equal(BANDIT_BET_LEVELS[0], 10);
  assert.equal(BANDIT_BET_LEVELS.at(-1), 200000);

  assert.deepEqual(BANDIT_DEFAULT_REELS.map(r => r.length), [79, 68, 70, 71, 76, 76]);
  assert.deepEqual(BANDIT_FS_REELS.map(r => r.length), [74, 71, 73, 70, 74, 74]);

  // Verify extracted strips match bandit-fixtures.js paytable byte-for-byte
  const fixturesSrc = fs.readFileSync(new URL('../games/17-le-bandit/1309/1.26.2/offline/bandit-fixtures.js', import.meta.url), 'utf8');
  const fctx = { window: {} };
  vm.runInContext(fixturesSrc, vm.createContext(fctx));
  const fixSets = fctx.window.BANDIT_FIXTURES.paytable.data.reelSets;
  assert.deepEqual(Array.from(fixSets.find(r => r.name === 'default').reels, r => Array.from(r.symbols, Number)), BANDIT_DEFAULT_REELS);
  assert.deepEqual(Array.from(fixSets.find(r => r.name === 'fs').reels, r => Array.from(r.symbols, Number)), BANDIT_FS_REELS);

  // Authentic cluster/Super Cascade verification against real recorded rounds in bandit-fixtures.js
  for (const evList of fctx.window.BANDIT_FIXTURES.smallWins) {
    let curGrid = decodeBanditGrid(evList[0].c.grid);
    for (const ev of evList) {
      for (const a of ev.c?.actions || []) {
        if (a.at === 'gridwin' && Number(a.data.winAmount) > 0) {
          const sym = Number(a.data.symbol);
          const mask = maskToPositions(a.data.mask);
          const evalRes = evalBanditClusters(curGrid);
          const matched = evalRes.clusters.find(
            cl => cl.symbol === sym && cl.cells.length === mask.length && cl.cells.slice().sort((x, y) => x - y).every((p, idx) => p === mask[idx])
          );
          assert.ok(matched, 'Fixture gridwin matches evaluated cluster');
          assert.equal(matched.winUnits * 10, Number(a.data.winAmount));
        }
      }
      if (ev.c?.grid) curGrid = decodeBanditGrid(ev.c.grid);
    }
  }

  // All 43 bet levels & all 4 purchase multipliers
  for (const cents of BANDIT_BET_LEVELS) {
    const tokens = cents / 100;
    assert.equal(banditBetAllowed(tokens), true);
    assert.deepEqual(banditStake({ betAmount: cents }).totalCostCents, cents);
    assert.deepEqual(bonus21Options(BANDIT, tokens, false), { stake: tokens, options: {} });
    BANDIT_BONUS_MODES.forEach((mode, idx) => {
      const mult = BANDIT_RULES.bonusGames[mode].betCostMultiplier;
      assert.deepEqual(bonus21Options(BANDIT, Math.round(cents * mult) / 100, true, idx), { stake: tokens, options: { buyBonus: mode } });
    });
  }

  for (const bad of [
    { betAmount: '200' },
    { betAmount: 15 },
    { betAmount: 0 },
    { betAmount: 200, buyBonus: 'fs_epic' },
    { betAmount: 200, buy: 1 },
    { betAmount: 200, purchase: 1 },
    { betAmount: 200, ante: true },
    { betAmount: 200, forceFs: true },
    { betAmount: 200, fs: true },
    { betAmount: 200, gamble: true },
    { betAmount: 200, win: 999 },
    { betAmount: 200, grid: [] },
    { betAmount: 200, stops: [0, 0, 0, 0, 0, 0] },
    { betAmount: 200, scenario: 'win' },
  ]) {
    assert.throws(() => banditStake(bad));
  }
  assert.throws(() => bonus21Options(BANDIT, 2, true, 4));
  assert.throws(() => bonus21Options(BANDIT, 2, false, 0, true));
  assert.throws(() => bonus21Options(BANDIT, 2, false, 0, false, 1));
  assert.throws(() => banditSpin(mulberry32(1), 0.15));

  for (const x of [-0.1, 1, NaN, Infinity, '0.2']) {
    assert.throws(() => banditDraw(() => x, { betAmount: 200 }));
  }
});

test('Le Bandit deterministic 5-scatter Treasure at the End of the Rainbow (fs_epic), max_win_reached cap, light parity, engine21 wiring', () => {
  // Force 5 scatters on natural spin: first 6 RNG calls pick column stops, 7th selects scatter count CDF -> 0.99999 = 5 scatters
  let drawIdx = 0;
  const epicRng = () => {
    const idx = drawIdx++;
    if (idx < 6) return (idx + 0.5) / 6;
    if (idx === 6) return 0.99999;
    return ((idx * 0.371) % 0.998) + 0.001;
  };
  const epic = banditDraw(epicRng, { betAmount: 200 });
  assert.ok(epic.fs);
  assert.equal(epic.fs.kind, 'fs_epic');
  assert.equal(epic.fs.awarded, 12);
  assert.ok(epic.events.some(e => e.etn === 'feature_enter' && e.c.bonusFeatureWon === 'fs_epic'));

  // Every Rainbow reveal in fs_epic has guaranteed activator 13 and zero bronze 22/23 coins
  let inEpic = false;
  let epicActivators = 0;
  for (const ev of epic.events) {
    if (ev.etn === 'feature_enter' && ev.c.bonusFeatureWon === 'fs_epic') inEpic = true;
    for (const a of ev.c?.actions || []) {
      if (inEpic && a.at === 'activator') epicActivators++;
      if (inEpic && a.at === 'replace') {
        const g = decodeBanditGrid(a.data.g);
        assert.equal(g.includes(22), false);
        assert.equal(g.includes(23), false);
      }
    }
  }
  assert.ok(epicActivators >= 12);

  drawIdx = 0;
  const epicLight = banditDraw(epicRng, { betAmount: 200 }, { light: true });
  assert.equal(epicLight.totalWin, epic.totalWin);

  // Verify drawBanditCore vs banditDraw & engine21Spin parity across all modes + stakes
  for (const mode of [null, 'mod_bonus', 'mod_activator', 'fs_consume', 'fs_progressive']) {
    for (const betAmount of [10, 200, 5000]) {
      const core = drawBanditCore(mulberry32(991 + betAmount), { buyBonus: mode });
      const draw = banditDraw(mulberry32(991 + betAmount), { betAmount, ...(mode ? { buyBonus: mode } : {}) });
      assert.equal(draw.totalWinCents, core.totalUnits * (betAmount / 10));
      assert.equal(draw.totalCostCents, (mode ? BANDIT_RULES.bonusGames[mode].betCostMultiplier : 1) * betAmount);
      const eng = engine21Spin(BANDIT, mulberry32(991 + betAmount), betAmount / 100, mode ? { buyBonus: mode } : {});
      assert.equal(eng.totalWin, draw.totalWin);
      assert.equal(eng.reportedRtpPct, 96.34);
    }
  }

  // Deterministic max-win cap (10,000x): repeated top-value collector waves hit cap in fs_progressive
  let capFound = null;
  for (let s = 1; s < 25000; s++) {
    const r = drawBanditCore(mulberry32(s), { buyBonus: 'fs_progressive', light: true });
    if (r.maxWinReached) {
      capFound = s;
      break;
    }
  }
  assert.ok(capFound != null, 'Expected a natural x10000 cap seed in fs_progressive');
  const capped = banditDraw(mulberry32(capFound), { betAmount: 200, buyBonus: 'fs_progressive' });
  assert.equal(capped.maxWinReached, true);
  assert.equal(capped.totalWinCents, 200 * 10000);
  assert.equal(Number(capped.events.at(-1).awa), 200 * 10000);
  assert.ok(capped.events.some(e => e.etn === 'max_win_reached'));
  assert.equal(capped.events.some(e => e.etn === 'feature_exit'), false);
});

test('Le Bandit 1,500 generated rounds independently verified: Super Cascade, units (10 vs bet), clovers, collectors, FS upgrade/retrigger', () => {
  const betAmount = 200; // 20x baseBetLevel=10 so unit scaling is always tested
  const stats = { wins: 0, cascades: 0, activators: 0, mults: 0, multsWithHits: 0, collects: 0, upgrades: 0, retriggers: 0, fsCount: 0 };

  const scenarios = [
    [null, 700],
    ['mod_bonus', 200],
    ['mod_activator', 200],
    ['fs_consume', 200],
    ['fs_progressive', 200],
  ];

  for (const [mode, count] of scenarios) {
    for (let i = 1; i <= count; i++) {
      const seed = (mode ? mode.charCodeAt(4) * 10000 : 0) + i;
      const r = banditDraw(mulberry32(seed), { betAmount, ...(mode ? { buyBonus: mode } : {}) });
      const evs = r.events;
      assert.ok(evs.length >= 1);
      assert.equal(evs[0].ba, '0');

      let curGrid = decodeBanditGrid(evs[0].c.grid);
      let currentMode = 'base';

      for (let k = 0; k < evs.length; k++) {
        const ev = evs[k];
        if (ev.c?.grid) curGrid = decodeBanditGrid(ev.c.grid);

        if (ev.etn === 'feature_enter') {
          currentMode = ev.c.bonusFeatureWon;
          stats.fsCount++;
        } else if (ev.etn === 'feature_upgrade') {
          assert.equal(currentMode, 'fs_progressive');
        }

        let workingGrid = Int32Array.from(curGrid);
        let rainbowActive = false;

        for (const a of ev.c?.actions || []) {
          if (a.at === 'bonusFeatureUpgrade') {
            stats.upgrades++;
            currentMode = 'fs_progressive';
            assert.equal(a.data.s, '4');
          } else if (a.at === 'retrigger') {
            stats.retriggers++;
            assert.ok(a.data.s === 2 || a.data.s === 4);
          } else if (a.at === 'gridwin') {
            const sym = Number(a.data.symbol);
            const mask = maskToPositions(a.data.mask);
            if (sym !== 12) {
              stats.cascades++;
              assert.ok(mask.length >= 5);
              for (const p of mask) assert.ok(workingGrid[p] === sym || workingGrid[p] === 0);
            }
          } else if (a.at === 'activator') {
            stats.activators++;
            rainbowActive = true;
            assert.equal(workingGrid[Number(a.data.p)], 13);
          } else if (a.at === 'replace') {
            assert.ok(rainbowActive);
            workingGrid = decodeBanditGrid(a.data.g);
            assert.equal(workingGrid.length, 30);
          } else if (a.at === 'mult') {
            stats.mults++;
            const p = Number(a.data.p);
            const multVal = Number(a.data.m);
            assert.equal(workingGrid[p], 40);
            assert.ok([2, 3, 4, 5, 10].includes(multVal));
            assert.equal(a.data.hitPositions.length, a.data.resultingWinAmounts.length);
            if (a.data.resultingWinAmounts.length > 0) stats.multsWithHits++;
            // mult.resultingWinAmounts MUST stay in baseBetLevel=10 units (not betAmount=200 cents)
            for (const v of a.data.resultingWinAmounts) {
              assert.ok(Number(v) >= BANDIT_CASH_VALUES[22] * 2);
            }
          } else if (a.at === 'collect') {
            stats.collects++;
            const p = Number(a.data.p);
            assert.equal(workingGrid[p], 50);
            // collect.collectedCash MUST stay in baseBetLevel=10 units
            assert.ok(Number(a.data.collectedCash) >= 0);
            const absorbed = maskToPositions(a.data.h);
            assert.ok(absorbed.length >= 1);
            workingGrid[p] = 51;
          } else if (a.at === 'cashWin') {
            assert.ok(Number(a.data.winAmount) >= 0);
          }
        }
      }

      if (r.totalWin > 0) stats.wins++;
      assert.equal(Number(evs.at(-1).awa), r.totalWinCents);
      assert.equal(r.roundStatus, r.totalWin > 0 || r.fs ? 'wfwpc' : 'completed');
      assert.equal(banditDraw(mulberry32(seed), { betAmount, ...(mode ? { buyBonus: mode } : {}) }, { light: true }).totalWin, r.totalWin);
      assert.ok(r.totalWin <= (betAmount / 100) * BANDIT_MAX_WIN_X);
    }
  }

  assert.ok(stats.wins > 400);
  assert.ok(stats.cascades > 500);
  assert.ok(stats.activators > 300);
  assert.ok(stats.mults > 50);
  assert.ok(stats.multsWithHits > 50);
  assert.ok(stats.collects > 50);
  assert.ok(stats.fsCount >= 400);
  assert.ok(stats.retriggers >= 1);
});

test('Le Bandit SQLite wallet: idempotency, wfwpc blocking & finish, 0-win instant completion, strict rejection', () => {
  const db = wallet();
  const seedGen = (() => {
    let n = 0;
    return () => `bandit-wallet-${++n}`;
  })();

  // Find deterministic 0-win and winning nonces
  let zeroReq, winReq;
  for (let i = 0; i < 5000; i++) {
    const r = banditDraw(fairRng(`bandit-wallet-${i}`, 'bandit-v1', 0), { betAmount: 200 });
    if (r.roundStatus === 'completed' && zeroReq == null) zeroReq = i;
    if (r.roundStatus === 'wfwpc' && r.totalWin > 0 && winReq == null) winReq = i;
    if (zeroReq != null && winReq != null) break;
  }
  assert.ok(zeroReq != null && winReq != null);

  // 1) Paid win -> pending (wfwpc) -> blocked next spin (409) -> resume -> finish -> idempotent finish
  const winDraw = banditPaid(db, 1, { betAmount: 200, requestId: 'bandit-win-001' }, () => `bandit-wallet-${winReq}`);
  assert.equal(winDraw.pending, true);
  assert.equal(winDraw.result.roundStatus, 'wfwpc');
  const expectedBal = Math.round((10000 - 2 + winDraw.win) * 100) / 100;
  assert.equal(winDraw.balance, expectedBal);

  // Idempotent retry on same user returns exact same payload without double debit/credit
  const winDup = banditPaid(db, 1, { betAmount: 200, requestId: 'bandit-win-001' }, () => 'ignored');
  assert.equal(winDup.id, winDraw.id);
  assert.equal(winDup.balance, expectedBal);

  // Cross-user isolation: user 2 gets independent spin on same requestId
  const u2 = banditPaid(db, 2, { betAmount: 200, requestId: 'bandit-win-001' }, () => `bandit-wallet-${winReq}`);
  assert.notEqual(u2.id, winDraw.id);

  // Resume present before finish; new spin blocked with 409
  const res1 = banditResume(db, 1);
  assert.equal(res1.id, winDraw.id);
  assert.equal(res1.roundId, winDraw.roundId);
  assert.throws(() => banditPaid(db, 1, { betAmount: 200, requestId: 'bandit-blocked-001' }, seedGen), err => err.status === 409);

  // Finish clears pending and is idempotent
  const fin1 = banditFinish(db, 1, { roundId: winDraw.roundId });
  assert.equal(fin1.pending, false);
  assert.equal(fin1.balance, expectedBal);
  assert.equal(banditResume(db, 1), null);
  const fin2 = banditFinish(db, 1, { id: winDraw.id });
  assert.equal(fin2.pending, false);
  assert.equal(fin2.balance, expectedBal);
  assert.ok(banditLast(db, 1));

  // 2) Paid 0-win -> immediately completed (pending:false, no resume, immediate next spin works)
  const zDraw = banditPaid(db, 1, { betAmount: 200, requestId: 'bandit-zero-001' }, () => `bandit-wallet-${zeroReq}`);
  assert.equal(zDraw.pending, false);
  assert.equal(zDraw.result.roundStatus, 'completed');
  assert.equal(banditResume(db, 1), null);
  assert.equal(banditFinish(db, 1, { roundId: zDraw.roundId }).pending, false);

  // 3) Paid feature buy charges betAmount * mult cleanly
  const fsBuy = banditPaid(db, 1, { betAmount: 100, buyBonus: 'fs_consume', requestId: 'bandit-fs-001' }, () => 'fs-buy-seed');
  assert.equal(fsBuy.bet, 100);
  assert.equal(fsBuy.pending, true);
  banditFinish(db, 1, { roundId: fsBuy.roundId });

  // 4) Strict input rejections
  assert.throws(() => banditPaid(db, 1, { betAmount: 15, requestId: 'bandit-bad-001' }, seedGen), err => err.status === 400);
  assert.throws(() => banditPaid(db, 1, { betAmount: 200, buyBonus: 'fs_epic', requestId: 'bandit-bad-002' }, seedGen), err => err.status === 400);
  assert.throws(() => banditFinish(db, 1, { id: 999999 }), err => err.status === 404);
  db.close();
});

test('Le Bandit bridge: fail-closed on network/server failure, same-origin check, wfwpc restore, no fake outcomes', async () => {
  const store = new Map();
  const logs = [];
  let serverDown = false;
  let lastPost = null;
  let spinCount = 0;

  const winSample = banditDraw(mulberry32(77), { betAmount: 200, buyBonus: 'mod_activator' });
  const pendingResume = {
    id: 42,
    roundId: '13090000000042',
    balanceCents: 995000,
    stake: { betCents: 200, totalCostCents: 10000, buyBonus: 'mod_activator' },
    result: winSample,
    pending: true,
  };

  let activeResume = pendingResume;
  const fetchStub = async (url, init) => {
    const u = String(url);
    if (serverDown) throw new Error('Network down');
    if (u.startsWith('http://127.0.0.1:8899/api/sync/start')) {
      return new Response(JSON.stringify({ balance: 9950, tokens: 9950, balanceCents: 995000, resume: activeResume }), { status: 200 });
    }
    if (u === 'http://127.0.0.1:8899/api/sync/spin') {
      lastPost = JSON.parse(init.body);
      spinCount++;
      const res = banditDraw(mulberry32(55 + spinCount), { betAmount: lastPost.betAmount, ...(lastPost.buyBonus ? { buyBonus: lastPost.buyBonus } : {}) });
      return new Response(JSON.stringify({ id: 43, roundId: '13090000000043', balance: 9948, tokens: 9948, balanceCents: 994800, result: res, pending: res.roundStatus === 'wfwpc' }), { status: 200 });
    }
    if (u === 'http://127.0.0.1:8899/api/sync/bandit/finish') {
      activeResume = null;
      return new Response(JSON.stringify({ id: 42, roundId: pendingResume.roundId, balance: 9950, tokens: 9950, balanceCents: 995000, pending: false }), { status: 200 });
    }
    return new Response('{}', { status: 404 });
  };

  function FakeXHR() {
    this.status = 0; this.readyState = 0; this.responseText = ''; this.headers = {};
  }
  FakeXHR.prototype.open = function () {};
  FakeXHR.prototype.setRequestHeader = function () {};
  FakeXHR.prototype.getAllResponseHeaders = function () { return 'content-type: application/json\r\n'; };
  FakeXHR.prototype.getResponseHeader = function () { return 'application/json'; };
  FakeXHR.prototype.send = function () {};

  const panelElements = [];
  const docStub = {
    body: { appendChild: el => panelElements.push(el) },
    documentElement: { appendChild: el => panelElements.push(el) },
    getElementById: id => panelElements.find(e => e.id === id) || null,
    createElement: tag => ({
      tagName: tag, id: '', style: {}, attributes: {}, children: [],
      setAttribute(k, v) { this.attributes[k] = v; },
      appendChild(c) { this.children.push(c); return c; },
      remove() {},
    }),
  };

  const sandbox = {
    console: { log: () => {}, warn: (...a) => logs.push(a.join(' ')), error: (...a) => logs.push(a.join(' ')) },
    location: { origin: 'http://127.0.0.1:8899', search: '?__game=17-le-bandit&__token=tok&__site=http://127.0.0.1:8899', href: 'http://127.0.0.1:8899/__game/17-le-bandit/1309/1.26.2/index.html', reload() {} },
    document: docStub,
    parent: { postMessage() {} },
    fetch: fetchStub,
    XMLHttpRequest: FakeXHR,
    sessionStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k),
    },
    AURUM_BOOTSTRAP: { token: 'tok', site: 'http://127.0.0.1:8899', game: '17-le-bandit', sameOrigin: true },
    setTimeout, clearTimeout, URL, URLSearchParams, Response, Promise, Error, JSON, Math, Number, String, Array, Object, Date,
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.top = sandbox;

  const fixturesSrc = fs.readFileSync(new URL('../games/17-le-bandit/1309/1.26.2/offline/bandit-fixtures.js', import.meta.url), 'utf8');
  const bridgeSrc = fs.readFileSync(new URL('../games/17-le-bandit/1309/1.26.2/offline/bandit-bridge.js', import.meta.url), 'utf8');
  const ctx = vm.createContext(sandbox);
  vm.runInContext(fixturesSrc, ctx);
  vm.runInContext(bridgeSrc, ctx);

  const xhrCall = (url, body) => new Promise(resolve => {
    const x = new sandbox.XMLHttpRequest();
    x.open('POST', url);
    x.onload = () => resolve({ status: x.status, data: JSON.parse(x.responseText) });
    x.onerror = () => resolve({ status: x.status, error: true });
    x.send(JSON.stringify(body));
  });

  // Authenticate restores wfwpc pending round
  const auth = await xhrCall('local-api/play/authenticate', {});
  assert.equal(auth.status, 200);
  assert.equal(auth.data.roundStatus, 'wfwpc');
  assert.equal(auth.data.roundId, pendingResume.roundId);
  assert.equal(auth.data.betLevels.length, 43);
  assert.equal(auth.data.gameState.bet.buyBonus, 'mod_activator');

  // win_presentation_complete settles via /api/sync/bandit/finish
  const fin = await xhrCall('local-api/play/bet', { continueInstructions: { action: 'win_presentation_complete' }, roundId: pendingResume.roundId });
  assert.equal(fin.status, 200);
  assert.equal(fin.data.round.status, 'completed');
  assert.equal(sandbox.__banditVisualLab.getState().pending, false);

  // Live bet forwards buyBonus & betAmount cleanly
  const bet = await xhrCall('local-api/play/bet', { bets: [{ betAmount: 200, buyBonus: 'fs_consume' }] });
  assert.equal(bet.status, 200);
  assert.equal(lastPost.betAmount, 200);
  assert.equal(lastPost.buyBonus, 'fs_consume');
  assert.ok(lastPost.requestId);
  if (bet.data.round.status === 'wfwpc') {
    const f2 = await xhrCall('local-api/play/bet', { continueInstructions: { action: 'win_presentation_complete' }, roundId: bet.data.round.roundId });
    assert.equal(f2.status, 200);
  }

  // Server failure -> fail-closed XHR error + visible error overlay + preserved idempotency intent, NO fake fallback spin!
  serverDown = true;
  const prevSpins = spinCount;
  const failed = await xhrCall('local-api/play/bet', { bets: [{ betAmount: 200 }] });
  assert.equal(failed.error, true);
  assert.equal(failed.status, 0);
  assert.equal(spinCount, prevSpins);
  assert.equal(panelElements.length, 1);
  assert.match(panelElements[0].textContent, /Your stake will not be charged twice/);
  assert.ok(store.size >= 1);
});

test('Le Bandit wrapper clamps ultrawide frame to 16:9 without clipping and site stage allows short landscape heights', () => {
  const gameHtml = fs.readFileSync(new URL('../games/17-le-bandit/game.html', import.meta.url), 'utf8');
  assert.match(gameHtml, /display:\s*flex;\s*align-items:\s*center;\s*justify-content:\s*center/);
  assert.match(gameHtml, /width:\s*min\(100vw,\s*calc\(100vh\s*\*\s*16\s*\/\s*9\)\);\s*height:\s*100%/);

  const siteCss = fs.readFileSync(new URL('../site/styles.css', import.meta.url), 'utf8');
  assert.match(siteCss, /#game-page\s+#game-frame\{[^}]*height:\s*100%;\s*min-height:\s*0\b/);

  const wrapperJs = fs.readFileSync(new URL('../games/17-le-bandit/offline/bandit-wrapper.js', import.meta.url), 'utf8');
  assert.match(wrapperJs, /disableddemotext:\s*['"]true['"]/);
});

test('Le Bandit low-balance suppresses duplicate Hacksaw insufficient dialog, syncs in-game balance on topup, and re-enables UI', async () => {
  const uiSubs = new Map();
  const uiPublished = [];
  const casinoPublished = [];
  const lowModalCalls = [];
  let nativeDialog = {
    id: 'Dialog',
    getAttribute(name) {
      if (name === 'data-dialog-identifier') return 'error';
      if (name === 'data-dialog-uuid') return 'err-uuid-1';
      return null;
    },
  };

  function FakeXHR() {
    this.status = 0; this.readyState = 0; this.responseText = '';
  }
  FakeXHR.prototype.open = function () {};
  FakeXHR.prototype.setRequestHeader = function () {};
  FakeXHR.prototype.getAllResponseHeaders = function () { return 'content-type: application/json\r\n'; };
  FakeXHR.prototype.getResponseHeader = function () { return 'application/json'; };
  FakeXHR.prototype.send = function () {};

  let serverCode = 200;
  const fetchStub = async url => {
    const u = String(url);
    if (u.startsWith('http://127.0.0.1:8899/api/sync/start')) {
      return new Response(JSON.stringify({ balance: 1000, tokens: 1000, balanceCents: 100000, resume: null }), { status: 200 });
    }
    if (u === 'http://127.0.0.1:8899/api/sync/spin') {
      if (serverCode === 409) {
        return new Response(JSON.stringify({ error: 'insufficient_balance', balance: 500, message: 'Not enough balance' }), { status: 409 });
      }
    }
    return new Response('{}', { status: 404 });
  };

  const uiChannel = {
    subscribe(ev, fn) {
      if (!uiSubs.has(ev)) uiSubs.set(ev, []);
      uiSubs.get(ev).push(fn);
    },
    publish(ev, data) {
      uiPublished.push({ ev, data });
      if (ev === 'closeDialog') nativeDialog = null;
      for (const fn of uiSubs.get(ev) || []) fn(data);
    },
  };
  const casinoChannel = {
    publish(ev, data) { casinoPublished.push({ ev, data }); },
  };

  const headerSyncs = [];
  const syncListeners = [];
  const sandbox = {
    console: { log() {}, warn() {}, error() {} },
    location: { origin: 'http://127.0.0.1:8899', search: '?__game=17-le-bandit&__token=tok&__site=http://127.0.0.1:8899', href: 'http://127.0.0.1:8899/__game/17-le-bandit/1309/1.26.2/index.html', reload() {} },
    document: {
      body: { append() {}, appendChild() {} },
      getElementById: id => (id === 'Dialog' ? nativeDialog : null),
      createElement: () => ({ style: {}, setAttribute() {}, append() {} }),
    },
    parent: { postMessage() {} },
    fetch: fetchStub,
    XMLHttpRequest: FakeXHR,
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    hacksawCasino: { PubSub: { getChannel: name => (name === 'ui' ? uiChannel : name === 'casino' ? casinoChannel : null) } },
    __AURUM_SYNC_HEADER: (t, n) => headerSyncs.push({ t, n }),
    __AURUM_ON_BALANCE_SYNC: fn => syncListeners.push(fn),
    __AURUM_SHOW_LOW_BALANCE: opts => lowModalCalls.push(opts),
    setTimeout, clearTimeout, URL, URLSearchParams, Response, Promise, Error, JSON, Math, Number, String, Array, Object, Date,
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.top = sandbox;

  const ctx = vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(new URL('../games/17-le-bandit/1309/1.26.2/offline/bandit-fixtures.js', import.meta.url), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(new URL('../games/17-le-bandit/1309/1.26.2/offline/bandit-bridge.js', import.meta.url), 'utf8'), ctx);

  const xhrCall = (url, body) => new Promise(resolve => {
    const x = new sandbox.XMLHttpRequest();
    x.open('POST', url);
    x.onload = () => resolve({ status: x.status, data: JSON.parse(x.responseText) });
    x.send(JSON.stringify(body));
  });

  await xhrCall('local-api/play/authenticate', {});

  // 1) Local bet above balance ($1,250 > $1,000) shows Aurum modal and returns statusCode 5
  const lowBetRes = await xhrCall('local-api/play/bet', { bets: [{ betAmount: 125000 }] });
  assert.equal(lowBetRes.data.statusCode, 5);
  assert.equal(lowModalCalls.length, 1);
  assert.equal(lowModalCalls[0].balance, 1000);
  assert.equal(lowModalCalls[0].bet, 1250);

  // Hacksaw UI emits dialogShown('error') -> bandit-bridge immediately closes #Dialog and enables UI
  uiChannel.publish('dialogShown', { identifier: 'error' });
  assert.equal(nativeDialog, null, 'duplicate Hacksaw INSUFFICIENT FUNDS dialog should be closed immediately');
  assert.ok(uiPublished.some(e => e.ev === 'closeDialog' && e.data?.uuid === 'err-uuid-1'));
  assert.ok(uiPublished.some(e => e.ev === 'enableUi'));

  // 2) Unrelated error dialog (when low-balance modal was not triggered) must NOT be suppressed
  nativeDialog = {
    id: 'Dialog',
    getAttribute(name) { return name === 'data-dialog-identifier' ? 'error' : name === 'data-dialog-uuid' ? 'other-err' : null; },
  };
  uiPublished.length = 0;
  uiChannel.publish('dialogShown', { identifier: 'error' });
  assert.ok(nativeDialog !== null, 'unrelated Hacksaw error dialog must stay open');
  assert.equal(uiPublished.some(e => e.ev === 'closeDialog'), false);

  // 3) 409 insufficient_balance from server on Buy Bonus also opens Aurum modal and suppresses duplicate dialog
  serverCode = 409;
  nativeDialog = {
    id: 'Dialog',
    getAttribute(name) { return name === 'data-dialog-identifier' ? 'error' : name === 'data-dialog-uuid' ? 'err-uuid-2' : null; },
  };
  const buyRes = await xhrCall('local-api/play/bet', { bets: [{ betAmount: 1000, buyBonus: 'fs_consume' }] }); // $10 * 100 = $1,000 <= $1,000 local, hits server 409 (server balance $500)
  assert.equal(buyRes.data.statusCode, 5);
  assert.equal(lowModalCalls.length, 2);
  assert.equal(lowModalCalls[1].balance, 500);
  assert.equal(lowModalCalls[1].bet, 1000);
  uiChannel.publish('dialogShown', { identifier: 'error' });
  assert.equal(nativeDialog, null);

  // 4) Top-up callback updates header, triggers updateInGameBalance, and re-enables UI
  casinoPublished.length = 0;
  uiPublished.length = 0;
  lowModalCalls[1].onTopup(1500);
  assert.equal(headerSyncs.at(-1).t, 1500);
  assert.ok(casinoPublished.some(e => e.ev === 'updateInGameBalance'));
  assert.ok(uiPublished.some(e => e.ev === 'enableUi'));

  const balReply = await xhrCall('local-api/play/balance', {});
  assert.equal(balReply.data.accountBalance.balance, '150000');

  // 5) Cross-tab balance sync also triggers updateInGameBalance
  casinoPublished.length = 0;
  syncListeners[0]({ tokens: 2100 });
  assert.ok(casinoPublished.some(e => e.ev === 'updateInGameBalance'));
});
