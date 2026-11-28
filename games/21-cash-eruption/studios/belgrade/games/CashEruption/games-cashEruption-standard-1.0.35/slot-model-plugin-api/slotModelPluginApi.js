define("slotModelPluginApi",["slotModelApi"],
function (slotModelApi) { "use strict";
function $iterator(o) { if( o instanceof Array ) return function() { return { cur : 0, arr : o, hasNext : function() {return this.cur < this.arr.length;}, next : function() {return this.arr[this.cur++];}}; }; return typeof(o.iterator) == 'function' ? $bind(o,o.iterator) : o.iterator; };;
var $fid = 0;
function $bind(o,m) { if( m == null ) return null; if( m.__id__ == null ) m.__id__ = $fid++; var f; if( o.hx__closures__ == null ) o.hx__closures__ = {}; else f = o.hx__closures__[m.__id__]; if( f == null ) { f = function(){ return f.method.apply(f.scope, arguments); }; f.scope = o; f.method = m; o.hx__closures__[m.__id__] = f; } return f; };
var $_;
var $estr = function() { return _hcmn_.js_Boot.__string_rec(this,''); };
if(typeof slotModelPluginApi=='undefined') { var slotModelPluginApi = {}; };
slotModelPluginApi.TreasuresBarParsedData = function() { };
slotModelPluginApi.TreasuresBarParsedData.__name__ = ["slotModelPluginApi","TreasuresBarParsedData"];
slotModelPluginApi.TreasuresBarParsedData.setValues = function(parsedData) {
	slotModelPluginApi.TreasuresBarParsedData.treasuresBarValues = parsedData;
};
slotModelPluginApi.TreasuresBarParsedData.getTreasuresBarValues = function() {
	return slotModelPluginApi.TreasuresBarParsedData.treasuresBarValues;
};
slotModelPluginApi.TreasuresBarParsedData.getValuesForStake = function(currentBetInCredits) {
	var currentBet = currentBetInCredits + "";
	var _g = 0;
	var _g1 = slotModelPluginApi.TreasuresBarParsedData.treasuresBarValues;
	while(_g < _g1.length) {
		var prizesSet = _g1[_g];
		++_g;
		if(currentBet == prizesSet.betInCredits) return prizesSet.prizesPerBet;
	}
	return ["0","0","0","0"];
};
slotModelPluginApi.TreasuresBarParsedData.prototype.__class__ = slotModelPluginApi.TreasuresBarParsedData;
slotModelPluginApi.CustomOutcomeExtension = function() { };
slotModelPluginApi.CustomOutcomeExtension.__name__ = ["slotModelPluginApi","CustomOutcomeExtension"];
slotModelPluginApi.CustomOutcomeExtension.getCustomData = function(outcome) {
	return outcome.customData;
};
slotModelPluginApi.CustomOutcomeExtension.getCustomField = function(outcome) {
	var result = outcome.customField;
	if(result == null) result = { };
	return result;
};
slotModelPluginApi.CustomOutcomeExtension.prototype.__class__ = slotModelPluginApi.CustomOutcomeExtension;
slotModelPluginApi.TreasuresBarParsedData.treasuresBarValues = [];
;
return {
  exports:slotModelPluginApi
};
});
