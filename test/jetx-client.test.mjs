import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MATH_ALL } from '../lib/games21.js';
import { engine21Spin, engine21Supports } from '../lib/engine21.js';
import { labAllConfigs } from '../lib/spin-seeds.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');

test('JetX appears as a first-party local game with extracted visuals, responsive UI, wallet integration, and explicit model limits', () => {
  const shell = read('games/24-jetx/index.html');
  const styles = read('games/24-jetx/style.css');
  const client = read('games/24-jetx/demo.js');
  const readme = read('games/24-jetx/README.md');
  const catalog = read('site/catalog.js');
  const app = read('site/app.js');
  const cover = fs.readFileSync(path.join(ROOT, 'site/assets/covers/24-jetx.webp'));
  const sources = JSON.parse(read('site/assets/cover-sources.json'));
  const coverRecord = sources.find(row => row.id === '24-jetx');

  assert.match(shell, /id="stake-1"/);
  assert.match(shell, /id="stake-2"/);
  assert.match(shell, /id="auto-mode-1"/);
  assert.match(shell, /id="auto-mode-2"/);
  assert.match(shell, /id="quick-20-1"/);
  assert.match(shell, /id="quick-max-2"/);
  assert.match(shell, /assets\/parachute-one\.webp/);
  assert.match(shell, /assets\/parachute-two\.webp/);
  assert.match(shell, /assets\/parachute-three\.webp/);
  assert.match(shell, /id="recent-crashes"/);
  assert.match(shell, /id="bet-history"/);
  assert.match(shell, /id="round-status"/);
  assert.match(shell, /не официальная математика, сертификация или подтверждённый RTP SmartSoft JetX/i);
  assert.match(shell, /Board\.aspx/);
  assert.match(styles, /@media \(max-width: (?:760|520)px\)/);
  assert.match(styles, /width: min\(1056px, 100%\)/);
  assert.match(styles, /height: clamp\(330px, 57\.6vh, 510px\)/);
  assert.match(styles, /url\("assets\/bg\.webp"\) center 24% \/ 744px auto no-repeat/);
  assert.match(styles, /width: min\(410px, calc\(100% - 8px\)\)/);
  assert.match(styles, /margin: -198px auto 8px/);
  assert.match(styles, /\.board-vignette::before[\s\S]*width: min\(744px, 100%\)/);
  assert.match(styles, /background-size: 100% auto/);
  assert.doesNotMatch(styles, /background-size: auto 100vh|blur\(20px\)|background-position: center 92%/);
  assert.match(client, /const API = '\/api\/jetx'/);
  assert.match(client, /`\$\{API\}\/round\/\$\{joining \? 'join' : 'start'\}`/);
  assert.match(client, /joining \? 'join' : 'start'/);
  assert.match(client, /\/round\/cashout/);
  assert.match(client, /\/round\/cancel/);
  assert.match(client, /slot\.action\.disabled = Boolean\(activeRound\)/);
  assert.match(client, /slot\.autoButton\.addEventListener\('change'/);
  assert.match(client, /target-increase-\$\{slot\.number\}/);
  assert.doesNotMatch(client, /manualButton|slot-math/);
  assert.match(client, /__AURUM_SYNC_HEADER/);
  assert.match(client, /requestId/);
  assert.doesNotMatch(client, /https?:\/\//i);
  assert.match(readme, /original game server is not in the archive[\s\S]*Board\.aspx/i);
  assert.match(readme, /three parachutist sprites[\s\S]*rotate:90[\s\S]*No ready-made complete parachute image/i);
  assert.match(readme, /96\.5%[\s\S]*not original, verified, audited or certified JetX/i);
  assert.match(catalog, /"id": "24-jetx"[\s\S]*?"name": "JetX"[\s\S]*?"provider": "SmartSoft"/);
  assert.match(app, /if \(id === '24-jetx'\) return '\/__game\/24-jetx\/index\.html';/);
  assert.ok(coverRecord);
  assert.equal(coverRecord.bytes, cover.length);
  assert.equal(coverRecord.sha256, crypto.createHash('sha256').update(cover).digest('hex'));
  for (const asset of ['banner.webp', 'bg.webp', 'plane.webp', 'jetx-logo.svg', 'parachute-one.webp', 'parachute-two.webp', 'parachute-three.webp']) {
    assert.ok(fs.statSync(path.join(ROOT, 'games/24-jetx/assets', asset)).size > 0);
  }
});

test('JetX is server-math-only and uses the crash RTP Lab modes', () => {
  const meta = MATH_ALL.find(game => game.id === '24-jetx');
  assert.equal(meta.provider, 'SmartSoft');
  assert.equal(meta.engine, 'crash');
  assert.equal(meta.rtpPub, null);
  assert.match(meta.specials, /96\.5%/);
  assert.match(meta.source, /Board\.aspx/);
  assert.equal(engine21Supports('24-jetx'), false);
  assert.equal(engine21Spin('24-jetx', () => 0.5, 1).unsupported, true);
  assert.deepEqual(labAllConfigs()['24-jetx'].modes.map(mode => mode.target), [1.5, 2, 3, 5, 10, 25, 50, 100]);
});
