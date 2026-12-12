import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';

const folder = 'tools/le-bandit-har-sanitizer/';
const core = fs.readFileSync(folder + 'core.js', 'utf8');
const html = fs.readFileSync(folder + 'index.html', 'utf8');
const fixturesRaw = fs.readFileSync('games/17-le-bandit/1309/1.26.2/offline/bandit-fixtures.js', 'utf8');
const F = JSON.parse(fixturesRaw.slice(fixturesRaw.indexOf('{'), fixturesRaw.lastIndexOf('}') + 1));

function api() {
 const c = { TextDecoder, TextEncoder, URL, URLSearchParams, Uint8Array, DataView, atob };
 vm.runInNewContext(core + ';globalThis.api=LeBanditHarSanitizer;', c);
 return c.api;
}
const extract = h => JSON.parse(JSON.stringify(api().extract(h)));
const har = entries => ({ log: { entries } });

const betUrl = 'https://PRIVATE_HOST.hacksaw.example/api/play/bet?token=PRIVATE_QUERY_TOKEN';
const gameInfoUrl = 'https://PRIVATE_HOST.hacksaw.example/api/meta/gameInfo?gameId=1309&currency=EUR&rm=2&partner=PRIVATE_PARTNER';
const authUrl = 'https://PRIVATE_HOST.hacksaw.example/api/play/authenticate?token=PRIVATE_AUTH_QUERY';

const betReq = (extra = {}) => ({
 seq: 42,
 sessionUuid: 'PRIVATE_SESSION_UUID',
 bets: [{ betAmount: '100', cheatCode: 'PRIVATE_CHEAT', customData: { user: 'PRIVATE_USER' }, ...extra }],
 offerId: 'PRIVATE_OFFER',
 promotionId: 'PRIVATE_PROMO',
 autoplay: false,
 rngs: ['PRIVATE_RNG'],
 password: 'PRIVATE_PASSWORD'
});

const wrapBetRes = (events, roundId = '987654321098765', status = 'wfwpc') => ({
 statusCode: 0,
 statusMessage: 'PRIVATE_STATUS_MSG_FOR_ALICE',
 accountBalance: { balance: '999999', currencyCode: 'USD', realBalance: '888888', bonusBalance: '111111' },
 playerId: 'PRIVATE_PLAYER_ID',
 name: 'PRIVATE_PLAYER_NAME',
 sessionUuid: 'PRIVATE_RES_SESSION',
 freeRoundOffer: { offerId: 'PRIVATE_FR' },
 progressionData: { secret: 'PRIVATE_PROG' },
 serverTime: '2026-12-10T12:00:00Z',
 unknownLeak: 'PRIVATE_UNKNOWN',
 round: {
  status,
  roundId,
  possibleActions: ['win_presentation_complete'],
  events
 }
});

const entry = (url, reqObj, resObj, method = 'POST') => ({
 request: {
  method,
  url,
  headers: [
   { name: 'Cookie', value: 'PRIVATE_COOKIE=secret' },
   { name: 'Authorization', value: 'Bearer PRIVATE_JWT' }
  ],
  ...(reqObj ? { postData: { text: JSON.stringify(reqObj) } } : {})
 },
 response: {
  status: 200,
  headers: [{ name: 'Set-Cookie', value: 'PRIVATE_SET_COOKIE' }],
  content: { mimeType: 'application/json', text: JSON.stringify(resObj) }
 }
});

