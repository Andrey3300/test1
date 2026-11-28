define("autoTestSupport",["clientkernelEventbusApi"],
function (clientkernelEventbusApi) { "use strict";
function $iterator(o) { if( o instanceof Array ) return function() { return { cur : 0, arr : o, hasNext : function() {return this.cur < this.arr.length;}, next : function() {return this.arr[this.cur++];}}; }; return typeof(o.iterator) == 'function' ? $bind(o,o.iterator) : o.iterator; };;
var $fid = 0;
function $bind(o,m) { if( m == null ) return null; if( m.__id__ == null ) m.__id__ = $fid++; var f; if( o.hx__closures__ == null ) o.hx__closures__ = {}; else f = o.hx__closures__[m.__id__]; if( f == null ) { f = function(){ return f.method.apply(f.scope, arguments); }; f.scope = o; f.method = m; o.hx__closures__[m.__id__] = f; } return f; };
var $_;
var $estr = function() { return _hcmn_.js_Boot.__string_rec(this,''); };
if(typeof autoTestSupport=='undefined') { var autoTestSupport = {}; };
autoTestSupport.TestSupport = function() {
	this.pickerCallback = new _hcmn_.haxe_ds_StringMap();
};
autoTestSupport.TestSupport.__name__ = ["autoTestSupport","TestSupport"];
autoTestSupport.TestSupport.prototype.pickerCallback = null;
autoTestSupport.TestSupport.prototype.channel = null;
autoTestSupport.TestSupport.prototype.picks = null;
autoTestSupport.TestSupport.prototype.init = function(channel) {
	this.channel = channel;
	this.channel.subscribe(autoTestSupport.TestSupport.MULTIPICKER_CHOICE,$bind(this,this.onMultipickerChoice));
};
autoTestSupport.TestSupport.prototype.onBonusReadyToStart = function(id) {
	this.channel.publish(autoTestSupport.TestSupport.MULTIPICKER_READY_TOPIC,this.getPickerReadyPayload(id));
};
autoTestSupport.TestSupport.prototype.onBonusReadyToPick = function(data,bonusId) {
	var instance;
	if(bonusId == null) instance = autoTestSupport.TestSupport.BONUS_PICK_INSTANCE_ID; else instance = bonusId;
	this.channel.publish(autoTestSupport.TestSupport.MULTIPICKER_READY_TOPIC,this.getPickerReadyPayload(instance,data));
};
autoTestSupport.TestSupport.prototype.getPickerReadyPayload = function(instanceId,names) {
	var payload = autoTestSupport.TestSupport.ONE_PICK_READY_PAYLOAD;
	payload.instanceId = instanceId;
	if(names != null) payload.availablePicks.h = this.createPicks(names); else payload.availablePicks.h = { '1' : true};
	return payload;
};
autoTestSupport.TestSupport.prototype.createPicks = function(names) {
	var value = "{";
	var _g = 0;
	while(_g < names.length) {
		var name = names[_g];
		++_g;
		value += "\"" + name + "\":true,";
	}
	value += "}";
	eval("this.picks = " + value);
	return this.picks;
};
autoTestSupport.TestSupport.prototype.onStartFreeSpins = function(callback) {
	{
		this.pickerCallback.set(autoTestSupport.TestSupport.START_FS_INSTANCE_ID,function(d) {
			callback();
		});
		(function(d) {
			callback();
		});
	}
};
autoTestSupport.TestSupport.prototype.onStartBonus = function(callback,bonusId) {
	var instance;
	if(bonusId == null) instance = autoTestSupport.TestSupport.START_BONUS_INSTANCE_ID; else instance = bonusId;
	{
		this.pickerCallback.set(instance,function(d) {
			callback();
		});
		(function(d) {
			callback();
		});
	}
};
autoTestSupport.TestSupport.prototype.onPickBonus = function(callback,bonusId) {
	var instance;
	if(bonusId == null) instance = autoTestSupport.TestSupport.BONUS_PICK_INSTANCE_ID; else instance = bonusId;
	{
		this.pickerCallback.set(instance,callback);
		callback;
	}
};
autoTestSupport.TestSupport.prototype.onMultipickerChoice = function(e) {
	var data = e.getPayload();
	if(data == null || data.instanceId == null) return;
	var callback;
	var key = data.instanceId;
	callback = this.pickerCallback.get(key);
	if(callback != null) callback(data);
};
autoTestSupport.TestSupport.instance = null;
autoTestSupport.TestSupport.getInstance = function() {
	if(autoTestSupport.TestSupport.instance == null) autoTestSupport.TestSupport.instance = new autoTestSupport.TestSupport();
	return autoTestSupport.TestSupport.instance;
};
autoTestSupport.TestSupport.prototype.__class__ = autoTestSupport.TestSupport;
if(typeof haxe=='undefined') { var haxe = {}; };

haxe.IMap = function() {}
haxe.IMap.prototype = {

};
autoTestSupport.TestSupport.START_FS_INSTANCE_ID = "fs";
;
autoTestSupport.TestSupport.START_BONUS_INSTANCE_ID = "bonusStart";
;
autoTestSupport.TestSupport.BONUS_PICK_INSTANCE_ID = "bonusPick";
;
autoTestSupport.TestSupport.START_JACKPOT_INSTANCE_ID = "jackpotStart";
;
autoTestSupport.TestSupport.JACKPOT_PICK_INSTANCE_ID = "jackpotPick";
;
autoTestSupport.TestSupport.MULTIPICKER_READY_TOPIC = "multipicker:availablePicks";
;
autoTestSupport.TestSupport.ONE_PICK_READY_PAYLOAD = { 'instanceId' : "", 'availablePicks' : { 'h' : { '1' : true}}};
;
autoTestSupport.TestSupport.MULTIPICKER_CHOICE = "multipicker:choice";
;
return {
  exports:autoTestSupport
};
});
