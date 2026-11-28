define("clientkernelTestableApi",["clientkernelModulesApi"],
function (clientkernelModulesApi) { "use strict";
function $iterator(o) { if( o instanceof Array ) return function() { return { cur : 0, arr : o, hasNext : function() {return this.cur < this.arr.length;}, next : function() {return this.arr[this.cur++];}}; }; return typeof(o.iterator) == 'function' ? $bind(o,o.iterator) : o.iterator; };;
var $fid = 0;
function $bind(o,m) { if( m == null ) return null; if( m.__id__ == null ) m.__id__ = $fid++; var f; if( o.hx__closures__ == null ) o.hx__closures__ = {}; else f = o.hx__closures__[m.__id__]; if( f == null ) { f = function(){ return f.method.apply(f.scope, arguments); }; f.scope = o; f.method = m; o.hx__closures__[m.__id__] = f; } return f; };
var $_;
var $estr = function() { return _hcmn_.js_Boot.__string_rec(this,''); };
if(typeof clientkernelTestableApi=='undefined') { var clientkernelTestableApi = {}; };

clientkernelTestableApi.ITestable = function() {}
clientkernelTestableApi.ITestable.prototype = {

    getLogger: function (context) { return {arguments:["*"], returns:"*"};}
};

clientkernelTestableApi.ITestableLogger = function() {}
clientkernelTestableApi.ITestableLogger.prototype = {

    info: function (object,payload) { return {arguments:["string","*"], returns:"void"};}
};
return {
  exports:clientkernelTestableApi
};
});
//# sourceURL=testableApi.js