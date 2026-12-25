import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { DatabaseSync } from 'node:sqlite';
import { ensureMinesSchema, minesCashout, minesConfig, minesOddsForRequest, minesPickRound, minesResumeRound, minesStartRound } from '../lib/mines-wallet22.js';
import { minesNextWinList, minesGiftMilestones, minesInitialGiftSpot, minesSimSpin } from '../lib/mines22.js';
import { engine21Spin, mulberry32 } from '../lib/engine21.js';
import { ensureSpinSeedSchema, labAllConfigs, listLabRuns, runLabSimulation, verifySpinBySeed } from '../lib/spin-seeds.js';

const ROOT = path.resolve(import.meta.dirname, '..');

function decodeUuid(u) {
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const HEX = '0123456789abcdef';
  if (u.length !== 22 && u.length !== 23) return u;
  if (u.length === 22) {
    let out = u.slice(0, 2);
    for (let i = 2; i < 22; i += 2) {
      const lhs = B64.indexOf(u[i]);
      const rhs = B64.indexOf(u[i + 1]);
      out += HEX[lhs >> 2] + HEX[((lhs & 3) << 2) | (rhs >> 4)] + HEX[rhs & 15];
    }
    return [out.slice(0, 8), out.slice(8, 12), out.slice(12, 16), out.slice(16, 20), out.slice(20)].join('-');
  }
  let out = u.slice(0, 5);
  for (let i = 5; i < 23; i += 2) {
    const lhs = B64.indexOf(u[i]);
    const rhs = B64.indexOf(u[i + 1]);
    out += HEX[lhs >> 2] + HEX[((lhs & 3) << 2) | (rhs >> 4)] + HEX[rhs & 15];
  }
  return [out.slice(0, 8), out.slice(8, 12), out.slice(12, 16), out.slice(16, 20), out.slice(20)].join('-');
}

