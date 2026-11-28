(function () { "use strict";
function $iterator(o) { if( o instanceof Array ) return function() { return { cur : 0, arr : o, hasNext : function() {return this.cur < this.arr.length;}, next : function() {return this.arr[this.cur++];}}; }; return typeof(o.iterator) == 'function' ? $bind(o,o.iterator) : o.iterator; };;
var $fid = 0;
function $bind(o,m) { if( m == null ) return null; if( m.__id__ == null ) m.__id__ = $fid++; var f; if( o.hx__closures__ == null ) o.hx__closures__ = {}; else f = o.hx__closures__[m.__id__]; if( f == null ) { f = function(){ return f.method.apply(f.scope, arguments); }; f.scope = o; f.method = m; o.hx__closures__[m.__id__] = f; } return f; };
var $_;
var $estr = function() { return _hcmn_.js_Boot.__string_rec(this,''); };
if(typeof clientkernelBootstrap=='undefined') { var clientkernelBootstrap = {}; };
clientkernelBootstrap.Main = function() {
	window.getBootstrapModules = clientkernelBootstrap.Main.getBootstrapModules;
	window.define = clientkernelBootstrap.Main.bootstrapDefine;
	window.define.amd = { };
};
clientkernelBootstrap.Main.__name__ = ["clientkernelBootstrap","Main"];
clientkernelBootstrap.Main.bootstrapDefine = function(module,dependencies,definition) {
	clientkernelBootstrap.Main.modules.push({ module : module, dependencies : dependencies, definition : definition});
};
clientkernelBootstrap.Main.getBootstrapModules = function() {
	return clientkernelBootstrap.Main.modules;
};
clientkernelBootstrap.Main.main = function() {
};
clientkernelBootstrap.Main.prototype.__class__ = clientkernelBootstrap.Main;
clientkernelBootstrap.Main.modules = [];
;
clientkernelBootstrap.Main.run = new clientkernelBootstrap.Main();
;
})();
//# sourceURL=bootstrap.js