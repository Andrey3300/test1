(() => {
  'use strict';
  const frame=document.getElementById('game-frame'),one=document.getElementById('bonus1'),two=document.getElementById('bonus2'),cancel=document.getElementById('cancel'),reset=document.getElementById('reset'),status=document.getElementById('status');
  const _o=new URLSearchParams(location.search),_x=[];for(const _k of ['__token','__site','__game']){const _v=_o.get(_k);if(_v)_x.push(_k+'='+encodeURIComponent(_v));}
  const base='games-wgl/endorphina2/CrownCoins/index.html?lang=ru&session=offline&sign=offline'+(_x.length?'&'+_x.join('&'):'');
  let ready=false;
  function selection(value){if(ready)frame.contentWindow.postMessage({type:'coins:select-bonus',selected:value},location.origin);}
  one.addEventListener('click',()=>selection(1));two.addEventListener('click',()=>selection(2));cancel.addEventListener('click',()=>selection(0));
  reset.addEventListener('click',()=>{if(!confirm('Начать заново с тестовым балансом?'))return;ready=false;one.disabled=true;two.disabled=true;cancel.disabled=true;one.classList.remove('active');two.classList.remove('active');status.textContent='Локальный тест · результаты фиксированы · только FUN';frame.src=base+'&reset='+Date.now();});
  window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==frame.contentWindow||event.data?.type!=='coins:state')return;ready=true;one.disabled=false;two.disabled=false;cancel.disabled=!event.data.nextBonus;one.classList.toggle('active',event.data.nextBonus===1);two.classList.toggle('active',event.data.nextBonus===2);status.textContent=event.data.nextBonus?`Выбран бонусный пример ${event.data.nextBonus} на следующий спин · только FUN`:'Локальный тест · результаты фиксированы · только FUN';});
  frame.src=base;
})();
