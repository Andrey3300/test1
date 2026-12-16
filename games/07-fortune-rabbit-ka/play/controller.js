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
  const baseSrc = frame.getAttribute('src') || '';
  if (!/(?:^|[?&])if=/.test(baseSrc)) extra.push('if=1');
  if (!/(?:^|[?&])do=/.test(baseSrc)) extra.push('do=6');
  if (extra.length) {
    frame.src = baseSrc + (baseSrc.includes('?') ? '&' : '?') + extra.join('&');
  }
})();
