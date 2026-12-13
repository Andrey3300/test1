(() => {
  'use strict';
  const frame = document.getElementById('game');
  if (!frame) return;
  const q = new URLSearchParams(location.search);
  const extra = [];
  for (const key of ['__token', '__site', '__game']) {
    const val = q.get(key);
    if (val) extra.push(key + '=' + encodeURIComponent(val));
  }
  if (extra.length) {
    frame.src = frame.getAttribute('src') + '&' + extra.join('&');
  }
})();
