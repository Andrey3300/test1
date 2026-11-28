#!/usr/bin/env python3
# Фаза C, фиксы: лаборатория на engine21 + buy-бонус в tumble-мостах (03,04,05,06,08,09).
import io, re, sys, os
os.chdir(r'E:\PlayDemo_Project')

def rd(p):
    with io.open(p, 'r', encoding='utf-8') as f: return f.read()
def wr(p, s):
    with io.open(p, 'w', encoding='utf-8', newline='') as f: f.write(s)
def rep(s, old, new, p, cnt=1):
    if s.count(old) != cnt: print('MISS/DUP', p, repr(old[:60]), s.count(old)); sys.exit(1)
    return s.replace(old, new)

# ---------- lib/admin.js ----------
p = 'lib/admin.js'; s = rd(p)
if 'engine21Sim' not in s:
    m = re.search(r"^.*from '\./sim21\.js';.*$", s, re.M)
    if not m: print('no sim21 import', p); sys.exit(1)
    s = s.replace(m.group(0), m.group(0) + "\nimport { engine21Supports, engine21Sim } from './engine21.js';", 1)
s = rep(s, """    if (!sim21Supports(g.id)) {
      return json(res, 200, {
        unsupported: true, seed: seedInput, gameId: g.id, gameName: g.name, rtpPub: g.rtpPub, measured, grade: mathGrade(g),
        message: 'Серверной математики для симуляции у этой игры нет: результат считает сам клиент провайдера. Реальный процент измеряется колонкой «Факт. RTP» по синхронным спинам игроков.',
      });
    }
    const spins = Math.max(1000, Math.min(500000, Math.floor(Number(body.spins) || 100000)));
    const stats = sim21Run(g.id, { spins, seed: seedNum });
    return json(res, 200, { ...stats, seed: seedInput, gameId: g.id, gameName: g.name, rtpPub: g.rtpPub, measured, grade: mathGrade(g) });""",
"""    const spins = Math.max(1000, Math.min(500000, Math.floor(Number(body.spins) || 100000)));
    if (sim21Supports(g.id)) {
      const stats = sim21Run(g.id, { spins, seed: seedNum });
      return json(res, 200, { ...stats, seed: seedInput, gameId: g.id, gameName: g.name, rtpPub: g.rtpPub, measured, grade: mathGrade(g) });
    }
    if (engine21Supports(g.id)) {
      const n = Math.min(spins, 100000), t0 = Date.now();
      const r = engine21Sim(g.id, n, Number(body.bet) || 1, seedNum);
      return json(res, 200, { engine21: true, totalRtp: round2(r.rtp * 100), hitPct: round2(r.hit * 100), fsPct: round2(r.fsFreq * 100), spins: n, ms: Date.now() - t0, engine: 'engine21 · Фаза C', seed: seedInput, gameId: g.id, gameName: g.name, rtpPub: g.rtpPub, measured, grade: mathGrade(g) });
    }
    return json(res, 200, {
      unsupported: true, seed: seedInput, gameId: g.id, gameName: g.name, rtpPub: g.rtpPub, measured, grade: mathGrade(g),
      message: 'Серверной математики для симуляции у этой игры нет: результат считает сам клиент провайдера. Реальный процент измеряется колонкой «Факт. RTP» по синхронным спинам игроков.',
    });""", p)
s = rep(s, "message: 'Воспроизведение спина доступно только для игр с серверной математикой (17/18/19): у остальных результат считает клиент провайдера.'",
"message: 'Полный перебор по сиду доступен для игр 17/18/19 (реальные ленты). В остальных играх Фаза C считает исход сервером при каждом спине; сверка — журнал спинов и колонка «Факт. RTP».'", p)
wr(p, s); print('OK', p)

