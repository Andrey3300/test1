(function () {
    if (!String.prototype.format) {
        String.prototype.format = function () {
            var args = arguments;

            return this.replace(/{(\d+)}/g,
                function (match, number) {
                    return typeof args[number] != 'undefined' ? args[number] : match;
                });
        };
    }
})();

async function detectEnv() {
  const nav = navigator;

  if (nav.userAgentData && nav.userAgentData.getHighEntropyValues) {
    const d = await nav.userAgentData.getHighEntropyValues([
      'platform',
      'platformVersion',
      'architecture',
      'model',
    ]);

    const osMap = {
      Windows: 'Win',
      macOS:  'MacOS',
      Android: 'Android',
      iOS:     'iOS',
    };
    const os = osMap[d.platform] ?? d.platform ?? 'Other';

    let ver = d.platformVersion || 'unk';

    const hw =
      os === 'Android'
        ? d.model || 'unk'
        : /arm/i.test(d.architecture)
        ? 'arm'
        : 'intel';

    return {type: "XE", os, ver, hw};
  }

  // fallback without UA-CH (Safari, Firefox)
  const ua = nav.userAgent;
  let os  = nav.userAgentData?.platform || nav.oscpu || nav.platform;
  let ver = 'unk';
  let hw  = 'unk';

  if (/iPhone|iPad|iPod/i.test(ua) || (ua.includes('Macintosh') && ('ontouchend' in window) && navigator.maxTouchPoints > 1)) {
    os  = 'iOS';
    ver = ((/OS ([\d_\.]+)/i.exec(ua) || [,''])[1]).replaceAll('_', '.');
    hw  = /iPhone/i.test(ua) ? 'iPhone' : (/iPad/i.test(ua) || (ua.includes('Macintosh') && ('ontouchend' in window) && navigator.maxTouchPoints > 1)) ? 'iPad' : 'iPod';
  } else if (/Windows/i.test(ua)) {
    os  = 'Win';
	/Windows\D*([\d\.]+)/i.exec(ua);
    ver = RegExp.$1;
    hw  = /arm|aarch64/i.test(ua) ? 'arm' : 'intel';
  } else if (/Android/i.test(ua)) {
    os  = 'Android';
	/Android\D*([\d_\.]+)/i.exec(ua);
    ver = RegExp.$1.replaceAll('_', '.');
    hw  = /;\s*([\w-]{4,}) Build\//i.test(ua) ? RegExp.$1 : 'unk';
  } else if (/Mac OS|Macintosh/i.test(ua)) {
    os = 'MacOS';
	/Mac OS X ([\d_\.]+)/i.exec(ua);
    ver = RegExp.$1.replaceAll('_', '.');
    hw = /arm|Apple/i.test(ua) ? 'arm' : 'intel';
  }

  return {type: "E", os, ver, hw};
}

function detectGraphics(isMobile) {
	let ver = 0;
	let compr = '';

	try {
		let canvas = document.createElement('canvas');

		let gl = canvas.getContext('webgl2');
		if (gl) { 
			ver = 2;
			gl.getExtension('WEBGL_lose_context')?.loseContext();
		}
		
		canvas = document.createElement('canvas');
		gl = canvas.getContext('webgl');
		if (gl) {
			if (ver == 0) ver = 1;
		
			if (gl.getExtension("WEBGL_compressed_texture_astc"))
				compr = 'astc'
			else if (gl.getExtension("WEBGL_compressed_texture_s3tc"))
				compr = 's3tc'
			else if (gl.getExtension("WEBGL_compressed_texture_pvrtc"))
				compr = 'pvrtc'
			else if (gl.getExtension("WEBGL_compressed_texture_etc1"))
				compr = 'etc1'        
			gl.getExtension('WEBGL_lose_context')?.loseContext();	
		}
	} catch (e) {
		ver = 'fail';
	};
	return `W(${ver},${compr},${isMobile ? 1 : 0})`;
}
	

async function getClientInfo(isMobile) {
    const env = await detectEnv()
    var screenRes = "{0}x{1}".format(screen.width, screen.height);
    var lang = window.navigator.language;
    var langs = JSON.stringify(window.navigator.languages);
    var pixelRatio = window.devicePixelRatio;
    var gameRes = "{0}x{1}x{2}".format($(window).width(), $(window).height(), trunc('' + pixelRatio, 4));
    var userAgent = "{4}({5},{6},{7}) {3} L{1} R({2}) {0}".format(window.navigator.userAgent, langs, gameRes, detectGraphics(isMobile), env.type, env.os, env.ver, env.hw);
    var timeZone = new Date().toString().match(/([A-Z]+[\+-][0-9]+)/)[1];
//    var os = navigator.userAgentData?.platform || navigator.oscpu || navigator.platform;;
    var cores = navigator.hardwareConcurrency;
//    var unmasked_vendor = PlatformManager.unmasked_vendor;
    var unmasked_renderer = PlatformManager.unmasked_renderer || 'unk';
    var renderer = PlatformManager.renderer || 'unk';

    var info = "UA={0}&L={1}&V={2}&R={3}&TZ={4}&LS={5}&OS={6}&ARCH={7}&M={8}&ML={9}&AR={10}&DP={11}".format(
        trunc(userAgent, 512), lang, trunc(gameRes, 32), screenRes, trunc(timeZone, 10), langs, trunc(`${env.os} ${env.ver}`, 32), trunc(env.hw, 10), trunc(unmasked_renderer, 32), trunc(renderer, 10), pixelRatio, cores);

    return info;
}

