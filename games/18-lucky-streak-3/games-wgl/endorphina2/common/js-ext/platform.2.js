if(!String.prototype.matchAll) {
	String.prototype.matchAll = function (rx) {
		if (typeof rx === "string") rx = new RegExp(rx, "g");
		rx = new RegExp(rx);
		let cap = [];
		let all = [];
		while ((cap = rx.exec(this)) !== null) all.push(cap);
		return all;
	};
}

function preventUserTouch(e) {
	if (e.cancelable) {
		e.preventDefault();
	}
}

function preventPinchZoom(e) {
	var iosScaling = e.scale !== undefined && e.scale !== 1;
	var multipleTouches = e.touches !== undefined && e.touches.length > 1;
	if ((iosScaling || multipleTouches) && e.cancelable) {
		e.preventDefault();
	}
}

window.addEventListener('gesturestart', preventPinchZoom);
window.addEventListener('touchstart', preventPinchZoom);
window.addEventListener('touchstart', preventUserTouch);


/**
 * @enum {number}
 */
var ORIENTATION = {
	PORTRAIT: 0,
	LANDSCAPE: 1
};

/**
 * @enum {number}
 */
var DEVICE = {
	UNKNOWN: -1,
	IPHONE: 0,
	IPAD: 1
};

/**
 * @enum {number}
 */
var BROWSER = {
	UNKNOWN: -1,
	SAFARI: 0,
	CHROME: 1,
	FIREFOX: 2,
	BRAVE: 3,
	GOOGLE: 4
};

/**
 * @enum {string}
 */
var APPLE_DEVICE = {
	UNKNOWN: 'UNKNOWN',
	IPHONE_2G: 'iPhone 2G',
	IPHONE_3G: 'iPhone 3G',
	IPHONE_3GS: 'iPhone 3GS',
	IPHONE_4: 'iPhone 4',
	IPHONE_4S: 'iPhone 4s',
	IPHONE_5: 'iPhone 5',
	IPHONE_5S: 'iPhone 5s',
	IPHONE_5C: 'iPhone 5c',
	IPHONE_6: 'iPhone 6',
	IPHONE_6_PLUS: 'iPhone 6 Plus',
	IPHONE_6S: 'iPhone 6s',
	IPHONE_6S_PLUS: 'iPhone 6s Plus',
	IPHONE_SE: 'iPhone SE',
	IPHONE_SE_1ST_GEN: 'iPhone SE 1st gen',
	IPHONE_7: 'iPhone 7',
	IPHONE_7_PLUS: 'iPhone 7 Plus',
	IPHONE_8: 'iPhone 8',
	IPHONE_8_PLUS: 'iPhone 8 Plus',
	IPHONE_X: 'iPhone X',
	IPHONE_XS: 'iPhone XS',
	IPHONE_XS_MAX: 'iPhone XS Max',
	IPHONE_XR: 'iPhone XR',
	IPHONE_11: 'iPhone 11',
	IPHONE_11_PRO: 'iPhone 11 Pro',
	IPHONE_11_PRO_MAX: 'iPhone 11 Pro Max',
	IPHONE_SE_2ND_GEN: 'iPhone SE 2nd gen',
	IPHONE_12: 'iPhone 12',
	IPHONE_12_MINI: 'iPhone 12 mini',
	IPHONE_12_PRO: 'iPhone 12 Pro',
	IPHONE_12_PRO_MAX: 'iPhone 12 Pro Max',
	IPHONE_13: 'iPhone 13',
	IPHONE_13_MINI: 'iPhone 13 mini',
	IPHONE_13_PRO: 'iPhone 13 Pro',
	IPHONE_13_PRO_MAX: 'iPhone 13 Pro Max'
};

/**
 * Sorted in release order
 * @type {APPLE_DEVICE[]}
 */
var APPLE_DEVICE_ORDER = [
	APPLE_DEVICE.UNKNOWN,
	APPLE_DEVICE.IPHONE_2G,
	APPLE_DEVICE.IPHONE_3G,
	APPLE_DEVICE.IPHONE_3GS,
	APPLE_DEVICE.IPHONE_4,
	APPLE_DEVICE.IPHONE_4S,
	APPLE_DEVICE.IPHONE_5,
	APPLE_DEVICE.IPHONE_5S,
	APPLE_DEVICE.IPHONE_5C,
	APPLE_DEVICE.IPHONE_6,
	APPLE_DEVICE.IPHONE_6_PLUS,
	APPLE_DEVICE.IPHONE_6S,
	APPLE_DEVICE.IPHONE_6S_PLUS,
	APPLE_DEVICE.IPHONE_SE_1ST_GEN,
	APPLE_DEVICE.IPHONE_7,
	APPLE_DEVICE.IPHONE_7_PLUS,
	APPLE_DEVICE.IPHONE_8,
	APPLE_DEVICE.IPHONE_8_PLUS,
	APPLE_DEVICE.IPHONE_X,
	APPLE_DEVICE.IPHONE_XS,
	APPLE_DEVICE.IPHONE_XS_MAX,
	APPLE_DEVICE.IPHONE_XR,
	APPLE_DEVICE.IPHONE_11,
	APPLE_DEVICE.IPHONE_11_PRO,
	APPLE_DEVICE.IPHONE_11_PRO_MAX,
	APPLE_DEVICE.IPHONE_SE_2ND_GEN,
	APPLE_DEVICE.IPHONE_12,
	APPLE_DEVICE.IPHONE_12_MINI,
	APPLE_DEVICE.IPHONE_12_PRO,
	APPLE_DEVICE.IPHONE_12_PRO_MAX,
	APPLE_DEVICE.IPHONE_13,
	APPLE_DEVICE.IPHONE_13_MINI,
	APPLE_DEVICE.IPHONE_13_PRO,
	APPLE_DEVICE.IPHONE_13_PRO_MAX
];

