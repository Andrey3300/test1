import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {nativeEffectiveCoins,nativeCoinAllowed,NATIVE_STAKES}from '../lib/native-stakes21.js';
import {bonus21Options}from '../lib/bonus21.js';
import {sugarProbe}from '../tools/sugar-probe.mjs';
import {sweetProbe}from '../tools/sweet-probe.mjs';
import {splashProbe}from '../tools/splash-probe.mjs';
import {bonanzaProbe}from '../tools/bonanza-probe.mjs';
import {fallenProbe}from '../tools/fallen-probe.mjs';
const sugar='05-sugar-rush-1000',sweet='09-sweet-bonanza-1000';

test('Sugar reported regression: old bridge rejects native c2.50 before debit; old helper rejects super cost25000',async()=>{
 const old=fs.readFileSync(new URL('../games/05-sugar-rush-1000/offline/sugar-bridge.js',import.meta.url),'utf8').replace('!supportedCoin(coin,data.init.sc)',"!String(data.init.sc).split(',').some(c=>Number(c)===coin)");
 const p=sugarProbe({source:old,balance:25375.43});await p.call('doInit');await assert.rejects(()=>p.call('doSpin',{c:'2.50',pur:'1'}),/Unsupported local test stake/);
 assert.equal(p.requests.filter(r=>r.url.includes('/spin')).length,0);assert.equal(p.balance(),25375.43);
 const sc=JSON.parse(fs.readFileSync(new URL('../games/05-sugar-rush-1000/offline/mock-data.json',import.meta.url))).init.sc.split(',').map(Number);assert.equal(sc.some(c=>Math.abs(c*20-25000/500)<1e-8),false); // old helper's raw-sc-only whitelist
});
test('Native ladders: preserve all legacy sc and all 10 effective levels; do not accept arbitrary fractions or out-of-range stakes',()=>{
 for(const [name,p]of Object.entries(NATIVE_STAKES)){
  for(const c of p.legacy)assert.equal(nativeCoinAllowed(c,name),true);
  for(const c of p.denominations)for(let level=1;level<=10;level++)assert.equal(nativeCoinAllowed(c*level,name),true);
  for(const c of [NaN,Infinity,-1,0,.001,.015,p.max+.01])assert.equal(nativeCoinAllowed(c,name),false);
 }
 assert.equal(nativeCoinAllowed(2.5,'twenty'),true);assert.equal(nativeCoinAllowed(1.4,'ten'),true);
});
test('Sugar/Sweet actual bridge: all effective coins complete normal, buy100 and buy500; price/stake separated',async()=>{
 for(const [id,probe]of [[sugar,sugarProbe],[sweet,sweetProbe]])for(const coin of nativeEffectiveCoins('twenty'))for(const pur of [undefined,'0','1']){
  const factor=pur===undefined?20:pur==='0'?2000:10000,math=bonus21Options(id,coin*factor,pur!==undefined,Number(pur||0));assert.ok(Math.abs(math.stake-coin*20)<1e-8);
  const p=probe({seed:31});await p.call('doInit');await p.cycle({c:String(coin),...(pur===undefined?{}:{pur})});assert.equal(p.state().pending,null);assert.equal(p.state().balance,p.balance());
  assert.equal(p.requests.filter(r=>r.url.includes('/spin')).length,1);
 }
});
test('Exact Sugar user amounts: balance25375.43, base50, super25000 completes and next normal spin works',async()=>{
 const p=sugarProbe({seed:31,balance:25375.43});await p.call('doInit');await p.cycle({c:'2.50',pur:'1'});
 const request=p.requests.find(r=>r.url.includes('/spin')).body;assert.equal(request.bet,25000);assert.equal(request.purchaseType,1);assert.equal(p.state().lastBet,25000);assert.equal(p.state().balance,p.balance());
 await p.cycle({c:'2.50'});assert.equal(p.requests.filter(r=>r.url.includes('/spin')).at(-1).body.bet,50);assert.equal(p.state().pending,null);
 const small=sugarProbe({seed:31});await small.call('doInit');await small.cycle({pur:'1'});assert.equal(small.requests.find(r=>r.url.includes('/spin')).body.bet,1000);
});
test('Splash, Bonanza and Fallen: intermediate native coins no longer blocked by raw-sc-only bridge/server validation',async()=>{
 for(const coin of nativeEffectiveCoins('ten')){
  for(const [probe,id,pur]of [[splashProbe,'06-big-bass-splash','0'],[bonanzaProbe,'10-big-bass-bonanza',undefined],[fallenProbe,'20-book-of-the-fallen','1']]){
   const p=probe({seed:31});await p.call('doInit');await p.cycle({c:String(coin),...(pur===undefined?{}:{pur})});assert.equal(p.state().pending,null);assert.equal(p.state().balance,p.balance());p.db?.close();
   const math=bonus21Options(id,coin*(pur===undefined?10:1000),pur!==undefined,Number(pur||0));assert.ok(Math.abs(math.stake-coin*10)<1e-8);
  }
 }
});
test('Zeus effective native ladder accepted for both sides/all four purchases; native .6 replaces obsolete invalid-stake expectation',()=>{
 for(const coin of nativeEffectiveCoins('ten'))for(const [type,factor]of [150,300,75,300].entries()){
  const profile=type<2?0:1,r=bonus21Options('12-zeus-vs-hades',coin*10*factor,true,type,false,profile);assert.ok(Math.abs(r.stake-coin*10)<1e-8);
 }
 assert.equal(bonus21Options('12-zeus-vs-hades',.6,false).stake,.6);
 assert.throws(()=>bonus21Options('12-zeus-vs-hades',.61,false));
});
test('Visible error panel for failed native request: no fake result, auto-debit retry or HTML injection; reload requires user click',async()=>{
 const p=sugarProbe();await p.call('doInit');let panel,reloaded=0;
 p.sandbox.document={body:{append:p=>{panel=p}},getElementById:()=>panel,createElement:()=>({style:{},children:[],setAttribute(){},append(...els){this.children.push(...els)},focus(){}})};
 p.sandbox.location.reload=()=>reloaded++;p.failSpin(true);await assert.rejects(()=>p.call('doSpin'),/server spin failed/);
 assert.equal(p.state().spins,0);assert.equal(p.balance(),1000000);assert.ok(panel);assert.match(panel.children[1].textContent,/Do not buy again before checking your balance/);assert.equal(reloaded,0);
 assert.equal(p.requests.filter(r=>r.url.includes('/spin')).length,1);panel.children.at(-1).onclick();assert.equal(reloaded,1);assert.equal(p.requests.filter(r=>r.url.includes('/spin')).length,1);
});
test('Historical stake fix: protected math unchanged with authorized integrations and JetX local crash metadata',()=>{
 const manifest=JSON.parse(fs.readFileSync(new URL('../reports/purchase-stakes-fix-2026-11-29/math-before.json',import.meta.url)));
 for(const [file,hash]of Object.entries(manifest.sha256)){
  let bytes=fs.readFileSync(new URL('../'+file,import.meta.url));
  // Authorized JetX catalog/lab metadata; strip it to compare the protected slot metadata baseline.
  if(file==='lib/games21.js')bytes=Buffer.from(bytes.toString().replace("import { JETX_META, JETX_ID } from './jetx-model24.js';\n",'').replace('export const MATH_ALL = Object.freeze([...MATH21, MINES22_META, AVIATOR23_META, JETX_META]);','export const MATH_ALL = Object.freeze([...MATH21, MINES22_META, AVIATOR23_META]);').replace("  if (g.id === JETX_ID) return 'Server-authoritative local JetX-style crash rounds · site virtual balance · 96.5% design target, not verified SmartSoft RTP';\n",''));
  if(file==='lib/games21.js'){const text=bytes.toString(),start=text.lastIndexOf('  {',text.indexOf("id: '01-fortune-tiger'")),end=text.indexOf('  {',text.indexOf("id: '01-fortune-tiger'")+5);bytes=Buffer.from(text.slice(0,start)+fs.readFileSync(new URL('../reports/fortune-tiger-model/metadata-before.txt',import.meta.url),'utf8')+text.slice(end));}
  if(file==='lib/engine21.js')bytes=Buffer.from(bytes.toString().replace("import { tigerSpin } from './tiger21.js';\n",'').replace("  if (id==='01-fortune-tiger') return tigerSpin(rng,bet,opts);\n",''));
  if(file==='lib/games21.js'){const text=bytes.toString(),start=text.lastIndexOf('  {',text.indexOf("id: '11-book-of-dead'")),end=text.indexOf('  {',text.indexOf("id: '11-book-of-dead'")+5);bytes=Buffer.from(text.slice(0,start)+fs.readFileSync(new URL('../reports/book-of-dead-fix-2026-11-29/metadata-before.txt',import.meta.url),'utf8')+text.slice(end));}
  if(file==='lib/games21.js'){const text=bytes.toString(),start=text.lastIndexOf('  {',text.indexOf("id: '13-walking-dead-2'")),end=text.indexOf('  {',text.indexOf("id: '13-walking-dead-2'")+5);bytes=Buffer.from((text.slice(0,start)+fs.readFileSync(new URL('../reports/walking-dead-2-mechanics-test/metadata-before.txt',import.meta.url),'utf8')+text.slice(end)).replace("  if(g.id==='13-walking-dead-2')return '5x3 ·25 линий ·калиброванная выборка ·RTP модели95%, не Playtech';\n",''));}
  if(file==='lib/games21.js'){const text=bytes.toString(),start=text.lastIndexOf('  {',text.indexOf("id: '02-hot-hot-fruit'")),end=text.indexOf('  {',text.indexOf("id: '02-hot-hot-fruit'")+5);bytes=Buffer.from((text.slice(0,start)+fs.readFileSync(new URL('../reports/hot-hot-fruit-fix/metadata-before.txt',import.meta.url),'utf8')+text.slice(end)).replace("  if(g.id==='02-hot-hot-fruit')return '5x3 ·15 линий ·калибровка95% ·записанные циклы ·максимум модели×35';\n",''));}
  if(file==='lib/games21.js'){const text=bytes.toString(),start=text.lastIndexOf('  {',text.indexOf("id: '16-shining-crown'")),end=text.indexOf('  {',text.indexOf("id: '16-shining-crown'")+5);bytes=Buffer.from((text.slice(0,start)+fs.readFileSync(new URL('../reports/shining-crown-fix/metadata-before.txt',import.meta.url),'utf8')+text.slice(end)).replace("  if(g.id==='16-shining-crown')return '5x3 ·10 линий ·калибровка96,37% ·809 записанных сцен ·максимум модели×38';\n",''));}
  if(file==='lib/games21.js'){const text=bytes.toString(),start=text.lastIndexOf('  {',text.indexOf("id: '21-cash-eruption'")),end=text.indexOf('\n  },',start)+6;bytes=Buffer.from((text.slice(0,start)+fs.readFileSync(new URL('../reports/cash-eruption-fix/metadata-before.txt',import.meta.url),'utf8')+text.slice(end)).replace("  if(g.id==='21-cash-eruption')return '5x3 ·20 линий ·модель96% ·записанные циклы +Pattern×1000 ·не оригинальная математика';\n",''));}
  if(file==='lib/games21.js'){const text=bytes.toString(),start=text.lastIndexOf('  {',text.indexOf("id: '19-crown-coins'")),end=text.indexOf('  {',text.indexOf("id: '19-crown-coins'")+5);bytes=Buffer.from((text.slice(0,start)+fs.readFileSync(new URL('../reports/crown-coins-fix/metadata-before.txt',import.meta.url),'utf8')+text.slice(end)).replace("  if(g.id==='19-crown-coins')return '3x3 ·5 линий ·модель96,06% ·генератор Treasury/ULTRA ·до×2500 ·English';\n",''));}
  if(file==='lib/games21.js'){const text=bytes.toString(),start=text.lastIndexOf('  {',text.indexOf("id: '18-lucky-streak-3'")),end=text.indexOf('  {',text.indexOf("id: '18-lucky-streak-3'")+5);bytes=Buffer.from((text.slice(0,start)+fs.readFileSync(new URL('../reports/lucky-streak-3-fix/metadata-before.txt',import.meta.url),'utf8')+text.slice(end)).replace("  if(g.id==='18-lucky-streak-3')return '3x3 ·5 линий ·существующие ленты ·RTP96,0096% ·native-сетки/линии ·до×150';\n",''));}
  // Authorised JetX exclusion: keep round-based local crash rounds out of the slot-spin engine.
  if(file==='lib/engine21.js')bytes=Buffer.from(bytes.toString().replace("import { JETX_ID } from './jetx-model24.js';\n",'').replace('id !== AVIATOR23_ID && id !== JETX_ID &&','id !== AVIATOR23_ID &&').replace('id === AVIATOR23_ID || id === JETX_ID','id === AVIATOR23_ID'));
  if(file==='lib/engine21.js')bytes=Buffer.from(bytes.toString().replace("import { streakSpin } from './streak21.js';\n",'').replace("  if (id==='18-lucky-streak-3') return streakSpin(rng,bet,opts);\n",''));
  if(file==='lib/engine21.js')bytes=Buffer.from(bytes.toString().replace("import { coinsSpin } from './coins21.js';\n",'').replace("  if (id==='19-crown-coins') return coinsSpin(rng,bet,opts);\n",''));
  if(file==='lib/protocol21.js')bytes=Buffer.from(bytes.toString().replace("    ...(r.tiger?{tiger:r.tiger}:{}),\n",''));
  if(file==='lib/protocol21.js')bytes=Buffer.from(bytes.toString().replace("    ...(r.coins?{coins:r.coins}:{}),\n",''));
  if(file==='lib/engine21.js')bytes=Buffer.from(bytes.toString().replace("import { eruptionSpin } from './eruption21.js';\n",'').replace("  if (id==='21-cash-eruption') return eruptionSpin(rng,bet,opts);\n",''));
  // Authorised Fortune Rabbit integration (07): native ways model, own wallet and routes.
  if(file==='lib/engine21.js')bytes=Buffer.from(bytes.toString().replace("import { rabbitSpin } from './rabbit21.js';\n",'').replace("  if (id==='07-fortune-rabbit-ka') return rabbitSpin(rng,bet,opts);\n",''));
  if(file==='lib/games21.js'){const text=bytes.toString(),start=text.lastIndexOf('  {',text.indexOf("id: '07-fortune-rabbit-ka'")),end=text.indexOf('  {',text.indexOf("id: '07-fortune-rabbit-ka'")+5);bytes=Buffer.from(text.slice(0,start)+fs.readFileSync(new URL('../reports/fortune-rabbit-model/metadata-before.txt',import.meta.url),'utf8')+text.slice(end));}
  // Authorised Fortune Ox integration (14): native 3-4-3 10-line model, own wallet and routes.
  if(file==='lib/engine21.js')bytes=Buffer.from(bytes.toString().replace("import { oxSpin } from './ox21.js';\n",'').replace("  if (id==='14-fortune-ox') return oxSpin(rng,bet,opts);\n",''));
  if(file==='lib/games21.js'){const text=bytes.toString(),start=text.lastIndexOf('  {',text.indexOf("id: '14-fortune-ox'")),end=text.indexOf('  {',text.indexOf("id: '14-fortune-ox'")+5);bytes=Buffer.from(text.slice(0,start)+fs.readFileSync(new URL('../reports/fortune-ox-model/metadata-before.txt',import.meta.url),'utf8')+text.slice(end));}
  // Authorised Wild Bounty Showdown integration (15): native 3-4-5-5-4-3 3600-ways model, own wallet and routes.
  if(file==='lib/engine21.js')bytes=Buffer.from(bytes.toString().replace("import { wbsSpin } from './wbs21.js';\n",'').replace("  if (id==='15-wild-bounty-showdown') return wbsSpin(rng,bet,opts);\n",''));
  if(file==='lib/games21.js'){const text=bytes.toString(),start=text.lastIndexOf('  {',text.indexOf("id: '15-wild-bounty-showdown'")),end=text.indexOf('  {',text.indexOf("id: '15-wild-bounty-showdown'")+5);bytes=Buffer.from(text.slice(0,start)+fs.readFileSync(new URL('../reports/wild-bounty-model/metadata-before.txt',import.meta.url),'utf8')+text.slice(end));}
  // Authorised per-game Gates alpha calibration.
  if(file==='lib/engine21.js')bytes=Buffer.from(bytes.toString().replace(
    "  // Paid ante has more scatters and per-game calibrated strip alphas.\n  const anteAlpha = GATES_FREQUENCIES.anteAlpha?.[game.id] ?? (game.id==='08-gates-super-scatter'?GATES_FREQUENCIES.superAnteAlpha:0.13);\n  const naturalAlpha = GATES_FREQUENCIES.naturalAlpha?.[game.id] ?? GATES_BASE_ALPHA;\n  const alpha = naturalGatesBase ? (anteGates?anteAlpha:naturalAlpha) : model.alpha;\n",
    "  // Paid ante has more scatters and its own offline frequency estimate.\n  const anteAlpha = game.id==='08-gates-super-scatter'?GATES_FREQUENCIES.superAnteAlpha:0.13;\n  const alpha = naturalGatesBase ? (anteGates?anteAlpha:GATES_BASE_ALPHA) : model.alpha;\n"
  ));
  // Authorised Le Bandit integration (17): native 6x5 Super Cascade / Rainbow / FS model, own wallet and routes.
  if(file==='lib/engine21.js')bytes=Buffer.from(bytes.toString().replace("import { banditSpin } from './bandit21.js';\n",'').replace("  if (id==='17-le-bandit') return banditSpin(rng,bet,opts);\n",''));
  if(file==='lib/games21.js'){const text=bytes.toString(),start=text.lastIndexOf('  {',text.indexOf("id: '17-le-bandit'")),end=text.indexOf('  {',text.indexOf("id: '17-le-bandit'")+5);bytes=Buffer.from(text.slice(0,start)+fs.readFileSync(new URL('../reports/le-bandit-model/metadata-before.txt',import.meta.url),'utf8')+text.slice(end));}
  if(file==='lib/protocol21.js')bytes=Buffer.from(bytes.toString().replace("    ...(r.ox?{ox:r.ox}:{}),\n",''));
  if(file==='lib/protocol21.js')bytes=Buffer.from(bytes.toString().replace("    ...(r.eruption?{eruption:r.eruption}:{}),\n",''));
  if(file==='lib/engine21.js')bytes=Buffer.from(bytes.toString().replace("import { crownSpin } from './crown21.js';\n",'').replace("  if (id==='16-shining-crown') return crownSpin(rng,bet,opts);\n",''));
  if(file==='lib/protocol21.js')bytes=Buffer.from(bytes.toString().replace("    ...(r.crown?{crown:r.crown}:{}),\n",''));
  if(file==='lib/engine21.js')bytes=Buffer.from(bytes.toString().replace("import { hotSpin } from './hot21.js';\n",'').replace("  if (id==='02-hot-hot-fruit') return hotSpin(rng,bet,opts);\n",''));
  if(file==='lib/protocol21.js')bytes=Buffer.from(bytes.toString().replace("    ...(r.hot?{hot:r.hot}:{}),\n",''));
  if(file==='lib/engine21.js')bytes=Buffer.from(bytes.toString().replace("import { bookSpin } from './book21.js';\n",'').replace("  if (id==='11-book-of-dead') return bookSpin(rng,bet,opts);\n",''));
  if(file==='lib/engine21.js')bytes=Buffer.from(bytes.toString().replace("import { walkingSpin } from './walking21.js';\n",'').replace("  if (id==='13-walking-dead-2') return walkingSpin(rng,bet,opts);\n",''));
  if(file==='lib/protocol21.js')bytes=Buffer.from(bytes.toString().replace("    ...(r.book?{book:r.book}:{}),\n",''));
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),hash,file);
 }
});
