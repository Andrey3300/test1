(function webpackUniversalModuleDefinition(root, factory) {
	if(typeof exports === 'object' && typeof module === 'object')
		module.exports = factory();
	else if(typeof define === 'function' && define.amd)
		define("GameInit", [], factory);
	else if(typeof exports === 'object')
		exports["GameInit"] = factory();
	else
		root["GameInit"] = factory();
})(window, function() {
return /******/ (function(modules) { // webpackBootstrap
/******/ 	// The module cache
/******/ 	var installedModules = {};
/******/
/******/ 	// The require function
/******/ 	function __webpack_require__(moduleId) {
/******/
/******/ 		// Check if module is in cache
/******/ 		if(installedModules[moduleId]) {
/******/ 			return installedModules[moduleId].exports;
/******/ 		}
/******/ 		// Create a new module (and put it into the cache)
/******/ 		var module = installedModules[moduleId] = {
/******/ 			i: moduleId,
/******/ 			l: false,
/******/ 			exports: {}
/******/ 		};
/******/
/******/ 		// Execute the module function
/******/ 		modules[moduleId].call(module.exports, module, module.exports, __webpack_require__);
/******/
/******/ 		// Flag the module as loaded
/******/ 		module.l = true;
/******/
/******/ 		// Return the exports of the module
/******/ 		return module.exports;
/******/ 	}
/******/
/******/
/******/ 	// expose the modules object (__webpack_modules__)
/******/ 	__webpack_require__.m = modules;
/******/
/******/ 	// expose the module cache
/******/ 	__webpack_require__.c = installedModules;
/******/
/******/ 	// define getter function for harmony exports
/******/ 	__webpack_require__.d = function(exports, name, getter) {
/******/ 		if(!__webpack_require__.o(exports, name)) {
/******/ 			Object.defineProperty(exports, name, { enumerable: true, get: getter });
/******/ 		}
/******/ 	};
/******/
/******/ 	// define __esModule on exports
/******/ 	__webpack_require__.r = function(exports) {
/******/ 		if(typeof Symbol !== 'undefined' && Symbol.toStringTag) {
/******/ 			Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });
/******/ 		}
/******/ 		Object.defineProperty(exports, '__esModule', { value: true });
/******/ 	};
/******/
/******/ 	// create a fake namespace object
/******/ 	// mode & 1: value is a module id, require it
/******/ 	// mode & 2: merge all properties of value into the ns
/******/ 	// mode & 4: return value when already ns object
/******/ 	// mode & 8|1: behave like require
/******/ 	__webpack_require__.t = function(value, mode) {
/******/ 		if(mode & 1) value = __webpack_require__(value);
/******/ 		if(mode & 8) return value;
/******/ 		if((mode & 4) && typeof value === 'object' && value && value.__esModule) return value;
/******/ 		var ns = Object.create(null);
/******/ 		__webpack_require__.r(ns);
/******/ 		Object.defineProperty(ns, 'default', { enumerable: true, value: value });
/******/ 		if(mode & 2 && typeof value != 'string') for(var key in value) __webpack_require__.d(ns, key, function(key) { return value[key]; }.bind(null, key));
/******/ 		return ns;
/******/ 	};
/******/
/******/ 	// getDefaultExport function for compatibility with non-harmony modules
/******/ 	__webpack_require__.n = function(module) {
/******/ 		var getter = module && module.__esModule ?
/******/ 			function getDefault() { return module['default']; } :
/******/ 			function getModuleExports() { return module; };
/******/ 		__webpack_require__.d(getter, 'a', getter);
/******/ 		return getter;
/******/ 	};
/******/
/******/ 	// Object.prototype.hasOwnProperty.call
/******/ 	__webpack_require__.o = function(object, property) { return Object.prototype.hasOwnProperty.call(object, property); };
/******/
/******/ 	// __webpack_public_path__
/******/ 	__webpack_require__.p = "";
/******/
/******/
/******/ 	// Load entry module and return exports
/******/ 	return __webpack_require__(__webpack_require__.s = 0);
/******/ })
/************************************************************************/
/******/ ([
/* 0 */
/***/ (function(module, exports, __webpack_require__) {

"use strict";

Object.defineProperty(exports, "__esModule", { value: true });
var Main_1 = __webpack_require__(1);
exports.Main = Main_1.Main;


/***/ }),
/* 1 */
/***/ (function(module, exports, __webpack_require__) {

"use strict";

Object.defineProperty(exports, "__esModule", { value: true });
var Stage_1 = __webpack_require__(2);
var Main = /** @class */ (function () {
    function Main(gin, engine, isMobile, stageOptions, isUsingSingleCodeBase, shouldNotUsePixiResolution, shouldRoundPixels, isUsingLegacyPixi) {
        var _this = this;
        if (isMobile === void 0) { isMobile = true; }
        if (stageOptions === void 0) { stageOptions = undefined; }
        if (isUsingSingleCodeBase === void 0) { isUsingSingleCodeBase = false; }
        if (shouldNotUsePixiResolution === void 0) { shouldNotUsePixiResolution = false; }
        if (shouldRoundPixels === void 0) { shouldRoundPixels = true; }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        this._egtLib = null;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        this._game = null;
        this._stage = null;
        this._gin = -1;
        this._engine = null;
        this._isMobile = false;
        this._stageOptions = null;
        this._isEngineUsingNamespaces = false;
        this._isUsingSingleCodeBase = false;
        this._isUsingLegacyPixi = true;
        this._gin = +gin;
        this._engine = engine;
        this._isMobile = isMobile;
        this._stageOptions = stageOptions;
        this._isUsingSingleCodeBase = isUsingSingleCodeBase;
        this._isUsingLegacyPixi = isUsingLegacyPixi;
        var additionalHeightOnSmallDevices = 0;
        if (!this._engine) {
            this.abort('No Engine');
            return;
        }
        var mainTag = window.document.getElementById('gpts');
        mainTag.addEventListener('click', function () {
            window.focus();
        });
        window.focus();
        var autoRouletteGins = [3, 6, 8, 11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 20201];
        if (autoRouletteGins.indexOf(this._gin) > -1) {
            additionalHeightOnSmallDevices = 50;
        }
        var namespacedGins = [
            3,
            6,
            8,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            21,
            22,
            23,
            20201,
            591,
            500,
            20,
            550,
        ];
        this._isEngineUsingNamespaces = namespacedGins.indexOf(this._gin) !== -1;
        if (this._isUsingSingleCodeBase || this._isMobile) {
            if (this._isEngineUsingNamespaces) {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                this._egtLib = window.com.egt.library;
            }
            else {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                this._egtLib = window.egtLibrary;
            }
        }
        else {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            this._egtLib = window.com.egt.library;
        }
        this._stage = new Stage_1.Stage(this._egtLib, this._isMobile, this._stageOptions, this._isUsingSingleCodeBase, shouldNotUsePixiResolution, shouldRoundPixels, additionalHeightOnSmallDevices, this._isUsingLegacyPixi);
        window.addEventListener('message', function (event) {
            if (typeof event.data === 'object' && event.data.id === 'EventForGame' && _this._game != null) {
                if (event.data.data.command === 'show') {
                    // eslint-disable-next-line no-param-reassign
                    event.data.data.usedSafePadding = _this._stage.usedSafePadding;
                }
                _this._game.data = event.data.data;
            }
        });
    }
    Main.prototype.createEngine = function () {
        var _this = this;
        if (this._isUsingSingleCodeBase || this._isMobile) {
            try {
                if (this._isEngineUsingNamespaces) {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    this._game = new window.com.egt[this._engine.toLowerCase()].Main();
                    this._stage.stage.addChild(this._game);
                }
                else {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    this._game = new window["Mobile" + this._engine].Main();
                }
            }
            catch (e) {
                this.abort(e);
                return;
            }
        }
        else {
            try {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                this._game = new window.com.egt[this._engine.toLowerCase()].Main();
            }
            catch (e) {
                this.abort(e);
                return;
            }
            this._stage.stage.addChild(this._game);
        }
        var events = this._game.events.slice();
        events.push('CompleteIntegration');
        events.push('IntegratedProgress');
        events.push('FailIntegration');
        events.push('GameReady');
        events.push('audioToggle');
        events.push('roundStart');
        events.push('roundEnd');
        events.push('stakeUpdate');
        events.push('winUpdate');
        events.push('insufficientBalance');
        events.push('noConnectionError');
        events.forEach(function (eventName) {
            _this._game.addEventListener(eventName, function (event) {
                window.parent.postMessage({
                    bet: event.bet,
                    event: event.type,
                    gin: _this._gin,
                    data: event.data,
                }, '*');
            });
        });
        window.parent.postMessage({
            event: 'IframeLoaded',
            gin: this._gin,
        }, '*');
    };
    Main.prototype.abort = function (error) {
        // eslint-disable-next-line no-console
        console.error('GAME_INIT_ERROR: ', error);
        window.parent.postMessage({
            event: 'FailIntegration',
            gin: this._gin,
            data: {},
        }, '*');
    };
    return Main;
}());
exports.Main = Main;
var MobileVariant;
(function (MobileVariant) {
    MobileVariant[MobileVariant["NO_MOBILE"] = 0] = "NO_MOBILE";
    MobileVariant[MobileVariant["OLD"] = 1] = "OLD";
    MobileVariant[MobileVariant["REDESIGNED"] = 2] = "REDESIGNED";
    MobileVariant[MobileVariant["ROULETTE_MOBILE"] = 3] = "ROULETTE_MOBILE";
})(MobileVariant = exports.MobileVariant || (exports.MobileVariant = {}));


/***/ }),
/* 2 */
/***/ (function(module, exports, __webpack_require__) {

"use strict";

Object.defineProperty(exports, "__esModule", { value: true });
var Aspect_1 = __webpack_require__(3);
var Stage = /** @class */ (function () {
    function Stage(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    egtLib, isMobile, stageOptions, isUsingSingleCodeBase, shouldNotUsePixiResolution, shouldRoundPixels, additionalHeightOnSmallDevices, isUsingLegacyPixi) {
        var _this = this;
        if (additionalHeightOnSmallDevices === void 0) { additionalHeightOnSmallDevices = 0; }
        this._usedSafePadding = 0;
        this._isUsingLegacyPixi = true;
        this._handleViewportInterval = -1;
        this._handleViewportCountdown = 5;
        Stage.isMobile = isMobile;
        this._egtLib = egtLib;
        this._options = {
            canvasWidth: egtLib.Device.isMobile || isUsingSingleCodeBase ? 960 : 1280,
            canvasHeight: egtLib.Device.isMobile || isUsingSingleCodeBase ? 540 : 720,
            stageWidth: egtLib.Device.isMobile ? 960 : 1280,
            stageHeight: egtLib.Device.isMobile ? 540 : 720,
            visibleWidth: egtLib.Device.isMobile ? 960 : 1152,
            visibleHeight: egtLib.Device.isMobile ? 540 : 720,
        };
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (window.gpts.StageInfo !== undefined) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            this._isTallDevice = window.gpts.StageInfo.isTallDevice;
        }
        if (stageOptions) {
            this._options = stageOptions;
        }
        this._isUsingLegacyPixi = isUsingLegacyPixi;
        this._options.originalStageWidth = this._options.stageWidth;
        this._options.originalStageHeight = this._options.stageHeight;
        this._stageAspect = new Aspect_1.Aspect(this._options.stageWidth, this._options.stageHeight);
        this._visibleAspect = new Aspect_1.Aspect(this._options.visibleWidth, this._options.visibleHeight);
        this._content = window.document.getElementById('content');
        this._content.style.width = this.stageWidth + "px";
        this._content.style.height = this.stageHeight + "px";
        this._additionalHeightOnSmallDevices = additionalHeightOnSmallDevices;
        this._canvasContainer = window.document.getElementById('gpts');
        // Starts rendering canvas.
        if (isMobile) {
            if (PIXI.PRECISION) {
                // not available in 3.0.11 which is used in mobile slot roulette
                PIXI.settings.PRECISION_FRAGMENT = PIXI.PRECISION.HIGH;
            }
        }
        var shouldNotChangeResolution = egtLib.Device.isMobile || shouldNotUsePixiResolution || !isUsingSingleCodeBase;
        if (!this._isUsingLegacyPixi && this._isUsingLegacyPixi !== undefined) {
            // for pixi v5 and above
            this._renderer = PIXI.autoDetectRenderer({
                antialias: true,
                roundPixels: shouldRoundPixels,
                transparent: true,
                width: this._options.canvasWidth,
                height: this._options.canvasHeight,
                resolution: shouldNotChangeResolution ? 1 : 1.3334,
            });
        }
        else {
            // for pixi v3 and v4
            this._renderer = PIXI.autoDetectRenderer(this._options.canvasWidth, this._options.canvasHeight, {
                antialias: false,
                roundPixels: shouldRoundPixels,
                transparent: true,
                resolution: shouldNotChangeResolution ? 1 : 1.3334,
            });
        }
        this._canvasContainer.append(this._renderer.view);
        this._renderer.backgroundColor = 0x000000;
        if (isMobile || isUsingSingleCodeBase) {
            if (!this._egtLib.LayerManager && !this._egtLib.LayerManagerClass) {
                this._stage = new PIXI.Container(); // mobile slotroulette case (egtlib doesn't have LayerManager)
            }
            else {
                this._stage = new PIXI.display.Stage();
                if (this._egtLib.LayerManagerClass) {
                    // this is needed in case the egtlib from mobile roulette overwrites the lib loaded with the platform
                    this._egtLib.LayerManagerClass.Instance.stage = this._stage;
                }
                else {
                    this._egtLib.LayerManager.stage = this._stage;
                }
            }
        }
        else {
            this._stage = new PIXI.Container();
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ;
        PIXI.renderer = this._renderer;
        this.animate();
        if (egtLib.Device.isMobile) {
            var disableZoom = window.document.createElement('div');
            disableZoom.id = 'disableZoom';
            window.document.body.prepend(disableZoom);
            disableZoom.addEventListener('touchstart', this.preventDefault);
            disableZoom.addEventListener('gesturestart', this.preventDefault);
            disableZoom.addEventListener('gesturechange', this.preventDefault);
            disableZoom.addEventListener('gestureend', this.preventDefault);
        }
        window.addEventListener('resize', function () {
            _this.onResize();
            _this.retryResize();
        });
        this.onResize();
        if (egtLib.Device.isMobile) {
            this.onOrientationChange();
            window.addEventListener('orientationchange', function () {
                _this.onOrientationChange();
            });
        }
        window.document.addEventListener('visibilitychange', function () {
            if (window.document.visibilityState === 'visible') {
                window.dispatchEvent(new window.Event('orientationchange'));
            }
        }, false);
    }
    Object.defineProperty(Stage.prototype, "usedSafePadding", {
        get: function () {
            return this._usedSafePadding;
        },
        enumerable: true,
        configurable: true
    });
    Object.defineProperty(Stage.prototype, "stage", {
        get: function () {
            return this._stage;
        },
        enumerable: true,
        configurable: true
    });
    Object.defineProperty(Stage.prototype, "stageWidth", {
        get: function () {
            return this._options.stageWidth;
        },
        enumerable: true,
        configurable: true
    });
    Object.defineProperty(Stage.prototype, "stageHeight", {
        get: function () {
            return this._options.stageHeight;
        },
        enumerable: true,
        configurable: true
    });
    Stage.prototype.getWindowSize = function () {
        // TODO: make sure the resizing works on iOS apps and homescreen apps
        // if ((window.navigator as any).standalone) {
        //     this._windowWidth = this._window.width();
        //     this._windowHeight = this._window.height();
        // } else {
        this._windowWidth = window.innerWidth;
        this._windowHeight = window.innerHeight;
        // }
    };
    Stage.prototype.retryResize = function () {
        var _this = this;
        if (this._egtLib.Device.isMobile) {
            clearInterval(this._handleViewportInterval);
            this._handleViewportCountdown = 5;
            this._handleViewportInterval = window.setInterval(function () {
                _this.onResize();
                _this._handleViewportCountdown -= 1;
                if (_this._handleViewportCountdown === 0) {
                    clearInterval(_this._handleViewportInterval);
                }
            }, 100);
        }
    };
    Stage.prototype.onResize = function () {
        this.getWindowSize();
        this._visibleAspect.constrain(this._windowWidth, this._windowHeight);
        this._stageAspect.crop(this._visibleAspect.width, this._visibleAspect.height);
        var scale = this._stageAspect.width / this._options.stageWidth;
        this._content.style.transform = "scale(" + scale + ")";
        this._egtLib.Device.scale = scale;
        this._content.style.marginTop = (-this._stageAspect.height + this._windowHeight) / 2 + "px";
        this._content.style.marginLeft = (-this._stageAspect.width + this._windowWidth) / 2 + "px";
        var stageAspectX = Math.abs(this._stageAspect.x);
        var usedSafePaddingPercentage = 0;
        if (stageAspectX !== 0) {
            usedSafePaddingPercentage = 1 - Math.min(this._visibleAspect.x / stageAspectX, 1);
        }
        var resolutionIndependentUsedSafePadding = (this._stageAspect.width - this._visibleAspect.width) / scale / 2;
        this._usedSafePadding =
            (resolutionIndependentUsedSafePadding * usedSafePaddingPercentage) / this._renderer.resolution;
        window.postMessage({
            id: 'EventForGame',
            data: {
                command: 'usedSafePaddingChanged',
                usedSafePadding: this._usedSafePadding,
            },
        }, '*');
    };
    Stage.prototype.onOrientationChange = function () {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        var isTallDeviceGame = window.isTallDeviceGame && this._isTallDevice;
        var canvasWidth = -1;
        var canvasHeight = -1;
        var stageWidth = -1;
        var stageHeight = -1;
        if (this._egtLib.MobileView.deviceOrientation === this._egtLib.DeviceOrientation.Landscape) {
            canvasWidth = this._options.canvasWidth;
            canvasHeight = this._options.canvasHeight;
            stageWidth = this._options.originalStageWidth;
            stageHeight = this._options.originalStageHeight;
        }
        else {
            canvasWidth = this._options.canvasHeight;
            canvasHeight = this._options.canvasWidth;
            stageWidth = this._options.originalStageHeight;
            stageHeight = this._options.originalStageWidth;
            if (isTallDeviceGame) {
                stageHeight -= Stage.TALL_DEVICE_BOTTOM_OFFSET;
                canvasHeight -= Stage.TALL_DEVICE_BOTTOM_OFFSET;
            }
        }
        this.overrideAspect(canvasWidth, canvasHeight, stageWidth, stageHeight);
    };
    Stage.prototype.overrideAspect = function (canvasWidth, canvasHeight, stageWidth, stageHeight, visibleWidth, visibleHeight) {
        // eslint-disable-next-line no-restricted-globals
        if (isNaN(visibleWidth)) {
            // eslint-disable-next-line no-param-reassign
            visibleWidth = stageWidth;
        }
        // eslint-disable-next-line no-restricted-globals
        if (isNaN(visibleHeight)) {
            // eslint-disable-next-line no-param-reassign
            visibleHeight = stageHeight;
        }
        if (this._additionalHeightOnSmallDevices && this.isIOS()) {
            // eslint-disable-next-line no-param-reassign
            stageHeight += this._additionalHeightOnSmallDevices;
            // eslint-disable-next-line no-param-reassign
            visibleHeight += this._additionalHeightOnSmallDevices;
        }
        this._stageAspect = new Aspect_1.Aspect(stageWidth, stageHeight);
        this._visibleAspect = new Aspect_1.Aspect(visibleWidth, visibleHeight);
        this._options.stageWidth = stageWidth;
        this._options.stageHeight = stageHeight;
        this._renderer.resize(canvasWidth, canvasHeight);
        this._content.style.width = stageWidth + "px";
        this._content.style.height = stageHeight + "px";
        this.onResize();
        this.retryResize();
    };
    Stage.prototype.preventDefault = function (event) {
        event.preventDefault();
        event.stopPropagation();
    };
    Stage.prototype.animate = function () {
        var _this = this;
        this._renderer.render(this._stage);
        window.requestAnimationFrame(function () {
            _this.animate();
        });
    };
    // TODO: use it from @egt/egt-library maybe?
    Stage.prototype.isIOS = function () {
        return (window.navigator.userAgent.match(/iPhone/i) != null ||
            window.navigator.userAgent.match(/iPad/i) != null ||
            window.navigator.userAgent.match(/iPod/i) != null ||
            // since iPad is not present in the userAgent for iPad OS 13 an alternative was needed
            (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1));
    };
    Stage.TALL_DEVICE_BOTTOM_OFFSET = 91;
    return Stage;
}());
exports.Stage = Stage;


/***/ }),
/* 3 */
/***/ (function(module, exports, __webpack_require__) {

"use strict";

Object.defineProperty(exports, "__esModule", { value: true });
var Aspect = /** @class */ (function () {
    function Aspect(width, height) {
        this._width = 0;
        this._height = 0;
        this._ratio = 0;
        this.x = 0;
        this.y = 0;
        this._width = width;
        this._height = height;
        this._ratio = width / height;
    }
    Object.defineProperty(Aspect.prototype, "width", {
        get: function () {
            return this._width;
        },
        set: function (value) {
            this._height = value / this._ratio;
            this._width = value;
        },
        enumerable: true,
        configurable: true
    });
    Object.defineProperty(Aspect.prototype, "height", {
        get: function () {
            return this._height;
        },
        set: function (value) {
            this._width = value * this._ratio;
            this._height = value;
        },
        enumerable: true,
        configurable: true
    });
    Aspect.prototype.constrain = function (w, h) {
        this.x = 0;
        this.y = 0;
        if (w / h < this._ratio) {
            this.width = w;
            this.y = (h - this._height) / 2.0;
        }
        else {
            this.height = h;
            this.x = (w - this._width) / 2.0;
        }
        return this;
    };
    Aspect.prototype.crop = function (w, h) {
        this.x = 0;
        this.y = 0;
        if (w / h > this._ratio) {
            this.width = w;
            this.y = (h - this._height) / 2.0;
        }
        else {
            this.height = h;
            this.x = (w - this._width) / 2.0;
        }
        return this;
    };
    return Aspect;
}());
exports.Aspect = Aspect;


/***/ })
/******/ ]);
});
//# sourceMappingURL=game-init.js.map