function urlParam(name, defVal, allowEmpty = false) {
    var results = new RegExp('[\?&]' + name + '=([^&#]*)').exec(window.location.href);
    if (results == null) {
        return defVal;
    } else {
		if (allowEmpty)
			return results[1]
		else
			return results[1] || defVal;
    }
}

function toBool(val) {
    if (typeof val == 'boolean')
        return val;
    if (typeof val == 'string')
        return val.toLowerCase() == 'true' ? true : false;
    if (typeof val == 'number')
        return val == 1 ? true : false;
    return false;
}


function toUriString(data, encodeValues) {
    var encodeValues = encodeValues || true;
    var result = '';
    var keys = Object.keys(data);
    for (var i = 0; i < keys.length; i++) {
        var value = encodeValues ? encodeURIComponent(data[keys[i]]) : data[keys[i]];
        result += keys[i] + '=' + value;
        if (i < (keys.length - 1)) {
            result += '&';
        }
    }
    return result;
}

function loadScript(path, onload) {
    var script = document.createElement("script");
    script.src = path;
    script.type = "text/javascript";
    if (onload)
        script.onload = onload;
    document.head.appendChild(script);
}

function trunc(val, len) {
    if (val) {
        return val.substring(0, len);
    } else {
        return "";
    }
}

function loadProperties(url, onSuccess, onFailure) {
    var request = new XMLHttpRequest();
    request.responseType = 'text';
    request.open("GET", `${url}?_t=${Date.now()}` + Date.now(), true);
    request.onreadystatechange = function () {
        if (this.readyState != 4)
            return;
        if (this.status == 200) {
            propertiesMap = new Map();
            var re = /([\w\.]+)=(.+)/g;
            while ((m = re.exec(request.responseText)) !== null) {
                if (m.index === re.lastIndex) {
                    re.lastIndex++;
                }
                propertiesMap.set(m[1], m[2]);
            }
            onSuccess(propertiesMap, request.responseText);
        } else {
            onFailure();
        }
    };
    request.send();
}

function parseSelector(selector) {
    var defaults = {
        tag: "div",
        id: "",
        classes: [],
        attributes: [],
    };

    if(!selector) {
        return Object.assign({}, defaults);
    }

    var tokens = selector.split(/(?=\.)|(?=#)|(?=\[)/);
    var parsed = tokens.reduce((acc, token) => {
        switch(token[0]) {
            case '#': {
                acc.id = token.slice(1);
                break;
            }
            case '.': {
                acc.classes.push(token.slice(1));
                break;
            }
            case '[': {
                acc.attributes.push(token.slice(1, -1).split('='));
                break;
            }
            default: {
                if(token) {
                    acc.tag = token;
                }
                break;
            }
        }
        return acc;
    }, Object.assign({}, defaults));

    return parsed;
}

function createElement(selector) {
    var params = parseSelector(selector);
    var tag = params.tag;
    var elementName = "HTML" + tag.slice(0, 1).toUpperCase() + tag.slice(1) + "Element";
    if(!window[elementName]) {
        console.warn("There is probably an error in tag name '<" + tag + ">'");
    }

    var el = document.createElement(tag);

    if(params.id) {
        el.setAttribute('id', params.id);
    }

    params.classes.forEach(function(_class) {
        el.classList.add(_class);
    });
    params.attributes.forEach(function(attr) {
        el.setAttribute(attr[0], attr[1]);
    });

    return el;
}

/**
 * Calls a function after the timer expires. Timer resets every time
 * the returned function called
 * @param {Function} func
 * @param {number} timeout ms
 * @returns {function(): void}
 */
function debounce(func, timeout){
    var timer;
    return function() {
        var args = arguments;
        clearTimeout(timer);
        timer = setTimeout(function(){
            func.apply(this, args);
        }.bind(this), timeout);
    };
}

function mapToRange(value, inMin, inMax, outMin, outMax) {
    var result = (value - inMin) * (outMax - outMin) / (inMax - inMin) + outMin;
    return Number.isNaN(result) ? outMin : result;
}

function mapToPercents(value, inMin, inMax) {
    return mapToRange(value, inMin, inMax, 0, 100);
}

function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}

function inUserAgent(regexp) {
    return regexp.test(navigator.userAgent);
}
