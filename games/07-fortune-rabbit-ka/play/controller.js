/* Controls for selecting fixed local examples. Not a bonus purchase. */
(() => {
  'use strict';
  const frame=document.getElementById('game'),status=document.getElementById('status');
  {const _o=new URLSearchParams(location.search),_s=[];for(const _k of ['__token','__site','__game']){const _v=_o.get(_k);if(_v)_s.push(_k+'='+encodeURIComponent(_v));}if(_s.length)frame.src=frame.getAttribute('src')+'&'+_s.join('&');}
  const buttons=[...document.querySelectorAll('[data-feature]')];
  const names={coin:'монеты',free:'Free Spins'};
  function api(){try{return frame.contentWindow.__rabbitLocal||null}catch(_){return null}}
  function refresh(){
    const local=api(),s=local?.snapshot();
    const disabled=!s?.started||!!s?.feature;
    buttons.forEach(b=>{
      b.disabled=disabled;
      b.setAttribute('aria-pressed',String((s?.pendingFeature||'auto')===b.dataset.feature));
    });
    if(!s?.started)status.textContent='Загрузка игры…';
    else if(s.feature)status.textContent='Идёт пример: '+names[s.feature.name];
    else if(s.pendingFeature)status.textContent='Следующий пример: '+names[s.pendingFeature];
    else status.textContent='Следующий пример: по порядку';
  }
  for(const button of buttons)button.addEventListener('click',()=>{
    const name=button.dataset.feature==='auto'?null:button.dataset.feature;
    api()?.selectFeature(name);refresh();
  });
  document.getElementById('reset').addEventListener('click',()=>{
    if(confirm('Начать локальный тест заново? Вымышленный баланс и прогресс сбросятся.'))frame.src=frame.src;
    refresh();
  });
  frame.addEventListener('load',refresh);
  setInterval(refresh,400);refresh();
})();
