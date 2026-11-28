define("animationPort",["componentmodelComponentApi","clientkernelEventbusApi"],
function (componentmodelComponentApi,clientkernelEventbusApi) { "use strict";
function $iterator(o) { if( o instanceof Array ) return function() { return { cur : 0, arr : o, hasNext : function() {return this.cur < this.arr.length;}, next : function() {return this.arr[this.cur++];}}; }; return typeof(o.iterator) == 'function' ? $bind(o,o.iterator) : o.iterator; };;
var $fid = 0;
function $bind(o,m) { if( m == null ) return null; if( m.__id__ == null ) m.__id__ = $fid++; var f; if( o.hx__closures__ == null ) o.hx__closures__ = {}; else f = o.hx__closures__[m.__id__]; if( f == null ) { f = function(){ return f.method.apply(f.scope, arguments); }; f.scope = o; f.method = m; o.hx__closures__[m.__id__] = f; } return f; };
var $_;
var $estr = function() { return _hcmn_.js_Boot.__string_rec(this,''); };
if(typeof animationPort=='undefined') { var animationPort = {}; };
animationPort.Action = { __ename__ : ["animationPort","Action"], __constructs__ : ["SHOW","HIDE","ADDITIONAL"] };
animationPort.Action.SHOW = ["SHOW",0];
animationPort.Action.SHOW.toString = $estr;
animationPort.Action.SHOW.__enum__ = animationPort.Action;
animationPort.Action.ADDITIONAL = ["ADDITIONAL",2];
animationPort.Action.ADDITIONAL.toString = $estr;
animationPort.Action.ADDITIONAL.__enum__ = animationPort.Action;
animationPort.Action.HIDE = ["HIDE",1];
animationPort.Action.HIDE.toString = $estr;
animationPort.Action.HIDE.__enum__ = animationPort.Action;
animationPort.AnimationComponent = { __ename__ : ["animationPort","AnimationComponent"], __constructs__ : ["ASPECT_FRAME","REEL_BACKGROUND","REEL_FRAMES_CONTAINER","LOGO","TREASURES_BAR","FLYING_FIREBALLS","BONUS_PANELS","FREE_SPIN_PANEL","FREE_SPIN_INFO_PANEL","NONE","PROMOBANNER_HOLDER"] };
animationPort.AnimationComponent.REEL_BACKGROUND = ["REEL_BACKGROUND",1];
animationPort.AnimationComponent.REEL_BACKGROUND.toString = $estr;
animationPort.AnimationComponent.REEL_BACKGROUND.__enum__ = animationPort.AnimationComponent;
animationPort.AnimationComponent.BONUS_PANELS = ["BONUS_PANELS",6];
animationPort.AnimationComponent.BONUS_PANELS.toString = $estr;
animationPort.AnimationComponent.BONUS_PANELS.__enum__ = animationPort.AnimationComponent;
animationPort.AnimationComponent.NONE = ["NONE",9];
animationPort.AnimationComponent.NONE.toString = $estr;
animationPort.AnimationComponent.NONE.__enum__ = animationPort.AnimationComponent;
animationPort.AnimationComponent.PROMOBANNER_HOLDER = ["PROMOBANNER_HOLDER",10];
animationPort.AnimationComponent.PROMOBANNER_HOLDER.toString = $estr;
animationPort.AnimationComponent.PROMOBANNER_HOLDER.__enum__ = animationPort.AnimationComponent;
animationPort.AnimationComponent.TREASURES_BAR = ["TREASURES_BAR",4];
animationPort.AnimationComponent.TREASURES_BAR.toString = $estr;
animationPort.AnimationComponent.TREASURES_BAR.__enum__ = animationPort.AnimationComponent;
animationPort.AnimationComponent.FREE_SPIN_PANEL = ["FREE_SPIN_PANEL",7];
animationPort.AnimationComponent.FREE_SPIN_PANEL.toString = $estr;
animationPort.AnimationComponent.FREE_SPIN_PANEL.__enum__ = animationPort.AnimationComponent;
animationPort.AnimationComponent.ASPECT_FRAME = ["ASPECT_FRAME",0];
animationPort.AnimationComponent.ASPECT_FRAME.toString = $estr;
animationPort.AnimationComponent.ASPECT_FRAME.__enum__ = animationPort.AnimationComponent;
animationPort.AnimationComponent.FREE_SPIN_INFO_PANEL = ["FREE_SPIN_INFO_PANEL",8];
animationPort.AnimationComponent.FREE_SPIN_INFO_PANEL.toString = $estr;
animationPort.AnimationComponent.FREE_SPIN_INFO_PANEL.__enum__ = animationPort.AnimationComponent;
animationPort.AnimationComponent.FLYING_FIREBALLS = ["FLYING_FIREBALLS",5];
animationPort.AnimationComponent.FLYING_FIREBALLS.toString = $estr;
animationPort.AnimationComponent.FLYING_FIREBALLS.__enum__ = animationPort.AnimationComponent;
animationPort.AnimationComponent.LOGO = ["LOGO",3];
animationPort.AnimationComponent.LOGO.toString = $estr;
animationPort.AnimationComponent.LOGO.__enum__ = animationPort.AnimationComponent;
animationPort.AnimationComponent.REEL_FRAMES_CONTAINER = ["REEL_FRAMES_CONTAINER",2];
animationPort.AnimationComponent.REEL_FRAMES_CONTAINER.toString = $estr;
animationPort.AnimationComponent.REEL_FRAMES_CONTAINER.__enum__ = animationPort.AnimationComponent;
animationPort.BonusPanelsState = { __ename__ : ["animationPort","BonusPanelsState"], __constructs__ : ["PRESS_START","RESPINS","COMPLETE"] };
animationPort.BonusPanelsState.COMPLETE = ["COMPLETE",2];
animationPort.BonusPanelsState.COMPLETE.toString = $estr;
animationPort.BonusPanelsState.COMPLETE.__enum__ = animationPort.BonusPanelsState;
animationPort.BonusPanelsState.RESPINS = ["RESPINS",1];
animationPort.BonusPanelsState.RESPINS.toString = $estr;
animationPort.BonusPanelsState.RESPINS.__enum__ = animationPort.BonusPanelsState;
animationPort.BonusPanelsState.PRESS_START = ["PRESS_START",0];
animationPort.BonusPanelsState.PRESS_START.toString = $estr;
animationPort.BonusPanelsState.PRESS_START.__enum__ = animationPort.BonusPanelsState;
animationPort.BonusSkin = { __ename__ : ["animationPort","BonusSkin"], __constructs__ : ["FREE_SPIN","BONUS_FROM_BASE_GAME","BONUS_FROM_FREE_SPIN","NONE"] };
animationPort.BonusSkin.BONUS_FROM_BASE_GAME = ["BONUS_FROM_BASE_GAME",1];
animationPort.BonusSkin.BONUS_FROM_BASE_GAME.toString = $estr;
animationPort.BonusSkin.BONUS_FROM_BASE_GAME.__enum__ = animationPort.BonusSkin;
animationPort.BonusSkin.FREE_SPIN = ["FREE_SPIN",0];
animationPort.BonusSkin.FREE_SPIN.toString = $estr;
animationPort.BonusSkin.FREE_SPIN.__enum__ = animationPort.BonusSkin;
animationPort.BonusSkin.NONE = ["NONE",3];
animationPort.BonusSkin.NONE.toString = $estr;
animationPort.BonusSkin.NONE.__enum__ = animationPort.BonusSkin;
animationPort.BonusSkin.BONUS_FROM_FREE_SPIN = ["BONUS_FROM_FREE_SPIN",2];
animationPort.BonusSkin.BONUS_FROM_FREE_SPIN.toString = $estr;
animationPort.BonusSkin.BONUS_FROM_FREE_SPIN.__enum__ = animationPort.BonusSkin;

animationPort.IAnimationPort = function() {}
animationPort.IAnimationPort.prototype = {

	getAnimationAction: function () { return {arguments:[], returns:"*"};},
	show: function (component,data) { return {arguments:["*",{type:"*",opt:true}], returns:"void"};},
	hide: function (component,data) { return {arguments:["*",{type:"*",opt:true}], returns:"void"};},
	additionalAction: function (component,data) { return {arguments:["*",{type:"*",opt:true}], returns:"void"};},
	updateFreeSpinWin: function (winAmount) { return {arguments:["string"], returns:"void"};},
	showFreeSpinsInfoPanel: function (specialSymbol) { return {arguments:["string"], returns:"void"};},
	hideFreeSpinsInfoPanel: function () { return {arguments:[], returns:"void"};},
	updateFreeSpinCounter: function (counter) { return {arguments:["string"], returns:"void"};},
	updateFreeSpinTotalBet: function (totalBet) { return {arguments:["string"], returns:"void"};},
	sendTreasuresBarValues: function (treasuresBarValues) { return {arguments:["array"], returns:"void"};},
	showReelFrame: function (skin) { return {arguments:["*"], returns:"void"};},
	showReelBackground: function (skin) { return {arguments:["*"], returns:"void"};},
	showFlyingFireballs: function (fireballPositions,grandTreasureWin,totalWin) { return {arguments:["array","number","number"], returns:"void"};},
	hideFlyingFireballs: function () { return {arguments:[], returns:"void"};},
	showBonusPanels: function () { return {arguments:[], returns:"void"};},
	hideBonusPanels: function () { return {arguments:[], returns:"void"};},
	showBonusPressStart: function (callback) { return {arguments:["*"], returns:"void"};},
	showBonusRespins: function (value) { return {arguments:["string"], returns:"void"};},
	showBonusComplete: function () { return {arguments:[], returns:"void"};},
	updateBonusCollectedCounter: function (value) { return {arguments:["string"], returns:"void"};},
	updateBonusRespinsCounter: function (value) { return {arguments:["string"], returns:"void"};}
};

animationPort.IAnimationImplementationPort = function() {}
animationPort.IAnimationImplementationPort.prototype = {

	getAnimationAction: function () { return {arguments:[], returns:"*"};}
};
animationPort.AnimationPort = function(instance,bus) {
	this.animationAction = new clientkernelEventbusApi.Topic("Animation:action");
	this.animationAction.connect(bus);
};
animationPort.AnimationPort = ck_implements(animationPort.AnimationPort,animationPort.IAnimationPort);
animationPort.AnimationPort = ck_implements(animationPort.AnimationPort,animationPort.IAnimationImplementationPort);
animationPort.AnimationPort.__interfaces__ = [animationPort.IAnimationPort,animationPort.IAnimationImplementationPort];
animationPort.AnimationPort.__name__ = ["animationPort","AnimationPort"];
animationPort.AnimationPort.prototype.animationAction = null;
animationPort.AnimationPort.prototype.getAnimationAction = function() {
	return this.animationAction;
};
animationPort.AnimationPort.prototype.show = function(component,data) {
	this.publishAction(new animationPort.AnimationAction(component,animationPort.Action.SHOW,data));
};
animationPort.AnimationPort.prototype.hide = function(component,data) {
	this.publishAction(new animationPort.AnimationAction(component,animationPort.Action.HIDE,data));
};
animationPort.AnimationPort.prototype.additionalAction = function(component,data) {
	this.publishAction(new animationPort.AnimationAction(component,animationPort.Action.ADDITIONAL,data));
};
animationPort.AnimationPort.prototype.publishAction = function(action) {
	this.getAnimationAction().publish(action);
};
animationPort.AnimationPort.prototype.updateFreeSpinWin = function(winAmount) {
	this.additionalAction(animationPort.AnimationComponent.FREE_SPIN_PANEL,{ winAmount : winAmount, counter : null, balance : null});
};
animationPort.AnimationPort.prototype.updateFreeSpinCounter = function(counter) {
	this.additionalAction(animationPort.AnimationComponent.FREE_SPIN_PANEL,{ winAmount : null, counter : counter, balance : null});
};
animationPort.AnimationPort.prototype.updateFreeSpinTotalBet = function(totalBet) {
	this.additionalAction(animationPort.AnimationComponent.FREE_SPIN_PANEL,{ winAmount : null, counter : null, totalBet : totalBet});
};
animationPort.AnimationPort.prototype.showFreeSpinsInfoPanel = function(specialSymbol) {
	this.show(animationPort.AnimationComponent.FREE_SPIN_INFO_PANEL);
	this.additionalAction(animationPort.AnimationComponent.FREE_SPIN_INFO_PANEL,specialSymbol);
};
animationPort.AnimationPort.prototype.hideFreeSpinsInfoPanel = function() {
	this.hide(animationPort.AnimationComponent.FREE_SPIN_INFO_PANEL);
};
animationPort.AnimationPort.prototype.showFlyingFireballs = function(fireballPositions,grandTreasureWin,totalWin) {
	this.show(animationPort.AnimationComponent.FLYING_FIREBALLS);
	var payload = { fireballPositions : fireballPositions, grandTreasureWin : grandTreasureWin, totalWin : totalWin};
	this.additionalAction(animationPort.AnimationComponent.FLYING_FIREBALLS,payload);
};
animationPort.AnimationPort.prototype.hideFlyingFireballs = function() {
	this.hide(animationPort.AnimationComponent.FLYING_FIREBALLS);
};
animationPort.AnimationPort.prototype.showBonusPanels = function() {
	this.show(animationPort.AnimationComponent.BONUS_PANELS);
};
animationPort.AnimationPort.prototype.hideBonusPanels = function() {
	this.hide(animationPort.AnimationComponent.BONUS_PANELS);
};
animationPort.AnimationPort.prototype.showBonusPressStart = function(callback) {
	this.show(animationPort.AnimationComponent.BONUS_PANELS);
	this.additionalAction(animationPort.AnimationComponent.BONUS_PANELS,{ state : animationPort.BonusPanelsState.PRESS_START, respinsCount : null, collectedCount : null, cb : callback});
};
animationPort.AnimationPort.prototype.showBonusRespins = function(value) {
	this.show(animationPort.AnimationComponent.BONUS_PANELS);
	this.additionalAction(animationPort.AnimationComponent.BONUS_PANELS,{ state : animationPort.BonusPanelsState.RESPINS, respinsCount : value, collectedCount : null, cb : null});
};
animationPort.AnimationPort.prototype.showBonusComplete = function() {
	this.show(animationPort.AnimationComponent.BONUS_PANELS);
	this.additionalAction(animationPort.AnimationComponent.BONUS_PANELS,{ state : animationPort.BonusPanelsState.COMPLETE, respinsCount : null, collectedCount : null, cb : null});
};
animationPort.AnimationPort.prototype.updateBonusCollectedCounter = function(value) {
	this.additionalAction(animationPort.AnimationComponent.BONUS_PANELS,{ state : null, respinsCount : null, collectedCount : value, cb : null});
};
animationPort.AnimationPort.prototype.updateBonusRespinsCounter = function(value) {
	this.additionalAction(animationPort.AnimationComponent.BONUS_PANELS,{ state : animationPort.BonusPanelsState.RESPINS, respinsCount : value, collectedCount : null, cb : null});
};
animationPort.AnimationPort.prototype.sendTreasuresBarValues = function(treasuresBarValues) {
	this.additionalAction(animationPort.AnimationComponent.TREASURES_BAR,treasuresBarValues);
};
animationPort.AnimationPort.prototype.showReelFrame = function(skin) {
	this.show(animationPort.AnimationComponent.REEL_FRAMES_CONTAINER,skin);
};
animationPort.AnimationPort.prototype.showReelBackground = function(skin) {
	this.show(animationPort.AnimationComponent.REEL_BACKGROUND,skin);
};
animationPort.AnimationPort.prototype.__class__ = animationPort.AnimationPort;
animationPort.AnimationPortFactory = function() {
};
animationPort.AnimationPortFactory = ck_implements(animationPort.AnimationPortFactory,componentmodelComponentApi.IComponentPortFactory);
animationPort.AnimationPortFactory.__interfaces__ = [componentmodelComponentApi.IComponentPortFactory];
animationPort.AnimationPortFactory.__name__ = ["animationPort","AnimationPortFactory"];
animationPort.AnimationPortFactory.prototype.provide = function(instance,channel) {
	return new animationPort.AnimationPort(instance,channel);
};
animationPort.AnimationPortFactory.prototype["use"] = function(instance,channel) {
	return new animationPort.AnimationPort(instance,channel);
};
animationPort.AnimationPortFactory.prototype.__class__ = animationPort.AnimationPortFactory;
animationPort.AnimationAction = function(animationComponent,action,data) {
	this.animationComponent = animationComponent;
	this.action = action;
	this.data = data;
};
animationPort.AnimationAction.__name__ = ["animationPort","AnimationAction"];
animationPort.AnimationAction.prototype.animationComponent = null;
animationPort.AnimationAction.prototype.action = null;
animationPort.AnimationAction.prototype.data = null;
animationPort.AnimationAction.prototype.__class__ = animationPort.AnimationAction;
if(typeof haxe=='undefined') { var haxe = {}; };

haxe.IMap = function() {}
haxe.IMap.prototype = {

};
return {
  exports:animationPort
};
});