/**
 * @typedef {Object} IphoneModelDescription
 * @property {APPLE_DEVICE | APPLE_DEVICE[]} 0 model
 * @property {number} 1 width
 * @property {number} 2 height
 * @property {boolean?} 4 supportsForceTouch
 * @property {(string | string[])?} 5 osVersion
 */

/**
 * Resolution list from {@link https://www.ios-resolution.com/}
 *
 * 3D Touch support list at {@link https://support.apple.com/en-us/HT205056}
 * @type {IphoneModelDescription[]}
 */
var IPHONE_MODEL = [
	[
		[
			APPLE_DEVICE.IPHONE_2G,
			APPLE_DEVICE.IPHONE_3G,
			APPLE_DEVICE.IPHONE_3GS,
			APPLE_DEVICE.IPHONE_4,
			APPLE_DEVICE.IPHONE_4S
		],
		320,
		480
	],
	[
		[
			APPLE_DEVICE.IPHONE_5,
			APPLE_DEVICE.IPHONE_5S,
			APPLE_DEVICE.IPHONE_5C,
			APPLE_DEVICE.IPHONE_SE_1ST_GEN
		],
		320,
		568
	],
	[
		APPLE_DEVICE.IPHONE_6,
		375,
		667,
		false,
		// at the moment latest security update for iPhone 6 is 12.5.4 (12.4.1 for Brave somehow)
		// * is for any version, second least significant numbers just in case
		['12.5.*.*', '12.4.*.*']
	],
	[
		APPLE_DEVICE.IPHONE_SE_2ND_GEN,
		375,
		667,
		false,
	],
	[
		[
			APPLE_DEVICE.IPHONE_6S,
			APPLE_DEVICE.IPHONE_7,
			APPLE_DEVICE.IPHONE_8
		],
		375,
		667,
		true
	],
	[
		APPLE_DEVICE.IPHONE_6_PLUS,
		414,
		736
	],
	[
		[
			APPLE_DEVICE.IPHONE_6S_PLUS,
			APPLE_DEVICE.IPHONE_7_PLUS,
			APPLE_DEVICE.IPHONE_8_PLUS
		],
		414,
		736,
		true
	],
	[
		[
			APPLE_DEVICE.IPHONE_X,
			APPLE_DEVICE.IPHONE_XS
		],
		375,
		812,
		true
	],
	[
		[
			APPLE_DEVICE.IPHONE_11_PRO,
			APPLE_DEVICE.IPHONE_12_MINI,
			APPLE_DEVICE.IPHONE_13_MINI
		],
		375,
		812
	],
	[
		APPLE_DEVICE.IPHONE_XS_MAX,
		414,
		896,
		true
	],
	[
		[
			APPLE_DEVICE.IPHONE_XS_MAX,
			APPLE_DEVICE.IPHONE_XR,
			APPLE_DEVICE.IPHONE_11,
			APPLE_DEVICE.IPHONE_11_PRO_MAX
		],
		414,
		896
	],
	[
		[
			APPLE_DEVICE.IPHONE_12,
			APPLE_DEVICE.IPHONE_12_PRO,
			APPLE_DEVICE.IPHONE_13,
			APPLE_DEVICE.IPHONE_13_PRO
		],
		390,
		844
	],
	[
		[
			APPLE_DEVICE.IPHONE_12_PRO_MAX,
			APPLE_DEVICE.IPHONE_13_PRO_MAX
		],
		428,
		926
	]
];

function parseVersion(version, separator) {
	return typeof version === "string" ? version.split(separator || ".") : [];
}

function isVersionInRange(version, range) {
	var _version = parseVersion(version);
	var _range = parseVersion(range);
	var inRange, isAny, isEqual, isLast;

	for (var i = 0; i < _version.length; i++) {
		isAny = _range[i] === "*";
		isEqual = !isNaN(_range[i]) && _version[i] == _range[i];
		isLast = i === _range.length - 1;

		inRange = (inRange === undefined || inRange) && (isAny || isEqual);

		if (inRange === false || isAny && isLast) {
			break;
		}
	}

	return inRange;
}

/**
 * @returns {APPLE_DEVICE || APPLE_DEVICE[]}
 */
