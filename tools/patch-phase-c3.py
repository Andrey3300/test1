#!/usr/bin/env python3
# Фаза C, батч 3: 01-fortune-tiger, 14-fortune-ox, 15-wild-bounty, 21-cash-eruption, 11-book-of-dead.
import io, sys, os
os.chdir(r'E:\PlayDemo_Project')

def patch(path, pairs):
    with io.open(path, 'r', encoding='utf-8') as f: s = f.read()
    for old, new in pairs:
        if old not in s: print('MISS', path, repr(old[:70])); sys.exit(1)
        if s.count(old) != 1: print('DUP', path, repr(old[:70])); sys.exit(1)
        s = s.replace(old, new)
    with io.open(path, 'w', encoding='utf-8', newline='') as f: f.write(s)
    print('OK', path)

PG_OLD = """    const winIndex = (r=>r<.14?0:r<.26?Math.min(1,data.wins.length-1):-1)(Math.random());
    const sample = winIndex < 0 ? null : data.wins[winIndex];
    const fields = parse(from64(sample ? sample.data : data.losses[(count-1) % data.losses.length]));
    const originalBet = sample ? sample.originalBet : 1, scale = bet / originalBet * (AURUM?AURUM.k():1);
    const won = sample ? cents(sample.originalWin * scale) : 0;"""
PG_NEW = """    // Фаза C: спин и исход запрашиваются у сервера ДО выбора сцены; shown == wallet.
    let o = null;
    if (AURUM) { await AURUM.spin(bet); o = AURUM.outcome(); }
    let sample = null;
    if (o) {
      if (o.win > 0 && data.wins.length) {
        let bi = 0, bd = Infinity;
        data.wins.forEach((w, i) => { const disp = cents(w.originalWin * (bet / w.originalBet)); if (!(disp > 0)) return; const d = Math.abs(Math.log(o.win / disp)); if (d < bd) { bd = d; bi = i; } });
        sample = data.wins[bi];
      }
    } else {
      const winIndex = (r=>r<.14?0:r<.26?Math.min(1,data.wins.length-1):-1)(Math.random());
      sample = winIndex < 0 ? null : data.wins[winIndex];
    }
    const fields = parse(from64(sample ? sample.data : data.losses[(count-1) % data.losses.length]));
    const originalBet = sample ? sample.originalBet : 1;
    let scale = bet / originalBet * (AURUM?AURUM.k():1);
    if (o && sample && o.win > 0 && sample.originalWin > 0) scale = o.win / sample.originalWin;
    const won = sample ? cents(sample.originalWin * scale) : 0;"""
PG_SYNC_OLD = """    if (AURUM) { const _b = await AURUM.spin(bet); const _s = await AURUM.settle(won); const _fin = _s != null ? _s : (_b != null ? cents(_b + won) : null); if (_fin != null) state.balance = _fin; }"""
PG_SYNC_NEW = """    if (AURUM) { const _s = await AURUM.settle(won); if (_s != null) state.balance = _s; }"""

for p in ['games/01-fortune-tiger/offline/bridge.js', 'games/14-fortune-ox/offline/bridge.js']:
    patch(p, [(PG_OLD, PG_NEW), (PG_SYNC_OLD, PG_SYNC_NEW)])

# ---- 15 wild bounty showdown ----
patch('games/15-wild-bounty-showdown/offline/bridge.js', [
(
"""    const before = state.balance, count = phase ? state.spins : ++state.spins;
    const scenario = pending ? pending.scenario : pickScene([[.22,'single'],[.12,'double']]);
    const ending = phase > 0 && (scenario === 'single' || phase === 3);
    const middle = phase === 2 && scenario === 'double';
    const _k=(AURUM?AURUM.k():1); const stepWin = ending || scenario === 'loss' ? 0 : scenario === 'single' ? cents(3 * bet * _k) : middle ? cents(0.6 * bet * _k) : cents(0.25 * bet * _k);""",
"""    const before = state.balance, count = phase ? state.spins : ++state.spins;
    // Фаза C: серверный спин (только фаза 0), сценарий и масштаб диктует серверный исход.
    if (AURUM && !pending) await AURUM.spin(bet);
    const o = AURUM ? AURUM.outcome() : null;
    let scenario;
    if (pending) scenario = pending.scenario;
    else if (o) {
      if (!(o.win > 0)) scenario = 'loss';
      else scenario = Math.abs(Math.log(o.win / (3 * bet))) <= Math.abs(Math.log(o.win / (0.85 * bet))) ? 'single' : 'double';
    } else scenario = pickScene([[.22,'single'],[.12,'double']]);
    const ending = phase > 0 && (scenario === 'single' || phase === 3);
    const middle = phase === 2 && scenario === 'double';
    let _k=(AURUM?AURUM.k():1);
    if (o && o.win > 0 && scenario !== 'loss') _k = scenario === 'single' ? o.win / (3 * bet) : o.win / (0.85 * bet);
    const stepWin = ending || scenario === 'loss' ? 0 : scenario === 'single' ? cents(3 * bet * _k) : middle ? cents(0.6 * bet * _k) : cents(0.25 * bet * _k);"""
),
(
"""    if (AURUM) { const _b = phase ? null : await AURUM.spin(bet); const _s = await AURUM.settleAbs(totalWin); const _fin = _s != null ? _s : (_b != null ? cents(_b + totalWin) : null); if (_fin != null) state.balance = _fin; }""",
"""    if (AURUM) { const _s = await AURUM.settleAbs(totalWin); if (_s != null) state.balance = _s; }"""
)])