test('22-mines bundle assets, cover, catalog, and language pack are complete', () => {
  const base = path.join(ROOT, 'games/22-mines');
  for (const rel of [
    'index.html',
    'Language/common_en.json',
    'offline/mines-host.js',
    'offline/sfs2x-shim.js',
    'offline/rules-1.png',
    'offline/rules-2.png',
    'offline/rules-3.png',
    'offline/rules-4.png',
    'offline/rules-5.png',
    'offline/rules-6.png',
    'offline/rules-7.png',
    '27009/index.html',
    '27009/style-mobile.25fc5.css',
    '27009/favicon.8de18.ico',
    '27009/main.46d87.js',
    '27009/config.9b852e6.js',
    '27009/cocos2d-js-min.0f413.js',
    '27009/src/settings.1c769.js',
    '27009/src/assets/script/libs/plugins/jszip.min.fe1e4.js',
    '27009/assets/resources/import/0d/0dfa6c8cc.65e58.json',
    'globalresource/ts/message/common.zip',
    'globalresource/broadcast_portrait.zip'
  ]) {
    assert.equal(fs.existsSync(path.join(base, rel)), true, `Missing required file: ${rel}`);
  }

  const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const page of [1, 2, 3, 4, 5, 6, 7]) {
    const image = fs.readFileSync(path.join(base, `offline/rules-${page}.png`));
    assert.deepEqual(image.subarray(0, 8), PNG_SIGNATURE, `Invalid paytable page image: ${page}`);
  }

  for (const id of [99003, 99012, 99013, 99014, 99017, 99018, 99019, 99020, 99021, 99022, 99023, 99024]) {
    const mp3Path = path.join(base, `globalresource/audio/common/${id}.mp3`);
    assert.equal(fs.existsSync(mp3Path), true, `Missing common audio: ${id}.mp3`);
    assert.ok(fs.statSync(mp3Path).size > 512, `Empty common audio: ${id}.mp3`);
  }

  // Verify JSZip + loaderHandler.2e6fe.js decompression works identically to runtime on both zip bundles
  const jszipCode = fs.readFileSync(path.join(base, '27009/src/assets/script/libs/plugins/jszip.min.fe1e4.js'), 'utf8');
  const loaderCode = fs.readFileSync(path.join(base, '27009/src/assets/script/libs/plugins/loaderHandler.2e6fe.js'), 'utf8');
  let registered = null;
  const loaderSandbox = {
    console,
    Object,
    Array,
    String,
    Error,
    JSON,
    Uint8Array,
    Uint16Array,
    Uint32Array,
    ArrayBuffer,
    Buffer,
    XMLHttpRequest: function () {},
    cc: {
      assetManager: {
        downloader: {
          register(map) { registered = map; }
        }
      }
    }
  };
  loaderSandbox.window = loaderSandbox;
  loaderSandbox.self = loaderSandbox;
  vm.runInNewContext(jszipCode, loaderSandbox);
  vm.runInNewContext(loaderCode, loaderSandbox);
  assert.equal(typeof loaderSandbox.JSZip, 'function');
  assert.equal(typeof loaderSandbox.decompression, 'function');
  assert.equal(typeof registered['.zip'], 'function');

  const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const [zipRel, expectedNames] of [
    ['globalresource/ts/message/common.zip', ['Image_Tooltip', 'btn_bet_0']],
    ['globalresource/broadcast_portrait.zip', ['broadcast_001', 'broadcast_003_00', 'broadcast_003_01', 'broadcast_003_02', 'broadcast_003_03', 'broadcast_003_04']]
  ]) {
    const raw = fs.readFileSync(path.join(base, zipRel));
    const ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
    const deployed = loaderSandbox.decompression(ab);
    for (const key of expectedNames) {
      assert.ok(deployed[key], `Missing ${key} in ${zipRel}`);
      assert.equal(deployed[key].name, key);
      assert.equal(deployed[key].imageType, 'png');
      const pngBytes = Buffer.from(deployed[key].imageData, 'base64');
      assert.deepEqual(pngBytes.subarray(0, 8), PNG_MAGIC, `Invalid PNG header for ${key} in ${zipRel}`);
    }
  }

  const lang = JSON.parse(fs.readFileSync(path.join(base, 'Language/common_en.json'), 'utf8'));
  for (const code of ['1004', '1005', '1006', '1078', '1093', '1094', '1106', '1108', '1109', '1141', '2001', '2002', '9998', '9999']) {
    assert.equal(typeof lang[code], 'string', `Missing LanguagePackCode ${code}`);
    assert.ok(lang[code].length > 0, `Empty LanguagePackCode ${code}`);
  }
  assert.ok(lang['9999'].includes('{0}'), '9999 must preserve {0} placeholder');

  const assetsRoot = path.join(base, '27009/assets');
  for (const [bundle, ver] of [['internal', 'd0832'], ['main', 'ac273'], ['resources', 'd7db5']]) {
    const cfg = JSON.parse(fs.readFileSync(path.join(assetsRoot, bundle, `config.${ver}.json`), 'utf8'));
    for (const [kind, arr] of Object.entries(cfg.versions || {})) {
      const folder = kind === 'import' ? 'import' : 'native';
      for (let i = 0; i < arr.length; i += 2) {
        const rawUuid = typeof arr[i] === 'number' ? cfg.uuids[arr[i]] : arr[i];
        const uuid = decodeUuid(rawUuid);
        const hash = arr[i + 1];
        const dir = path.join(assetsRoot, bundle, folder, uuid.slice(0, 2));
        const files = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
        assert.equal(
          files.some(f => f.startsWith(`${uuid}.${hash}.`)),
          true,
          `Missing ${bundle}/${folder} asset ${uuid}.${hash}`
        );
      }
    }
  }

  assert.equal(fs.existsSync(path.join(ROOT, 'site/assets/covers/22-mines.webp')), true);
  const catalogSrc = fs.readFileSync(path.join(ROOT, 'site/catalog.js'), 'utf8');
  assert.ok(catalogSrc.includes('"id": "22-mines"'));
  const coverSources = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/assets/cover-sources.json'), 'utf8'));
  assert.equal(coverSources.some(e => e.id === '22-mines' && e.path === 'assets/covers/22-mines.webp'), true);
});

