(() => {
  'use strict';
  const frame=document.getElementById('game-frame'),full=document.getElementById('full'),cancel=document.getElementById('cancel'),reset=document.getElementById('reset'),status=document.getElementById('status');
  const _o=new URLSearchParams(location.search),_x=[];for(const _k of ['__token','__site','__game']){const _v=_o.get(_k);if(_v)_x.push(_k+'='+encodeURIComponent(_v));}
  const base='games-wgl/endorphina2/LuckyStreak3/index.html?lang=ru&session=offline&sign=offline'+(_x.length?'&'+_x.join('&'):'');
  let ready=false;
  function selection(value){if(ready)frame.contentWindow.postMessage({type:'streak:select-full',selected:value},location.origin);}
  full.addEventListener('click',()=>selection(true));cancel.addEventListener('click',()=>selection(false));
  reset.addEventListener('click',()=>{if(!confirm('Начать заново с тестовым балансом?'))return;ready=false;full.disabled=true;cancel.disabled=true;full.classList.remove('active');status.textContent='Локальный тест · результаты фиксированы · только FUN';frame.src=base+'&reset='+Date.now();});
  window.addEventListener('message',event=>{
    if(event.origin!==location.origin||event.source!==frame.contentWindow||event.data?.type!=='streak:state')return;
    ready=true;full.disabled=false;cancel.disabled=!event.data.nextFull;full.classList.toggle('active',event.data.nextFull);
    status.textContent=event.data.nextFull?'Выбран пример полного экрана ×2 на следующий спин · только FUN':'Локальный тест · результаты фиксированы · только FUN';
  });
  frame.src=base;
})();
