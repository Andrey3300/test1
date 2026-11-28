#!/usr/bin/env python3
# Фаза C: перевод Pragmatic-подобных бриджей (06,10,12,20) на серверный исход.
import io, sys, os
os.chdir(r'E:\PlayDemo_Project')

def patch(path, pairs):
    with io.open(path, 'r', encoding='utf-8') as f: s = f.read()
    for old, new in pairs:
        if old not in s:
            print('MISS', path, repr(old[:60])); sys.exit(1)
        if s.count(old) != 1:
            print('DUP', path, repr(old[:60])); sys.exit(1)
        s = s.replace(old, new)
    with io.open(path, 'w', encoding='utf-8', newline='') as f: f.write(s)
    print('OK', path)

CLS = ("const clsFor=m=>{let best='loss',bd=Infinity;for(const n of SCENES){const t=twM(n);if(!(t>0))continue;"
       "const d=Math.abs(Math.log(m/(t/(10*BASE_COIN))));if(d<bd){bd=d;best=n}}return best};")

# ---- 06 big bass splash ----
patch('games/06-big-bass-splash/offline/bass-bridge.js', [(
"""   const count=++state.spins,scale=coin/BASE_COIN*(AURUM?AURUM.k():1);
   const scenario=purchase?'bonus':pickScene([[1/150,'natural'],[.16,'winA'],[.12,'winB'],[.12,'winC'],[.07,'winD']],n=>!!data[n]);""",
"""   const count=++state.spins;let scale=coin/BASE_COIN*(AURUM?AURUM.k():1);
   const twM=n=>Array.isArray(data[n])?numeric(data[n].at(-2).reply.tw):0;
   const o=AURUM?AURUM.outcome():null;
   """ + CLS.replace('SCENES', "['natural','winA','winB','winC','winD']") + """
   const scenario=purchase?'bonus':(o&&o.fs&&data.natural)?'natural':(o&&o.win>0)?clsFor(o.win/bet):(!o)?pickScene([[1/150,'natural'],[.16,'winA'],[.12,'winB'],[.12,'winC'],[.07,'winD']],n=>!!data[n]):'loss';
   if(!purchase&&scenario!=='loss'&&o&&o.win>0){const t=twM(scenario);if(t>0)scale=o.win/t;}"""
)])

# ---- 10 big bass bonanza ----
patch('games/10-big-bass-bonanza/offline/bonanza-bridge.js', [(
"""   const count=++state.spins,scale=coin/BASE_COIN*(AURUM?AURUM.k():1);
   const scenario=pickScene([[1/300,'natural2'],[1/150,'natural'],[.16,'winA'],[.12,'winB'],[.12,'winC'],[.07,'winD']],n=>!!data[n]);""",
"""   const count=++state.spins;let scale=coin/BASE_COIN*(AURUM?AURUM.k():1);
   const twM=n=>Array.isArray(data[n])?numeric(data[n].at(-2).reply.tw):0;
   const o=AURUM?AURUM.outcome():null;
   """ + CLS.replace('SCENES', "['natural2','natural','winA','winB','winC','winD']") + """
   const scenario=(o&&o.fs&&data.natural2)?'natural2':(o&&o.win>0)?clsFor(o.win/bet):(!o)?pickScene([[1/300,'natural2'],[1/150,'natural'],[.16,'winA'],[.12,'winB'],[.12,'winC'],[.07,'winD']],n=>!!data[n]):'loss';
   if(scenario!=='loss'&&o&&o.win>0){const t=twM(scenario);if(t>0)scale=o.win/t;}"""
)])

# ---- 12 zeus vs hades ----
patch('games/12-zeus-vs-hades/offline/zeus-bridge.js', [
(
"""   let scenario,list,profile=data.profiles[ind],seq=null;
   if(pur!==null){state.purchases++;scenario='buy'+pur;list=data.purchases[pur]}
   else{
    const count=++state.spins;
    const name=pickScene([[1/150,'natural'],[.16,'winA'],[.12,'winB'],[.12,'winC'],[.07,'winD']],n=>!!data[(ind==='1'?'olympus-':'hades-')+n]);
    scenario=(ind==='1'?'olympus-':'hades-')+name;""",
"""   let scenario,list,profile=data.profiles[ind],seq=null;
   const o=AURUM?AURUM.outcome():null;
   if(pur!==null){state.purchases++;scenario='buy'+pur;list=data.purchases[pur]}
   else{
    const count=++state.spins;
    const twM=n=>Array.isArray(profile[n])?numeric(profile[n].at(-2).reply.tw):0;
    """ + CLS.replace('SCENES', "['natural','winA','winB','winC','winD']") + """
    const name=(o&&o.fs&&profile.natural)?'natural':(o&&o.win>0)?clsFor(o.win/stake):(!o)?pickScene([[1/150,'natural'],[.16,'winA'],[.12,'winB'],[.12,'winC'],[.07,'winD']],n=>!!profile[n]):'loss';
    scenario=(ind==='1'?'olympus-':'hades-')+name;"""
),
(
"""    reply=copy(list[0].reply);const scale=coin/BASE_COIN*(AURUM?AURUM.k():1);
    state.pending={list,scenario,phase:1,coin,ind,scale,roundId:state.rounds,nextAction:list[1].action,payout:round(numeric(list.at(-2).reply.tw)*scale)};""",
"""    reply=copy(list[0].reply);let scale=coin/BASE_COIN*(AURUM?AURUM.k():1);
    if(pur===null&&o&&o.win>0){const t=numeric(list.at(-2).reply.tw);if(t>0)scale=o.win/t;}
    state.pending={list,scenario,phase:1,coin,ind,scale,roundId:state.rounds,nextAction:list[1].action,payout:round(numeric(list.at(-2).reply.tw)*scale)};"""
)])

