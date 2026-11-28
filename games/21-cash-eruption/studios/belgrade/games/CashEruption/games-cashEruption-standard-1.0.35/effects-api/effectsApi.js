define("EffectsApi",["componentmodelComponentApi","gameLayoutApi","clientkernelEventbusApi"],
function (componentmodelComponentApi,gameLayoutApi,clientkernelEventbusApi) { "use strict";
function $iterator(o) { if( o instanceof Array ) return function() { return { cur : 0, arr : o, hasNext : function() {return this.cur < this.arr.length;}, next : function() {return this.arr[this.cur++];}}; }; return typeof(o.iterator) == 'function' ? $bind(o,o.iterator) : o.iterator; };;
var $fid = 0;
function $bind(o,m) { if( m == null ) return null; if( m.__id__ == null ) m.__id__ = $fid++; var f; if( o.hx__closures__ == null ) o.hx__closures__ = {}; else f = o.hx__closures__[m.__id__]; if( f == null ) { f = function(){ return f.method.apply(f.scope, arguments); }; f.scope = o; f.method = m; o.hx__closures__[m.__id__] = f; } return f; };
var $_;
var $estr = function() { return _hcmn_.js_Boot.__string_rec(this,''); };
if(typeof EffectsApi=='undefined') { var EffectsApi = {}; };

EffectsApi.IEffectPort = function() {}
EffectsApi.IEffectPort.prototype = {

	start: function (layerId) { return {arguments:["string"], returns:"*"};},
	stop: function (layerId) { return {arguments:["string"], returns:"void"};},
	stopAll: function () { return {arguments:[], returns:"void"};}
};

EffectsApi.IEffectImplementationPort = function() {}
EffectsApi.IEffectImplementationPort.prototype = {

	onStart: function (listener) { return {arguments:["*"], returns:"*"};},
	onStop: function (listener) { return {arguments:["*"], returns:"*"};},
	onStopAll: function (listener) { return {arguments:["*"], returns:"*"};},
	stopped: function (name) { return {arguments:["string"], returns:"void"};}
};
EffectsApi.EffectPort = function(bus,effectName) {
	this.startTopic = new clientkernelEventbusApi.Topic("effects:" + effectName + "_start");
	this.stopTopic = new clientkernelEventbusApi.Topic("effects:" + effectName + "_stop");
	this.stopAllTopic = new clientkernelEventbusApi.Topic("effects:" + effectName + "_stopAll");
	this.onFinishTopic = new clientkernelEventbusApi.Topic("effects:" + effectName + "_onFinish");
	this.startTopic.connect(bus);
	this.stopTopic.connect(bus);
	this.stopAllTopic.connect(bus);
	this.onFinishTopic.connect(bus);
};
EffectsApi.EffectPort = ck_implements(EffectsApi.EffectPort,EffectsApi.IEffectPort);
EffectsApi.EffectPort = ck_implements(EffectsApi.EffectPort,EffectsApi.IEffectImplementationPort);
EffectsApi.EffectPort.__interfaces__ = [EffectsApi.IEffectPort,EffectsApi.IEffectImplementationPort];
EffectsApi.EffectPort.__name__ = ["EffectsApi","EffectPort"];
EffectsApi.EffectPort.prototype.startTopic = null;
EffectsApi.EffectPort.prototype.stopTopic = null;
EffectsApi.EffectPort.prototype.stopAllTopic = null;
EffectsApi.EffectPort.prototype.onFinishTopic = null;
EffectsApi.EffectPort.prototype.tag = null;
EffectsApi.EffectPort.prototype.start = function(layerId) {
	var _g = this;
	return new Promise(function(resolve,reject) {
		var subscription = null;
		subscription = _g.onFinishTopic.subscribe(function(e) {
			if(layerId == e.getPayload()) {
				subscription.unsubscribe();
				resolve(layerId);
			}
		});
		_g.startTopic.publish(layerId);
	});
};
EffectsApi.EffectPort.prototype.stop = function(layerId) {
	this.stopTopic.publish(layerId);
};
EffectsApi.EffectPort.prototype.stopAll = function() {
	this.stopAllTopic.publish(null);
};
EffectsApi.EffectPort.prototype.onStart = function(listener) {
	return this.startTopic.subscribe(function(e) {
		listener(e.getPayload());
	});
};
EffectsApi.EffectPort.prototype.onStop = function(listener) {
	return this.stopTopic.subscribe(function(e) {
		listener(e.getPayload());
	});
};
EffectsApi.EffectPort.prototype.onStopAll = function(listener) {
	return this.stopAllTopic.subscribe(function(e) {
		listener();
	});
};
EffectsApi.EffectPort.prototype.stopped = function(name) {
	this.onFinishTopic.publish(name);
};
EffectsApi.EffectPort.prototype.__class__ = EffectsApi.EffectPort;
EffectsApi.EffectsDeclaration = function() { };
EffectsApi.EffectsDeclaration = ck_implements(EffectsApi.EffectsDeclaration,componentmodelComponentApi.IComponentDeclaration);
EffectsApi.EffectsDeclaration.__interfaces__ = [componentmodelComponentApi.IComponentDeclaration];
EffectsApi.EffectsDeclaration.__name__ = ["EffectsApi","EffectsDeclaration"];
EffectsApi.EffectsDeclaration.prototype.getChildComponents = function() {
	return null;
};
EffectsApi.EffectsDeclaration.prototype.getReferredComponents = function() {
	return null;
};
EffectsApi.EffectsDeclaration.prototype.getImplementedPorts = function() {
	return [EffectsApi.IEffectsImplementationPort];
};
EffectsApi.EffectsDeclaration.prototype.getUsedPorts = function() {
	return [gameLayoutApi.IGameLayoutPort];
};
EffectsApi.EffectsDeclaration.prototype.__class__ = EffectsApi.EffectsDeclaration;

EffectsApi.IEffectsPort = function() {}
EffectsApi.IEffectsPort.prototype = {

	getShaker: function () { return {arguments:[], returns:"*"};}
};

EffectsApi.IEffectsImplementationPort = function() {}
EffectsApi.IEffectsImplementationPort.prototype = {

	getShaker: function () { return {arguments:[], returns:"*"};}
};
EffectsApi.EffectsPort = function(bus) {
	this.shakerPort = new EffectsApi.EffectPort(bus,"shake");
};
EffectsApi.EffectsPort = ck_implements(EffectsApi.EffectsPort,EffectsApi.IEffectsPort);
EffectsApi.EffectsPort = ck_implements(EffectsApi.EffectsPort,EffectsApi.IEffectsImplementationPort);
EffectsApi.EffectsPort.__interfaces__ = [EffectsApi.IEffectsPort,EffectsApi.IEffectsImplementationPort];
EffectsApi.EffectsPort.__name__ = ["EffectsApi","EffectsPort"];
EffectsApi.EffectsPort.prototype.shakerPort = null;
EffectsApi.EffectsPort.prototype.getShaker = function() {
	return this.shakerPort;
};
EffectsApi.EffectsPort.prototype.__class__ = EffectsApi.EffectsPort;
EffectsApi.EffectsPortFactory = function() {
};
EffectsApi.EffectsPortFactory = ck_implements(EffectsApi.EffectsPortFactory,componentmodelComponentApi.IPortFactory);
EffectsApi.EffectsPortFactory.__interfaces__ = [componentmodelComponentApi.IPortFactory];
EffectsApi.EffectsPortFactory.__name__ = ["EffectsApi","EffectsPortFactory"];
EffectsApi.EffectsPortFactory.prototype.provide = function(channel) {
	return new EffectsApi.EffectsPort(channel);
};
EffectsApi.EffectsPortFactory.prototype["use"] = function(channel) {
	return new EffectsApi.EffectsPort(channel);
};
EffectsApi.EffectsPortFactory.prototype.__class__ = EffectsApi.EffectsPortFactory;
if(typeof haxe=='undefined') { var haxe = {}; };

haxe.IMap = function() {}
haxe.IMap.prototype = {

};
return {
  exports:EffectsApi
};
});
