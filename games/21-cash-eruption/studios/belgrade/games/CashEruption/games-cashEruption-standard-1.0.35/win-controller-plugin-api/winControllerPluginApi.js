define("winControllerPluginApi",["componentmodelComponentApi","slotModelApi","commonTools","clientkernelEventbusApi"],
function (componentmodelComponentApi,slotModelApi,commonTools,clientkernelEventbusApi) { "use strict";
function $iterator(o) { if( o instanceof Array ) return function() { return { cur : 0, arr : o, hasNext : function() {return this.cur < this.arr.length;}, next : function() {return this.arr[this.cur++];}}; }; return typeof(o.iterator) == 'function' ? $bind(o,o.iterator) : o.iterator; };;
var $fid = 0;
function $bind(o,m) { if( m == null ) return null; if( m.__id__ == null ) m.__id__ = $fid++; var f; if( o.hx__closures__ == null ) o.hx__closures__ = {}; else f = o.hx__closures__[m.__id__]; if( f == null ) { f = function(){ return f.method.apply(f.scope, arguments); }; f.scope = o; f.method = m; o.hx__closures__[m.__id__] = f; } return f; };
var $_;
var $estr = function() { return _hcmn_.js_Boot.__string_rec(this,''); };
if(typeof winControllerPluginApi=='undefined') { var winControllerPluginApi = {}; };
winControllerPluginApi.WinPresentationOutcomeConfigurator = function(outcome) {
	this.outcome = outcome;
	this.customField = outcome.customField;
	this.prepareCustomField();
};
winControllerPluginApi.WinPresentationOutcomeConfigurator.__name__ = ["winControllerPluginApi","WinPresentationOutcomeConfigurator"];
winControllerPluginApi.WinPresentationOutcomeConfigurator.prototype.outcome = null;
winControllerPluginApi.WinPresentationOutcomeConfigurator.prototype.customField = null;
winControllerPluginApi.WinPresentationOutcomeConfigurator.prototype.prepareCustomField = function() {
	if(this.customField == null) {
		this.customField = { freezeScatterAnimation : false, isSecondCycle : false, showWinFrames : true, showDetailWin : true, showAdditionalAnimations : true, animateBigSymbol : false, bonusLinesList : []};
		this.outcome.customField = this.customField;
	} else {
		this.customField.freezeScatterAnimation = commonTools.BoolExtension.getOrDefault(this.customField.freezeScatterAnimation,false);
		this.customField.isSecondCycle = commonTools.BoolExtension.getOrDefault(this.customField.isSecondCycle,false);
		this.customField.showWinFrames = commonTools.BoolExtension.getOrDefault(this.customField.showWinFrames,true);
		this.customField.showDetailWin = commonTools.BoolExtension.getOrDefault(this.customField.showDetailWin,true);
		this.customField.showAdditionalAnimations = commonTools.BoolExtension.getOrDefault(this.customField.showAdditionalAnimations,true);
		this.customField.animateBigSymbol = commonTools.BoolExtension.getOrDefault(this.customField.animateBigSymbol,false);
		if(this.customField.bonusLinesList != null) this.customField.bonusLinesList = this.customField.bonusLinesList; else this.customField.bonusLinesList = [];
	}
};
winControllerPluginApi.WinPresentationOutcomeConfigurator.prototype.getCustomField = function() {
	return this.customField;
};
winControllerPluginApi.WinPresentationOutcomeConfigurator.prototype.showWinFrames = function(value) {
	if(value == null) value = true;
	this.customField.showWinFrames = value;
	return this.outcome;
};
winControllerPluginApi.WinPresentationOutcomeConfigurator.prototype.showDetailWin = function(value) {
	if(value == null) value = true;
	this.customField.showDetailWin = value;
	return this.outcome;
};
winControllerPluginApi.WinPresentationOutcomeConfigurator.prototype.showAdditionalAnimations = function(value) {
	if(value == null) value = true;
	this.customField.showAdditionalAnimations = value;
	return this.outcome;
};
winControllerPluginApi.WinPresentationOutcomeConfigurator.prototype.freezeScatterAnimation = function(value) {
	if(value == null) value = true;
	this.customField.freezeScatterAnimation = value;
	return this.outcome;
};
winControllerPluginApi.WinPresentationOutcomeConfigurator.prototype.freezeAnimation = function(value) {
	if(value == null) value = true;
	return this.outcome;
};
winControllerPluginApi.WinPresentationOutcomeConfigurator.prototype.secondCycle = function(value) {
	if(value == null) value = true;
	this.customField.isSecondCycle = value;
	return this.outcome;
};
winControllerPluginApi.WinPresentationOutcomeConfigurator["with"] = function(outcome) {
	return winControllerPluginApi.WinPresentationOutcomeConfigurator.getWinPresentatioConfigurator(outcome);
};
winControllerPluginApi.WinPresentationOutcomeConfigurator.getWinPresentatioConfigurator = function(outcome) {
	return new winControllerPluginApi.WinPresentationOutcomeConfigurator(outcome);
};
winControllerPluginApi.WinPresentationOutcomeConfigurator.getWinPresentationCustomField = function(outcome) {
	return winControllerPluginApi.WinPresentationOutcomeConfigurator.getWinPresentatioConfigurator(outcome).getCustomField();
};
winControllerPluginApi.WinPresentationOutcomeConfigurator.prototype.__class__ = winControllerPluginApi.WinPresentationOutcomeConfigurator;
winControllerPluginApi.WinControllerPluginDeclaration = function() { };
winControllerPluginApi.WinControllerPluginDeclaration = ck_implements(winControllerPluginApi.WinControllerPluginDeclaration,componentmodelComponentApi.IComponentDeclaration);
winControllerPluginApi.WinControllerPluginDeclaration.__interfaces__ = [componentmodelComponentApi.IComponentDeclaration];
winControllerPluginApi.WinControllerPluginDeclaration.__name__ = ["winControllerPluginApi","WinControllerPluginDeclaration"];
winControllerPluginApi.WinControllerPluginDeclaration.prototype.getChildComponents = function() {
	return null;
};
winControllerPluginApi.WinControllerPluginDeclaration.prototype.getReferredComponents = function() {
	return null;
};
winControllerPluginApi.WinControllerPluginDeclaration.prototype.getImplementedPorts = function() {
	return [winControllerPluginApi.IWinControllerPluginImplementationPort];
};
winControllerPluginApi.WinControllerPluginDeclaration.prototype.getUsedPorts = function() {
	return [winControllerPluginApi.IWinControllerPluginPort];
};
winControllerPluginApi.WinControllerPluginDeclaration.prototype.__class__ = winControllerPluginApi.WinControllerPluginDeclaration;

winControllerPluginApi.IWinControllerPluginImplementationPort = function() {}
winControllerPluginApi.IWinControllerPluginImplementationPort.prototype = {

	ready: function () { return {arguments:[], returns:"void"};},
	onSkipFirstCycle: function (handler) { return {arguments:["*"], returns:"*"};},
	onPlayIdleAnimations: function (handler) { return {arguments:["*"], returns:"*"};},
	onHideIdleAnimations: function (handler) { return {arguments:["*"], returns:"*"};},
	onExpandWilds: function (handler) { return {arguments:["*"], returns:"*"};},
	onExpandWildsForShadow: function (handler) { return {arguments:["*"], returns:"*"};},
	wildsExpanded: function () { return {arguments:[], returns:"void"};},
	onFireballLabelsUpdate: function (handler) { return {arguments:["*"], returns:"*"};},
	onPlayBigSymbol: function (handler) { return {arguments:["*"], returns:"*"};},
	onSetBigFireballLabel: function (handler) { return {arguments:["*"], returns:"*"};},
	onRemoveExpandWildsForShadow: function () { return {arguments:[], returns:"*"};},
	onStopAnimation: function () { return {arguments:[], returns:"*"};},
	onPlayAnimation: function () { return {arguments:[], returns:"*"};}
};

winControllerPluginApi.IWinControllerPluginPort = function() {}
winControllerPluginApi.IWinControllerPluginPort.prototype = {

	onWinDispose: function (handler) { return {arguments:["*"], returns:"void"};},
	skipFirstCycle: function () { return {arguments:[], returns:"void"};},
	onReady: function (handler) { return {arguments:["*"], returns:"*"};},
	playIdleAnimations: function (reelPicture) { return {arguments:["array"], returns:"void"};},
	hideIdleAnimations: function () { return {arguments:[], returns:"void"};},
	updateFireballLabels: function (labelsConfig) { return {arguments:["array"], returns:"void"};},
	expandWilds: function (payload) { return {arguments:["*"], returns:"*"};},
	playBigSymbol: function (symbol) { return {arguments:["string"], returns:"void"};},
	setBigFireballLabel: function (payload) { return {arguments:["*"], returns:"void"};},
	onRemoveExpandWildsForShadow: function () { return {arguments:[], returns:"*"};},
	onStopAnimation: function () { return {arguments:[], returns:"*"};},
	onPlayAnimation: function () { return {arguments:[], returns:"*"};}
};
winControllerPluginApi.WinControllerPluginPort = function(bus) {
	this.playAnimation = new clientkernelEventbusApi.Topic("WinControllerPlugin:playAnimation");
	this.stopAnimation = new clientkernelEventbusApi.Topic("WinControllerPlugin:stopAnimation");
	this.removeExpandWildsForShadow = new clientkernelEventbusApi.Topic("WinControllerPlugin:clearExpandWildsForShadow");
	this.setBigFireballLabelTopic = new clientkernelEventbusApi.Topic("WinControllerPlugin:setBigFireballLabel");
	this.updateFireballLabelsTopic = new clientkernelEventbusApi.Topic("wincontroller:updateFireballLabels");
	this.dispose = new clientkernelEventbusApi.Topic("wincontroller:dispose");
	this.readyTopic = new clientkernelEventbusApi.Topic("wincontroller:onReady");
	this.playBigSymbolTopic = new clientkernelEventbusApi.Topic("WinControllerPlugin:playBigSymbol");
	this.wildsExpandedTopic = new clientkernelEventbusApi.Topic("WinControllerPlugin:wildsExpanded");
	this.expandWildsTopic = new clientkernelEventbusApi.Topic("WinControllerPlugin:expandWilds");
	this.hideIdleTopic = new clientkernelEventbusApi.Topic("WinControllerPlugin:hideIdle");
	this.playIdleTopic = new clientkernelEventbusApi.Topic("WinControllerPlugin:playIdle");
	this.skipFirstCycleTopic = new clientkernelEventbusApi.Topic("WinControllerPlugin:skipFirstCycle");
	this.dispose.connect(bus);
	this.skipFirstCycleTopic.connect(bus);
	this.readyTopic.connect(bus);
	this.playIdleTopic.connect(bus);
	this.hideIdleTopic.connect(bus);
	this.expandWildsTopic.connect(bus);
	this.wildsExpandedTopic.connect(bus);
	this.playBigSymbolTopic.connect(bus);
	this.updateFireballLabelsTopic.connect(bus);
	this.setBigFireballLabelTopic.connect(bus);
	this.removeExpandWildsForShadow.connect(bus);
	this.stopAnimation.connect(bus);
	this.playAnimation.connect(bus);
};
winControllerPluginApi.WinControllerPluginPort = ck_implements(winControllerPluginApi.WinControllerPluginPort,winControllerPluginApi.IWinControllerPluginPort);
winControllerPluginApi.WinControllerPluginPort = ck_implements(winControllerPluginApi.WinControllerPluginPort,winControllerPluginApi.IWinControllerPluginImplementationPort);
winControllerPluginApi.WinControllerPluginPort.__interfaces__ = [winControllerPluginApi.IWinControllerPluginPort,winControllerPluginApi.IWinControllerPluginImplementationPort];
winControllerPluginApi.WinControllerPluginPort.__name__ = ["winControllerPluginApi","WinControllerPluginPort"];
winControllerPluginApi.WinControllerPluginPort.prototype.skipFirstCycleTopic = null;
winControllerPluginApi.WinControllerPluginPort.prototype.playIdleTopic = null;
winControllerPluginApi.WinControllerPluginPort.prototype.hideIdleTopic = null;
winControllerPluginApi.WinControllerPluginPort.prototype.expandWildsTopic = null;
winControllerPluginApi.WinControllerPluginPort.prototype.wildsExpandedTopic = null;
winControllerPluginApi.WinControllerPluginPort.prototype.playBigSymbolTopic = null;
winControllerPluginApi.WinControllerPluginPort.prototype.readyTopic = null;
winControllerPluginApi.WinControllerPluginPort.prototype.dispose = null;
winControllerPluginApi.WinControllerPluginPort.prototype.updateFireballLabelsTopic = null;
winControllerPluginApi.WinControllerPluginPort.prototype.setBigFireballLabelTopic = null;
winControllerPluginApi.WinControllerPluginPort.prototype.removeExpandWildsForShadow = null;
winControllerPluginApi.WinControllerPluginPort.prototype.stopAnimation = null;
winControllerPluginApi.WinControllerPluginPort.prototype.playAnimation = null;
winControllerPluginApi.WinControllerPluginPort.prototype.skipFirstCycle = function() {
	this.skipFirstCycleTopic.publish(null);
};
winControllerPluginApi.WinControllerPluginPort.prototype.playIdleAnimations = function(reelPicture) {
	this.playIdleTopic.publish(reelPicture);
};
winControllerPluginApi.WinControllerPluginPort.prototype.hideIdleAnimations = function() {
	this.hideIdleTopic.publish(null);
};
winControllerPluginApi.WinControllerPluginPort.prototype.ready = function() {
	this.readyTopic.publish(null);
};
winControllerPluginApi.WinControllerPluginPort.prototype.updateFireballLabels = function(labelsConfig) {
	this.updateFireballLabelsTopic.publish(labelsConfig);
};
winControllerPluginApi.WinControllerPluginPort.prototype.expandWilds = function(payload) {
	var _g = this;
	this.expandWildsTopic.publish(payload);
	var promise = new Promise(function(resolve,reject) {
		var subscription = null;
		subscription = _g.wildsExpandedTopic.subscribe(function(e) {
			subscription.unsubscribe();
			resolve(null);
		});
	});
	return promise;
};
winControllerPluginApi.WinControllerPluginPort.prototype.onWinDispose = function(handler) {
	var s = null;
	s = this.dispose.subscribe(function(e) {
		s.unsubscribe();
		handler();
	});
};
winControllerPluginApi.WinControllerPluginPort.prototype.onReady = function(handler) {
	return this.readyTopic.subscribe(function(e) {
		handler();
	});
};
winControllerPluginApi.WinControllerPluginPort.prototype.onFireballLabelsUpdate = function(handler) {
	return this.updateFireballLabelsTopic.subscribe(function(e) {
		handler(e.getPayload());
	});
};
winControllerPluginApi.WinControllerPluginPort.prototype.onSkipFirstCycle = function(handler) {
	return this.skipFirstCycleTopic.subscribe(function(e) {
		handler();
	});
};
winControllerPluginApi.WinControllerPluginPort.prototype.onPlayIdleAnimations = function(handler) {
	return this.playIdleTopic.subscribe(function(e) {
		handler(e.getPayload());
	});
};
winControllerPluginApi.WinControllerPluginPort.prototype.onHideIdleAnimations = function(handler) {
	return this.hideIdleTopic.subscribe(function(e) {
		handler();
	});
};
winControllerPluginApi.WinControllerPluginPort.prototype.onExpandWilds = function(handler) {
	return this.expandWildsTopic.subscribe(function(e) {
		handler(e.getPayload());
	});
};
winControllerPluginApi.WinControllerPluginPort.prototype.onExpandWildsForShadow = function(handler) {
	return this.expandWildsTopic.subscribe(function(e) {
		handler(e.getPayload());
	});
};
winControllerPluginApi.WinControllerPluginPort.prototype.wildsExpanded = function() {
	this.wildsExpandedTopic.publish(null);
};
winControllerPluginApi.WinControllerPluginPort.prototype.playBigSymbol = function(symbol) {
	this.playBigSymbolTopic.publish(symbol);
};
winControllerPluginApi.WinControllerPluginPort.prototype.onPlayBigSymbol = function(handler) {
	return this.playBigSymbolTopic.subscribe(function(e) {
		handler(e.getPayload());
	});
};
winControllerPluginApi.WinControllerPluginPort.prototype.setBigFireballLabel = function(payload) {
	this.setBigFireballLabelTopic.publish(payload);
};
winControllerPluginApi.WinControllerPluginPort.prototype.onSetBigFireballLabel = function(handler) {
	return this.setBigFireballLabelTopic.subscribe(function(e) {
		handler(e.getPayload());
	});
};
winControllerPluginApi.WinControllerPluginPort.prototype.onRemoveExpandWildsForShadow = function() {
	return this.removeExpandWildsForShadow;
};
winControllerPluginApi.WinControllerPluginPort.prototype.onStopAnimation = function() {
	return this.stopAnimation;
};
winControllerPluginApi.WinControllerPluginPort.prototype.onPlayAnimation = function() {
	return this.playAnimation;
};
winControllerPluginApi.WinControllerPluginPort.prototype.__class__ = winControllerPluginApi.WinControllerPluginPort;
winControllerPluginApi.WinControllerPluginPortFactory = function() {
};
winControllerPluginApi.WinControllerPluginPortFactory = ck_implements(winControllerPluginApi.WinControllerPluginPortFactory,componentmodelComponentApi.IPortFactory);
winControllerPluginApi.WinControllerPluginPortFactory.__interfaces__ = [componentmodelComponentApi.IPortFactory];
winControllerPluginApi.WinControllerPluginPortFactory.__name__ = ["winControllerPluginApi","WinControllerPluginPortFactory"];
winControllerPluginApi.WinControllerPluginPortFactory.prototype.provide = function(channel) {
	return new winControllerPluginApi.WinControllerPluginPort(channel);
};
winControllerPluginApi.WinControllerPluginPortFactory.prototype["use"] = function(channel) {
	return new winControllerPluginApi.WinControllerPluginPort(channel);
};
winControllerPluginApi.WinControllerPluginPortFactory.prototype.__class__ = winControllerPluginApi.WinControllerPluginPortFactory;
winControllerPluginApi.ExpandWildsPayload = function(path,skipIntro) {
	if(skipIntro == null) skipIntro = false;
	this.path = path;
	this.skipIntro = skipIntro;
};
winControllerPluginApi.ExpandWildsPayload.__name__ = ["winControllerPluginApi","ExpandWildsPayload"];
winControllerPluginApi.ExpandWildsPayload.prototype.path = null;
winControllerPluginApi.ExpandWildsPayload.prototype.skipIntro = null;
winControllerPluginApi.ExpandWildsPayload.prototype.__class__ = winControllerPluginApi.ExpandWildsPayload;
if(typeof haxe=='undefined') { var haxe = {}; };

haxe.IMap = function() {}
haxe.IMap.prototype = {

};
return {
  exports:winControllerPluginApi
};
});
