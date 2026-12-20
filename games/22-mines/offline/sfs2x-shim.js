(function () {
  'use strict';

  var ctx = window.__AURUM_MINES_CTX || {
    siteOrigin: window.location.origin,
    gameSlug: '22-mines',
    token: ''
  };

  var state = {
    userPoint: 0,
    balancePromise: null,
    serverConfig: null,
    round: null,
    requestCounter: 0,
    activeSfs: null,
    puremvcFacade: null
  };

  function apiCall(path, payload, keepalive) {
    if (!ctx.token) return Promise.reject(new Error('Sign in to play Mines.'));
    var headers = { Authorization: 'Bearer ' + ctx.token, 'Content-Type': 'application/json' };
    return fetch(ctx.siteOrigin + path, {
      method: payload === undefined ? 'GET' : 'POST',
      headers: headers,
      body: payload === undefined ? undefined : JSON.stringify(payload),
      cache: 'no-store',
      keepalive: !!keepalive
    }).then(function (response) {
      return response.json().catch(function () { return {}; }).then(function (data) {
        if (!response.ok) {
          var err = new Error(data.message || data.error || 'Mines server request failed.');
          err.status = response.status;
          err.data = data;
          throw err;
        }
        return data;
      });
    });
  }

  function makeRequestId() {
    try {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
      if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
        var bytes = new Uint32Array(2);
        window.crypto.getRandomValues(bytes);
        return String(Date.now()) + '-' + bytes[0].toString(36) + bytes[1].toString(36);
      }
    } catch (_) {}
    state.requestCounter += 1;
    return String(Date.now()) + '-' + state.requestCounter;
  }

  function fetchInitialBalance() {
    if (state.balancePromise) return state.balancePromise;
    if (!ctx.token) {
      state.balancePromise = Promise.reject(new Error('Sign in to play Mines.'));
      state.balancePromise.catch(function () {});
      return state.balancePromise;
    }
    state.balancePromise = apiCall('/api/mines/round/resume', {})
      .then(function (resume) {
        state.recoveredRound = resume && resume.recovered ? resume : null;
        return Promise.all([apiCall('/api/sim/account'), apiCall('/api/mines/config')]);
      })
      .then(function (values) {
        var account = values[0] || {};
        state.serverConfig = values[1] || null;
        if (typeof account.tokens !== 'number' || !Number.isFinite(account.tokens) || account.tokens < 0) {
          throw new Error('Mines balance could not be loaded from the server.');
        }
        state.userPoint = Math.round(account.tokens * 100);
        state.round = null;
        return state.userPoint;
      });
    state.balancePromise.catch(function () {});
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

  function applyServerBalance(data) {
    if (data && typeof data.tokens === 'number' && Number.isFinite(data.tokens) && data.tokens >= 0) {
      state.userPoint = Math.round(data.tokens * 100);
      syncHeader(state.userPoint);
    } else if (data && typeof data.userPoint === 'number' && Number.isFinite(data.userPoint) && data.userPoint >= 0) {
      state.userPoint = Math.round(data.userPoint);
      syncHeader(state.userPoint);
    }
  }

  function sendServerResult(sfs, data) {
    applyServerBalance(data);
    if (data && data.isEnd) state.round = null;
    else if (data && data.roundId) state.round = data;
    sfs._sendExt('EV_SC_MINESWEEPER_RESULT', makeBodyParams(data || {}));
  }

  function sendApiError(sfs, err, betCents) {
    var details = err && err.data ? err.data : {};
    if (typeof details.balanceCents === 'number') {
      state.userPoint = Math.max(0, Math.round(details.balanceCents));
      syncHeader(state.userPoint);
    }
    var insufficient = details.code === 'INSUFFICIENT_BALANCE' || details.error === 'INSUFFICIENT_BALANCE';
    var params = new window.SFS2X.SFSObject();
    params.putInt('errorCode', insufficient ? 20102 : 20101);
    sfs._sendExt('EV_SC_ERROR_NOTIFY', params);
    if (insufficient) triggerLowBalanceModal(state.userPoint, Number(betCents) || 0);
    console.error('[sfs2x-shim] server rejected Mines request:', err && err.message);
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
      fetchInitialBalance().catch(function (err) {
        console.error('[sfs2x-shim] Mines server initialization failed:', err && err.message);
      });
      setTimeout(function () {
        self.isConnected = true;
        self._emit(realSfs.SFSEvent.CONNECTION, { success: true });
      }, 20);
    };

    VirtualSmartFox.prototype.disconnect = function () {
      var self = this;
      if (state.round && !state.round.isEnd) {
        apiCall('/api/mines/round/cashout', { roundId: state.round.roundId }, true).then(function (data) {
          applyServerBalance(data);
        }).catch(function (err) {
          console.warn('[sfs2x-shim] Mines disconnect settlement deferred to reconnect:', err && err.message);
        });
      }
      this.isConnected = false;
      this._listeners = Object.create(null);
      if (state.activeSfs === self) state.activeSfs = null;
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

      // Login remains a SmartFox-compatible event, but balance and math config
      // are loaded from the authenticated server API before the game is enabled.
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
            var config = state.serverConfig;
            if (!config || !Array.isArray(config.betRange) || !config.probData) {
              throw new Error('Mines server configuration is unavailable.');
            }
            var initPayload = {
              betRange: config.betRange.slice(),
              defaultBet: config.defaultBet,
              userPoint: cents,
              testMode: false,
              probData: config.probData,
              modelDisclosure: config.modelDisclosure
            };
            self._sendExt('EV_SC_GAME_INIT', makeBodyParams(initPayload));
          }).catch(function (err) {
            sendApiError(self, err, 0);
          });
        }, 25);
        return;
      }

      var cmd = req._extCmd;
      var data = sfsObjToJs(req._params);

      if (cmd === 'EV_CS_MINESWEEPER_NEXT_WIN') {
        apiCall('/api/mines/odds', {
          fieldIndex: data.fieldIndex,
          bombCount: data.bombCount
        }).then(function (odds) {
          self._sendExt('EV_SC_MINESWEEPER_NEXT_WIN', makeBodyParams(odds));
        }).catch(function (err) {
          sendApiError(self, err, 0);
        });
        return;
      }

      if (cmd === 'EV_CS_MINESWEEPER_BET') {
        var totalBetCents = Number(data.totalBet);
        if (!Number.isFinite(totalBetCents) && state.serverConfig) totalBetCents = Number(state.serverConfig.defaultBet);
        var body = {
          bet: Number.isFinite(totalBetCents) ? totalBetCents / 100 : 0,
          fieldIndex: data.fieldIndex,
          bombCount: data.bombCount,
          autoPicture: sfsValToJs(data.autoPicture),
          requestId: makeRequestId()
        };
        apiCall('/api/mines/round/start', body).then(function (started) {
          state.round = {
            roundId: started.roundId,
            fieldIndex: started.fieldIndex,
            fieldSize: started.fieldSize,
            bombCount: started.bombCount,
            hasAuto: !!started.hasAuto,
            isEnd: false
          };
          applyServerBalance(started);
          var betRes = new realSfs.SFSObject();
          betRes.putInt('status', 0);
          betRes.putLong('totalBet', Math.round(Number(started.bet) * 100));
          betRes.putInt('fieldIndex', Number(started.fieldIndex));
          betRes.putInt('bombCount', Number(started.bombCount));
          self._sendExt('EV_SC_MINESWEEPER_BET_SUCCESS', betRes);
        }).catch(function (err) {
          sendApiError(self, err, Number.isFinite(totalBetCents) ? totalBetCents : 0);
        });
        return;
      }

      if (cmd === 'EV_CS_MINESWEEPER_SPIN') {
        var pickBody = state.round && state.round.hasAuto
          ? { auto: true, roundId: state.round.roundId }
          : { colIndex: data.colIndex, rowIndex: data.rowIndex, roundId: state.round && state.round.roundId };
        apiCall('/api/mines/round/pick', pickBody).then(function (result) {
          sendServerResult(self, result);
        }).catch(function (err) {
          sendApiError(self, err, 0);
        });
        return;
      }

      if (cmd === 'EV_CS_MINESWEEPER_CASH_OUT') {
        apiCall('/api/mines/round/cashout', { roundId: state.round && state.round.roundId }).then(function (result) {
          sendServerResult(self, result);
        }).catch(function (err) {
          sendApiError(self, err, 0);
        });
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

  if (typeof window.addEventListener === 'function') {
    window.addEventListener('pagehide', function () {
      if (state.round && !state.round.isEnd) {
        apiCall('/api/mines/round/cashout', { roundId: state.round.roundId }, true).catch(function () {});
      }
    });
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
