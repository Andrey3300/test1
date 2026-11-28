#!/usr/bin/env python3
# Фаза C, батч 4: 07-fortune-rabbit — серверный исход диктует сцену до сборки ответа.
import io, sys, os
os.chdir(r'E:\PlayDemo_Project')
p = 'games/07-fortune-rabbit-ka/rabbit-bridge.js'
with io.open(p, 'r', encoding='utf-8') as f: s = f.read()

pairs = [
("  const makeSpin=req=>{", "  const makeSpin=async req=>{"),
("""    let out,kind,index=0;
    if(active){""",
"""    let out,kind,index=0,o=null,spunNow=false;
    if(active){"""
),
("""    }else{
      const paid=state.round+1;
      let name=state.pendingFeature;
      if(!name&&Math.random()<1/120){name=AUTO_ORDER[state.autoFeatureIndex%AUTO_ORDER.length];state.autoFeatureIndex++}
      state.pendingFeature=null;state.round=paid;state.featureStep=0;
      if(name){out=clone(fixtures.features[name][0]);kind=name+'-trigger';state.feature={name,next:1,cps};}
      else{index=Math.floor(Math.random()*fixtures.spins.length);out=clone(fixtures.spins[index]);kind='base';}
    }
    const md=out.md,factor=cps/2*(AURUM?AURUM.k():1);""",
"""    }else{
      const paid=state.round+1;
      let name=state.pendingFeature;
      // Фаза C: серверный спин вызывается ДО выбора сцены; o.fs -> фича, o.win -> ближайший базовый спин.
      if(AURUM&&debit>0){const _b=await AURUM.spin(debit);if(_b!=null)state.balance=_b;spunNow=true;}
      if(AURUM&&spunNow)o=AURUM.outcome();
      if(!name&&o){if(o.fs){name=AUTO_ORDER[state.autoFeatureIndex%AUTO_ORDER.length];state.autoFeatureIndex++}}
      else if(!name&&Math.random()<1/120){name=AUTO_ORDER[state.autoFeatureIndex%AUTO_ORDER.length];state.autoFeatureIndex++}
      state.pendingFeature=null;state.round=paid;state.featureStep=0;
      if(name){out=clone(fixtures.features[name][0]);kind=name+'-trigger';state.feature={name,next:1,cps};}
      else if(o){
        index=0;
        if(o.win>0){let bd=Infinity;fixtures.spins.forEach((sp,i)=>{const raw=safeNum(sp.md&&sp.md.tw);if(!(raw>0))return;const disp=raw*cps/2;const d=Math.abs(Math.log(o.win/disp));if(d<bd){bd=d;index=i}});}
        else{const li=fixtures.spins.findIndex(sp=>safeNum(sp.md&&sp.md.tw)===0);index=li>=0?li:Math.floor(Math.random()*fixtures.spins.length);}
        out=clone(fixtures.spins[index]);kind='base';
      }
      else{index=Math.floor(Math.random()*fixtures.spins.length);out=clone(fixtures.spins[index]);kind='base';}
    }
    const md=out.md;
    let factor=cps/2*(AURUM?AURUM.k():1);
    if(o&&o.win>0){const rawTw=safeNum(md.tw);if(rawTw>0)factor=o.win/rawTw;}"""
),
("""    if(AURUM&&(debit>0||win>0))syncP=(async()=>{if(debit>0){const _b=await AURUM.spin(debit);if(_b!=null)state.balance=_b;}if(win>0){const _s=await AURUM.settle(win);if(_s!=null)state.balance=_s;}})().catch(()=>{});""",
"""    if(AURUM&&win>0)syncP=AURUM.settle(win).then(_s=>{if(_s!=null)state.balance=_s;}).catch(()=>{});"""
),
("  const answer=(url,body)=>{", "  const answer=async(url,body)=>{"),
("          let res=answer(url,body);", "          let res=await answer(url,body);"
),
]
for old, new in pairs:
    if old not in s: print('MISS', repr(old[:70])); sys.exit(1)
    if s.count(old) != 1: print('DUP', repr(old[:70])); sys.exit(1)
    s = s.replace(old, new)
with io.open(p, 'w', encoding='utf-8', newline='') as f: f.write(s)
print('OK', p)