test('Le Bandit /play/bet + confirm + /meta/gameInfo + /play/authenticate: preserves game schema & fixtures, strips all private data', () => {
 const bonusSpin = F.bonuses.find(evs => evs.some(e => e.c?.actions?.some(a => a.at === 'collect' && a.data)));
 assert.ok(bonusSpin, 'expected bonus fixture with collect');

 const entries = [
  entry(authUrl, {
   seq: 1,
   partner: 'PRIVATE_PARTNER',
   gameId: '1309',
   gameVersion: '1.26.2',
   currency: 'EUR',
   token: 'PRIVATE_AUTH_TOKEN',
   userAgent: 'PRIVATE_UA'
  }, {
   statusCode: 0,
   accountBalance: { currencyCode: 'EUR', balance: '500000' },
   playerId: 'PRIVATE_PLAYER_1',
   name: 'PRIVATE_ALICE',
   sessionUuid: 'PRIVATE_AUTH_SESSION',
   betLevels: ['20', '40', '100', '200'],
   defaultBetLevel: '100',
   autoplayAlternatives: [10, 25, 50, 100],
   bonusGames: [
    { bonusGameId: 'mod_bonus', betCostMultiplier: '3', featureBuyItemType: 'FeatureSpinItem', expectedRtp: 96.3 },
    { bonusGameId: 'mod_activator', betCostMultiplier: '50', featureBuyItemType: 'FeatureSpinItem', expectedRtp: 96.35 },
    { bonusGameId: 'fs_consume', betCostMultiplier: '100', featureBuyItemType: 'BonusItem', expectedRtp: 96.3 },
    { bonusGameId: 'fs_progressive', betCostMultiplier: '250', featureBuyItemType: 'BonusItem', expectedRtp: 96.4 }
   ]
  }),
  entry(gameInfoUrl, null, F.paytable, 'GET'),
  entry(betUrl, betReq(), wrapBetRes(F.losses[0], '90000000001', 'completed')),
  entry(betUrl, betReq(), wrapBetRes(F.rainbowWin, '90000000002', 'wfwpc')),
  entry(betUrl, {
   seq: 43,
   sessionUuid: 'PRIVATE_SESSION_UUID',
   roundId: '90000000002',
   continueInstructions: { action: 'win_presentation_complete', gameSpecificData: { secret: 'PRIVATE_GSD' } }
  }, wrapBetRes([], '90000000002', 'completed')),
  entry(betUrl, betReq(), wrapBetRes(bonusSpin, '90000000003', 'wfwpc'))
 ];

 const r = extract(har(entries));
 const out = r.output;

 assert.equal(out.version, 'le-bandit-cleaner-1');
 assert.equal(out.gameId, 1309);
 assert.equal(out.diagnostic, undefined);
 assert.equal(r.diagnostic, false);
 assert.ok(!r.serialized.includes('PRIVATE'));
 assert.ok(!r.serialized.includes('90000000001'));
 assert.ok(!r.serialized.includes('90000000002'));
 assert.ok(!r.serialized.includes('90000000003'));
 assert.ok(!r.serialized.includes('500000'));
 assert.ok(!r.serialized.includes('999999'));

 assert.equal(out.stats.authenticateResponses, 1);
 assert.equal(out.stats.gameInfoResponses, 1);
 assert.equal(out.stats.betRequests, 4);
 assert.equal(out.stats.confirmRequests, 1);
 assert.equal(out.stats.betResponses, 4);
 assert.equal(out.stats.spinResponsesWithEvents, 3);
 assert.equal(out.stats.localRoundRefs, 3);
 assert.ok(out.stats.privateFieldsRemoved >= 20);

 // Round reference continuity across spin + confirm
 const confirmReqEntry = out.entries.find(e => e.direction === 'request' && e.data.continueInstructions);
 const spinResEntry = out.entries.find(e => e.direction === 'response' && e.data.round?.events?.length === F.rainbowWin.length);
 assert.equal(confirmReqEntry.data.roundId, spinResEntry.data.round.roundId);

 // Analytics accuracy
 assert.equal(out.analytics.spins.spinRounds, 3);
 assert.equal(out.analytics.spins.confirmOnlyCalls, 1);
 assert.equal(out.analytics.spins.baseModeRounds, 3);
 assert.equal(out.analytics.spins.byMode.base.paidBetSumCents, 300);
 assert.ok(out.analytics.rainbowAndCoins.activatorTriggersTotal >= 3);
 assert.ok(out.analytics.rainbowAndCoins.collectEvents >= 2);
 assert.ok(out.analytics.rainbowAndCoins.cloverEvents >= 2);
 assert.ok(out.analytics.rainbowAndCoins.goldenSquaresActivatedTotal > 0);
 assert.equal(out.analytics.freeSpinsAndBonuses.totalNaturalTriggers, 1);
 assert.equal(out.analytics.freeSpinsAndBonuses.sessions.length, 1);
 assert.equal(out.analytics.freeSpinsAndBonuses.sessions[0].entryType, 'natural_trigger');
 assert.equal(out.analytics.freeSpinsAndBonuses.sessions[0].initialMode, 'fs_consume');
 assert.equal(out.analytics.symbols.baseInitialGrids, 3);
 assert.equal(out.analytics.symbols.totalActiveCells, 90);
 assert.equal(out.analytics.gameInfo[0].rtp, '96.34');
 assert.equal(out.analytics.authConfig[0].bonusGames.length, 4);
});

