(() => {
  'use strict';
  const frame=document.getElementById('game-frame');
  const _o=new URLSearchParams(location.search),_x=[];for(const _k of ['__token','__site','__game']){const _v=_o.get(_k);if(_v)_x.push(_k+'='+encodeURIComponent(_v));}
  const base='games-wgl/endorphina2/LuckyStreak3/index.html?lang=en&session=offline&sign=offline'+(_x.length?'&'+_x.join('&'):'');
  frame.src=base;
})();
