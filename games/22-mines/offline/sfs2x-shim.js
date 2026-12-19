(function () {
  'use strict';

  var ctx = window.__AURUM_MINES_CTX || {
    siteOrigin: window.location.origin,
    gameSlug: '22-mines',
    token: ''
  };

  var BET_RANGE = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];
  var DEFAULT_BET = 100;
  var FIELD_SIZES = [3, 4, 5, 6];
  var BOMB_LIMITS = [8, 15, 24, 35];
  var JACKPOT_MULTS = [5, 15, 50, 250];

  var SYMBOL_NOT_STEPPED = 0;
  var SYMBOL_STEPPED = 1;
  var SYMBOL_BOMB_NOT_STEPPED = 2;
  var SYMBOL_BOMB_STEPPED = 3;
  var SYMBOL_GIFT_ONE = 4;
  var SYMBOL_GIFT_TWO = 5;
  var SYMBOL_GIFT_THREE = 6;
  var SYMBOL_GIFT_FOUR = 7;
  var SYMBOL_FLAG = 8;

  var state = {
    userPoint: 1000000, // $10,000.00 default demo fallback (cents)
    balancePromise: null,
    round: null,
    activeSfs: null,
    puremvcFacade: null
  };

  function randInt(max) {
    if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
      var arr = new Uint32Array(1);
      var limit = Math.floor(0x100000000 / max) * max;
      do {
        window.crypto.getRandomValues(arr);
      } while (arr[0] >= limit);
      return arr[0] % max;
    }
    return Math.floor(Math.random() * max);
  }

  function computeNextWinList(boardSize, bombCount) {
    var total = boardSize * boardSize;
    var safe = Math.max(1, total - bombCount);
    var list = [];
    var invProb = 1;
    var prev = 1.0;
    for (var k = 1; k <= safe; k++) {
      invProb = invProb * ((total - k + 1) / (safe - k + 1));
      var mult = Math.round(0.96 * invProb * 100) / 100;
      if (mult <= prev) mult = Math.round((prev + 0.01) * 100) / 100;
      list.push(mult);
      prev = mult;
    }
    return list;
  }

  function computeJpLevelIndex(maxSafe) {
    if (maxSafe <= 1) return [0, -1, -1, -1];
    if (maxSafe === 2) return [0, 1, -1, -1];
    if (maxSafe === 3) return [0, 1, 2, -1];
    var i3 = maxSafe - 1;
    var i2 = Math.min(i3 - 1, Math.max(2, Math.floor((maxSafe - 1) * 0.65)));
    var i1 = Math.min(i2 - 1, Math.max(1, Math.floor((maxSafe - 1) * 0.4)));
    var i0 = Math.min(i1 - 1, Math.max(0, Math.floor((maxSafe - 1) * 0.15)));
    return [i0, i1, i2, i3];
  }

  function buildProbData() {
    return {
      fieldSize: FIELD_SIZES.slice(),
      bombCountUpperLimit: BOMB_LIMITS.slice(),
      jackPotPrice: BET_RANGE.map(function (b) {
        return JACKPOT_MULTS.map(function (m) {
          return Math.round(b * m);
        });
      }),
      firstNexWinList: FIELD_SIZES.map(function (n) {
        return computeNextWinList(n, 1);
      })
    };
  }

  function fetchInitialBalance() {
    if (state.balancePromise) return state.balancePromise;
    if (!ctx.token) {
      state.balancePromise = Promise.resolve(state.userPoint);
      return state.balancePromise;
    }
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (_) {} }, 2500) : null;
    state.balancePromise = fetch(ctx.siteOrigin + '/api/sim/account', {
      headers: { Authorization: 'Bearer ' + ctx.token },
      signal: ctrl ? ctrl.signal : undefined
    })
      .then(function (r) {
        if (!r.ok) throw new Error('status ' + r.status);
        return r.json();
      })
      .then(function (d) {
        if (d && typeof d.tokens === 'number' && Number.isFinite(d.tokens) && d.tokens >= 0) {
          state.userPoint = Math.round(d.tokens * 100);
        }
        return state.userPoint;
      })
      .catch(function () {
        return state.userPoint;
      })
      .finally(function () {
        if (timer) clearTimeout(timer);
      });
    return state.balancePromise;
  }

  function syncHeader(cents) {
    if (typeof window.__AURUM_SYNC_HEADER === 'function') {
      try {
        window.__AURUM_SYNC_HEADER(Math.round(cents) / 100);
      } catch (_) {}
    }
  }

  function pushSetPoints(cents) {
    state.userPoint = Math.max(0, Math.round(cents));
    var sfs = state.activeSfs;
    if (!sfs || !sfs.isConnected || !window.SFS2X) return;
    var params = new window.SFS2X.SFSObject();
    params.putInt('Status', 0);
    params.putLong('TIS', Date.now());
    params.putLong('UserPoint', state.userPoint);
    sfs._emit(window.SFS2X.SFSEvent.EXTENSION_RESPONSE, {
      cmd: 'SetPointsResult',
      params: params
    });
  }

  if (typeof window.__AURUM_ON_BALANCE_SYNC === 'function') {
    window.__AURUM_ON_BALANCE_SYNC(function (msg) {
      if (!msg || typeof msg.tokens !== 'number' || !Number.isFinite(msg.tokens)) return;
      if (state.round && !state.round.ended) return;
      pushSetPoints(Math.round(msg.tokens * 100));
    });
  }

  var lowBalActive = false;
  function triggerLowBalanceModal(balCents, betCents) {
    if (lowBalActive || typeof window.__AURUM_SHOW_LOW_BALANCE !== 'function') return;
    lowBalActive = true;
    try {
      window.__AURUM_SHOW_LOW_BALANCE({
        balance: Math.max(0, Math.round(balCents)) / 100,
        bet: Math.max(0, Math.round(betCents)) / 100,
        onTopup: function (newTokens) {
          lowBalActive = false;
          if (typeof newTokens === 'number' && Number.isFinite(newTokens)) {
            pushSetPoints(Math.round(newTokens * 100));
          }
        },
        onClose: function () {
          lowBalActive = false;
        }
      });
    } catch (_) {
      lowBalActive = false;
    }
    setTimeout(function () {
      lowBalActive = false;
    }, 1500);
  }

  // Intercept puremvc to detect client-side insufficient-balance notification cleanly
  var _realPureMvc = null;
  function patchPureMvc(pm) {
    if (!pm || pm.__aurumPatched) return pm;
    pm.__aurumPatched = true;
    var origSend = pm.Facade && pm.Facade.prototype && pm.Facade.prototype.sendNotification;
    if (typeof origSend === 'function') {
      pm.Facade.prototype.sendNotification = function (name, body, type) {
        state.puremvcFacade = this;
        if (name === 'MsgEvent.showString' && body && typeof body.content === 'string') {
          if (body.content.toLowerCase().indexOf('insufficient balance') !== -1) {
            try {
              var gdp = this.retrieveProxy('GameDataProxy');
              if (gdp) {
                triggerLowBalanceModal(gdp.userPoint, gdp.totalBetPoint);
              }
            } catch (_) {}
          }
        }
        return origSend.apply(this, arguments);
      };
    }
    return pm;
  }

  Object.defineProperty(window, 'puremvc', {
    configurable: true,
    enumerable: true,
    get: function () {
      return _realPureMvc;
    },
    set: function (val) {
      _realPureMvc = patchPureMvc(val);
    }
  });

  function sfsValToJs(v) {
    if (v == null || typeof v !== 'object') return v;
    if (typeof v.size === 'function' && typeof v.get === 'function') {
      var arr = [];
      for (var i = 0; i < v.size(); i++) {
        arr.push(sfsValToJs(v.get(i)));
      }
      return arr;
    }
    if (typeof v.getKeysArray === 'function') {
      return sfsObjToJs(v);
    }
    return v;
  }

  function sfsObjToJs(obj) {
    var out = {};
    if (!obj || typeof obj.getKeysArray !== 'function') return out;
    var keys = obj.getKeysArray();
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (k === 'find') continue;
      out[k] = sfsValToJs(obj.get(k));
    }
    return out;
  }

  function makeBodyParams(bodyObj) {
    var SFSObject = window.SFS2X.SFSObject;
    var p = new SFSObject();
    p.putUtfString('body', JSON.stringify(bodyObj));
    return p;
  }

  function clone2D(grid) {
    return grid.map(function (col) {
      return col.slice();
    });
  }

  function createRound(totalBet, fieldIndex, bombCount, autoPicture) {
    var n = FIELD_SIZES[fieldIndex] || 5;
    var maxBombs = BOMB_LIMITS[fieldIndex] || n * n - 1;
    var bCount = Math.max(1, Math.min(maxBombs, Number(bombCount) || 1));
    var totalCells = n * n;
    var indices = [];
    for (var i = 0; i < totalCells; i++) indices.push(i);
    for (var j = totalCells - 1; j > 0; j--) {
      var r = randInt(j + 1);
      var tmp = indices[j];
      indices[j] = indices[r];
      indices[r] = tmp;
    }

    var bombGrid = [];
    var picture = [];
    for (var c = 0; c < n; c++) {
      bombGrid.push(new Array(n).fill(false));
      picture.push(new Array(n).fill(SYMBOL_NOT_STEPPED));
    }
    for (var k = 0; k < bCount; k++) {
      var idx = indices[k];
      var bc = Math.floor(idx / n);
      var br = idx % n;
      bombGrid[bc][br] = true;
    }

    var hasAuto = Array.isArray(autoPicture) && autoPicture.length === n;
    var betIndex = BET_RANGE.indexOf(totalBet);
    if (betIndex < 0) betIndex = 2;

    var maxSafe = totalCells - bCount;
    return {
      n: n,
      fieldIndex: fieldIndex,
      bombCount: bCount,
      totalBet: totalBet,
      betIndex: betIndex,
      maxSafe: maxSafe,
      nextWinList: computeNextWinList(n, bCount),
      jpLevelIndex: computeJpLevelIndex(maxSafe),
      bombGrid: bombGrid,
      picture: picture,
      hasAuto: hasAuto,
      autoPicture: hasAuto ? autoPicture : null,
      step: -1,
      boardWin: 0,
      jackPotTotalWin: 0,
      jackpotList: [],
      ended: false
    };
  }

  function clearPreviousFlags(round) {
    for (var c = 0; c < round.n; c++) {
      for (var r = 0; r < round.n; r++) {
        if (round.picture[c][r] === SYMBOL_FLAG) {
          round.picture[c][r] = SYMBOL_STEPPED;
        }
      }
    }
  }

  function revealRemainingBombs(round) {
    for (var c = 0; c < round.n; c++) {
      for (var r = 0; r < round.n; r++) {
        if (round.bombGrid[c][r] && round.picture[c][r] === SYMBOL_NOT_STEPPED) {
          round.picture[c][r] = SYMBOL_BOMB_NOT_STEPPED;
        }
      }
    }
  }

  function maybeGiftTier(round, stepIdx) {
    // Only on non-final manual picks so GameMediator & JackpotComponent credit sync cleanly
    if (stepIdx >= round.maxSafe - 1) return -1;
    var tier = round.jpLevelIndex.indexOf(stepIdx);
    if (tier < 0) return -1;
    // Small gift trigger chance per milestone (~5% Mini, ~2% Minor, ~1% Major, ~0.2% Grand)
    var thresholds = [50, 20, 10, 2];
    if (randInt(1000) < thresholds[tier]) {
      return tier;
    }
    return -1;
  }

  function createPatch(realSfs) {
    if (!realSfs || realSfs.__aurumPatched) return realSfs;

    function VirtualSmartFox(config) {
      this.config = Object.assign({ host: 'offline.mines.local', port: 443, zone: 'FCGame', useSSL: true }, config || {});
      this.isConnected = false;
      this.lastJoinedRoom = { id: 1, name: 'game27009' };
      this._listeners = Object.create(null);
      state.activeSfs = this;
    }

    VirtualSmartFox.prototype.addEventListener = function (evt, fn, scope) {
      if (!evt || typeof fn !== 'function') return;
      if (!this._listeners[evt]) this._listeners[evt] = [];
      this._listeners[evt].push({ fn: fn, scope: scope || null });
    };

    VirtualSmartFox.prototype.removeEventListener = function (evt, fn) {
      var list = this._listeners[evt];
      if (!list) return;
      this._listeners[evt] = list.filter(function (entry) {
        return entry.fn !== fn;
      });
    };

    VirtualSmartFox.prototype._emit = function (evt, payload) {
      var list = (this._listeners[evt] || []).slice();
      for (var i = 0; i < list.length; i++) {
        try {
          list[i].fn.call(list[i].scope, payload);
        } catch (err) {
          console.error('[sfs2x-shim] listener error on', evt, err);
        }
      }
    };

    VirtualSmartFox.prototype.enableLagMonitor = function () {};

    VirtualSmartFox.prototype.connect = function () {
      var self = this;
      fetchInitialBalance();
      setTimeout(function () {
        self.isConnected = true;
        self._emit(realSfs.SFSEvent.CONNECTION, { success: true });
      }, 20);
    };

    VirtualSmartFox.prototype.disconnect = function () {
      this.isConnected = false;
      this._listeners = Object.create(null);
    };

    VirtualSmartFox.prototype._sendExt = function (cmd, params) {
      var self = this;
      setTimeout(function () {
        if (!self.isConnected) return;
        self._emit(realSfs.SFSEvent.EXTENSION_RESPONSE, { cmd: cmd, params: params });
      }, 25);
    };

    VirtualSmartFox.prototype.send = function (req) {
      var self = this;
      if (!req) return;

      // LoginRequest
      if (typeof req._userName === 'string' && typeof req._extCmd === 'undefined') {
        setTimeout(function () {
          self._emit(realSfs.SFSEvent.LOGIN, {
            user: { name: req._userName || 'aurum_player' },
            data: new realSfs.SFSObject()
          });
          var lobbyParams = new realSfs.SFSObject();
          lobbyParams.putUtfString('NickName', req._userName || 'aurum_player');
          self._sendExt('LobbyInfo', lobbyParams);

          fetchInitialBalance().then(function (cents) {
            var initPayload = {
              betRange: BET_RANGE.slice(),
              defaultBet: DEFAULT_BET,
              userPoint: cents,
              testMode: false,
              probData: buildProbData()
            };
            self._sendExt('EV_SC_GAME_INIT', makeBodyParams(initPayload));
          });
        }, 25);
        return;
      }

      var cmd = req._extCmd;
      var data = sfsObjToJs(req._params);

      if (cmd === 'EV_CS_MINESWEEPER_NEXT_WIN') {
        var fi = Math.max(0, Math.min(FIELD_SIZES.length - 1, Number(data.fieldIndex) || 0));
        var n = FIELD_SIZES[fi];
        var maxB = BOMB_LIMITS[fi];
        var bc = Math.max(1, Math.min(maxB, Number(data.bombCount) || 1));
        self._sendExt('EV_SC_MINESWEEPER_NEXT_WIN', makeBodyParams({
          nextWinList: computeNextWinList(n, bc),
          jpLevelIndex: computeJpLevelIndex(n * n - bc)
        }));
        return;
      }

      if (cmd === 'EV_CS_MINESWEEPER_BET') {
        var totalBet = Number(data.totalBet) || DEFAULT_BET;
        var fieldIdx = Math.max(0, Math.min(FIELD_SIZES.length - 1, Number(data.fieldIndex) || 0));
        var bombCount = Number(data.bombCount) || 1;
        if (state.userPoint < totalBet || totalBet <= 0) {
          var errParams = new realSfs.SFSObject();
          errParams.putInt('errorCode', 20102);
          self._sendExt('EV_SC_ERROR_NOTIFY', errParams);
          triggerLowBalanceModal(state.userPoint, totalBet);
          return;
        }
        state.userPoint -= totalBet;
        syncHeader(state.userPoint);
        state.round = createRound(totalBet, fieldIdx, bombCount, data.autoPicture);

        var betRes = new realSfs.SFSObject();
        betRes.putInt('status', 0);
        betRes.putLong('totalBet', totalBet);
        betRes.putInt('fieldIndex', fieldIdx);
        betRes.putInt('bombCount', state.round.bombCount);
        self._sendExt('EV_SC_MINESWEEPER_BET_SUCCESS', betRes);
        return;
      }

      if (cmd === 'EV_CS_MINESWEEPER_SPIN') {
        var round = state.round;
        if (!round || round.ended) return;

        // Mark previously displayed jackpots as already displayed
        round.jackpotList = round.jackpotList.map(function (jp) {
          return Object.assign({}, jp, { isDisplay: true });
        });

        if (round.hasAuto) {
          var picks = [];
          var hitBomb = false;
          for (var c = 0; c < round.n; c++) {
            for (var r = 0; r < round.n; r++) {
              if (round.autoPicture[c] && round.autoPicture[c][r] === 1) {
                picks.push([c, r]);
                if (round.bombGrid[c][r]) {
                  round.picture[c][r] = SYMBOL_BOMB_STEPPED;
                  hitBomb = true;
                } else {
                  round.picture[c][r] = SYMBOL_STEPPED;
                }
              }
            }
          }
          revealRemainingBombs(round);
          round.ended = true;
          if (hitBomb || picks.length === 0) {
            round.boardWin = 0;
            round.step = 0;
          } else {
            round.step = Math.min(round.nextWinList.length - 1, picks.length - 1);
            var multAuto = round.nextWinList[round.step] || 1;
            round.boardWin = Math.round(round.totalBet * multAuto);
            state.userPoint += round.boardWin;
            syncHeader(state.userPoint);
          }
          self._sendExt('EV_SC_MINESWEEPER_RESULT', makeBodyParams({
            picture: clone2D(round.picture),
            boardWin: round.boardWin,
            currentStep: Math.max(0, round.step),
            jackPotTotalWin: round.jackPotTotalWin,
            jackpotList: round.jackpotList.slice(),
            timestamp: Date.now(),
            isEnd: true,
            userPoint: state.userPoint
          }));
          return;
        }

        var col = Math.max(0, Math.min(round.n - 1, Number(data.colIndex) || 0));
        var row = Math.max(0, Math.min(round.n - 1, Number(data.rowIndex) || 0));
        if (round.picture[col][row] !== SYMBOL_NOT_STEPPED) return;

        clearPreviousFlags(round);

        if (round.bombGrid[col][row]) {
          round.picture[col][row] = SYMBOL_BOMB_STEPPED;
          revealRemainingBombs(round);
          round.boardWin = 0;
          round.ended = true;
          self._sendExt('EV_SC_MINESWEEPER_RESULT', makeBodyParams({
            picture: clone2D(round.picture),
            boardWin: 0,
            currentStep: Math.max(0, round.step),
            jackPotTotalWin: round.jackPotTotalWin,
            jackpotList: round.jackpotList.slice(),
            timestamp: Date.now(),
            isEnd: true,
            userPoint: state.userPoint
          }));
          return;
        }

        round.step += 1;
        var mult = round.nextWinList[Math.min(round.nextWinList.length - 1, round.step)] || 1;
        round.boardWin = Math.round(round.totalBet * mult);
        var isFullClear = round.step + 1 >= round.maxSafe;

        var tier = maybeGiftTier(round, round.step);
        if (tier >= 0) {
          var giftSymbols = [SYMBOL_GIFT_ONE, SYMBOL_GIFT_TWO, SYMBOL_GIFT_THREE, SYMBOL_GIFT_FOUR];
          var jpWin = Math.round(round.totalBet * JACKPOT_MULTS[tier]);
          round.picture[col][row] = giftSymbols[tier];
          round.jackPotTotalWin += jpWin;
          round.jackpotList.push({
            isDisplay: false,
            jackpotType: giftSymbols[tier],
            totalWin: jpWin
          });
          state.userPoint += jpWin;
          syncHeader(state.userPoint);
        } else {
          // Mid-round: show FLAG (8) with current payout on the active tile; client showSweeperResult
          // switches the prior FLAG tile back to STEPPED (1) while keeping its _isStepped=true.
          // On full clear (isEnd=true): send STEPPED (1) for the final tile so client showLastSymbol
          // triggers the final FLAG animation only on this tile without extra flags on prior tiles.
          round.picture[col][row] = isFullClear ? SYMBOL_STEPPED : SYMBOL_FLAG;
        }

        if (isFullClear) {
          round.ended = true;
          revealRemainingBombs(round);
          state.userPoint += round.boardWin;
          syncHeader(state.userPoint);
        }

        self._sendExt('EV_SC_MINESWEEPER_RESULT', makeBodyParams({
          picture: clone2D(round.picture),
          boardWin: round.boardWin,
          currentStep: Math.max(0, round.step),
          jackPotTotalWin: round.jackPotTotalWin,
          jackpotList: round.jackpotList.slice(),
          timestamp: Date.now(),
          isEnd: isFullClear,
          userPoint: state.userPoint
        }));
        return;
      }

      if (cmd === 'EV_CS_MINESWEEPER_CASH_OUT') {
        var rRound = state.round;
        if (!rRound || rRound.ended) return;
        rRound.jackpotList = rRound.jackpotList.map(function (jp) {
          return Object.assign({}, jp, { isDisplay: true });
        });
        revealRemainingBombs(rRound);
        rRound.ended = true;
        state.userPoint += rRound.boardWin;
        syncHeader(state.userPoint);
        self._sendExt('EV_SC_MINESWEEPER_RESULT', makeBodyParams({
          picture: clone2D(rRound.picture),
          boardWin: rRound.boardWin,
          currentStep: Math.max(0, rRound.step),
          jackPotTotalWin: rRound.jackPotTotalWin,
          jackpotList: rRound.jackpotList.slice(),
          timestamp: Date.now(),
          isEnd: true,
          userPoint: state.userPoint
        }));
      }
    };

    var wrapped = Object.create(realSfs);
    Object.defineProperty(wrapped, 'SmartFox', {
      configurable: true,
      enumerable: true,
      value: VirtualSmartFox
    });
    Object.defineProperty(wrapped, '__aurumPatched', {
      configurable: true,
      enumerable: false,
      value: true
    });
    return wrapped;
  }

  var _sfs = null;
  Object.defineProperty(window, 'SFS2X', {
    configurable: true,
    enumerable: true,
    get: function () {
      return _sfs;
    },
    set: function (val) {
      _sfs = createPatch(val);
    }
  });
})();
