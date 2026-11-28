define("Effects",["viewBuilderApi","componentmodelComponentApi","clientkernelLoaderApi","displayEngineApi","displayEngineUtils","PIXI","BABYLON","EffectsApi","clientkernelEventbusApi","clientkernelModulesApi"],
function (viewBuilderApi,componentmodelComponentApi,clientkernelLoaderApi,displayEngineApi,displayEngineUtils,PIXI,BABYLON,EffectsApi,clientkernelEventbusApi,clientkernelModulesApi) { "use strict";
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
if(typeof Effects=='undefined') { var Effects = {}; };
Effects.Activator = function(context) {
};
Effects.Activator = ck_implements(Effects.Activator,clientkernelModulesApi.IModuleActivator);
Effects.Activator.__interfaces__ = [clientkernelModulesApi.IModuleActivator];
Effects.Activator.__name__ = ["Effects","Activator"];
Effects.Activator.prototype.start = function(context) {
	context.getServiceTracker([viewBuilderApi.IViewBuilderFactory,clientkernelLoaderApi.IAssetRegistry,displayEngineApi.IDisplayProvider]).then(function(context1) {
		Effects.ExternalService.initialize(context1);
		context1.registerService(new Effects.EffectsFactory(context1),EffectsApi.EffectsDeclaration,null);
	});
};
Effects.Activator.prototype.stop = function(context) {
};
Effects.Activator.main = function() {
};
Effects.Activator.prototype.__class__ = Effects.Activator;
Effects.Effects = function(context,configId) {
	var _g = this;
	this.port = context.getImplementedPort(EffectsApi.IEffectsImplementationPort);
	Effects.ExternalService.assetRegistry.getAsset(configId).getContent().then(function(data) {
		new Effects.ShakeExecutor(_g.port.getShaker(),data.shake);
	});
};
Effects.Effects.__name__ = ["Effects","Effects"];
Effects.Effects.prototype.port = null;
Effects.Effects.prototype.__class__ = Effects.Effects;
Effects.EffectsFactory = function(context) {
};
Effects.EffectsFactory = ck_implements(Effects.EffectsFactory,clientkernelModulesApi.IService);
Effects.EffectsFactory = ck_implements(Effects.EffectsFactory,componentmodelComponentApi.IComponentFactory);
Effects.EffectsFactory.__interfaces__ = [clientkernelModulesApi.IService,componentmodelComponentApi.IComponentFactory];
Effects.EffectsFactory.__name__ = ["Effects","EffectsFactory"];
Effects.EffectsFactory.prototype.getComponentDeclaration = function() {
	return EffectsApi.EffectsDeclaration;
};
Effects.EffectsFactory.prototype.createComponent = function(context) {
	var configId = context.getConfiguration();
	new Effects.Effects(context,configId);
};
Effects.EffectsFactory.prototype.__class__ = Effects.EffectsFactory;
Effects.ExternalService = function() { };
Effects.ExternalService.__name__ = ["Effects","ExternalService"];
Effects.ExternalService.assetRegistry = null;
Effects.ExternalService.displayProvider = null;
Effects.ExternalService.bus = null;
Effects.ExternalService.context = null;
Effects.ExternalService.initialize = function(cntxt) {
	Effects.ExternalService.context = cntxt;
	Effects.ExternalService.assetRegistry = Effects.ExternalService.context.getAnyService(clientkernelLoaderApi.IAssetRegistry,null);
	Effects.ExternalService.displayProvider = Effects.ExternalService.context.getAnyService(displayEngineApi.IDisplayProvider,null);
	Effects.ExternalService.bus = Effects.ExternalService.context.getAnyService(clientkernelEventbusApi.IEventBus,null);
};
Effects.ExternalService.getAsset = function(id) {
	return Effects.ExternalService.assetRegistry.getAsset(id).getContent();
};
Effects.ExternalService.loadAsset = function(id,loadCallback) {
	Effects.ExternalService.assetRegistry.getAsset(id).getContent().then(function(data) {
		loadCallback(data);
	});
};
Effects.ExternalService.prototype.__class__ = Effects.ExternalService;
Effects.ShakeExecutor = function(shakerPort,shakeConfig) {
	this.unCacheMap = new _hcmn_.haxe_ds_StringMap();
	this.activeTween = new _hcmn_.haxe_ds_StringMap();
	this.shakeConfig = shakeConfig;
	this.shakerPort = shakerPort;
	shakerPort.onStart($bind(this,this.onEffect));
	shakerPort.onStop($bind(this,this.onStopShake));
	shakerPort.onStopAll($bind(this,this.onStopAllShakes));
};
Effects.ShakeExecutor.__name__ = ["Effects","ShakeExecutor"];
Effects.ShakeExecutor.prototype.shakerPort = null;
Effects.ShakeExecutor.prototype.shakeConfig = null;
Effects.ShakeExecutor.prototype.activeTween = null;
Effects.ShakeExecutor.prototype.unCacheMap = null;
Effects.ShakeExecutor.prototype.onEffect = function(layerId) {
	var obj = this.getDisplayObject(layerId);
	this.shakeObject(obj,layerId);
};
Effects.ShakeExecutor.prototype.onStopShake = function(layerId) {
	this.stopTween(layerId);
};
Effects.ShakeExecutor.prototype.onStopAllShakes = function() {
	this.stopTweens();
};
Effects.ShakeExecutor.prototype.getDisplayObject = function(name) {
	var stage = Effects.ExternalService.displayProvider.getDefaultStage();
	return stage.getChildByID(name);
};
Effects.ShakeExecutor.prototype.shakeObject = function(obj,name) {
	var _g = this;
	if(!obj.getCacheAsBitmap()) this.unCacheMap.set(name,obj);
	var p = new displayEngineApi.Point(obj.getX(),obj.getY());
	var tweens = _hcmn_.Lambda.map(this.shakeConfig.tweens,function(tw) {
		return displayEngineUtils.TweenX.to(obj,{ x : p.x + tw.dx, y : p.y + tw.dy},tw.time,null,null,null,null,null,null,null,{ fileName : "ShakeExecutor.hx", lineNumber : 52, className : "effects.ShakeExecutor", methodName : "shakeObject"}).onFinish(function() {
			_g.onTweenFinished(obj,name);
		});
	});
	var current = displayEngineUtils.TweenX.serial(tweens,null,{ fileName : "ShakeExecutor.hx", lineNumber : 56, className : "effects.ShakeExecutor", methodName : "shakeObject"}).repeat(this.shakeConfig.repeat).onFinish(function() {
		_g.onAllTweensFinished(obj,name);
	});
	this.activeTween.set(name,current);
};
Effects.ShakeExecutor.prototype.stopTweens = function() {
	var $it0 = this.activeTween.keys();
	while( $it0.hasNext() ) {
		var key = $it0.next();
		this.stopTween(key);
	}
};
Effects.ShakeExecutor.prototype.stopTween = function(key) {
	var tween = this.activeTween.get(key);
	if(tween != null && tween.playing) {
		if(this.unCacheMap.exists(key)) {
			var obj = this.unCacheMap.get(key);
			this.unCacheMap.remove(key);
		}
		var ending = tween.get_totalTime() - this.shakeConfig.epsilon;
		if(tween.get_currentTime() < ending) tween.update(ending);
	}
};
Effects.ShakeExecutor.prototype.onAllTweensFinished = function(obj,name) {
	if(this.unCacheMap.exists(name)) this.unCacheMap.remove(name);
	var tween = this.activeTween.get(name);
	if(tween != null && tween.playing) this.shakerPort.stopped(name);
};
Effects.ShakeExecutor.prototype.onTweenFinished = function(obj,name) {
	var ref = this.getDisplayObject(this.shakeConfig.referenceObjectName);
	if(obj != null && ref != null) {
		obj.setPos(ref.getX(),ref.getY());
		obj.setScaleX(ref.getScaleX());
		obj.setScaleY(ref.getScaleY());
	}
};
Effects.ShakeExecutor.prototype.__class__ = Effects.ShakeExecutor;
if(typeof haxe=='undefined') { var haxe = {}; };

haxe.IMap = function() {}
haxe.IMap.prototype = {

};
return {
  exports:Effects,
  activator:Effects.Activator
};
});
