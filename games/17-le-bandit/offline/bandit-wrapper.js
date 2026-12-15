(() => {
  'use strict';
  const frame = document.getElementById('game-frame');
  const q = new URLSearchParams({
    backend: '1',
    gameid: '1309',
    currency: 'USD',
    language: 'EN',
    channel: 'desktop',
    mode: '2',
    partner: 'local',
    token: 'offline-only',
    env: 'local-api',
    apienv: 'local-api',
    disabledexternallinks: 'true',
    disableddemotext: 'true',
    disabledroundhistory: 'true',
    disabledwinshistory: 'true',
    hidegameinfortp: 'true',
    displayrtpdisplay: 'false',
    displaymaxwinodds: 'false',
  });
  const _o = new URLSearchParams(location.search);
  for (const _k of ['__token', '__site', '__game']) {
    const _v = _o.get(_k);
    if (_v) q.set(_k, _v);
  }
  frame.src = '1309/1.26.2/index.html?' + q.toString();
})();