# ---------- site/js/admin.js ----------
p = 'site/js/admin.js'; s = rd(p)
s = rep(s, """function drawLabResult(box, r) {
  if (r.unsupported) {""",
"""function drawLabResult(box, r) {
  if (r.engine21) {
    box.innerHTML = `<div class="card"><div class="card-h">${icon('chart', 15)} Результат симуляции <span class="sub">${esc(r.gameName)} · ${esc(r.engine)}</span></div><div class="card-b">
      <div class="rtp-dial">
        <div class="rtp-big gold-t">${r.totalRtp.toFixed(2)}<small>%</small></div>
        <div><div style="font-size:14px;font-weight:700">Итоговый RTP серверной модели (база + бонусы)</div>
        <div style="color:var(--dim);font-size:12px">Публичный RTP провайдера: <b class="gold-t">${r.rtpPub}%</b> — модель откалибрована к нему (lib/cal21.json). Фактический RTP игроков дотягивает коэффициент K (games.rtp_k) до целевого из настроек платформы.</div></div>
      </div>
      <div class="stat-cards">
        <div class="stat-card"><b>${r.hitPct.toFixed(2)}%</b><span>частота выигрышей</span></div>
        <div class="stat-card"><b>${r.fsPct.toFixed(2)}%</b><span>триггер бонуса (≈ 1 из ${Math.round(100 / Math.max(r.fsPct, 0.01))})</span></div>
        <div class="stat-card"><b>${fmtInt(r.spins)}</b><span>спинов симуляции</span></div>
        <div class="stat-card"><b>${r.measured.rtp == null ? '—' : r.measured.rtp + '%'}</b><span>факт. RTP (${fmtInt(r.measured.spins)} синхр. спинов)</span></div>
      </div></div></div>`;
    return;
  }
  if (r.unsupported) {""", p)
s = rep(s, """  api('/api/admin/lab/verify', { gameId: s.game_id, seed: s.seed, bet: s.bet, mode: s.mode || '' }).then(r => {
    const ok = Math.abs(r.totalWin - s.win) < 0.01;""",
"""  api('/api/admin/lab/verify', { gameId: s.game_id, seed: s.seed, bet: s.bet, mode: s.mode || '' }).then(r => {
    if (r.unsupported) { m.querySelector('#svm-res').innerHTML = `<div class="banner info" style="margin:0">${icon('info', 14)} ${esc(r.message)}</div>`; return; }
    const ok = Math.abs(r.totalWin - s.win) < 0.01;""", p)
wr(p, s); print('OK', p)

# ---------- bridges ----------
AURUM_OLD = "async spin(bet){acc=0;const j=await call('/api/sync/spin',{game,bet:toR(bet)});"
AURUM_NEW = "async spin(bet,buy){acc=0;const j=await call('/api/sync/spin',{game,bet:toR(bet),buy:buy?1:0});"
files = {
 'games/03-gates-olympus-1000/offline/gates-bridge.js': [("purchase&&q.get('pur')!=='0'", "purchase&&!['0','1'].includes(q.get('pur'))")],
 'games/04-gates-olympus/offline/gates-bridge.js': [("purchase&&q.get('pur')!=='0'", "purchase&&!['0','1'].includes(q.get('pur'))")],
 'games/06-big-bass-splash/offline/bass-bridge.js': [("purchase&&pur!=='0'", "purchase&&!['0','1'].includes(pur)")],
 'games/05-sugar-rush-1000/offline/sugar-bridge.js': [],
 'games/08-gates-super-scatter/offline/super-bridge.js': [],
 'games/09-sweet-bonanza-1000/offline/sweet-bridge.js': [],
}
for p, extra in files.items():
    s = rd(p)
    s = rep(s, AURUM_OLD, AURUM_NEW, p)
    n = s.count('await AURUM.spin(bet)')
    if n == 1: s = s.replace('await AURUM.spin(bet)', 'await AURUM.spin(bet,purchase?1:0)')
    else: print('spin-call count', p, n); sys.exit(1)
    s2 = re.sub(r"if\(!purchase&&(scenario!=='loss'&&o&&o\.win>0\)scale=o\.win/twM\(scenario\);)", r"if(\1", s)
    if s2 == s: print('WARN scale line not found (purchase scale left as-is):', p)
    s = s2
    for old, new in extra:
        s = rep(s, old, new, p)
    wr(p, s); print('OK', p)
print('ALL DONE')