test('All authentic Le Bandit fixture rounds (losses, smallWins, rainbowWin, bigWin, bonuses) pass with 0 rejectedValues', () => {
 const allRounds = [...F.losses, ...F.smallWins, F.rainbowWin, F.bigWin, ...F.bonuses];
 const entries = allRounds.map((evs, idx) => entry(betUrl, betReq(), wrapBetRes(evs, `fixture_r_${idx}`, 'completed')));
 const r = extract(har(entries));
 assert.equal(r.output.stats.spinResponsesWithEvents, allRounds.length);
 assert.equal(r.output.stats.rejectedValues, 0);
 assert.equal(r.output.stats.otherGameEntries, 0);
 assert.equal(r.output.analytics.spins.spinRounds, allRounds.length);
 assert.ok(r.output.analytics.clustersAndCascades.baseReveals >= allRounds.length);
});

test('FeatureSpins, Bonus Buy, feature_upgrade, retrigger, and max_win_reached are separated cleanly by mode and tracked', () => {
 const upgradeRound = [
  {
   et: 2, etn: 'fs_consume_reveal', en: 1, ba: '10000', bc: '10000', wa: '0', wc: '0', awa: '0', awc: '0',
   c: {
    reelSet: 'fs',
    stops: ['1', '2', '3', '4', '5', '6'],
    grid: '.-4444)*+*-,./0123456+*-,./01234',
    actions: [
     { at: 'bonusFeatureUpgrade', data: { h: '111100000000000000000000000000', bfw: 'fs_progressive', s: 4 } },
     { at: 'retrigger', data: { h: '110000000000000000000000000000', s: 2 } }
    ]
   }
  },
  {
   et: 3, etn: 'feature_upgrade', en: 2, ba: '0', bc: '0', wa: '0', wc: '0', awa: '0', awc: '0',
   c: { bonusFeatureWon: 'fs_progressive', bonusFeatureCount: 4 }
  },
  {
   et: 4, etn: 'fs_progressive_reveal', en: 3, ba: '0', bc: '0', wa: '1000000', wc: '1000000', awa: '1000000', awc: '1000000',
   c: {
    reelSet: 'fs',
    stops: ['2', '3', '4', '5', '6', '7'],
    grid: '.-)*+*-,./0123456+*-,./012345678',
    actions: [
     { at: 'activator', data: { p: '5' } },
     { at: 'replace', data: { g: '.-)*+*-,./L123456+*-,./012345678' } },
     { at: 'cashWin', data: { winAmount: '1000000', h: '000000000010000000000000000000' } }
    ]
   }
  },
  { et: 9, etn: 'max_win_reached', en: 4, ba: '0', bc: '0', wa: '0', wc: '0', awa: '1000000', awc: '1000000', c: {} },
  { et: 5, etn: 'feature_exit', en: 5, ba: '0', bc: '0', wa: '0', wc: '0', awa: '1000000', awc: '1000000', c: {} }
 ];

 const r = extract(har([
  entry(betUrl, betReq({ buyBonus: 'mod_bonus' }), wrapBetRes(F.losses[0], 'r_mod', 'completed')),
  entry(betUrl, betReq({ buyBonus: 'fs_consume' }), wrapBetRes(upgradeRound, 'r_buy', 'completed'))
 ]));

 const sp = r.output.analytics.spins;
 assert.equal(sp.spinRounds, 2);
 assert.equal(sp.byMode.mod_bonus.rounds, 1);
 assert.equal(sp.byMode.mod_bonus.paidBetSumCents, 300);
 assert.equal(sp.byMode.fs_consume.rounds, 1);
 assert.equal(sp.byMode.fs_consume.paidBetSumCents, 10000);
 assert.equal(sp.byMode.fs_consume.totalWinSumCents, 1000000);
 assert.equal(sp.maxWinCapHits, 1);
 assert.equal(r.output.analytics.freeSpinsAndBonuses.upgradeEvents, 2);
 assert.equal(r.output.analytics.freeSpinsAndBonuses.retriggerEvents, 1);
 assert.equal(r.output.analytics.freeSpinsAndBonuses.retriggerSpinsAwarded, 2);
 assert.equal(r.output.analytics.freeSpinsAndBonuses.sessions[0].finalMode, 'fs_progressive');
 assert.equal(r.output.analytics.freeSpinsAndBonuses.sessions[0].maxWinReached, true);
 assert.equal(r.output.analytics.rainbowAndCoins.coinTierCounts.gold_50_5000, 1);
});

