/* Серверный тест-приёмка (ПЛАН_ПОЧИНКИ.md, Блоки 1–3): на каждой из21 игры —
   ≥100 спинов с инвариантами баланса, натуральный fs (по prescan-нонсам), покупка
   фичи (buy>0 → forceFs, списание, feature=1 в БД) и сверка settle.
   Запуск: node tools/test-sync-100.mjs   (сервер должен быть поднят на 8870) */
import { DatabaseSync } from 'node:sqlite';
import { engine21Spin } from '../lib/engine21.js';
import { fairRng } from '../lib/engines.js';

const SITE = process.env.SITE || 'http://127.0.0.1:8870';
const GAMES = [
  '01-fortune-tiger','02-hot-hot-fruit','03-gates-olympus-1000','04-gates-olympus',
  '05-sugar-rush-1000','06-big-bass-splash','07-fortune-rabbit-ka','08-gates-super-scatter',
  '09-sweet-bonanza-1000','10-big-bass-bonanza','11-book-of-dead','12-zeus-vs-hades',
  '13-walking-dead-2','14-fortune-ox','15-wild-bounty-showdown','16-shining-crown',
  '17-le-bandit','18-lucky-streak-3','19-crown-coins','20-book-of-the-fallen','21-cash-eruption',
];
const MIN_SPINS = 100, FS_CAP = 1200, BET = 2;
const ONLY = process.argv[2] ? new Set(process.argv[2].split(',')) : null;
const r2 = x => Math.round(x * 100) / 100;
const fail = msg => { throw new Error(msg); };

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function api(path, body, token, method = 'POST') {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(SITE + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: method === 'POST' ? JSON.stringify(body || {}) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 429 && attempt < 4) { await sleep(15000); continue; } // клиентский ретрай при rate-limit
    return { status: res.status, data };
  }
}

const username = 't100_' + Date.now().toString(36);
const reg = await api('/api/auth/register', { username, password: 'secret1' });
if (!reg.data.token) fail('register failed: ' + JSON.stringify(reg.data));
const token = reg.data.token;
const db = new DatabaseSync(new URL('../data/casino.db', import.meta.url), { readOnly: true });
const user = db.prepare('SELECT id, server_seed, client_seed, nonce FROM users WHERE username = ?').get(username);
if (!user) fail('user not found in db');
const freshNonce = () => db.prepare('SELECT nonce FROM users WHERE id = ?').get(user.id).nonce;

// prescan: первый нонс с fs после текущего (тот же поток, что и сервер)
function findFsNonce(gameId, fromNonce, cap = FS_CAP) {
  for (let n = fromNonce + 1; n <= fromNonce + cap; n++) {
    try {
      const r = engine21Spin(gameId, fairRng(user.server_seed, user.client_seed, n), BET);
      if (r.fs) return n;
    } catch { /* skip */ }
  }
  return null;
}

const rows = [];
let globalFails = 0;

