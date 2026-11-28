(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const query = new URLSearchParams(location.search);
  const gameId = query.get('game') || '';
  const TOKEN_KEY = 'aurum_token';
  const token = () => localStorage.getItem(TOKEN_KEY);
  const fmt = n => (Math.round((Number(n)||0)*100)/100).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2});
  const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const message = (text, info=false) => { const el=$('#message'); el.textContent=text; el.className='message'+(info?' info':''); el.hidden=false; };
  async function api(path, body) {
    const headers={'Content-Type':'application/json'};
    if (token()) headers.Authorization='Bearer '+token();
    const response=await fetch(path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,cache:'no-store'});
    let data={}; try{data=await response.json();}catch{}
    if(!response.ok) throw new Error(data.message||data.error||'Ошибка запроса');
    return data;
  }
  function hash(s){let h=0;for(let i=0;i<s.length;i++)h=(Math.imul(h,31)+s.charCodeAt(i))|0;return Math.abs(h)%360;}
  function renderGrid(grid, symbolNames, wins=[]) {
    const board=$('#board'); board.classList.remove('rolling'); board.innerHTML='';
    if(!Array.isArray(grid)||!grid.length){board.textContent='Сетка для этой модели недоступна';return;}
    const winning=new Set();
    for(const win of wins||[]) for(const cell of win.cells||[]) if(Array.isArray(cell)) winning.add(`${cell[0]}:${cell[1]}`);
    for(let c=0;c<grid.length;c++){
      const reel=document.createElement('div');reel.className='reel';
      for(let r=0;r<(grid[c]||[]).length;r++){
        const id=String(grid[c][r]); const cell=document.createElement('div');
        cell.className='cell'+(id==='scatter'?' scatter':'')+(winning.has(`${c}:${r}`)?' winning':'');
        const label=id==='scatter'?'SCATTER':(symbolNames?.[id]||id.replace(/^raw/, 'Символ '));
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
      $('#round-label').textContent=f.round.mode==='fs'?`Фриспин ${f.round.fsIndex||''}/${f.round.fsTotal||''}`:'Базовый спин';
      await new Promise(r=>setTimeout(r,150));
    }
    if(!shown.length && result.rounds?.[0]?.grid) renderGrid(result.rounds[0].grid,result.symbolNames);
    if(result.featureWin>0 && !frames.some(f=>f.round.mode==='fs')){
      $('#round-label').textContent=`Бонусный исход · +${fmt(result.featureWin)} жет.`;
      await new Promise(r=>setTimeout(r,650));
    }
  }
  function modelNote(game, result){
    const grade=game.grade||'approx';
    const gradeLabel=grade==='exact'?'извлечённые локальные данные':grade==='web'?'публичные правила/paytable':'приближённая модель';
    const reference=game.rtpReference!=null?` Публичный RTP ${game.rtpReference}% показан только как ориентир.`:'';
    let extra=' Частоты лент для этой игры в проекте не извлечены, поэтому RTP модели может расходиться с оригиналом.';
    if(result?.approximateFeature) extra=' Базовые ленты и таблица выплат извлечены локально, но ленты бонусных триггеров отсутствуют: их частота оценена по базовой отдаче и публичному RTP, а выплаты бонуса приближённые.';
    if(grade==='exact' && !result?.approximateFeature) extra=' Используются извлечённые ленты и выплаты; дополнительные риск-игры клиента отдельно не моделируются.';
    $('#model-note').innerHTML=`<span class="grade ${esc(grade)}">${esc(gradeLabel)}</span> · ${esc(game.source||'Источник не указан')}.${esc(reference+extra)} Целевой RTP из настроек не меняет отдельные спины.`;
  }
  async function init(){
    if(!token()){message('Сначала войди в аккаунт через окно каталога. Жетоны доступны только в локальном тестовом режиме.');return;}
    try{
      const [catalog,account]=await Promise.all([api('/api/sim/games'),api('/api/sim/account')]);
      const game=(catalog.games||[]).find(g=>g.id===gameId);
      if(!game){message('Игра не найдена в серверной модели.');return;}
      document.title=`${game.name} · симулятор`;
      $('#game-name').textContent=game.name;
      $('#game-meta').textContent=`${game.provider} · ${game.grid} · ${game.engine}`;
      $('#grid-size').textContent=game.grid;
      $('#tokens').textContent=fmt(account.tokens);
      $('#nonce-info').textContent=`nonce ${account.nonce} · seed hash ${String(account.seedHash||'').slice(0,12)}…`;
      modelNote(game,null);
      $('#spin').addEventListener('click',async()=>{
        const button=$('#spin'), bet=Number($('#bet').value);
        $('#message').hidden=true; button.disabled=true; $('#result-line').textContent='Сервер рассчитывает результат…';
        try{
          const data=await api('/api/sim/spin',{game:gameId,bet});
          $('#tokens').textContent=fmt(data.tokens); $('#nonce-info').textContent=`nonce ${data.nonce} · seed hash ${String(data.seedHash||'').slice(0,12)}…`;
          $('#last-bet').textContent=fmt(data.bet); $('#last-win').textContent=fmt(data.win);
          const net=data.win-data.bet; $('#last-net').textContent=(net>0?'+':'')+fmt(net); $('#last-net').style.color=net>=0?'var(--green)':'var(--red)';
          await animate(data.result);
          const featureWin=Number(data.result?.featureWin||data.result?.fs?.win||0);
          const bonus=featureWin>0?` · бонус добавил ${fmt(featureWin)} жет.`:'';
          $('#result-line').textContent=data.win>0?`Выигрыш ${fmt(data.win)} жет.${bonus} · изменение баланса ${(net>0?'+':'')+fmt(net)}`:`Без выигрыша · изменение баланса −${fmt(data.bet)}`;
          $('#result-line').classList.toggle('win',data.win>0);
          modelNote(game,data.result);
          if(window.parent!==window) window.parent.postMessage({type:'sim-balance',tokens:data.tokens,nonce:data.nonce},location.origin);
        }catch(err){$('#result-line').textContent='';message(err.message);}
        finally{button.disabled=false;}
      });
      $('#reset').addEventListener('click',async()=>{
        const button=$('#reset');button.disabled=true;
        try{const data=await api('/api/sim/reset',{});$('#tokens').textContent=fmt(data.tokens);$('#nonce-info').textContent=`nonce ${data.nonce} · seed hash ${String(account.seedHash||'').slice(0,12)}…`;message('Баланс жетонов сброшен до 10 000.',true);if(window.parent!==window)window.parent.postMessage({type:'sim-balance',tokens:data.tokens,nonce:data.nonce},location.origin);}
        catch(err){message(err.message);}
        finally{button.disabled=false;}
      });
    }catch(err){message(err.message);}
  }
  init();
})();