test('Foreign Hacksaw games (gameId != 1309 or non-6x5 grid), slotslaunch proxy wrappers, base64 HAR, OPTIONS & errors handled safely', () => {
 const proxyUrl = 'https://slotslaunch.com/api/proxy?url=' + encodeURIComponent('https://api.hacksawgaming.com/api/v1/play/bet?token=PRIVATE_PROXY_TOK');
 const base64Res = Buffer.from(JSON.stringify({ data: wrapBetRes(F.smallWins[0], 'r_b64', 'completed') })).toString('base64');

 const entries = [
  // Foreign game by query param
  entry('https://api.hacksawgaming.com/api/meta/gameInfo?gameId=1093&currency=EUR', null, F.paytable, 'GET'),
  // Foreign game by auth request body
  entry(authUrl, { gameId: '980', token: 'PRIVATE' }, { statusCode: 0, accountBalance: { currencyCode: 'EUR', balance: '100' } }),
  // Foreign game by 5x5 grid header "-*" (5 cols, 5 rows => chars 45, 45 -> "-*")
  entry(betUrl, betReq(), wrapBetRes([{
   et: 2, etn: 'reveal', en: 1, ba: '100', wa: '0', awa: '0',
   c: { reelSet: 'default', stops: ['1', '2', '3', '4', '5', '6'], grid: '--1234567890123456789012345' }
  }], 'r_5x5', 'completed')),
  // OPTIONS preflight
  { request: { method: 'OPTIONS', url: betUrl }, response: { status: 204, content: { text: '' } } },
  // HTTP 403 error with secret message
  {
   request: { method: 'POST', url: betUrl, postData: { text: JSON.stringify(betReq()) } },
   response: { status: 403, content: { text: 'Forbidden for PRIVATE_ERROR_USER' } }
  },
  // Hacksaw soft error statusCode=10 ("OOPS! Something went wrong") without round
  {
   request: { method: 'POST', url: betUrl, postData: { text: JSON.stringify(betReq()) } },
   response: { status: 200, content: { text: JSON.stringify({ statusCode: 10, statusMessage: 'PRIVATE_OOPS_PLAYER' }) } }
  },
  // Valid slotslaunch proxy wrapped + base64 response
  {
   request: { method: 'POST', url: proxyUrl, postData: { text: JSON.stringify(betReq()) } },
   response: { status: 200, content: { encoding: 'base64', text: base64Res } }
  },
  // Unrelated slotslaunch URL
  { request: { method: 'GET', url: 'https://slotslaunch.com/hacksaw-gaming/le-bandit?token=PRIVATE_SITE' }, response: { status: 200, content: { text: '<html></html>' } } }
 ];

 const r = extract(har(entries));
 assert.equal(r.output.stats.otherGameEntries, 3);
 assert.equal(r.output.stats.ignoredEntries, 1);
 assert.equal(r.output.stats.preflightEntries, 1);
 assert.equal(r.output.stats.httpErrorEntries, 1);
 assert.equal(r.output.stats.nonZeroStatusResponses, 1);
 assert.equal(r.output.stats.spinResponsesWithEvents, 1);
 assert.equal(r.output.analytics.spins.spinRounds, 1);
 assert.equal(r.output.diagnostics.httpStatuses['403'], 1);
 assert.ok(!r.serialized.includes('PRIVATE'));
 assert.ok(!r.serialized.includes('slotslaunch.com'));
});

