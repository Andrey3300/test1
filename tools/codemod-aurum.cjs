#!/usr/bin/env node
/* Codemod AURUM-блока во всех 21 offline-мостах (ПЛАН_ПОЧИНКИ.md, Блок 0):
   - spin: НЕ бросает при провале синка → O=null (outcome()→null→мост уходит в fixture), warn в консоль;
   - settle/send и topup: НЕ бросают (warn);
   - start/settle: один ретрай только при сетевой ошибке (FAIL==='net');
   - rabbit: добавлен outcome:()=>O + установка O в spin (корень «Network Disconnected»);
   запуск: node tools/codemod-aurum.js   (идемпотентно: повторный запуск = 0 замен) */
'use strict';
const fs = require('fs');

const FILES = [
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

// --- replacement rules: [id, old, new, expectedCount(1=strict,0=optional)] ---
const RULES = [];

// send() + вставка callRetry (ретрай settle при сетевой ошибке)
RULES.push(['send+retry',
  `async function send(id,win){const j=await call('/api/sync/settle',{id,win:toR(win)});if(!j&&LIVE)throw new Error('wallet-sync:'+(FAIL||'?'));return j&&typeof j.balance==='number'?fromR(j.balance):null}`,
  `async function callRetry(path,body){let j=await call(path,body);if(j==null&&FAIL==='net'){await new Promise(r=>setTimeout(r,400));j=await call(path,body)}return j}
async function send(id,win){try{const j=await callRetry('/api/sync/settle',{id,win:toR(win)});if(!j&&LIVE)console.warn('[offline-bridge] settle failed: '+String(FAIL));return j&&typeof j.balance==='number'?fromR(j.balance):null}catch(e){console.warn('[offline-bridge] settle error: '+(e&&e.message||e));return null}}`,
  1]);

// start: ретрай при сетевой ошибке
RULES.push(['start-retry',
  `async start(){const j=await call('/api/sync/start?game='+encodeURIComponent(game));`,
  `async start(){const j=await callRetry('/api/sync/start?game='+encodeURIComponent(game));`,
  1]);

// topup: без throw
RULES.push(['topup-soft',
  `async topup(def){const j=await call('/api/sync/topup',{amount:toR(def)});if(!j&&LIVE)throw new Error('wallet-sync:'+(FAIL||'?'));return j&&typeof j.balance==='number'?fromR(j.balance):null},`,
  `async topup(def){try{const j=await call('/api/sync/topup',{amount:toR(def)});if(!j&&LIVE)console.warn('[offline-bridge] topup failed: '+String(FAIL));return j&&typeof j.balance==='number'?fromR(j.balance):null}catch(e){return null}},`,
  1]);

// spin (без buy): без throw + инвалидация O
RULES.push(['spin-soft',
  `async spin(bet){acc=0;const j=await call('/api/sync/spin',{game,bet:toR(bet)});if(!j&&LIVE)throw new Error('wallet-sync:'+(FAIL||'?'));lastId=j&&j.id!=null?j.id:null;`,
  `async spin(bet){acc=0;let j=null;try{j=await call('/api/sync/spin',{game,bet:toR(bet)})}catch(e){FAIL='net'}if(!j){O=null;if(LIVE)console.warn('[offline-bridge] spin failed: '+String(FAIL));return null}lastId=j&&j.id!=null?j.id:null;`,
  'spinNoBuy']);

// spin (с buy): без throw + инвалидация O
RULES.push(['spinBuy-soft',
  `async spin(bet,buy){acc=0;const j=await call('/api/sync/spin',{game,bet:toR(bet),buy:buy?1:0});if(!j&&LIVE)throw new Error('wallet-sync:'+(FAIL||'?'));lastId=j&&j.id!=null?j.id:null;`,
  `async spin(bet,buy){acc=0;let j=null;try{j=await call('/api/sync/spin',{game,bet:toR(bet),buy:buy?1:0})}catch(e){FAIL='net'}if(!j){O=null;if(LIVE)console.warn('[offline-bridge] spin failed: '+String(FAIL));return null}lastId=j&&j.id!=null?j.id:null;`,
  'spinBuy']);

// rabbit: добавить outcome:()=>O
RULES.push(['rabbit-outcome',
  `return{k:()=>K,async start(){`,
  `return{k:()=>K,outcome:()=>O,async start(){`,
  0]);

// rabbit: spin устанавливает O (как во всех остальных мостах)
RULES.push(['rabbit-O',
  `if(j&&typeof j.k==='number'&&j.k>0)K=j.k;return j&&typeof j.balance==='number'?fromR(j.balance):null},`,
  `if(j&&typeof j.k==='number'&&j.k>0)K=j.k;if(j)O={win:j.win!=null?fromR(j.win):0,fs:!!j.fs};return j&&typeof j.balance==='number'?fromR(j.balance):null},`,
  0]);

function replaceAll(src, oldStr, newStr) {
  let n = 0, i = 0;
  for (;;) {
    const at = src.indexOf(oldStr, i);
    if (at < 0) break;
    n++; i = at + oldStr.length;
  }
  if (!n) return [src, 0];
  return [src.split(oldStr).join(newStr), n];
}

let total = 0, problems = [];
for (const f of FILES) {
  const p = f;
  if (!fs.existsSync(p)) { problems.push(`${f}: FILE MISSING`); continue; }
  let src = fs.readFileSync(p, 'utf8');
  const before = src;
  const report = [];
  let spinHits = 0, spinBuyHits = 0;
  for (const [id, oldStr, newStr, expect] of RULES) {
    if (id === 'spin-soft' || id === 'spinBuy-soft') continue; // обрабатываются ниже сцепкой
    const [ns, n] = replaceAll(src, oldStr, newStr);
    if (typeof expect === 'number' && expect === 1 && n !== 1) problems.push(`${f}: rule ${id} matched ${n} (expected 1)`);
    if (n) { src = ns; report.push(`${id}x${n}`); total += n; }
    else if (expect === 1) { /* уже поймано выше */ }
    else if (expect === 0 && id === 'rabbit-outcome' && !f.includes('07-fortune-rabbit')) { /* ок */ }
    else if (expect === 0 && id === 'rabbit-O' && !f.includes('07-fortune-rabbit')) { /* ок */ }
  }
  // spin: ровно одна из двух форм
  {
    const [ns1, n1] = replaceAll(src, RULES.find(r => r[0] === 'spin-soft')[1], RULES.find(r => r[0] === 'spin-soft')[2]);
    const [ns2, n2] = replaceAll(ns1, RULES.find(r => r[0] === 'spinBuy-soft')[1], RULES.find(r => r[0] === 'spinBuy-soft')[2]);
    spinHits = n1; spinBuyHits = n2; src = ns2;
    if (n1 + n2 !== 1) problems.push(`${f}: spin rules matched ${n1}+${n2} (expected exactly 1 total)`);
    else { report.push(n1 ? 'spin-soft' : 'spinBuy-soft'); total += 1; }
  }
  if (src !== before) { fs.writeFileSync(p, src); console.log(`OK   ${f}  [${report.join(', ')}]`); }
  else console.log(`SKIP ${f} (already patched)`);
}
console.log(`\n replacements total: ${total}`);
if (problems.length) { console.log('PROBLEMS:'); problems.forEach(x => console.log('  ' + x)); process.exitCode = 1; }
