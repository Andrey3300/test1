/* Блок 3 + приёмка Б1: VM-сэндбокс-харнес всех 21 мостов (Node, без браузера).
   - окружение: window/location/navigator/storage/Event-классы/XHR-стаб/Element+HTML*-теги/WS-стаб;
   - fetch: SITE → настоящий fetch (AURUM-протокол), /offline/* → локальные файлы игры;
   - Phase A: mock-синк с реальными модельными генераторами (≥100 спинов/баланс-инвариант/бонусные шаги);
   - Phase B: реальный сервер — несколько спинов, баланс должен совпасть с серверным.
   Запуск: node tools/test-bridges-100.mjs [gameId,...]   (сервер на 8870) */
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tigerDraw } from '../lib/tiger21.js';
import { hotSpin } from '../lib/hot21.js';
import { rabbitDraw } from '../lib/rabbit21.js';
import { bookSpin } from '../lib/book21.js';
import { walkingSpin } from '../lib/walking21.js';
import { oxDraw } from '../lib/ox21.js';
import { wbsDraw } from '../lib/wbs21.js';
import { banditDraw } from '../lib/bandit21.js';
import { streakDraw } from '../lib/streak21.js';
import { coinsDraw } from '../lib/coins21.js';
import { fallenSpin } from '../lib/fallen21.js';
import { eruptionSpin } from '../lib/eruption21.js';
import { engine21Spin, mulberry32 } from '../lib/engine21.js';
import { bonus21Options } from '../lib/bonus21.js';
import { normRounds } from '../lib/protocol21.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SITE = process.env.SITE || 'http://127.0.0.1:8870';
const MIN_SPINS = 100;
const ONLY = process.argv[2] ? new Set(process.argv[2].split(',')) : null;
const r2 = x => Math.round((Number(x) || 0) * 100) / 100;