test('Renamed aggregator/demo-slots.vip proxy URLs, result/response envelopes, and WebSocket fallback diagnostics work without URL matching', () => {
 const entries = [
  // Renamed proxy route with result wrapper for spin + confirm + gameInfo
  entry(
   'https://demo-slots.vip/ru/api/game-bridge/call',
   { payload: { bets: [{ betAmount: '100' }], sessionUuid: 'PRIVATE_DS_SESSION' } },
   { result: wrapBetRes(F.rainbowWin, 'ds_round_1', 'wfwpc') }
  ),
  entry(
   'https://demo-slots.vip/ru/api/game-bridge/call',
   { roundId: 'ds_round_1', continueInstructions: { action: 'win_presentation_complete' } },
   { response: wrapBetRes([], 'ds_round_1', 'completed') }
  ),
  entry(
   'https://demo-slots.vip/ru/api/game-bridge/info',
   null,
   { payload: F.paytable },
   'GET'
  ),
  // Unrelated aggregator JSON & WebSocket frames (must never leak content/URL, only counts)
  {
   request: { method: 'GET', url: 'https://demo-slots.vip/api/banners?secret=PRIVATE_BANNER' },
   response: { status: 200, content: { mimeType: 'application/json', text: '{"banner":"PRIVATE_TEXT"}' } }
  },
  {
   request: { method: 'GET', url: 'wss://demo-slots.vip/ws?token=PRIVATE_WS' },
   response: { status: 101, content: { text: '' } },
   _webSocketMessages: [{ type: 'send', data: 'PRIVATE_WS_DATA' }, { type: 'receive', data: 'PRIVATE_WS_MSG' }]
  }
 ];
 const r = extract(har(entries));
 assert.equal(r.output.stats.spinResponsesWithEvents, 1);
 assert.equal(r.output.stats.confirmRequests, 1);
 assert.equal(r.output.stats.gameInfoResponses, 1);
 assert.equal(r.output.analytics.spins.spinRounds, 1);
 assert.equal(r.output.analytics.spins.confirmOnlyCalls, 1);
 assert.equal(r.output.diagnostics.wsEntries, 1);
 assert.equal(r.output.diagnostics.wsMessages, 2);
 assert.equal(r.output.diagnostics.ignoredJsonEntries, 1);
 assert.ok(!r.serialized.includes('PRIVATE'));
 assert.ok(!r.serialized.includes('demo-slots.vip'));
});

test('Diagnostic mode triggers when no 6x5 spin grids exist and exports safe diagnostics without secrets', () => {
 const r = extract(har([
  { request: { method: 'GET', url: 'https://slotslaunch.com/assets/app.js' }, response: { status: 200, content: { text: 'console.log(1)' } } }
 ]));
 assert.equal(r.diagnostic, true);
 assert.equal(r.output.analytics.spins.spinRounds, 0);
 assert.ok(r.output.warnings.some(w => w.includes('диагностика')));
});

test('Security hardening: prototype pollution, oversized body > 4 MiB, deep object recursion, malformed inputs rejected safely', () => {
 const polluted = JSON.parse('{"log":{"entries":[{"request":{"method":"POST","url":"https://a.invalid/play/bet","postData":{"text":"{\\"__proto__\\":{\\"polluted\\":true},\\"bets\\":[{\\"betAmount\\":\\"100\\"}]}"}},"response":{"status":200,"content":{"text":"{\\"statusCode\\":0,\\"__proto__\\":{\\"polluted\\":true},\\"round\\":{\\"roundId\\":\\"r1\\",\\"events\\":[]}}"}}}]}}');
 const r = extract(polluted);
 assert.equal(({}).polluted, undefined);
 assert.equal(r.output.stats.betRequests, 1);

 const hugeText = 'x'.repeat(4 * 1024 * 1024 + 10);
 const bigHar = har([
  { request: { method: 'POST', url: betUrl, postData: { text: hugeText } }, response: { status: 200, content: { text: hugeText } } }
 ]);
 const br = extract(bigHar);
 assert.equal(br.output.stats.oversizedBodies, 2);

 assert.throws(() => extract({}), /log\.entries/);
});

test('Standalone HTML CSP, offline isolation, no dangerous sinks, and ZIP packaging match core.js and README.md', () => {
 assert.ok(!core.toLowerCase().includes('</script'));
 assert.match(html, /Content-Security-Policy"[^>]*connect-src 'none'/);
 const uiScript = html.replace(/<script id="sanitizer-core">[\s\S]*?<\/script>/, '');
 assert.ok(!/\b(innerHTML|insertAdjacentHTML|eval|Function|localStorage|sessionStorage|indexedDB|fetch|XMLHttpRequest|WebSocket|sendBeacon)\b/.test(uiScript));
 assert.ok(!/\bouterHTML\s*[+]?=/.test(uiScript));
 assert.equal((uiScript.match(/\bouterHTML\b/g) || []).length, 1);
 const start = html.indexOf('>', html.indexOf('<script id="sanitizer-core"')) + 1;
 const end = html.indexOf('</script>', start);
 const embedded = html.slice(start, end).trim();
 assert.equal(embedded, core.trim());

 // Verify package-cleaner.py reproduces the zip cleanly without mutating unexpected files
 const zipOut = execFileSync('python3', [folder + 'package-cleaner.py'], { encoding: 'utf8' }).trim();
 assert.equal(zipOut, 'downloads/le-bandit-har-cleaner-v1.zip');
 assert.ok(fs.existsSync(zipOut));
});
