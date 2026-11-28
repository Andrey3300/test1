define("commonTools",["moneyApi"],
function (moneyApi) { "use strict";
function $iterator(o) { if( o instanceof Array ) return function() { return { cur : 0, arr : o, hasNext : function() {return this.cur < this.arr.length;}, next : function() {return this.arr[this.cur++];}}; }; return typeof(o.iterator) == 'function' ? $bind(o,o.iterator) : o.iterator; };;
var $fid = 0;
function $bind(o,m) { if( m == null ) return null; if( m.__id__ == null ) m.__id__ = $fid++; var f; if( o.hx__closures__ == null ) o.hx__closures__ = {}; else f = o.hx__closures__[m.__id__]; if( f == null ) { f = function(){ return f.method.apply(f.scope, arguments); }; f.scope = o; f.method = m; o.hx__closures__[m.__id__] = f; } return f; };
var $_;
var $estr = function() { return _hcmn_.js_Boot.__string_rec(this,''); };
if(typeof _List=='undefined') { var _List = {}; };
_List.ListIterator = function(head) {
	this.head = head;
	this.val = null;
};
_List.ListIterator.__name__ = ["_List","ListIterator"];
_List.ListIterator.prototype.head = null;
_List.ListIterator.prototype.val = null;
_List.ListIterator.prototype.hasNext = function() {
	return this.head != null;
};
_List.ListIterator.prototype.next = function() {
	this.val = this.head[0];
	this.head = this.head[1];
	return this.val;
};
_List.ListIterator.prototype.__class__ = _List.ListIterator;
if(typeof commonTools=='undefined') { var commonTools = {}; };
commonTools.ArrayUtil = function() { };
commonTools.ArrayUtil.__name__ = ["commonTools","ArrayUtil"];
commonTools.ArrayUtil.filterByType = function(arr,type) {
	return arr.filter(function(element) {
		return _hcmn_.js_Boot.__instanceof(element,type);
	});
};
commonTools.ArrayUtil.each = function(arr,handler) {
	var _g = 0;
	var _g1 = arr.slice();
	while(_g < _g1.length) {
		var a = _g1[_g];
		++_g;
		handler(a);
	}
};
commonTools.ArrayUtil.pushAll = function(arr,arr2) {
	commonTools.ArrayUtil.each(arr2,function(e) {
		arr.push(e);
	});
};
commonTools.ArrayUtil.clear = function(arr) {
	while(arr.length > 0) arr.pop();
};
commonTools.ArrayUtil.removeAll = function(arr,value,isNeedToModifyArray) {
	if(isNeedToModifyArray == null) isNeedToModifyArray = false;
	var result;
	if(isNeedToModifyArray) result = arr; else result = arr.slice();
	while(_hcmn_.HxOverrides.remove(result,value)) {
	}
	return result;
};
commonTools.ArrayUtil.getRandom = function(arr) {
	return arr[_hcmn_.Std.random(arr.length)];
};
commonTools.ArrayUtil.getLast = function(arr) {
	return commonTools.ArrayUtil.get(arr,arr.length - 1);
};
commonTools.ArrayUtil.getFirst = function(arr) {
	return commonTools.ArrayUtil.get(arr,0);
};
commonTools.ArrayUtil.get = function(arr,index) {
	return arr[index];
};
commonTools.ArrayUtil.isNotContains = function(arr,value) {
	return !commonTools.ArrayUtil.isContains(arr,value);
};
commonTools.ArrayUtil.isContains = function(arr,value) {
	return _hcmn_.HxOverrides.indexOf(arr,value,0) >= 0;
};
commonTools.ArrayUtil.isNotEmpty = function(arr) {
	return !commonTools.ArrayUtil.isEmpty(arr);
};
commonTools.ArrayUtil.isEmpty = function(arr) {
	return arr.length == 0;
};
commonTools.ArrayUtil.getMostFrequent = function(arr) {
	arr.sort(function(a,b) {
		return a - b;
	});
	var maxCount = 1;
	var ressult = arr[0];
	var currentCount = 1;
	var _g1 = 1;
	var _g = arr.length;
	while(_g1 < _g) {
		var i = _g1++;
		if(arr[i] == arr[i - 1]) currentCount++; else {
			if(currentCount > maxCount) {
				maxCount = currentCount;
				ressult = arr[i - 1];
			}
			currentCount = 1;
		}
	}
	if(currentCount > maxCount) {
		maxCount = currentCount;
		ressult = arr[arr.length - 1];
	}
	return ressult;
};
commonTools.ArrayUtil.shuffle = function(array) {
	var result = array.slice();
	var _g1 = 0;
	var _g = result.length;
	while(_g1 < _g) {
		var i = _g1++;
		var k = _hcmn_.Std.random(result.length);
		var tmp = result[i];
		result[i] = result[k];
		result[k] = tmp;
	}
	return result;
};
commonTools.ArrayUtil.hashCode = function(array) {
	var hash = 0;
	var _g = 0;
	while(_g < array.length) {
		var value = array[_g];
		++_g;
		hash += 31 * hash + commonTools.Objects.hashCode(value);
	}
	return hash;
};
commonTools.ArrayUtil.prototype.__class__ = commonTools.ArrayUtil;
commonTools.Await = function() { };
commonTools.Await.__name__ = ["commonTools","Await"];
commonTools.Await.await = function(booleanSupplier,calback,scriptTimeout) {
	if(scriptTimeout == null) scriptTimeout = 100;
	var intervalId = 0;
	intervalId = window.setInterval(function() {
		if(booleanSupplier()) {
			window.clearInterval(intervalId);
			calback();
		}
	},scriptTimeout);
};
commonTools.Await.prototype.__class__ = commonTools.Await;
commonTools.BoolExtension = function() { };
commonTools.BoolExtension.__name__ = ["commonTools","BoolExtension"];
commonTools.BoolExtension.getOrDefault = function(value,defautValue) {
	return commonTools.Objects.getOrDefault(value,defautValue);
};
commonTools.BoolExtension.hashCode = function(value) {
	if(value) return 1231; else return 1237;
};
commonTools.BoolExtension.prototype.__class__ = commonTools.BoolExtension;
commonTools.ModuleProvider = function() { };
commonTools.ModuleProvider.__name__ = ["commonTools","ModuleProvider"];
commonTools.ModuleProvider.getModuleByName = function(name) {
	var result = null;
	eval("define(\"getter\",[\"" + name + "\"], function(data){\r\n            result = data;\r\n        });");
	return result;
};
commonTools.ModuleProvider.prototype.__class__ = commonTools.ModuleProvider;
commonTools.ErrorsConsole = function() {
	this.paddingTab = 25;
	this.incValue = 1;
};
commonTools.ErrorsConsole.__name__ = ["commonTools","ErrorsConsole"];
commonTools.ErrorsConsole.prototype.bg = null;
commonTools.ErrorsConsole.prototype.bgHeader = null;
commonTools.ErrorsConsole.prototype.bgContent = null;
commonTools.ErrorsConsole.prototype.label = null;
commonTools.ErrorsConsole.prototype.content = null;
commonTools.ErrorsConsole.prototype.btn = null;
commonTools.ErrorsConsole.prototype.clearErrorsBtn = null;
commonTools.ErrorsConsole.prototype.copyErrorsBtn = null;
commonTools.ErrorsConsole.prototype.inputForCopy = null;
commonTools.ErrorsConsole.prototype.incValue = null;
commonTools.ErrorsConsole.prototype.paddingTab = null;
commonTools.ErrorsConsole.prototype.registerListenersOfErrors = function() {
	var _g = this;
	window.onerror = function(msg,url,lineNo,columnNo,error) {
		_g.addError("any of errors shown in console");
		_g.addHtmlError(_g.createHtmlError(msg,url,lineNo,columnNo,error));
		return false;
	};
	var exceptionLogger = ($_=window.console,$bind($_,$_.exception));
	var errorLogger = ($_=window.console,$bind($_,$_.error));
	window.console.exception = function(data) {
		exceptionLogger(data);
		_g.addError("any of errors shown in console");
		_g.addHtmlError(_g.createHtmlError(data,"empty",0,0,{ error : "uncaught"}));
	};
	window.console.error = function(data1) {
		errorLogger(data1);
		_g.addError("any of errors shown in console");
		_g.addHtmlError(_g.createHtmlError(data1,"empty",0,0,{ error : "uncaught"}));
	};
};
commonTools.ErrorsConsole.prototype.getClassName = function(obj) {
	if(obj == null) return "Null";
	if(_hcmn_.Reflect.isFunction(obj)) return "Function";
	var objClass = _hcmn_.Type.getClass(obj);
	if(objClass == null) return "Object";
	return _hcmn_.Type.getClassName(objClass);
};
commonTools.ErrorsConsole.prototype.isPrimitive = function(obj) {
	return obj == null || typeof(obj) == "string" || ((obj | 0) === obj) || typeof(obj) == "number";
};
commonTools.ErrorsConsole.prototype.createHtmlError = function(msg,url,lineNo,columnNo,errorObj) {
	var error = window.document.createElement("div");
	error.style.color = "#ff0000";
	var href = this.getHrefElement("" + url + ":" + lineNo + ":" + columnNo);
	error.appendChild(this.getExpandedObject(msg));
	error.appendChild(href);
	error.appendChild(this.getExpandedObject(errorObj));
	error.appendChild(this.getStackItemsObject(haxe.CallStack.callStack().slice(2),this.paddingTab));
	return error;
};
commonTools.ErrorsConsole.prototype.getStackItemsObject = function(list,leftPadding) {
	if(leftPadding == null) leftPadding = 0;
	var htmlObj;
	var _this = window.document;
	htmlObj = _this.createElement("div");
	htmlObj.style.paddingLeft = leftPadding + "px";
	var _g = 0;
	while(_g < list.length) {
		var stackItem = list[_g];
		++_g;
		htmlObj.appendChild(this.getStackItemObject(stackItem,leftPadding));
	}
	return htmlObj;
};
commonTools.ErrorsConsole.prototype.getStackItemObject = function(obj,leftPadding) {
	if(leftPadding == null) leftPadding = 0;
	var _g = this;
	var htmlObj;
	var _this4 = window.document;
	htmlObj = _this4.createElement("div");
	if(obj == null) {
		htmlObj.innerHTML = "anonymos";
		return htmlObj;
	}
	var addStackItemLine = function(method,url,line) {
		var element;
		var _this = window.document;
		element = _this.createElement("div");
		element.innerHTML = "at ";
		var methodEl = _g.getStackItemObject(method);
		var hrefEl = _g.getHrefElement(url);
		var lineEl;
		var _this1 = window.document;
		lineEl = _this1.createElement("div");
		var bracket1El;
		var _this2 = window.document;
		bracket1El = _this2.createElement("div");
		var bracket2El;
		var _this3 = window.document;
		bracket2El = _this3.createElement("div");
		lineEl.innerHTML = ":" + line;
		bracket1El.style.color = "#cecece";
		bracket2El.style.color = "#cecece";
		bracket1El.innerHTML = "(";
		bracket2El.innerHTML = ")";
		htmlObj.appendChild(element);
		htmlObj.appendChild(methodEl);
		htmlObj.appendChild(bracket1El);
		htmlObj.appendChild(hrefEl);
		htmlObj.appendChild(lineEl);
		htmlObj.appendChild(bracket2El);
		_g.makeElementInline(htmlObj);
	};
	switch(obj[1]) {
	case 1:
		var m = obj[2];
		var regexp = new _hcmn_.EReg("(.*)@(.*):(\\d+:\\d+)","");
		if(regexp.match(m)) {
			var className = regexp.matched(1);
			var file = regexp.matched(2);
			var line1 = regexp.matched(3);
			addStackItemLine(haxe.StackItem.Method(className,""),file,line1);
		} else if(m != null && m != "") {
			var element1;
			var _this5 = window.document;
			element1 = _this5.createElement("div");
			element1.innerHTML = "at [" + m + "]";
			element1.style.display = "inline";
			htmlObj.appendChild(element1);
		}
		break;
	case 4:
		var v = obj[2];
		var clazz;
		var _this6 = window.document;
		clazz = _this6.createElement("div");
		clazz.innerHTML = "LocalFunction[" + v + "]";
		clazz.style.display = "inline";
		htmlObj.appendChild(clazz);
		break;
	case 3:
		var method1 = obj[3];
		var classname = obj[2];
		var classNameDiv;
		var _this7 = window.document;
		classNameDiv = _this7.createElement("div");
		classNameDiv.innerHTML = classname;
		htmlObj.appendChild(classNameDiv);
		if(commonTools.StringUtils.isNotEmpty(method1)) {
			var methodDiv;
			var _this8 = window.document;
			methodDiv = _this8.createElement("div");
			methodDiv.innerHTML = ":" + method1;
			htmlObj.appendChild(methodDiv);
		}
		this.makeElementInline(htmlObj);
		break;
	case 2:
		var line2 = obj[4];
		var file1 = obj[3];
		var s = obj[2];
		addStackItemLine(s,file1,line2 + "");
		break;
	default:
		htmlObj.appendChild(this.getExpandedObject(obj,leftPadding));
	}
	htmlObj.className = obj[0];
	htmlObj.style.paddingLeft = leftPadding + "px";
	return htmlObj;
};
commonTools.ErrorsConsole.prototype.getExpandedObject = function(obj,leftPadding) {
	if(leftPadding == null) leftPadding = 0;
	var _g2 = this;
	if(obj == null) {
		var htmlObj;
		var _this = window.document;
		htmlObj = _this.createElement("div");
		htmlObj.style.color = "#ff9900";
		htmlObj.innerText = "Null";
		return htmlObj;
	} else if(typeof(obj) == "string") {
		var htmlObj1;
		var _this1 = window.document;
		htmlObj1 = _this1.createElement("div");
		htmlObj1.style.color = "#009933";
		htmlObj1.innerText = "\"" + _hcmn_.Std.string(obj) + "\"";
		htmlObj1.style.paddingLeft = leftPadding + "px";
		return htmlObj1;
	} else if(((obj | 0) === obj) || typeof(obj) == "number") {
		var htmlObj2;
		var _this2 = window.document;
		htmlObj2 = _this2.createElement("div");
		htmlObj2.style.color = "#ff9900";
		htmlObj2.innerText = obj;
		htmlObj2.style.paddingLeft = leftPadding + "px";
		return htmlObj2;
	} else {
		var htmlObj3;
		var _this3 = window.document;
		htmlObj3 = _this3.createElement("div");
		htmlObj3.style.paddingLeft = leftPadding + "px";
		var _g = 0;
		var _g1 = _hcmn_.Reflect.fields(obj);
		while(_g < _g1.length) {
			var c = _g1[_g];
			++_g;
			var value = [_hcmn_.Reflect.field(obj,c)];
			var fieldContainer = [(function($this) {
				var $r;
				var _this4 = window.document;
				$r = _this4.createElement("div");
				return $r;
			}(this))];
			var btn = [(function($this) {
				var $r;
				var _this5 = window.document;
				$r = _this5.createElement("div");
				return $r;
			}(this))];
			btn[0].id = c + leftPadding + this.incValue++;
			var label;
			var _this6 = window.document;
			label = _this6.createElement("label");
			label.textContent = "" + c + ": " + this.getClassName(value[0]);
			label.style.color = "#ff9900";
			label.htmlFor = btn[0].id;
			btn[0].innerText = "►";
			btn[0].style.color = "#cecece";
			btn[0].onmouseover = (function(btn) {
				return function() {
					btn[0].style.color = "#aeaeae";
				};
			})(btn);
			btn[0].onmouseout = (function(btn) {
				return function() {
					btn[0].style.color = "#cecece";
				};
			})(btn);
			btn[0].style["float"] = "left";
			btn[0].style.fontWeight = "bold";
			var expandedField = [null];
			btn[0].onclick = (function(expandedField,btn,fieldContainer,value) {
				return function() {
					if(btn[0].innerText == "►") btn[0].innerText = "▼"; else btn[0].innerText = "►";
					if(expandedField[0] == null) {
						expandedField[0] = _g2.getExpandedObject(value[0],_g2.paddingTab);
						fieldContainer[0].appendChild(expandedField[0]);
					} else {
						var isBlock = expandedField[0].style.display == "block" || expandedField[0].style.display == "";
						if(isBlock) expandedField[0].style.display = "none"; else expandedField[0].style.display = "block";
					}
				};
			})(expandedField,btn,fieldContainer,value);
			this.useHandCursour(btn[0]);
			fieldContainer[0].appendChild(btn[0]);
			fieldContainer[0].appendChild(label);
			if(this.isPrimitive(value[0])) {
				btn[0].style.visibility = "hidden";
				label.textContent = "" + c + ": ";
				label.style["float"] = "left";
				fieldContainer[0].appendChild(this.getExpandedObject(value[0],this.paddingTab));
			}
			htmlObj3.appendChild(fieldContainer[0]);
		}
		return htmlObj3;
	}
};
commonTools.ErrorsConsole.prototype.getHrefElement = function(url) {
	var href;
	var _this = window.document;
	href = _this.createElement("a");
	var r = new _hcmn_.EReg(".*/(.\\w+\\.\\w+).*","g");
	if(r.match(url)) href.innerText = r.matched(1); else {
		href.innerText = "noUrl";
		href.innerText = url;
	}
	href.href = url;
	href.target = "_blank";
	href.style.color = "hotpink";
	return href;
};
commonTools.ErrorsConsole.prototype.addHtmlError = function(msg) {
	this.content.appendChild(msg);
	this.btn.style.display = "block";
};
commonTools.ErrorsConsole.prototype.addError = function(msg) {
	var error = window.document.createElement("div");
	error.style.color = "#ff0000";
	error.innerHTML += msg;
	this.content.appendChild(error);
	this.btn.style.display = "block";
};
commonTools.ErrorsConsole.prototype.activateScreen = function() {
	var _g = this;
	this.registerListenersOfErrors();
	this.bg = window.document.createElement("div");
	this.bgHeader = window.document.createElement("div");
	this.bgHeader.style.padding = "5px";
	this.bgHeader.id = "errors_bg_header";
	this.bgContent = window.document.createElement("div");
	this.bgContent.id = "errors_bg_content";
	this.bgContent.style.padding = "5px";
	this.bgContent.style.overflowY = "auto";
	this.bgContent.style.height = "90%";
	this.bg.appendChild(this.bgHeader);
	this.bg.appendChild(this.bgContent);
	this.bg.style.backgroundColor = "rgba(0, 0, 0, 0.8)";
	this.bg.style.width = "80%";
	this.bg.style.height = "80%";
	this.bg.style.top = "10%";
	this.bg.style.left = "10%";
	this.bg.style.zIndex = "100500";
	this.bg.style.position = "absolute";
	this.bg.style.display = "none";
	this.bg.id = "devErrorsPopup";
	var _this = window.document;
	this.label = _this.createElement("div");
	this.label.textContent = "Errors: ";
	this.label.style.color = "#ffffff";
	this.label.style.fontWeight = "bold";
	var _this1 = window.document;
	this.content = _this1.createElement("div");
	this.content.textContent = "...";
	this.content.style.color = "#ffffff";
	this.content.style.fontWeight = "bold";
	var _this2 = window.document;
	this.clearErrorsBtn = _this2.createElement("button");
	this.clearErrorsBtn.textContent = "Clear errors";
	var _this3 = window.document;
	this.inputForCopy = _this3.createElement("input");
	this.inputForCopy.style.width = "1px";
	var _this4 = window.document;
	this.copyErrorsBtn = _this4.createElement("button");
	this.copyErrorsBtn.textContent = "Copy";
	this.bgHeader.appendChild(this.label);
	this.bgHeader.appendChild(this.clearErrorsBtn);
	this.bgHeader.appendChild(this.copyErrorsBtn);
	this.bgHeader.appendChild(this.inputForCopy);
	this.makeElementInline(this.bgHeader);
	this.bgContent.appendChild(this.content);
	var _this5 = window.document;
	this.btn = _this5.createElement("button");
	this.btn.style.position = "absolute";
	this.btn.style.zIndex = "100500";
	this.btn.style.top = "80px";
	this.btn.style.left = "7px";
	this.btn.textContent = "Show errors";
	this.btn.style.display = "none";
	this.btn.onclick = function(event) {
		if(_g.bg.style.display == "block") _g.bg.style.display = "none"; else _g.bg.style.display = "block";
		if(_g.content.innerText == "") {
			_g.btn.style.display = "none";
			_g.bg.style.display = "none";
		}
	};
	this.copyErrorsBtn.onclick = function() {
		_g.inputForCopy.value = _g.bgContent.innerText;
		_g.inputForCopy.select();
		window.document.execCommand("copy");
	};
	this.clearErrorsBtn.onclick = function() {
		_g.content.innerText = "";
	};
	var game = window.document.getElementById("game");
	window.document.body.appendChild(this.bg);
	window.document.body.appendChild(this.btn);
};
commonTools.ErrorsConsole.prototype.makeElementInline = function(element) {
	this.eachChildElements(element,function(child) {
		child.style.display = "inline";
	});
	element.style.whiteSpace = "nowrap";
};
commonTools.ErrorsConsole.prototype.eachChildElements = function(element,callBack) {
	var _g = 0;
	var _g1 = element.getElementsByTagName("*");
	while(_g < _g1.length) {
		var child = _g1[_g];
		++_g;
		callBack(child);
	}
};
commonTools.ErrorsConsole.prototype.useHandCursour = function(element) {
	this.makeElementUnselectable(element);
	var style = element.style;
	style.cursor = "pointer";
};
commonTools.ErrorsConsole.prototype.makeElementUnselectable = function(element) {
	var style = element.style;
	style.setProperty("ser-select","none");
	style.setProperty("-moz-user-select","none");
	style.setProperty("-khtml-user-select","none");
	style.setProperty("-webkit-user-select","none");
	style.setProperty("-o-user-select","none");
};
commonTools.ErrorsConsole.prototype.__class__ = commonTools.ErrorsConsole;
commonTools.HotKeyPanel = function(actions) {
	this.groupLimit = 3;
	this.groupStatuses = new _hcmn_.haxe_ds_StringMap();
	this.actions = actions;
};
commonTools.HotKeyPanel.__name__ = ["commonTools","HotKeyPanel"];
commonTools.HotKeyPanel.prototype.actions = null;
commonTools.HotKeyPanel.prototype.bg = null;
commonTools.HotKeyPanel.prototype.bgHeader = null;
commonTools.HotKeyPanel.prototype.bgContent = null;
commonTools.HotKeyPanel.prototype.closePanelCheckBox = null;
commonTools.HotKeyPanel.prototype.groupStatuses = null;
commonTools.HotKeyPanel.prototype.groupLimit = null;
commonTools.HotKeyPanel.prototype.activateTouchScreen = function() {
	var _g = this;
	this.bg = window.document.createElement("div");
	this.bgHeader = window.document.createElement("div");
	this.bgHeader.style.padding = "5px";
	this.bgContent = window.document.createElement("div");
	this.bgContent.style.padding = "5px";
	this.bg.appendChild(this.bgHeader);
	this.bg.appendChild(this.bgContent);
	this.bg.style.backgroundColor = "rgba(0, 0, 0, 0.4)";
	this.bg.style.width = "80%";
	this.bg.style.height = "80%";
	this.bg.style.top = "10%";
	this.bg.style.left = "10%";
	this.bg.style.zIndex = "100500";
	this.bg.style.position = "absolute";
	this.bg.style.display = "none";
	this.bg.id = "devPopup";
	var _this = window.document;
	this.closePanelCheckBox = _this.createElement("input");
	this.closePanelCheckBox.type = "checkbox";
	this.closePanelCheckBox.id = "isNeedToCloseDevTool";
	this.closePanelCheckBox.checked = !new _hcmn_.EReg("(.*DevTool.closeAfterCall=0.*)(\\w+)","g").match(window.document.cookie);
	this.closePanelCheckBox.onclick = function() {
		window.document.cookie = "DevTool.closeAfterCall=" + (_g.closePanelCheckBox.checked?1:0);
	};
	var label;
	var _this1 = window.document;
	label = _this1.createElement("label");
	label.textContent = "Close after call";
	label.htmlFor = this.closePanelCheckBox.id;
	label.style.color = "#ffffff";
	label.style.fontWeight = "bold";
	this.makeElementUnselectable(label);
	this.makeElementUnselectable(this.closePanelCheckBox);
	this.bgHeader.appendChild(this.closePanelCheckBox);
	this.bgHeader.appendChild(label);
	var btn;
	var _this2 = window.document;
	btn = _this2.createElement("button");
	btn.style.position = "absolute";
	btn.style.zIndex = "100500";
	btn.style.top = "50px";
	btn.style.left = "7px";
	btn.textContent = "Debug";
	btn.onclick = function(event) {
		if(_g.bg.style.display == "block") _g.bg.style.display = "none"; else _g.bg.style.display = "block";
		_g.redrawPanel();
	};
	var game = window.document.getElementById("game");
	window.document.body.appendChild(this.bg);
	window.document.body.appendChild(btn);
};
commonTools.HotKeyPanel.prototype.redrawPanel = function() {
	var _g = this;
	this.bgContent.innerHTML = "";
	var groups = this.getCheatGroups();
	var groupsElement;
	var _this = window.document;
	groupsElement = _this.createElement("div");
	groupsElement.id = "groupsElement";
	var reset;
	var _this1 = window.document;
	reset = _this1.createElement("label");
	reset.style.color = "#CECECE";
	reset.style.fontWeight = "bold";
	reset.style.textDecoration = "underline";
	reset.textContent = "Reset: ";
	reset.onclick = function() {
		_g.groupLimit = 3;
		commonTools.MapUtils.setAll(_g.groupStatuses,false);
		_g.redrawPanel();
	};
	this.useHandCursour(reset);
	groupsElement.appendChild(reset);
	var _g1 = 0;
	while(_g1 < groups.length) {
		var group = [groups[_g1]];
		++_g1;
		var value = commonTools.MapUtils.getOrDefault(this.groupStatuses,group[0],false);
		this.groupStatuses.set(group[0],value);
		var groupCheckBox = [(function($this) {
			var $r;
			var _this2 = window.document;
			$r = _this2.createElement("input");
			return $r;
		}(this))];
		groupCheckBox[0].type = "checkbox";
		groupCheckBox[0].id = group[0];
		groupCheckBox[0].value = group[0];
		groupCheckBox[0].checked = this.groupStatuses.get(group[0]);
		groupCheckBox[0].onchange = (function(groupCheckBox,group) {
			return function() {
				_g.groupStatuses.set(group[0],groupCheckBox[0].checked);
				_g.redrawPanel();
			};
		})(groupCheckBox,group);
		var label;
		var _this3 = window.document;
		label = _this3.createElement("label");
		label.textContent = group[0];
		label.htmlFor = groupCheckBox[0].id;
		label.style.color = "#ffffff";
		label.style.fontWeight = "bold";
		groupsElement.appendChild(groupCheckBox[0]);
		groupsElement.appendChild(label);
		this.makeElementUnselectable(label);
		this.makeElementUnselectable(groupCheckBox[0]);
	}
	var showMore;
	var _this4 = window.document;
	showMore = _this4.createElement("label");
	showMore.style.color = "#CECECE";
	showMore.style.textDecoration = "underline";
	showMore.style.fontWeight = "bold";
	showMore.textContent = " ... ";
	showMore.onclick = function() {
		_g.groupLimit = _hcmn_.Math.round(_hcmn_.Math.max(1,_g.groupLimit - 1));
		_g.redrawPanel();
	};
	this.useHandCursour(showMore);
	groupsElement.appendChild(showMore);
	var previousGroupsElement = window.document.getElementById(groupsElement.id);
	if(previousGroupsElement != null) this.bgHeader.removeChild(previousGroupsElement);
	this.bgHeader.appendChild(groupsElement);
	this.redrawHotKeyButtons();
};
commonTools.HotKeyPanel.prototype.redrawHotKeyButtons = function() {
	var _g1 = this;
	var checkGroups = commonTools.MapUtils.containsValue(this.groupStatuses,true);
	var $it0 = this.actions.iterator();
	while( $it0.hasNext() ) {
		var actions = $it0.next();
		var _g = 0;
		while(_g < actions.length) {
			var action = [actions[_g]];
			++_g;
			var isInGroups = action[0].description.toUpperCase().split(" ").filter((function() {
				return function(v) {
					return _g1.groupStatuses.get(v);
				};
			})()).length > 0;
			if(checkGroups && !isInGroups) continue;
			var actionBtn;
			var _this = window.document;
			actionBtn = _this.createElement("button");
			actionBtn.textContent = action[0].description;
			actionBtn.disabled = action[0].action == null;
			actionBtn.onclick = (function(action) {
				return function() {
					var isNeedToClose = _g1.closePanelCheckBox.checked;
					if(isNeedToClose) _g1.bg.style.display = "none";
					action[0].action();
					if(!isNeedToClose) _g1.redrawPanel();
				};
			})(action);
			this.makeElementUnselectable(actionBtn);
			this.bgContent.appendChild(actionBtn);
		}
	}
};
commonTools.HotKeyPanel.prototype.getCheatGroups = function() {
	var tmpResult = [];
	var result = [];
	var $it0 = this.actions.iterator();
	while( $it0.hasNext() ) {
		var actions = $it0.next();
		var _g = 0;
		while(_g < actions.length) {
			var action = actions[_g];
			++_g;
			tmpResult = tmpResult.concat(action.description.split(" "));
		}
	}
	var cache = new _hcmn_.haxe_ds_StringMap();
	var collectCache = function(a) {
		var value = commonTools.MapUtils.getOrDefault(cache,a,0) + 1;
		if(_hcmn_.__map_reserved[a] != null) cache.setReserved(a,value); else cache.h[a] = value;
	};
	tmpResult = tmpResult.map(function(a1) {
		return a1.toUpperCase();
	});
 _hcmn_.Lambda.iter(tmpResult,collectCache);
	tmpResult.sort(function(a2,b) {
		return (_hcmn_.__map_reserved[b] != null?cache.getReserved(b):cache.h[b]) - (_hcmn_.__map_reserved[a2] != null?cache.getReserved(a2):cache.h[a2]);
	});
	var _g1 = 0;
	while(_g1 < tmpResult.length) {
		var tag = tmpResult[_g1];
		++_g1;
		if(_hcmn_.HxOverrides.indexOf(result,tag,0) == -1 && (_hcmn_.__map_reserved[tag] != null?cache.getReserved(tag):cache.h[tag]) >= this.groupLimit) result.push(tag);
	}
	return result;
};
commonTools.HotKeyPanel.prototype.useHandCursour = function(element) {
	this.makeElementUnselectable(element);
	var style = element.style;
	style.cursor = "pointer";
};
commonTools.HotKeyPanel.prototype.makeElementUnselectable = function(element) {
	var style = element.style;
	style.setProperty("ser-select","none");
	style.setProperty("-moz-user-select","none");
	style.setProperty("-khtml-user-select","none");
	style.setProperty("-webkit-user-select","none");
	style.setProperty("-o-user-select","none");
};
commonTools.HotKeyPanel.prototype.__class__ = commonTools.HotKeyPanel;
commonTools.HotKeyTool = function() {
	this.actions = new _hcmn_.haxe_ds_StringMap();
};
commonTools.HotKeyTool.__name__ = ["commonTools","HotKeyTool"];
commonTools.HotKeyTool.prototype.actions = null;
commonTools.HotKeyTool.prototype.isDevice = null;
commonTools.HotKeyTool.prototype.activateHotKeys = function() {
	var _g = this;
	var documentOnkeypressF = window.document.body.onkeypress;
	window.document.onkeypress = function(e) {
		if(documentOnkeypressF != null) documentOnkeypressF(e);
		_g.onkeypress(e);
	};
};
commonTools.HotKeyTool.prototype.initSystemHotkeys = function() {
	var _g1 = this;
	var unRegisterFunctionalKeys = function() {
		var _g = 0;
		while(_g < 10) {
			var i = _g++;
			_g1.unRegisterOnKey("" + i);
		}
		_g1.unRegisterOnKey(" ");
	};
	if(this.isDevice) this.registerOnKey("`",function() {
		_g1.dispatchKBEvent(192);
		_g1.unRegisterOnKey("`");
		_g1.registerOnKey("`",null,"Show FPS metter");
	},"Show FPS metter"); else this.registerOnKey("`",function() {
		new commonTools.HotKeyPanel(_g1.actions).activateTouchScreen();
		new commonTools.ErrorsConsole().activateScreen();
		_g1.unRegisterOnKey("`");
		_g1.registerOnKey("`",null,"Show FPS metter");
	},"activate touch screen");
	this.registerOnKey("D",function() {
		_g1.registerOnKey("1",function() {
			var statsDiv = commonTools.ModuleProvider.getModuleByName("displayengineImpl").Ticker.statsDiv;
			statsDiv.style.display = "block";
			window.document.body.appendChild(statsDiv);
		},"show display engine dev panel");
		_g1.registerOnKey("2",function() {
			var bmpStatsDiv = commonTools.ModuleProvider.getModuleByName("displayengineImpl").Ticker.bmpStatsDiv;
			bmpStatsDiv.style.display = "block";
			window.document.body.appendChild(bmpStatsDiv);
		},"show display engine dev panel");
	},"activate dev features");
	this.registerOnKey("e",(function(f,a1) {
		return function() {
			f(a1);
		};
	})($bind(this,this.dispatchKBEvent),69),"Show EMY simulator");
	this.registerOnKey("F9",(function(f1,a11) {
		return function() {
			f1(a11);
		};
	})($bind(this,this.dispatchKBEvent),120),"Show GAFF tool(Cheat panel)");
	this.registerOnKey("F10",(function(f2,a12) {
		return function() {
			f2(a12);
		};
	})($bind(this,this.dispatchKBEvent),121),"Show Fps graph tool");
	this.registerOnKey("F8",(function(f3,a13) {
		return function() {
			f3(a13);
		};
	})($bind(this,this.dispatchKBEvent),119),"Show SOUNDS test tool");
	this.registerOnKey("Alt + i",(function(f4,a14,a2,a3) {
		return function() {
			f4(a14,a2,a3);
		};
	})($bind(this,this.dispatchKBEvent),73,false,true),"Show elements inspector");
	this.registerOnKey("d",unRegisterFunctionalKeys,"UNREGISTER SYSTEM KEYS");
	this.registerOnKey("~",$bind(this,this.showAllPopupWithHotKeysDescriptions),"Show popup with hot keys descriptions");
};
commonTools.HotKeyTool.prototype.dispatchKBEvent = function(keyCode,ctrlKey,altKey,shiftKey) {
	if(shiftKey == null) shiftKey = false;
	if(altKey == null) altKey = false;
	if(ctrlKey == null) ctrlKey = false;
	var e = new Event("keydown");
	e.keyCode = keyCode;
	e.which = e.keyCode;
	e.altKey = altKey;
	e.ctrlKey = ctrlKey;
	e.shiftKey = shiftKey;
	window.document.body.dispatchEvent(e);
	window.dispatchEvent(e);
};
commonTools.HotKeyTool.prototype.showAllPopupWithHotKeysDescriptions = function() {
	var allActions = [];
	var $it0 = this.actions.iterator();
	while( $it0.hasNext() ) {
		var actions = $it0.next();
		var _g = 0;
		while(_g < actions.length) {
			var action = actions[_g];
			++_g;
			allActions.push(action);
		}
	}
	while(allActions.length > 0) {
		var actions1 = allActions.splice(0,23);
		if(!this.showPopupWithActionsDescription(actions1)) return;
	}
};
commonTools.HotKeyTool.prototype.showPopupWithActionsDescription = function(actions) {
	var message = "Actual reserved hot keys:\n";
	var _g = 0;
	while(_g < actions.length) {
		var action = actions[_g];
		++_g;
		var action1 = action;
		message += "• " + action1.key + " : " + action1.description + "\n";
	}
	return window.confirm(message);
};
commonTools.HotKeyTool.prototype.unRegisterOnKey = function(key) {
	if(this.actions.exists(key)) this.actions.remove(key);
};
commonTools.HotKeyTool.prototype.unRegisterOnKeyCode = function(keyCode) {
	var key = this.getKeyCode(keyCode);
	if(this.actions.exists(key)) this.actions.remove(key);
};
commonTools.HotKeyTool.prototype.registerOnKeyCode = function(keyCode,action,description,overrideAction) {
	if(overrideAction == null) overrideAction = false;
	if(description == null) description = "Empty description";
	var key = this.getKeyCode(keyCode);
	if(!this.actions.exists(key) || overrideAction) this.actions.set(key,[]);
	this.actions.get(key).push(new common.tools.hokeys.Action(action,description,key,keyCode));
};
commonTools.HotKeyTool.prototype.getKeyCode = function(keyCode) {
	return "keyCode_" + keyCode;
};
commonTools.HotKeyTool.prototype.registerOnKey = function(key,action,description,overrideAction) {
	if(overrideAction == null) overrideAction = false;
	if(description == null) description = "Empty description";
	if(!this.actions.exists(key) || overrideAction) this.actions.set(key,[]);
	this.actions.get(key).push(new common.tools.hokeys.Action(action,description,key));
};
commonTools.HotKeyTool.prototype.onkeypress = function(e) {
	console.log("GC::HotKeyTool:\r\n            \te.ctrlKey: " + (e.ctrlKey == null?"null":"" + e.ctrlKey) + "\r\n            \te.altKey: " + (e.altKey == null?"null":"" + e.altKey) + "\r\n            \te.shiftKey: " + (e.shiftKey == null?"null":"" + e.shiftKey) + "\r\n            \te.charCode: " + e.charCode + "\r\n            \te.keyCode: " + e.keyCode + "\r\n            \te.key: " + e.key + "\r\n            \te.repeat: " + (e.repeat == null?"null":"" + e.repeat) + "\r\n                        ");
	this.call(e.key);
	this.call(this.getKeyCode(e.keyCode));
};
commonTools.HotKeyTool.prototype.unRegisterFunctionalKeys = function() {
	this.call("e");
};
commonTools.HotKeyTool.prototype.call = function(key) {
	if(this.actions.exists(key)) {
		var _g = 0;
		var _g1 = this.actions.get(key);
		while(_g < _g1.length) {
			var action = _g1[_g];
			++_g;
			if(action.action != null) action.action();
		}
	}
};
commonTools.HotKeyTool.instance = null;
commonTools.HotKeyTool.getInstance = function() {
	if(commonTools.HotKeyTool.instance == null) commonTools.HotKeyTool.instance = new commonTools.HotKeyTool();
	return commonTools.HotKeyTool.instance;
};
commonTools.HotKeyTool.prototype.__class__ = commonTools.HotKeyTool;
if(typeof common=='undefined') { var common = {}; };
if(!common.tools) { common.tools = {}; };
if(!common.tools.hokeys) { common.tools.hokeys = {}; };
common.tools.hokeys.Action = function(action,description,key,keyCode) {
	this.action = action;
	this.description = description;
	this.key = key;
	this.keyCode = keyCode;
};
common.tools.hokeys.Action.__name__ = ["common","tools","hokeys","Action"];
common.tools.hokeys.Action.prototype.action = null;
common.tools.hokeys.Action.prototype.description = null;
common.tools.hokeys.Action.prototype.key = null;
common.tools.hokeys.Action.prototype.keyCode = null;
common.tools.hokeys.Action.prototype.__class__ = common.tools.hokeys.Action;
commonTools.MapUtils = function() { };
commonTools.MapUtils.__name__ = ["commonTools","MapUtils"];
commonTools.MapUtils.toArray = function(map,arr) {
	var result = arr;
	if(result == null) result = [];
	var $it0 = map.keys();
	while( $it0.hasNext() ) {
		var id = $it0.next();
		result.push(map.get(id));
	}
	return result;
};
commonTools.MapUtils.setAll = function(map,v) {
	var $it0 = map.keys();
	while( $it0.hasNext() ) {
		var key = $it0.next();
		map.set(key,v);
	}
};
commonTools.MapUtils.setIfNotExist = function(map,k,v) {
	var value = commonTools.MapUtils.getOrDefault(map,k,v);
	map.set(k,value);
};
commonTools.MapUtils.getOrDefault = function(map,k,defaultValue) {
	if(map.exists(k)) return map.get(k); else return defaultValue;
};
commonTools.MapUtils.containsValue = function(map,value) {
	var $it0 = map.iterator();
	while( $it0.hasNext() ) {
		var mapValue = $it0.next();
		if(mapValue == value) return true;
	}
	return false;
};
commonTools.MapUtils.isMap = function(value) {
	return _hcmn_.js_Boot.__instanceof(value,_hcmn_.haxe_ds_StringMap) || _hcmn_.js_Boot.__instanceof(value,_hcmn_.haxe_ds_IntMap) || _hcmn_.js_Boot.__instanceof(value,haxe.ds.EnumValueMap) || _hcmn_.js_Boot.__instanceof(value,haxe.ds.ObjectMap);
};
commonTools.MapUtils.hashCode = function(map) {
	var hash = 0;
	var $it0 = map.keys();
	while( $it0.hasNext() ) {
		var key = $it0.next();
		var value = map.get(key);
		hash += commonTools.Objects.hashCode(key) ^ commonTools.Objects.hashCode(value);
	}
	return hash;
};
commonTools.MapUtils.prototype.__class__ = commonTools.MapUtils;
commonTools.DecimalValue = function(decimalValue) {
	this.decimalValue = decimalValue;
};
commonTools.DecimalValue.__name__ = ["commonTools","DecimalValue"];
commonTools.DecimalValue.prototype.decimalValue = null;
commonTools.DecimalValue.prototype.asString = function() {
	return this.decimalValue;
};
commonTools.DecimalValue.prototype.asFloat = function() {
	return parseFloat(this.decimalValue);
};
commonTools.DecimalValue.prototype.asFixedFloat = function(precision) {
	if(precision == null) precision = 0;
	return commonTools.FloatUtil.fixedFloat(this.asFloat(),precision);
};
commonTools.DecimalValue.prototype.asInt = function() {
	return _hcmn_.Std.parseInt(this.decimalValue);
};
commonTools.DecimalValue.prototype.getAsMultiplied = function(multiplier,floatPointOffset) {
	if(floatPointOffset == null) floatPointOffset = 100;
	var multiplication = commonTools.FloatUtil.correctMultiplication(this.asFloat(),multiplier,floatPointOffset);
	return new commonTools.DecimalValue(multiplication + "");
};
commonTools.DecimalValue.prototype.__class__ = commonTools.DecimalValue;
commonTools.MoneyValue = function(moneyFromater,moneyValue) {
	commonTools.DecimalValue.call(this,moneyValue);
	this.moneyFromater = moneyFromater;
};
commonTools.MoneyValue.__name__ = ["commonTools","MoneyValue"];
commonTools.MoneyValue.__super__ = commonTools.DecimalValue;
for(var k in commonTools.DecimalValue.prototype ) commonTools.MoneyValue.prototype[k] = commonTools.DecimalValue.prototype[k];
commonTools.MoneyValue.prototype.moneyFromater = null;
commonTools.MoneyValue.prototype.format = function(precision) {
	if(precision == null) precision = 2;
	return this.moneyFromater.format(this.asFixedFloat(precision) + "");
};
commonTools.MoneyValue.prototype.formatAndRemoveTrailingZeroes = function(precision) {
	if(precision == null) precision = 2;
	var result = this.format(precision);
	if(new _hcmn_.EReg("\\D","").match(result)) return new _hcmn_.EReg("\\D?0+$","").replace(result,"");
	return result;
};
commonTools.MoneyValue.prototype.isZero = function() {
	return this.moneyFromater.isZero(this.decimalValue);
};
commonTools.MoneyValue.prototype.isNotZero = function() {
	return !this.isZero();
};
commonTools.MoneyValue.prototype.getAsMultipliedMV = function(multiplier,floatPointOffset) {
	if(floatPointOffset == null) floatPointOffset = 100;
	var multiplication = commonTools.FloatUtil.correctMultiplication(this.asFloat(),multiplier,floatPointOffset);
	return new commonTools.MoneyValue(this.moneyFromater,multiplication + "");
};
commonTools.MoneyValue.prototype.__class__ = commonTools.MoneyValue;

commonTools.Provider = function() {}
commonTools.Provider.prototype = {

	provide: function (t) { return {arguments:["*"], returns:"*"};}
};
commonTools.MoneyValueProvider = function(moneyFormatter) {
	this.moneyFormatter = moneyFormatter;
};
commonTools.MoneyValueProvider = ck_implements(commonTools.MoneyValueProvider,commonTools.Provider);
commonTools.MoneyValueProvider.__interfaces__ = [commonTools.Provider];
commonTools.MoneyValueProvider.__name__ = ["commonTools","MoneyValueProvider"];
commonTools.MoneyValueProvider.prototype.moneyFormatter = null;
commonTools.MoneyValueProvider.prototype.provide = function(moneyValue) {
	return new commonTools.MoneyValue(this.moneyFormatter,moneyValue);
};
commonTools.MoneyValueProvider.prototype.__class__ = commonTools.MoneyValueProvider;
commonTools.FloatUtil = function() { };
commonTools.FloatUtil.__name__ = ["commonTools","FloatUtil"];
commonTools.FloatUtil.fixedFloat = function(v,precision) {
	if(precision == null) precision = 2;
	var pow = _hcmn_.Math.pow(10,precision);
	return _hcmn_.Math.round(v * pow) / pow;
};
commonTools.FloatUtil.correctDivision = function(dividend,divisor,floatPointOffset) {
	if(floatPointOffset == null) floatPointOffset = 100;
	return dividend * floatPointOffset / (divisor * floatPointOffset);
};
commonTools.FloatUtil.correctMultiplication = function(factor,multiplier,floatPointOffset) {
	if(floatPointOffset == null) floatPointOffset = 100;
	return factor * floatPointOffset * (multiplier * floatPointOffset) / (floatPointOffset * floatPointOffset);
};
commonTools.FloatUtil.hashCode = function(v) {
	return commonTools.StringUtils.hashCode(v + "");
};
commonTools.FloatUtil.prototype.__class__ = commonTools.FloatUtil;
commonTools.Objects = function() { };
commonTools.Objects.__name__ = ["commonTools","Objects"];
commonTools.Objects.getOrDefault = function(value,defautValue) {
	if(value == null) return defautValue;
	return value;
};
commonTools.Objects.hashCode = function(value) {
	var hash = 0;
	if(value == null) hash = 0; else if(typeof(value) == "string") hash = 31 * hash + commonTools.StringUtils.hashCode(value); else if(commonTools.MapUtils.isMap(value)) hash = 31 * hash + commonTools.MapUtils.hashCode(value); else if((value instanceof Array) && value.__enum__ == null) hash = 31 * hash + commonTools.ArrayUtil.hashCode(value); else if(((value | 0) === value)) hash = 31 * hash + value; else if(typeof(value) == "boolean") {
		var b = value;
		hash = 31 * hash + commonTools.BoolExtension.hashCode(value);
	} else if(typeof(value) == "number") hash = 31 * hash + commonTools.FloatUtil.hashCode(value); else hash = 31 * hash;
	return hash;
};
commonTools.Objects.prototype.__class__ = commonTools.Objects;

commonTools.IPool = function() {}
commonTools.IPool.prototype = {

	addToPool: function (poolKey,poolElement) { return {arguments:["string","*"], returns:"void"};},
	backToPool: function (poolKey,poolElement) { return {arguments:["string","*"], returns:"void"};},
	getFromPool: function (poolKey) { return {arguments:["string"], returns:"*"};}
};
commonTools.Pool = function() {
	this.occupiedPoolMap = new _hcmn_.haxe_ds_StringMap();
	this.freePoolMap = new _hcmn_.haxe_ds_StringMap();
};
commonTools.Pool = ck_implements(commonTools.Pool,commonTools.IPool);
commonTools.Pool.__interfaces__ = [commonTools.IPool];
commonTools.Pool.__name__ = ["commonTools","Pool"];
commonTools.Pool.prototype.freePoolMap = null;
commonTools.Pool.prototype.occupiedPoolMap = null;
commonTools.Pool.prototype.addToPool = function(poolKey,poolElement) {
	this.backToPool(poolKey,poolElement);
};
commonTools.Pool.prototype.backToPool = function(poolKey,poolElement) {
	this.moveFromTo(poolElement,this.getOccupiedList(poolKey),this.getFreeList(poolKey));
};
commonTools.Pool.prototype.getFromPool = function(poolKey) {
	var list = this.getFreeList(poolKey);
	var result;
	if(list.length > 0) result = list[0]; else result = null;
	this.moveFromTo(result,this.getFreeList(poolKey),this.getOccupiedList(poolKey));
	return result;
};
commonTools.Pool.prototype.getFreeList = function(listName) {
	return this.getListFromMap(listName,this.freePoolMap);
};
commonTools.Pool.prototype.getOccupiedList = function(listName) {
	return this.getListFromMap(listName,this.occupiedPoolMap);
};
commonTools.Pool.prototype.getListFromMap = function(listName,poolMap) {
	if(!(_hcmn_.__map_reserved[listName] != null?poolMap.existsReserved(listName):poolMap.h.hasOwnProperty(listName))) poolMap.set(listName,[]);
	return _hcmn_.__map_reserved[listName] != null?poolMap.getReserved(listName):poolMap.h[listName];
};
commonTools.Pool.prototype.moveFromTo = function(what,from,to) {
	if(what != null) {
	 _hcmn_.HxOverrides.remove(from,what);
		to.push(what);
	}
};
commonTools.Pool.prototype.__class__ = commonTools.Pool;
commonTools.ConditionsCollector = function(map,conditions,timeout) {
	if(timeout == null) timeout = 60000;
	this.timeoutId = 0;
	this.map = map;
	var $it0 = map.keys();
	while( $it0.hasNext() ) {
		var condition = $it0.next();
		this.addCondition(condition);
	}
	if(conditions != null) {
		var _g = 0;
		while(_g < conditions.length) {
			var condition1 = conditions[_g];
			++_g;
			this.addCondition(condition1);
		}
	}
	this.timeoutId = window.setTimeout($bind(this,this.checkConditionsComplete),timeout);
};
commonTools.ConditionsCollector.__name__ = ["commonTools","ConditionsCollector"];
commonTools.ConditionsCollector.prototype.catchErrorCallback = null;
commonTools.ConditionsCollector.prototype.callback = null;
commonTools.ConditionsCollector.prototype.map = null;
commonTools.ConditionsCollector.prototype.timeoutId = null;
commonTools.ConditionsCollector.prototype.checkConditionsComplete = function() {
	if(!this.isFinished()) {
		var keys = [];
		var $it0 = this.map.keys();
		while( $it0.hasNext() ) {
			var key = $it0.next();
			if(!this.map.get(key)) keys.push(key);
		}
		if(this.catchErrorCallback != null) this.catchErrorCallback(keys);
	}
};
commonTools.ConditionsCollector.prototype.addCondition = function(id,status) {
	if(status == null) status = false;
	this.map.set(id,status);
};
commonTools.ConditionsCollector.prototype.getStatus = function(id) {
	return !this.map.exists(id) || this.map.get(id);
};
commonTools.ConditionsCollector.prototype.resolveConditions = function(conditions) {
	var _g = 0;
	while(_g < conditions.length) {
		var condition = conditions[_g];
		++_g;
		this.resolveCondition(condition);
	}
};
commonTools.ConditionsCollector.prototype.resolveCondition = function(id) {
	if(this.map.exists(id)) {
		this.map.set(id,true);
		if(this.isFinished()) {
			this.clearAll();
			this.callback();
		}
	}
};
commonTools.ConditionsCollector.prototype.isFinished = function() {
	var out = true;
	var $it0 = this.map.iterator();
	while( $it0.hasNext() ) {
		var value = $it0.next();
		out = out && value;
	}
	return out;
};
commonTools.ConditionsCollector.prototype.clearAll = function() {
	var $it0 = this.map.keys();
	while( $it0.hasNext() ) {
		var key = $it0.next();
		this.map.remove(key);
	}
};
commonTools.ConditionsCollector.prototype.resolveAll = function() {
	if(_hcmn_.Lambda.array(this.map).length > 0) {
		this.clearAll();
		window.clearTimeout(this.timeoutId);
		this.callback();
	}
};
commonTools.ConditionsCollector.prototype.catchError = function(callback) {
	this.catchErrorCallback = callback;
	return this;
};
commonTools.ConditionsCollector.prototype.then = function(callback) {
	this.callback = callback;
	return this;
};
commonTools.ConditionsCollector.prototype.__class__ = commonTools.ConditionsCollector;
commonTools.EnumConditionsCollector = function(value,timeout) {
	if(timeout == null) timeout = 60000;
	var values = _hcmn_.Lambda.array(_hcmn_.Lambda.map(_hcmn_.Type.getEnumConstructs(value),function(e) {
		return _hcmn_.Type.createEnum(value,e,null);
	}));
	commonTools.ConditionsCollector.call(this,new haxe.ds.EnumValueMap(),values,timeout);
};
commonTools.EnumConditionsCollector.__name__ = ["commonTools","EnumConditionsCollector"];
commonTools.EnumConditionsCollector.__super__ = commonTools.ConditionsCollector;
for(var k in commonTools.ConditionsCollector.prototype ) commonTools.EnumConditionsCollector.prototype[k] = commonTools.ConditionsCollector.prototype[k];
commonTools.EnumConditionsCollector.prototype.__class__ = commonTools.EnumConditionsCollector;
commonTools.PromiseExtension = function() { };
commonTools.PromiseExtension.__name__ = ["commonTools","PromiseExtension"];
commonTools.PromiseExtension.thenCallNextPromise = function(promise,callback,data) {
	return new Promise(function(resolve,reject) {
		promise.then(function(data1) {
			callback().then(resolve);
		});
	});
};
commonTools.PromiseExtension.thenWait = function(promise,promise2,data) {
	return new Promise(function(resolve,reject) {
		promise.then(function(d) {
			promise2.then(resolve);
		});
	});
};
commonTools.PromiseExtension.thenCallFor = function(promise,callback,value) {
	return new Promise(function(resolve,reject) {
		promise.then(function(data) {
			callback(value);
			resolve(data);
		});
	});
};
commonTools.PromiseExtension.thenCall = function(promise,callback) {
	return new Promise(function(resolve,reject) {
		promise.then(function(data) {
			callback();
			resolve(data);
		});
	});
};
commonTools.PromiseExtension.wait = function(timeout,value) {
	return (commonTools.PromiseExtension.getAwaiter(timeout,value))();
};
commonTools.PromiseExtension.getAwaiter = function(timeout,value) {
	return function() {
		return new Promise(function(resolve,reject) {
		 _hcmn_.haxe_Timer.delay(function() {
				resolve(value);
			},timeout);
		});
	};
};
commonTools.PromiseExtension.allFor = function(cl,array,value) {
	return new Promise(function(resolve,reject) {
		Promise.all(array).then(function(d) {
			resolve(value);
		});
	});
};
commonTools.PromiseExtension.successivelyFor = function(cl,array,value) {
	return new Promise(function(resolve,reject) {
		commonTools.PromiseExtension.successively(cl,array).then(function(d) {
			resolve(value);
		});
	});
};
commonTools.PromiseExtension.successively = function(cl,array) {
	return new Promise(function(resolve,reject) {
		var promiseFunction = array.shift();
		promiseFunction().then(function(d) {
			if(array.length == 0) resolve(d); else commonTools.PromiseExtension.successively(Promise,array).then(resolve);
		});
	});
};
commonTools.PromiseExtension.prototype.__class__ = commonTools.PromiseExtension;
commonTools.PromizesWaiter = function() {
	this.promizes = [];
};
commonTools.PromizesWaiter.__name__ = ["commonTools","PromizesWaiter"];
commonTools.PromizesWaiter.prototype.promizes = null;
commonTools.PromizesWaiter.prototype.awaitPromise = function(promize) {
	this.promizes.push(promize);
	return this;
};
commonTools.PromizesWaiter.prototype.await = function(calback) {
	var _g = this;
	var amountOfCompletion = 0;
	var awaitChecker = function(data) {
		amountOfCompletion++;
		if(amountOfCompletion == _g.promizes.length) calback();
	};
	var _g1 = 0;
	var _g11 = this.promizes;
	while(_g1 < _g11.length) {
		var promise = _g11[_g1];
		++_g1;
		promise.then(awaitChecker);
	}
};
commonTools.PromizesWaiter.prototype.__class__ = commonTools.PromizesWaiter;
commonTools.StringsConditionsCollector = function(conditions,timeout) {
	if(timeout == null) timeout = 60000;
	commonTools.ConditionsCollector.call(this,new _hcmn_.haxe_ds_StringMap(),conditions,timeout);
};
commonTools.StringsConditionsCollector.__name__ = ["commonTools","StringsConditionsCollector"];
commonTools.StringsConditionsCollector.__super__ = commonTools.ConditionsCollector;
for(var k in commonTools.ConditionsCollector.prototype ) commonTools.StringsConditionsCollector.prototype[k] = commonTools.ConditionsCollector.prototype[k];
commonTools.StringsConditionsCollector.prototype.__class__ = commonTools.StringsConditionsCollector;
commonTools.LocalStorage = function(prefix) {
	if(prefix == null) prefix = "ollie_settings_";
	this.prefix = prefix;
	if(this.testLocalStorage("testkey","testvalue")) this.storage = js.Browser.getLocalStorage();
};
commonTools.LocalStorage.__name__ = ["commonTools","LocalStorage"];
commonTools.LocalStorage.prototype.prefix = null;
commonTools.LocalStorage.prototype.storage = null;
commonTools.LocalStorage.prototype.testLocalStorage = function(key,value) {
	var fullKey = this.prefix + key;
	try {
		js.Browser.getLocalStorage().setItem(fullKey,value);
		var result = js.Browser.getLocalStorage().getItem(fullKey);
		if(value != result) {
			window.console.error("Local storage test failed");
			return false;
		}
		js.Browser.getLocalStorage().removeItem(fullKey);
	} catch( err ) {
		if (err instanceof js._Boot.HaxeError) err = err.val;
		window.console.error("Failed to use local storage");
		return false;
	}
	return true;
};
commonTools.LocalStorage.prototype.writeOption = function(id,value) {
	if(this.storage == null) return;
	this.storage.setItem(this.prefix + id,value);
};
commonTools.LocalStorage.prototype.writeOptionIfNotExists = function(id,value) {
	if(!this.hasOption(id)) this.writeOption(id,value);
};
commonTools.LocalStorage.prototype.readOption = function(id,defaultValue) {
	if(this.storage == null) return defaultValue;
	return this.storage.getItem(this.prefix + id);
};
commonTools.LocalStorage.prototype.hasOption = function(id) {
	if(this.storage == null) return false;
	return this.storage.getItem(this.prefix + id) != null;
};
commonTools.LocalStorage.prototype.__class__ = commonTools.LocalStorage;
commonTools.StringUtils = function() { };
commonTools.StringUtils.__name__ = ["commonTools","StringUtils"];
commonTools.StringUtils.matches = function(s,regexp,opt) {
	if(opt == null) opt = "";
	return commonTools.StringUtils.isNotEmpty(s) && new _hcmn_.EReg(regexp,opt).match(s);
};
commonTools.StringUtils.isNotContains = function(s,subString) {
	return !commonTools.StringUtils.isContains(s,subString);
};
commonTools.StringUtils.isContains = function(s,subString) {
	return commonTools.StringUtils.isNotEmpty(s) && s.indexOf(subString) != -1;
};
commonTools.StringUtils.isNotEmpty = function(s) {
	return !commonTools.StringUtils.isEmpty(s);
};
commonTools.StringUtils.isEmpty = function(s) {
	return s == null || s == "";
};
commonTools.StringUtils.isNotEqualTo = function(s,to) {
	return !commonTools.StringUtils.isEqualTo(s,to);
};
commonTools.StringUtils.isEqualTo = function(s,to) {
	return commonTools.StringUtils.isNotEmpty(s) && s == to || commonTools.StringUtils.isEmpty(s) && commonTools.StringUtils.isEmpty(to);
};
commonTools.StringUtils.hashCode = function(s) {
	var hash = 0;
	var val = s.split("");
	var _g1 = 0;
	var _g = val.length;
	while(_g1 < _g) {
		var i = _g1++;
		hash = 31 * hash + _hcmn_.HxOverrides.cca(val[i],0);
	}
	return hash;
};
commonTools.StringUtils.prototype.__class__ = commonTools.StringUtils;
commonTools.TimeoutInvoker = function() { };
commonTools.TimeoutInvoker.__name__ = ["commonTools","TimeoutInvoker"];
commonTools.TimeoutInvoker.clearTimeoutsWithForceInvoke = function(groupName) {
	commonTools.TimeoutInvoker.clearTimeouts(groupName,true);
};
commonTools.TimeoutInvoker.clearTimeoutsWithoutForceInvoke = function(groupName) {
	commonTools.TimeoutInvoker.clearTimeouts(groupName,false);
};
commonTools.TimeoutInvoker.clearTimeouts = function(groupName,isNeedInvokeBeforeClear) {
	if(isNeedInvokeBeforeClear == null) isNeedInvokeBeforeClear = false;
	var list;
	var _this = commonTools.TimeoutInvoker.getTimeoutsGroup(groupName);
	list = _this.slice();
	var _g = 0;
	while(_g < list.length) {
		var instance = list[_g];
		++_g;
		if(instance.isInterval) window.clearInterval(instance.timeOutId); else window.clearTimeout(instance.timeOutId);
		var _this1 = commonTools.TimeoutInvoker.getTimeoutsGroup(groupName);
	 _hcmn_.HxOverrides.remove(_this1,instance);
		if(isNeedInvokeBeforeClear) {
			instance.isCalled = true;
			instance.handler();
		}
	}
	commonTools.TimeoutInvoker.TIMEOUT_GROUPS.remove(groupName);
};
commonTools.TimeoutInvoker.setTimeout = function(groupName,handler,timeout,isInterval) {
	if(isInterval == null) isInterval = false;
	if(timeout == null) timeout = 0;
	var invokeInstance = new common.tools.timeouts.InvokeInstance();
	var id = 0;
	if(isInterval) id = window.setInterval(commonTools.TimeoutInvoker.getInvokeHandler(invokeInstance),timeout); else id = window.setTimeout(commonTools.TimeoutInvoker.getInvokeHandler(invokeInstance),timeout);
	invokeInstance.groupName = groupName;
	invokeInstance.timeOutId = id;
	invokeInstance.handler = handler;
	invokeInstance.isInterval = isInterval;
	commonTools.TimeoutInvoker.getTimeoutsGroup(groupName).push(invokeInstance);
};
commonTools.TimeoutInvoker.getInvokeHandler = function(instance) {
	return function() {
		if(!instance.isCalled) {
			instance.isCalled = true;
			if(!instance.isInterval) {
				var _this = commonTools.TimeoutInvoker.getTimeoutsGroup(instance.groupName);
			 _hcmn_.HxOverrides.remove(_this,instance);
			}
		}
		instance.handler();
	};
};
commonTools.TimeoutInvoker.getTimeoutsGroup = function(groupName) {
	if(!commonTools.TimeoutInvoker.TIMEOUT_GROUPS.exists(groupName)) {
		var value = [];
		commonTools.TimeoutInvoker.TIMEOUT_GROUPS.set(groupName,value);
	}
	return commonTools.TimeoutInvoker.TIMEOUT_GROUPS.get(groupName);
};
commonTools.TimeoutInvoker.prototype.__class__ = commonTools.TimeoutInvoker;
if(!common.tools.timeouts) { common.tools.timeouts = {}; };
common.tools.timeouts.InvokeInstance = function() {
	this.isCalled = false;
};
common.tools.timeouts.InvokeInstance.__name__ = ["common","tools","timeouts","InvokeInstance"];
common.tools.timeouts.InvokeInstance.prototype.isCalled = null;
common.tools.timeouts.InvokeInstance.prototype.groupName = null;
common.tools.timeouts.InvokeInstance.prototype.handler = null;
common.tools.timeouts.InvokeInstance.prototype.timeOutId = null;
common.tools.timeouts.InvokeInstance.prototype.isInterval = null;
common.tools.timeouts.InvokeInstance.prototype.__class__ = common.tools.timeouts.InvokeInstance;
commonTools.WinCounter = function() {
	this.onFinishCallback = function(a) {
	};
	this.startValue = 0;
	this.targetValue = 0;
};
commonTools.WinCounter.__name__ = ["commonTools","WinCounter"];
commonTools.WinCounter.prototype.startValue = null;
commonTools.WinCounter.prototype.targetValue = null;
commonTools.WinCounter.prototype.totalTime = null;
commonTools.WinCounter.prototype.values = null;
commonTools.WinCounter.prototype.countUpTimer = null;
commonTools.WinCounter.prototype.currentStep = null;
commonTools.WinCounter.prototype.onStepCallback = null;
commonTools.WinCounter.prototype.onFinishCallback = null;
commonTools.WinCounter.prototype.setOnStepCallback = function(onStepCallback) {
	this.onStepCallback = onStepCallback;
};
commonTools.WinCounter.prototype.setOnFinishCallback = function(onFinishCallback) {
	this.onFinishCallback = onFinishCallback;
};
commonTools.WinCounter.prototype.startCount = function(startValue,targetValue,totalTime,stepsCount) {
	this.startValue = startValue;
	this.targetValue = targetValue;
	this.totalTime = totalTime;
	this.values = this.generateValues(startValue,targetValue,stepsCount);
	this.startTimer();
};
commonTools.WinCounter.prototype.countUp = function(targetValue,totalTime,stepsCount) {
	this.startCount(this.targetValue,targetValue,totalTime,stepsCount);
};
commonTools.WinCounter.prototype.skipToTarget = function() {
	if(this.countUpTimer != null) {
		this.countUpTimer.stop();
		this.countUpTimer = null;
		this.onStepCallback(this.targetValue);
		this.onFinishCallback(this.targetValue);
	}
};
commonTools.WinCounter.prototype.setTargetValue = function(value) {
	this.targetValue = value;
};
commonTools.WinCounter.prototype.isRunning = function() {
	return this.countUpTimer != null;
};
commonTools.WinCounter.prototype.generateValues = function(from,to,numSteps) {
	var res = [];
	var stepFloat = (to - from) / numSteps;
	var _g1 = 0;
	var _g = numSteps + 1;
	while(_g1 < _g) {
		var i = _g1++;
		res.push(from + stepFloat * i);
	}
	return res;
};
commonTools.WinCounter.prototype.startTimer = function() {
	this.currentStep = -1;
	var oneStepTime = _hcmn_.Math.floor(this.totalTime / this.values.length);
	this.countUpTimer = new _hcmn_.haxe_Timer(oneStepTime);
	this.countUpTimer.run = $bind(this,this.tick);
};
commonTools.WinCounter.prototype.tick = function() {
	this.currentStep++;
	if(this.onStepCallback != null) this.onStepCallback(this.values[this.currentStep]);
	if(this.currentStep == this.values.length - 1) this.stop();
};
commonTools.WinCounter.prototype.stop = function() {
	if(this.countUpTimer != null) {
		this.countUpTimer.stop();
		this.countUpTimer = null;
		if(this.onFinishCallback != null) this.onFinishCallback(this.values[this.currentStep]);
	}
};
commonTools.WinCounter.prototype.__class__ = commonTools.WinCounter;
commonTools.CanvasCorrector = function(canvasPrefix) {
	if(canvasPrefix == null) canvasPrefix = "skgl_";
	this.canvasPrefix = canvasPrefix;
};
commonTools.CanvasCorrector.__name__ = ["commonTools","CanvasCorrector"];
commonTools.CanvasCorrector.prototype.canvasPrefix = null;
commonTools.CanvasCorrector.prototype.registerCorrectorOnPageResize = function(topOffset) {
	window.onresize = this.getCorrectorForGameCanvases(topOffset);
};
commonTools.CanvasCorrector.prototype.correctGameCanvases = function(topOffset) {
	this.correctCanvases(topOffset);
};
commonTools.CanvasCorrector.prototype.getCorrectorForGameCanvases = function(topOffset) {
	var _g = this;
	return function() {
		_g.correctCanvases(topOffset);
	};
};
commonTools.CanvasCorrector.prototype.correctCanvases = function(panelHeight) {
	var innerWidth = window.innerWidth;
	var canvases = this.getAvailableCanvases();
	var _g = 0;
	while(_g < canvases.length) {
		var canvas = canvases[_g];
		++_g;
		var inNeedToUseStyle = canvas.style.width + canvas.style.height != "";
		var canvasWidth;
		if(inNeedToUseStyle) canvasWidth = _hcmn_.Std.parseInt(canvas.style.width); else canvasWidth = canvas.width;
		var canvasHeight;
		if(inNeedToUseStyle) canvasHeight = _hcmn_.Std.parseInt(canvas.style.height); else canvasHeight = canvas.height;
		var expectedCanvasHeight = canvasHeight - panelHeight;
		var scale = expectedCanvasHeight / canvasHeight;
		var expectedCanvasWidth = canvasWidth * scale | 0;
		var expectedCanvasLeft = _hcmn_.Math.round(_hcmn_.Math.abs(innerWidth - expectedCanvasWidth) * .5);
		this.correctCanvas(canvas,panelHeight,expectedCanvasLeft,expectedCanvasWidth,expectedCanvasHeight);
	}
};
commonTools.CanvasCorrector.prototype.getAvailableCanvases = function() {
	var i = 0;
	var result;
	var _g = [];
	while(this.hasCanvas(i)) _g.push(this.getCanvas(i++));
	result = _g;
	return result;
};
commonTools.CanvasCorrector.prototype.hasCanvas = function(index) {
	return this.getCanvas(index) != null;
};
commonTools.CanvasCorrector.prototype.getCanvas = function(index) {
	return window.document.getElementById(this.canvasPrefix + index);
};
commonTools.CanvasCorrector.prototype.correctCanvas = function(canvas,top,left,width,height) {
	canvas.style.top = top + "px";
	canvas.style.left = left + "px";
	canvas.style.width = width + "px";
	canvas.style.height = height + "px";
};
commonTools.CanvasCorrector.prototype.__class__ = commonTools.CanvasCorrector;
if(typeof haxe=='undefined') { var haxe = {}; };
haxe.StackItem = { __ename__ : ["haxe","StackItem"], __constructs__ : ["CFunction","Module","FilePos","Method","LocalFunction"] };
haxe.StackItem.Module = function(m) { var $x = ["Module",1,m]; $x.__enum__ = haxe.StackItem; $x.toString = $estr; return $x; };
haxe.StackItem.Method = function(classname,method) { var $x = ["Method",3,classname,method]; $x.__enum__ = haxe.StackItem; $x.toString = $estr; return $x; };
haxe.StackItem.LocalFunction = function(v) { var $x = ["LocalFunction",4,v]; $x.__enum__ = haxe.StackItem; $x.toString = $estr; return $x; };
haxe.StackItem.FilePos = function(s,file,line) { var $x = ["FilePos",2,s,file,line]; $x.__enum__ = haxe.StackItem; $x.toString = $estr; return $x; };
haxe.StackItem.CFunction = ["CFunction",0];
haxe.StackItem.CFunction.toString = $estr;
haxe.StackItem.CFunction.__enum__ = haxe.StackItem;
haxe.CallStack = function() { };
haxe.CallStack.__name__ = ["haxe","CallStack"];
haxe.CallStack.getStack = function(e) {
	if(e == null) return [];
	var oldValue = Error.prepareStackTrace;
	Error.prepareStackTrace = function(error,callsites) {
		var stack = [];
		var _g = 0;
		while(_g < callsites.length) {
			var site = callsites[_g];
			++_g;
			if(haxe.CallStack.wrapCallSite != null) site = haxe.CallStack.wrapCallSite(site);
			var method = null;
			var fullName = site.getFunctionName();
			if(fullName != null) {
				var idx = fullName.lastIndexOf(".");
				if(idx >= 0) {
					var className = _hcmn_.HxOverrides.substr(fullName,0,idx);
					var methodName = _hcmn_.HxOverrides.substr(fullName,idx + 1,null);
					method = haxe.StackItem.Method(className,methodName);
				}
			}
			stack.push(haxe.StackItem.FilePos(method,site.getFileName(),site.getLineNumber()));
		}
		return stack;
	};
	var a = haxe.CallStack.makeStack(e.stack);
	Error.prepareStackTrace = oldValue;
	return a;
};
haxe.CallStack.wrapCallSite = null;
haxe.CallStack.callStack = function() {
	try {
		throw new Error();
	} catch( e ) {
		if (e instanceof js._Boot.HaxeError) e = e.val;
		var a = haxe.CallStack.getStack(e);
		a.shift();
		return a;
	}
};
haxe.CallStack.makeStack = function(s) {
	if(s == null) return []; else if(typeof(s) == "string") {
		var stack = s.split("\n");
		if(stack[0] == "Error") stack.shift();
		var m = [];
		var rie10 = new _hcmn_.EReg("^   at ([A-Za-z0-9_. ]+) \\(([^)]+):([0-9]+):([0-9]+)\\)$","");
		var _g = 0;
		while(_g < stack.length) {
			var line = stack[_g];
			++_g;
			if(rie10.match(line)) {
				var path = rie10.matched(1).split(".");
				var meth = path.pop();
				var file = rie10.matched(2);
				var line1 = _hcmn_.Std.parseInt(rie10.matched(3));
				m.push(haxe.StackItem.FilePos(meth == "Anonymous function"?haxe.StackItem.LocalFunction():meth == "Global code"?null:haxe.StackItem.Method(path.join("."),meth),file,line1));
			} else m.push(haxe.StackItem.Module(_hcmn_.StringTools.trim(line)));
		}
		return m;
	} else return s;
};
haxe.CallStack.prototype.__class__ = haxe.CallStack;

haxe.IMap = function() {}
haxe.IMap.prototype = {

	get: function (k) { return {arguments:["*"], returns:"null"};},
	set: function (k,v) { return {arguments:["*","*"], returns:"void"};},
	exists: function (k) { return {arguments:["*"], returns:"boolean"};},
	remove: function (k) { return {arguments:["*"], returns:"boolean"};},
	keys: function () { return {arguments:[], returns:"null"};},
	iterator: function () { return {arguments:[], returns:"null"};}
};
if(!haxe.ds) { haxe.ds = {}; };
haxe.ds.BalancedTree = function() {
};
haxe.ds.BalancedTree.__name__ = ["haxe","ds","BalancedTree"];
haxe.ds.BalancedTree.prototype.root = null;
haxe.ds.BalancedTree.prototype.set = function(key,value) {
	this.root = this.setLoop(key,value,this.root);
};
haxe.ds.BalancedTree.prototype.get = function(key) {
	var node = this.root;
	while(node != null) {
		var c = this.compare(key,node.key);
		if(c == 0) return node.value;
		if(c < 0) node = node.left; else node = node.right;
	}
	return null;
};
haxe.ds.BalancedTree.prototype.remove = function(key) {
	try {
		this.root = this.removeLoop(key,this.root);
		return true;
	} catch( e ) {
		if (e instanceof js._Boot.HaxeError) e = e.val;
		if( _hcmn_.js_Boot.__instanceof(e,String) ) {
			return false;
		} else throw(e);
	}
};
haxe.ds.BalancedTree.prototype.exists = function(key) {
	var node = this.root;
	while(node != null) {
		var c = this.compare(key,node.key);
		if(c == 0) return true; else if(c < 0) node = node.left; else node = node.right;
	}
	return false;
};
haxe.ds.BalancedTree.prototype.iterator = function() {
	var ret = [];
	this.iteratorLoop(this.root,ret);
	return _hcmn_.HxOverrides.iter(ret);
};
haxe.ds.BalancedTree.prototype.keys = function() {
	var ret = [];
	this.keysLoop(this.root,ret);
	return _hcmn_.HxOverrides.iter(ret);
};
haxe.ds.BalancedTree.prototype.setLoop = function(k,v,node) {
	if(node == null) return new haxe.ds.TreeNode(null,k,v,null);
	var c = this.compare(k,node.key);
	if(c == 0) return new haxe.ds.TreeNode(node.left,k,v,node.right,node == null?0:node._height); else if(c < 0) {
		var nl = this.setLoop(k,v,node.left);
		return this.balance(nl,node.key,node.value,node.right);
	} else {
		var nr = this.setLoop(k,v,node.right);
		return this.balance(node.left,node.key,node.value,nr);
	}
};
haxe.ds.BalancedTree.prototype.removeLoop = function(k,node) {
	if(node == null) throw new js._Boot.HaxeError("Not_found");
	var c = this.compare(k,node.key);
	if(c == 0) return this.merge(node.left,node.right); else if(c < 0) return this.balance(this.removeLoop(k,node.left),node.key,node.value,node.right); else return this.balance(node.left,node.key,node.value,this.removeLoop(k,node.right));
};
haxe.ds.BalancedTree.prototype.iteratorLoop = function(node,acc) {
	if(node != null) {
		this.iteratorLoop(node.left,acc);
		acc.push(node.value);
		this.iteratorLoop(node.right,acc);
	}
};
haxe.ds.BalancedTree.prototype.keysLoop = function(node,acc) {
	if(node != null) {
		this.keysLoop(node.left,acc);
		acc.push(node.key);
		this.keysLoop(node.right,acc);
	}
};
haxe.ds.BalancedTree.prototype.merge = function(t1,t2) {
	if(t1 == null) return t2;
	if(t2 == null) return t1;
	var t = this.minBinding(t2);
	return this.balance(t1,t.key,t.value,this.removeMinBinding(t2));
};
haxe.ds.BalancedTree.prototype.minBinding = function(t) {
	if(t == null) throw new js._Boot.HaxeError("Not_found"); else if(t.left == null) return t; else return this.minBinding(t.left);
};
haxe.ds.BalancedTree.prototype.removeMinBinding = function(t) {
	if(t.left == null) return t.right; else return this.balance(this.removeMinBinding(t.left),t.key,t.value,t.right);
};
haxe.ds.BalancedTree.prototype.balance = function(l,k,v,r) {
	var hl;
	if(l == null) hl = 0; else hl = l._height;
	var hr;
	if(r == null) hr = 0; else hr = r._height;
	if(hl > hr + 2) {
		if((function($this) {
			var $r;
			var _this = l.left;
			$r = _this == null?0:_this._height;
			return $r;
		}(this)) >= (function($this) {
			var $r;
			var _this1 = l.right;
			$r = _this1 == null?0:_this1._height;
			return $r;
		}(this))) return new haxe.ds.TreeNode(l.left,l.key,l.value,new haxe.ds.TreeNode(l.right,k,v,r)); else return new haxe.ds.TreeNode(new haxe.ds.TreeNode(l.left,l.key,l.value,l.right.left),l.right.key,l.right.value,new haxe.ds.TreeNode(l.right.right,k,v,r));
	} else if(hr > hl + 2) {
		if((function($this) {
			var $r;
			var _this2 = r.right;
			$r = _this2 == null?0:_this2._height;
			return $r;
		}(this)) > (function($this) {
			var $r;
			var _this3 = r.left;
			$r = _this3 == null?0:_this3._height;
			return $r;
		}(this))) return new haxe.ds.TreeNode(new haxe.ds.TreeNode(l,k,v,r.left),r.key,r.value,r.right); else return new haxe.ds.TreeNode(new haxe.ds.TreeNode(l,k,v,r.left.left),r.left.key,r.left.value,new haxe.ds.TreeNode(r.left.right,r.key,r.value,r.right));
	} else return new haxe.ds.TreeNode(l,k,v,r,(hl > hr?hl:hr) + 1);
};
haxe.ds.BalancedTree.prototype.compare = function(k1,k2) {
	return _hcmn_.Reflect.compare(k1,k2);
};
haxe.ds.BalancedTree.prototype.__class__ = haxe.ds.BalancedTree;
haxe.ds.TreeNode = function(l,k,v,r,h) {
	if(h == null) h = -1;
	this.left = l;
	this.key = k;
	this.value = v;
	this.right = r;
	if(h == -1) this._height = ((function($this) {
		var $r;
		var _this = $this.left;
		$r = _this == null?0:_this._height;
		return $r;
	}(this)) > (function($this) {
		var $r;
		var _this1 = $this.right;
		$r = _this1 == null?0:_this1._height;
		return $r;
	}(this))?(function($this) {
		var $r;
		var _this2 = $this.left;
		$r = _this2 == null?0:_this2._height;
		return $r;
	}(this)):(function($this) {
		var $r;
		var _this3 = $this.right;
		$r = _this3 == null?0:_this3._height;
		return $r;
	}(this))) + 1; else this._height = h;
};
haxe.ds.TreeNode.__name__ = ["haxe","ds","TreeNode"];
haxe.ds.TreeNode.prototype.left = null;
haxe.ds.TreeNode.prototype.right = null;
haxe.ds.TreeNode.prototype.key = null;
haxe.ds.TreeNode.prototype.value = null;
haxe.ds.TreeNode.prototype._height = null;
haxe.ds.TreeNode.prototype.__class__ = haxe.ds.TreeNode;
haxe.ds.EnumValueMap = function() {
	haxe.ds.BalancedTree.call(this);
};
haxe.ds.EnumValueMap.__interfaces__ = [haxe.IMap];
haxe.ds.EnumValueMap.__name__ = ["haxe","ds","EnumValueMap"];
haxe.ds.EnumValueMap.__super__ = haxe.ds.BalancedTree;
for(var k in haxe.ds.BalancedTree.prototype ) haxe.ds.EnumValueMap.prototype[k] = haxe.ds.BalancedTree.prototype[k];
haxe.ds.EnumValueMap.prototype.compare = function(k1,k2) {
	var d = k1[1] - k2[1];
	if(d != 0) return d;
	var p1 = k1.slice(2);
	var p2 = k2.slice(2);
	if(p1.length == 0 && p2.length == 0) return 0;
	return this.compareArgs(p1,p2);
};
haxe.ds.EnumValueMap.prototype.compareArgs = function(a1,a2) {
	var ld = a1.length - a2.length;
	if(ld != 0) return ld;
	var _g1 = 0;
	var _g = a1.length;
	while(_g1 < _g) {
		var i = _g1++;
		var d = this.compareArg(a1[i],a2[i]);
		if(d != 0) return d;
	}
	return 0;
};
haxe.ds.EnumValueMap.prototype.compareArg = function(v1,v2) {
	if(_hcmn_.Reflect.isEnumValue(v1) && _hcmn_.Reflect.isEnumValue(v2)) return this.compare(v1,v2); else if((v1 instanceof Array) && v1.__enum__ == null && ((v2 instanceof Array) && v2.__enum__ == null)) return this.compareArgs(v1,v2); else return _hcmn_.Reflect.compare(v1,v2);
};
haxe.ds.EnumValueMap.prototype.__class__ = haxe.ds.EnumValueMap;
haxe.ds.ObjectMap = function() { };
haxe.ds.ObjectMap.__interfaces__ = [haxe.IMap];
haxe.ds.ObjectMap.__name__ = ["haxe","ds","ObjectMap"];
haxe.ds.ObjectMap.prototype.h = null;
haxe.ds.ObjectMap.prototype.set = function(key,value) {
	var id = key.__id__ || (key.__id__ = ++haxe.ds.ObjectMap.count);
	this.h[id] = value;
	this.h.__keys__[id] = key;
};
haxe.ds.ObjectMap.prototype.get = function(key) {
	return this.h[key.__id__];
};
haxe.ds.ObjectMap.prototype.exists = function(key) {
	return this.h.__keys__[key.__id__] != null;
};
haxe.ds.ObjectMap.prototype.remove = function(key) {
	var id = key.__id__;
	if(this.h.__keys__[id] == null) return false;
	delete(this.h[id]);
	delete(this.h.__keys__[id]);
	return true;
};
haxe.ds.ObjectMap.prototype.keys = function() {
	var a = [];
	for( var key in this.h.__keys__ ) {
	if(this.h.hasOwnProperty(key)) a.push(this.h.__keys__[key]);
	}
	return _hcmn_.HxOverrides.iter(a);
};
haxe.ds.ObjectMap.prototype.iterator = function() {
	return { ref : this.h, it : this.keys(), hasNext : function() {
		return this.it.hasNext();
	}, next : function() {
		var i = this.it.next();
		return this.ref[i.__id__];
	}};
};
haxe.ds.ObjectMap.prototype.__class__ = haxe.ds.ObjectMap;
if(!haxe.ds._StringMap) { haxe.ds._StringMap = {}; };
haxe.ds._StringMap.StringMapIterator = function(map,keys) {
	this.map = map;
	this.keys = keys;
	this.index = 0;
	this.count = keys.length;
};
haxe.ds._StringMap.StringMapIterator.__name__ = ["haxe","ds","_StringMap","StringMapIterator"];
haxe.ds._StringMap.StringMapIterator.prototype.map = null;
haxe.ds._StringMap.StringMapIterator.prototype.keys = null;
haxe.ds._StringMap.StringMapIterator.prototype.index = null;
haxe.ds._StringMap.StringMapIterator.prototype.count = null;
haxe.ds._StringMap.StringMapIterator.prototype.hasNext = function() {
	return this.index < this.count;
};
haxe.ds._StringMap.StringMapIterator.prototype.next = function() {
	return this.map.get(this.keys[this.index++]);
};
haxe.ds._StringMap.StringMapIterator.prototype.__class__ = haxe.ds._StringMap.StringMapIterator;
if(typeof js=='undefined') { var js = {}; };
if(!js._Boot) { js._Boot = {}; };
js._Boot.HaxeError = function(val) {
	Error.call(this);
	this.val = val;
	this.message = String(val);
	if(Error.captureStackTrace) Error.captureStackTrace(this,js._Boot.HaxeError);
};
js._Boot.HaxeError.__name__ = ["js","_Boot","HaxeError"];
js._Boot.HaxeError.__super__ = Error;
for(var k in Error.prototype ) js._Boot.HaxeError.prototype[k] = Error.prototype[k];
js._Boot.HaxeError.prototype.val = null;
js._Boot.HaxeError.prototype.__class__ = js._Boot.HaxeError;
js.Browser = function() { };
js.Browser.__name__ = ["js","Browser"];
js.Browser.window = null;
js.Browser.document = null;
js.Browser.location = null;
js.Browser.navigator = null;
js.Browser.console = null;
js.Browser.supported = null;
js.Browser.getLocalStorage = function() {
	try {
		var s = window.localStorage;
		s.getItem("");
		return s;
	} catch( e ) {
		if (e instanceof js._Boot.HaxeError) e = e.val;
		return null;
	}
};
js.Browser.prototype.__class__ = js.Browser;
commonTools.LocalStorage.DEFAULT_PREFIX = "ollie_settings_";
;
commonTools.TimeoutInvoker.TIMEOUT_GROUPS = new _hcmn_.haxe_ds_StringMap();
;
commonTools.CanvasCorrector.DEFAULT_CANVAS_PREFIX = "skgl_";
;
haxe.ds.ObjectMap.count = 0;
;
return {
  exports:commonTools
};
});
