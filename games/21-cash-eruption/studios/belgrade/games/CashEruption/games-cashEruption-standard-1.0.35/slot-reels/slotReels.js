define("reels",["viewBuilderApi","componentmodelComponentApi","clientkernelLoaderApi","slotModelApi","uiHelper","displayEngineApi","reelsApi","clientkernelTestableApi","gameLayoutApi","PIXI","BABYLON","clientkernelEventbusApi","clientkernelModulesApi","moneyApi"],
function (viewBuilderApi,componentmodelComponentApi,clientkernelLoaderApi,slotModelApi,uiHelper,displayEngineApi,reelsApi,clientkernelTestableApi,gameLayoutApi,PIXI,BABYLON,clientkernelEventbusApi,clientkernelModulesApi,moneyApi) { "use strict";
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
if(typeof haxe=='undefined') { var haxe = {}; };

haxe.IMap = function() {}
haxe.IMap.prototype = {

	get: function (k) { return {arguments:["*"], returns:"null"};},
	iterator: function () { return {arguments:[], returns:"null"};}
};
if(!haxe.ds) { haxe.ds = {}; };
haxe.ds.BalancedTree = function() {
};
haxe.ds.BalancedTree.__name__ = ["haxe","ds","BalancedTree"];
haxe.ds.BalancedTree.prototype.root = null;
haxe.ds.BalancedTree.prototype.set = function(key,value) {
	this.root = this.setLoop(key,value,this.root);
};
haxe.ds.BalancedTree.prototype.get = function(key) {
	var node = this.root;
	while(node != null) {
		var c = this.compare(key,node.key);
		if(c == 0) return node.value;
		if(c < 0) node = node.left; else node = node.right;
	}
	return null;
};
haxe.ds.BalancedTree.prototype.iterator = function() {
	var ret = [];
	this.iteratorLoop(this.root,ret);
	return _hcmn_.HxOverrides.iter(ret);
};
haxe.ds.BalancedTree.prototype.setLoop = function(k,v,node) {
	if(node == null) return new haxe.ds.TreeNode(null,k,v,null);
	var c = this.compare(k,node.key);
	if(c == 0) return new haxe.ds.TreeNode(node.left,k,v,node.right,node == null?0:node._height); else if(c < 0) {
		var nl = this.setLoop(k,v,node.left);
		return this.balance(nl,node.key,node.value,node.right);
	} else {
		var nr = this.setLoop(k,v,node.right);
		return this.balance(node.left,node.key,node.value,nr);
	}
};
haxe.ds.BalancedTree.prototype.iteratorLoop = function(node,acc) {
	if(node != null) {
		this.iteratorLoop(node.left,acc);
		acc.push(node.value);
		this.iteratorLoop(node.right,acc);
	}
};
haxe.ds.BalancedTree.prototype.balance = function(l,k,v,r) {
	var hl;
	if(l == null) hl = 0; else hl = l._height;
	var hr;
	if(r == null) hr = 0; else hr = r._height;
	if(hl > hr + 2) {
		if((function($this) {
			var $r;
			var _this = l.left;
			$r = _this == null?0:_this._height;
			return $r;
		}(this)) >= (function($this) {
			var $r;
			var _this1 = l.right;
			$r = _this1 == null?0:_this1._height;
			return $r;
		}(this))) return new haxe.ds.TreeNode(l.left,l.key,l.value,new haxe.ds.TreeNode(l.right,k,v,r)); else return new haxe.ds.TreeNode(new haxe.ds.TreeNode(l.left,l.key,l.value,l.right.left),l.right.key,l.right.value,new haxe.ds.TreeNode(l.right.right,k,v,r));
	} else if(hr > hl + 2) {
		if((function($this) {
			var $r;
			var _this2 = r.right;
			$r = _this2 == null?0:_this2._height;
			return $r;
		}(this)) > (function($this) {
			var $r;
			var _this3 = r.left;
			$r = _this3 == null?0:_this3._height;
			return $r;
		}(this))) return new haxe.ds.TreeNode(new haxe.ds.TreeNode(l,k,v,r.left),r.key,r.value,r.right); else return new haxe.ds.TreeNode(new haxe.ds.TreeNode(l,k,v,r.left.left),r.left.key,r.left.value,new haxe.ds.TreeNode(r.left.right,r.key,r.value,r.right));
	} else return new haxe.ds.TreeNode(l,k,v,r,(hl > hr?hl:hr) + 1);
};
haxe.ds.BalancedTree.prototype.compare = function(k1,k2) {
	return _hcmn_.Reflect.compare(k1,k2);
};
haxe.ds.BalancedTree.prototype.__class__ = haxe.ds.BalancedTree;
haxe.ds.TreeNode = function(l,k,v,r,h) {
	if(h == null) h = -1;
	this.left = l;
	this.key = k;
	this.value = v;
	this.right = r;
	if(h == -1) this._height = ((function($this) {
		var $r;
		var _this = $this.left;
		$r = _this == null?0:_this._height;
		return $r;
	}(this)) > (function($this) {
		var $r;
		var _this1 = $this.right;
		$r = _this1 == null?0:_this1._height;
		return $r;
	}(this))?(function($this) {
		var $r;
		var _this2 = $this.left;
		$r = _this2 == null?0:_this2._height;
		return $r;
	}(this)):(function($this) {
		var $r;
		var _this3 = $this.right;
		$r = _this3 == null?0:_this3._height;
		return $r;
	}(this))) + 1; else this._height = h;
};
haxe.ds.TreeNode.__name__ = ["haxe","ds","TreeNode"];
haxe.ds.TreeNode.prototype.left = null;
haxe.ds.TreeNode.prototype.right = null;
haxe.ds.TreeNode.prototype.key = null;
haxe.ds.TreeNode.prototype.value = null;
haxe.ds.TreeNode.prototype._height = null;
haxe.ds.TreeNode.prototype.__class__ = haxe.ds.TreeNode;
haxe.ds.EnumValueMap = function() {
	haxe.ds.BalancedTree.call(this);
};
haxe.ds.EnumValueMap.__interfaces__ = [haxe.IMap];
haxe.ds.EnumValueMap.__name__ = ["haxe","ds","EnumValueMap"];
haxe.ds.EnumValueMap.__super__ = haxe.ds.BalancedTree;
for(var k in haxe.ds.BalancedTree.prototype ) haxe.ds.EnumValueMap.prototype[k] = haxe.ds.BalancedTree.prototype[k];
haxe.ds.EnumValueMap.prototype.compare = function(k1,k2) {
	var d = k1[1] - k2[1];
	if(d != 0) return d;
	var p1 = k1.slice(2);
	var p2 = k2.slice(2);
	if(p1.length == 0 && p2.length == 0) return 0;
	return this.compareArgs(p1,p2);
};
haxe.ds.EnumValueMap.prototype.compareArgs = function(a1,a2) {
	var ld = a1.length - a2.length;
	if(ld != 0) return ld;
	var _g1 = 0;
	var _g = a1.length;
	while(_g1 < _g) {
		var i = _g1++;
		var d = this.compareArg(a1[i],a2[i]);
		if(d != 0) return d;
	}
	return 0;
};
haxe.ds.EnumValueMap.prototype.compareArg = function(v1,v2) {
	if(_hcmn_.Reflect.isEnumValue(v1) && _hcmn_.Reflect.isEnumValue(v2)) return this.compare(v1,v2); else if((v1 instanceof Array) && v1.__enum__ == null && ((v2 instanceof Array) && v2.__enum__ == null)) return this.compareArgs(v1,v2); else return _hcmn_.Reflect.compare(v1,v2);
};
haxe.ds.EnumValueMap.prototype.__class__ = haxe.ds.EnumValueMap;
if(!haxe.ds._StringMap) { haxe.ds._StringMap = {}; };
haxe.ds._StringMap.StringMapIterator = function(map,keys) {
	this.map = map;
	this.keys = keys;
	this.index = 0;
	this.count = keys.length;
};
haxe.ds._StringMap.StringMapIterator.__name__ = ["haxe","ds","_StringMap","StringMapIterator"];
haxe.ds._StringMap.StringMapIterator.prototype.map = null;
haxe.ds._StringMap.StringMapIterator.prototype.keys = null;
haxe.ds._StringMap.StringMapIterator.prototype.index = null;
haxe.ds._StringMap.StringMapIterator.prototype.count = null;
haxe.ds._StringMap.StringMapIterator.prototype.hasNext = function() {
	return this.index < this.count;
};
haxe.ds._StringMap.StringMapIterator.prototype.next = function() {
	return this.map.get(this.keys[this.index++]);
};
haxe.ds._StringMap.StringMapIterator.prototype.__class__ = haxe.ds._StringMap.StringMapIterator;
if(typeof js=='undefined') { var js = {}; };
if(!js._Boot) { js._Boot = {}; };
js._Boot.HaxeError = function(val) {
	Error.call(this);
	this.val = val;
	this.message = String(val);
	if(Error.captureStackTrace) Error.captureStackTrace(this,js._Boot.HaxeError);
};
js._Boot.HaxeError.__name__ = ["js","_Boot","HaxeError"];
js._Boot.HaxeError.__super__ = Error;
for(var k in Error.prototype ) js._Boot.HaxeError.prototype[k] = Error.prototype[k];
js._Boot.HaxeError.prototype.val = null;
js._Boot.HaxeError.prototype.__class__ = js._Boot.HaxeError;
if(typeof reels=='undefined') { var reels = {}; };
reels.Activator = function(context) {
};
reels.Activator = ck_implements(reels.Activator,clientkernelModulesApi.IModuleActivator);
reels.Activator.__interfaces__ = [clientkernelModulesApi.IModuleActivator];
reels.Activator.__name__ = ["reels","Activator"];
reels.Activator.prototype.start = function(context) {
	var _g = this;
	context.getServiceTracker([displayEngineApi.IDisplayProvider,clientkernelTestableApi.ITestable,viewBuilderApi.IViewBuilderFactory]).then(function(context1) {
		reels.ExternalService.initialize(context1);
		reels.ExternalService.loadReelSetAssets("reel-config",reels.ReelSet.BASE_GAME,function() {
			reels.ExternalService.loadReelSetAssets("bonus-reels-config",reels.ReelSet.BONUS_GAME,function() {
				reels.ExternalService.loadReelSetAssets("fs-reels-config",reels.ReelSet.FREE_SPINS,function() {
					_g.onReelAssetsLoaded(context1);
				});
			});
		});
	});
};
reels.Activator.prototype.onReelAssetsLoaded = function(context) {
	context.registerService(new reels.ReelsRegistryService(),reelsApi.IReelsRegistryService,null);
	context.registerService(new reels.ReelFactory(context.getAnyService(viewBuilderApi.IViewBuilderFactory,null)),reelsApi.ReelsDeclaration,null);
	new reels.ReelRegistryModel(context);
};
reels.Activator.prototype.stop = function(context) {
};
reels.Activator.main = function() {
};
reels.Activator.prototype.__class__ = reels.Activator;

reels.IReelComponent = function() {}
reels.IReelComponent.prototype = {

	onReelStopped: function (pos) { return {arguments:["number"], returns:"void"};},
	onSpinStopped: function () { return {arguments:[], returns:"void"};},
	onStartSpinReelPictureExit: function (pos) { return {arguments:["number"], returns:"void"};}
};
reels.BaseReelComponent = function(context,vbFactory,reelSet) {
	this.reelActive = [];
	this.reelVisible = [];
	this.serverMinSpinDuration = 100;
	this.reelsInitialized = false;
	this.reels = [];
	console.log("[mj] ReelComponent.new");
	this.context = context;
	this.slotModelPort = context.getUsedPort(slotModelApi.ISlotModelPort);
	this.layoutPort = context.getUsedPort(gameLayoutApi.IGameLayoutPort);
	this.vbFactory = vbFactory;
	this.reelSet = reelSet;
	this.config = reels.ExternalService.configs.get(reelSet);
	this.initSubscriptions();
	this.slotModelPort.getStages().getInitStage().getInitializeGamePhase().getInitializeGame().subscribe($bind(this,this.handleModelInit));
	this.slotModelPort.getStages().getResumeStage().getPrepareResume().subscribe($bind(this,this.handleResumeGame));
	this.layoutPort.getUpdateComponentLayout().subscribe($bind(this,this.updateLayout));
};
reels.BaseReelComponent = ck_implements(reels.BaseReelComponent,reels.IReelComponent);
reels.BaseReelComponent.__interfaces__ = [reels.IReelComponent];
reels.BaseReelComponent.__name__ = ["reels","BaseReelComponent"];
reels.BaseReelComponent.prototype.context = null;
reels.BaseReelComponent.prototype.vbFactory = null;
reels.BaseReelComponent.prototype.port = null;
reels.BaseReelComponent.prototype.slotModelPort = null;
reels.BaseReelComponent.prototype.layoutPort = null;
reels.BaseReelComponent.prototype.state = null;
reels.BaseReelComponent.prototype.reelSet = null;
reels.BaseReelComponent.prototype.config = null;
reels.BaseReelComponent.prototype.view = null;
reels.BaseReelComponent.prototype.stage = null;
reels.BaseReelComponent.prototype.layoutPayload = null;
reels.BaseReelComponent.prototype.tensionArray = null;
reels.BaseReelComponent.prototype.reels = null;
reels.BaseReelComponent.prototype.outcomeReelPicture = null;
reels.BaseReelComponent.prototype.lastBaseGameOutcome = null;
reels.BaseReelComponent.prototype.oldTime = null;
reels.BaseReelComponent.prototype.timer = null;
reels.BaseReelComponent.prototype.spinStartTime = null;
reels.BaseReelComponent.prototype.reelStopTimer = null;
reels.BaseReelComponent.prototype.reelPictureVisibility = null;
reels.BaseReelComponent.prototype.reelsInitialized = null;
reels.BaseReelComponent.prototype.setReelPicturePayload = null;
reels.BaseReelComponent.prototype.firstReelInTension = null;
reels.BaseReelComponent.prototype.serverMinSpinDuration = null;
reels.BaseReelComponent.prototype.outcomeSize = null;
reels.BaseReelComponent.prototype.outcomeStartIndex = null;
reels.BaseReelComponent.prototype.initProperties = null;
reels.BaseReelComponent.prototype.reelVisible = null;
reels.BaseReelComponent.prototype.reelActive = null;
reels.BaseReelComponent.prototype.initSubscriptions = function() {
	var compositePort = this.context.getImplementedPort(reelsApi.ICompositeReelsImplementationPort);
	this.port = compositePort.getBaseReels();
	this.port.startSpin().subscribe($bind(this,this.handleStartSpin));
	this.port.stopSpin().subscribe($bind(this,this.handleStopSpin));
	this.port.setReelPicture().subscribe($bind(this,this.handleSetReelPicture));
	this.port.setReelCellsVisibility().subscribe($bind(this,this.handleSetReelCellsVisibility));
	this.port.show().subscribe($bind(this,this.handleShow));
	this.port.hide().subscribe($bind(this,this.handleHide));
	this.port.setReelSkin().subscribe($bind(this,this.handleSetReelSkin));
	this.port.setActiveReels().subscribe($bind(this,this.onSetActiveReels));
	this.port.setVisibleReels().subscribe($bind(this,this.onSetVisibleReels));
	this.port.setFireballLabels().subscribe($bind(this,this.onFireballLabels));
};
reels.BaseReelComponent.prototype.handleResumeGame = function(e) {
	console.log("[mj] ReelComponent.handleResumeGame");
	this.continueInit(e.getPayload().initializationProperties);
};
reels.BaseReelComponent.prototype.handleModelInit = function(e) {
	console.log("[mj] ReelComponent.handleModelInit");
	this.continueInit(e.getPayload());
};
reels.BaseReelComponent.prototype.continueInit = function(initProperties) {
	this.initProperties = initProperties;
	console.log("[mj] ReelComponent.continueInit");
	this.outcomeSize = initProperties.slotDefinition.reelPictureSize.reelLength;
	this.reelPictureVisibility = initProperties.slotDefinition.reelPictureVisibility.reelsInfo;
	this.initialize();
};
reels.BaseReelComponent.prototype.updateLayout = function(e) {
	console.log("[mj] ReelComponent.updateLayout handler");
	this.layoutPayload = e.getPayload();
	this.layoutPort.getComponentLayoutUpdated().publish(this.context.getInstance());
	if(this.reelsInitialized) this.view.onLayoutUpdate(this.layoutPayload); else this.initialize();
};
reels.BaseReelComponent.prototype.initialize = function() {
	console.log("[mj] ReelComponent.initialize");
	if(this.config == null) return;
	var loadedSkins = reels.ExternalService.reelSkinAssets.get(this.reelSet);
	var allSkinsLoaded = loadedSkins.length == this.config.configs.length;
	if(!this.reelsInitialized && this.layoutPayload != null && allSkinsLoaded && this.initProperties != null) {
		this.setConfigViewBuilder();
		this.setConfigSymbolMap();
		this.setInGameRPSize();
		this.initReels();
	}
};
reels.BaseReelComponent.prototype.setConfigViewBuilder = function() {
	this.config.viewBuilder = [];
	var loadedSkins = reels.ExternalService.reelSkinAssets.get(this.reelSet);
	var _g1 = 0;
	var _g = loadedSkins.length;
	while(_g1 < _g) {
		var n = _g1++;
		this.config.viewBuilder[n] = this.vbFactory.createView(loadedSkins[n]);
	}
};
reels.BaseReelComponent.prototype.setConfigSymbolMap = function() {
	this.config.symbolMap = new _hcmn_.haxe_ds_StringMap();
	var _g1 = 0;
	var _g = this.initProperties.slotDefinition.symbols.length;
	while(_g1 < _g) {
		var s = _g1++;
		this.config.symbolMap.set(this.initProperties.slotDefinition.symbols[s].id,this.initProperties.slotDefinition.symbols[s]);
	}
	if(this.config.nonBlockSymbols == null) {
		this.config.nonBlockSymbols = [];
		var $it0 = this.config.symbolMap.keys();
		while( $it0.hasNext() ) {
			var key = $it0.next();
			if(this.config.symbolMap.get(key).block == null) this.config.nonBlockSymbols.push(key);
		}
	}
};
reels.BaseReelComponent.prototype.setInGameRPSize = function() {
	if(this.outcomeSize == this.config.defaultReelConfig.cellsNum) {
		this.config.bleedOn = false;
		this.outcomeStartIndex = 1;
		this.config.inGameRPSize = this.outcomeSize + 2;
	} else {
		this.config.bleedOn = true;
		this.outcomeStartIndex = 0;
		this.config.inGameRPSize = this.outcomeSize + 1;
	}
};
reels.BaseReelComponent.prototype.initReels = function() {
	console.log("[mj] ReelComponent.initReels");
	var this1 = reels.ExternalService.displayProvider.getStages();
	var key = this.layoutPayload.containers.get("layout").stage;
	this.stage = this1.get(key);
	this.view = new reels.ReelComponentView(this.config);
	this.view.onLayoutUpdate(this.layoutPayload);
	var _g1 = 0;
	var _g = this.config.reels.length;
	while(_g1 < _g) {
		var i = _g1++;
		var reel = new reels.Reel(i,this,this.config,this.view,this.initProperties.slotDefinition.reels[i].stripes);
		this.reels.push(reel);
	}
	var _g2 = [];
	var _g21 = 0;
	var _g11 = this.config.reels.length;
	while(_g21 < _g11) {
		var i1 = _g21++;
		_g2.push(true);
	}
	this.reelActive = _g2;
	var _g12 = [];
	var _g3 = 0;
	var _g22 = this.config.reels.length;
	while(_g3 < _g22) {
		var i2 = _g3++;
		_g12.push(true);
	}
	this.reelVisible = _g12;
	if(this.setReelPicturePayload != null) this.forceReelPicture(this.setReelPicturePayload);
	this.changeState(reels.ReelComponentState.IDLE);
	this.stage.on(displayEngineApi.DisplayObjectEvents.ENTER_FRAME,$bind(this,this.updateReels));
	this.reelsInitialized = true;
};
reels.BaseReelComponent.prototype.handleStartSpin = function(e) {
	console.log("[mj] ReelComponent.handleStartSpin");
	if(this.state != reels.ReelComponentState.IDLE) return;
	this.changeState(reels.ReelComponentState.SPINNING);
	this.oldTime = new _hcmn_.Date().getTime();
	this.spinStartTime = _hcmn_.Std["int"](new _hcmn_.Date().getTime());
	var stripeLayerIds = e.getPayload().stripeLayerIds;
	var _g1 = 0;
	var _g = this.reels.length;
	while(_g1 < _g) {
		var i = _g1++;
		if(this.reelActive[i] && this.reelVisible[i]) this.reels[i].start(stripeLayerIds[i]);
	}
};
reels.BaseReelComponent.prototype.handleShow = function(e) {
	this.view.setVisible(true);
};
reels.BaseReelComponent.prototype.handleHide = function(e) {
	this.view.setVisible(false);
};
reels.BaseReelComponent.prototype.handleStopSpin = function(e) {
	var _g = this;
	if(this.state != reels.ReelComponentState.SPINNING) return;
	this.changeState(reels.ReelComponentState.STOPPING);
	this.outcomeReelPicture = e.getPayload().reelPicture;
	var tensionParams = e.getPayload().tensionParams;
	this.tensionArray = e.getPayload().tensionReels;
	this.firstReelInTension = _hcmn_.HxOverrides.indexOf(this.tensionArray,1,0);
	var reelsInTension = 0;
	var _g1 = 0;
	var _g2 = this.tensionArray.length;
	while(_g1 < _g2) {
		var t = _g1++;
		if(this.tensionArray[t] == 1) reelsInTension++;
	}
	var startDuration = this.config.reels[0].cellsNum * this.config.reels[0].cellHeight / (this.config.reels[0].defaultSpeed * this.config.reels[0].cellHeight) * 1000 | 0;
	var elapsedFromStart = _hcmn_.Std["int"](new _hcmn_.Date().getTime()) - this.spinStartTime;
	var timeForStopAll = this.reels[0].animator.get_stopDuration() + (this.config.reels.length - 1 - reelsInTension) * this.config.defaultReelConfig.stopDelay + reelsInTension * this.config.defaultReelConfig.extendedSpinDuration;
	var delay = this.serverMinSpinDuration - timeForStopAll - elapsedFromStart;
	if(delay > 0) _hcmn_.haxe_Timer.delay(function() {
		_g.triggerStopping(reelsInTension,tensionParams);
	},delay); else this.triggerStopping(reelsInTension,tensionParams);
};
reels.BaseReelComponent.prototype.triggerStopping = function(reelsInTension,tensionParams) {
	this.port.onStoppingStarted().publish(null);
	var desiredTimeToStop = 0;
	var time = new _hcmn_.Date().getTime();
	var firstReelInTensionTime = 0;
	if(tensionParams != null && tensionParams.stopInSameTime == true && tensionParams.duration != null && reelsInTension > 0) {
		var _g1 = 0;
		var _g = this.reels.length;
		while(_g1 < _g) {
			var i = _g1++;
			this.reels[i].animator.stop(this.outcomeReelPicture[i],tensionParams.duration,0,this.tensionArray[i]);
		}
	} else {
		var _g11 = 0;
		var _g2 = this.reels.length;
		while(_g11 < _g2) {
			var i1 = _g11++;
			if(!this.reelVisible[i1]) {
				if(this.reelActive[i1]) desiredTimeToStop += this.config.reels[i1].stopDelay; else desiredTimeToStop += 0;
				continue;
			}
			if(this.tensionArray[i1] != 0) desiredTimeToStop += this.config.reels[i1].extendedSpinDuration; else if(i1 != 0) desiredTimeToStop += this.config.reels[i1].stopDelay; else desiredTimeToStop = this.reels[0].animator.get_stopDuration();
			desiredTimeToStop = this.reels[i1].animator.stop(this.outcomeReelPicture[i1],desiredTimeToStop,firstReelInTensionTime,this.tensionArray[i1]);
			if(i1 == this.firstReelInTension - 1) firstReelInTensionTime = desiredTimeToStop;
		}
	}
};
reels.BaseReelComponent.prototype.updateReels = function() {
	if(this.state == reels.ReelComponentState.IDLE) return;
	var currentTime = new _hcmn_.Date().getTime();
	var elapsed_ms = currentTime - this.oldTime | 0;
	var elapsed = (currentTime - this.oldTime) * 0.001;
	this.oldTime = currentTime;
	var _g1 = 0;
	var _g = this.reels.length;
	while(_g1 < _g) {
		var i = _g1++;
		var reel = this.reels[i];
		reel.updateReel(elapsed_ms,currentTime);
	}
	this.view.sortBleed();
};
reels.BaseReelComponent.prototype.onReelStopped = function(pos) {
	var stoppedPicture;
	if(this.config.cascadingReels) stoppedPicture = this.reels[pos].animator.reelPicture.cells.slice(this.outcomeStartIndex,this.outcomeStartIndex + this.config.reels[pos].cellsNum); else stoppedPicture = this.reels[pos].animator.reelPicture.cells.slice(this.outcomeStartIndex,this.outcomeStartIndex + this.outcomeSize);
	reels.ExternalService.testableLogger.info("reelPicture",{ pos : pos, cells : stoppedPicture});
	var resultOK = this.outcomeReelPicture[pos].toString() == stoppedPicture.toString();
	var msg;
	msg = "[mj][stopped " + pos + "] server:" + _hcmn_.Std.string(this.outcomeReelPicture[pos]) + " > " + _hcmn_.Std.string(stoppedPicture) + " > " + (resultOK?"OK":"ERROR");
	if(resultOK) console.log(msg); else console.log("%c" + msg,"color:white;background:red;");
	this.port.onReelStopped().publish(pos);
};
reels.BaseReelComponent.prototype.onSpinStopped = function() {
	this.changeState(reels.ReelComponentState.IDLE);
	var dur = _hcmn_.Std["int"](new _hcmn_.Date().getTime()) - this.spinStartTime;
	console.log("[mj] Spin stopped for " + dur + "ms");
	this.port.onSpinStopped().publish(null);
};
reels.BaseReelComponent.prototype.onStartSpinReelPictureExit = function(pos) {
	this.port.onStartSpinReelPictureExit().publish(pos);
};
reels.BaseReelComponent.prototype.handleSetReelPicture = function(e) {
	this.setReelPicturePayload = e.getPayload();
	if(!this.reelsInitialized) return;
	if(this.state != reels.ReelComponentState.IDLE) {
		this.changeState(reels.ReelComponentState.IDLE);
		var _g1 = 0;
		var _g = this.reels.length;
		while(_g1 < _g) {
			var i = _g1++;
			this.reels[i].animator.resetOnAbortEnd();
		}
	}
	this.forceReelPicture(this.setReelPicturePayload);
	this.setReelPicturePayload = null;
};
reels.BaseReelComponent.prototype.forceReelPicture = function(pic) {
	var _g1 = 0;
	var _g = this.reels.length;
	while(_g1 < _g) {
		var i = _g1++;
		this.reels[i].animator.forceReelPicture(pic[i]);
	}
	this.view.sortBleed();
};
reels.BaseReelComponent.prototype.handleSetReelSkin = function(e) {
	console.log("setReelSkin:" + e.getPayload());
	if(e.getPayload() > this.config.configs.length - 1) {
		console.log("[mj] setReelSkin error: reelSkin index out of bounds");
		return;
	}
	var _g1 = 0;
	var _g = this.reels.length;
	while(_g1 < _g) {
		var i = _g1++;
		var reel = this.reels[i];
		var _g3 = 0;
		var _g2 = reel.view.cells.length;
		while(_g3 < _g2) {
			var j = _g3++;
			reel.view.cells[j].loadSkin(e.getPayload());
		}
	}
};
reels.BaseReelComponent.prototype.handleSetReelCellsVisibility = function(e) {
	var visibility_info = e.getPayload();
	var _g1 = 0;
	var _g = this.reels.length;
	while(_g1 < _g) {
		var i = _g1++;
		var cells = this.reels[i].view.cells;
		var _g3 = 0;
		var _g2 = cells.length;
		while(_g3 < _g2) {
			var j = _g3++;
			var vis_info = visibility_info[i][j - 1];
			if(vis_info != null && vis_info == 1) {
				var cell = cells[j];
				cell.displayObject.setVisible(false);
				var block = reels.ReelsConfigExtension.getBlock(this.config,cell.getSymbolId());
				if(block != null) {
					var symbolInBlock;
					symbolInBlock = (function($this) {
						var $r;
						var x = cell.getSymbolId();
						$r = _hcmn_.HxOverrides.lastIndexOf(block,x,block.length - 1);
						return $r;
					}(this)) + 1;
					var m = j + 1;
					while(symbolInBlock < block.length && cells[m] != null) {
						cells[m].displayObject.setVisible(false);
						m++;
						symbolInBlock++;
					}
				}
			}
		}
	}
};
reels.BaseReelComponent.prototype.changeState = function(state) {
	this.state = state;
};
reels.BaseReelComponent.prototype.onSetVisibleReels = function(e) {
	var visible = e.getPayload();
	this.view.setReelVisibility(visible);
	var _g = [];
	var _g2 = 0;
	var _g1 = this.reels.length;
	while(_g2 < _g1) {
		var i = _g2++;
		_g.push(visible[i] == 1);
	}
	this.reelVisible = _g;
};
reels.BaseReelComponent.prototype.onSetActiveReels = function(e) {
	var active = e.getPayload();
	var _g = [];
	var _g2 = 0;
	var _g1 = this.reels.length;
	while(_g2 < _g1) {
		var i = _g2++;
		_g.push(_hcmn_.HxOverrides.indexOf(active,i,0) >= 0);
	}
	this.reelActive = _g;
};
reels.BaseReelComponent.prototype.onFireballLabels = function(e) {
	var _g1 = 0;
	var _g = this.reels.length;
	while(_g1 < _g) {
		var i = _g1++;
		this.reels[i].view.setFireballLabels(e.getPayload());
	}
};
reels.BaseReelComponent.prototype.__class__ = reels.BaseReelComponent;
reels.BonusReelComponent = function(context,vbFactory,reelSet) {
	this.activeIds = [];
	reels.BaseReelComponent.call(this,context,vbFactory,reelSet);
};
reels.BonusReelComponent.__name__ = ["reels","BonusReelComponent"];
reels.BonusReelComponent.__super__ = reels.BaseReelComponent;
for(var k in reels.BaseReelComponent.prototype ) reels.BonusReelComponent.prototype[k] = reels.BaseReelComponent.prototype[k];
reels.BonusReelComponent.prototype.baseReelPicture = null;
reels.BonusReelComponent.prototype.tensionReels = null;
reels.BonusReelComponent.prototype.activeIds = null;
reels.BonusReelComponent.prototype.numStoppedReels = null;
reels.BonusReelComponent.prototype.initSubscriptions = function() {
	var compositePort = this.context.getImplementedPort(reelsApi.ICompositeReelsImplementationPort);
	compositePort.getBaseReels().stopSpin().subscribe($bind(this,this.onBaseReelsStopSpin));
	compositePort.getBaseReels().setReelPicture().subscribe($bind(this,this.onBaseReelsSetReelPicture));
	if(this.isFreeSpinReels()) this.port = compositePort.getFreeSpinReels(); else this.port = compositePort.getBonusReels();
	this.port.show().subscribe($bind(this,this.handleShow));
	this.port.hide().subscribe($bind(this,this.handleHide));
	this.port.setReelPicture().subscribe($bind(this,this.handleSetReelPicture));
	this.port.startSpin().subscribe($bind(this,this.handleStartSpin));
	this.port.stopSpin().subscribe($bind(this,this.handleStopSpin));
	this.port.setVisibleReels().subscribe($bind(this,this.onSetVisibleReels));
	this.port.setActiveReels().subscribe($bind(this,this.onSetActiveReels));
	this.port.setFireballLabels().subscribe($bind(this,this.onFireballLabels));
};
reels.BonusReelComponent.prototype.isCashEruptionReels = function() {
	return this.reelSet == reels.ReelSet.BONUS_GAME;
};
reels.BonusReelComponent.prototype.isFreeSpinReels = function() {
	return this.reelSet == reels.ReelSet.FREE_SPINS;
};
reels.BonusReelComponent.prototype.setInGameRPSize = function() {
	this.config.bleedOn = true;
	this.config.inGameRPSize = 3;
	this.outcomeStartIndex = 0;
};
reels.BonusReelComponent.prototype.initReels = function() {
	this.view = new reels.ReelComponentView(this.config);
	this.view.onLayoutUpdate(this.layoutPayload);
	var _g1 = 0;
	var _g = this.config.reels.length;
	while(_g1 < _g) {
		var i = _g1++;
		var parentReelId = i % 5;
		var reel = new reels.Reel(i,this,this.config,this.view,this.initProperties.slotDefinition.reels[parentReelId].stripes);
		reel.onReelStopped = (function(f,a1) {
			return function() {
				f(a1);
			};
		})($bind(this,this.onBonusReelStopped),i);
		reel.onSpinStopped = function() {
		};
		reel.onStartSpinReelPictureExit = function() {
		};
		this.reels.push(reel);
	}
	this.view.setVisible(false);
	this.changeState(reels.ReelComponentState.IDLE);
	var this1 = reels.ExternalService.displayProvider.getStages();
	var key = this.layoutPayload.containers.get("layout").stage;
	this.stage = this1.get(key);
	this.stage.on(displayEngineApi.DisplayObjectEvents.ENTER_FRAME,$bind(this,this.updateReels));
	if(this.isFreeSpinReels()) this.activeIds = [0];
	if(this.baseReelPicture != null) this.applyBaseReelPicture();
	this.reelsInitialized = true;
};
reels.BonusReelComponent.prototype.onSetActiveReels = function(e) {
	this.activeIds = e.getPayload();
};
reels.BonusReelComponent.prototype.handleStartSpin = function(e) {
	var stripeLayerId = 0;
	var payload = e.getPayload();
	if(payload != null && payload.stripeLayerIds != null && payload.stripeLayerIds.length > 0) stripeLayerId = payload.stripeLayerIds[0];
	this.startSpin(stripeLayerId);
};
reels.BonusReelComponent.prototype.startSpin = function(stripeLayerId) {
	if(this.activeIds.length == 0 || this.activeIds == null) {
		console.log("no active reels!");
		return;
	}
	if(this.state != reels.ReelComponentState.IDLE) return;
	this.changeState(reels.ReelComponentState.SPINNING);
	this.oldTime = new _hcmn_.Date().getTime();
	this.spinStartTime = _hcmn_.Std["int"](new _hcmn_.Date().getTime());
	var _g = 0;
	var _g1 = this.activeIds;
	while(_g < _g1.length) {
		var i = _g1[_g];
		++_g;
		this.reels[i].start(stripeLayerId);
	}
};
reels.BonusReelComponent.prototype.handleStopSpin = function(e) {
	this.tensionReels = e.getPayload().tensionReels;
	this.stopSpin(this.adjustReelPicture(e.getPayload().reelPicture));
};
reels.BonusReelComponent.prototype.stopSpin = function(reelPicture) {
	if(this.activeIds == null || this.activeIds.length != reelPicture.length) {
		console.log("wrong reel picture length " + reelPicture.length + "!, expected: " + this.activeIds.length);
		return;
	}
	if(this.state != reels.ReelComponentState.SPINNING) return;
	this.changeState(reels.ReelComponentState.STOPPING);
	this.numStoppedReels = 0;
	if(this.config.useStoppingGroups) this.stopReelsInGroups(reelPicture); else this.stopReelsRegular(reelPicture);
};
reels.BonusReelComponent.prototype.stopReelsInGroups = function(reelPicture) {
	var desiredTimeToStop = this.reels[this.activeIds[0]].animator.get_stopDuration();
	var prevReelTime = 0;
	var prevReelId = -1;
	var _g1 = 0;
	var _g = this.activeIds.length;
	while(_g1 < _g) {
		var i = _g1++;
		var reelId = this.activeIds[i];
		if(prevReelId >= 0 && this.config.stoppingGroups[reelId] != this.config.stoppingGroups[prevReelId]) desiredTimeToStop = prevReelTime + this.config.stoppingGroupDelay;
		desiredTimeToStop += this.getExtendedSpinDuration(reelId);
		prevReelTime = this.reels[reelId].animator.stop(reelPicture[i],desiredTimeToStop,1,this.getReelTension(i));
		prevReelId = reelId;
	}
};
reels.BonusReelComponent.prototype.stopReelsRegular = function(reelPicture) {
	var desiredTimeToStop = 0;
	var _g1 = 0;
	var _g = this.activeIds.length;
	while(_g1 < _g) {
		var i = _g1++;
		var reelId = this.activeIds[i];
		if(i != 0) desiredTimeToStop += this.config.reels[reelId].stopDelay; else desiredTimeToStop = this.reels[reelId].animator.get_stopDuration();
		desiredTimeToStop += this.getExtendedSpinDuration(reelId);
		desiredTimeToStop = this.reels[reelId].animator.stop(reelPicture[i],desiredTimeToStop,1,this.getReelTension(i));
	}
};
reels.BonusReelComponent.prototype.getReelTension = function(reelId) {
	if(this.tensionReels == null) return 0;
	if(this.tensionReels.length != this.activeIds.length) {
		console.log("wrong tensionReels length " + this.tensionReels.length + "!, expected: " + this.activeIds.length);
		return 0;
	}
	return this.tensionReels[_hcmn_.HxOverrides.indexOf(this.activeIds,reelId,0)];
};
reels.BonusReelComponent.prototype.getExtendedSpinDuration = function(reelId) {
	if(this.getReelTension(reelId) == 0) return 0; else return this.config.reels[reelId].extendedSpinDuration;
};
reels.BonusReelComponent.prototype.updateReels = function() {
	if(this.state == reels.ReelComponentState.IDLE) return;
	var currentTime = new _hcmn_.Date().getTime();
	var elapsed_ms = currentTime - this.oldTime | 0;
	this.oldTime = currentTime;
	var _g = 0;
	var _g1 = this.reels;
	while(_g < _g1.length) {
		var reel = _g1[_g];
		++_g;
		reel.updateReel(elapsed_ms,currentTime);
	}
	this.view.sortBleed();
};
reels.BonusReelComponent.prototype.onBonusReelStopped = function(reelID) {
	reels.ExternalService.busChanel.publish("reels:" + _hcmn_.Std.string(this.reelSet) + ":reelStopped",{ id : reelID, index : _hcmn_.HxOverrides.indexOf(this.activeIds,reelID,0)});
	this.numStoppedReels++;
	var isLastReel = this.numStoppedReels == this.activeIds.length;
	if(isLastReel) this.onSpinStopped();
};
reels.BonusReelComponent.prototype.handleSetReelPicture = function(e) {
	if(this.state != reels.ReelComponentState.IDLE) this.stopImmediately(this.adjustReelPicture(e.getPayload())); else this.forceReelPicture(this.adjustReelPicture(e.getPayload()));
};
reels.BonusReelComponent.prototype.stopImmediately = function(reelPicture) {
	this.changeState(reels.ReelComponentState.IDLE);
	var _g1 = 0;
	var _g = this.activeIds.length;
	while(_g1 < _g) {
		var i = _g1++;
		var reelId = this.activeIds[i];
		this.reels[reelId].animator.resetOnAbortEnd();
		this.reels[reelId].animator.forceReelPicture(reelPicture[i]);
	}
};
reels.BonusReelComponent.prototype.adjustReelPicture = function(reelPicture) {
	var _g1 = this;
	var result = [];
	var _g = 0;
	while(_g < reelPicture.length) {
		var reel = reelPicture[_g];
		++_g;
		result.push(_hcmn_.Lambda.array(_hcmn_.Lambda.map(reel,function(s) {
			if(s != "") return s; else return _g1.getRandomNonBlockSymbol();
		})));
	}
	return result;
};
reels.BonusReelComponent.prototype.getRandomNonBlockSymbol = function() {
	return this.config.nonBlockSymbols[_hcmn_.Std.random(this.config.nonBlockSymbols.length)];
};
reels.BonusReelComponent.prototype.symbolToReel = function(symbol) {
	return [this.getRandomNonBlockSymbol(),symbol,this.getRandomNonBlockSymbol()];
};
reels.BonusReelComponent.prototype.applyBaseReelPicture = function() {
	if(this.isCashEruptionReels()) {
		var bonusReelPic = [];
		var _g1 = 0;
		var _g = this.baseReelPicture.length;
		while(_g1 < _g) {
			var i = _g1++;
			var _g3 = 0;
			var _g2 = this.baseReelPicture[i].length;
			while(_g3 < _g2) {
				var j = _g3++;
				bonusReelPic.push(this.symbolToReel(this.baseReelPicture[i][j]));
			}
		}
		this.forceReelPicture(bonusReelPic);
	}
};
reels.BonusReelComponent.prototype.onBaseReelsStopSpin = function(e) {
	this.baseReelPicture = e.getPayload().reelPicture;
	this.applyBaseReelPicture();
};
reels.BonusReelComponent.prototype.onBaseReelsSetReelPicture = function(e) {
	this.baseReelPicture = e.getPayload();
	this.applyBaseReelPicture();
};
reels.BonusReelComponent.prototype.__class__ = reels.BonusReelComponent;
reels.CompositeReelComponent = function(context,vbFactory) {
	this.baseReelComponent = new reels.BaseReelComponent(context,vbFactory,reels.ReelSet.BASE_GAME);
	this.bonusReelComponent = new reels.BonusReelComponent(context,vbFactory,reels.ReelSet.BONUS_GAME);
	this.freeSpinReelComponent = new reels.BonusReelComponent(context,vbFactory,reels.ReelSet.FREE_SPINS);
};
reels.CompositeReelComponent.__name__ = ["reels","CompositeReelComponent"];
reels.CompositeReelComponent.prototype.baseReelComponent = null;
reels.CompositeReelComponent.prototype.bonusReelComponent = null;
reels.CompositeReelComponent.prototype.freeSpinReelComponent = null;
reels.CompositeReelComponent.prototype.__class__ = reels.CompositeReelComponent;
reels.ExternalService = function() { };
reels.ExternalService.__name__ = ["reels","ExternalService"];
reels.ExternalService.displayProvider = null;
reels.ExternalService.assetRegistry = null;
reels.ExternalService.testableLogger = null;
reels.ExternalService.bus = null;
reels.ExternalService.busChanel = null;
reels.ExternalService.uiHelper = null;
reels.ExternalService.initialize = function(context) {
	reels.ExternalService.displayProvider = context.getAnyService(displayEngineApi.IDisplayProvider,null);
	reels.ExternalService.assetRegistry = context.getAnyService(clientkernelLoaderApi.IAssetRegistry,null);
	reels.ExternalService.bus = context.getAnyService(clientkernelEventbusApi.IEventBus,null);
	reels.ExternalService.busChanel = reels.ExternalService.bus.getChannel("GFBus");
	var testable = context.getAnyService(clientkernelTestableApi.ITestable,null);
	reels.ExternalService.testableLogger = testable.getLogger(context);
	reels.ExternalService.uiHelper = uiHelper.UiHelper.getUiHelper(reels.ExternalService.displayProvider);
};
reels.ExternalService.loadReelSetAssets = function(name,reelSet,onComplete) {
	reels.ExternalService.reelSkinAssets.set(reelSet,[]);
	reels.ExternalService.loadAsset(name,function(data) {
		var config = reels.ReelsConfig.create(data);
		reels.ExternalService.configs.set(reelSet,config);
		reels.ExternalService.loadReelSkinAssets(config,reelSet,onComplete);
	});
};
reels.ExternalService.loadReelSkinAssets = function(reelsConfig,reelSet,onComplete) {
	var assets = [];
	var _g1 = 0;
	var _g = reelsConfig.configs.length;
	while(_g1 < _g) {
		var i = [_g1++];
		reels.ExternalService.loadAsset(reelsConfig.configs[i[0]],(function(i) {
			return function(vb) {
				assets[i[0]] = vb;
				if(assets.length == reelsConfig.configs.length) onComplete();
			};
		})(i));
	}
	reels.ExternalService.reelSkinAssets.set(reelSet,assets);
};
reels.ExternalService.loadAsset = function(id,callback) {
	reels.ExternalService.assetRegistry.getAsset(id).getContent().then(function(data) {
		callback(data);
	});
};
reels.ExternalService.prototype.__class__ = reels.ExternalService;
reels.Reel = function(pos,parent,config,parentView,stripes_arr) {
	this.component = parent;
	this.pos = pos;
	this.view = new reels.ReelView(pos,config);
	this.view.addCellToBleedLayer = (function(f,a1) {
		return function(a2) {
			f(a1,a2);
		};
	})($bind(parentView,parentView.addCellToBleedLayer),pos);
	this.view.removeCellFromBleedLayer = (function(f1,a11) {
		return function(a21) {
			f1(a11,a21);
		};
	})($bind(parentView,parentView.removeCellFromBleedLayer),pos);
	parentView.addReel(this);
	this.state = reels.ReelState.IDLE;
	this.animator = new reels.ReelAnimator(this,config,stripes_arr);
};
reels.Reel.__name__ = ["reels","Reel"];
reels.Reel.prototype.pos = null;
reels.Reel.prototype.view = null;
reels.Reel.prototype.animator = null;
reels.Reel.prototype.component = null;
reels.Reel.prototype.state = null;
reels.Reel.prototype.updateReel = function(elapsed_ms,current_time) {
	if(this.state != reels.ReelState.IDLE) this.animator.updateReel(elapsed_ms,current_time);
};
reels.Reel.prototype.start = function(stripe_layer_id) {
	this.view.setAllVisible();
	this.animator.start(stripe_layer_id);
};
reels.Reel.prototype.onReelStopped = function() {
	this.component.onReelStopped(this.pos);
};
reels.Reel.prototype.onSpinStopped = function() {
	this.component.onSpinStopped();
};
reels.Reel.prototype.onStartSpinReelPictureExit = function() {
	this.component.onStartSpinReelPictureExit(this.pos);
};
reels.Reel.prototype.__class__ = reels.Reel;
reels.ReelAnimator = function(reel,config,stripes_arr) {
	this.stopped = false;
	this.reelPos = 0;
	this.reelIndex = 0;
	this.config = config;
	this.reel = reel;
	this.reel_config = config.reels[reel.pos];
	this.default_speed_px_ms = this.reel_config.defaultSpeed * this.reel_config.cellHeight * 0.001;
	this.tension_speed_px_ms = this.reel_config.extendedSpinSpeed * this.reel_config.cellHeight * 0.001;
	this.reelPicture = new reels.ReelPicture();
	this.stoppingFunction = new reels.CubicSpline(this.reel_config.stoppingFunction,this.reel_config.cellHeight);
	this.startingFunction = new reels.CubicSpline(this.reel_config.startingFunction,this.reel_config.cellHeight);
	this.stripes = [];
	var _g1 = 0;
	var _g = stripes_arr.length;
	while(_g1 < _g) {
		var i = _g1++;
		this.stripes.push(stripes_arr[i].symbols);
	}
};
reels.ReelAnimator.__name__ = ["reels","ReelAnimator"];
reels.ReelAnimator.prototype.reelPicture = null;
reels.ReelAnimator.prototype.stopDuration = null;
reels.ReelAnimator.prototype.startDuration = null;
reels.ReelAnimator.prototype.reel = null;
reels.ReelAnimator.prototype.config = null;
reels.ReelAnimator.prototype.default_speed_px_ms = null;
reels.ReelAnimator.prototype.tension_speed_px_ms = null;
reels.ReelAnimator.prototype.reelIndex = null;
reels.ReelAnimator.prototype.reelPos = null;
reels.ReelAnimator.prototype.stripes = null;
reels.ReelAnimator.prototype.active_stripe = null;
reels.ReelAnimator.prototype.used_stripe = null;
reels.ReelAnimator.prototype.used_stripe_length = null;
reels.ReelAnimator.prototype.used_stripe_length_px = null;
reels.ReelAnimator.prototype.buffer = null;
reels.ReelAnimator.prototype.stopPosition = null;
reels.ReelAnimator.prototype.bufferIndex = null;
reels.ReelAnimator.prototype.bufferPos = null;
reels.ReelAnimator.prototype.stopped = null;
reels.ReelAnimator.prototype.lastStopReelPos = null;
reels.ReelAnimator.prototype.reel_config = null;
reels.ReelAnimator.prototype.stoppingFunction = null;
reels.ReelAnimator.prototype.startingFunction = null;
reels.ReelAnimator.prototype.stop_time_bookmark = null;
reels.ReelAnimator.prototype.start_time_bookmark = null;
reels.ReelAnimator.prototype.stop_time_buffer_pos = null;
reels.ReelAnimator.prototype.start_time_buffer_pos = null;
reels.ReelAnimator.prototype.time1 = null;
reels.ReelAnimator.prototype.dist1 = null;
reels.ReelAnimator.prototype.time2 = null;
reels.ReelAnimator.prototype.dist2 = null;
reels.ReelAnimator.prototype.time3 = null;
reels.ReelAnimator.prototype.dist3 = null;
reels.ReelAnimator.prototype.total_stopping_time = null;
reels.ReelAnimator.prototype.total_starting_time = null;
reels.ReelAnimator.prototype.outcomeExitDist = null;
reels.ReelAnimator.prototype.outcomeEnterDist = null;
reels.ReelAnimator.prototype.currentTime = null;
reels.ReelAnimator.prototype.forceReelPicture = function(picture) {
	this.reelPicture.cells = picture.slice();
	while(this.reelPicture.cells.length < this.config.inGameRPSize) {
		var len = this.reelPicture.cells.length;
		var dif = this.config.inGameRPSize % len;
		if(dif == 1) {
			var symbol_id = this.reelPicture.cells[len - 1];
			var block = reels.ReelsConfigExtension.getBlock(this.config,symbol_id);
			if(block != null) {
				var symbolInBlock = _hcmn_.HxOverrides.lastIndexOf(block,symbol_id,block.length - 1) + 1;
				if(symbolInBlock == block.length) this.reelPicture.cells.push(this.getRandomNonBlockSymbol()); else this.reelPicture.cells.push(block[symbolInBlock]);
			} else this.reelPicture.cells.push(this.getRandomNonBlockSymbol());
		} else this.reelPicture.cells.unshift(this.getSymbolToAddOnTop());
	}
	this.reelPicture.offset = 0;
	this.reel.view.update(this.reelPicture);
};
reels.ReelAnimator.prototype.getSymbolToAddOnTop = function() {
	var topSymbol = this.reelPicture.cells[0];
	var block = reels.ReelsConfigExtension.getBlock(this.config,topSymbol,this.active_stripe);
	if(block == null) return this.getRandomNonBlockSymbol();
	if(this.isStacked(block) && this.calculateStackLengthOnReel(topSymbol) < block.length) return topSymbol;
	var posInBlock = _hcmn_.HxOverrides.indexOf(block,topSymbol,0);
	if(posInBlock > 0) return block[posInBlock - 1];
	return this.getRandomNonBlockSymbol();
};
reels.ReelAnimator.prototype.calculateStackLengthOnReel = function(symbolId) {
	var index = 0;
	while(index < this.reelPicture.cells.length && this.reelPicture.cells[index] == symbolId) index++;
	return index;
};
reels.ReelAnimator.prototype.activateReelStripe = function(stripe_id) {
	this.active_stripe = stripe_id;
	this.setUsedStripe();
};
reels.ReelAnimator.prototype.changeReelState = function(state) {
	this.reel.state = state;
	this.setUsedStripe();
};
reels.ReelAnimator.prototype.setUsedStripe = function() {
	var _g = this.reel.state;
	switch(_g[1]) {
	case 0:case 2:
		this.used_stripe = this.stripes[this.active_stripe];
		break;
	case 1:case 3:
		this.used_stripe = this.buffer;
		break;
	default:
		this.used_stripe = this.stripes[this.active_stripe];
	}
	if(this.used_stripe != null) {
		this.used_stripe_length = this.used_stripe.length;
		this.used_stripe_length_px = this.used_stripe_length * this.reel_config.cellHeight;
	}
};
reels.ReelAnimator.prototype.calculateReelPicture = function(stripe_index,stripe_pos) {
	this.reelPicture.cells = this.getImageFromUsedStripe(stripe_index);
	this.reelPicture.offset = stripe_pos % this.reel_config.cellHeight;
	this.reel.view.update(this.reelPicture);
};
reels.ReelAnimator.prototype.getImageFromUsedStripe = function(stripe_index) {
	var image = [];
	var _g1 = 0;
	var _g = this.config.inGameRPSize;
	while(_g1 < _g) {
		var i = _g1++;
		var index = this.checkIndex(stripe_index + i - 1,this.used_stripe_length);
		image[i] = this.used_stripe[index];
	}
	return image;
};
reels.ReelAnimator.prototype.getImageFromStripe = function(stripe_index,stripe) {
	var arr_len = stripe.length;
	var image = [];
	var _g1 = 0;
	var _g = this.config.inGameRPSize;
	while(_g1 < _g) {
		var i = _g1++;
		var index = this.checkIndex(stripe_index + i - 1,arr_len);
		image[i] = stripe[index];
	}
	return image;
};
reels.ReelAnimator.prototype.stop = function(img,desiredTimeToStop,firstReelInTensionTime,tension) {
	if(firstReelInTensionTime != 0 && tension == 1) {
		this.time1 = firstReelInTensionTime;
		this.dist1 = this.time1 * this.default_speed_px_ms;
		this.time2 = desiredTimeToStop - this.time1 - this.stoppingFunction.total_time;
		this.dist2 = this.time2 * this.tension_speed_px_ms | 0;
	} else {
		this.time2 = 0;
		this.dist2 = 0;
		this.time1 = desiredTimeToStop - this.stoppingFunction.total_time;
		this.dist1 = this.time1 * this.default_speed_px_ms;
	}
	var symbols_total = _hcmn_.Math.ceil((this.dist1 + this.dist2 + this.stoppingFunction.distance) / this.reel_config.cellHeight);
	if(symbols_total < img.length) symbols_total = img.length;
	var offset;
	if(this.config.bleedOn) offset = 0; else offset = 1;
	var total_dist = (symbols_total + offset) * this.reel_config.cellHeight + this.reelPicture.offset;
	this.dist1 = total_dist - this.stoppingFunction.distance - this.dist2;
	this.time1 = this.dist1 / this.default_speed_px_ms | 0;
	this.buffer = [];
	var stopPositionFound = this.findStopPositionIndex(img);
	if(stopPositionFound) {
		this.buffer.push(this.used_stripe[this.checkIndex(this.reelIndex - 3,this.used_stripe_length)]);
		this.buffer.push(this.used_stripe[this.checkIndex(this.reelIndex - 2,this.used_stripe_length)]);
		this.buffer.push(this.used_stripe[this.checkIndex(this.reelIndex - 1,this.used_stripe_length)]);
	} else {
		this.buffer.push(this.getRandomNonBlockSymbol());
		this.buffer.push(this.getRandomNonBlockSymbol());
		this.buffer.push(this.getRandomNonBlockSymbol());
	}
	this.buffer = this.buffer.concat(img.slice());
	var symbols_to_add = symbols_total - img.length;
	var lastSymbolInOutcome = this.buffer[this.buffer.length - 1];
	var _block = reels.ReelsConfigExtension.getBlock(this.config,lastSymbolInOutcome,this.active_stripe);
	var stacked = this.isStacked(_block);
	if(_block != null) {
		var _blockPartToAdd;
		if(!stacked) _blockPartToAdd = _block.slice(_hcmn_.HxOverrides.indexOf(_block,lastSymbolInOutcome,0) + 1); else {
			var stackedCountInOutcome = 0;
			var currentSymbolIndex = this.buffer.length - 1;
			while(currentSymbolIndex >= 0 && this.buffer[currentSymbolIndex] == lastSymbolInOutcome) {
				stackedCountInOutcome++;
				currentSymbolIndex--;
			}
			_blockPartToAdd = _block.slice(stackedCountInOutcome);
		}
		if(_blockPartToAdd.length > 0) {
			this.buffer = this.buffer.concat(_blockPartToAdd);
			symbols_to_add -= _blockPartToAdd.length;
		}
	}
	var blockCandidateInReelPicture = this.reelPicture.cells[0];
	var blockCandidate = [];
	var _block1 = reels.ReelsConfigExtension.getBlock(this.config,blockCandidateInReelPicture,this.active_stripe);
	var stacked1 = this.isStacked(_block1);
	if(_block1 != null) {
		if(!stacked1) blockCandidate = _block1.slice(0,_hcmn_.HxOverrides.indexOf(_block1,blockCandidateInReelPicture,0)); else {
			var stackedCountInRP = 0;
			var currentSymbolIndex1 = 0;
			while(currentSymbolIndex1 < this.reelPicture.cells.length && this.reelPicture.cells[currentSymbolIndex1] == blockCandidateInReelPicture) {
				stackedCountInRP++;
				currentSymbolIndex1++;
			}
			blockCandidate = _block1.slice(stackedCountInRP);
		}
		if(blockCandidate.length > 0) symbols_to_add -= blockCandidate.length;
	}
	if(symbols_to_add < 0) {
		var distanceToAdd = -symbols_to_add * this.reel_config.cellHeight;
		this.dist1 += distanceToAdd;
		var addedTime = distanceToAdd / this.default_speed_px_ms | 0;
		this.time1 += addedTime;
		this.total_stopping_time + addedTime;
	} else while(symbols_to_add > 0) {
		this.buffer.push(this.getRandomNonBlockSymbol());
		symbols_to_add--;
	}
	if(blockCandidate.length > 0) this.buffer = this.buffer.concat(blockCandidate);
	this.buffer = this.buffer.concat(this.reelPicture.cells);
	this.bufferIndex = this.buffer.length - this.reelPicture.cells.length + 1;
	this.bufferPos = this.bufferIndex * this.reel_config.cellHeight + this.reelPicture.offset;
	this.total_stopping_time = this.time1 + this.time2 + this.stoppingFunction.total_time;
	this.stop_time_bookmark = new _hcmn_.Date().getTime();
	this.stop_time_buffer_pos = this.bufferPos;
	console.log("[mj][stop  " + this.reel.pos + "]     outcome:" + _hcmn_.Std.string(img));
	console.log("[mj][stop  " + this.reel.pos + "] curentState:" + _hcmn_.Std.string(this.reelPicture.cells));
	console.log("[mj][stop  " + this.reel.pos + "]      buffer:" + _hcmn_.Std.string(this.buffer));
	this.outcomeEnterDist = total_dist - this.reel_config.cellHeight * (this.reel_config.cellsNum - 0.5);
	this.changeReelState(reels.ReelState.STOPPING);
	return this.total_stopping_time;
};
reels.ReelAnimator.prototype.start = function(stripe_id) {
	this.activateReelStripe(stripe_id);
	this.buffer = [];
	this.buffer = this.reelPicture.cells.slice();
	this.reelIndex -= this.reelPicture.cells.length;
	this.reelIndex = this.checkIndex(this.reelIndex,this.used_stripe_length);
	var added_symbols = 0;
	var blockCandidateInReelPicture = this.reelPicture.cells[0];
	var _block = reels.ReelsConfigExtension.getBlock(this.config,blockCandidateInReelPicture,this.active_stripe);
	var stacked = this.isStacked(_block);
	if(_block != null) {
		if(!stacked) {
			if(blockCandidateInReelPicture != _block[0]) {
				var blockCandidate = _block.slice(0,_hcmn_.HxOverrides.indexOf(_block,blockCandidateInReelPicture,0));
				this.buffer = blockCandidate.concat(this.buffer);
				added_symbols += blockCandidate.length;
			}
		} else {
			var stackedCountInRP = 0;
			var currentSymbolIndex = 0;
			while(currentSymbolIndex < this.reelPicture.cells.length && this.reelPicture.cells[currentSymbolIndex] == blockCandidateInReelPicture) {
				stackedCountInRP++;
				currentSymbolIndex++;
			}
			var blockCandidate1 = _block.slice(stackedCountInRP);
			this.buffer = blockCandidate1.concat(this.buffer);
			added_symbols += blockCandidate1.length;
		}
	}
	var activeStripeCandidate = this.getImageFromStripe(this.reelIndex,this.used_stripe);
	var activeStripeLastSymbol = activeStripeCandidate[activeStripeCandidate.length - 1];
	while(reels.ReelsConfigExtension.getBlock(this.config,activeStripeLastSymbol,this.active_stripe) != null) {
		this.reelIndex--;
		activeStripeCandidate = this.getImageFromStripe(this.reelIndex,this.used_stripe);
		activeStripeLastSymbol = activeStripeCandidate[activeStripeCandidate.length - 1];
	}
	activeStripeCandidate.unshift(this.used_stripe[this.checkIndex(this.reelIndex - 2,this.used_stripe_length)]);
	this.buffer = activeStripeCandidate.concat(this.buffer);
	this.bufferIndex = this.buffer.length - this.reelPicture.cells.length + 1;
	this.bufferPos = this.bufferIndex * this.reel_config.cellHeight;
	this.reelPos = this.reelIndex * this.reel_config.cellHeight;
	var symbols_to_travel = this.reelPicture.cells.length + added_symbols;
	var total_starting_distance = symbols_to_travel * this.reel_config.cellHeight;
	this.dist1 = total_starting_distance - this.startingFunction.distance;
	this.time1 = this.dist1 / this.default_speed_px_ms | 0;
	this.start_time_bookmark = new _hcmn_.Date().getTime();
	this.start_time_buffer_pos = this.bufferPos;
	console.log("[mj][start " + this.reel.pos + "] curentState:" + _hcmn_.Std.string(this.reelPicture.cells));
	console.log("[mj][start " + this.reel.pos + "]      buffer:" + _hcmn_.Std.string(this.buffer));
	this.outcomeExitDist = this.reel_config.cellHeight * (this.reel_config.cellsNum + 1);
	this.changeReelState(reels.ReelState.STARTING);
};
reels.ReelAnimator.prototype.updateReel = function(elapsed_ms,currentTime) {
	this.currentTime = currentTime;
	if(this.used_stripe == null) {
		console.log("[mj] used_stripe==null");
		return;
	}
	if(this.reel.state == reels.ReelState.STOPPING) {
		var elapsed_from_stop = currentTime - this.stop_time_bookmark | 0;
		var end = false;
		var elapsed_dist;
		if(elapsed_from_stop < this.time1) elapsed_dist = elapsed_from_stop * this.default_speed_px_ms; else if(elapsed_from_stop < this.time1 + this.time2) elapsed_dist = this.dist1 + (elapsed_from_stop - this.time1) * this.tension_speed_px_ms; else if(elapsed_from_stop < this.total_stopping_time) elapsed_dist = this.dist1 + this.dist2 + this.stoppingFunction.map.h[elapsed_from_stop - this.time1 - this.time2]; else {
			elapsed_dist = this.dist1 + this.dist2 + this.stoppingFunction.distance;
			end = true;
		}
		this.bufferPos = this.stop_time_buffer_pos - elapsed_dist;
		this.bufferIndex = _hcmn_.Math.floor(this.bufferPos / this.reel_config.cellHeight);
		if(end) {
			this.bufferPos = _hcmn_.Math.round(this.bufferPos);
			this.bufferIndex = _hcmn_.Math.floor(this.bufferPos / this.reel_config.cellHeight);
			this.calculateReelPicture(this.bufferIndex,this.bufferPos);
			console.log("[mj] stopping ended " + this.reelIndex + ", pos:" + this.bufferPos + ", index:" + this.bufferIndex);
			this.publishStop();
		} else this.calculateReelPicture(this.bufferIndex,this.bufferPos);
		if(this.outcomeEnterDist != 0 && elapsed_dist > this.outcomeEnterDist) {
			this.outcomeEnterDist = 0;
			this.publishOutcomeEnter();
		}
		return;
	}
	if(this.reel.state == reels.ReelState.STARTING) {
		var elapsed_from_start = currentTime - this.start_time_bookmark | 0;
		var end_start = false;
		var elapsed_dist1;
		if(elapsed_from_start < this.startingFunction.total_time) elapsed_dist1 = this.startingFunction.map.h[elapsed_from_start]; else if(elapsed_from_start <= this.time1 + this.startingFunction.total_time) elapsed_dist1 = this.startingFunction.distance + (elapsed_from_start - this.startingFunction.total_time) * this.default_speed_px_ms; else {
			var overPos = (elapsed_from_start - this.time1 - this.startingFunction.total_time) * this.default_speed_px_ms;
			elapsed_dist1 = this.dist1 + this.startingFunction.distance + overPos;
			this.reelPos -= overPos;
			end_start = true;
		}
		this.bufferPos = this.start_time_buffer_pos - elapsed_dist1;
		this.bufferIndex = _hcmn_.Math.floor(this.bufferPos / this.reel_config.cellHeight);
		this.calculateReelPicture(this.bufferIndex,this.bufferPos);
		if(end_start) this.changeReelState(reels.ReelState.SPINNING);
		if(this.outcomeExitDist != 0 && elapsed_dist1 > this.outcomeExitDist) {
			this.outcomeExitDist = 0;
			this.publishOutcomeExit();
		}
		return;
	}
	this.reelPos -= this.default_speed_px_ms * elapsed_ms;
	this.reelPos = this.checkPosition(this.reelPos,this.used_stripe_length_px);
	this.reelIndex = _hcmn_.Math.floor(this.reelPos / this.reel_config.cellHeight);
	this.calculateReelPicture(this.reelIndex,this.reelPos);
};
reels.ReelAnimator.prototype.resetOnAbortEnd = function() {
	this.changeReelState(reels.ReelState.IDLE);
	this.activateReelStripe(this.active_stripe);
};
reels.ReelAnimator.prototype.isStacked = function(block) {
	if(block == null || block[0] == null) return false;
	var stackedSymbol = block[0];
	var _g = 0;
	while(_g < block.length) {
		var s = block[_g];
		++_g;
		if(s != stackedSymbol) return false;
	}
	return true;
};
reels.ReelAnimator.prototype.findStopPositionIndex = function(arr) {
	var _g1 = 0;
	var _g = this.used_stripe_length;
	while(_g1 < _g) {
		var i = _g1++;
		var found = true;
		var _g3 = 0;
		var _g2 = arr.length;
		while(_g3 < _g2) {
			var r = _g3++;
			var _ind = this.checkIndex(i + r,this.used_stripe_length);
			if(this.used_stripe[_ind] != arr[r]) {
				found = false;
				continue;
			}
		}
		if(found) {
			this.reelIndex = i;
			this.reelPos = this.reelIndex * this.reel_config.cellHeight;
			this.lastStopReelPos = this.reelPos;
			return true;
		}
	}
	return false;
};
reels.ReelAnimator.prototype.getRandomNonBlockSymbol = function() {
	return this.config.nonBlockSymbols[_hcmn_.Std.random(this.config.nonBlockSymbols.length)];
};
reels.ReelAnimator.prototype.publishStop = function() {
	this.changeReelState(reels.ReelState.IDLE);
	this.reel.onReelStopped();
	if(this.reel.pos == this.config.reels.length - 1) this.reel.onSpinStopped();
};
reels.ReelAnimator.prototype.publishOutcomeExit = function() {
	this.reel.onStartSpinReelPictureExit();
};
reels.ReelAnimator.prototype.publishOutcomeEnter = function() {
};
reels.ReelAnimator.prototype.checkIndex = function(value,maxValue) {
	while(value < 0) value += maxValue;
	return value % maxValue;
};
reels.ReelAnimator.prototype.checkPosition = function(value,maxValue) {
	while(value < 0) value += maxValue;
	return value % maxValue;
};
reels.ReelAnimator.prototype.get_stopDuration = function() {
	return this.stoppingFunction.total_time;
};
reels.ReelAnimator.prototype.get_startDuration = function() {
	return this.startingFunction.total_time;
};
reels.ReelAnimator.prototype.__class__ = reels.ReelAnimator;
reels.ReelFactory = function(vbf) {
	this.vbf = vbf;
};
reels.ReelFactory = ck_implements(reels.ReelFactory,clientkernelModulesApi.IService);
reels.ReelFactory = ck_implements(reels.ReelFactory,componentmodelComponentApi.IComponentFactory);
reels.ReelFactory.__interfaces__ = [clientkernelModulesApi.IService,componentmodelComponentApi.IComponentFactory];
reels.ReelFactory.__name__ = ["reels","ReelFactory"];
reels.ReelFactory.prototype.vbf = null;
reels.ReelFactory.prototype.getComponentDeclaration = function() {
	return reelsApi.ReelsDeclaration;
};
reels.ReelFactory.prototype.createComponent = function(context) {
	new reels.CompositeReelComponent(context,this.vbf);
};
reels.ReelFactory.prototype.__class__ = reels.ReelFactory;
reels.ReelPicture = function() {
	this.offset = 0;
	this.cells = [];
};
reels.ReelPicture.__name__ = ["reels","ReelPicture"];
reels.ReelPicture.prototype.cells = null;
reels.ReelPicture.prototype.offset = null;
reels.ReelPicture.prototype.toString = function() {
	return _hcmn_.Std.string(this.cells) + ":" + this.offset;
};
reels.ReelPicture.prototype.__class__ = reels.ReelPicture;
reels.ReelsConfig = function() {
	this.bleedOffscreen = true;
	this.reelOffscreen = true;
};
reels.ReelsConfig.__name__ = ["reels","ReelsConfig"];
reels.ReelsConfig.prototype.mainLayerName = null;
reels.ReelsConfig.prototype.bleedLayerName = null;
reels.ReelsConfig.prototype.zIndexOffset = null;
reels.ReelsConfig.prototype.layoutContainer = null;
reels.ReelsConfig.prototype.configs = null;
reels.ReelsConfig.prototype.defaultSymbolAssetId = null;
reels.ReelsConfig.prototype.symbolAssetIdSuffix = null;
reels.ReelsConfig.prototype.defaultReelConfig = null;
reels.ReelsConfig.prototype.reels = null;
reels.ReelsConfig.prototype.symbolMap = null;
reels.ReelsConfig.prototype.nonBlockSymbols = null;
reels.ReelsConfig.prototype.boundsWidth = null;
reels.ReelsConfig.prototype.boundsHeight = null;
reels.ReelsConfig.prototype.stopTensionInSameTime = null;
reels.ReelsConfig.prototype.useRegistryModel = null;
reels.ReelsConfig.prototype.viewBuilder = null;
reels.ReelsConfig.prototype.inGameRPSize = null;
reels.ReelsConfig.prototype.bleedOn = null;
reels.ReelsConfig.prototype.reelOffscreen = null;
reels.ReelsConfig.prototype.bleedOffscreen = null;
reels.ReelsConfig.prototype.marginWidth = null;
reels.ReelsConfig.prototype.cascadingReels = null;
reels.ReelsConfig.prototype.useStoppingGroups = null;
reels.ReelsConfig.prototype.stoppingGroups = null;
reels.ReelsConfig.prototype.stoppingGroupDelay = null;
reels.ReelsConfig.prototype.cellShade = null;
reels.ReelsConfig.prototype.stackedSymbolsPerReelSet = null;
reels.ReelsConfig.prototype.bleedSortOrder = null;
reels.ReelsConfig.create = function(data) {
	var cfg = data;
	if(cfg.bleedSortOrder == null) cfg.bleedSortOrder = [1,1];
	if(cfg.zIndexOffset == null) cfg.zIndexOffset = 0;
	if(cfg.useRegistryModel == null) cfg.useRegistryModel = true;
	if(cfg.useStoppingGroups == null) cfg.useStoppingGroups = false;
	return cfg;
};
reels.ReelsConfig.prototype.__class__ = reels.ReelsConfig;
reels.ReelsConfigExtension = function() { };
reels.ReelsConfigExtension.__name__ = ["reels","ReelsConfigExtension"];
reels.ReelsConfigExtension.getSymbolAsset = function(config,id) {
	var symbolDef = config.symbolMap.get(id);
	var out = config.defaultSymbolAssetId;
	if(symbolDef != null) out = symbolDef.asset;
	if(config.symbolAssetIdSuffix != null) out += config.symbolAssetIdSuffix;
	return out;
};
reels.ReelsConfigExtension.isBleed = function(config,symbolId) {
	var symbolDef = config.symbolMap.get(symbolId);
	if(symbolDef != null) return symbolDef.isBleed;
	return false;
};
reels.ReelsConfigExtension.getBlock = function(config,symbolId,currentReelSet) {
	var symbolDefPerReelSet = reels.ReelsConfigExtension.getSymbolDefinitionPerReelSet(config,symbolId,currentReelSet);
	if(symbolDefPerReelSet != null) return symbolDefPerReelSet.block;
	var symbolDef = config.symbolMap.get(symbolId);
	if(symbolDef != null) return symbolDef.block;
	return null;
};
reels.ReelsConfigExtension.getSymbolDefinitionPerReelSet = function(config,symbolId,reelSet) {
	if(reelSet == null || config.stackedSymbolsPerReelSet == null) return null;
	var _g = 0;
	var _g1 = config.stackedSymbolsPerReelSet;
	while(_g < _g1.length) {
		var item = _g1[_g];
		++_g;
		if(item.reelSetStartIndex <= reelSet && reelSet <= item.reelSetEndIndex) return _hcmn_.Lambda.find(item.symbols,function(s) {
			return s.id == symbolId;
		});
	}
	return null;
};
reels.ReelsConfigExtension.prototype.__class__ = reels.ReelsConfigExtension;
reels.ReelComponentState = { __ename__ : ["reels","ReelComponentState"], __constructs__ : ["IDLE","SPINNING","STOPPING"] };
reels.ReelComponentState.IDLE = ["IDLE",0];
reels.ReelComponentState.IDLE.toString = $estr;
reels.ReelComponentState.IDLE.__enum__ = reels.ReelComponentState;
reels.ReelComponentState.SPINNING = ["SPINNING",1];
reels.ReelComponentState.SPINNING.toString = $estr;
reels.ReelComponentState.SPINNING.__enum__ = reels.ReelComponentState;
reels.ReelComponentState.STOPPING = ["STOPPING",2];
reels.ReelComponentState.STOPPING.toString = $estr;
reels.ReelComponentState.STOPPING.__enum__ = reels.ReelComponentState;
reels.ReelSet = { __ename__ : ["reels","ReelSet"], __constructs__ : ["BASE_GAME","BONUS_GAME","FREE_SPINS"] };
reels.ReelSet.BONUS_GAME = ["BONUS_GAME",1];
reels.ReelSet.BONUS_GAME.toString = $estr;
reels.ReelSet.BONUS_GAME.__enum__ = reels.ReelSet;
reels.ReelSet.FREE_SPINS = ["FREE_SPINS",2];
reels.ReelSet.FREE_SPINS.toString = $estr;
reels.ReelSet.FREE_SPINS.__enum__ = reels.ReelSet;
reels.ReelSet.BASE_GAME = ["BASE_GAME",0];
reels.ReelSet.BASE_GAME.toString = $estr;
reels.ReelSet.BASE_GAME.__enum__ = reels.ReelSet;
reels.ReelState = { __ename__ : ["reels","ReelState"], __constructs__ : ["IDLE","STARTING","SPINNING","STOPPING","TENSION","SLOWING"] };
reels.ReelState.SLOWING = ["SLOWING",5];
reels.ReelState.SLOWING.toString = $estr;
reels.ReelState.SLOWING.__enum__ = reels.ReelState;
reels.ReelState.IDLE = ["IDLE",0];
reels.ReelState.IDLE.toString = $estr;
reels.ReelState.IDLE.__enum__ = reels.ReelState;
reels.ReelState.STARTING = ["STARTING",1];
reels.ReelState.STARTING.toString = $estr;
reels.ReelState.STARTING.__enum__ = reels.ReelState;
reels.ReelState.SPINNING = ["SPINNING",2];
reels.ReelState.SPINNING.toString = $estr;
reels.ReelState.SPINNING.__enum__ = reels.ReelState;
reels.ReelState.STOPPING = ["STOPPING",3];
reels.ReelState.STOPPING.toString = $estr;
reels.ReelState.STOPPING.__enum__ = reels.ReelState;
reels.ReelState.TENSION = ["TENSION",4];
reels.ReelState.TENSION.toString = $estr;
reels.ReelState.TENSION.__enum__ = reels.ReelState;
reels.ReelRegistryModel = function(context) {
	reels.ReelRegistryModel.reelsRegistryService = _hcmn_.js_Boot.__cast(context.getAnyService(reelsApi.IReelsRegistryService) , reelsApi.IReelsRegistryService);
};
reels.ReelRegistryModel.__name__ = ["reels","ReelRegistryModel"];
reels.ReelRegistryModel.reelsRegistryService = null;
reels.ReelRegistryModel.prototype.__class__ = reels.ReelRegistryModel;
reels.ReelsRegistryService = function() {
	this.reelsMap = new _hcmn_.haxe_ds_StringMap();
	this.cellsOnReel = [];
};
reels.ReelsRegistryService = ck_implements(reels.ReelsRegistryService,clientkernelModulesApi.IService);
reels.ReelsRegistryService = ck_implements(reels.ReelsRegistryService,reelsApi.IReelsRegistryService);
reels.ReelsRegistryService.__interfaces__ = [clientkernelModulesApi.IService,reelsApi.IReelsRegistryService];
reels.ReelsRegistryService.__name__ = ["reels","ReelsRegistryService"];
reels.ReelsRegistryService.prototype.reelsMap = null;
reels.ReelsRegistryService.prototype.cellsOnReel = null;
reels.ReelsRegistryService.prototype.setCellsOnReel = function(cells,column) {
	this.cellsOnReel[column] = cells;
};
reels.ReelsRegistryService.prototype.getCellSymbolId = function(row,column) {
	return this.cellsOnReel[row][column];
};
reels.ReelsRegistryService.prototype.getPositionOnReel = function(row,column) {
	var id = "R_" + column + "_C" + row;
	return this.reelsMap.get(id);
};
reels.ReelsRegistryService.prototype.setPositionOnReel = function(key,value) {
	this.reelsMap.set(key,value);
};
reels.ReelsRegistryService.prototype.getReelPicture = function() {
	return this.cellsOnReel;
};
reels.ReelsRegistryService.prototype.__class__ = reels.ReelsRegistryService;
reels.Cell = function(config) {
	this.visible_symbol_name = "";
	this.visible_symbol_id = "";
	this.config = config;
	this.displayObject = reels.ExternalService.displayProvider.getFactory().createDisplayObjectContainer();
	this.loadSkin(reels.Cell.REELS_SKIN_ID);
};
reels.Cell.__name__ = ["reels","Cell"];
reels.Cell.prototype.displayObject = null;
reels.Cell.prototype.initialY = null;
reels.Cell.prototype.visible_symbol_id = null;
reels.Cell.prototype.visible_symbol_name = null;
reels.Cell.prototype.symbols = null;
reels.Cell.prototype.config = null;
reels.Cell.prototype.vbCont = null;
reels.Cell.prototype.shade = null;
reels.Cell.prototype.fireballLabel = null;
reels.Cell.prototype.loadSkin = function(id) {
	this.vbCont = this.config.viewBuilder[id];
	this.visible_symbol_name = "";
	this.visible_symbol_id = "";
	this.loadSymbols();
};
reels.Cell.prototype.loadSymbols = function() {
	this.displayObject.removeChildren();
	this.symbols = new _hcmn_.haxe_ds_StringMap();
	this.addShade();
	var _disp;
	var $it0 = this.config.symbolMap.keys();
	while( $it0.hasNext() ) {
		var id = $it0.next();
		var symbol_map_id = reels.ReelsConfigExtension.getSymbolAsset(this.config,id);
		if(!this.symbols.exists(symbol_map_id)) {
			var _vbCont = this.vbCont.createContainerFromStoredConfig(symbol_map_id);
			var innerBmp = _vbCont.getComponentById("innerBmp");
			if(innerBmp != null) _disp = innerBmp.getDisplayObject(); else _disp = _vbCont.getDisplayObject();
			_disp.setX(0);
			_disp.setY(0);
			_disp.setName(symbol_map_id);
			_disp.setVisible(false);
			this.symbols.set(symbol_map_id,_disp);
			this.displayObject.addChild(_disp);
		}
	}
	this.addFireBallLabel();
};
reels.Cell.prototype.addShade = function() {
	var cellShade = this.config.cellShade;
	var bgColor = _hcmn_.Std.parseInt(cellShade.color);
	this.shade = reels.ExternalService.uiHelper.getGraphics([0,0,cellShade.width,0,cellShade.width,cellShade.height,0,cellShade.height],bgColor,cellShade.shadeAlpha);
	this.shade.setX(cellShade.xOffset);
	this.displayObject.addChild(this.shade);
	this.shade.setVisible(false);
};
reels.Cell.prototype.addFireBallLabel = function() {
	this.fireballLabel = this.config.viewBuilder[reels.Cell.FIREBALL_SKIN_ID].createContainerFromStoredConfig(reels.Cell.FIREBALL_CONTAINER_ID);
	this.setLabelText(this.fireballLabel,"",0);
	var _disp = this.fireballLabel.getDisplayObject();
	_disp.setX(0);
	_disp.setY(0);
	_disp.setVisible(false);
	this.displayObject.addChild(_disp);
	this.setFireMaskVisible(this.fireballLabel,false);
};
reels.Cell.prototype.setFireMaskVisible = function(fireBallLabel,value) {
	var mask = fireBallLabel.getComponentById(reels.Cell.FRAME_MASK);
	mask.getDisplayObject().setVisible(value);
};
reels.Cell.prototype.setLabelText = function(container,text,type) {
	var $it0 = (function($this) {
		var $r;
		var this1 = container.getChildComponents();
		$r = this1.iterator();
		return $r;
	}(this));
	while( $it0.hasNext() ) {
		var elem = $it0.next();
		if(_hcmn_.js_Boot.__instanceof(elem,viewBuilderApi.ILabel)) {
			var label = elem;
			label.setText(type == 0?text:"");
		}
	}
	var _g1 = 1;
	var _g = reels.Cell.FIREBALL_TOTAL_TREASURE_LABELS + 1;
	while(_g1 < _g) {
		var i = _g1++;
		container.getLabelById(reels.Cell.FIREBALL_TREASURE_LABEL_ID + i).getDisplayObject().setVisible(i == type);
	}
};
reels.Cell.prototype.setSymbol = function(id,fireballLabelsData) {
	if(id == null) return;
	var symbolName = reels.ReelsConfigExtension.getSymbolAsset(this.config,id);
	if(this.visible_symbol_id == id) return;
	if(this.visible_symbol_name != "") this.symbols.get(this.visible_symbol_name).setVisible(false);
	this.visible_symbol_name = symbolName;
	this.visible_symbol_id = id;
	this.symbols.get(this.visible_symbol_name).setVisible(true);
	if(this.isShadeVisible(this.visible_symbol_name)) {
		this.symbols.get(this.visible_symbol_name).setAlpha(this.config.cellShade.symbolAlpha);
		this.shade.setVisible(true);
	} else {
		this.symbols.get(this.visible_symbol_name).setAlpha(1);
		this.shade.setVisible(false);
	}
	if(this.isFireballSymbol(id)) {
		this.fireballLabel.getDisplayObject().setVisible(true);
		if(fireballLabelsData != null && (_hcmn_.__map_reserved[id] != null?fireballLabelsData.getReserved(id):fireballLabelsData.h[id]) != null) {
			var labelData;
			labelData = _hcmn_.__map_reserved[id] != null?fireballLabelsData.getReserved(id):fireballLabelsData.h[id];
			this.setLabelText(this.fireballLabel,labelData.value,labelData.type);
		}
	} else this.fireballLabel.getDisplayObject().setVisible(false);
};
reels.Cell.prototype.isShadeVisible = function(id) {
	return _hcmn_.HxOverrides.indexOf(this.config.cellShade.symbols,this.visible_symbol_name,0) != -1;
};
reels.Cell.prototype.isFireballSymbol = function(id) {
	return id.indexOf("v") != -1;
};
reels.Cell.prototype.getSymbolId = function() {
	return this.visible_symbol_id;
};
reels.Cell.prototype.__class__ = reels.Cell;
reels.CubicSpline = function(points,cellHeight) {
	this.xs = [];
	this.ys = [];
	this.total_time = 0;
	var _g1 = 0;
	var _g = points.length;
	while(_g1 < _g) {
		var p = _g1++;
		var point = points[p].split(":");
		this.ys.push(parseFloat(point[0]));
		var xt = _hcmn_.Std.parseInt(point[1]);
		this.total_time += xt;
		this.xs.push(this.total_time);
	}
	this.ks = [];
	this.getNaturalKs();
	this.ks[0] = 0;
	this.ks[this.xs.length - 1] = 0;
	this.map = new _hcmn_.haxe_ds_IntMap();
	this.function_graph = reels.ExternalService.displayProvider.getFactory().createSprite();
	this.function_graph.setY(500);
	var graphics = this.function_graph.getGraphics();
	graphics.moveTo(0,0);
	graphics.lineStyle(1,16711680,1);
	var _g11 = 0;
	var _g2 = this.total_time + 1;
	while(_g11 < _g2) {
		var t = _g11++;
		var sp = this.evalSpline(t);
		var dist = sp * cellHeight * 0.001;
		this.distance += dist;
		this.map.h[t] = this.distance;
		graphics.lineTo(t,-sp * 10);
	}
};
reels.CubicSpline.__name__ = ["reels","CubicSpline"];
reels.CubicSpline.prototype.xs = null;
reels.CubicSpline.prototype.ys = null;
reels.CubicSpline.prototype.ks = null;
reels.CubicSpline.prototype.map = null;
reels.CubicSpline.prototype.function_graph = null;
reels.CubicSpline.prototype.total_time = null;
reels.CubicSpline.prototype.distance = null;
reels.CubicSpline.prototype.solve = function(A) {
	var m = A.length;
	var _g = 0;
	while(_g < m) {
		var k = _g++;
		var i_max = 0;
		var vali = -Infinity;
		var _g1 = k;
		while(_g1 < m) {
			var i1 = _g1++;
			if(A[i1][k] > vali) {
				i_max = i1;
				vali = A[i1][k];
			}
		}
		this.swapRows(A,k,i_max);
		if(A[i_max][k] == 0) console.log("matrix is singular!");
		var _g11 = k + 1;
		while(_g11 < m) {
			var i2 = _g11++;
			var _g3 = k + 1;
			var _g2 = m + 1;
			while(_g3 < _g2) {
				var j = _g3++;
				A[i2][j] = A[i2][j] - A[k][j] * (A[i2][k] / A[k][k]);
			}
			A[i2][k] = 0;
		}
	}
	var i = m - 1;
	while(i >= 0) {
		var v = A[i][m] / A[i][i];
		this.ks[i] = v;
		var j1 = i - 1;
		while(j1 >= 0) {
			A[j1][m] -= A[j1][i] * v;
			A[j1][i] = 0;
			j1--;
		}
		i--;
	}
};
reels.CubicSpline.prototype.zerosMat = function(r,c) {
	var A = [];
	var _g = 0;
	while(_g < r) {
		var i = _g++;
		A.push([]);
		var _g1 = 0;
		while(_g1 < c) {
			var j = _g1++;
			A[i].push(0);
		}
	}
	return A;
};
reels.CubicSpline.prototype.swapRows = function(m,k,l) {
	var p = m[k];
	m[k] = m[l];
	m[l] = p;
};
reels.CubicSpline.prototype.getNaturalKs = function() {
	var n = this.xs.length - 1;
	var A = this.zerosMat(n + 1,n + 2);
	var _g = 1;
	while(_g < n) {
		var i = _g++;
		A[i][i - 1] = 1 / (this.xs[i] - this.xs[i - 1]);
		A[i][i] = 2 * (1 / (this.xs[i] - this.xs[i - 1]) + 1 / (this.xs[i + 1] - this.xs[i]));
		A[i][i + 1] = 1 / (this.xs[i + 1] - this.xs[i]);
		A[i][n + 1] = 3 * ((this.ys[i] - this.ys[i - 1]) / ((this.xs[i] - this.xs[i - 1]) * (this.xs[i] - this.xs[i - 1])) + (this.ys[i + 1] - this.ys[i]) / ((this.xs[i + 1] - this.xs[i]) * (this.xs[i + 1] - this.xs[i])));
	}
	A[0][0] = 2 / (this.xs[1] - this.xs[0]);
	A[0][1] = 1 / (this.xs[1] - this.xs[0]);
	A[0][n + 1] = 3 * (this.ys[1] - this.ys[0]) / ((this.xs[1] - this.xs[0]) * (this.xs[1] - this.xs[0]));
	A[n][n - 1] = 1 / (this.xs[n] - this.xs[n - 1]);
	A[n][n] = 2 / (this.xs[n] - this.xs[n - 1]);
	A[n][n + 1] = 3 * (this.ys[n] - this.ys[n - 1]) / ((this.xs[n] - this.xs[n - 1]) * (this.xs[n] - this.xs[n - 1]));
	this.solve(A);
};
reels.CubicSpline.prototype.evalSpline = function(x) {
	var i = 1;
	while(this.xs[i] < x) i++;
	var t = (x - this.xs[i - 1]) / (this.xs[i] - this.xs[i - 1]);
	var a = this.ks[i - 1] * (this.xs[i] - this.xs[i - 1]) - (this.ys[i] - this.ys[i - 1]);
	var b = -this.ks[i] * (this.xs[i] - this.xs[i - 1]) + (this.ys[i] - this.ys[i - 1]);
	var q = (1 - t) * this.ys[i - 1] + t * this.ys[i] + t * (1 - t) * (a * (1 - t) + b * t);
	return q;
};
reels.CubicSpline.prototype.__class__ = reels.CubicSpline;
reels.ReelComponentView = function(config) {
	this.bleedSortFlag = false;
	this.addedToStage = false;
	if(config.reelOffscreen == null) {
		if(window.location.search.indexOf("rof=true") != -1) config.reelOffscreen = true;
		if(window.location.search.indexOf("bof=true") != -1) config.bleedOffscreen = true;
	}
	if(config.marginWidth == null) config.marginWidth = 60;
	this.config = config;
	this.displayObject = reels.ExternalService.displayProvider.getFactory().createDisplayObjectContainer();
	var mainName;
	if(config.mainLayerName == null) mainName = reels.ReelComponentView.MAIN_LAYER_NAME; else mainName = config.mainLayerName;
	this.displayObject.setName(mainName);
	this.displayObjectBleed = reels.ExternalService.displayProvider.getFactory().createDisplayObjectContainer();
	var bleedName;
	if(config.bleedLayerName == null) bleedName = reels.ReelComponentView.BLEED_LAYER_NAME; else bleedName = config.bleedLayerName;
	this.displayObjectBleed.setName(bleedName);
	if(config.reelOffscreen) {
		this.layoutOS = reels.ExternalService.displayProvider.getFactory().createOffscreenStage(config.boundsWidth,config.boundsHeight);
		this.layoutBmp = reels.ExternalService.displayProvider.getFactory().createBitmap(this.layoutOS);
		this.layoutBmp.setName("bmpLayout");
		this.displayObject.addChild(this.layoutBmp);
		this.layoutOSTimingMode = this.layoutOS.getStage().getTimingMode();
	} else if(!config.cascadingReels) this.displayObject.setMask(this.getRegularMask(config.reels,false)); else {
		var _g = [];
		var _g2 = 0;
		var _g1 = config.reels.length;
		while(_g2 < _g1) {
			var i = _g2++;
			_g.push(this.getCascadingMaskForReel(i,16711680,false));
		}
		this.reelMasks = _g;
	}
	if(config.bleedOffscreen) {
		this.bleedOS = reels.ExternalService.displayProvider.getFactory().createOffscreenStage(config.boundsWidth + config.marginWidth,config.boundsHeight);
		this.bleedBmp = reels.ExternalService.displayProvider.getFactory().createBitmap(this.bleedOS);
		this.bleedBmp.setName("bmpBleed");
		this.displayObjectBleed.addChild(this.bleedBmp);
	} else if(!config.cascadingReels) this.displayObjectBleed.setMask(this.getRegularMask(config.reels,true)); else {
		var _g3 = [];
		var _g21 = 0;
		var _g11 = config.reels.length;
		while(_g21 < _g11) {
			var i1 = _g21++;
			_g3.push(this.getCascadingMaskForReel(i1,65280,true));
		}
		this.reelMasksBleed = _g3;
	}
};
reels.ReelComponentView.__name__ = ["reels","ReelComponentView"];
reels.ReelComponentView.prototype.displayObjectsMap = null;
reels.ReelComponentView.prototype.displayObject = null;
reels.ReelComponentView.prototype.displayObjectBleed = null;
reels.ReelComponentView.prototype.layoutOS = null;
reels.ReelComponentView.prototype.bleedOS = null;
reels.ReelComponentView.prototype.layoutBmp = null;
reels.ReelComponentView.prototype.bleedBmp = null;
reels.ReelComponentView.prototype.layoutOSTimingMode = null;
reels.ReelComponentView.prototype.layout_containers = null;
reels.ReelComponentView.prototype.display_objects = null;
reels.ReelComponentView.prototype.reels = null;
reels.ReelComponentView.prototype.reelMasks = null;
reels.ReelComponentView.prototype.reelMasksBleed = null;
reels.ReelComponentView.prototype.config = null;
reels.ReelComponentView.prototype.addedToStage = null;
reels.ReelComponentView.prototype.bleedSortFlag = null;
reels.ReelComponentView.prototype.getRegularMask = function(reelsDefinitions,isBleed) {
	var m2 = reels.ExternalService.displayProvider.getFactory().createGraphics();
	this.drawRegularMask(m2,reelsDefinitions,isBleed);
	return m2;
};
reels.ReelComponentView.prototype.drawRegularMask = function(m1,reelsDefinitions,isBleed) {
	if(isBleed) {
		m1.setX(-this.config.marginWidth / 2);
		m1.beginFill(16711680,0.3).drawRect(0,0,this.config.boundsWidth + this.config.marginWidth,this.config.boundsHeight);
	} else m1.beginFill(16711680,0.3).drawRect(0,0,this.config.boundsWidth,this.config.boundsHeight);
};
reels.ReelComponentView.prototype.getCascadingMaskForReel = function(reelIndex,color,isBleed) {
	var mask = reels.ExternalService.displayProvider.getFactory().createGraphics();
	mask.beginFill(color,0.3);
	this.drawCascadingMaskForReel(mask,reelIndex,isBleed);
	mask.endFill();
	return mask;
};
reels.ReelComponentView.prototype.drawCascadingMaskForReel = function(mask,reelIndex,isBleed) {
	var reelConfig = this.config.reels[reelIndex];
	var xPos = 0;
	var width = reelConfig.cellWidth;
	var _g = 0;
	while(_g < reelIndex) {
		var j = _g++;
		xPos += this.config.reels[j].cellWidth + this.config.reels[j].leftMargin;
	}
	if(isBleed) {
		xPos -= this.config.marginWidth / 2;
		width += this.config.marginWidth;
	}
	var yPos = reelConfig.yOffset * reelConfig.cellHeight;
	mask.drawRect(xPos,yPos + 1,width,reelConfig.cellsNum * reelConfig.cellHeight - 2);
};
reels.ReelComponentView.prototype.addReel = function(reel) {
	this.displayObject.addChild(this.createContainer(reels.ReelComponentView.REEL_MAIN_CONTAINER + reel.pos));
	this.displayObjectBleed.addChild(this.createContainer(reels.ReelComponentView.REEL_BLEED_CONTAINER + reel.pos));
	var _g = 0;
	var _g1 = reel.view.cells;
	while(_g < _g1.length) {
		var c = _g1[_g];
		++_g;
		if(this.config.reelOffscreen) this.layoutOS.getStage().addChildAt(c.displayObject,this.layoutOS.getStage().getNumChildren() - 1); else this.addCellToReel(c.displayObject,reel.pos,false);
	}
};
reels.ReelComponentView.prototype.createContainer = function(name) {
	var container = reels.ExternalService.displayProvider.getFactory().createDisplayObjectContainer();
	container.setName(name);
	return container;
};
reels.ReelComponentView.prototype.addCellToReel = function(cell,reelId,isBleed) {
	var reelContainer = this.getReelDisplayObjectContainer(reelId,isBleed);
	var mask;
	if(this.config.cascadingReels) mask = this.getMask(reelId,isBleed); else mask = null;
	this.addCellAndMaskToReel(reelContainer,cell,mask);
};
reels.ReelComponentView.prototype.getReelDisplayObjectContainer = function(reelId,isBleed) {
	if(isBleed) return this.displayObjectBleed.getChildByName(reels.ReelComponentView.REEL_BLEED_CONTAINER + reelId); else return this.displayObject.getChildByName(reels.ReelComponentView.REEL_MAIN_CONTAINER + reelId);
};
reels.ReelComponentView.prototype.getMask = function(reelId,isBleed) {
	if(isBleed) return this.reelMasksBleed[reelId]; else return this.reelMasks[reelId];
};
reels.ReelComponentView.prototype.addCellAndMaskToReel = function(reelContainer,cell,mask) {
	if(reelContainer.getNumChildren() > 0) reelContainer.addChildAt(cell,reelContainer.getNumChildren() - 1); else {
		reelContainer.addChild(cell);
		if(mask != null) reelContainer.setMask(mask);
	}
};
reels.ReelComponentView.prototype.onLayoutUpdate = function(layoutPayload) {
	this.layout_containers = layoutPayload.containers;
	var layoutContainer = this.layout_containers.get(reels.ReelComponentView.SYMBOLS_LAYER);
	var layoutContainerTop = this.layout_containers.get(reels.ReelComponentView.BLEED_LAYER);
	var zIndexOfBleedLayer = layoutContainerTop.zIndex + this.config.zIndexOffset;
	if(this.config.layoutContainer != null) {
		layoutContainer = this.layout_containers.get(this.config.layoutContainer);
		layoutContainerTop = layoutContainer;
		zIndexOfBleedLayer = layoutContainer.configuration.zIndexBleed;
	}
	if(!this.addedToStage) {
		((function($this) {
			var $r;
			var this1 = reels.ExternalService.displayProvider.getStages();
			$r = this1.get(layoutContainer.stage);
			return $r;
		}(this))).addChild(this.displayObject);
		((function($this) {
			var $r;
			var this2 = reels.ExternalService.displayProvider.getStages();
			$r = this2.get(layoutContainerTop.stage);
			return $r;
		}(this))).addChild(this.displayObjectBleed);
		this.addedToStage = true;
	}
	var scaleX = layoutContainer.width / this.config.boundsWidth;
	var scaleY = layoutContainer.height / this.config.boundsHeight;
	this.displayObject.setScaleX(scaleX);
	this.displayObject.setScaleY(scaleY);
	this.displayObject.setX(layoutContainer.left);
	this.displayObject.setY(layoutContainer.top);
	this.displayObject.setZIndex(layoutContainer.zIndex + this.config.zIndexOffset);
	this.displayObjectBleed.setScaleX(scaleX);
	this.displayObjectBleed.setScaleY(scaleY);
	this.displayObjectBleed.setX(layoutContainerTop.left);
	this.displayObjectBleed.setY(layoutContainerTop.top);
	this.displayObjectBleed.setZIndex(zIndexOfBleedLayer);
};
reels.ReelComponentView.prototype.cacheAsBitmap = function(value) {
	if(this.config.reelOffscreen) {
		if(value) this.layoutOS.getStage().setTimingMode(displayEngineApi.TimingMode.ONCE); else this.layoutOS.getStage().setTimingMode(this.layoutOSTimingMode);
	} else {
	}
};
reels.ReelComponentView.prototype.setVisible = function(value) {
	this.displayObject.setVisible(value);
	this.displayObjectBleed.setVisible(value);
};
reels.ReelComponentView.prototype.setReelVisibility = function(reelsVisibility) {
	var _g1 = 0;
	var _g = reelsVisibility.length;
	while(_g1 < _g) {
		var i = _g1++;
		var isVisible = reelsVisibility[i] == 1;
		this.getReelDisplayObjectContainer(i,false).setVisible(isVisible);
		this.getReelDisplayObjectContainer(i,true).setVisible(isVisible);
	}
};
reels.ReelComponentView.prototype.addCellToBleedLayer = function(reelId,cell) {
	if(this.config.bleedOffscreen) this.bleedOS.getStage().addChildAt(cell,this.bleedOS.getStage().getNumChildren() - 1); else {
		this.addCellToReel(cell,reelId,true);
		this.bleedSortFlag = true;
	}
};
reels.ReelComponentView.prototype.removeCellFromBleedLayer = function(reelId,cell) {
	if(this.config.reelOffscreen) this.layoutOS.getStage().addChildAt(cell,this.layoutOS.getStage().getNumChildren() - 1); else this.addCellToReel(cell,reelId,false);
};
reels.ReelComponentView.prototype.sortBleed = function() {
	if(this.bleedSortFlag) {
		var _g1 = 0;
		var _g = this.config.reels.length;
		while(_g1 < _g) {
			var i = _g1++;
			var reelObj = this.displayObjectBleed.getChildByName(reels.ReelComponentView.REEL_BLEED_CONTAINER + i);
			var cells = reelObj.getChildren();
			cells.sort($bind(this,this.cellSortFn));
			var _g3 = 0;
			var _g2 = cells.length;
			while(_g3 < _g2) {
				var i1 = _g3++;
				cells[i1].bringToTop();
			}
		}
		this.bleedSortFlag = false;
	}
};
reels.ReelComponentView.prototype.cellSortFn = function(a,b) {
	var sortOrder = this.config.bleedSortOrder;
	if(a.getX() == b.getX()) return _hcmn_.Math.round(a.getY() - b.getY()) * sortOrder[1]; else return _hcmn_.Math.round(a.getX() - b.getX()) * sortOrder[0];
};
reels.ReelComponentView.prototype.__class__ = reels.ReelComponentView;
reels.ReelView = function(pos,config) {
	this.pos = pos;
	this.config = config;
	this.reel_config = config.reels[pos];
	this.cells = [];
	var _g1 = 0;
	var _g = config.inGameRPSize;
	while(_g1 < _g) {
		var i = _g1++;
		var _cell = new reels.Cell(config);
		_cell.displayObject.setName("R_" + pos + "_C" + i);
		this.cells.push(_cell);
		var yOffset = 0;
		if(config.cascadingReels && config.reels[pos].yOffset != null) yOffset = config.reels[pos].yOffset * config.reels[pos].cellHeight;
		var x = 0;
		var _g2 = 0;
		while(_g2 < pos) {
			var j = _g2++;
			x += config.reels[j].cellWidth + config.reels[j].leftMargin;
		}
		_cell.initialY = (this.reel_config.cellHeight * (i - 1) | 0) + yOffset;
		_cell.displayObject.setX(x);
		_cell.displayObject.setY(_cell.initialY);
		if(config.useRegistryModel) reels.ReelRegistryModel.reelsRegistryService.setPositionOnReel("R_" + pos + "_C" + i,new reelsApi.CellPositionOnReel(_cell.displayObject.getX(),_cell.displayObject.getY()));
	}
};
reels.ReelView.__name__ = ["reels","ReelView"];
reels.ReelView.prototype.cells = null;
reels.ReelView.prototype.reel_config = null;
reels.ReelView.prototype.config = null;
reels.ReelView.prototype.reelPicture = null;
reels.ReelView.prototype.pos = null;
reels.ReelView.prototype.fireballLabelsData = null;
reels.ReelView.prototype.setFireballLabels = function(data) {
	this.fireballLabelsData = data;
};
reels.ReelView.prototype.setAllVisible = function() {
	this.update(this.reelPicture);
};
reels.ReelView.prototype.update = function(reelPicture) {
	this.reelPicture = reelPicture;
	var rp_len = reelPicture.cells.length;
	if(this.config.useRegistryModel) reels.ReelRegistryModel.reelsRegistryService.setCellsOnReel(reelPicture.cells,this.pos);
	var _g1 = 0;
	var _g = this.cells.length;
	while(_g1 < _g) {
		var i = _g1++;
		var cell = this.cells[i];
		cell.displayObject.setY(cell.initialY - reelPicture.offset);
		if(reelPicture.cells[i] == null) {
			cell.displayObject.setVisible(false);
			continue;
		}
		var symbol_id = reelPicture.cells[i];
		if(symbol_id != cell.getSymbolId()) {
			cell.setSymbol(symbol_id,this.fireballLabelsData);
			this.setCellLayer(reels.ReelsConfigExtension.isBleed(this.config,symbol_id),cell.displayObject);
		}
		var showCell = true;
		var block = reels.ReelsConfigExtension.getBlock(this.config,symbol_id);
		var stacked = this.isStacked(block);
		if(block != null && !stacked && !this.isFireballSymbol(symbol_id)) {
			var symbolInBlock = _hcmn_.HxOverrides.lastIndexOf(block,symbol_id,block.length - 1);
			showCell = false;
			if(symbolInBlock == block.length - 1) showCell = true; else if(i + 1 == rp_len) showCell = true;
		} else if(i == 0) showCell = false; else if(i > this.reel_config.cellsNum) {
			if(reelPicture.offset == 0) showCell = false; else if(i - this.reel_config.cellsNum == 1) showCell = true; else showCell = false;
		}
		cell.displayObject.setVisible(showCell);
	}
};
reels.ReelView.prototype.isFireballSymbol = function(id) {
	return id.indexOf("v") != -1;
};
reels.ReelView.prototype.isStacked = function(block) {
	if(block == null || block[0] == null) return false;
	var stackedSymbol = block[0];
	var _g = 0;
	while(_g < block.length) {
		var s = block[_g];
		++_g;
		if(s != stackedSymbol) return false;
	}
	return true;
};
reels.ReelView.prototype.setCellLayer = function(isBleed,cell) {
	if(isBleed) this.addCellToBleedLayer(cell); else this.removeCellFromBleedLayer(cell);
};
reels.ReelView.prototype.addCellToBleedLayer = function(cell) {
};
reels.ReelView.prototype.removeCellFromBleedLayer = function(cell) {
};
reels.ReelView.prototype.__class__ = reels.ReelView;
reels.ExternalService.configs = new haxe.ds.EnumValueMap();
;
reels.ExternalService.reelSkinAssets = new haxe.ds.EnumValueMap();
;
reels.Cell.REELS_SKIN_ID = 0;
;
reels.Cell.FIREBALL_SKIN_ID = 1;
;
reels.Cell.FIREBALL_CONTAINER_ID = "fireballSymbol";
;
reels.Cell.FIREBALL_TREASURE_LABEL_ID = "fireball_txt_";
;
reels.Cell.FIREBALL_TOTAL_TREASURE_LABELS = 3;
;
reels.Cell.FRAME_MASK = "fireFrameMask";
;
reels.ReelComponentView.REEL_MAIN_CONTAINER = "reel";
;
reels.ReelComponentView.REEL_BLEED_CONTAINER = "reeltop";
;
reels.ReelComponentView.MAIN_LAYER_NAME = "layout";
;
reels.ReelComponentView.BLEED_LAYER_NAME = "bleed";
;
reels.ReelComponentView.SYMBOLS_LAYER = "layout";
;
reels.ReelComponentView.BLEED_LAYER = "layout_top";
;
return {
  exports:reels,
  activator:reels.Activator
};
});