test('22-mines uses exact survival probabilities and the supplied initial gift-spot table', () => {
  assert.equal(minesInitialGiftSpot(0, 1), 6);
  assert.equal(minesInitialGiftSpot(1, 1), 11);
  assert.equal(minesInitialGiftSpot(2, 1), 17);
  assert.equal(minesInitialGiftSpot(3, 1), 24);
  assert.equal(minesInitialGiftSpot(0, 8), 1);
  assert.equal(minesInitialGiftSpot(1, 15), 1);
  assert.deepEqual(minesNextWinList(0, 4).slice(0, 2), [1.73, 3.46]);
  assert.deepEqual(minesGiftMilestones(0, 4).map(x => x.step), [2, 3, 4, 5]);

  const one = minesSimSpin(mulberry32(43122), 1, { fieldIndex: 1, bombCount: 3, cashoutAfter: 2 });
  const two = engine21Spin('22-mines', mulberry32(43122), 1, { fieldIndex: 1, bombCount: 3, cashoutAfter: 2 });
  assert.equal(one.totalWin, two.totalWin);
  assert.equal(one.modelGrade, 'approx');
  assert.match(one.modelAssumptions, /not recovered original-game odds, payouts, or RTP/);
});

test('22-mines admin Lab config, simulation, persistence, and seed replay include strategy settings', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE sim_spins (id INTEGER PRIMARY KEY, game_id TEXT, bet REAL, win REAL);`);
  ensureSpinSeedSchema(db);
  const config = labAllConfigs()['22-mines'];
  assert.deepEqual(config.boardSizes, [3, 4, 5, 6]);
  assert.deepEqual(config.bombLimits, [8, 15, 24, 35]);
  assert.ok(config.bets.includes(1));

  const sim = runLabSimulation(db, 1, {
    gameId: '22-mines', spins: 250, bet: 1, mode: 'normal', seed: 'mines-lab-seed',
    fieldIndex: 0, bombCount: 1, cashoutAfter: 8,
  });
  assert.equal(sim.engine21, true);
  assert.equal(sim.engine, 'mines');
  assert.equal(sim.rtpPub, null);
  assert.deepEqual(sim.options, { fieldIndex: 0, bombCount: 1, cashoutAfter: 8 });
  assert.equal(Object.values(sim.buckets).reduce((sum, count) => sum + count, 0), 250);
  const notable = sim.notableSpins[0];
  assert.match(notable.seed, /:m0:1:8$/);
  const replay = verifySpinBySeed(db, { gameId: '22-mines', seed: notable.seed, bet: 1, mode: 'normal' });
  assert.equal(replay.totalWin, notable.win);
  assert.equal(replay.gameId, '22-mines');
  assert.deepEqual(listLabRuns(db, 1)[0].options, sim.options);
  db.close();
});

test('22-mines host API + SmartFox2X shim delegates round outcomes and payouts to the server', async () => {
  const hostCode = fs.readFileSync(path.join(ROOT, 'games/22-mines/offline/mines-host.js'), 'utf8');
  const shimCode = fs.readFileSync(path.join(ROOT, 'games/22-mines/offline/sfs2x-shim.js'), 'utf8');
  const sfsCode = fs.readFileSync(path.join(ROOT, 'games/22-mines/27009/src/assets/script/libs/plugins/sfs2x-api-1.7.17.min.6b9c7.js'), 'utf8');

  const headerSyncs = [];
  const lowBalanceCalls = [];
  const helpNodes = [];
  let balanceSyncCb = null;
  let closeHelpFired = false;

  const apiDb = new DatabaseSync(':memory:');
  apiDb.exec(`
    CREATE TABLE sim_accounts (user_id INTEGER PRIMARY KEY, tokens REAL NOT NULL, nonce INTEGER NOT NULL DEFAULT 0);
    INSERT INTO sim_accounts (user_id, tokens, nonce) VALUES (1, 25, 0);
    CREATE TABLE games (id TEXT PRIMARY KEY, plays INTEGER NOT NULL DEFAULT 0, enabled INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE sim_spins (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, game_id TEXT, bet REAL, win REAL,
      nonce INTEGER, feature INTEGER, model_grade TEXT, result_json TEXT, created_at INTEGER
    );
  `);
  ensureMinesSchema(apiDb);
  const apiUser = { id: 1, server_seed: 'server-seed-test', client_seed: 'client-seed-test', seed_hash: 'test-hash' };
  const apiCalls = [];
  const apiResponse = (data, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => data });

  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    Promise,
    Object,
    Array,
    String,
    Number,
    Boolean,
    Error,
    TypeError,
    Math,
    Date,
    JSON,
    RegExp,
    Uint8Array,
    Uint32Array,
    ArrayBuffer,
    DataView,
    URLSearchParams,
    AbortController,
    WebSocket: function () {},
    location: { origin: 'http://127.0.0.1:8899', search: '?__game=22-mines', reload() {} },
    navigator: { userAgent: 'Mozilla/5.0' },
    document: {
      getElementById() { return null; },
      querySelector() { return null; },
      createElement() {
        const node = {
          id: '',
          innerHTML: '',
          parentNode: null,
          addEventListener() {},
          removeChild(c) { c.parentNode = null; }
        };
        return node;
      },
      body: {
        appendChild(el) {
          el.parentNode = this;
          helpNodes.push(el);
        },
        removeChild(el) {
          el.parentNode = null;
        }
      }
    },
    __AURUM_GAME_CONFIG: { token: 'tok-test', site: 'http://127.0.0.1:8899', game: '22-mines' },
    __AURUM_SYNC_HEADER(v) { headerSyncs.push(v); },
    __AURUM_ON_BALANCE_SYNC(cb) { balanceSyncCb = cb; },
    __AURUM_SHOW_LOW_BALANCE(opts) { lowBalanceCalls.push(opts); },
    fetch: async (url, init = {}) => {
      const route = String(url).replace(/^https?:\/\/[^/]+/, '');
      const payload = init.body ? JSON.parse(init.body) : {};
      apiCalls.push({ route, method: init.method || 'GET', payload, headers: init.headers || {} });
      try {
        if (route === '/api/sim/account') {
          const acc = apiDb.prepare('SELECT * FROM sim_accounts WHERE user_id = 1').get();
          return apiResponse({ tokens: acc.tokens, nonce: acc.nonce, seedHash: apiUser.seed_hash, clientSeed: apiUser.client_seed });
        }
        if (route === '/api/mines/config') return apiResponse(minesConfig());
        if (route === '/api/mines/round/resume') return apiResponse(minesResumeRound(apiDb, apiUser));
        if (route === '/api/mines/odds') return apiResponse(minesOddsForRequest(payload));
        if (route === '/api/mines/round/start') return apiResponse(minesStartRound(apiDb, apiUser, payload));
        if (route === '/api/mines/round/pick') return apiResponse(minesPickRound(apiDb, apiUser, payload));
        if (route === '/api/mines/round/cashout') return apiResponse(minesCashout(apiDb, apiUser, payload));
        return apiResponse({ error: 'not_found', message: 'Unexpected fetch: ' + route }, 404);
      } catch (err) {
        const acc = apiDb.prepare('SELECT tokens FROM sim_accounts WHERE user_id = 1').get();
        return apiResponse({
          error: err.code || 'mines',
          code: err.code || 'MINES_ERROR',
          message: err.message,
          ...(err.balance != null ? { balance: err.balance } : {}),
          ...(err.tokens != null ? { tokens: err.tokens } : {}),
          ...(err.balanceCents != null ? { balanceCents: err.balanceCents } : {}),
          ...(acc ? { balanceCents: Math.round(acc.tokens * 100) } : {}),
        }, err.status || 500);
      }
    }
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;

  vm.runInNewContext(hostCode, sandbox);
  vm.runInNewContext(shimCode, sandbox);
  vm.runInNewContext(sfsCode, sandbox);

  assert.equal(sandbox.gameSetting.cdnResUrl, 'http://127.0.0.1:8899/__game/22-mines/27009/');
  assert.equal(sandbox.gameSetting.moneyRatio, 100);
  assert.equal(sandbox.gameSetting.showPointPrefix, '$');

  let apiLoaded = false;
  sandbox.apiLoadComplete = () => { apiLoaded = true; };
  await new Promise(r => setTimeout(r, 10));
  assert.equal(apiLoaded, true);

  // Help modal open/close
  sandbox.onClickCloseHelp = () => { closeHelpFired = true; };
  sandbox.openHelp({ bet: '$1.00' });
  assert.equal(helpNodes.length, 1);
  assert.match(helpNodes[0].innerHTML, /PAYTABLE/);
  for (const page of [1, 2, 3, 4, 5, 6, 7]) {
    assert.ok(helpNodes[0].innerHTML.includes(`offline/rules-${page}.png`), `Missing paytable page ${page}`);
  }
  assert.doesNotMatch(hostCode, /96\.50%|(?:5|15|50|250)× Total Bet/, 'Help must not include unsupported RTP or gift payout claims');
  assert.ok(/funds are insufficient/i.test(hostCode), 'Help should include the newly supplied Auto Game rule');
  assert.ok(/Comparison Table rows 13 through 35/i.test(hostCode), 'Help should include the full gift-box comparison table');
  assert.ok(/malfunction-invalidates-round notice/i.test(hostCode), 'Help should include the final validity notice');
  sandbox.closeHelp();
  assert.equal(closeHelpFired, true);

  // Connect + Login + Init
  const sfs = new sandbox.SFS2X.SmartFox({ host: 'offline.mines.local', port: 443, zone: 'FCGame', useSSL: true });
  const events = [];
  const waitForCmd = (cmd) => new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Timeout waiting for ${cmd}`)), 2000);
    const check = (ev) => {
      if (ev.cmd === cmd) {
        clearTimeout(t);
        sfs.removeEventListener(sandbox.SFS2X.SFSEvent.EXTENSION_RESPONSE, check);
        resolve(ev.params);
      }
    };
    sfs.addEventListener(sandbox.SFS2X.SFSEvent.EXTENSION_RESPONSE, check);
  });

  await new Promise((resolve) => {
    sfs.addEventListener(sandbox.SFS2X.SFSEvent.CONNECTION, (e) => {
      assert.equal(e.success, true);
      resolve();
    });
    sfs.connect();
  });

  sfs.addEventListener(sandbox.SFS2X.SFSEvent.EXTENSION_RESPONSE, (e) => events.push(e.cmd));
  const initPromise = waitForCmd('EV_SC_GAME_INIT');
  await new Promise((resolve) => {
    sfs.addEventListener(sandbox.SFS2X.SFSEvent.LOGIN, () => resolve());
    const p = new sandbox.SFS2X.SFSObject();
    p.putUtfString('gameId', '27009');
    p.putUtfString('token', 'tok-test');
    sfs.send(new sandbox.SFS2X.LoginRequest('aurum_player', '', p, 'FCGame'));
  });
  const initParams = await initPromise;
  const initBody = JSON.parse(initParams.get('body'));
  assert.equal(initBody.userPoint, 2500);
  assert.deepEqual(initBody.probData.fieldSize, [3, 4, 5, 6]);
  assert.deepEqual(initBody.probData.bombCountUpperLimit, [8, 15, 24, 35]);

  // Request NEXT_WIN for 4x4 with 3 bombs
  const nwPromise = waitForCmd('EV_SC_MINESWEEPER_NEXT_WIN');
  const nwReq = new sandbox.SFS2X.SFSObject();
  nwReq.putInt('fieldIndex', 1);
  nwReq.putInt('bombCount', 3);
  sfs.send(new sandbox.SFS2X.ExtensionRequest('EV_CS_MINESWEEPER_NEXT_WIN', nwReq, sfs.lastJoinedRoom));
  const nwBody = JSON.parse((await nwPromise).get('body'));
  assert.equal(nwBody.nextWinList.length, 13);
  assert.equal(nwBody.jpLevelIndex.length, 4);
  assert.ok(nwBody.jpLevelIndex[0] < nwBody.jpLevelIndex[1] && nwBody.jpLevelIndex[2] < nwBody.jpLevelIndex[3]);

  // Manual play until safe pick + cashout OR bomb end (up to 10 rounds)
  let currentBalance = 2500;
  let sawSafeCashout = false;
  let sawBomb = false;
  for (let attempt = 0; attempt < 15 && (!sawSafeCashout || !sawBomb); attempt++) {
    const bet = 100;
    const betOkP = waitForCmd('EV_SC_MINESWEEPER_BET_SUCCESS');
    const betReq = new sandbox.SFS2X.SFSObject();
    betReq.putLong('totalBet', bet);
    betReq.putInt('fieldIndex', 0); // 3x3
    betReq.putInt('bombCount', 4);  // 4 bombs / 5 safe
    betReq.putSFSArray('autoPicture', new sandbox.SFS2X.SFSArray());
    sfs.send(new sandbox.SFS2X.ExtensionRequest('EV_CS_MINESWEEPER_BET', betReq, sfs.lastJoinedRoom));
    const betRes = await betOkP;
    assert.equal(betRes.get('status'), 0);
    currentBalance -= bet;

    const spinP = waitForCmd('EV_SC_MINESWEEPER_RESULT');
    const spinReq = new sandbox.SFS2X.SFSObject();
    spinReq.putInt('colIndex', 0);
    spinReq.putInt('rowIndex', 0);
    sfs.send(new sandbox.SFS2X.ExtensionRequest('EV_CS_MINESWEEPER_SPIN', spinReq, sfs.lastJoinedRoom));
    const res1 = JSON.parse((await spinP).get('body'));
    assert.ok(res1.currentStep >= 0, 'currentStep must never be negative');

    if (res1.isEnd) {
      sawBomb = true;
      assert.equal(res1.boardWin, 0);
      assert.equal(res1.picture[0][0], 3);
      assert.equal(res1.userPoint, currentBalance);
    } else {
      assert.ok(res1.boardWin > 0);
      assert.ok([4, 5, 6, 7, 8].includes(res1.picture[0][0]), 'First safe mid-round pick must be FLAG (8) or GIFT (4..7)');
      const cashP = waitForCmd('EV_SC_MINESWEEPER_RESULT');
      sfs.send(new sandbox.SFS2X.ExtensionRequest('EV_CS_MINESWEEPER_CASH_OUT', new sandbox.SFS2X.SFSObject(), sfs.lastJoinedRoom));
      const cashRes = JSON.parse((await cashP).get('body'));
      assert.equal(cashRes.isEnd, true);
      assert.equal(cashRes.userPoint, res1.userPoint + res1.boardWin);
      assert.equal(cashRes.picture.flat().filter(v => v === 2).length, 4, 'Cash out must reveal all 4 unhit bombs as BOMB_NOT_STEPPED (2)');
      currentBalance = cashRes.userPoint;
      sawSafeCashout = true;
    }
  }
  assert.equal(sawSafeCashout && sawBomb, true, 'Must exercise both safe cashout and bomb reveal');

  // Multi-step moving FLAG (8 -> 1 -> 8) + bomb reveal (no leftover flags) + full-clear verification on 3x3 / 1 bomb
  let sawMovingFlagAndEnd = false;
  let sawFullClear = false;
  for (let roundTry = 0; roundTry < 20 && (!sawMovingFlagAndEnd || !sawFullClear); roundTry++) {
    const betOkP = waitForCmd('EV_SC_MINESWEEPER_BET_SUCCESS');
    const betReq = new sandbox.SFS2X.SFSObject();
    betReq.putLong('totalBet', 100);
    betReq.putInt('fieldIndex', 0); // 3x3
    betReq.putInt('bombCount', 1);  // 1 bomb / 8 safe
    betReq.putSFSArray('autoPicture', new sandbox.SFS2X.SFSArray());
    sfs.send(new sandbox.SFS2X.ExtensionRequest('EV_CS_MINESWEEPER_BET', betReq, sfs.lastJoinedRoom));
    await betOkP;
    currentBalance -= 100;

    let prevPick = null;
    let prevWasFlag = false;
    let ended = false;
    let lastRes = null;
    for (let c = 0; c < 3 && !ended; c++) {
      for (let r = 0; r < 3 && !ended; r++) {
        const sp = waitForCmd('EV_SC_MINESWEEPER_RESULT');
        const sr = new sandbox.SFS2X.SFSObject();
        sr.putInt('colIndex', c);
        sr.putInt('rowIndex', r);
        sfs.send(new sandbox.SFS2X.ExtensionRequest('EV_CS_MINESWEEPER_SPIN', sr, sfs.lastJoinedRoom));
        lastRes = JSON.parse((await sp).get('body'));

        if (!lastRes.isEnd) {
          const curVal = lastRes.picture[c][r];
          assert.ok([4, 5, 6, 7, 8].includes(curVal), 'Mid-round clicked tile must be FLAG (8) or GIFT');
          assert.ok(lastRes.picture.flat().filter(v => v === 8).length <= 1, 'At most one active FLAG mid-round');
          if (prevPick && prevWasFlag) {
            assert.equal(lastRes.picture[prevPick[0]][prevPick[1]], 1, 'Previous FLAG tile must revert to STEPPED (1)');
            if (curVal === 8) sawMovingFlagAndEnd = true;
          }
          prevPick = [c, r];
          prevWasFlag = curVal === 8;
        } else {
          ended = true;
          if (lastRes.boardWin === 0) {
            assert.equal(lastRes.picture[c][r], 3, 'Clicked bomb must be BOMB_STEPPED (3)');
            assert.equal(lastRes.picture.flat().filter(v => v === 8).length, 0, 'No FLAG must remain after bomb hit');
            if (prevPick && prevWasFlag) {
              assert.equal(lastRes.picture[prevPick[0]][prevPick[1]], 1, 'Previous FLAG must revert to STEPPED (1) on bomb hit');
            }
          } else {
            sawFullClear = true;
            assert.equal(lastRes.picture.flat().filter(v => v === 8).length, 0, 'Full clear uses STEPPED (1) on final tile so client places only the final flag');
            assert.equal(lastRes.picture.flat().filter(v => v === 2).length, 1, 'Full clear reveals remaining bomb as BOMB_NOT_STEPPED (2)');
            currentBalance += lastRes.boardWin;
            if (lastRes.jackpotList.length) {
              for (const jp of lastRes.jackpotList) {
                if (!jp.isDisplay) currentBalance += jp.totalWin;
              }
            }
          }
        }
        // Account for any freshly won gift mid-round
        for (const jp of lastRes.jackpotList || []) {
          if (!jp.isDisplay && !lastRes.isEnd) currentBalance += jp.totalWin;
          if (!jp.isDisplay && lastRes.isEnd && lastRes.boardWin === 0) currentBalance += jp.totalWin;
        }
      }
    }
    assert.equal(lastRes.userPoint, currentBalance);
  }
  assert.equal(sawMovingFlagAndEnd, true, 'Must verify moving FLAG (8 -> 1 -> 8)');
  assert.equal(sawFullClear, true, 'Must verify full-clear board end');

  // Auto mode round
  const autoArr = new sandbox.SFS2X.SFSArray();
  for (let c = 0; c < 3; c++) {
    const col = new sandbox.SFS2X.SFSArray();
    for (let r = 0; r < 3; r++) col.addInt(c === 0 && r === 0 ? 1 : 0);
    autoArr.addSFSArray(col);
  }
  const autoBetP = waitForCmd('EV_SC_MINESWEEPER_BET_SUCCESS');
  const autoBetReq = new sandbox.SFS2X.SFSObject();
  autoBetReq.putLong('totalBet', 100);
  autoBetReq.putInt('fieldIndex', 0);
  autoBetReq.putInt('bombCount', 1);
  autoBetReq.putSFSArray('autoPicture', autoArr);
  sfs.send(new sandbox.SFS2X.ExtensionRequest('EV_CS_MINESWEEPER_BET', autoBetReq, sfs.lastJoinedRoom));
  await autoBetP;
  currentBalance -= 100;

  const autoSpinP = waitForCmd('EV_SC_MINESWEEPER_RESULT');
  const autoSpinReq = new sandbox.SFS2X.SFSObject();
  autoSpinReq.putInt('colIndex', 0);
  autoSpinReq.putInt('rowIndex', 0);
  sfs.send(new sandbox.SFS2X.ExtensionRequest('EV_CS_MINESWEEPER_SPIN', autoSpinReq, sfs.lastJoinedRoom));
  const autoRes = JSON.parse((await autoSpinP).get('body'));
  assert.equal(autoRes.isEnd, true);
  currentBalance += autoRes.boardWin + autoRes.jackPotTotalWin;
  assert.equal(autoRes.userPoint, currentBalance);

  // Low-balance + topup + SetPointsResult flow
  const errP = waitForCmd('EV_SC_ERROR_NOTIFY');
  const bigBetReq = new sandbox.SFS2X.SFSObject();
  bigBetReq.putLong('totalBet', 10000);
  bigBetReq.putInt('fieldIndex', 0);
  bigBetReq.putInt('bombCount', 1);
  bigBetReq.putSFSArray('autoPicture', new sandbox.SFS2X.SFSArray());
  sfs.send(new sandbox.SFS2X.ExtensionRequest('EV_CS_MINESWEEPER_BET', bigBetReq, sfs.lastJoinedRoom));
  const errParams = await errP;
  assert.equal(errParams.get('errorCode'), 20102);
  assert.equal(lowBalanceCalls.length, 1);

  const spP = waitForCmd('SetPointsResult');
  lowBalanceCalls[0].onTopup(500);
  const spParams = await spP;
  assert.equal(spParams.get('Status'), 0);
  assert.equal(spParams.get('UserPoint'), 50000);
  assert.ok(spParams.get('TIS') > 0);
  assert.ok(headerSyncs.length > 0);
  assert.equal(typeof balanceSyncCb, 'function');
  assert.ok(apiCalls.some(call => call.route === '/api/mines/round/start'));
  assert.ok(apiCalls.some(call => call.route === '/api/mines/round/pick'));
  assert.ok(apiCalls.some(call => call.route === '/api/mines/round/cashout'));
  assert.ok(apiCalls.filter(call => call.route === '/api/mines/round/pick' || call.route === '/api/mines/round/cashout')
    .every(call => Number.isSafeInteger(call.payload.roundId) && call.payload.roundId > 0), 'Round actions must be tied to the server round ID');
  assert.ok(apiCalls.every(call => call.headers.Authorization === 'Bearer tok-test'), 'Every Mines API call must use the signed-in session');
  assert.doesNotMatch(shimCode, /Math\.random|function randInt|function createRound|bombGrid|maybeGiftTier/, 'Browser shim must not generate Mines outcomes or payouts');
  assert.ok(apiDb.prepare("SELECT COUNT(*) c FROM sim_spins WHERE game_id = '22-mines'").get().c > 0);
  apiDb.close();
});

