import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MATH21, MATH_ALL } from '../lib/games21.js';
import { labAllConfigs } from '../lib/spin-seeds.js';
import { engine21Spin, engine21Supports } from '../lib/engine21.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Aviator mount preserves the captured client while the root page is a separate local server shell', () => {
  const base = path.join(ROOT, 'games/23-aviator');
  for (const rel of [
    'index.html',
    'demo.js',
    'demo-model.mjs',
    'client.html',
    'README.md',
    'source-README.md',
    'config/app-config-demo.json',
    'main.41c3b83d282727f1.js',
    'runtime.da7dcd113f9ca8e6.js',
    'polyfills.04f7ca256c7fd371.js',
    'styles.229de9c47ff8ec26.css',
    'assets/i18n/en.json',
    'assets/i18n/ru.json',
    'assets/images/canvas/plane/spribe/plane-0.svg',
    'assets/sounds/sprite_audio.mp3',
    'assets/static/avatars/v2/av-72.png'
  ]) {
    assert.equal(fs.existsSync(path.join(base, rel)), true, `Missing Aviator file: ${rel}`);
  }
  assert.match(read('games/23-aviator/client.html'), /<base href="\/">/);
  assert.match(read('games/23-aviator/main.41c3b83d282727f1.js'), /v4\.2\.116-hotfix-3/);
  assert.match(read('games/23-aviator/README.md'), /same 194 file paths/i);
  assert.match(read('games/23-aviator/README.md'), /does not implement it or verify its outputs/i);
  assert.match(read('games/23-aviator/README.md'), /`sim_accounts\.tokens`/);
});

