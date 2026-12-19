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
  window.closeHelp = function () {
    if (helpEl && helpEl.parentNode) {
      helpEl.parentNode.removeChild(helpEl);
    }
    helpEl = null;
    if (typeof window.onClickCloseHelp === 'function') {
      try {
        window.onClickCloseHelp();
      } catch (_) {}
    }
  };

  window.openHelp = function (info) {
    window.closeHelp();
    var betText = info && info.bet ? info.bet : '$1.00';
    var wrap = document.createElement('div');
    wrap.id = 'aurum-mines-help';
    wrap.innerHTML = [
      '<div class="amh-card">',
      '  <h2>MINES — Rules &amp; Paytable</h2>',
      '  <p>Select your grid size (<strong>3×3</strong>, <strong>4×4</strong>, <strong>5×5</strong>, or <strong>6×6</strong>), set your number of mines and stake (current bet: <strong>' + String(betText).replace(/[<>&"]/g, '') + '</strong>), then uncover safe star tiles to build your multiplier.</p>',
      '  <h3>How to Play</h3>',
      '  <ul>',
      '    <li>Press <strong>BET</strong> to start a manual round, or switch to <strong>AUTO</strong> to pre-select tiles for automatic rounds.</li>',
      '    <li>Each safe tile increases your current win multiplier along the step ladder at the top of the board.</li>',
      '    <li>Click <strong>CASH OUT</strong> after any safe reveal to collect your accumulated payout immediately.</li>',
      '    <li>Uncovering a bomb ends the round and forfeits the round stake.</li>',
      '  </ul>',
      '  <h3>Bonus Gift Boxes</h3>',
      '  <p>Milestone tiles can reveal Gift Boxes awarding instant bonus jackpots scaled to your bet:</p>',
      '  <div class="amh-grid">',
      '    <div class="amh-pill"><strong>MINI</strong>5× Total Bet</div>',
      '    <div class="amh-pill"><strong>MINOR</strong>15× Total Bet</div>',
      '    <div class="amh-pill"><strong>MAJOR</strong>50× Total Bet</div>',
      '    <div class="amh-pill"><strong>GRAND</strong>250× Total Bet</div>',
      '  </div>',
      '  <h3>Game Specifications</h3>',
      '  <p>Theoretical RTP: <strong>96.50%</strong> · Multipliers scale dynamically with grid size and mine count.</p>',
      '  <button type="button" class="amh-close" id="aurum-mines-help-close">Close</button>',
      '</div>'
    ].join('\n');

    wrap.addEventListener('click', function (ev) {
      if (ev.target === wrap) window.closeHelp();
    });
    document.body.appendChild(wrap);
    var closeBtn = document.getElementById('aurum-mines-help-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        window.closeHelp();
      });
    }
    helpEl = wrap;
  };
})();