/* ---------- регистрация и однократное пополнение для Phase B ---------- */
async function register() {
  const username = 'br100_' + Date.now().toString(36);
  const res = await fetch(SITE + '/api/auth/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: 'secret1' }),
  });
  const data = await res.json();
  if (!data.token) throw new Error('register failed: ' + JSON.stringify(data));
  const topup = await fetch(SITE + '/api/sim/topup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + data.token },
    body: JSON.stringify({ amount: 100000, requestId: 'br100_' + Date.now().toString(36) + '_topup' }),
  });
  if (!topup.ok) throw new Error('topup failed: ' + topup.status);
  return { username, token: data.token };
}
process.on('uncaughtException', e => console.error('[uncaught]', String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')));
process.on('unhandledRejection', e => console.error('[unhandled]', String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')));
const user = await register();
const sleep = ms => new Promise(r => setTimeout(r, ms));

const failResp = (status, obj) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json' } });

/* ---------- специфичные mock-серверы для Phase A ---------- */
function tigerMock(mock, pathname, body, send) {
  if (pathname === '/api/sync/start') {
    const p = mock.pending;
    return send({ balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, k: 1, win: 0, fs: false, resume: p ? { id: p.id, pending: true, result: p.result, stake: p.stake } : null, lastGame: mock.lastGame || null });
  }
  if (pathname === '/api/sync/spin') {
    if (mock.pending) return failResp(409, { error: 'pending', message: 'Complete the pending Tiger cycle first' });
    const stake = { coin: Number(body.coin), level: Number(body.level), bet: r2(Number(body.bet)) };
    const result = tigerDraw(mulberry32(1260 + mock.spinIndex++), stake);
    const id = ++mock.nonce;
    let display = r2(mock.balance - stake.bet);
    result.nativeReplies.forEach((r, i) => {
      r.fields[12] = i ? display : mock.balance;
      r.fields[13] = display;
      display = r2(display + (r.fields[17] || 0));
      r.fields[14] = display;
    });
    mock.balance = r2(mock.balance - stake.bet + result.totalWin);
    mock.lastGame = result;
    const pending = result.nativeReplies.length > 1;
    mock.pending = pending ? { id, result, stake, progress: 0 } : null;
    return send({ id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, bet: stake.bet, win: result.totalWin, result, stake, pending });
  }
  if (pathname === '/api/sync/tiger/step') {
    const p = mock.pending;
    if (!p || body.id !== p.id) return failResp(404, { error: 'not_found' });
    if (body.step !== p.progress + 1) return failResp(409, { error: 'order' });
    p.progress = body.step;
    if (p.progress >= p.result.nativeReplies.length - 1) mock.pending = null;
    return send({ id: p.id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, result: p.result, pending: !!mock.pending, progress: p.progress });
  }
  if (pathname === '/api/sync/tiger/finish') {
    const p = mock.pending;
    if (p) mock.pending = null;
    return send({ balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, pending: false });
  }
  return new Response('{}', { status: 404 });
}

function hotMock(mock, pathname, body, send) {
  if (pathname === '/api/sync/start') {
    const p = mock.pending;
    return send({ balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, resume: p ? { id: p.id, pending: true, result: p.result, progress: p.progress } : null });
  }
  if (pathname === '/api/sync/spin') {
    if (mock.pending) return failResp(409, { error: 'pending', message: 'Complete the pending Hot cycle first' });
    const bet = r2(Number(body.bet));
    const result = hotSpin(mulberry32(2020 + mock.spinIndex++), bet);
    const id = ++mock.nonce;
    mock.balance = r2(mock.balance - bet + result.totalWin);
    const pending = result.nativeFrames.length > 1;
    mock.pending = pending ? { id, result, progress: 0 } : null;
    return send({ id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, bet, win: result.totalWin, result, pending, progress: 0 });
  }
  if (pathname === '/api/sync/hot/step') {
    const p = mock.pending;
    if (!p || body.id !== p.id) return failResp(404, { error: 'not_found' });
    if (body.step !== p.progress + 1) return failResp(409, { error: 'order' });
    p.progress = body.step;
    if (p.progress >= p.result.nativeFrames.length - 1) mock.pending = null;
    return send({ id: p.id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, result: p.result, pending: !!mock.pending, progress: p.progress });
  }
  if (pathname === '/api/sync/hot/finish') {
    mock.pending = null;
    return send({ balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, pending: false });
  }
  return new Response('{}', { status: 404 });
}

function bookMock(mock, pathname, body, send) {
  if (pathname === '/api/sync/start') {
    const p = mock.pending;
    return send({ balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, resume: p ? { id: p.id, pending: true, result: p.result, stake: p.stake } : null });
  }
  if (pathname === '/api/sync/spin') {
    if (mock.pending) return failResp(409, { error: 'pending' });
    const bet = r2(Number(body.bet));
    const stake = { coin: Number(body.coin), lines: Number(body.lines), denom: Number(body.denom), bet };
    const result = bookSpin(mulberry32(1100 + mock.spinIndex++), bet);
    const id = ++mock.nonce;
    mock.balance = r2(mock.balance - bet + result.totalWin);
    const pending = !!(result.fs || result.totalWin > 0);
    mock.pending = pending ? { id, result, stake, progress: 0 } : null;
    return send({ id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, bet, win: result.totalWin, result, stake, pending });
  }
  if (pathname === '/api/sync/book/progress') {
    const p = mock.pending;
    if (!p || body.id !== p.id) return failResp(404, { error: 'not_found' });
    p.progress = body.step;
    return send({ id: p.id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, progress: p.progress });
  }
  if (pathname === '/api/sync/book/collect') {
    mock.pending = null;
    return send({ id: body.id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, pending: false });
  }
  return new Response('{}', { status: 404 });
}

function walkingMock(mock, pathname, body, send) {
  if (pathname === '/api/sync/start') {
    const p = mock.pending;
    return send({ balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, resume: p ? { id: p.id, pending: true, result: p.result } : null });
  }
  if (pathname === '/api/sync/spin') {
    if (mock.pending) return failResp(409, { error: 'pending' });
    const bet = r2(Number(body.bet));
    const result = walkingSpin(mulberry32(1300 + mock.spinIndex++), bet);
    const id = ++mock.nonce;
    mock.balance = r2(mock.balance - bet + result.totalWin);
    const pending = result.nativeReplies.length > 1;
    mock.pending = pending ? { id, result, progress: 0 } : null;
    return send({ id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, bet, win: result.totalWin, result, pending });
  }
  if (pathname === '/api/sync/walking/step') {
    const p = mock.pending;
    if (!p || body.id !== p.id) return failResp(404, { error: 'not_found' });
    if (body.step !== p.progress + 1) return failResp(409, { error: 'order' });
    p.progress = body.step;
    const raw = p.result.nativeReplies[p.progress];
    if (raw && raw.gameRoundClosed) mock.pending = null;
    return send({ id: p.id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, result: p.result, pending: !!mock.pending });
  }
  if (pathname === '/api/sync/walking/finish') {
    mock.pending = null;
    return send({ id: body.id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, pending: false });
  }
  return new Response('{}', { status: 404 });
}

function streakMock(mock, pathname, body, send) {
  if (pathname === '/api/sync/start') {
    const p = mock.pending;
    return send({ balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, resume: p ? { id: p.id, pending: true, result: p.result, stake: p.stake } : null, lastGame: mock.lastGame || null });
  }
  if (pathname === '/api/sync/spin') {
    if (mock.pending) return failResp(409, { error: 'pending' });
    const stake = { bet: r2(Number(body.bet)), betPerLine: Number(body.betPerLine), denomination: Number(body.denomination), lines: 5 };
    const result = streakDraw(mulberry32(1800 + mock.spinIndex++), stake);
    const id = ++mock.nonce;
    mock.balance = r2(mock.balance - stake.bet + result.totalWin);
    const pending = result.nativeReplies.length > 1;
    mock.pending = pending ? { id, result, stake, progress: 0 } : null;
    return send({ id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, bet: stake.bet, win: result.totalWin, result, stake, pending });
  }
  if (pathname === '/api/sync/streak/step') {
    const p = mock.pending;
    if (!p || body.id !== p.id) return failResp(404, { error: 'not_found' });
    p.progress = body.step;
    return send({ id: p.id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, pending: true });
  }
  if (pathname === '/api/sync/streak/finish') {
    mock.pending = null;
    return send({ id: body.id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, pending: false });
  }
  return new Response('{}', { status: 404 });
}

function coinsMock(mock, pathname, body, send) {
  if (pathname === '/api/sync/start') {
    const p = mock.pending;
    return send({ balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, resume: p ? { id: p.id, pending: true, result: p.result, stake: p.stake } : null, lastGame: mock.lastGame || null });
  }
  if (pathname === '/api/sync/spin') {
    if (mock.pending) return failResp(409, { error: 'pending' });
    const stake = { bet: r2(Number(body.bet)), betPerLine: Number(body.betPerLine), denomination: Number(body.denomination), lines: 5 };
    const result = coinsDraw(mulberry32(1900 + mock.spinIndex++), stake, mock.heapLevel || 0);
    mock.heapLevel = result.heapAfter ?? 0;
    const id = ++mock.nonce;
    mock.balance = r2(mock.balance - stake.bet + result.totalWin);
    const pending = result.nativeReplies.length > 1;
    mock.pending = pending ? { id, result, stake, progress: 0 } : null;
    return send({ id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, bet: stake.bet, win: result.totalWin, result, stake, pending });
  }
  if (pathname === '/api/sync/coins/step') {
    const p = mock.pending;
    if (!p || body.id !== p.id) return failResp(404, { error: 'not_found' });
    p.progress = body.step;
    return send({ id: p.id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, pending: true });
  }
  if (pathname === '/api/sync/coins/finish') {
    mock.pending = null;
    return send({ id: body.id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, pending: false });
  }
  return new Response('{}', { status: 404 });
}

function fallenMock(mock, pathname, body, send) {
  if (pathname === '/api/sync/start') {
    return send({ balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, k: 1, win: 0, fs: false, resume: null });
  }
  if (pathname === '/api/sync/spin') {
    if (mock.pending) return failResp(409, { error: 'pending' });
    const bought = Number(body.buy) > 0 || Number(body.purchase) > 0;
    const purchase = bonus21Options('20-book-of-the-fallen', Number(body.bet), bought, body.purchaseType ?? 0, !!body.ante, body.ind);
    const seedNum = 20000 + mock.spinIndex++;
    const result = fallenSpin(mulberry32(seedNum), purchase.stake, { ...purchase.options, deferChoice: true });
    const id = ++mock.nonce;
    mock.balance = r2(mock.balance - Number(body.bet) + result.totalWin);
    mock.pending = result.pendingChoice ? { id, seedNum, stake: purchase.stake, options: purchase.options, baseWin: result.totalWin } : null;
    return send({
      id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, bet: Number(body.bet),
      win: result.totalWin, fs: !!result.fs, buy: bought, rounds: normRounds(result), result, pending: !!result.pendingChoice,
    });
  }
  if (pathname === '/api/sync/fallen/choice') {
    const p = mock.pending;
    if (!p || body.id !== p.id) return failResp(404, { error: 'not_found' });
    const result = fallenSpin(mulberry32(p.seedNum), p.stake, { ...p.options, fsSymbol: Number(body.ind) + 3 });
    mock.balance = r2(mock.balance + result.totalWin - p.baseWin);
    mock.pending = null;
    return send({
      id: p.id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, bet: p.stake,
      win: result.totalWin, fs: !!result.fs, rounds: normRounds(result), result, pending: false,
    });
  }
  if (pathname === '/api/sync/settle') {
    return send({ balance: mock.balance, tokens: mock.balance, nonce: mock.nonce });
  }
  return new Response('{}', { status: 404 });
}

function eruptionMock(mock, pathname, body, send) {
  if (pathname === '/api/sync/start') {
    const p = mock.pending;
    return send({ balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, resume: p ? { id: p.id, pending: true, result: p.result, stake: p.stake } : null });
  }
  if (pathname === '/api/sync/spin') {
    if (mock.pending) return failResp(409, { error: 'pending' });
    const stake = { bet: r2(Number(body.bet)), betPerPattern: Number(body.betPerPattern), lines: 20 };
    const result = eruptionSpin(mulberry32(2100 + mock.spinIndex++), stake.bet);
    const id = ++mock.nonce;
    mock.balance = r2(mock.balance - stake.bet + result.totalWin);
    const pending = result.nativeReplies.length > 1;
    mock.pending = pending ? { id, result, stake, progress: 0 } : null;
    return send({ id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, bet: stake.bet, win: result.totalWin, result, stake, pending });
  }
  if (pathname === '/api/sync/eruption/step') {
    const p = mock.pending;
    if (!p || body.id !== p.id) return failResp(404, { error: 'not_found' });
    p.progress = body.step;
    return send({ id: p.id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, pending: true });
  }
  if (pathname === '/api/sync/eruption/finish') {
    mock.pending = null;
    return send({ id: body.id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, pending: false });
  }
  return new Response('{}', { status: 404 });
}

function pragmaticMock(mock, gameId, pathname, body, send) {
  if (pathname === '/api/sync/start') {
    return send({ balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, k: 1, win: 0, fs: false, resume: null });
  }
  if (pathname === '/api/sync/spin') {
    if (mock.pending) return failResp(409, { error: 'pending', message: 'Complete the pending cycle first' });
    const bought = Number(body.buy) > 0 || Number(body.purchase) > 0;
    const purchase = bonus21Options(gameId, Number(body.bet), bought, body.purchaseType ?? 0, !!body.ante, body.ind);
    const result = engine21Spin(gameId, mulberry32(3000 + mock.spinIndex++), purchase.stake, purchase.options);
    const rounds = normRounds(result);
    const id = ++mock.nonce;
    mock.balance = r2(mock.balance - Number(body.bet) + result.totalWin);
    const hasPending = !!(result.fs || rounds.length > 1 || result.totalWin > 0);
    mock.pending = hasPending ? { id } : null;
    return send({
      id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce,
      bet: Number(body.bet), win: result.totalWin, k: Number(body.bet) > 0 ? result.totalWin / Number(body.bet) : 1,
      fs: !!result.fs, buy: bought, rounds, result, pending: hasPending,
    });
  }
  if (pathname === '/api/sync/settle') {
    mock.pending = null;
    return send({ balance: mock.balance, tokens: mock.balance, nonce: mock.nonce });
  }
  return new Response('{}', { status: 404 });
}

function rabbitMock(mock, pathname, body, send) {
  if (pathname === '/api/sync/start') {
    const p = mock.pending;
    return send({ balance: mock.balance, tokens: mock.balance, k: 1, win: 0, fs: false, resume: p ? { id: p.id, pending: true, result: p.result, progress: p.progress } : null });
  }
  if (pathname === '/api/sync/spin') {
    if (mock.pending) return failResp(409, { error: 'pending', message: 'Fortune Rabbit free-spin cycle is not finished' });
    const bet = r2(Number(body.bet));
    if (!Number.isFinite(bet) || bet <= 0) return failResp(400, { error: 'mock', message: 'bad bet ' + JSON.stringify(body) });
    const result = rabbitDraw(mulberry32(5257 + mock.spinIndex++), { bet });
    const id = mock.nonce++;
    mock.balance = r2(mock.balance - bet + result.totalWin);
    mock.pending = result.fs ? { id, result, progress: 0 } : null;
    return send({ id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, bet, win: result.totalWin, k: 1, result, stake: bet, pending: !!result.fs, progress: 0 });
  }
  if (pathname === '/api/sync/rabbit/step') {
    const p = mock.pending;
    if (!p || body.id !== p.id) return failResp(404, { error: 'not_found' });
    if (body.step !== p.progress + 1) return failResp(409, { error: 'order', message: 'Rabbit steps must be consumed in order' });
    p.progress = body.step;
    return send({ balance: mock.balance, pending: true, progress: p.progress });
  }
  if (pathname === '/api/sync/rabbit/finish') {
    const p = mock.pending;
    if (!p || body.id !== p.id) return failResp(404, { error: 'not_found' });
    if (p.progress !== p.result.rounds.length - 1) return failResp(409, { error: 'unfinished', message: 'Rabbit cycle is not finished' });
    mock.pending = null;
    return send({ balance: mock.balance, pending: false, progress: p.progress });
  }
  if (pathname === '/api/sync/settle') return send({ balance: mock.balance, win: Number(body.win) || 0 });
  return new Response('{}', { status: 404 });
}

function oxMock(mock, pathname, body, send) {
  if (pathname === '/api/sync/start') {
    const p = mock.pending;
    return send({ balance: mock.balance, tokens: mock.balance, k: 1, win: 0, fs: false, resume: p ? { id: p.id, pending: true, result: p.result, progress: p.progress } : null });
  }
  if (pathname === '/api/sync/spin') {
    if (mock.pending) return failResp(409, { error: 'pending', message: 'Complete the pending Ox cycle first' });
    const stake = { coin: Number(body.coin), level: Number(body.level), bet: r2(Number(body.bet)) };
    const result = oxDraw(mulberry32(7200 + mock.spinIndex++), stake);
    const id = ++mock.nonce;
    let display = r2(mock.balance - stake.bet);
    result.nativeReplies.forEach((r, i) => {
      r.fields[12] = i ? display : mock.balance;
      r.fields[13] = display;
      display = r2(display + (r.fields[17] || 0));
      r.fields[14] = display;
    });
    mock.balance = r2(mock.balance - stake.bet + result.totalWin);
    const pending = result.nativeReplies.length > 1;
    mock.pending = pending ? { id, result, progress: 0 } : null;
    return send({ id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, bet: stake.bet, win: result.totalWin, result, stake, pending, progress: 0 });
  }
  if (pathname === '/api/sync/ox/step') {
    const p = mock.pending;
    if (!p || body.id !== p.id) return failResp(404, { error: 'not_found' });
    if (body.step !== p.progress + 1) return failResp(409, { error: 'order', message: 'Consume Ox steps in order' });
    p.progress = body.step;
    const last = p.result.nativeReplies.length - 1;
    if (p.progress >= last) mock.pending = null;
    return send({ id: p.id, balance: mock.balance, tokens: mock.balance, result: p.result, pending: !!mock.pending, progress: p.progress });
  }
  if (pathname === '/api/sync/ox/finish') {
    const p = mock.pending;
    if (!p || body.id !== p.id) return failResp(404, { error: 'not_found' });
    if (p.progress < p.result.nativeReplies.length - 1) return failResp(409, { error: 'unfinished', message: 'Consume all Ox steps first' });
    mock.pending = null;
    return send({ id: p.id, balance: mock.balance, tokens: mock.balance, result: p.result, pending: false, progress: p.progress });
  }
  return new Response('{}', { status: 404 });
}

function wbsMock(mock, pathname, body, send) {
  if (pathname === '/api/sync/start') {
    const p = mock.pending;
    return send({ balance: mock.balance, tokens: mock.balance, k: 1, win: 0, fs: false, resume: p ? { id: p.id, pending: true, result: p.result, progress: p.progress } : null });
  }
  if (pathname === '/api/sync/spin') {
    if (mock.pending) return failResp(409, { error: 'pending', message: 'Complete the pending Wild Bounty Showdown cycle first' });
    const stake = { coin: Number(body.coin), level: Number(body.level), bet: r2(Number(body.bet)) };
    const result = wbsDraw(mulberry32(9100 + mock.spinIndex++), stake);
    const id = ++mock.nonce;
    let display = r2(mock.balance - stake.bet);
    result.nativeReplies.forEach((r, i) => {
      r.fields[12] = i ? display : mock.balance;
      r.fields[13] = display;
      display = r2(display + (r.fields[17] || 0));
      r.fields[14] = display;
    });
    mock.balance = r2(mock.balance - stake.bet + result.totalWin);
    const pending = result.nativeReplies.length > 1;
    mock.pending = pending ? { id, result, progress: 0 } : null;
    return send({ id, balance: mock.balance, tokens: mock.balance, nonce: mock.nonce, bet: stake.bet, win: result.totalWin, result, stake, pending, progress: 0 });
  }
  if (pathname === '/api/sync/wbs/step') {
    const p = mock.pending;
    if (!p || body.id !== p.id) return failResp(404, { error: 'not_found' });
    if (body.step !== p.progress + 1) return failResp(409, { error: 'order', message: 'Consume Wild Bounty Showdown steps in order' });
    p.progress = body.step;
    const last = p.result.nativeReplies.length - 1;
    if (p.progress >= last) mock.pending = null;
    return send({ id: p.id, balance: mock.balance, tokens: mock.balance, result: p.result, pending: !!mock.pending, progress: p.progress });
  }
  if (pathname === '/api/sync/wbs/finish') {
    const p = mock.pending;
    if (!p || body.id !== p.id) return failResp(404, { error: 'not_found' });
    if (p.progress < p.result.nativeReplies.length - 1) return failResp(409, { error: 'unfinished', message: 'Consume all Wild Bounty Showdown steps first' });
    mock.pending = null;
    return send({ id: p.id, balance: mock.balance, tokens: mock.balance, result: p.result, pending: false, progress: p.progress });
  }
  return new Response('{}', { status: 404 });
}

function banditMock(mock, pathname, body, send) {
  if (pathname === '/api/sync/start') {
    const p = mock.pending;
    return send({
      balance: mock.balance,
      tokens: mock.balance,
      balanceCents: Math.round(mock.balance * 100),
      k: 1,
      win: 0,
      fs: false,
      resume: p ? { id: p.id, roundId: p.roundId, balanceCents: Math.round(mock.balance * 100), result: p.result, stake: p.stake, pending: true } : null,
    });
  }
  if (pathname === '/api/sync/spin') {
    if (mock.pending) return failResp(409, { error: 'pending', message: 'Complete the pending Le Bandit round first' });
    const betAmount = Number(body.betAmount);
    const buyBonus = body.buyBonus || null;
    const result = banditDraw(mulberry32(13090 + mock.spinIndex++), { betAmount, ...(buyBonus ? { buyBonus } : {}) });
    const id = ++mock.nonce;
    const roundId = String(1309000000000n + BigInt(id));
    mock.balance = r2(mock.balance - result.totalCost + result.totalWin);
    const stake = {
      betCents: betAmount,
      totalCostCents: result.totalCostCents,
      bet: betAmount / 100,
      totalCost: result.totalCost,
      buyBonus,
      multiplier: result.totalCostCents / betAmount,
    };
    const isPending = result.roundStatus === 'wfwpc';
    mock.pending = isPending ? { id, roundId, result, stake } : null;
    return send({
      id,
      roundId,
      balance: mock.balance,
      tokens: mock.balance,
      balanceCents: Math.round(mock.balance * 100),
      nonce: mock.nonce,
      bet: result.totalCost,
      win: result.totalWin,
      result,
      stake,
      pending: isPending,
    });
  }
  if (pathname === '/api/sync/bandit/finish') {
    const p = mock.pending;
    if (!p || (body.id !== p.id && String(body.roundId) !== String(p.roundId))) return failResp(404, { error: 'not_found' });
    mock.pending = null;
    return send({
      id: p.id,
      roundId: p.roundId,
      balance: mock.balance,
      tokens: mock.balance,
      balanceCents: Math.round(mock.balance * 100),
      nonce: mock.nonce,
      pending: false,
    });
  }
  return new Response('{}', { status: 404 });
}

/* ---------- сборка окружения ---------- */
function makeEnv(gameId, mode /* 'mock' | 'real' */, opts = {}) {
  const dir = path.join(ROOT, 'games', gameId);
  const logs = [];
  const consoleStub = {
    log: (...a) => logs.push(['log', a.map(String).join(' ')]),
    warn: (...a) => logs.push(['warn', a.map(String).join(' ')]),
    error: (...a) => logs.push(['error', a.map(String).join(' ')]),
    info: (...a) => logs.push(['log', a.map(String).join(' ')]),
    debug: () => {},
    trace: () => {},
  };
  const mock = { balance: 10000, nonce: 0, spinIndex: 0, pending: null, lastGame: null, heapLevel: 0 };

  const siteUrl = new URL(SITE);
  const qs = `?__token=${encodeURIComponent(user.token)}&__site=${encodeURIComponent(SITE)}&__game=${encodeURIComponent(gameId)}`;
  const loc = {
    href: SITE + '/play/index.html' + qs, search: qs, origin: SITE,
    protocol: siteUrl.protocol, host: siteUrl.host, hostname: siteUrl.hostname, port: siteUrl.port,
    pathname: '/play/index.html', hash: '',
    toString() { return this.href; },
  };

  const realFetch = (input, init) => fetch(input, init);

  function localFile(url) {
    const p = decodeURIComponent(url.pathname);
    let rel = null;
    if (p.startsWith('/offline/')) rel = p.slice('/offline/'.length);
    else {
      const m = p.match(/^\/__game\/[^/]+\/offline\/(.*)$/);
      if (m) rel = m[1];
    }
    if (rel == null) return null;
    const file = path.join(dir, 'offline', rel);
    try {
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return null;
      const buf = fs.readFileSync(file);
      const type = file.endsWith('.json') ? 'application/json' : 'application/octet-stream';
      return new Response(buf, { status: 200, headers: { 'content-type': type } });
    } catch { return null; }
  }

  async function mockSync(pathOrUrl, init) {
    const raw = String(pathOrUrl);
    const pathname = /^https?:/i.test(raw) ? new URL(raw).pathname : raw.split('?')[0];
    let body;
    try { body = init && init.body ? JSON.parse(init.body) : {}; }
    catch (e) { globalThis.__mockFail = 'body parse: ' + e.message + ' raw=' + String(init && init.body).slice(0, 120); body = {}; }
    const send = obj => new Response(JSON.stringify(obj), { status: 200, headers: { 'content-type': 'application/json' } });
    if (gameId === '01-fortune-tiger') return tigerMock(mock, pathname, body, send);
    if (gameId === '02-hot-hot-fruit') return hotMock(mock, pathname, body, send);
    if (gameId === '07-fortune-rabbit-ka') return rabbitMock(mock, pathname, body, send);
    if (gameId === '11-book-of-dead') return bookMock(mock, pathname, body, send);
    if (gameId === '13-walking-dead-2') return walkingMock(mock, pathname, body, send);
    if (gameId === '14-fortune-ox') return oxMock(mock, pathname, body, send);
    if (gameId === '15-wild-bounty-showdown') return wbsMock(mock, pathname, body, send);
    if (gameId === '17-le-bandit') return banditMock(mock, pathname, body, send);
    if (gameId === '18-lucky-streak-3') return streakMock(mock, pathname, body, send);
    if (gameId === '19-crown-coins') return coinsMock(mock, pathname, body, send);
    if (gameId === '20-book-of-the-fallen') return fallenMock(mock, pathname, body, send);
    if (gameId === '21-cash-eruption') return eruptionMock(mock, pathname, body, send);
    return pragmaticMock(mock, gameId, pathname, body, send);
  }

  async function routedFetch(input, init) {
    const raw = typeof input === 'string' ? input : (input && input.url) || '';
    let u;
    try { u = new URL(raw, loc.href); } catch (e) { globalThis.__mockFail = 'url: ' + e.message + ' raw=' + raw; return realFetch(input, init); }
    if (u.pathname.startsWith('/offline/') || u.pathname.includes('/offline/')) {
      const local = localFile(u);
      if (local) return local;
    }
    if (u.origin === SITE && u.pathname.startsWith('/api/sync/')) {
      if (mode === 'mock') {
        try {
          const res = await mockSync(u.pathname, init);
          if (!res.ok) globalThis.__mockFail = 'mock status ' + res.status + ' ' + u.pathname;
          const txt = await res.clone().text();
          try { JSON.parse(txt); } catch (e) { globalThis.__mockFail = 'bad json[' + res.status + ']: ' + txt.slice(0, 200); }
          return res;
        } catch (e) { globalThis.__mockFail = 'sync throw: ' + e.message; return new Response('{}', { status: 500 }); }
      }
      const h = Object.assign({ 'Content-Type': 'application/json', Authorization: 'Bearer ' + user.token },
        (init && init.headers) || {});
      return realFetch(SITE + u.pathname + u.search, Object.assign({}, init, { headers: h }));
    }
    if (u.origin === SITE) {
      const h = Object.assign({}, (init && init.headers) || {});
      if (!h.Authorization) h.Authorization = 'Bearer ' + user.token;
      return realFetch(SITE + u.pathname + u.search, Object.assign({}, init, { headers: h }));
    }
    const local = localFile(u);
    if (local) return local;
    return new Response('not found', { status: 404 });
  }

  class XHRStub {
    constructor() {
      this.readyState = 0; this.status = 0; this.responseText = ''; this.response = '';
      this.withCredentials = false; this.responseType = ''; this.timeout = 0;
      this.upload = {}; this.onreadystatechange = null; this.onload = null; this.onerror = null;
      this.ontimeout = null; this.onabort = null; this.onloadend = null; this.onloadstart = null;
      this.onprogress = null; this._listeners = new Map();
    }
    open(method, url) { this._method = String(method || 'GET'); this._url = String(url || ''); this.readyState = 1; }
    addEventListener(type, fn) {
      if (typeof fn !== 'function') return;
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) { this._listeners.get(type)?.delete(fn); }
    dispatchEvent(ev) {
      const type = ev && ev.type;
      const fn = this['on' + type];
      if (typeof fn === 'function') { try { fn.call(this, ev); } catch (e) { logs.push(['error', 'xhr dispatch: ' + e.message]); } }
      for (const l of this._listeners.get(type) || []) { try { l.call(this, ev); } catch (e) { logs.push(['error', 'xhr listener: ' + e.message]); } }
      return true;
    }
    setRequestHeader() {}
    overrideMimeType() {}
    getAllResponseHeaders() { return ''; }
    getResponseHeader() { return null; }
    abort() { this.readyState = 0; }
    send(body) {
      (async () => {
        try {
          const res = await routedFetch(this._url, { method: this._method, body: body == null ? undefined : body });
          this.status = res.status;
          if (this.responseType === 'arraybuffer') {
            this.response = await res.arrayBuffer();
            this.responseText = '';
          } else {
            this.responseText = await res.text();
            this.response = this.responseType === 'json' ? JSON.parse(this.responseText) : this.responseText;
          }
          this.readyState = 4;
          this.dispatchEvent({ type: 'load', target: this, currentTarget: this, lengthComputable: true, loaded: 1, total: 1 });
          this.dispatchEvent({ type: 'readystatechange', target: this, currentTarget: this });
          this.dispatchEvent({ type: 'loadend', target: this, currentTarget: this, lengthComputable: true, loaded: 1, total: 1 });
        } catch (err) {
          this.readyState = 4; this.status = 0;
          this.dispatchEvent({ type: 'error', target: this, currentTarget: this });
          this.dispatchEvent({ type: 'readystatechange', target: this, currentTarget: this });
          this.dispatchEvent({ type: 'loadend', target: this, currentTarget: this });
        }
      })();
    }
  }

  class WSStub {
    constructor(url) {
      this.url = String(url); this.readyState = 0; this.protocol = ''; this.extensions = '';
      this.binaryType = 'blob'; this.bufferedAmount = 0;
      this.onopen = null; this.onmessage = null; this.onclose = null; this.onerror = null;
      queueMicrotask(() => {
        if (this.readyState !== 0) return;
        this.readyState = 1;
        try { if (this.onopen) this.onopen({ type: 'open', target: this }); } catch (e) { logs.push(['error', 'ws open: ' + e.message]); }
      });
    }
    send(raw) {
      queueMicrotask(() => {
        if (this.readyState !== 1) return;
        try { if (this.onmessage) this.onmessage({ type: 'message', data: String(raw), target: this, origin: '' }); }
        catch (e) { logs.push(['error', 'ws message: ' + e.message]); }
      });
    }
    close() {
      this.readyState = 3;
      queueMicrotask(() => { try { if (this.onclose) this.onclose({ type: 'close', code: 1000, reason: '', wasClean: true, target: this }); } catch {} });
    }
  }

  const storeMap = () => {
    const m = new Map();
    return {
      getItem: k => (m.has(String(k)) ? m.get(String(k)) : null),
      setItem: (k, v) => { m.set(String(k), String(v)); },
      removeItem: k => { m.delete(String(k)); },
      clear: () => m.clear(),
      key: i => Array.from(m.keys())[i] ?? null,
      get length() { return m.size; },
    };
  };

  class ElementStub {
    constructor() { this._src = ''; this.style = {}; this.childNodes = []; this.parentNode = null; this.tagName = 'STUB'; }
    get src() { return this._src; }
    set src(v) { this._src = String(v); }
    setAttribute(k, v) { if (k === 'src') this._src = String(v); else this[k] = v; }
    getAttribute(k) { return k === 'src' ? this._src : (this[k] ?? null); }
    removeAttribute(k) { delete this[k]; }
    appendChild(c) { this.childNodes.push(c); if (c && typeof c === 'object') c.parentNode = this; return c; }
    append(...nodes) { for (const c of nodes) this.appendChild(c); }
    prepend(...nodes) { for (const c of nodes.slice().reverse()) { this.childNodes.unshift(c); if (c && typeof c === 'object') c.parentNode = this; } }
    removeChild(c) { const i = this.childNodes.indexOf(c); if (i >= 0) this.childNodes.splice(i, 1); return c; }
    remove() { if (this.parentNode && this.parentNode.removeChild) this.parentNode.removeChild(this); }
    insertBefore(c) { this.childNodes.unshift(c); return c; }
    focus() {}
    addEventListener() {}
    removeEventListener() {}
    dispatchEvent() { return true; }
  }
  const makeTagClass = () => class extends ElementStub {};

  const crownEls = {
    status: { textContent: '', style: {}, setAttribute() {}, append() {} },
    'game-frame': { src: '', style: {}, setAttribute() {}, contentWindow: { postMessage() {} }, addEventListener() {}, removeEventListener() {} },
  };
  const documentStub = {
    readyState: 'complete',
    createElement: tag => {
      const el = new ElementStub();
      el.tagName = String(tag || 'div').toUpperCase();
      return el;
    },
    createElementNS: (_ns, tag) => documentStub.createElement(tag),
    getElementById: id => crownEls[id] || null,
    getElementsByClassName: () => [],
    getElementsByTagName: () => [],
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {}, removeEventListener() {},
    dispatchEvent() { return true; },
    body: { appendChild() {}, append() {}, prepend() {}, removeChild() {}, insertBefore() {}, style: {} },
    head: { appendChild() {}, append() {}, prepend() {}, removeChild() {} },
    documentElement: { style: {}, appendChild() {}, append() {}, removeChild() {} },
    createEvent: () => ({ initEvent() {}, preventDefault() {} }),
    location: loc,
  };

  const sandbox = {
    console: consoleStub,
    location: loc,
    Element: ElementStub,
    HTMLElement: ElementStub,
    HTMLScriptElement: makeTagClass(),
    HTMLIFrameElement: makeTagClass(),
    HTMLImageElement: makeTagClass(),
    origin: SITE,
    navigator: { userAgent: 'node-vm-test', language: 'ru', languages: ['ru'], sendBeacon: () => true, platform: 'Linux', onLine: true },
    localStorage: storeMap(),
    sessionStorage: storeMap(),
    document: documentStub,
    fetch: routedFetch,
    XMLHttpRequest: XHRStub,
    WebSocket: WSStub,
    Event, EventTarget, MessageEvent,
    CloseEvent: (typeof CloseEvent !== 'undefined' ? CloseEvent : class CloseEvent extends Event {
      constructor(type, init = {}) { super(type); this.code = init.code ?? 0; this.reason = init.reason ?? ''; this.wasClean = !!init.wasClean; }
    }),
    ProgressEvent: (typeof ProgressEvent !== 'undefined' ? ProgressEvent : class ProgressEvent extends Event {
      constructor(type, init = {}) { super(type); this.lengthComputable = !!init.lengthComputable; this.loaded = init.loaded ?? 0; this.total = init.total ?? 0; }
    }),
    DOMException,
    crypto: globalThis.crypto,
    atob: s => Buffer.from(String(s), 'base64').toString('binary'),
    btoa: s => Buffer.from(String(s), 'binary').toString('base64'),
    TextEncoder, TextDecoder,
    URL, URLSearchParams,
    Blob, FormData: (typeof FormData !== 'undefined' ? FormData : class FormData {}),
    Response, Request, Headers,
    structuredClone,
    queueMicrotask,
    setTimeout, clearTimeout, setInterval, clearInterval, setImmediate, clearImmediate,
    performance: globalThis.performance,
    process: undefined,
    Buffer: undefined,
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() { return true; },
    AURUM: null,
    __test: { logs, mock, opts, dir, mode },
    __fail: null,
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.top = sandbox;
  sandbox.parent = sandbox;
  sandbox.frames = sandbox;
  sandbox.globalThis = sandbox;

  let last = null;
  sandbox.AURUM = {
    game: gameId,
    cfg: { game: gameId, site: SITE, token: user.token },
    async start() {
      const r = await routedFetch(SITE + '/api/sync/start?game=' + encodeURIComponent(gameId), { method: 'GET' });
      const d = await r.json();
      last = { id: null, win: 0, balance: d.balance };
      return d.balance;
    },
    async topup(v) {
      const r = await routedFetch(SITE + '/api/sync/topup', { method: 'POST', body: JSON.stringify({ amount: v || 2500000 }) });
      const d = await r.json(); last = { id: null, win: 0, balance: d.balance }; return d.balance;
    },
    async spin(bet) {
      const r = await routedFetch(SITE + '/api/sync/spin', { method: 'POST', body: JSON.stringify({ game: gameId, bet: r2(bet) }) });
      const d = await r.json();
      if (d.error) throw new Error('AURUM spin: ' + d.error + ' ' + (d.message || ''));
      last = d; return d.balance;
    },
    outcome() { return last || { id: null, win: 0, balance: null }; },
    async settle(win) {
      if (!last || last.id == null) return last ? last.balance : null;
      const r = await routedFetch(SITE + '/api/sync/settle', { method: 'POST', body: JSON.stringify({ id: last.id, win: r2(win) }) });
      const d = await r.json();
      if (d.balance != null) last.balance = d.balance;
      return d.balance;
    },
  };

  const ctx = vm.createContext(sandbox, { name: 'game:' + gameId });
  return { sandbox, ctx, logs, mock, loc };
}

function loadBridge(env, gameId) {
  const dir = path.join(ROOT, 'games', gameId);
  const cand = [];
  const walk = d => {
    for (const n of fs.readdirSync(d)) {
      const p = path.join(d, n);
      const st = fs.statSync(p);
      if (st.isDirectory()) { if (n !== 'node_modules' && n !== 'gc') walk(p); }
      else if (n.endsWith('.js') && n.includes('bridge')) cand.push(p);
    }
  };
  walk(dir);
  if (!cand.length) throw new Error('bridge not found in ' + dir);
  cand.sort((a, b) => a.length - b.length);
  for (const suffix of ['mock-data.js', 'fixtures.js', 'protocol.js']) {
    const dep = cand[0].replace(/bridge\.js$/, suffix);
    if (dep !== cand[0] && fs.existsSync(dep)) {
      vm.runInContext(fs.readFileSync(dep, 'utf8'), env.ctx, { filename: dep });
    }
  }
  const code = fs.readFileSync(cand[0], 'utf8');
  vm.runInContext(code, env.ctx, { filename: cand[0] });
  return cand[0];
}

/* ---------- драйверы ---------- */
const labOf = env => {
  const s = env.sandbox;
  for (const k of Object.getOwnPropertyNames(s)) {
    if (k.startsWith('__') && k.endsWith('VisualLab') || k === '__rabbitLocal' || k.endsWith('Local') || k.endsWith('Lab')) {
      const v = s[k];
      if (v && typeof v.getState === 'function') return { name: k, getState: v.getState };
    }
  }
  return null;
};
const cloneState = lab => { try { return lab ? lab.getState() : null; } catch { return null; } };

async function pragmaticDriver(env, gameId, targetSpins, issues) {
  const post = async params => {
    const body = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v != null) body.set(k, String(v));
    const r = await env.sandbox.fetch('/gameService', { method: 'POST', body });
    const text = await r.text();
    return new URLSearchParams(text);
  };
  const cfg = {
    '03-gates-olympus-1000': { c: '0.2', l: '20', bl: '0', pur: { mode: 'once', value: '1' }, purBet: 400 },
    '04-gates-olympus': { c: '0.2', l: '20', bl: '0', pur: { mode: 'once', value: '1' }, purBet: 400 },
    '05-sugar-rush-1000': { c: '0.2', l: '20', pur: { mode: 'once', value: '1' }, purBet: 2000 },
    '06-big-bass-splash': { c: '0.2', l: '10', pur: { mode: 'once', value: '1' }, purBet: 200 },
    '08-gates-super-scatter': { c: '0.2', l: '20', bl: '0', pur: { mode: 'once', value: '1' }, purBet: 2000 },
    '09-sweet-bonanza-1000': { c: '0.2', l: '20', bl: '0', pur: { mode: 'once', value: '1' }, purBet: 2000 },
    '10-big-bass-bonanza': { c: '0.2', l: '10', bl: '0' },
    '12-zeus-vs-hades': { c: '0.2', l: '15', ind: '0', pur: { mode: 'once', value: '1' }, bet: 2, purBet: 300 },
    '20-book-of-the-fallen': { c: '0.2', l: '10', ind: '0', pur: { mode: 'once', value: '0', ind: '0' }, purBet: 20 },
  }[gameId];
  const lab = labOf(env);
  let counter = 0;
  const base = { action: '', c: cfg.c, l: cfg.l, index: '0', bl: cfg.bl, ind: cfg.ind };
  const init = await post({ ...base, action: 'doInit', counter: counter++ });
  if (init.get('e') === '1') { issues.push('doInit: ' + init.get('es')); return { spins: 0 }; }
  let balance = r2(Number(String(init.get('balance') || '0').replace(/,/g, '')));
  let action = 'doSpin';
  let spins = 0, purchases = 0, bonusSteps = 0, cycleStart = null, cycleBet = null, cycleDelta = null;
  const target = targetSpins;
  while (spins < target || action !== 'doSpin') {
    if (spins > target + 400) { issues.push('driver: bonus не завершается'); break; }
    const params = { ...base, action, counter: counter++ };
    const pendNow = cloneState(lab) && cloneState(lab).pending;
    if (cfg.pur && action === 'doSpin' && spins >= Math.min(5, target - 1) && purchases === 0 && cycleStart == null && !pendNow) {
      params.pur = cfg.pur.value;
      if (cfg.pur.ind != null) params.ind = cfg.pur.ind;
      if (gameId === '12-zeus-vs-hades') params.ind = '1';
      if (gameId === '20-book-of-the-fallen') params.ind = '0';
    }
    if (action === 'doMysteryScatter') params.ind = '3';
    let rep;
    try { rep = await post(params); }
    catch (err) {
      const msg = String(err && err.message || err);
      if (/purchase|bonus|stake/i.test(msg) && params.pur) {
        purchases = -1;
        action = 'doSpin';
        continue;
      }
      issues.push('fetch: ' + msg.slice(0, 120)); break;
    }
    const errFlag = rep.get('e') === '1' || rep.get('error');
    if (errFlag) {
      const msg = rep.get('es') || rep.get('error') || 'unknown';
      if (params.pur && /purchase|bonus|stake|feature/i.test(msg)) { purchases = -1; action = 'doSpin'; continue; }
      issues.push(`step ${action}#${counter}: ${msg.slice(0, 140)}`); break;
    }
    const isSpin = action === 'doSpin' && !params.pur;
    const isPurchase = !!params.pur;
    if (isSpin) spins++;
    if (isPurchase) purchases++;
    if (action === 'doCollect' || action === 'doBonus') bonusSteps++;
    const bal = r2(Number(String(rep.get('balance') || '0').replace(/,/g, '')));
    const prev = balance;
    const na = rep.get('na');
    const stNow = cloneState(lab);
    const hasPending = !!pendNow;
    const normBet = r2(Number(cfg.c) * Number(cfg.l));
    const wNow = r2(Number(String(rep.get('w') || '0').replace(/,/g, '')) || 0);
    const isStep = hasPending && (isSpin || action === 'doBonus' || action === 'doMysteryScatter');
    if (isStep) {
      if (Math.abs(bal - prev) > 0.011) {
        issues.push(`шаг бонуса изменил баланс: ${prev} → ${bal}`);
      }
      if (na === 's' && !stNow?.pending && cycleStart != null) {
        const delta = r2(bal - cycleStart);
        if (cycleBet != null && Math.abs(delta - cycleDelta) > 0.011 && Math.abs(delta - (-cycleBet)) > 0.011) {
          issues.push(`цикл без collect: Δ=${delta} != trigger(${cycleDelta}) или -bet(${cycleBet})`);
        }
        cycleStart = null; cycleBet = null; cycleDelta = null;
      }
    } else if ((isSpin || isPurchase) && cycleStart == null) {
      cycleStart = prev;
      cycleBet = isPurchase ? (cfg.purBet != null ? cfg.purBet : null) : (cfg.bet != null ? cfg.bet : normBet);
      cycleDelta = r2(bal - prev);
      if (na === 's' && !hasPending && !stNow?.pending) {
        const delta = cycleDelta;
        const expected = r2(-cycleBet + wNow);
        if (Math.abs(delta - expected) > 0.011)
          issues.push(`loss-цикл: Δ=${delta} != -bet(${cycleBet})+w(${wNow}) = ${expected}`);
        cycleStart = null; cycleBet = null; cycleDelta = null;
      }
    } else if (action === 'doCollect' && cycleStart != null) {
      const lastWin = r2(Number(stNow && stNow.lastWin) || 0);
      const delta = r2(bal - cycleStart);
      const okNow = cycleBet != null && (
        Math.abs(delta - cycleDelta) <= 0.011 ||
        Math.abs(delta - r2(-cycleBet + lastWin)) <= 0.011);
      if (!okNow) {
        issues.push(`цикл: Δ=${delta} != trigger(${cycleDelta}) или -bet(${cycleBet})+win(${lastWin}) = ${r2(-cycleBet + lastWin)}`);
      }
      if (lastWin < 0) issues.push('отрицательный выигрыш');
      cycleStart = null; cycleBet = null; cycleDelta = null;
    }
    balance = bal;
    action = na === 'c' ? 'doCollect' : na === 'b' ? 'doBonus' : na === 'm' ? 'doMysteryScatter' : 'doSpin';
    if (isSpin && spins >= target && action === 'doSpin') break;
  }
  const st = cloneState(lab);
  const evs = st && Array.isArray(st.events) ? st.events : [];
  const featureEvents = evs.filter(e => /natural|super|purchase|buy|bonus|collect|mystery/i.test(String(e)));
  return { spins, purchases, bonusSteps, featureEvents: featureEvents.length, balance, lab: lab && lab.name };
}

async function hotDriver(env, gameId, targetSpins, issues) {
  const lab = labOf(env);
  const j = async body => {
    const r = await env.sandbox.fetch('/pf', { method: 'POST', body: JSON.stringify(body) });
    return r.json();
  };
  const init = await j({ game: { action: 'init' }, portmessage: {} });
  if (init.error) { issues.push('init: ' + init.error); return { spins: 0 }; }
  let balance = r2(init.header && init.header.player && init.header.player.displaybalance);
  let spins = 0, freeSteps = 0;
  for (let i = 0; i < targetSpins * 15 && spins < targetSpins; i++) {
    const st = cloneState(lab);
    const inFree = !!(st && st.pending);
    const pm = { coinValue: 0.05, betLevel: 1, numLines: 15, gameMode: inFree ? 'free' : 'base' };
    const rep = await j({ game: { action: 'game' }, portmessage: pm });
    if (rep.error) { issues.push(`spin#${i}: ${String(rep.error).slice(0, 120)}`); break; }
    const nb = r2(rep.header && rep.header.player && rep.header.player.displaybalance);
    if (nb == null || Number.isNaN(nb)) { issues.push(`spin#${i}: no balance`); break; }
    balance = nb;
    if (inFree) freeSteps++;
    else spins++;
  }
  // Завершаем висящий бонусный цикл, если начался на последнем спине
  while (cloneState(lab)?.pending && freeSteps < 100) {
    const rep = await j({ game: { action: 'game' }, portmessage: { coinValue: 0.05, betLevel: 1, numLines: 15, gameMode: 'free' } });
    if (rep.error) break;
    balance = r2(rep.header && rep.header.player && rep.header.player.displaybalance);
    freeSteps++;
  }
  return { spins, freeSteps, balance };
}

async function rabbitDriver(env, gameId, targetSpins, issues) {
  const xhr = (url, body) => new Promise((resolve, reject) => {
    const x = new env.sandbox.XMLHttpRequest();
    x.open('POST', url);
    x.onload = () => { try { resolve(JSON.parse(x.responseText)); } catch (e) { reject(new Error('bad json: ' + x.responseText.slice(0, 80))); } };
    x.onerror = () => reject(new Error('xhr error ' + url));
    x.send(body == null ? undefined : JSON.stringify(body));
  });
  const start = await xhr('/kaga/rmp/startGame', {});
  if (start.e) { issues.push('start: ' + start.es); return { spins: 0 }; }
  await xhr('/kaga/command/preconfig', {});
  await xhr('/kaga/command/selectGame', {});
  let balance = r2(start.cr != null ? start.cr : start.balance);
  if (Number.isNaN(balance)) balance = 10000;
  let spins = 0, cps = null;
  for (const cand of [5, 10, 20, 50, 100]) {
    const rep = await xhr('/kaga/command/spin', { cps: cand, sel: 5, dn: 0.01, atb: 0 });
    if (rep.e) continue;
    cps = cand; spins++; balance = r2(rep.cr);
    break;
  }
  if (cps == null) { issues.push('spin: ни одна ставка не принята'); return { spins: 0 }; }
  while (spins < targetSpins) {
    const rep = await xhr('/kaga/command/spin', { cps, sel: 5, dn: 0.01, atb: 0 });
    if (rep.e) { issues.push(`spin#${spins}: ${rep.es || rep.ec}`); break; }
    balance = r2(rep.cr);
    spins++;
  }
  return { spins, balance, cps };
}

async function bodDriver(env, gameId, targetSpins, issues) {
  const lab = labOf(env);
  const xhr = (body) => new Promise((resolve, reject) => {
    const x = new env.sandbox.XMLHttpRequest();
    x.open('POST', '/offline/flyp');
    x.onload = () => resolve(x.responseText);
    x.onerror = () => reject(new Error('xhr error flyp'));
    x.send(body);
  });
  const parseBalance = text => {
    const m = /52 (\d+) 0 0/.exec(text);
    return m ? r2(Number(m[1])) : null;
  };
  const init = await xhr('t\r\n\r\n104');
  let balance = parseBalance(init);
  if (balance == null) { issues.push('init: no balance in ' + init.slice(0, 60)); return { spins: 0 }; }
  let spins = 0, bonusSteps = 0, stepN = 0;
  const finishPending = async () => {
    let guard = 0;
    while (cloneState(lab)?.pending && guard++ < 500) {
      const st = cloneState(lab);
      if (st.pending.kind === 'win') {
        const t = await xhr('t\r\n\r\n4 0');
        const b = parseBalance(t); if (b != null) balance = b;
        bonusSteps++;
      } else if (st.pending.kind === 'bonus') {
        if (!st.pending.ready) { await xhr('t\r\n\r\n2 6'); bonusSteps++; stepN = 0; }
        else if (stepN <= st.pending.frames) {
          await xhr(`t\r\n\r\n7 ${stepN++}`);
          bonusSteps++;
        } else {
          const t = await xhr('t\r\n\r\n4 0');
          const b = parseBalance(t); if (b != null) balance = b;
          bonusSteps++; stepN = 0;
        }
      }
    }
  };
  while (spins < targetSpins) {
    await finishPending();
    const t = await xhr('t\r\n\r\n1 1 1 1');
    if (t.includes('Unsupported local stake')) { issues.push('stake rejected'); break; }
    spins++;
    const beforeFinishBal = parseBalance(t);
    await finishPending();
    const stAfter = cloneState(lab);
    if (beforeFinishBal != null) balance = beforeFinishBal;
    else if (stAfter && Number.isFinite(stAfter.balance)) balance = r2(stAfter.balance / 100);
    else { issues.push(`spin#${spins}: no balance in reply`); break; }
  }
  await finishPending();
  return { spins, balance, bonusSteps };
}

async function walkingDriver(env, gameId, targetSpins, issues) {
  const lab = labOf(env);
  const socket = new env.sandbox.WebSocket(env.loc.origin.replace(/^http/, 'ws') + '/socket.io/1/websocket/offline-demo');
  let waited = 0;
  while (socket.readyState !== 1 && waited++ < 100) await sleep(5);
  if (socket.readyState !== 1) { issues.push('ws: не открыт'); return { spins: 0 }; }

  const waitReply = pred => new Promise((resolve, reject) => {
    const to = setTimeout(() => reject(new Error('ws timeout')), 4000);
    const h = ev => {
      try {
        const raw = String(ev.data || '');
        if (!raw.startsWith('3:::')) return;
        const m = JSON.parse(raw.slice(4));
        if (pred(m)) { clearTimeout(to); socket.removeEventListener('message', h); resolve(m); }
      } catch {}
    };
    socket.addEventListener('message', h);
  });
  const send = (data, pred) => {
    const corr = 'c' + Math.random().toString(36).slice(2, 8);
    const p = waitReply(m => m.correlationId === corr && (!pred || pred(m)));
    socket.send('3:::' + JSON.stringify({ data, correlationId: corr }));
    return p;
  };
  let st;
  try {
    st = await send({ _type: 'InitGameSession', real: 0 });
  } catch (e) { socket.close(); issues.push('init: ' + e.message); return { spins: 0 }; }
  const balOf = m => {
    try {
      const d = typeof m.data === 'string' ? JSON.parse(m.data) : m.data;
      const b = d && d.balance && d.balance[0] && d.balance[0].amount;
      return b != null ? r2(b) : null;
    } catch { return null; }
  };
  let balance = balOf(st) ?? 10000;
  let spins = 0, steps = 0;
  const finishPending = async () => {
    while (cloneState(lab)?.pending && steps < 500) {
      await send({ _type: 'com.pt.casino.platform.game.GameCommand', gameData: { ID: 48775 }, betCost: null, parameters: null });
      steps++;
    }
  };
  while (spins < targetSpins) {
    await finishPending();
    try {
      const rep = await send({ _type: 'com.pt.casino.platform.game.GameCommand', gameData: { ID: 40021 }, betCost: 100, parameters: null });
      const b = balOf(rep);
      if (b != null) balance = b;
      spins++;
    } catch (e) { issues.push(`spin#${spins}: ${e.message}`); break; }
  }
  await finishPending();
  socket.close();
  return { spins, balance, steps };
}

async function banditDriver(env, gameId, targetSpins, issues) {
  const xhr = (p, body) => new Promise((resolve, reject) => {
    const x = new env.sandbox.XMLHttpRequest();
    x.open('POST', p);
    x.onload = () => { try { resolve(JSON.parse(x.responseText)); } catch (e) { reject(new Error('bad json ' + x.responseText.slice(0, 60))); } };
    x.onerror = () => reject(new Error('xhr error ' + p));
    x.send(body == null ? undefined : JSON.stringify(body));
  });
  const auth = await xhr('local-api/play/authenticate', {});
  if (auth.statusCode && auth.statusCode !== 0) { issues.push('auth: ' + auth.statusMessage); return { spins: 0 }; }
  let balance = r2(Number(auth.accountBalance && auth.accountBalance.balance));
  const bets = (auth.betLevels || []).map(Number).filter(x => x >= 0.1 && x <= 1000);
  const stake = bets.length ? Math.min(...bets) : 20;
  let spins = 0;
  while (spins < targetSpins) {
    const betReq =
      targetSpins >= 100 && spins === 2
        ? { betAmount: stake, buyBonus: 'mod_bonus' }
        : targetSpins >= 100 && spins === 3
          ? { betAmount: stake, buyBonus: 'fs_consume' }
          : { betAmount: stake };
    const rep = await xhr('local-api/play/bet', { bets: [betReq] });
    if (rep.statusCode && rep.statusCode !== 0) { issues.push(`spin#${spins}: ${rep.statusMessage}`); break; }
    balance = r2(Number(rep.accountBalance.balance));
    spins++;
    if (rep.round && rep.round.status === 'wfwpc') {
      const done = await xhr('local-api/play/bet', { continueInstructions: { action: 'win_presentation_complete' }, roundId: rep.round.roundId });
      if (done.statusCode && done.statusCode !== 0) issues.push(`collect#${spins}: ${done.statusMessage}`);
      else balance = r2(Number(done.accountBalance.balance));
    }
  }
  return { spins, balance, stake };
}

async function eruptionDriver(env, gameId, targetSpins, issues) {
  const lab = labOf(env);
  const j = async (ep, body) => {
    const r = await env.sandbox.fetch('/skb/' + ep, { method: 'POST', body: body == null ? '{}' : JSON.stringify(body) });
    return r.json();
  };
  await j('authenticate');
  await j('currency');
  const init = await j('initstate');
  let txId = init?.RGSResponse?.GameLogicResponse?.OutcomeDetail?.TransactionId;
  if (!txId) { issues.push('initstate: нет TransactionId'); return { spins: 0 }; }
  await j('paytable');
  const bet = 6;
  let spins = 0, steps = 0;
  const playOne = async () => {
    const rep = await j('play', { ActionInput: { Action: 'play' }, PatternSliderInput: { BetPerPattern: bet, PatternsBet: 20 }, TransactionId: txId });
    const g = rep?.RGSResponse?.GameLogicResponse;
    if (!g?.OutcomeDetail?.TransactionId) throw new Error('bad play reply');
    txId = g.OutcomeDetail.TransactionId;
    return g;
  };
  while (spins < targetSpins) {
    try {
      await playOne();
      spins++;
      while (cloneState(lab)?.feature && steps < 400) {
        await playOne();
        steps++;
      }
    } catch (e) { issues.push(`spin#${spins}: ${e.message.slice(0, 100)}`); break; }
  }
  return { spins, steps, bet };
}

async function endorphinaDriver(env, gameId, targetSpins, issues) {
  const lab = labOf(env);
  const socket = new env.sandbox.WebSocket('ws://' + env.loc.host + '/offline/endpoint');
  let waited = 0;
  while (socket.readyState !== 1 && waited++ < 100) await sleep(5);
  if (socket.readyState !== 1) { issues.push('ws: не открыт'); return { spins: 0 }; }

  let reqId = 1;
  const call = (method, payload) => new Promise((resolve, reject) => {
    const id = String(reqId++);
    const to = setTimeout(() => reject(new Error('timeout ' + method)), 4000);
    const h = ev => {
      try {
        const m = JSON.parse(ev.data);
        if (m['@type'] === 'MethodInvocation' && m.requestId === id) {
          clearTimeout(to); socket.removeEventListener('message', h); resolve(m.payload);
        }
      } catch {}
    };
    socket.addEventListener('message', h);
    socket.send(JSON.stringify({ method, payload, requestId: id }));
  });
  await call('GET_LAST_GAME', null);
  let balance = null, spins = 0, steps = 0;
  const bet = { '@type': 'logic.api.gamelogic.slot.Slot_Betting_Parameters', bet_per_line: 1, denom: 0.01, num_of_lines: 5, extra_bet: 0, bonusId: '' };
  while (spins < targetSpins) {
    try {
      let rep = await call('START_GAME', bet);
      if (!rep || rep['@type'] !== 'GameResponse') { issues.push('START_GAME: ' + JSON.stringify(rep).slice(0, 100)); break; }
      if (rep.balance && rep.balance.balance != null) balance = r2(rep.balance.balance);
      spins++;
      if (cloneState(lab)?.cycleId != null) {
        let hist = await call('END_FEATURE', null);
        if (gameId === '19-crown-coins') {
          const feat = hist?.features?.find(f => f.feature_id === 'RABBITS_WIN' && f.status === 'NOT_STARTED');
          if (feat) {
            let cur = await call('START_FEATURE', ['logic.api.gamelogic.FeatureID', 'RABBITS_WIN']);
            let guard = 0;
            const triesLeft = x => Number(x?.state?.current_state?.tries ?? x?.current_state?.tries ?? 0);
            while (triesLeft(cur) > 0 && guard++ < 60) {
              cur = await call('STEP_FEATURE', { '@type': 'logic.api.gamelogic.rabbits.Rabbits_Action', action: String((guard + spins) % 3) });
              steps++;
            }
            await call('END_FEATURE', null);
          }
        }
        const g = await call('END_GAME', null);
        if (g?.balance?.balance != null) balance = r2(g.balance.balance);
      }
    } catch (e) { issues.push(`spin#${spins}: ${e.message}`); break; }
  }
  socket.close();
  return { spins, balance, steps };
}

async function pgDriver(env, gameId, targetSpins, issues) {
  const lab = labOf(env);
  const vint = n => { const o = []; n = Math.floor(n); if (n < 0) n = 0; while (n > 127) { o.push((n & 127) | 128); n >>>= 7; } o.push(n); return o; };
  const f64 = n => { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, n, true); return Array.from(b); };
  const encode = (coin, level, sid) => {
    const sidB = Array.from(new TextEncoder().encode(sid));
    const P = [
      ...vint((5 << 3) | 2), ...vint(sidB.length), ...sidB,
      ...vint((21 << 3) | 1), ...f64(coin),
      ...vint((22 << 3) | 0), ...vint(level),
    ];
    const key = 7;
    let a = BigInt(key + 9), b = a + 1n;
    const rng = max => { let x = a, y = b; a = y; x ^= x << 23n; x ^= x >> 17n; x ^= y; x ^= y >> 26n; b = x; return Number((y + x) % BigInt(max)); };
    const arr = P.slice();
    for (let i = arr.length - 1; i > 0; i--) { const j = rng(i + 1); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    arr.splice(9 % arr.length, 0, key);
    return Uint8Array.from(arr);
  };
  const xhr = (url, body) => new Promise((resolve, reject) => {
    const x = new env.sandbox.XMLHttpRequest();
    x.responseType = 'arraybuffer';
    x.open('POST', url);
    x.onload = () => resolve(new Uint8Array(x.response));
    x.onerror = () => reject(new Error('xhr error ' + url));
    try { x.send(body); } catch (e) { reject(e); }
  });
  await xhr('/web-api/test/fortune-tiger/v1/GameInfo/Get', encode(0.03, 1, 'tg-info'));
  let spins = 0, steps = 0, reqSeq = 0;
  while (spins < targetSpins) {
    try {
      const buf = await xhr('/web-api/test/fortune-tiger/v1/Spin', encode(0.03, 1, 'tg-' + (++reqSeq)));
      if (!buf || !buf.length) { issues.push(`spin#${spins}: empty reply`); break; }
      spins++;
      while (cloneState(lab)?.pending && steps < 100) {
        const b2 = await xhr('/web-api/test/fortune-tiger/v1/Spin', encode(0.03, 1, 'tg-' + (++reqSeq)));
        if (!b2 || !b2.length) break;
        steps++;
      }
    } catch (e) { issues.push(`spin#${spins}: ${e.message}`); break; }
  }
  return { spins, steps };
}

async function oxDriver(env, gameId, targetSpins, issues) {
  const sum = 17;
  const vint = value => { let n = BigInt.asUintN(64, BigInt(value)); const o = []; while (n >= 128n) { o.push(Number((n & 127n) | 128n)); n >>= 7n; } o.push(Number(n)); return o; };
  const f64 = n => { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, n, true); return Array.from(b); };
  const makeRng = seed => { let a = BigInt(seed), b = a + 1n; return max => { let x = a, y = b; a = y; x ^= x << 23n; x ^= x >> 17n; x ^= y; x ^= y >> 26n; b = x; return Number((y + x) % BigInt(max)); }; };
  const encode = (coin, level, sid) => {
    const sidB = Array.from(new TextEncoder().encode(sid));
    const P = [
      ...vint((3 << 3) | 0), ...vint(1),
      ...vint((5 << 3) | 2), ...vint(sidB.length), ...sidB,
      ...vint((21 << 3) | 1), ...f64(coin),
      ...vint((22 << 3) | 0), ...vint(level),
    ];
    const key = 7, r = makeRng(key + sum);
    const a = P.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = r(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    a.splice(sum % a.length, 0, key);
    return Uint8Array.from(a);
  };
  const decode = bytes => {
    const a = Array.from(bytes), key = a[sum % (a.length - 1)];
    a.splice(sum % (a.length - 1), 1);
    const r = makeRng(key + sum), order = new Array(a.length - 1);
    for (let i = a.length - 1; i > 0; i--) order[i - 1] = r(i + 1);
    for (let i = 1; i < a.length; i++) { const j = order[i - 1]; [a[i], a[j]] = [a[j], a[i]]; }
    const b = Uint8Array.from(a), out = {}; let i = 0;
    const readV = () => { let n = 0n, sh = 0n; while (i < b.length) { const x = b[i++]; n |= BigInt(x & 127) << sh; if (!(x & 128)) return n; sh += 7n; } throw Error('trunc'); };
    while (i < b.length) {
      const tag = Number(readV()), n = tag >> 3, t = tag & 7;
      if (t === 0) out[n] = Number(readV());
      else if (t === 1) { out[n] = new DataView(b.buffer, b.byteOffset + i, 8).getFloat64(0, true); i += 8; }
      else if (t === 2) { const len = Number(readV()); out[n] = b.slice(i, i + len); i += len; }
    }
    return out;
  };
  const xhr = (path, body) => new Promise((resolve, reject) => {
    const x = new env.sandbox.XMLHttpRequest();
    x.responseType = 'arraybuffer';
    x.open('POST', path);
    x.onload = () => resolve(new Uint8Array(x.response));
    x.onerror = () => reject(new Error('xhr error'));
    try { x.send(body); } catch (e) { reject(e); }
  });
  await xhr('/game-api/fortune-ox/v4/GameInfo/Get', encode(0.3, 2, 'ox-info'));
  let spins = 0, steps = 0, reqId = 0;
  for (let s = 0; s < targetSpins; s++) {
    try {
      let rep = decode(await xhr('/game-api/fortune-ox/v4/Spin', encode(0.3, 2, 'ox-' + (++reqId))));
      spins++;
      while (rep[4] === 4) {
        steps++;
        rep = decode(await xhr('/game-api/fortune-ox/v4/Spin', encode(0.3, 2, 'ox-' + (++reqId))));
      }
    } catch (e) { issues.push(`spin#${spins}: ${e.message}`); break; }
  }
  return { spins, steps };
}

async function wbsDriver(env, gameId, targetSpins, issues) {
  const sum = 9;
  const vint = value => { let n = BigInt.asUintN(64, BigInt(value)); const o = []; while (n >= 128n) { o.push(Number((n & 127n) | 128n)); n >>= 7n; } o.push(Number(n)); return o; };
  const f64 = n => { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, n, true); return Array.from(b); };
  const makeRng = seed => { let a = BigInt(seed), b = a + 1n; return max => { let x = a, y = b; a = y; x ^= x << 23n; x ^= x >> 17n; x ^= y; x ^= y >> 26n; b = x; return Number((y + x) % BigInt(max)); }; };
  const encode = (coin, level, sid) => {
    const sidB = Array.from(new TextEncoder().encode(sid));
    const P = [
      ...vint((3 << 3) | 0), ...vint(1),
      ...vint((5 << 3) | 2), ...vint(sidB.length), ...sidB,
      ...vint((21 << 3) | 1), ...f64(coin),
      ...vint((22 << 3) | 0), ...vint(level),
    ];
    const key = 7, r = makeRng(key + sum);
    const a = P.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = r(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    a.splice(sum % a.length, 0, key);
    return Uint8Array.from(a);
  };
  const decode = bytes => {
    const a = Array.from(bytes), key = a[sum % (a.length - 1)];
    a.splice(sum % (a.length - 1), 1);
    const r = makeRng(key + sum), order = new Array(a.length - 1);
    for (let i = a.length - 1; i > 0; i--) order[i - 1] = r(i + 1);
    for (let i = 1; i < a.length; i++) { const j = order[i - 1]; [a[i], a[j]] = [a[j], a[i]]; }
    const b = Uint8Array.from(a), out = {}; let i = 0;
    const readV = () => { let n = 0n, sh = 0n; while (i < b.length) { const x = b[i++]; n |= BigInt(x & 127) << sh; if (!(x & 128)) return n; sh += 7n; } throw Error('trunc'); };
    while (i < b.length) {
      const tag = Number(readV()), n = tag >> 3, t = tag & 7;
      if (t === 0) out[n] = Number(readV());
      else if (t === 1) { out[n] = new DataView(b.buffer, b.byteOffset + i, 8).getFloat64(0, true); i += 8; }
      else if (t === 2) { const len = Number(readV()); out[n] = b.slice(i, i + len); i += len; }
    }
    return out;
  };
  const xhr = (path, body) => new Promise((resolve, reject) => {
    const x = new env.sandbox.XMLHttpRequest();
    x.responseType = 'arraybuffer';
    x.open('POST', path);
    x.onload = () => resolve(new Uint8Array(x.response));
    x.onerror = () => reject(new Error('xhr error'));
    try { x.send(body); } catch (e) { reject(e); }
  });
  await xhr('/game-api/wild-bounty-sd/v4/GameInfo/Get', encode(0.3, 2, 'wbs-info'));
  let spins = 0, steps = 0, reqId = 0;
  for (let s = 0; s < targetSpins; s++) {
    try {
      let rep = decode(await xhr('/game-api/wild-bounty-sd/v4/Spin', encode(0.3, 2, 'wbs-' + (++reqId))));
      spins++;
      while (rep[4] === 4 || rep[4] === 21 || rep[4] === 22) {
        steps++;
        rep = decode(await xhr('/game-api/wild-bounty-sd/v4/Spin', encode(0.3, 2, 'wbs-' + (++reqId))));
      }
    } catch (e) { issues.push(`spin#${spins}: ${e.message}`); break; }
  }
  return { spins, steps };
}

/* ---------- рантайм игры ---------- */
const GAMES = [
  ['01-fortune-tiger', 'pg'], ['02-hot-hot-fruit', 'hot'], ['03-gates-olympus-1000', 'pragmatic'],
  ['04-gates-olympus', 'pragmatic'], ['05-sugar-rush-1000', 'pragmatic'], ['06-big-bass-splash', 'pragmatic'],
  ['07-fortune-rabbit-ka', 'rabbit'], ['08-gates-super-scatter', 'pragmatic'], ['09-sweet-bonanza-1000', 'pragmatic'],
  ['10-big-bass-bonanza', 'pragmatic'], ['11-book-of-dead', 'bod'], ['12-zeus-vs-hades', 'pragmatic'],
  ['13-walking-dead-2', 'walking'], ['14-fortune-ox', 'ox'], ['15-wild-bounty-showdown', 'wbs'],
  ['16-shining-crown', 'crown'], ['17-le-bandit', 'bandit'], ['18-lucky-streak-3', 'endorphina'],
  ['19-crown-coins', 'endorphina'], ['20-book-of-the-fallen', 'pragmatic'], ['21-cash-eruption', 'eruption'],
];
const DRIVERS = {
  pragmatic: pragmaticDriver, hot: hotDriver, rabbit: rabbitDriver, bod: bodDriver,
  walking: walkingDriver, bandit: banditDriver, eruption: eruptionDriver,
  endorphina: endorphinaDriver, pg: pgDriver, ox: oxDriver, wbs: wbsDriver,
};

async function runGame(gameId, family) {
  const issues = [];
  let phaseA = {}, phaseB = null;
  if (family === 'crown') {
    try {
      const env = makeEnv(gameId, 'real');
      loadBridge(env, gameId);
      await sleep(300);
      const bal = await env.sandbox.AURUM.start();
      if (!(bal > 0)) issues.push('AURUM.start не вернул баланс');
      phaseA = { spins: 0, note: 'загрузка моста (iframe-клиент, спин вне браузера)' };
    } catch (e) { issues.push('load: ' + e.message); }
  } else {
    try {
      const envA = makeEnv(gameId, 'mock');
      loadBridge(envA, gameId);
      await sleep(300);

      phaseA = await DRIVERS[family](envA, gameId, MIN_SPINS, issues);
      if (globalThis.__mockFail) { issues.push('mockFail: ' + globalThis.__mockFail); globalThis.__mockFail = null; }
      const bad = envA.logs.filter(l => l[0] === 'error');
      if (bad.length) issues.push('console.error ×' + bad.length + ': ' + bad[0][1].slice(0, 120));
    } catch (e) { issues.push('phaseA: ' + e.message); }
    try {
      const envB = makeEnv(gameId, 'real');
      loadBridge(envB, gameId);
      await sleep(300);
      const getState = async () => {
        const r = await fetch(SITE + '/api/sync/start?game=' + encodeURIComponent(gameId), { headers: { Authorization: 'Bearer ' + user.token } });
        const d = await r.json();
        return { balance: r2(d.balance), nonce: Number(d.nonce) || 0 };
      };
      const before = await getState();
      const target = family === 'pragmatic' || family === 'pg' || family === 'ox' || family === 'wbs' || family === 'bandit' ? 10 : 5;
      const res = await DRIVERS[family](envB, gameId, target, issues);
      const after = await getState();
      phaseB = { spins: res.spins, before: before.balance, after: after.balance };
      if (!(after.balance >= 0) || Number.isNaN(after.balance)) issues.push('phaseB: баланс сервера не читается');
      if (res.spins > 0 && after.nonce <= before.nonce && after.balance === before.balance) issues.push('phaseB: баланс и nonce сервера не изменились после спинов');
      const badB = envB.logs.filter(l => l[0] === 'error');
      if (badB.length) issues.push('phaseB console.error ×' + badB.length + ': ' + badB[0][1].slice(0, 100));
    } catch (e) { issues.push('phaseB: ' + e.message); }
  }
  return { gameId, family, phaseA, phaseB, issues };
}

const results = [];
for (const [gameId, family] of GAMES) {
  if (ONLY && !ONLY.has(gameId)) continue;
  const t0 = Date.now();
  let r;
  try { r = await runGame(gameId, family); }
  catch (e) { r = { gameId, family, phaseA: {}, phaseB: null, issues: ['fatal: ' + e.message] }; }
  r.ms = Date.now() - t0;
  results.push(r);
  const ok = r.issues.length === 0;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${gameId.padEnd(26)} ${r.family.padEnd(12)} A:${JSON.stringify(r.phaseA).slice(0, 90)} B:${r.phaseB ? JSON.stringify(r.phaseB) : '-'} ${ok ? '' : '→ ' + r.issues.slice(0, 3).join(' | ')}`);
}

const fails = results.filter(r => r.issues.length);
console.log(`\n=== МОСТЫ: ${results.length - fails.length}/${results.length} OK ===`);
if (fails.length) {
  for (const f of fails) console.log(`  ${f.gameId}: ${f.issues.join(' ; ')}`);
}
process.exit(fails.length ? 1 : 0);
