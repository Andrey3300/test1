import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Aviator research mount has the supplied client assets and a separate local entry page', () => {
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
  assert.match(read('games/23-aviator/README.md'), /does not implement that service/i);
});

test('Aviator appears in the catalog/API as client-only; the local demo stays outside the modeled math engine', () => {
  const catalog = read('site/catalog.js');
  const api = read('server.js');
  const app = read('site/app.js');
  const games21 = read('lib/games21.js');
  const coverSources = JSON.parse(read('site/assets/cover-sources.json'));
  const entry = coverSources.find(row => row.id === '23-aviator');

  assert.match(catalog, /"id": "23-aviator"[\s\S]*?"name": "Aviator"[\s\S]*?"provider": "Spribe"/);
  assert.match(app, /'23-aviator'/);
  assert.match(api, /CLIENT_ONLY_GAMES/);
  assert.match(api, /clientOnly: true/);
  assert.match(api, /\.\.\.CLIENT_ONLY_GAMES/);
  assert.doesNotMatch(games21, /23-aviator/);
  assert.equal(fs.existsSync(path.join(ROOT, 'site/assets/covers/23-aviator.webp')), true);
  assert.equal(entry?.size?.[0], 600);
  assert.equal(entry?.size?.[1], 400);
  assert.match(entry?.note || '', /not an official game screenshot|no third-party cover/i);
});

test('Aviator client launch does not pass the AURUM token and is isolated from site storage/network', () => {
  const app = read('site/app.js');
  const server = read('server.js');
  const shell = read('games/23-aviator/index.html');
  const demo = read('games/23-aviator/demo.js');
  const csp = server.slice(server.indexOf('function aviatorClientCsp'), server.indexOf('async function serveGameAsset'));

  assert.match(app, /if \(id === '23-aviator'\) return '\/__game\/23-aviator\/index\.html';/);
  assert.match(app, /if \(game\.id === '23-aviator'\)[\s\S]*?delete window\.__AURUM_GAME_CONFIG/);
  assert.match(demo, /setAttribute\('sandbox', 'allow-scripts allow-pointer-lock'\)/);
  assert.doesNotMatch(demo, /allow-same-origin/);
  assert.match(demo, /offline-research-placeholder/);
  assert.match(server, /headers\['Access-Control-Allow-Origin'\] = '\*'/);
  assert.match(server, /CLIENT_ONLY_GAME_IDS\.has\(id\)/);
  assert.match(csp, /sandbox allow-scripts allow-pointer-lock/);
  assert.match(csp, /connect-src \$\{local\}/);
  assert.match(csp, /default-src 'none'/);
});

test('captured bundle serves its config locally and the project makes no claim about Aviator outcomes or RTP', () => {
  const server = read('server.js');
  const source = read('games/23-aviator/main.41c3b83d282727f1.js');
  const notes = read('games/23-aviator/README.md');
  const shell = read('games/23-aviator/index.html');

  assert.match(source, /appConfigPath:"https:\/\/app-config\.spribegaming\.com\/aviator\//);
  assert.match(server, /appConfigPath:"https:\/\/app-config\.spribegaming\.com\/aviator\//);
  assert.match(server, /appConfigPath:location\.protocol\+"\/\/"\+location\.host\+"\/__game\/23-aviator\/config\/app-config-demo\.json\?operator="/);
  assert.match(server, /source\.split\(capturedConfigPath\)\.length !== 2/);
  const demoModel = read('games/23-aviator/demo-model.mjs');
  assert.match(notes, /full-screen, game-style demo instead of a research landing page/i);
  assert.match(notes, /not recovered, verified, or official Spribe\/Aviator math/i);
  assert.match(shell, /нет сервера, который генерирует crash-точки, историю и чужие ставки/i);
  assert.match(demoModel, /export function probabilityToReach\(target, edge = DEMO_HOUSE_EDGE\)/);
  assert.match(demoModel, /export function expectedGrossReturn\(bet, target, edge = DEMO_HOUSE_EDGE\)/);
});

test('playable Aviator demo is local-only and its research page CSP denies all connections', () => {
  const server = read('server.js');
  const shell = read('games/23-aviator/index.html');
  const demo = read('games/23-aviator/demo.js');

  assert.match(shell, /<script type="module" src="demo\.js"><\/script>/);
  assert.match(shell, /class="mode-banner"[\s\S]*?FUN MODE/);
  assert.match(shell, /ЛОКАЛЬНАЯ ДЕМО/);
  assert.match(shell, /id="slot-action-1"/);
  assert.match(shell, /id="slot-action-2"/);
  assert.match(shell, /id="auto-mode-1"/);
  assert.match(shell, /id="target-1"/);
  assert.match(server, /function aviatorResearchCsp\(\)[\s\S]*?connect-src 'none'/);
  assert.match(server, /if \(isAviator && rel === 'index\.html'\) headers\['Content-Security-Policy'\] = aviatorResearchCsp\(\)/);
  assert.doesNotMatch(demo, /\bfetch\s*\(|\bnew\s+WebSocket\b|XMLHttpRequest/);
});
