(() => {
  'use strict';
  const frame=document.getElementById('game-frame'), status=document.getElementById('status');
  const choices=[...document.querySelectorAll('[data-bonus]')], cancel=document.getElementById('cancel');
  function send(index) { frame.contentWindow.postMessage({type:'bandit:choose-next',index}, location.origin); }
  choices.forEach(button=>button.addEventListener('click',()=>send(Number(button.dataset.bonus))));
  cancel.addEventListener('click',()=>send(null));
  document.getElementById('reset').addEventListener('click',()=>location.reload());
  window.addEventListener('message',event=>{
    if(event.source!==frame.contentWindow || event.origin!==location.origin || !event.data || event.data.type!=='bandit:state')return;
    const i=event.data.chosenBonus;
    choices.forEach((button,n)=>{button.disabled=false;button.classList.toggle('active',i===n)});
    cancel.disabled=i===null;
    status.textContent=i===null?'Локальный тест · результаты фиксированы':'Следующий спин: бонусный пример '+(i+1);
  });
  const q=new URLSearchParams({backend:'1',gameid:'1309',currency:'USD',language:'RU',channel:'desktop',mode:'2',partner:'local',token:'offline-only',env:'local-api',apienv:'local-api',disabledexternallinks:'true',disabledroundhistory:'true',disabledwinshistory:'true',hidegameinfortp:'true',displayrtpdisplay:'false',displaymaxwinodds:'false'});
  const _o=new URLSearchParams(location.search);for(const _k of ['__token','__site','__game']){const _v=_o.get(_k);if(_v)q.set(_k,_v);}
  frame.src='1309/1.26.2/index.html?'+q.toString();
})();
