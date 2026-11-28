define("popupsApi",["componentmodelComponentApi","gameLayoutApi","clientkernelEventbusApi"],
function (componentmodelComponentApi,gameLayoutApi,clientkernelEventbusApi) { "use strict";
function $iterator(o) { if( o instanceof Array ) return function() { return { cur : 0, arr : o, hasNext : function() {return this.cur < this.arr.length;}, next : function() {return this.arr[this.cur++];}}; }; return typeof(o.iterator) == 'function' ? $bind(o,o.iterator) : o.iterator; };;
var $fid = 0;
function $bind(o,m) { if( m == null ) return null; if( m.__id__ == null ) m.__id__ = $fid++; var f; if( o.hx__closures__ == null ) o.hx__closures__ = {}; else f = o.hx__closures__[m.__id__]; if( f == null ) { f = function(){ return f.method.apply(f.scope, arguments); }; f.scope = o; f.method = m; o.hx__closures__[m.__id__] = f; } return f; };
var $_;
var $estr = function() { return _hcmn_.js_Boot.__string_rec(this,''); };
if(typeof popupsApi=='undefined') { var popupsApi = {}; };
popupsApi.PopupsDeclaration = function() { };
popupsApi.PopupsDeclaration = ck_implements(popupsApi.PopupsDeclaration,componentmodelComponentApi.IComponentDeclaration);
popupsApi.PopupsDeclaration.__interfaces__ = [componentmodelComponentApi.IComponentDeclaration];
popupsApi.PopupsDeclaration.__name__ = ["popupsApi","PopupsDeclaration"];
popupsApi.PopupsDeclaration.prototype.getChildComponents = function() {
	return null;
};
popupsApi.PopupsDeclaration.prototype.getReferredComponents = function() {
	return null;
};
popupsApi.PopupsDeclaration.prototype.getImplementedPorts = function() {
	return [popupsApi.IPopupsImplementationPort];
};
popupsApi.PopupsDeclaration.prototype.getUsedPorts = function() {
	return [popupsApi.IPopupsPort,gameLayoutApi.IGameLayoutPort];
};
popupsApi.PopupsDeclaration.prototype.__class__ = popupsApi.PopupsDeclaration;

popupsApi.IPopupsImplementationPort = function() {}
popupsApi.IPopupsImplementationPort.prototype = {

	getShowAwardCap: function () { return {arguments:[], returns:"*"};},
	getShowFreeSpinIntro: function () { return {arguments:[], returns:"*"};},
	getShowFreeSpinOutro: function () { return {arguments:[], returns:"*"};},
	getHide: function () { return {arguments:[], returns:"*"};},
	onShowAwardCap: function (callback) { return {arguments:["*"], returns:"*"};},
	onShowRetriger: function (callback) { return {arguments:["*"], returns:"*"};},
	onShowFreeSpinIntro: function (callback) { return {arguments:["*"], returns:"*"};},
	onShowPressButtonScreen: function (callback) { return {arguments:["*"], returns:"*"};},
	onShowFreeSpinOutro: function (callback) { return {arguments:["*"], returns:"*"};},
	onHide: function (callback) { return {arguments:["*"], returns:"*"};},
	popupShown: function () { return {arguments:[], returns:"void"};},
	popupHidden: function () { return {arguments:[], returns:"void"};}
};

popupsApi.IPopupsPort = function() {}
popupsApi.IPopupsPort.prototype = {

	showAwardCap: function (maxValue,isFreeSpinsEnded,isBonusEnded,callback) { return {arguments:["string","boolean","boolean","*"], returns:"*"};},
	showFreeSpinIntro: function (freeSpinsAwarded) { return {arguments:["number"], returns:"*"};},
	showPressButtonScreen: function (buttonCallback,text) { return {arguments:["*",{type:"*",opt:true}], returns:"*"};},
	showFreeSpinOutro: function (winAmount) { return {arguments:["string"], returns:"*"};},
	showRetrigger: function (freespinsTotal,freeSpinsAdded,isMaxAwarded) { return {arguments:["number","number","boolean"], returns:"*"};},
	hide: function () { return {arguments:[], returns:"*"};}
};
popupsApi.PopupsPort = function(bus) {
	this.shownTopic = new clientkernelEventbusApi.Topic("popups:shown");
	this.hiddenTopic = new clientkernelEventbusApi.Topic("popups:hidden");
	this.hideTopic = new clientkernelEventbusApi.Topic("popups:hide");
	this.showFreeSpinOutroTopic = new clientkernelEventbusApi.Topic("popups:showFreeSpinOutro");
	this.showPressButtonScreenTopic = new clientkernelEventbusApi.Topic("popups:showPressButton");
	this.showFreeSpinIntroTopic = new clientkernelEventbusApi.Topic("popups:showFreeSpinIntro");
	this.showRetriggerTopic = new clientkernelEventbusApi.Topic("popups:showRetrigger");
	this.showAwardCapTopic = new clientkernelEventbusApi.Topic("popups:showAwardCap");
	this.showAwardCapTopic.connect(bus);
	this.showRetriggerTopic.connect(bus);
	this.showFreeSpinIntroTopic.connect(bus);
	this.showPressButtonScreenTopic.connect(bus);
	this.showFreeSpinOutroTopic.connect(bus);
	this.hideTopic.connect(bus);
	this.hiddenTopic.connect(bus);
	this.shownTopic.connect(bus);
};
popupsApi.PopupsPort = ck_implements(popupsApi.PopupsPort,popupsApi.IPopupsPort);
popupsApi.PopupsPort = ck_implements(popupsApi.PopupsPort,popupsApi.IPopupsImplementationPort);
popupsApi.PopupsPort.__interfaces__ = [popupsApi.IPopupsPort,popupsApi.IPopupsImplementationPort];
popupsApi.PopupsPort.__name__ = ["popupsApi","PopupsPort"];
popupsApi.PopupsPort.prototype.showAwardCapTopic = null;
popupsApi.PopupsPort.prototype.showRetriggerTopic = null;
popupsApi.PopupsPort.prototype.showFreeSpinIntroTopic = null;
popupsApi.PopupsPort.prototype.showPressButtonScreenTopic = null;
popupsApi.PopupsPort.prototype.showFreeSpinOutroTopic = null;
popupsApi.PopupsPort.prototype.hideTopic = null;
popupsApi.PopupsPort.prototype.hiddenTopic = null;
popupsApi.PopupsPort.prototype.shownTopic = null;
popupsApi.PopupsPort.prototype.getShowRetrigger = function() {
	return this.showRetriggerTopic;
};
popupsApi.PopupsPort.prototype.showRetrigger = function(freespinsTotal,freeSpinsAdded,isMaxAwarded) {
	var _g = this;
	return this.getPopupsShownPromize(function() {
		_g.showRetriggerTopic.publish(new popupsApi.RetriggerPayload(freespinsTotal,freeSpinsAdded,isMaxAwarded));
	});
};
popupsApi.PopupsPort.prototype.getShowFreeSpinIntro = function() {
	return this.showFreeSpinIntroTopic;
};
popupsApi.PopupsPort.prototype.showFreeSpinIntro = function(freeSpinsAwarded) {
	var _g = this;
	return this.getPopupsShownPromize(function() {
		_g.showFreeSpinIntroTopic.publish(freeSpinsAwarded);
	});
};
popupsApi.PopupsPort.prototype.popupShown = function() {
	this.shownTopic.publish(null);
};
popupsApi.PopupsPort.prototype.getShowPressButtonScreen = function() {
	return this.showPressButtonScreenTopic;
};
popupsApi.PopupsPort.prototype.showPressButtonScreen = function(buttonCallback,text) {
	var _g = this;
	return this.getPopupsShownPromize(function() {
		_g.showPressButtonScreenTopic.publish(new popupsApi.ButtonScreenPayload(buttonCallback,text));
	});
};
popupsApi.PopupsPort.prototype.getShowFreeSpinOutro = function() {
	return this.showFreeSpinOutroTopic;
};
popupsApi.PopupsPort.prototype.showFreeSpinOutro = function(winAmount) {
	var _g = this;
	return this.getPopupsShownPromize(function() {
		_g.showFreeSpinOutroTopic.publish(winAmount);
	});
};
popupsApi.PopupsPort.prototype.popupHidden = function() {
	this.hiddenTopic.publish(null);
};
popupsApi.PopupsPort.prototype.getShowAwardCap = function() {
	return this.showAwardCapTopic;
};
popupsApi.PopupsPort.prototype.showAwardCap = function(maxValue,isFreeSpinsEnded,isBonusEnded,callback) {
	var _g = this;
	return this.getPopupsShownPromize(function() {
		_g.showAwardCapTopic.publish(new popupsApi.AwardCapPayload(maxValue,isFreeSpinsEnded,isBonusEnded,callback));
	});
};
popupsApi.PopupsPort.prototype.getHide = function() {
	return this.hideTopic;
};
popupsApi.PopupsPort.prototype.hide = function() {
	var _g = this;
	var p = new Promise(function(r,d) {
		var subscription = null;
		subscription = _g.hiddenTopic.subscribe(function(e) {
			subscription.unsubscribe();
			r(null);
		});
		_g.hideTopic.publish(null);
	});
	return p;
};
popupsApi.PopupsPort.prototype.onShowAwardCap = function(callback) {
	return this.showAwardCapTopic.subscribe(callback);
};
popupsApi.PopupsPort.prototype.onShowRetriger = function(callback) {
	return this.showRetriggerTopic.subscribe(callback);
};
popupsApi.PopupsPort.prototype.onShowFreeSpinIntro = function(callback) {
	return this.showFreeSpinIntroTopic.subscribe(callback);
};
popupsApi.PopupsPort.prototype.onShowPressButtonScreen = function(callback) {
	return this.showPressButtonScreenTopic.subscribe(callback);
};
popupsApi.PopupsPort.prototype.onShowFreeSpinOutro = function(callback) {
	return this.showFreeSpinOutroTopic.subscribe(callback);
};
popupsApi.PopupsPort.prototype.onHide = function(callback) {
	return this.hideTopic.subscribe(callback);
};
popupsApi.PopupsPort.prototype.getPopupsShownPromize = function(popupShower) {
	var _g = this;
	var p = new Promise(function(r,d) {
		var subscription = null;
		subscription = _g.shownTopic.subscribe(function(e) {
			subscription.unsubscribe();
			r(null);
		});
		popupShower();
	});
	return p;
};
popupsApi.PopupsPort.prototype.__class__ = popupsApi.PopupsPort;
popupsApi.PopupsPortFactory = function() {
};
popupsApi.PopupsPortFactory = ck_implements(popupsApi.PopupsPortFactory,componentmodelComponentApi.IPortFactory);
popupsApi.PopupsPortFactory.__interfaces__ = [componentmodelComponentApi.IPortFactory];
popupsApi.PopupsPortFactory.__name__ = ["popupsApi","PopupsPortFactory"];
popupsApi.PopupsPortFactory.prototype.provide = function(channel) {
	return new popupsApi.PopupsPort(channel);
};
popupsApi.PopupsPortFactory.prototype["use"] = function(channel) {
	return new popupsApi.PopupsPort(channel);
};
popupsApi.PopupsPortFactory.prototype.__class__ = popupsApi.PopupsPortFactory;
popupsApi.AwardCapPayload = function(maxValue,isFreeSpinsEnded,isBonusEnded,callback) {
	this.maxValue = maxValue;
	this.isFreeSpinsEnded = isFreeSpinsEnded;
	this.isBonusEnded = isBonusEnded;
	this.callback = callback;
};
popupsApi.AwardCapPayload.__name__ = ["popupsApi","AwardCapPayload"];
popupsApi.AwardCapPayload.prototype.maxValue = null;
popupsApi.AwardCapPayload.prototype.isFreeSpinsEnded = null;
popupsApi.AwardCapPayload.prototype.isBonusEnded = null;
popupsApi.AwardCapPayload.prototype.callback = null;
popupsApi.AwardCapPayload.prototype.__class__ = popupsApi.AwardCapPayload;
popupsApi.ButtonScreenPayload = function(callback,text) {
	this.callback = callback;
	this.text = text;
};
popupsApi.ButtonScreenPayload.__name__ = ["popupsApi","ButtonScreenPayload"];
popupsApi.ButtonScreenPayload.prototype.callback = null;
popupsApi.ButtonScreenPayload.prototype.text = null;
popupsApi.ButtonScreenPayload.prototype.__class__ = popupsApi.ButtonScreenPayload;
popupsApi.PopupPayload = function(title,content) {
	this.content = content;
	this.title = title;
};
popupsApi.PopupPayload.__name__ = ["popupsApi","PopupPayload"];
popupsApi.PopupPayload.prototype.content = null;
popupsApi.PopupPayload.prototype.title = null;
popupsApi.PopupPayload.prototype.__class__ = popupsApi.PopupPayload;
popupsApi.RetriggerPayload = function(freespinsTotal,freeSpinsAdded,isMaxAwarded) {
	this.freespinsTotal = freespinsTotal;
	this.freeSpinsAdded = freeSpinsAdded;
	this.isMaxAwarded = isMaxAwarded;
};
popupsApi.RetriggerPayload.__name__ = ["popupsApi","RetriggerPayload"];
popupsApi.RetriggerPayload.prototype.freespinsTotal = null;
popupsApi.RetriggerPayload.prototype.freeSpinsAdded = null;
popupsApi.RetriggerPayload.prototype.isMaxAwarded = null;
popupsApi.RetriggerPayload.prototype.__class__ = popupsApi.RetriggerPayload;
if(typeof haxe=='undefined') { var haxe = {}; };

haxe.IMap = function() {}
haxe.IMap.prototype = {

};
return {
  exports:popupsApi
};
});