test('22-mines is wired cleanly into server.js EXTRA_GAMES, site/app.js, and has zero external CDN URLs', () => {
  const srv = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
  assert.ok(srv.includes("id: '22-mines'"));
  assert.ok(srv.includes('...MATH_ALL.map(g => g.id)'));
  assert.ok(srv.includes("const EXTRA_GAMES = ["));
  assert.ok(srv.includes("id: '22-mines'"));
  assert.ok(srv.includes('MATH_ALL.filter(g => enabled.has(g.id))'));
  assert.ok(srv.includes("const AVIATOR_GAME_ID = AVIATOR23_ID"));
  assert.ok(srv.includes("p.startsWith('/api/aviator/')"));
  assert.ok(srv.includes('ROUND_BASED_GAME'));
  const simulatorJs = fs.readFileSync(path.join(ROOT, 'site/simulator.js'), 'utf8');
  assert.ok(simulatorJs.includes('game.roundBased || game.engine===\'mines\''), 'Single-spin simulator must route Mines to the round-based client');
  const appJs = fs.readFileSync(path.join(ROOT, 'site/app.js'), 'utf8');
  assert.ok(appJs.includes("'22-mines'"));
  const index27 = fs.readFileSync(path.join(ROOT, 'games/22-mines/27009/index.html'), 'utf8');
  assert.ok(!/fcg666|fachaigaming/i.test(index27));
  const jszipPos = index27.indexOf('jszip.min.fe1e4.js');
  const mainPos = index27.indexOf('main.46d87.js');
  assert.ok(jszipPos > 0 && mainPos > jszipPos, 'jszip.min.fe1e4.js must be loaded before main.46d87.js');
});
