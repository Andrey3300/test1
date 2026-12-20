(function () {
  'use strict';

  var cfg = window.__AURUM_GAME_CONFIG || {};
  var params = new URLSearchParams(window.location.search || '');
  var siteOrigin = cfg.site || params.get('__site') || window.location.origin;
  var gameSlug = cfg.game || params.get('__game') || '22-mines';
  var token = cfg.token || params.get('__token') || '';
  var gameRoot = siteOrigin + '/__game/' + gameSlug + '/';
  var versionHash = '9b852e6';

  window.__AURUM_MINES_CTX = {
    siteOrigin: siteOrigin,
    gameSlug: gameSlug,
    token: token,
    gameRoot: gameRoot
  };

  window.gameSetting = {
    cdnResUrl: gameRoot + '27009/',
    cdnLibsUrl: '',
    gameServerSocket: 'offline.mines.local:443',
    gameZone: 'FCGame',
    loginName: 'aurum_player',
    token: token || 'offline-demo',
    gameId: '27009',
    language: 1,
    currency: 'USD',
    decimalPoint: 2,
    moneyRatio: 100,
    versionTxt: versionHash,
    homeUrl: siteOrigin + '/',
    homeBtn: false,
    reportBtn: false,
    prizeViewer: false,
    jackpotStatus: true,
    freeSpinStatus: false,
    canChangeGame: false,
    isLandscapeGame: false,
    helpVersion: '',
    helpCountryVersion: '',
    showPointPrefix: '$',
    showAutoPlay: true,
    isHelpPageShown: true,
    showLogoStatus: false,
    showLoadingLogoStatus: false,
    showLicenseStatus: false,
    showLoadingStartBtn: false,
    loadingThemePath: '',
    logoUrl: '',
    complianceVersionList: [],
    isReplay: false,
    replaySpinResult: null,
    isEnableChip: false,
    enableTransparentCanvas: false,
    agentBrandCode: '',
    isRR: false,
    isUS: false,
    isXinStar: false,
    isLiveStreamer: false,
    useSpeedMode: false
  };

  // Mark frontend host API immediately when ConfigProxy registers window.apiLoadComplete
  var _apiLoadCompleteFn = null;
  var _apiNotified = false;
  Object.defineProperty(window, 'apiLoadComplete', {
    configurable: true,
    enumerable: true,
    get: function () {
      return _apiLoadCompleteFn;
    },
    set: function (fn) {
      _apiLoadCompleteFn = fn;
      if (typeof fn === 'function' && !_apiNotified) {
        _apiNotified = true;
        Promise.resolve().then(function () {
          try {
            fn();
          } catch (_) {}
        });
      }
    }
  });

  function hideSplash() {
    var splash = document.getElementById('splash');
    if (splash && splash.style.display !== 'none') {
      splash.style.display = 'none';
    }
  }

  window.getLineSetting = function () {
    return { apiPath: [] };
  };

  window.notifyStartLoading = function () {
    var bar = document.querySelector('#splash .progress-bar span');
    if (bar) bar.style.width = '100%';
    hideSplash();
  };

  window.notifyMilestone = function (stage) {
    if (stage === 'loading' || stage === 'loaded' || stage === 'socketReady' || stage === 'gameReady') {
      hideSplash();
    }
  };

  window.notifyGameReady = function () {
    hideSplash();
  };

  window.callLog = function () {};
  window.callbackLog = function () {};
  window.changeAudio = function () {};
  window.isPlayingGame = function () {};
  window.setMenuVisible = function () {};
  window.closeMenu = function () {};
  window.playerReport = function () {};
  window.reconnect = function () {
    window.location.reload();
  };

  var helpEl = null;
  var helpKeyHandler = null;
  window.closeHelp = function () {
    if (helpEl && helpEl.parentNode) {
      helpEl.parentNode.removeChild(helpEl);
    }
    if (helpKeyHandler && typeof window.removeEventListener === 'function') {
      window.removeEventListener('keydown', helpKeyHandler);
    }
    helpEl = null;
    helpKeyHandler = null;
    if (typeof window.onClickCloseHelp === 'function') {
      try {
        window.onClickCloseHelp();
      } catch (_) {}
    }
  };

  window.openHelp = function () {
    window.closeHelp();
    var wrap = document.createElement('div');
    wrap.id = 'aurum-mines-help';
    wrap.innerHTML = [
      '  <section class="amh-panel" role="dialog" aria-modal="true" aria-labelledby="aurum-mines-help-title">',
      '    <header class="amh-header"><h1 id="aurum-mines-help-title">PAYTABLE</h1></header>',
      '    <div class="amh-scroll" tabindex="0" aria-label="Mines game rules">',
      '      <!-- Original paytable artwork and wording, restored from the complete supplied game captures. -->',
      '      <img class="amh-page" src="' + gameRoot + 'offline/rules-1.png" alt="Basic rules: choose a 3 by 3, 4 by 4, 5 by 5, or 6 by 6 board, set the mine count, and avoid mines to receive rewards">',
      '      <img class="amh-page" src="' + gameRoot + 'offline/rules-2.png" alt="Starting a game, mine difficulty, and the multiplier rewards collected with Take Win">',
      '      <img class="amh-page" src="' + gameRoot + 'offline/rules-3.png" alt="Take Win requires at least one selected square. Random flips an unopened tile; Auto Setting selects squares to open simultaneously">',
      '      <img class="amh-page" src="' + gameRoot + 'offline/rules-4.png" alt="Auto mode behavior, automatic cash-out after network disconnect, and automatic Auto mode stop when funds are insufficient">',
      '      <img class="amh-page" src="' + gameRoot + 'offline/rules-5.png" alt="Jackpot gift box rules, four jackpot levels, and the note that appearance and order depend on mine count">',
      '      <img class="amh-page" src="' + gameRoot + 'offline/rules-6.png" alt="Comparison Table of initial gift-box trigger spots for mine counts, rows 1 through 12">',
      '      <img class="amh-page" src="' + gameRoot + 'offline/rules-7.png" alt="Comparison Table rows 13 through 35, and the original malfunction-invalidates-round notice">',
      '    </div>',
      '    <footer class="amh-footer"><button type="button" class="amh-close" id="aurum-mines-help-close" aria-label="Close paytable"></button></footer>',
      '  </section>'
    ].join('\n');

    wrap.addEventListener('click', function (ev) {
      var target = ev.target;
      if (target === wrap || (target && (target.id === 'aurum-mines-help-close' || (typeof target.closest === 'function' && target.closest('#aurum-mines-help-close'))))) {
        window.closeHelp();
      }
    });
    document.body.appendChild(wrap);
    helpEl = wrap;
    helpKeyHandler = function (ev) {
      if (ev.key === 'Escape') window.closeHelp();
    };
    if (typeof window.addEventListener === 'function') {
      window.addEventListener('keydown', helpKeyHandler);
    }
  };
})();
