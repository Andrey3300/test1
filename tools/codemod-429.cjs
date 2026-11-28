#!/usr/bin/env node
/* Codemod-2 (Блок 0.2): ретрай при 429 (1 c) для start/settle и для spin (без ретрая
   при сетевой ошибке — защита от двойного списания). Запуск: node tools/codemod-429.cjs */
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
const RULES = [
  ['retry-def',
   `async function callRetry(path,body){let j=await call(path,body);if(j==null&&FAIL==='net'){await new Promise(r=>setTimeout(r,400));j=await call(path,body)}return j}`,
   `async function callRetry(path,body,retryNet=true){let j=await call(path,body);if(j==null&&((retryNet&&FAIL==='net')||FAIL===429)){await new Promise(r=>setTimeout(r,FAIL===429?1000:400));j=await call(path,body)}return j}`,
   1],
  ['spin-retry429',
   `try{j=await call('/api/sync/spin',{game,bet:toR(bet)})}catch(e){FAIL='net'}`,
   `try{j=await callRetry('/api/sync/spin',{game,bet:toR(bet)},false)}catch(e){FAIL='net'}`,
   'either'],
  ['spinBuy-retry429',
   `try{j=await call('/api/sync/spin',{game,bet:toR(bet),buy:buy?1:0})}catch(e){FAIL='net'}`,
   `try{j=await callRetry('/api/sync/spin',{game,bet:toR(bet),buy:buy?1:0},false)}catch(e){FAIL='net'}`,
   'either'],
];
let problems = [];
for (const f of FILES) {
  let src = fs.readFileSync(f, 'utf8');
  const before = src;
  const done = [];
  let spinN = 0;
  for (const [id, o, n, expect] of RULES) {
    if (id.endsWith('retry429')) continue;
    const c = src.split(o).length - 1;
    if (c !== expect) problems.push(`${f}: ${id} matched ${c}, expected ${expect}`);
    if (c) { src = src.split(o).join(n); done.push(id); }
  }
  for (const id of ['spin-retry429', 'spinBuy-retry429']) {
    const r = RULES.find(x => x[0] === id);
    const c = src.split(r[1]).length - 1;
    if (c) { src = src.split(r[1]).join(r[2]); spinN += c; done.push(id + 'x' + c); }
  }
  if (spinN !== 1) problems.push(`${f}: spin retry rules total ${spinN}, expected 1`);
  if (src !== before) { fs.writeFileSync(f, src); console.log('OK  ', f, '[' + done.join(', ') + ']'); }
  else console.log('SKIP', f);
}
if (problems.length) { console.log('PROBLEMS:'); problems.forEach(p => console.log(' ', p)); process.exitCode = 1; }
