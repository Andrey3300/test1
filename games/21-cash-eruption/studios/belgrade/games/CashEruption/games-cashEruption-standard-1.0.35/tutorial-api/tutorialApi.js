define("tutorialApi",["componentmodelComponentApi","gameLayoutApi","clientkernelEventbusApi"],
function (componentmodelComponentApi,gameLayoutApi,clientkernelEventbusApi) { "use strict";
function $iterator(o) { if( o instanceof Array ) return function() { return { cur : 0, arr : o, hasNext : function() {return this.cur < this.arr.length;}, next : function() {return this.arr[this.cur++];}}; }; return typeof(o.iterator) == 'function' ? $bind(o,o.iterator) : o.iterator; };;
var $fid = 0;
function $bind(o,m) { if( m == null ) return null; if( m.__id__ == null ) m.__id__ = $fid++; var f; if( o.hx__closures__ == null ) o.hx__closures__ = {}; else f = o.hx__closures__[m.__id__]; if( f == null ) { f = function(){ return f.method.apply(f.scope, arguments); }; f.scope = o; f.method = m; o.hx__closures__[m.__id__] = f; } return f; };
var $_;
var $estr = function() { return _hcmn_.js_Boot.__string_rec(this,''); };
if(typeof tutorialApi=='undefined') { var tutorialApi = {}; };
tutorialApi.TutorialDeclaration = function() { };
tutorialApi.TutorialDeclaration = ck_implements(tutorialApi.TutorialDeclaration,componentmodelComponentApi.IComponentDeclaration);
tutorialApi.TutorialDeclaration.__interfaces__ = [componentmodelComponentApi.IComponentDeclaration];
tutorialApi.TutorialDeclaration.__name__ = ["tutorialApi","TutorialDeclaration"];
tutorialApi.TutorialDeclaration.prototype.getChildComponents = function() {
	return null;
};
tutorialApi.TutorialDeclaration.prototype.getReferredComponents = function() {
	return null;
};
tutorialApi.TutorialDeclaration.prototype.getImplementedPorts = function() {
	return [tutorialApi.ITutorialImplementationPort];
};
tutorialApi.TutorialDeclaration.prototype.getUsedPorts = function() {
	return [tutorialApi.ITutorialPort,gameLayoutApi.IGameLayoutPort];
};
tutorialApi.TutorialDeclaration.prototype.__class__ = tutorialApi.TutorialDeclaration;

tutorialApi.ITutorialImplementationPort = function() {}
tutorialApi.ITutorialImplementationPort.prototype = {

	getShow: function () { return {arguments:[], returns:"*"};},
	getHide: function () { return {arguments:[], returns:"*"};},
	getPrevPageClicked: function () { return {arguments:[], returns:"*"};},
	getNextPageClicked: function () { return {arguments:[], returns:"*"};},
	closeClicked: function () { return {arguments:[], returns:"void"};},
	nextPageClicked: function () { return {arguments:[], returns:"void"};},
	prevPageClicked: function () { return {arguments:[], returns:"void"};},
	checkBoxChanged: function (value) { return {arguments:["boolean"], returns:"void"};},
	pageChanged: function (currentPage) { return {arguments:["number"], returns:"void"};}
};

tutorialApi.ITutorialPort = function() {}
tutorialApi.ITutorialPort.prototype = {

	show: function (page) { return {arguments:[{type:"number", opt:true}], returns:"void"};},
	hide: function () { return {arguments:[], returns:"void"};},
	getCloseClicked: function () { return {arguments:[], returns:"*"};},
	getPrevPageClicked: function () { return {arguments:[], returns:"*"};},
	getNextPageClicked: function () { return {arguments:[], returns:"*"};},
	getCheckBoxChanged: function () { return {arguments:[], returns:"*"};},
	onCloseClicked: function (callback) { return {arguments:["*"], returns:"*"};},
	onNextPageClicked: function (callback) { return {arguments:["*"], returns:"*"};},
	onPrevPageClicked: function (callback) { return {arguments:["*"], returns:"*"};},
	onCheckBoxChanged: function (callback) { return {arguments:["*"], returns:"*"};}
};
tutorialApi.TutorialPort = function(bus) {
	this.pageChangedTopic = new clientkernelEventbusApi.Topic("tutorial:currentPage");
	this.checkboxChangedTopic = new clientkernelEventbusApi.Topic("tutorial:checkboxChanged");
	this.nextPageClickedTopic = new clientkernelEventbusApi.Topic("tutorial:nextPage");
	this.prevPageClickedTopic = new clientkernelEventbusApi.Topic("tutorial:previousPage");
	this.closeClickedTopic = new clientkernelEventbusApi.Topic("tutorial:closed");
	this.hideTopic = new clientkernelEventbusApi.Topic("tutorial:hide");
	this.showTopic = new clientkernelEventbusApi.Topic("tutorial:show");
	this.showTopic.connect(bus);
	this.hideTopic.connect(bus);
	this.closeClickedTopic.connect(bus);
	this.prevPageClickedTopic.connect(bus);
	this.nextPageClickedTopic.connect(bus);
	this.checkboxChangedTopic.connect(bus);
	this.pageChangedTopic.connect(bus);
};
tutorialApi.TutorialPort = ck_implements(tutorialApi.TutorialPort,tutorialApi.ITutorialPort);
tutorialApi.TutorialPort = ck_implements(tutorialApi.TutorialPort,tutorialApi.ITutorialImplementationPort);
tutorialApi.TutorialPort.__interfaces__ = [tutorialApi.ITutorialPort,tutorialApi.ITutorialImplementationPort];
tutorialApi.TutorialPort.__name__ = ["tutorialApi","TutorialPort"];
tutorialApi.TutorialPort.prototype.showTopic = null;
tutorialApi.TutorialPort.prototype.hideTopic = null;
tutorialApi.TutorialPort.prototype.closeClickedTopic = null;
tutorialApi.TutorialPort.prototype.prevPageClickedTopic = null;
tutorialApi.TutorialPort.prototype.nextPageClickedTopic = null;
tutorialApi.TutorialPort.prototype.checkboxChangedTopic = null;
tutorialApi.TutorialPort.prototype.pageChangedTopic = null;
tutorialApi.TutorialPort.prototype.show = function(page) {
	if(page == null) page = 0;
	this.showTopic.publish(page);
};
tutorialApi.TutorialPort.prototype.getShow = function() {
	return this.showTopic;
};
tutorialApi.TutorialPort.prototype.hide = function() {
	this.hideTopic.publish(null);
};
tutorialApi.TutorialPort.prototype.getHide = function() {
	return this.hideTopic;
};
tutorialApi.TutorialPort.prototype.closeClicked = function() {
	this.closeClickedTopic.publish(null);
};
tutorialApi.TutorialPort.prototype.getCloseClicked = function() {
	return this.closeClickedTopic;
};
tutorialApi.TutorialPort.prototype.onCloseClicked = function(callback) {
	return this.closeClickedTopic.subscribe(function(e) {
		callback();
	});
};
tutorialApi.TutorialPort.prototype.prevPageClicked = function() {
	this.prevPageClickedTopic.publish(null);
};
tutorialApi.TutorialPort.prototype.getPrevPageClicked = function() {
	return this.prevPageClickedTopic;
};
tutorialApi.TutorialPort.prototype.onPrevPageClicked = function(callback) {
	return this.prevPageClickedTopic.subscribe(callback);
};
tutorialApi.TutorialPort.prototype.nextPageClicked = function() {
	this.nextPageClickedTopic.publish(null);
};
tutorialApi.TutorialPort.prototype.getNextPageClicked = function() {
	return this.nextPageClickedTopic;
};
tutorialApi.TutorialPort.prototype.onNextPageClicked = function(callback) {
	return this.nextPageClickedTopic.subscribe(callback);
};
tutorialApi.TutorialPort.prototype.checkBoxChanged = function(value) {
	this.checkboxChangedTopic.publish(value);
};
tutorialApi.TutorialPort.prototype.getCheckBoxChanged = function() {
	return this.checkboxChangedTopic;
};
tutorialApi.TutorialPort.prototype.onCheckBoxChanged = function(callback) {
	return this.checkboxChangedTopic.subscribe(callback);
};
tutorialApi.TutorialPort.prototype.pageChanged = function(currentPage) {
	this.pageChangedTopic.publish(currentPage);
};
tutorialApi.TutorialPort.prototype.__class__ = tutorialApi.TutorialPort;
tutorialApi.TutorialPortFactory = function() {
};
tutorialApi.TutorialPortFactory = ck_implements(tutorialApi.TutorialPortFactory,componentmodelComponentApi.IPortFactory);
tutorialApi.TutorialPortFactory.__interfaces__ = [componentmodelComponentApi.IPortFactory];
tutorialApi.TutorialPortFactory.__name__ = ["tutorialApi","TutorialPortFactory"];
tutorialApi.TutorialPortFactory.prototype.provide = function(channel) {
	return new tutorialApi.TutorialPort(channel);
};
tutorialApi.TutorialPortFactory.prototype["use"] = function(channel) {
	return new tutorialApi.TutorialPort(channel);
};
tutorialApi.TutorialPortFactory.prototype.__class__ = tutorialApi.TutorialPortFactory;
if(typeof haxe=='undefined') { var haxe = {}; };

haxe.IMap = function() {}
haxe.IMap.prototype = {

};
return {
  exports:tutorialApi
};
});
