#!/usr/bin/env python3
# Фаза C, батч 2: 02-hot, 13-walking, 16-crown.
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

# ---- 02 hot hot fruit ----
patch('games/02-hot-hot-fruit/offline/hot-bridge.js', [(
"""      const count=++state.spins, won=Math.random()<0.3;
      reply=clone(won ? data.win : data.losses[(count-1)%data.losses.length]);
      const result=reply.portmessage;
      // One captured two-line visual result paid 5 at coin=.50, level=1.
      // Scale the two line amounts with the local stake; schedule is artificial.
      const scale=coin*level/0.5*(AURUM?AURUM.k():1);
      if (won) {
        for (const key of ['wincash','linewinscash','totalwincash']) result[key]=round(result[key]*scale);
        for (const line of result.linewins) line.wincash=round(line.wincash*scale);
      }
      const win=round(result.totalwincash || 0);
      state.balance=round(state.balance-bet+win);
      if(AURUM){const _b=await AURUM.spin(bet);const _s=_b!=null?await AURUM.settle(win):null;if(_s!=null)state.balance=round(_s);else if(_b!=null)state.balance=round(_b+win);} state.lastBet=bet; state.lastWin=win;""",
"""      const count=++state.spins;
      // Фаза C: исход диктует сервер; масштаб подобран так, что показанный выигрыш == кошелёк.
      let o=null;
      if(AURUM){const _b=await AURUM.spin(bet);if(_b!=null)state.balance=round(_b);o=AURUM.outcome();}
      else state.balance=round(state.balance-bet);
      const won=o?(o.win>0):(Math.random()<0.3);
      reply=clone(won ? data.win : data.losses[(count-1)%data.losses.length]);
      const result=reply.portmessage;
      // One captured two-line visual result paid 5 at coin=.50, level=1.
      const s0=coin*level/0.5;
      let scale=s0*(AURUM?AURUM.k():1);
      if (won) {
        const rawTotal=Number(result.totalwincash||0);
        if(o&&o.win>0&&rawTotal>0)scale=o.win/rawTotal;
        for (const key of ['wincash','linewinscash','totalwincash']) result[key]=round(result[key]*scale);
        for (const line of result.linewins) line.wincash=round(line.wincash*scale);
      }
      const win=round(result.totalwincash || 0);
      if(!AURUM)state.balance=round(state.balance+win);
      if(AURUM){const _s=await AURUM.settle(win);if(_s!=null)state.balance=round(_s);} state.lastBet=bet; state.lastWin=win;"""
)])

