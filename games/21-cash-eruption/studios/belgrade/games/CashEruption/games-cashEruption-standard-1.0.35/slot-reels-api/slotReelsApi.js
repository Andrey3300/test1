define("reelsApi",["componentmodelComponentApi","slotModelApi","clientkernelEventbusApi","moneyApi"],
function (componentmodelComponentApi,slotModelApi,clientkernelEventbusApi,moneyApi) { "use strict";
function $iterator(o) { if( o instanceof Array ) return function() { return { cur : 0, arr : o, hasNext : function() {return this.cur < this.arr.length;}, next : function() {return this.arr[this.cur++];}}; }; return typeof(o.iterator) == 'function' ? $bind(o,o.iterator) : o.iterator; };;
var $fid = 0;
function $bind(o,m) { if( m == null ) return null; if( m.__id__ == null ) m.__id__ = $fid++; var f; if( o.hx__closures__ == null ) o.hx__closures__ = {}; else f = o.hx__closures__[m.__id__]; if( f == null ) { f = function(){ return f.method.apply(f.scope, arguments); }; f.scope = o; f.method = m; o.hx__closures__[m.__id__] = f; } return f; };
var $_;
var $estr = function() { return _hcmn_.js_Boot.__string_rec(this,''); };
if(typeof haxe=='undefined') { var haxe = {}; };

haxe.IMap = function() {}
haxe.IMap.prototype = {

};
if(typeof reelsApi=='undefined') { var reelsApi = {}; };
reelsApi.ReelsDeclaration = function() { };
reelsApi.ReelsDeclaration = ck_implements(reelsApi.ReelsDeclaration,componentmodelComponentApi.IComponentDeclaration);
reelsApi.ReelsDeclaration.__interfaces__ = [componentmodelComponentApi.IComponentDeclaration];
reelsApi.ReelsDeclaration.__name__ = ["reelsApi","ReelsDeclaration"];
reelsApi.ReelsDeclaration.prototype.getChildComponents = function() {
	return null;
};
reelsApi.ReelsDeclaration.prototype.getReferredComponents = function() {
	return null;
};
reelsApi.ReelsDeclaration.prototype.getImplementedPorts = function() {
	return [reelsApi.ICompositeReelsImplementationPort];
};
reelsApi.ReelsDeclaration.prototype.getUsedPorts = function() {
	return [slotModelApi.IInitializeGamePhasePort,slotModelApi.IOutcomePhasePort,slotModelApi.ISlotModelPort];
};
reelsApi.ReelsDeclaration.prototype.__class__ = reelsApi.ReelsDeclaration;

reelsApi.IReelsImplementationPort = function() {}
reelsApi.IReelsImplementationPort.prototype = {

	setReelPicture: function () { return {arguments:[], returns:"*"};},
	startSpin: function () { return {arguments:[], returns:"*"};},
	stopSpin: function () { return {arguments:[], returns:"*"};},
	setReelCellsVisibility: function () { return {arguments:[], returns:"*"};},
	show: function () { return {arguments:[], returns:"*"};},
	hide: function () { return {arguments:[], returns:"*"};},
	onSpinStopped: function () { return {arguments:[], returns:"*"};},
	onReelStopped: function () { return {arguments:[], returns:"*"};},
	onStartSpinReelPictureExit: function () { return {arguments:[], returns:"*"};},
	onStoppingStarted: function () { return {arguments:[], returns:"*"};},
	setReelSkin: function () { return {arguments:[], returns:"*"};},
	setActiveReels: function () { return {arguments:[], returns:"*"};},
	setVisibleReels: function () { return {arguments:[], returns:"*"};},
	setFireballLabels: function () { return {arguments:[], returns:"*"};}
};

reelsApi.IReelsPort = function() {}
reelsApi.IReelsPort.prototype = {

	setReelPicture: function () { return {arguments:[], returns:"*"};},
	startSpin: function () { return {arguments:[], returns:"*"};},
	stopSpin: function () { return {arguments:[], returns:"*"};},
	setReelCellsVisibility: function () { return {arguments:[], returns:"*"};},
	show: function () { return {arguments:[], returns:"*"};},
	hide: function () { return {arguments:[], returns:"*"};},
	onSpinStopped: function () { return {arguments:[], returns:"*"};},
	onReelStopped: function () { return {arguments:[], returns:"*"};},
	onStartSpinReelPictureExit: function () { return {arguments:[], returns:"*"};},
	onStoppingStarted: function () { return {arguments:[], returns:"*"};},
	setReelSkin: function () { return {arguments:[], returns:"*"};},
	setActiveReels: function () { return {arguments:[], returns:"*"};},
	setVisibleReels: function () { return {arguments:[], returns:"*"};},
	setFireballLabels: function () { return {arguments:[], returns:"*"};}
};

reelsApi.ICompositeReelsImplementationPort = function() {}
reelsApi.ICompositeReelsImplementationPort.prototype = {

	getBaseReels: function () { return {arguments:[], returns:"*"};},
	getBonusReels: function () { return {arguments:[], returns:"*"};},
	getFreeSpinReels: function () { return {arguments:[], returns:"*"};}
};

reelsApi.ICompositeReelsPort = function() {}
reelsApi.ICompositeReelsPort.prototype = {

	getBaseReels: function () { return {arguments:[], returns:"*"};},
	getBonusReels: function () { return {arguments:[], returns:"*"};},
	getFreeSpinReels: function () { return {arguments:[], returns:"*"};}
};
reelsApi.CompositeReelsPort = function(bus) {
	this.baseReels = new reelsApi.ReelsPort(bus);
	this.bonusReels = new reelsApi.ReelsPort(bus,"bonus");
	this.freeSpinReels = new reelsApi.ReelsPort(bus,"fs");
};
reelsApi.CompositeReelsPort = ck_implements(reelsApi.CompositeReelsPort,reelsApi.IReelsImplementationPort);
reelsApi.CompositeReelsPort = ck_implements(reelsApi.CompositeReelsPort,reelsApi.IReelsPort);
reelsApi.CompositeReelsPort = ck_implements(reelsApi.CompositeReelsPort,reelsApi.ICompositeReelsImplementationPort);
reelsApi.CompositeReelsPort = ck_implements(reelsApi.CompositeReelsPort,reelsApi.ICompositeReelsPort);
reelsApi.CompositeReelsPort.__interfaces__ = [reelsApi.IReelsImplementationPort,reelsApi.IReelsPort,reelsApi.ICompositeReelsImplementationPort,reelsApi.ICompositeReelsPort];
reelsApi.CompositeReelsPort.__name__ = ["reelsApi","CompositeReelsPort"];
reelsApi.CompositeReelsPort.prototype.baseReels = null;
reelsApi.CompositeReelsPort.prototype.bonusReels = null;
reelsApi.CompositeReelsPort.prototype.freeSpinReels = null;
reelsApi.CompositeReelsPort.prototype.getBaseReels = function() {
	return this.baseReels;
};
reelsApi.CompositeReelsPort.prototype.getBonusReels = function() {
	return this.bonusReels;
};
reelsApi.CompositeReelsPort.prototype.getFreeSpinReels = function() {
	return this.freeSpinReels;
};
reelsApi.CompositeReelsPort.prototype.setReelPicture = function() {
	return this.baseReels.setReelPicture();
};
reelsApi.CompositeReelsPort.prototype.startSpin = function() {
	return this.baseReels.startSpin();
};
reelsApi.CompositeReelsPort.prototype.stopSpin = function() {
	return this.baseReels.stopSpin();
};
reelsApi.CompositeReelsPort.prototype.setReelCellsVisibility = function() {
	return this.baseReels.setReelCellsVisibility();
};
reelsApi.CompositeReelsPort.prototype.show = function() {
	return this.baseReels.show();
};
reelsApi.CompositeReelsPort.prototype.hide = function() {
	return this.baseReels.hide();
};
reelsApi.CompositeReelsPort.prototype.onSpinStopped = function() {
	return this.baseReels.onSpinStopped();
};
reelsApi.CompositeReelsPort.prototype.onReelStopped = function() {
	return this.baseReels.onReelStopped();
};
reelsApi.CompositeReelsPort.prototype.onStartSpinReelPictureExit = function() {
	return this.baseReels.onStartSpinReelPictureExit();
};
reelsApi.CompositeReelsPort.prototype.onStoppingStarted = function() {
	return this.baseReels.onStoppingStarted();
};
reelsApi.CompositeReelsPort.prototype.setReelSkin = function() {
	return this.baseReels.setReelSkin();
};
reelsApi.CompositeReelsPort.prototype.setActiveReels = function() {
	return this.baseReels.setActiveReels();
};
reelsApi.CompositeReelsPort.prototype.setVisibleReels = function() {
	return this.baseReels.setVisibleReels();
};
reelsApi.CompositeReelsPort.prototype.setFireballLabels = function() {
	return this.baseReels.setFireballLabels();
};
reelsApi.CompositeReelsPort.prototype.__class__ = reelsApi.CompositeReelsPort;
reelsApi.CompositeReelsPortFactory = function() {
};
reelsApi.CompositeReelsPortFactory = ck_implements(reelsApi.CompositeReelsPortFactory,componentmodelComponentApi.IPortFactory);
reelsApi.CompositeReelsPortFactory.__interfaces__ = [componentmodelComponentApi.IPortFactory];
reelsApi.CompositeReelsPortFactory.__name__ = ["reelsApi","CompositeReelsPortFactory"];
reelsApi.CompositeReelsPortFactory.prototype.provide = function(channel) {
	return new reelsApi.CompositeReelsPort(channel);
};
reelsApi.CompositeReelsPortFactory.prototype["use"] = function(channel) {
	return new reelsApi.CompositeReelsPort(channel);
};
reelsApi.CompositeReelsPortFactory.prototype.__class__ = reelsApi.CompositeReelsPortFactory;
reelsApi.ReelsPort = function(bus,id) {
	if(id != null) this.id = id; else this.id = "";
	this.initTopics();
	this.setReelPictureTopic.connect(bus);
	this.startSpinTopic.connect(bus);
	this.stopSpinTopic.connect(bus);
	this.spinStoppedTopic.connect(bus);
	this.setReelCellsVisibilityTopic.connect(bus);
	this.reelStoppedTopic.connect(bus);
	this.startSpinReelPictureExitTopic.connect(bus);
	this.showTopic.connect(bus);
	this.hideTopic.connect(bus);
	this.stoppingStartedTopic.connect(bus);
	this.setReelSkinTopic.connect(bus);
	this.setActiveReelsTopic.connect(bus);
	this.setVisibleReelsTopic.connect(bus);
	this.setFireballLabelsTopic.connect(bus);
};
reelsApi.ReelsPort = ck_implements(reelsApi.ReelsPort,reelsApi.IReelsPort);
reelsApi.ReelsPort = ck_implements(reelsApi.ReelsPort,reelsApi.IReelsImplementationPort);
reelsApi.ReelsPort.__interfaces__ = [reelsApi.IReelsPort,reelsApi.IReelsImplementationPort];
reelsApi.ReelsPort.__name__ = ["reelsApi","ReelsPort"];
reelsApi.ReelsPort.prototype.id = null;
reelsApi.ReelsPort.prototype.setReelPictureTopic = null;
reelsApi.ReelsPort.prototype.startSpinTopic = null;
reelsApi.ReelsPort.prototype.stopSpinTopic = null;
reelsApi.ReelsPort.prototype.spinStoppedTopic = null;
reelsApi.ReelsPort.prototype.setReelCellsVisibilityTopic = null;
reelsApi.ReelsPort.prototype.reelStoppedTopic = null;
reelsApi.ReelsPort.prototype.startSpinReelPictureExitTopic = null;
reelsApi.ReelsPort.prototype.showTopic = null;
reelsApi.ReelsPort.prototype.hideTopic = null;
reelsApi.ReelsPort.prototype.stoppingStartedTopic = null;
reelsApi.ReelsPort.prototype.setReelSkinTopic = null;
reelsApi.ReelsPort.prototype.setActiveReelsTopic = null;
reelsApi.ReelsPort.prototype.setVisibleReelsTopic = null;
reelsApi.ReelsPort.prototype.setFireballLabelsTopic = null;
reelsApi.ReelsPort.prototype.initTopics = function() {
	this.setReelPictureTopic = new clientkernelEventbusApi.Topic("" + this.id + "reels:setReelPicture");
	this.startSpinTopic = new clientkernelEventbusApi.Topic("" + this.id + "reels:startSpin");
	this.stopSpinTopic = new clientkernelEventbusApi.Topic("" + this.id + "reels:stopSpin");
	this.spinStoppedTopic = new clientkernelEventbusApi.Topic("" + this.id + "reels:spinStopped");
	this.setReelCellsVisibilityTopic = new clientkernelEventbusApi.Topic("" + this.id + "reels:setReelCellsVisibility");
	this.reelStoppedTopic = new clientkernelEventbusApi.Topic("" + this.id + "reels:reelStopped");
	this.startSpinReelPictureExitTopic = new clientkernelEventbusApi.Topic("" + this.id + "reels:startSpinReelPictureExit");
	this.showTopic = new clientkernelEventbusApi.Topic("" + this.id + "reels:show");
	this.hideTopic = new clientkernelEventbusApi.Topic("" + this.id + "reels:hide");
	this.stoppingStartedTopic = new clientkernelEventbusApi.Topic("" + this.id + "reels:stoppingStarted");
	this.setReelSkinTopic = new clientkernelEventbusApi.Topic("" + this.id + "reels:setReelSkin");
	this.setActiveReelsTopic = new clientkernelEventbusApi.Topic("" + this.id + "reels:setActive");
	this.setVisibleReelsTopic = new clientkernelEventbusApi.Topic("" + this.id + "reels:setVisible");
	this.setFireballLabelsTopic = new clientkernelEventbusApi.Topic("" + this.id + "reels:setFireballLabels");
};
reelsApi.ReelsPort.prototype.setReelPicture = function() {
	return this.setReelPictureTopic;
};
reelsApi.ReelsPort.prototype.startSpin = function() {
	return this.startSpinTopic;
};
reelsApi.ReelsPort.prototype.stopSpin = function() {
	return this.stopSpinTopic;
};
reelsApi.ReelsPort.prototype.setReelCellsVisibility = function() {
	return this.setReelCellsVisibilityTopic;
};
reelsApi.ReelsPort.prototype.show = function() {
	return this.showTopic;
};
reelsApi.ReelsPort.prototype.hide = function() {
	return this.hideTopic;
};
reelsApi.ReelsPort.prototype.onSpinStopped = function() {
	return this.spinStoppedTopic;
};
reelsApi.ReelsPort.prototype.onReelStopped = function() {
	return this.reelStoppedTopic;
};
reelsApi.ReelsPort.prototype.onStartSpinReelPictureExit = function() {
	return this.startSpinReelPictureExitTopic;
};
reelsApi.ReelsPort.prototype.onStoppingStarted = function() {
	return this.stoppingStartedTopic;
};
reelsApi.ReelsPort.prototype.setReelSkin = function() {
	return this.setReelSkinTopic;
};
reelsApi.ReelsPort.prototype.setActiveReels = function() {
	return this.setActiveReelsTopic;
};
reelsApi.ReelsPort.prototype.setVisibleReels = function() {
	return this.setVisibleReelsTopic;
};
reelsApi.ReelsPort.prototype.setFireballLabels = function() {
	return this.setFireballLabelsTopic;
};
reelsApi.ReelsPort.prototype.__class__ = reelsApi.ReelsPort;
reelsApi.StartSpinPayload = function(stripeLayerIds) {
	this.stripeLayerIds = stripeLayerIds;
};
reelsApi.StartSpinPayload.__name__ = ["reelsApi","StartSpinPayload"];
reelsApi.StartSpinPayload.prototype.stripeLayerIds = null;
reelsApi.StartSpinPayload.prototype.__class__ = reelsApi.StartSpinPayload;
reelsApi.StopSpinPayload = function(reelPicture,tensionReels,tensionParams) {
	this.reelPicture = reelPicture;
	this.tensionReels = tensionReels;
	this.tensionParams = tensionParams;
};
reelsApi.StopSpinPayload.__name__ = ["reelsApi","StopSpinPayload"];
reelsApi.StopSpinPayload.prototype.reelPicture = null;
reelsApi.StopSpinPayload.prototype.tensionReels = null;
reelsApi.StopSpinPayload.prototype.tensionParams = null;
reelsApi.StopSpinPayload.prototype.__class__ = reelsApi.StopSpinPayload;
reelsApi.CellPositionOnReel = function(xPosition,yPosition) {
	this.xPosition = xPosition;
	this.yPosition = yPosition;
};
reelsApi.CellPositionOnReel.__name__ = ["reelsApi","CellPositionOnReel"];
reelsApi.CellPositionOnReel.prototype.xPosition = null;
reelsApi.CellPositionOnReel.prototype.yPosition = null;
reelsApi.CellPositionOnReel.prototype.__class__ = reelsApi.CellPositionOnReel;

reelsApi.IReelsRegistryService = function() {}
reelsApi.IReelsRegistryService.prototype = {

	getPositionOnReel: function (row,column) { return {arguments:["number","number"], returns:"*"};},
	setPositionOnReel: function (key,layoutDescriber) { return {arguments:["string","*"], returns:"void"};},
	setCellsOnReel: function (cells,column) { return {arguments:["array","number"], returns:"void"};},
	getCellSymbolId: function (row,column) { return {arguments:["number","number"], returns:"string"};},
	getReelPicture: function () { return {arguments:[], returns:"array"};}
};
return {
  exports:reelsApi
};
});