function getIphoneModel(width, height, supportsForceTouch, version) {
	var actualWidth = Math.min(width, height);
	var actualHeight = Math.max(width, height);
	var modelParams, paramWidth, paramHeight, paramTouch, paramVersion, correctVersion;

	function checkVersion(range) {
		return isVersionInRange(version, range);
	}

	var model = APPLE_DEVICE.UNKNOWN;
	for (var i = 0; i < IPHONE_MODEL.length; i++) {
		modelParams = IPHONE_MODEL[i];
		paramWidth = modelParams[1];
		paramHeight = modelParams[2];
		paramTouch = modelParams[3] || false;
		paramVersion = modelParams[4];
		correctVersion = !paramVersion || (Array.isArray(paramVersion) ?
			paramVersion.some(checkVersion) : checkVersion(paramVersion));

		if (actualWidth === paramWidth &&
			actualHeight === paramHeight &&
			supportsForceTouch == paramTouch &&
			correctVersion) {
			model = modelParams[0];
			break;
		}
	}
	return model;
}

var DEVICE_TEST = [
	{
		id: DEVICE.IPAD,
		test: function () {
			return inUserAgent(/iPad/i) ||
				(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ||
				navigator.platform === 'iPad';
		}
	},
	{
		id: DEVICE.IPHONE,
		test: function () {
			return inUserAgent(/iPhone/i);
		}
	}
];

var BROWSER_TEST = [
	{
		id: BROWSER.CHROME,
		test: function () {
			return inUserAgent(/CriOS/i);
		}
	},
	{
		id: BROWSER.BRAVE,
		test: function () {
			return navigator.brave !== undefined || inUserAgent(/brave/i);
		}
	},
	{
		id: BROWSER.FIREFOX,
		test: function (platform) {
			var noWebkitRequestAnimation = HTMLElement.prototype.webkitRequestFullscreen === undefined;
			return inUserAgent(/FxiOS/i) || (platform.isIPad && noWebkitRequestAnimation);
		}
	},
	{
		id: BROWSER.GOOGLE,
		test: function() {
			return inUserAgent(/GSA/i)
		}
	},
	{
		// defaullt
		id: BROWSER.SAFARI,
		test: function (platform) {
			return inUserAgent(/safari/i);
		}
	}
];

function getPropId(testList, idList) {
	var prop = testList.find(function (data) {
		return data.test.call(null, PlatformManager);
	});

	if (prop === undefined || prop.id === undefined) {
		return idList.UNKNOWN;
	}
	return prop.id;
}


var PlatformManager = {
	EVENT_DATA_CHANGE: 'PLATFORM_MANAGER_DATA_CHANGE',

	gameWrapperDiv: null,
	debugInfo: null,
	unmasked_vendor: null,
	unmasked_renderer: null,
	renderer: null,

	_browser: null,
	_device: null,
	_model: null,

	// Apple 3D Touch support
	_supportsForceTouch: false,
	get supportsForceTouch() {
		return this._supportsForceTouch;
	},

	_mobileDetect: null,
	get mobileDetect() {
		if (this._mobileDetect === null) {
			this._mobileDetect = new MobileDetect(window.navigator.userAgent);
		}

		return this._mobileDetect;
	},

	get isTouch() {
		return (navigator.maxTouchPoints || navigator.msMaxTouchPoints) > 0;
	},

	get isMobile() {
		return (this.mobileDetect.mobile() !== null) || this.isIPad;
	},

	get Device() {
		return this._device;
	},

	get Browser() {
		return this._browser;
	},

	get Model() {
		return this._model;
	},

	get OrientationAngle() {
		return (screen.orientation || {}).angle || window.orientation || 0;
	},

	_orientation: null,

	get Orientation() {
		var previous = this._orientation;
		var angle = Math.abs(PlatformManager.OrientationAngle);
		this._orientation = window.innerHeight < window.innerWidth || angle === 90 || angle === 270 ?
			ORIENTATION.LANDSCAPE :
			ORIENTATION.PORTRAIT;

		if (this._orientation !== previous) {
			this.dispatchInfoChange();
		}

		return this._orientation;
	},

	get OsVersion() {
		var ua = navigator.userAgent;
		var raw = Array.from(ua.matchAll(/(?:version\/)(\d+.*)+(?:\s)/gi))[0] ||
			Array.from(ua.matchAll(/(?:OS (?:X )*)((?:\d+_)*\d+)/gi))[0] ||
			null;
		var version = raw !== null ? raw[1].replace(/_/g, '.') : null;
		return version !== null ? version.replace(/\D/gi, '') : null;
	},

	get isIOs() {
		return inUserAgent(/iPhone|iPod|iPad/) || this.isIPad;
	},

	get isIPad() {
		return this.Device === DEVICE.IPAD;
	},

	get isIPhone() {
		return this.Device === DEVICE.IPHONE;
	},

	get isIOsChrome() {
		return this.isIOs && this.Browser === BROWSER.CHROME;
	},

	get isIOsBrave() {
		return this.isIOs && this.Browser === BROWSER.BRAVE;
	},

	get isIOsSafari() {
		return this.isIOs && this.Browser === BROWSER.SAFARI;
	},

	get isIOsFirefox() {
		return this.isIOs && this.Browser === BROWSER.FIREFOX;
	},

	get isIframe() {
		try {
			return window.self !== window.top;
		} catch (e) {
			return true;
		}
	},

	get isStandalone() {
		try {
			return inUserAgent(/native/i) || inUserAgent(/parimatch/i);
		} catch (e) {
			return true;
		}
	},

	get isEmulator() {
		return this.isMobile && navigator.maxTouchPoints <= 1;
	},

	get hasNativeFullscreen() {
		return this.isIPad ? this.isIOsSafari : !this.isIPhone;
	},

	updatePlatformData: function () {
		this._device = getPropId(DEVICE_TEST, DEVICE);
		this._browser = getPropId(BROWSER_TEST, BROWSER);
		this._model = getIphoneModel(
			screen.width,
			screen.height,
			PlatformManager.supportsForceTouch,
			PlatformManager.OsVersion
		);
	},

	dispatchInfoChange: function () {
		document.dispatchEvent(new Event(PlatformManager.EVENT_DATA_CHANGE));
	},

	init: function (gameWrapperElement) {
		this.updatePlatformData();

		this.gameWrapperDiv = gameWrapperElement;
		this.getWebglDebugInfo();

		// check for touch force support
		if ('ontouchforcechange' in document) {
			var _this = this;
			window.addEventListener('touchmove', function checkForceTouchSupport(e) {

				var previous = _this.supportsForceTouch;
				_this._supportsForceTouch = e.touches.item(0).force > 0 || previous;
				if (previous !== _this.supportsForceTouch) {
					_this.dispatchInfoChange();
				}

				if (_this.supportsForceTouch) {
					window.removeEventListener('touchmove', checkForceTouchSupport);
				}
			});
		}

		document.addEventListener(PlatformManager.EVENT_DATA_CHANGE, this.updatePlatformData.bind(this));
	},

	checkFullscreenSupport: function () {
		window.removeEventListener('touchstart', preventUserTouch);

		if (
			(window.IGNORE_IPAD_NATIVE_FULLSCREEN && this.isIPad || !this.hasNativeFullscreen) &&
			!this.isIframe &&
			!this.isStandalone &&
			!this.isEmulator
		) {
			SwipeManager.init(this.gameWrapperDiv);
		}

		if (this.isIOs) {
			var viewport = document.getElementById('viewport');
			viewport.addEventListener("touchmove", preventUserTouch);
			viewport.addEventListener("touchstart", preventUserTouch);
		}
	},

	getWebglDebugInfo: function () {
		var canvas = createElement('canvas');
		var gl;

		try {
			gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
		} catch (e) {
			console.log('failed to detect GPU');
		}

		if (gl) {
			this.debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
			this.unmasked_vendor = gl.getParameter(this.debugInfo.UNMASKED_VENDOR_WEBGL);
			this.unmasked_renderer = gl.getParameter(this.debugInfo.UNMASKED_RENDERER_WEBGL);
			this.renderer = gl.getParameter(gl.RENDERER);
		}
	}

}

var UNKNOWN_MINIMAL_UI_SIZE = -1;
var MINIMAL_UI_SIZE = [
	{
		// unknown value
		value: UNKNOWN_MINIMAL_UI_SIZE,
	},
	{
		model: ['<=', APPLE_DEVICE.IPHONE_8],
		value: 20,
	},
	{
		device: DEVICE.IPAD,
		value: 20,
	},
	{
		device: DEVICE.IPHONE,
		browser: [
			BROWSER.SAFARI,
			BROWSER.BRAVE
		],
		orientation: ORIENTATION.LANDSCAPE,
		value: 0
	},
	{
		device: DEVICE.IPAD,
		browser: BROWSER.CHROME,
		value: 40
	},
	{
		device: DEVICE.IPAD,
		browser: BROWSER.SAFARI,
		value: 39
	},
	{
		device: DEVICE.IPHONE,
		model: ['<=', APPLE_DEVICE.IPHONE_8_PLUS],
		browser: [
			BROWSER.CHROME,
			BROWSER.SAFARI
		],
		orientation: ORIENTATION.PORTRAIT,
		value: 40
	},
	{
		device: DEVICE.IPHONE,
		model: ['<=', APPLE_DEVICE.IPHONE_8_PLUS],
		version: '>= 15',
		browser: BROWSER.SAFARI,
		orientation: ORIENTATION.PORTRAIT,
		value: 42
	},
	{
		model: [
			APPLE_DEVICE.IPHONE_12_MINI,
			APPLE_DEVICE.IPHONE_11_PRO,
			APPLE_DEVICE.IPHONE_XS,
			APPLE_DEVICE.IPHONE_X
		],
		browser: [
			BROWSER.CHROME,
			BROWSER.SAFARI
		],
		orientation: ORIENTATION.PORTRAIT,
		value: 69
	},
	{
		model: [
			APPLE_DEVICE.IPHONE_11_PRO,
			APPLE_DEVICE.IPHONE_XS,
			APPLE_DEVICE.IPHONE_X
		],
		version: '>= 15',
		browser: BROWSER.SAFARI,
		orientation: ORIENTATION.PORTRAIT,
		value: 96
	},
	{
		model: APPLE_DEVICE.IPHONE_12_MINI,
		version: '>= 15',
		browser: BROWSER.SAFARI,
		orientation: ORIENTATION.PORTRAIT,
		value: 102
	}
]

function filterProperty(config, name, value) {
	if (config[name] === undefined) {
		return true;
	}
	var arr = Array.isArray(config[name]) ? config[name] : [config[name]];
	if (arr.length === 0) {
		return true;
	}
	return arr.includes(value);
}

function applyFilters(target, filters) {
	var result = target.slice();
	filters.forEach(function (filter) {
		result = result.filter(filter);
	});

	return result;
}

function getFilterByDevice(device) {
	return function filterByDevice(config) {
		return filterProperty(config, 'device', device);
	}
}

function getFilterByBrowser(browser) {
	return function filterByBrowser(config) {
		return filterProperty(config, 'browser', browser);
	}
}

function getFilterByOrientation(orientation) {
	return function filterByOrientation(config) {
		return filterProperty(config, 'orientation', orientation);
	}
}

function getFilterByModel(model) {
	if (Array.isArray(model)) {
		return function filterByModel(config) {
			var modelConfig = config.model;
			if (modelConfig === undefined) {
				return true;
			}

			var models = model;
			var compareBy = modelConfig[0] && /[<>=]/.test(modelConfig[0]);

			if (!compareBy) {
				return models.some(function (model) {
					return Array.isArray(modelConfig) ?
						modelConfig.includes(model) :
						modelConfig === model;
				});
			}

			if (models[0] === APPLE_DEVICE.UNKNOWN) {
				return false;
			}

			var compareMethod = modelConfig[0];
			var modelValue = modelConfig[1];
			var compareEquality = /=/.test(compareMethod);
			var comparisonModelIndex = APPLE_DEVICE_ORDER.indexOf(modelValue);

			var modelIndices = models.map(function (model) {
				return APPLE_DEVICE_ORDER.indexOf(model);
			})

			function compare(compareFunction) {
				return function () {
					return modelIndices.every(function (modelIndex) {
						var result = compareFunction(modelIndex, comparisonModelIndex);
						if (compareEquality) {
							result = result || modelIndex === comparisonModelIndex;
						}
						return result;
					});
				}
			}

			var greater = compare(function (a, b) {
				return a > b
			});
			var lower = compare(function (a, b) {
				return a < b
			});

			switch (compareMethod) {
				case ">":
				case ">=":
					return greater();
				case "<=":
				case "<":
					return lower();
				case "=":
				default:
					return equal;
			}
		}
	} else {
		return function filterByModel(config) {
			if (Array.isArray(config.model)) {
				return getFilterByModel([model])(config);
			} else {
				return filterProperty(config, 'model', model);
			}
		}
	}
}

function getFilterByVersion(version) {
	return function filterByVersion(config) {
		const configVersion = config.version;
		if (configVersion === undefined) {
			return true;
		}

		var compareMethod = configVersion.match(/[<>=]{1,2}/g);
		if (compareMethod && compareMethod[0]) {
			compareMethod = compareMethod[0];
		}
		var compareValue = configVersion.match(/\d+/g);
		var compareEquality = /=/.test(compareMethod);

		if (compareValue === null || compareMethod === null && compareValue === null) {
			return true;
		}

		function compare(compareFunction) {
			return function () {
				var _version = parseVersion(version);
				var lengthDiff = Math.max(0, _version.length - compareValue.length);
				if (lengthDiff) {
					compareValue = compareValue.concat(new Array(lengthDiff).fill(0));
				}

				var inRange, isAny, isEqual, isLast, comparisonResult;

				for (var i = 0; i < _version.length; i++) {
					isAny = compareValue[i] === "*";
					isEqual = !isNaN(compareValue[i]) && _version[i] == compareValue[i];
					isLast = i === _version.length - 1;

					if (!isLast && (isEqual || isAny)) {
						inRange = true;
						continue;
					}

					comparisonResult = compareFunction(_version[i], compareValue[i]);
					if (compareEquality) {
						comparisonResult = comparisonResult || isEqual;
					}

					inRange = (inRange === undefined || inRange) && (comparisonResult || isAny);

					if (!compareEquality && inRange || isAny && isLast) {
						break;
					}
				}

				return inRange;
			}
		}

		var greater = compare(function (a, b) {
			return a > b
		});
		var lower = compare(function (a, b) {
			return a < b
		});

		if (compareMethod !== null) {
			switch (compareMethod) {
				case ">":
				case ">=":
					return greater();
				case "<=":
				case "<":
					return lower();
				case "=":
				default:
					return isVersionInRange(version, compareValue.join("."));
			}
		} else {
			return isVersionInRange(version, configVersion);
		}
	}
}

function getMinimalUI(platform) {
	if(isVersionGreaterOrEqual15()) {
		return SwipeManager.visualScreenHeight - getViewportHeight();
	}
	
	var configs = applyFilters(MINIMAL_UI_SIZE, [
		getFilterByDevice(platform.Device),
		getFilterByBrowser(platform.Browser),
		getFilterByOrientation(platform.Orientation),
		getFilterByModel(platform.Model),
		getFilterByVersion(platform.OsVersion)
	]);

	var last = configs.pop();
	return last && last.value !== undefined ? last.value : UNKNOWN_MINIMAL_UI_SIZE;
}

function isVersionGreaterOrEqual15() {
	return getFilterByVersion(PlatformManager.OsVersion)({ version: '>= 15' });
}

function useSafariPortraitSpecificLogic() {
	return !PlatformManager.isIPad &&
		PlatformManager.Browser === BROWSER.SAFARI &&
		PlatformManager.Orientation === ORIENTATION.PORTRAIT &&
		isVersionGreaterOrEqual15();
}

const getViewportHeight = (function() {
	let isPortrait = true;
	const ruler = document.documentElement.appendChild(createElement('div'));
	Object.assign(ruler.style, {
		position: 'fixed',
		height: '100vh',
		width: 0,
		top: 0,
	});

	const dimensions = {
		portrait: 0,
		landscape: 0,
	};

	function update() {
		isPortrait = PlatformManager.Orientation === ORIENTATION.PORTRAIT;
		Object.assign(dimensions, {
			portrait: isPortrait ? ruler.offsetHeight : window.innerWidth,
			landscape: isPortrait ? window.innerWidth : ruler.offsetHeight,
		});
	}

	document.addEventListener(PlatformManager.EVENT_DATA_CHANGE, update);

	update();

    return function() {
        return isPortrait ? dimensions.portrait : dimensions.landscape;
    }
})();

function SwipeFullscreenView() {
	var selectors = {
		root: "swipe-fullscreen",
		rootHidden: "--hidden",
		scroll: "scroll",
		cover: "cover",
		coverVisible: "cover--visible",
		arrow: "arrow",
		arrowDrag: "arrow--drag",
		hand: "hand",
		handAnimation: "hand--animation",
		track: "track",
		trackFill: "track-fill",
		trackVisible: "track--visible",
		close: "close",
		closeHidden: "close--hidden",
		closeLoaded: "close--loaded"
	};
	this._isVisible = null;
	this._selectors = {};
	this._hideMethod = SwipeFullscreenView.HIDE_METHOD.MASK;

	var value;
	var tokens = [];
	for (var key in selectors) {
		value = selectors[key];
		if (key === "root") {
			this._selectors[key] = value;
			continue;
		}

		tokens = value.split('--');
		var className = tokens[0];
		var modificator = tokens[1];
		this._selectors[key] = this.getElementClass(className, modificator);
	}

	this.initHtml();
}

Object.defineProperty(SwipeFullscreenView.prototype, 'isVisible', {
	get() {
		return this._isVisible;
	},
})

SwipeFullscreenView.HIDE_METHOD = {
	ROOT: 'ROOT',
	MASK: 'MASK',
}

SwipeFullscreenView.prototype.getElementClass = function (name, modificator) {
	var root = this._selectors.root;
	return root + (name ? "__" + name : '') + (modificator ? "--" + modificator : "");
}

SwipeFullscreenView.prototype.initHtml = function () {
	var selectors = {}
	for (var key in this._selectors) {
		selectors[key] = "." + this._selectors[key];
	}

	var root = createElement(selectors.root);
	this.root = root;

	var closeButton = createElement(`button${selectors.close}[type="button"]`);
	this.closeButton = closeButton;

	this.closeButton.classList.add(this._selectors.closeLoaded);
	this.closeButton.classList.add(this._selectors.closeHidden);

	window.requestAnimationFrame(function() {
		this.closeButton.classList.remove(this._selectors.closeLoaded);
		this.closeButton.classList.remove(this._selectors.closeHidden);
	}.bind(this))

	this.closeButton.innerHTML = 'close';
	root.appendChild(this.closeButton);

	this.scrollMask = createElement(selectors.scroll);
	root.appendChild(this.scrollMask);

	this.swipeBackground = createElement(selectors.cover);
	root.appendChild(this.swipeBackground);

	this.arrowAnim = createElement(selectors.arrow);
	this.swipeBackground.appendChild(this.arrowAnim);

	this.handAnim = createElement(selectors.hand);
	this.swipeBackground.appendChild(this.handAnim);

	this.track = createElement(selectors.track);
	this.swipeBackground.appendChild(this.track);
	this.trackFill = createElement(selectors.trackFill);
	this.track.appendChild(this.trackFill);

	document.body.appendChild(root);

	this.hideRootOnAnimationEnd = this.hideRootOnAnimationEnd.bind(this);
}

SwipeFullscreenView.prototype.setHideMethod = function(method) {
	this._hideMethod = method;
	if(method === SwipeFullscreenView.HIDE_METHOD.ROOT) {
		this.swipeBackground.addEventListener('animationend', this.hideRootOnAnimationEnd);
	} else {
		this.root.classList.toggle(this._selectors.rootHidden, false);
		this.swipeBackground.removeEventListener('animationend', this.hideRootOnAnimationEnd);
	}
}

SwipeFullscreenView.prototype.hideRootOnAnimationEnd = function() {
	this.root.classList.toggle(this._selectors.rootHidden, !this._isVisible);
}

SwipeFullscreenView.prototype.setHeight = function (height) {
	this.scrollMask.style.height = height;
}

SwipeFullscreenView.prototype.windowLockState = false;

SwipeFullscreenView.prototype.setWindowLock = function(lock) {
	var stateChanged = this.windowLockState !== lock;
	if(!stateChanged) {
		return;
	}

	this.windowLockState = lock;
	const use = useSafariPortraitSpecificLogic();
	const locked = use && lock;

	const height = locked  ? `${getViewportHeight() - 1}px` : null;
	const overflow = locked ? 'hidden' : null;
	const position = locked ? 'fixed' : null;

	Object.assign(document.documentElement.style, { height, overflow });
	Object.assign(document.body.style, { position, height, overflow });

	window.requestAnimationFrame(function() {
		setTimeout(function() {
			if (!locked) {
				return;
			}

			document.documentElement.style.height = `${getViewportHeight() - 1}px`;
		}, 1500);
	});
}

SwipeFullscreenView.prototype.setVisible = function (visible) {
	var state = visible && !isFullscreen();
	this.setWindowLock(!state);

	if (state === this._isVisible) {
		return;
	}

	window.requestAnimationFrame(function() {
		this.closeButton.classList.toggle(this._selectors.closeHidden, !visible);
	}.bind(this));

	switch(this._hideMethod) {
		default:
		case SwipeFullscreenView.HIDE_METHOD.MASK: {
			this.swipeBackground.classList.toggle(this._selectors.coverVisible, state);
			break;
		}
		case SwipeFullscreenView.HIDE_METHOD.ROOT: {
			if(state) {
				this.root.classList.toggle(this._selectors.rootHidden, !state);
			}
		}
	}

	this.swipeBackground.classList.toggle("fadeOutAnim", !state);
	if (SwipeManager.gameWrapper) {
		SwipeManager.gameWrapper.style.pointerEvents = state ? "none" : "";
	}
	this._isVisible = state;
	sendResizeEvent();
}

SwipeFullscreenView.prototype.startAnimation = function () {
	this.handAnim.classList.add(this._selectors.handAnimation);
	this.arrowAnim.classList.remove(this._selectors.arrowDrag);
	this.track.classList.remove(this._selectors.trackVisible);
}

SwipeFullscreenView.prototype.stopAnimation = function () {
	this.handAnim.classList.remove(this._selectors.handAnimation);
	this.arrowAnim.classList.add(this._selectors.arrowDrag);
	this.track.classList.add(this._selectors.trackVisible);
}

SwipeFullscreenView.prototype.destroy = function () {
	this.setVisible(false);

	if(this.root && typeof this.root.remove === "function") {
		this.root.remove();
	}
}

var SwipeManager = {
	_init: false,
	// big values to make scrollbar as small as possible
	SCROLL_HEIGHT: 99999,
	SCROLL_RESET_POSITION: 99999 - 2000,
	SIZE_POLL_INTERVAL: 1000,
	// how far we should drag before hiding overlay in fraction of minimal UI size
	MINIMAL_UI_THRESHOLD: 0.9,
	gameWrapper: null,

	pollSizeIntervalId: null,
	isPreventingPinchZoom: true,
	_isVisible: null,
	_minimalUIHeight: null,
	_prevIsMinimalUI: null,
	_isTouching: false,
	_waitingTouchEnd: false,

	view: null,

	get isTouching() {
		return this._isTouching;
	},

	get visualScreenHeight() {
		var isLandscape = PlatformManager.Orientation === ORIENTATION.LANDSCAPE;
		return Math[isLandscape ? 'min' : 'max'](screen.height, screen.width);
	},

	get scrollHeight() {
		return Math.max(
			document.body.scrollHeight, document.documentElement.scrollHeight,
			document.body.offsetHeight, document.documentElement.offsetHeight,
			document.body.clientHeight, document.documentElement.clientHeight
		);
	},

	get minimalUIHeihgt() {
		if (this._minimalUIHeight === null) {
			this.updateMinimalUIHeight();
		}
		return this._minimalUIHeight;
	},

	updateMinimalUIHeight() {
		this._minimalUIHeight = getMinimalUI(PlatformManager);
	},

	get isMinimalUI() {
		if(!this._init)
		{
			return false;
		}

		if (this.minimalUIHeihgt <= UNKNOWN_MINIMAL_UI_SIZE) {
			// in Brave and Firefox document.clientHeight changes with window.innerHeight,
			// so we hide swipe mask in case of unknown minimal ui size
			return [BROWSER.BRAVE, BROWSER.FIREFOX].includes(PlatformManager.Browser) ||
				window.innerHeight > document.documentElement.clientHeight;
		} else {
			return (this.visualScreenHeight - window.innerHeight) *
				SwipeManager.MINIMAL_UI_THRESHOLD <= this.minimalUIHeihgt;
		}
	},

	get maxHeight() {
		return this.visualScreenHeight - this.minimalUIHeihgt;
	},

	get minHeight() {
		return document.documentElement.clientHeight;
	},

	/**
	 * @param {HTMLElement} gameWrapper
	 */
	init: function (gameWrapper) {
		document.addEventListener(PlatformManager.EVENT_DATA_CHANGE, function () {
			// forcing height update
			SwipeManager.updateMinimalUIHeight();
		});

		this.onTouchStart = this.onTouchStart.bind(this);
		this.onTouchMove = this.onTouchMove.bind(this);
		this.onResize = this.onResize.bind(this);
		this.adjustScroll = this.adjustScroll.bind(this);

		this.view = new SwipeFullscreenView();
		this.view.startAnimation();
		this.view.setHeight(SwipeManager.SCROLL_HEIGHT + "px");

		this.view.closeButton.addEventListener('click', this.destroy.bind(this));
		this.view.closeButton.addEventListener('touchend', this.destroy.bind(this));

		this.gameWrapper = gameWrapper;

		this.enableTouchHandlers();

		window.addEventListener("resize", this.onResize);
		window.addEventListener('scroll', this.onResize);

		this._init = true;
		this.onResize();
	},

	destroy: function () {
		console.log("Destroying SwipeManager");

		window.removeEventListener("resize", this.onResize);
		window.removeEventListener('scroll', this.onResize);

		this.view.destroy();
		this.view = null;

		this.disableTouchHandlers();
		this.stopReizePolling();
		if(PlatformManager.isIOsSafari) {
			document.documentElement.style.setProperty('height', '100%');
		}
	},

	enableTouchHandlers: function () {
		if(!this.view) {
			return;
		}
		this.view.swipeBackground.addEventListener("touchstart", this.onTouchStart);
		this.view.swipeBackground.addEventListener("touchmove", this.onTouchMove);
	},

	disableTouchHandlers: function () {
		if(!this.view) {
			return;
		}
		this.view.swipeBackground.removeEventListener("touchstart", this.onTouchStart);
		this.view.swipeBackground.removeEventListener("touchmove", this.onTouchMove);
	},

	stopReizePolling: function () {
		if (this.pollSizeIntervalId !== null) {
			clearInterval(this.pollSizeIntervalId);
			this.pollSizeIntervalId = null;
		}
	},

	restartResizePolling: function () {
		this.stopReizePolling();
		this.pollSizeIntervalId = setInterval(this.pollSize.bind(this), SwipeManager.SIZE_POLL_INTERVAL);
	},

	pollSize: function () {
		if (this._prevIsMinimalUI !== this.isMinimalUI) {
			this._prevIsMinimalUI = this.isMinimalUI;
			this.onMinimalUIChange();
		}

		var isVisible = !this.isMinimalUI;

		if (this.gameWrapper.clientWidth > window.innerWidth) {
			isVisible = true;
			this.disableTouchHandlers();
			this.isPreventingPinchZoom = false;
		} else if (!this.isPreventingPinchZoom) {
			this.enableTouchHandlers();
			this.isPreventingPinchZoom = true;
		}

		if(this.view && (this.view.isVisible !== isVisible || this.view.isVisible === null)) {
			this.view.setVisible(isVisible);
		}
	},

	onResize: function (e) {
		if(!this.view) {
			return;
		}

		if(PlatformManager.Browser === BROWSER.SAFARI &&
			PlatformManager.Orientation === ORIENTATION.PORTRAIT &&
			!PlatformManager.isIPad) {
			this.view.setHideMethod(SwipeFullscreenView.HIDE_METHOD.ROOT);
		} else {
			this.view.setHideMethod(SwipeFullscreenView.HIDE_METHOD.MASK);
		}

		this.pollSize();
		this.restartResizePolling();
	},

	onMinimalUIChange: function () {
		var forceAdjustScroll = this.scrollHeight === window.innerHeight + window.scrollY;
		
		if (this.isTouching) {
			if (this._waitingTouchEnd) {
				return;
			}

			var _this = this;

			function onTouchEnd(e) {
				if (!e.touches.length) {
					window.removeEventListener('touchend', onTouchEnd);
					_this._waitingTouchEnd = false;
					_this.onMinimalUIChange();
				}
			};

			window.addEventListener('touchend', onTouchEnd);
			this._waitingTouchEnd = true;
		} else {
			this.adjustScroll(forceAdjustScroll);
		}
		
		sendFullscreenChanged();
	},

	adjustScroll: function (force) {
		if( !force && useSafariPortraitSpecificLogic() ) {
			return;
		}

		if (this.isMinimalUI && !force) {
			window.scroll(0, SwipeManager.SCROLL_HEIGHT);
			// Because of large height of container render engine freaks out and crops
			// html content. So we scroll a bit back after tiny timeout
			setTimeout(function () {
				window.scrollBy(0, -1);
			}, 10);
		} else {
			window.scroll(0, SwipeManager.SCROLL_RESET_POSITION);
		}
	},

	onTouchStart: function (e) {
		if (this.isMinimalUI || e.touches.length > 1) {
			e.preventDefault();
			return;
		}
	},

	onTouchMove: function (e) {
		if (e.touches.length > 1) {
			preventUserTouch(e);
			return;
		}
	},

	AttachTouchDetection: function () {
		var _this = this;

		function onTouchStart() {
			_this._isTouching = true;
		}

		function onTouchEnd(e) {
			_this._isTouching = !!e.touches.length;
		}

		window.addEventListener('touchstart', onTouchStart);
		window.addEventListener('touchend', onTouchEnd);
		window.addEventListener('touchcancel', onTouchEnd);
	}
};

SwipeManager.AttachTouchDetection();
