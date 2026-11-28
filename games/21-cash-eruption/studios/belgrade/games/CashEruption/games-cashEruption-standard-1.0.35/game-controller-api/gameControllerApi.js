define("gameControllerApi",["componentmodelComponentApi","slotModelApi","winMeterApi","winControllerApi","reelsApi","popupsApi","gameLayoutApi","tutorialApi","clientkernelEventbusApi","betPanelApi","moneyApi"],
function (componentmodelComponentApi,slotModelApi,winMeterApi,winControllerApi,reelsApi,popupsApi,gameLayoutApi,tutorialApi,clientkernelEventbusApi,betPanelApi,moneyApi) { "use strict";
function $iterator(o) { if( o instanceof Array ) return function() { return { cur : 0, arr : o, hasNext : function() {return this.cur < this.arr.length;}, next : function() {return this.arr[this.cur++];}}; }; return typeof(o.iterator) == 'function' ? $bind(o,o.iterator) : o.iterator; };;
var $fid = 0;
function $bind(o,m) { if( m == null ) return null; if( m.__id__ == null ) m.__id__ = $fid++; var f; if( o.hx__closures__ == null ) o.hx__closures__ = {}; else f = o.hx__closures__[m.__id__]; if( f == null ) { f = function(){ return f.method.apply(f.scope, arguments); }; f.scope = o; f.method = m; o.hx__closures__[m.__id__] = f; } return f; };
var $_;
var $estr = function() { return _hcmn_.js_Boot.__string_rec(this,''); };
if(typeof gameControllerApi=='undefined') { var gameControllerApi = {}; };
gameControllerApi.GameControllerDeclaration = function() { };
gameControllerApi.GameControllerDeclaration = ck_implements(gameControllerApi.GameControllerDeclaration,componentmodelComponentApi.IComponentDeclaration);
gameControllerApi.GameControllerDeclaration.__interfaces__ = [componentmodelComponentApi.IComponentDeclaration];
gameControllerApi.GameControllerDeclaration.__name__ = ["gameControllerApi","GameControllerDeclaration"];
gameControllerApi.GameControllerDeclaration.prototype.getChildComponents = function() {
	return null;
};
gameControllerApi.GameControllerDeclaration.prototype.getReferredComponents = function() {
	return null;
};
gameControllerApi.GameControllerDeclaration.prototype.getImplementedPorts = function() {
	return [];
};
gameControllerApi.GameControllerDeclaration.prototype.getUsedPorts = function() {
	return [betPanelApi.IBetPanelPort,slotModelApi.ISlotModelPort,reelsApi.ICompositeReelsPort,gameLayoutApi.IGameLayoutPort,winMeterApi.IWinMeterPort,winControllerApi.IWinControllerPort,popupsApi.IPopupsPort,tutorialApi.ITutorialPort];
};
gameControllerApi.GameControllerDeclaration.prototype.__class__ = gameControllerApi.GameControllerDeclaration;
if(typeof haxe=='undefined') { var haxe = {}; };

haxe.IMap = function() {}
haxe.IMap.prototype = {

};
return {
  exports:gameControllerApi
};
});