# ---- 13 walking dead 2 ----
patch('games/13-walking-dead-2/offline/walking-bridge.js', [
(
"""  if(Math.random()<1/150&&data.bonuses.length){
   const bonus=data.bonuses[state.bonuses++%data.bonuses.length];
   if(!Array.isArray(bonus.steps)||bonus.steps.length<2)throw Error('Invalid local bonus sample');
   state.pending={scenario:bonus.name,phase:1,bet};state.events.push(`bonus-start:${n}:${bonus.name}`);
   return {raw:bonus.steps[0],scenario:bonus.name};
  }
  const winIndex=(r=>r<.12?0:r<.24?1:r<.34?2:r<.44?3:undefined)(Math.random());
  if(winIndex!==undefined){state.events.push(`spin:${n}:win${winIndex+1}`);return {raw:data.wins[winIndex%data.wins.length],scenario:'win'}}
  state.events.push(`spin:${n}:loss`);return {raw:data.losses[(n-1)%data.losses.length],scenario:'loss'};""",
"""  const o=AURUM?AURUM.outcome():null;
  if((o?!!o.fs:Math.random()<1/150)&&data.bonuses.length){
   const bonus=data.bonuses[state.bonuses++%data.bonuses.length];
   if(!Array.isArray(bonus.steps)||bonus.steps.length<2)throw Error('Invalid local bonus sample');
   let k=AURUM?AURUM.k():1;
   if(o&&o.win>0){const rawSum=bonus.steps.reduce((s,x)=>s+Number(x.winAmount||0),0);if(rawSum>0)k=o.win/(rawSum*bet/SAMPLE_BET);}
   state.pending={scenario:bonus.name,phase:1,bet,k};state.events.push(`bonus-start:${n}:${bonus.name}`);
   scaleOverride=null;
   return {raw:bonus.steps[0],scenario:bonus.name};
  }
  if(o){
   if(o.win>0&&data.wins.length){
    let bi=0,bd=Infinity;
    data.wins.forEach((w,i)=>{const rw=Number(w.winAmount||0)*(bet/SAMPLE_BET);if(!(rw>0))return;const d=Math.abs(Math.log(o.win/rw));if(d<bd){bd=d;bi=i}});
    const rawW=Number(data.wins[bi].winAmount||0)*(bet/SAMPLE_BET);
    scaleOverride=rawW>0?o.win/rawW:null;
    state.events.push(`spin:${n}:winSrv`);return {raw:data.wins[bi],scenario:'win'};
   }
   scaleOverride=null;
   state.events.push(`spin:${n}:loss`);return {raw:data.losses[(n-1)%data.losses.length],scenario:'loss'};
  }
  scaleOverride=null;
  const winIndex=(r=>r<.12?0:r<.24?1:r<.34?2:r<.44?3:undefined)(Math.random());
  if(winIndex!==undefined){state.events.push(`spin:${n}:win${winIndex+1}`);return {raw:data.wins[winIndex%data.wins.length],scenario:'win'}}
  state.events.push(`spin:${n}:loss`);return {raw:data.losses[(n-1)%data.losses.length],scenario:'loss'};"""
),
(
""" async function materialize(raw,bet){
  const result=scaled(copy(raw),bet/SAMPLE_BET*(AURUM?AURUM.k():1));result.windowId='offline-session';""",
""" let scaleOverride=null;
 async function materialize(raw,bet){
  const f=(state.pending&&state.pending.k!=null)?state.pending.k:(scaleOverride!=null?scaleOverride:(AURUM?AURUM.k():1));
  const result=scaled(copy(raw),bet/SAMPLE_BET*f);result.windowId='offline-session';
  if(!state.pending)scaleOverride=null;"""
)])

# ---- 16 shining crown ----
patch('games/16-shining-crown/offline/crown-bridge.js', [(
"""    const pos=((spins-1)%10)+1;
    const winIndex=(r=>r<.14?0:r<.26?1:r<.36?2:r<.46?0:undefined)(Math.random());
    const scene=copy(winIndex===undefined?fixture.losses[(spins-1)%fixture.losses.length]:fixture.wins[winIndex]);
    const perLine=amount/10*(AURUM?AURUM.k():1);
    scene.lines.forEach(line => { line.winAmount=Math.round(line.winAmount*perLine/100); });""",
"""    const pos=((spins-1)%10)+1;
    // Фаза C: сцена и деньги от сервера; perLine подобран так, что сумма линий == серверному выигрышу.
    const o=AURUM?AURUM.outcome():null;
    const rawSumOf=sc=>sc.lines.reduce((s,l)=>s+Number(l.winAmount||0),0);
    let winIndex;
    if(o)winIndex=o.win>0?0:undefined;else winIndex=(r=>r<.14?0:r<.26?1:r<.36?2:r<.46?0:undefined)(Math.random());
    if(o&&o.win>0&&fixture.wins.length>1){
      let bi=0,bd=Infinity;
      fixture.wins.forEach((w,i)=>{const rs=rawSumOf(w);if(!(rs>0))return;const d=Math.abs(Math.log(o.win/(rs*(amount/10)/100)));if(d<bd){bd=d;bi=i}});
      winIndex=bi;
    }
    const scene=copy(winIndex===undefined?fixture.losses[(spins-1)%fixture.losses.length]:fixture.wins[winIndex]);
    let perLine=amount/10*(AURUM?AURUM.k():1);
    if(o&&o.win>0){const rs=rawSumOf(scene);if(rs>0)perLine=o.win*100/rs;}
    scene.lines.forEach(line => { line.winAmount=Math.round(line.winAmount*perLine/100); });"""
)])
print('ALL DONE')