# ---- 20 book of the fallen ----
patch('games/20-book-of-the-fallen/offline/fallen-bridge.js', [
(
"""   const scale=coin/BASE_COIN*(AURUM?AURUM.k():1);let scenario,seq=null;""",
"""   let scale=coin/BASE_COIN*(AURUM?AURUM.k():1);let scenario,seq=null;
   const o=AURUM?AURUM.outcome():null;"""
),
(
"""    const n=++state.normalSpins;scenario=pickScene([[1/150,'natural'],[.16,'winA'],[.12,'winB'],[.12,'winC'],[.07,'winD']],x=>x==='natural'?!!data.naturalTrigger:!!data[x]);
    if(scenario==='natural'){
     reply=copy(data.naturalTrigger);state.pending={scenario,mode:'natural',phase:0,coin,scale,nextAction:'doMysteryScatter',choice:null,list:null,payout:null};
    }else if(scenario==='loss')reply=copy(data.losses[(n-1)%data.losses.length]);
    else{seq=data[scenario];reply=copy(seq[0].reply);state.pending={scenario,phase:1,coin,scale,nextAction:seq[1].action,choice:null,list:seq,payout:round(numeric(seq.at(-2).reply.tw)*scale)}}""",
"""    const n=++state.normalSpins;
    const twM=x=>Array.isArray(data[x])?numeric(data[x].at(-2).reply.tw):0;
    const clsFor=m=>{let best='loss',bd=Infinity;for(const x of ['winA','winB','winC','winD']){const t=twM(x);if(!(t>0))continue;const d=Math.abs(Math.log(m/(t/(10*BASE_COIN))));if(d<bd){bd=d;best=x}}return best};
    scenario=(o&&o.fs&&data.naturalTrigger)?'natural':(o&&o.win>0)?clsFor(o.win/bet):(!o)?pickScene([[1/150,'natural'],[.16,'winA'],[.12,'winB'],[.12,'winC'],[.07,'winD']],x=>x==='natural'?!!data.naturalTrigger:!!data[x]):'loss';
    if(scenario==='natural'){
     reply=copy(data.naturalTrigger);state.pending={scenario,mode:'natural',phase:0,coin,scale,srvWin:o&&o.fs?o.win:0,nextAction:'doMysteryScatter',choice:null,list:null,payout:null};
    }else if(scenario==='loss')reply=copy(data.losses[(n-1)%data.losses.length]);
    else{seq=data[scenario];reply=copy(seq[0].reply);if(o&&o.win>0){const t=numeric(seq.at(-2).reply.tw);if(t>0)scale=o.win/t;}state.pending={scenario,phase:1,coin,scale,nextAction:seq[1].action,choice:null,list:seq,payout:round(numeric(seq.at(-2).reply.tw)*scale)}}"""
),
(
"""    const choice=q.get('ind');if(!/^[0-8]$/.test(choice||''))throw new Error('Invalid expanding symbol.');
    pending.choice=choice;pending.list=data.branches[choice][pending.mode];pending.phase=0;pending.payout=round(numeric(pending.list.at(-2).reply.tw)*pending.scale);""",
"""    const choice=q.get('ind');if(!/^[0-8]$/.test(choice||''))throw new Error('Invalid expanding symbol.');
    pending.choice=choice;pending.list=data.branches[choice][pending.mode];pending.phase=0;
    const bt=numeric(pending.list.at(-2).reply.tw);
    if(pending.srvWin>0&&bt>0)pending.scale=pending.srvWin/bt;
    pending.payout=pending.srvWin>0?pending.srvWin:round(bt*pending.scale);"""
)])
print('ALL DONE')
