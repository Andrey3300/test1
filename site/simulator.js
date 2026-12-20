(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const query = new URLSearchParams(location.search);
  const gameId = query.get('game') || '';
  const TOKEN_KEY = 'aurum_token';
  const token = () => localStorage.getItem(TOKEN_KEY);
  const simTabId = Math.random().toString(36).slice(2) + Date.now().toString(36);
  let walletChannel = null;
  try { if (typeof BroadcastChannel === 'function') walletChannel = new BroadcastChannel('aurum-wallet-sync'); } catch {}
  function broadcastSimBalance(tokens, nonce) {
    const msg = { type: 'sim-balance', tokens: Number(tokens), ...(nonce != null ? { nonce } : {}), source: simTabId };
    try { if (walletChannel) walletChannel.postMessage(msg); } catch {}
    try { localStorage.setItem('aurum.wallet.sync.v1', JSON.stringify({ ...msg, ts: Date.now() })); } catch {}
    if (window.parent !== window) window.parent.postMessage({ type: 'sim-balance', tokens: Number(tokens), nonce }, location.origin);
  }
  const fmt = n => (Math.round((Number(n)||0)*100)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const usd = n => { const v = Math.round((Number(n)||0)*100)/100; return (v<0?'-$':'$')+fmt(Math.abs(v)); };
  const signedUsd = n => { const v = Math.round((Number(n)||0)*100)/100; return (v>0?'+$':v<0?'-$':'$')+fmt(Math.abs(v)); };
  const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const message = (text, info=false) => { const el=$('#message'); el.textContent=text; el.className='message'+(info?' info':''); el.hidden=false; };
  async function api(path, body) {
    const headers={'Content-Type':'application/json'};
    if (token()) headers.Authorization='Bearer '+token();
    const response=await fetch(path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,cache:'no-store'});
    let data={}; try{data=await response.json();}catch{}
    if(!response.ok) throw new Error(data.message||data.error||'Request failed');
    return data;
  }
  function hash(s){let h=0;for(let i=0;i<s.length;i++)h=(Math.imul(h,31)+s.charCodeAt(i))|0;return Math.abs(h)%360;}
  function renderGrid(grid, symbolNames, wins=[]) {
    const board=$('#board'); board.classList.remove('rolling'); board.innerHTML='';
    if(!Array.isArray(grid)||!grid.length){board.textContent='Grid unavailable for this model';return;}
    const winning=new Set();
    for(const win of wins||[]) for(const cell of win.cells||[]) if(Array.isArray(cell)) winning.add(`${cell[0]}:${cell[1]}`);
    for(let c=0;c<grid.length;c++){
      const reel=document.createElement('div');reel.className='reel';
      for(let r=0;r<(grid[c]||[]).length;r++){
        const id=String(grid[c][r]); const cell=document.createElement('div');
        cell.className='cell'+(id==='scatter'?' scatter':'')+(winning.has(`${c}:${r}`)?' winning':'');
        const label=id==='scatter'?'SCATTER':(symbolNames?.[id]||id.replace(/^raw/, 'Symbol '));
        cell.textContent=label; cell.style.background=`linear-gradient(145deg,hsl(${hash(id)} 39% 27%),hsl(${hash(id)} 43% 16%))`;
        if(id==='scatter') cell.style.background='linear-gradient(145deg,#75550f,#38280c)';
        reel.append(cell);
      }
      board.append(reel);
    }
  }
  async function animate(result){
    const board=$('#board'); board.classList.add('rolling');
    await new Promise(r=>setTimeout(r,420));
    board.classList.remove('rolling');
    const frames=[];
    for(const round of result.rounds||[]) for(const step of round.steps||[]){
      if(step.grid) frames.push({grid:step.grid,wins:step.wins||[],round});
    }
    const shown=frames.length>12?[...frames.slice(0,5),...frames.slice(-7)]:frames;
    for(let i=0;i<shown.length;i++){
      const f=shown[i]; renderGrid(f.grid,result.symbolNames,f.wins);
      $('#round-label').textContent=f.round.mode==='fs'?`Free Spin ${f.round.fsIndex||''}/${f.round.fsTotal||''}`:'Base Spin';
      await new Promise(r=>setTimeout(r,150));
    }
    if(!shown.length && result.rounds?.[0]?.grid) renderGrid(result.rounds[0].grid,result.symbolNames);
    if(result.featureWin>0 && !frames.some(f=>f.round.mode==='fs')){
      $('#round-label').textContent=`Bonus outcome · +${usd(result.featureWin)}`;
      await new Promise(r=>setTimeout(r,650));
    }
  }
  function modelNote(game, result){
    const grade=game.grade||'approx';
    const gradeLabel=grade==='exact'?'extracted local data':grade==='web'?'public rules/paytable':'approximate model';
    const reference=game.rtpReference!=null?` Public RTP ${game.rtpReference}% is shown for reference only.`:'';
    let extra=' Strip frequencies for this title were not extracted, so the model RTP may differ from the original.';
    if(game.engine==='mines') extra=' Mines is a stateful, server-managed round. Safe-pick probabilities are exact; the board-return factor and gift odds/payouts are provisional sandbox assumptions. Play it from the catalog client.';
    else if(result?.approximateFeature) extra=' Base strips and paytable are extracted locally, while bonus trigger frequencies are estimated from base return and public RTP.';
    else if(grade==='exact') extra=' Uses extracted strips and paytable; extra client gamble games are not modeled separately.';
    $('#model-note').innerHTML=`<span class="grade ${esc(grade)}">${esc(gradeLabel)}</span> · ${esc(game.source||'Source not specified')}.${esc(reference+extra)} Settings target RTP does not alter individual spins.`;
  }
  async function init(){
    if(!token()){message('Sign in through the catalog window first. Dollars are available only in local test mode.');return;}
    try{
      const [catalog,account]=await Promise.all([api('/api/sim/games'),api('/api/sim/account')]);
      const game=(catalog.games||[]).find(g=>g.id===gameId);
      if(!game){message('Game not found in the server model.');return;}
      document.title=`${game.name} · simulator`;
      $('#game-name').textContent=game.name;
      $('#game-meta').textContent=`${game.provider} · ${game.grid} · ${game.engine}`;
      $('#grid-size').textContent=game.grid;
      $('#tokens').textContent=usd(account.tokens);
      $('#nonce-info').textContent=`nonce ${account.nonce} · seed hash ${String(account.seedHash||'').slice(0,12)}…`;
      const applySimBalance=(tokens,nonce)=>{
        if(!Number.isFinite(Number(tokens)))return;
        $('#tokens').textContent=usd(tokens);
        if(nonce!=null)$('#nonce-info').textContent=`nonce ${nonce} · seed hash ${String(account.seedHash||'').slice(0,12)}…`;
      };
      if(walletChannel)walletChannel.addEventListener('message',ev=>{const d=ev?.data;if(d?.type==='sim-balance'&&d.source!==simTabId)applySimBalance(d.tokens,d.nonce);});
      window.addEventListener('storage',ev=>{if(ev.key==='aurum.wallet.sync.v1'&&ev.newValue){try{const d=JSON.parse(ev.newValue);if(d?.type==='sim-balance'&&d.source!==simTabId)applySimBalance(d.tokens,d.nonce);}catch{}}});
      modelNote(game,null);
      if(game.roundBased || game.engine==='mines'){
        $('.machine-controls').hidden=true;
        $('#round-label').textContent='Server-managed round';
        $('#result-line').textContent='Mines uses a multi-step round with separate start, pick, and cash-out actions. Open it from the catalog to play.';
        message('This game cannot be played through the single-spin simulator.',true);
      } else $('#spin').addEventListener('click',async()=>{
        const button=$('#spin'), bet=Number($('#bet').value);
        $('#message').hidden=true; button.disabled=true; $('#result-line').textContent='Server is computing outcome…';
        try{
          const data=await api('/api/sim/spin',{game:gameId,bet});
          applySimBalance(data.tokens,data.nonce);
          $('#last-bet').textContent=usd(data.bet); $('#last-win').textContent=usd(data.win);
          const net=data.win-data.bet; $('#last-net').textContent=signedUsd(net); $('#last-net').style.color=net>=0?'var(--green)':'var(--red)';
          await animate(data.result);
          const featureWin=Number(data.result?.featureWin||data.result?.fs?.win||0);
          const bonus=featureWin>0?` · bonus added ${usd(featureWin)}`:'';
          $('#result-line').textContent=data.win>0?`Win ${usd(data.win)}${bonus} · balance change ${signedUsd(net)}`:`No win · balance change -${usd(data.bet)}`;
          $('#result-line').classList.toggle('win',data.win>0);
          modelNote(game,data.result);
          broadcastSimBalance(data.tokens,data.nonce);
        }catch(err){$('#result-line').textContent='';message(err.message);try{const acc=await api('/api/sim/account');applySimBalance(acc.tokens,acc.nonce);broadcastSimBalance(acc.tokens,acc.nonce);}catch{}}
        finally{button.disabled=false;}
      });
      $('#reset').addEventListener('click',async()=>{
        const button=$('#reset');button.disabled=true;
        try{const data=await api('/api/sim/reset',{});applySimBalance(data.tokens,data.nonce);message('Balance reset to $10,000.00.',true);broadcastSimBalance(data.tokens,data.nonce);}
        catch(err){message(err.message);}
        finally{button.disabled=false;}
      });
    }catch(err){message(err.message);}
  }
  init();
})();