for (const gameId of GAMES) {
  if (ONLY && !ONLY.has(gameId)) continue;
  const issues = [];
  let spins = 0, fsNatural = false, buyInfo = null, lastBalance = null, sumWin = 0, sumBet = 0;

  const st = await api('/api/sync/start?game=' + gameId, null, token, 'GET');
  if (st.status !== 200) { rows.push([gameId, 'START-FAIL ' + st.status, '', '', '', 'FAIL']); globalFails++; continue; }
  lastBalance = r2(Number(st.data.balance));

  const startNonce = freshNonce();
  const target = findFsNonce(gameId, startNonce);
  // доводим до натурального fs, только если он близко (≤200); иначе хватает MIN_SPINS,
  // фриспины гарантирует отдельный тест покупки.
  const plan = target && (target - startNonce) <= 200 ? (target - startNonce) : MIN_SPINS;
  const todo = Math.max(MIN_SPINS, Math.min(plan, 200));

  for (let i = 0; i < todo; i++) {
    const before = lastBalance;
    const sp = await api('/api/sync/spin', { game: gameId, bet: BET }, token);
    await sleep(170);
    if (sp.status !== 200) { issues.push(`spin#${i} http ${sp.status} ${JSON.stringify(sp.data).slice(0, 80)}`); break; }
    const d = sp.data;
    spins++;
    sumBet += BET; sumWin += Number(d.win) || 0;
    const expect = r2(before - BET + (Number(d.win) || 0));
    if (Math.abs(expect - Number(d.balance)) > 0.011) issues.push(`balance#${i}: ${before} - ${BET} + ${d.win} = ${expect} != ${d.balance}`);
    lastBalance = r2(Number(d.balance));
    // протокол3.1: rounds нормализован
    if (!Array.isArray(d.rounds) || !d.rounds.length) issues.push(`rounds#${i} missing`);
    else {
      const rr = d.rounds[0];
      if (!Array.isArray(rr.wins) || !rr.scatter || typeof rr.win !== 'number') issues.push(`rounds#${i} shape bad`);
      if (Array.isArray(rr.grid) && !rr.grid.length) issues.push(`rounds#${i} empty grid`);
    }
    if (d.fs) {
      fsNatural = true;
      const last = db.prepare('SELECT feature, bet, win FROM sim_spins WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(user.id);
      if (!last || last.feature !== 1) issues.push(`fs spin not flagged feature=1 (${JSON.stringify(last)})`);
      const isRespin = d.result?.fs?.feature === 'respin';
      const isExact = !!d.result?.exactSim; // sim21: точный сим считает бонус целиком, без пошаговых раундов
      if (!isRespin && !isExact && d.rounds.length < 2) issues.push(`fs spin has no fs rounds (${d.rounds.length})`);
      if (isRespin && !(Number(d.result?.featureWin) > 0)) issues.push('respin fs without featureWin');
      if (isExact && !(Number(d.result?.fs?.win) >= 0)) issues.push('exact fs without win field');
    }
  }

  // покупка фичи: списание + принудительный бонус + feature=1
  if (!issues.length) {
    const before = lastBalance;
    const buyBet = 1;
    const sp = await api('/api/sync/spin', { game: gameId, bet: buyBet, buy: 1 }, token);
    await sleep(170);
    if (sp.status !== 200) issues.push(`buy http ${sp.status}`);
    else {
      const d = sp.data;
      if (d.error) issues.push('buy error: ' + d.error);
      if (!d.fs) issues.push('buy: fs not granted');
      if (d.buy !== true) issues.push('buy flag missing');
      const expect = r2(before - buyBet + (Number(d.win) || 0));
      if (Math.abs(expect - Number(d.balance)) > 0.011) issues.push(`buy balance: ${expect} != ${d.balance}`);
      if (!Array.isArray(d.rounds) || !d.rounds.length) issues.push('buy: no rounds');
      else if (!d.result?.exactSim && d.rounds.length < 2) issues.push(`buy: no fs rounds (${d.rounds?.length})`);
      else if (!d.result?.exactSim && !d.rounds.some(r => r.mode === 'fs')) issues.push('buy: no mode=fs round');
      lastBalance = r2(Number(d.balance));
      sumBet += buyBet; sumWin += Number(d.win) || 0; spins++;
      const last = db.prepare('SELECT feature FROM sim_spins WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(user.id);
      if (!last || last.feature !== 1) issues.push('buy: feature!=1 in db');
      buyInfo = `fs win=${d.win} rounds=${d.rounds.length}`;
      // settle со «неправильным» win → сервер отвечает авторитетным числом
      const stl = await api('/api/sync/settle', { id: d.id, win: 999999 }, token);
      if (stl.status !== 200 || Math.abs(Number(stl.data.win) - Number(d.win)) > 0.011)
        issues.push(`settle verify: ${JSON.stringify(stl.data).slice(0, 100)}`);
    }
  }

  // финальная сверка баланса со стартом игры
  const st2 = await api('/api/sync/start?game=' + gameId, null, token, 'GET');
  if (Math.abs(Number(st2.data.balance) - lastBalance) > 0.011)
    issues.push(`final balance drift: start=${st2.data.balance} vs last=${lastBalance}`);

  const ok = issues.length === 0;
  if (!ok) globalFails++;
  rows.push([
    gameId,
    String(spins),
    fsNatural ? 'fs:да' : 'fs:нет',
    buyInfo || 'buy:FAIL',
    `RTP=${sumBet ? Math.round(sumWin / sumBet * 100) : 0}%`,
    ok ? 'OK' : 'FAIL: ' + issues.slice(0, 2).join(' | '),
  ]);
}

console.log('\n=== СЕРВЕРНЫЙ ТЕСТ ≥100 СПИНОВ (21 игра) ===');
console.log(['игра', 'спинов', 'натуральн.', 'покупка', 'итог', 'статус'].join('\t'));
for (const r of rows) console.log(r.join('\t'));
console.log(globalFails ? `\nFAIL: ${globalFails}` : '\nВСЁ OK');
process.exit(globalFails ? 1 : 0);