# ---- 21 cash eruption ----
patch('games/21-cash-eruption/offline/eruption-bridge.js', [
(
""" async function play(parsed,data){""",
""" let srvPayout=null;
 async function play(parsed,data){"""
),
(
"""   const n=++state.spins;let requested=state.nextMode;state.nextMode=null;
   if(!requested&&n%20===0){requested=state.autoFeatures++%2===0?'cash':'free'}
   if(requested){const f=beginFeature(requested,data,bet);reply=copy(f.seq[f.step++]);kind=requested}
   else if([2,5,7,0].includes(n%10)){reply=copy(data.wins[state.wins++%data.wins.length]);kind='win'}
   else{reply=copy(data.losses[state.losses++%data.losses.length]);kind='loss'}""",
"""   const n=++state.spins;let requested=state.nextMode;state.nextMode=null;
   // Фаза C: сцену диктует серверный исход; итоговый Payout форсится равным серверному выигрышу.
   const so=AURUM?AURUM.outcome():null;
   srvPayout=so?Math.max(0,Math.round(so.win)):null;
   if(!requested&&so){if(so.fs)requested=state.autoFeatures++%2===0?'cash':'free';}
   else if(!requested&&n%20===0){requested=state.autoFeatures++%2===0?'cash':'free'}
   if(requested){const f=beginFeature(requested,data,bet);reply=copy(f.seq[f.step++]);kind=requested}
   else if(so?(so.win>0):[2,5,7,0].includes(n%10)){reply=copy(data.wins[state.wins++%data.wins.length]);kind='win'}
   else{reply=copy(data.losses[state.losses++%data.losses.length]);kind='loss'}"""
),
(
"""  if(o.NextStage==='BaseGame'){
   const payout=Number(o.Payout);if(!Number.isSafeInteger(payout)||payout<0)throw Error('Invalid offline payout');
   state.balanceCents+=payout;state.lastWinCents=payout;
   if(AURUM&&payout>0){const _s=await AURUM.settle(payout);if(_s!=null)state.balanceCents=_s;}""",
"""  if(o.NextStage==='BaseGame'){
   let payout=Number(o.Payout);if(srvPayout!=null&&kind!=='loss')payout=srvPayout;
   if(!Number.isSafeInteger(payout)||payout<0)throw Error('Invalid offline payout');
   state.balanceCents+=payout;state.lastWinCents=payout;srvPayout=null;
   if(AURUM&&payout>0){const _s=await AURUM.settle(payout);if(_s!=null)state.balanceCents=_s;}"""
)])

# ---- 11 book of dead ----
patch('games/11-book-of-dead/offline/book-bridge.js', [
(
""" const state={balance:2500000,""",
""" let kOverride=null;
 const state={balance:2500000,"""
),
(
"""   let val=Math.round(Number(w[4])*coin/5*(AURUM?AURUM.k():1));""",
"""   let val=Math.round(Number(w[4])*coin/5*(kOverride!=null?kOverride:(AURUM?AURUM.k():1)));"""
),
(
"""   if(Math.random()<1/150){state.events.push(`spin:${count}:bonus`);return triggerReply(data.bonusTrigger,coin,lines,denom)}
   let slot=(r=>r<.14?2:r<.26?5:r<.36?7:r<.46?0:-1)(Math.random()),which=slot===2?(lines>=2?4:0):slot===5?(lines>=3?5:1):slot===7?2:slot===0?3:-1;
   let sample=which<0?data.losses[Math.floor(Math.random()*data.losses.length)]:data.wins[which];
   state.events.push(`spin:${count}:${which<0?'loss':'win'+which}`);return spinReply(sample,coin,lines,denom);""",
"""   // Фаза C: триггер бонуса и выигрыш диктует сервер; kOverride подбирается так, что winCents == серверному выигрышу.
   const o=AURUM?AURUM.outcome():null;
   kOverride=null;
   if(o?!!o.fs:Math.random()<1/150){state.events.push(`spin:${count}:bonus`);return triggerReply(data.bonusTrigger,coin,lines,denom)}
   if(o){
    if(o.win>0){
     const cand=[0,1,2,3].concat(lines>=2?[4]:[]).concat(lines>=3?[5]:[]).filter(w=>data.wins[w]);
     let best=-1,bd=Infinity,bestCoins=0;
     kOverride=1;
     for(const w of cand){try{const t=transformSpin(data.wins[w].replace(/^d=/,'').split(/\\r?\\n/).filter(Boolean)[0],coin,lines,denom);if(!(t.coins>0))continue;const d=Math.abs(Math.log(o.win/(t.coins*denom)));if(d<bd){bd=d;best=w;bestCoins=t.coins;}}catch(_){}}
     if(best>=0){kOverride=o.win/(bestCoins*denom);state.events.push(`spin:${count}:srv-win${best}`);return spinReply(data.wins[best],coin,lines,denom)}
     kOverride=null;
    }
    state.events.push(`spin:${count}:loss`);return spinReply(data.losses[Math.floor(Math.random()*data.losses.length)],coin,lines,denom);
   }
   let slot=(r=>r<.14?2:r<.26?5:r<.36?7:r<.46?0:-1)(Math.random()),which=slot===2?(lines>=2?4:0):slot===5?(lines>=3?5:1):slot===7?2:slot===0?3:-1;
   let sample=which<0?data.losses[Math.floor(Math.random()*data.losses.length)]:data.wins[which];
   state.events.push(`spin:${count}:${which<0?'loss':'win'+which}`);return spinReply(sample,coin,lines,denom);"""
)])
print('ALL DONE')