test('Aviator catalog cover fits the full artwork inside its square card', () => {
  const styles = read('site/styles.css');
  assert.match(styles, /\.game-card\[data-card="23-aviator"\] \.card-main\{background:#171018\}/);
  assert.match(styles, /\.game-card\[data-card="23-aviator"\] \.card-main img\{object-fit:contain\}/);
});

test('Aviator is a round-based server model, appears in Math Lab, and stays out of the slot-spin engine', () => {
  const catalog = read('site/catalog.js');
  const api = read('server.js');
  const gamesMeta = read('lib/games21.js');
  const coverSources = JSON.parse(read('site/assets/cover-sources.json'));
  const entry = coverSources.find(row => row.id === '23-aviator');

  assert.match(catalog, /"id": "23-aviator"[\s\S]*?"name": "Aviator"[\s\S]*?"provider": "Spribe"/);
  assert.equal(MATH21.some(game => game.id === '23-aviator'), false);
  assert.equal(MATH_ALL.find(game => game.id === '23-aviator')?.engine, 'crash');
  assert.equal(engine21Supports('23-aviator'), false);
  assert.equal(engine21Spin('23-aviator', () => 0.5, 1).unsupported, true);
  assert.deepEqual(labAllConfigs()['23-aviator'].modes.map(mode => mode.id), [
    'auto_1_5', 'auto_2', 'auto_3', 'auto_5', 'auto_10', 'auto_50',
  ]);
  assert.match(gamesMeta, /AVIATOR23_META/);
  assert.match(api, /AVIATOR_GAME_ID/);
  assert.match(api, /roundBased: g\.engine === 'mines' \|\| g\.engine === 'crash'/);
  assert.match(api, /Aviator uses server-managed crash rounds/);
  assert.match(api, /\/api\/aviator\/round\/start/);
  assert.equal(fs.existsSync(path.join(ROOT, 'site/assets/covers/23-aviator.webp')), true);
  assert.equal(entry?.size?.[0], 600);
  assert.equal(entry?.size?.[1], 400);
  assert.match(entry?.note || '', /not an official game screenshot|no third-party cover/i);
});

test('catalog and direct Aviator launches pass auth context without putting a token in the URL', () => {
  const app = read('site/app.js');
  const demo = read('games/23-aviator/demo.js');

  assert.match(app, /if \(id === '23-aviator'\) return '\/__game\/23-aviator\/index\.html';/);
  assert.match(app, /window\.__AURUM_GAME_CONFIG = \{ token:getToken\(\), site:location\.origin, game:game\.id \}/);
  const gameUrl = app.slice(app.indexOf('function gameUrl'), app.indexOf('// ---- cards / rendering'));
  assert.ok(gameUrl.indexOf("if (id === '23-aviator')") < gameUrl.indexOf('const q = new URLSearchParams'));
  assert.match(demo, /window\.parent\.__AURUM_GAME_CONFIG/);
  assert.match(demo, /localStorage\.getItem\('aurum_token'\)/);
  assert.match(demo, /Authorization: `Bearer \$\{gameContext\.token\}`/);
  assert.match(demo, /fetch\(path/);
});

test('captured interface remains sandboxed and isolated from the site wallet', () => {
  const server = read('server.js');
  const demo = read('games/23-aviator/demo.js');
  const csp = server.slice(server.indexOf('function aviatorClientCsp'), server.indexOf('function aviatorShellCsp'));

  assert.match(demo, /setAttribute\('sandbox', 'allow-scripts allow-pointer-lock'\)/);
  assert.doesNotMatch(demo, /allow-same-origin/);
  const capturedViewer = demo.slice(demo.indexOf("openClientButton.addEventListener('click'"), demo.indexOf("closeClientButton.addEventListener('click', closeClient)"));
  assert.ok(capturedViewer.length > 0);
  assert.doesNotMatch(capturedViewer, /\btoken\b|authorization|aurum_token|AURUM_GAME_CONFIG/i);
  assert.match(server, /headers\['Access-Control-Allow-Origin'\] = '\*'/);
  assert.match(server, /ISOLATED_RESEARCH_GAME_IDS\.has\(id\)/);
  assert.match(csp, /sandbox allow-scripts allow-pointer-lock/);
  assert.match(csp, /connect-src \$\{local\}/);
  assert.match(csp, /default-src 'none'/);
  assert.match(server, /if \(isAviator && rel === 'client\.html'\) headers\['Content-Security-Policy'\] = aviatorClientCsp/);
});

test('captured bundle config is adapted locally; local and captured models make no official-math claim', () => {
  const server = read('server.js');
  const source = read('games/23-aviator/main.41c3b83d282727f1.js');
  const notes = read('games/23-aviator/README.md');
  const shell = read('games/23-aviator/index.html');
  const demoModel = read('games/23-aviator/demo-model.mjs');
  const demo = read('games/23-aviator/demo.js');
  const planeSprite = read('games/23-aviator/assets/images/canvas/plane/spribe/plane-0.svg');

  assert.match(source, /appConfigPath:"https:\/\/app-config\.spribegaming\.com\/aviator\//);
  assert.match(server, /appConfigPath:"https:\/\/app-config\.spribegaming\.com\/aviator\//);
  assert.match(server, /appConfigPath:location\.protocol\+"\/\/"\+location\.host\+"\/__game\/23-aviator\/config\/app-config-demo\.json\?operator="/);
  assert.match(server, /source\.split\(capturedConfigPath\)\.length !== 2/);
  assert.match(notes, /not official, certified, recovered, or verified Spribe\/Aviator odds/i);
  assert.match(notes, /does not read or modify `users\.balance`/);
  assert.match(shell, /C = min\(1000, 0\.97 \/ \(1 − U\)\)/);
  assert.match(shell, /id="plane-sprite"[^>]+plane-0\.svg/);
  assert.match(demo, /planeSprite\.setAttribute\('href'/);
  assert.match(planeSprite, /fill="#E50539"/);
  for (let frame = 0; frame < 4; frame += 1) {
    assert.ok(fs.existsSync(path.join(ROOT, `games/23-aviator/assets/images/canvas/plane/spribe/plane-${frame}.svg`)));
  }
  assert.match(shell, /не официальные, сертифицированные или восстановленные odds, RTP и выплаты Spribe\/Aviator/i);
  assert.match(demoModel, /export function probabilityToReach\(target, edge = DEMO_HOUSE_EDGE\)/);
  assert.match(demoModel, /export function expectedGrossReturn\(bet, target, edge = DEMO_HOUSE_EDGE\)/);
});

test('local shell has its own authenticated same-origin API CSP while the captured view has a sandbox CSP', () => {
  const server = read('server.js');
  const shell = read('games/23-aviator/index.html');
  const demo = read('games/23-aviator/demo.js');
  const shellCsp = server.slice(server.indexOf('function aviatorShellCsp'), server.indexOf('async function serveGameAsset'));

  assert.match(shell, /<script type="module" src="demo\.js"><\/script>/);
  assert.match(shell, /class="mode-banner"[\s\S]*?FUN MODE/);
  assert.match(shell, /ЛОКАЛЬНАЯ ДЕМО/);
  assert.match(shell, /id="slot-action-1"/);
  assert.match(shell, /id="slot-action-2"/);
  assert.match(shell, /id="auto-mode-1"/);
  assert.match(shell, /id="target-1"/);
  assert.match(server, /if \(isAviator && rel === 'index\.html'\) headers\['Content-Security-Policy'\] = aviatorShellCsp\(\)/);
  assert.match(shellCsp, /connect-src 'self'/);
  assert.match(demo, /const API = '\/api\/aviator'/);
  assert.match(demo, /\$\{API\}\/round\/resume/);
  assert.match(demo, /\$\{API\}\/history/);
  assert.match(demo, /\$\{API\}\/round\/cashout/);
  assert.doesNotMatch(shellCsp, /connect-src 'none'/);
});
