import re, glob

H = "const pickScene=(t,ok)=>{let r=Math.random();for(const[p,n]of t){if(ok&&!ok(n))continue;if(r<p)return n;r-=p}return 'loss'};"
PRE = "async settleAbs(win){if(lastId==null)return null;acc=win;return send(lastId,acc)}})();"
G = 'games/'
edits = [
 (G+'03-gates-olympus-1000/offline/gates-bridge.js', "scenario=purchase?'bonus':count%5===2?'single':count%5===0?'double':'loss';", "scenario=purchase?'bonus':pickScene([[.28,'single'],[.17,'double']]);"),
 (G+'04-gates-olympus/offline/gates-bridge.js', "scenario=purchase?'bonus':count%10===2?'single':count%10===5?'double':count%10===7?'single2':count%10===0?'double2':'loss';", "scenario=purchase?'bonus':pickScene([[.15,'single'],[.12,'double'],[.10,'single2'],[.08,'double2']]);"),
 (G+'05-sugar-rush-1000/offline/sugar-bridge.js', "scenario=purchase?(purchaseType==='0'?'bonus':'super'):count%10===2?'single':count%10===5?'double':count%10===7?'single2':count%10===0?'double2':'loss';", "scenario=purchase?(purchaseType==='0'?'bonus':'super'):pickScene([[.18,'single'],[.15,'double'],[.12,'single2'],[.05,'double2']]);"),
 (G+'08-gates-super-scatter/offline/super-bridge.js', "scenario=purchase?(purchaseType==='0'?'bonus':'super'):data.natural&&count%20===0?'natural':count%10===2?'single':count%10===5?'double':count%10===7?'single2':count%10===0?'orb':'loss';", "scenario=purchase?(purchaseType==='0'?'bonus':'super'):pickScene([[1/150,'natural'],[.20,'single'],[.12,'double'],[.12,'single2'],[.06,'orb']],n=>!!data[n]);"),
 (G+'09-sweet-bonanza-1000/offline/sweet-bridge.js', "scenario=purchase?(purchaseType==='0'?'bonus':'super'):data.natural&&count%20===0?'natural':count%10===2?'single':count%10===5?'double':count%10===7?'single2':count%10===0?'triple':'loss';", "scenario=purchase?(purchaseType==='0'?'bonus':'super'):pickScene([[1/150,'natural'],[.12,'single'],[.10,'double'],[.12,'single2'],[.10,'triple']],n=>!!data[n]);"),
 (G+'06-big-bass-splash/offline/bass-bridge.js', "const scenario=purchase?'bonus':count%20===0?'natural':count%10===2?'winA':count%10===5?'winB':count%10===7?'winC':count%10===0?'winD':'loss';", "const scenario=purchase?'bonus':pickScene([[1/150,'natural'],[.16,'winA'],[.12,'winB'],[.12,'winC'],[.07,'winD']],n=>!!data[n]);"),
 (G+'10-big-bass-bonanza/offline/bonanza-bridge.js', "const scenario=count%20===0?(data.natural2&&Math.floor(count/20)%2===0?'natural2':'natural'):count%10===2?'winA':count%10===5?'winB':count%10===7?'winC':count%10===0?'winD':'loss';", "const scenario=pickScene([[1/300,'natural2'],[1/150,'natural'],[.16,'winA'],[.12,'winB'],[.12,'winC'],[.07,'winD']],n=>!!data[n]);"),
 (G+'12-zeus-vs-hades/offline/zeus-bridge.js', "const name=count%20===0?'natural':count%10===2?'winA':count%10===5?'winB':count%10===7?'winC':count%10===0?'winD':'loss';", "const name=pickScene([[1/150,'natural'],[.16,'winA'],[.12,'winB'],[.12,'winC'],[.07,'winD']],n=>!!data[(ind==='1'?'olympus-':'hades-')+n]);"),
 (G+'20-book-of-the-fallen/offline/fallen-bridge.js', "scenario=n%20===0?'natural':n%10===2?'winA':n%10===5?'winB':n%10===7?'winC':n%10===0?'winD':'loss';", "scenario=pickScene([[1/150,'natural'],[.16,'winA'],[.12,'winB'],[.12,'winC'],[.07,'winD']],x=>x==='natural'?!!data.naturalTrigger:!!data[x]);"),
 (G+'15-wild-bounty-showdown/offline/bridge.js', "const scenario = pending ? pending.scenario : count % 5 === 2 ? 'single' : count % 5 === 0 ? 'double' : 'loss';", "const scenario = pending ? pending.scenario : pickScene([[.22,'single'],[.12,'double']]);"),
 (G+'13-walking-dead-2/offline/walking-bridge.js', "if(n%20===0&&data.bonuses.length){", "if(Math.random()<1/150&&data.bonuses.length){"),
 (G+'13-walking-dead-2/offline/walking-bridge.js', "const winIndex=({2:0,5:1,7:2,0:3})[n%10];", "const winIndex=(r=>r<.12?0:r<.24?1:r<.34?2:r<.44?3:undefined)(Math.random());"),
 (G+'02-hot-hot-fruit/offline/hot-bridge.js', "const count=++state.spins, won=count%4===2;", "const count=++state.spins, won=Math.random()<0.3;"),
 (G+'01-fortune-tiger/offline/bridge.js', "const winIndex = count % 10 === 2 ? 0 : count % 10 === 5 ? Math.min(1, data.wins.length - 1) : -1;", "const winIndex = (r=>r<.14?0:r<.26?Math.min(1,data.wins.length-1):-1)(Math.random());"),
 (G+'14-fortune-ox/offline/bridge.js', "const winIndex = count % 10 === 2 ? 0 : count % 10 === 5 ? Math.min(1, data.wins.length - 1) : -1;", "const winIndex = (r=>r<.14?0:r<.26?Math.min(1,data.wins.length-1):-1)(Math.random());"),
 (G+'16-shining-crown/offline/crown-bridge.js', "const winIndex=({2:0,5:1,7:2,10:0})[pos];", "const winIndex=(r=>r<.14?0:r<.26?1:r<.36?2:r<.46?0:undefined)(Math.random());"),
 (G+'17-le-bandit/1309/1.26.2/offline/bandit-bridge.js', "if (spins % 20 === 0) {", "if (Math.random()<1/150) {"),
 (G+'17-le-bandit/1309/1.26.2/offline/bandit-bridge.js', "if (spins % 15 === 0) return {name:'big-base',events:data.bigWin};", "if (Math.random()<1/90) return {name:'big-base',events:data.bigWin};"),
 (G+'17-le-bandit/1309/1.26.2/offline/bandit-bridge.js', "const pos = (spins-1) % 10 + 1;", "const pos = (r=>r<.14?2:r<.26?5:r<.34?7:r<.44?10:0)(Math.random());"),
 (G+'18-lucky-streak-3/games-wgl/endorphina2/LuckyStreak3/offline/streak-bridge.js', "if (n%20===0) return {name:'full-screen-x2',value:F.wins[4]};", "if (Math.random()<1/150) return {name:'full-screen-x2',value:F.wins[4]};"),
 (G+'18-lucky-streak-3/games-wgl/endorphina2/LuckyStreak3/offline/streak-bridge.js', "const pos=(n-1)%10+1;", "const pos=(r=>r<.15?2:r<.28?5:r<.38?7:r<.50?10:0)(Math.random());"),
 (G+'19-crown-coins/games-wgl/endorphina2/CrownCoins/offline/coins-bridge.js', "if(n%20===0){const which=automaticBonus++%2+1;", "if(Math.random()<1/150){const which=automaticBonus++%2+1;"),
 (G+'19-crown-coins/games-wgl/endorphina2/CrownCoins/offline/coins-bridge.js', "const pos=(n-1)%10+1;", "const pos=(r=>r<.14?2:r<.26?5:r<.36?7:r<.46?10:r<.52?3:r<.58?8:0)(Math.random());"),
 (G+'11-book-of-dead/offline/book-bridge.js', "if(count%20===0){state.events.push(`spin:${count}:bonus`);return triggerReply(data.bonusTrigger,coin,lines,denom)}", "if(Math.random()<1/150){state.events.push(`spin:${count}:bonus`);return triggerReply(data.bonusTrigger,coin,lines,denom)}"),
 (G+'07-fortune-rabbit-ka/rabbit-bridge.js', "if(!name&&paid%AUTO_INTERVAL===0){", "if(!name&&Math.random()<1/120){"),
 (G+'07-fortune-rabbit-ka/rabbit-bridge.js', "index=(paid-1)%fixtures.spins.length;", "index=Math.floor(Math.random()*fixtures.spins.length);"),
]
files = sorted(set(glob.glob(G+'*/offline/*bridge.js') + glob.glob(G+'*/1309/*/offline/*bridge.js') + glob.glob(G+'*/games-wgl/endorphina2/*/offline/*bridge.js')))
for f in files:
    s = open(f, encoding='utf-8').read()
    if 'pickScene=' not in s and PRE in s:
        s = s.replace(PRE, PRE + '\n' + H, 1)
        open(f, 'w', encoding='utf-8').write(s)
done = set()
for f, old, new in edits:
    s = open(f, encoding='utf-8').read()
    if old not in s:
        print('MISS', f, old[:60])
        continue
    s = s.replace(old, new, 1)
    open(f, 'w', encoding='utf-8').write(s)
    done.add(f)
print('patched files:', len(done))
for f in files:
    s = open(f, encoding='utf-8').read()
    m = re.search(r"const which=\(\{[^}]*\}\)\[count%10\];", s)
    if m:
        s = s.replace(m.group(0), "const which=(r=>r<.14?0:r<.26?1:r<.36?2:r<.46?3:-1)(Math.random());", 1)
        open(f, 'w', encoding='utf-8').write(s)
        print('which patched in', f)
