define("winControllerPlugin",["viewBuilderApi","commonControls","winControllerPluginApi","slotModelPluginApi","componentmodelComponentApi","translationmanagerApi","clientkernelLoaderApi","slotModelApi","uiHelper","winControllerApi","displayEngineApi","reelsApi","commonTools","PIXI","BABYLON","clientkernelEventbusApi","clientkernelModulesApi","clientkernelLoggerApi","moneyApi"],
function (viewBuilderApi,commonControls,winControllerPluginApi,slotModelPluginApi,componentmodelComponentApi,translationmanagerApi,clientkernelLoaderApi,slotModelApi,uiHelper,winControllerApi,displayEngineApi,reelsApi,commonTools,PIXI,BABYLON,clientkernelEventbusApi,clientkernelModulesApi,clientkernelLoggerApi,moneyApi) { "use strict";
function $iterator(o) { if( o instanceof Array ) return function() { return { cur : 0, arr : o, hasNext : function() {return this.cur < this.arr.length;}, next : function() {return this.arr[this.cur++];}}; }; return typeof(o.iterator) == 'function' ? $bind(o,o.iterator) : o.iterator; };;
var $fid = 0;
function $bind(o,m) { if( m == null ) return null; if( m.__id__ == null ) m.__id__ = $fid++; var f; if( o.hx__closures__ == null ) o.hx__closures__ = {}; else f = o.hx__closures__[m.__id__]; if( f == null ) { f = function(){ return f.method.apply(f.scope, arguments); }; f.scope = o; f.method = m; o.hx__closures__[m.__id__] = f; } return f; };
var $_;
var $estr = function() { return _hcmn_.js_Boot.__string_rec(this,''); };
if(typeof winControllerPlugin=='undefined') { var winControllerPlugin = {}; };
winControllerPlugin.Activator = function(context) {
};
winControllerPlugin.Activator = ck_implements(winControllerPlugin.Activator,clientkernelModulesApi.IModuleActivator);
winControllerPlugin.Activator.__interfaces__ = [clientkernelModulesApi.IModuleActivator];
winControllerPlugin.Activator.__name__ = ["winControllerPlugin","Activator"];
winControllerPlugin.Activator.prototype.start = function(context) {
	context.getServiceTracker([viewBuilderApi.IViewBuilderFactory,clientkernelLoaderApi.IAssetRegistry,displayEngineApi.IDisplayProvider,winControllerApi.IWinControllerPluginService]).then($bind(this,this.initialize));
};
winControllerPlugin.Activator.prototype.initialize = function(context) {
	winControllerPlugin.ExternalService.initialize(context,function() {
		context.registerService(new winControllerPlugin.WinControllerPluginFactory(context),winControllerPluginApi.WinControllerPluginDeclaration,null);
	});
};
winControllerPlugin.Activator.prototype.stop = function(context) {
};
winControllerPlugin.Activator.main = function() {
};
winControllerPlugin.Activator.prototype.__class__ = winControllerPlugin.Activator;
winControllerPlugin.BaseWinControllerPlugin = function(assetRegistry,context) {
	this.visibleReels = [];
	this.reelWithExpandedWild = [];
	this.disposed = true;
	this.isFirstCycleSkipped = false;
	this.linesIdStack = [];
	this.assetRegistry = assetRegistry;
	this.viewBuilderFactory = winControllerPlugin.ExternalService.viewBuilderFactory;
	var bus = winControllerPlugin.ExternalService.bus;
	this.winControllerPluginPort = commonControls.ComponentContextExtension.getPort(context,winControllerPluginApi.IWinControllerPluginImplementationPort);
	this.busChanel = bus.getChannel("GFBus");
	this.busChanel.subscribe("wincontroller:showWin",$bind(this,this.onWinShowFirstTimeOnly));
	this.busChanel.subscribe("wincontroller:dispose",$bind(this,this.onForceDispose));
	this.winControllerPluginPort.onSkipFirstCycle($bind(this,this.onSkip));
	this.reelCellsHelper = winControllerPlugin.ExternalService.reelCellsHelper;
	var _g = [];
	var _g2 = 0;
	var _g1 = this.reelCellsHelper.reelsNum;
	while(_g2 < _g1) {
		var i = _g2++;
		_g.push(true);
	}
	this.visibleReels = _g;
};
winControllerPlugin.BaseWinControllerPlugin = ck_implements(winControllerPlugin.BaseWinControllerPlugin,winControllerApi.IWinControllerPlugin);
winControllerPlugin.BaseWinControllerPlugin.__interfaces__ = [winControllerApi.IWinControllerPlugin];
winControllerPlugin.BaseWinControllerPlugin.__name__ = ["winControllerPlugin","BaseWinControllerPlugin"];
winControllerPlugin.BaseWinControllerPlugin.prototype.linesIdStack = null;
winControllerPlugin.BaseWinControllerPlugin.prototype.isFirstCycleSkipped = null;
winControllerPlugin.BaseWinControllerPlugin.prototype.reelLayoutModel = null;
winControllerPlugin.BaseWinControllerPlugin.prototype.winAnimationRulesModel = null;
winControllerPlugin.BaseWinControllerPlugin.prototype.winSymbolsModel = null;
winControllerPlugin.BaseWinControllerPlugin.prototype.summaryWins = null;
winControllerPlugin.BaseWinControllerPlugin.prototype.currentWin = null;
winControllerPlugin.BaseWinControllerPlugin.prototype.disposed = null;
winControllerPlugin.BaseWinControllerPlugin.prototype.loadedAssets = null;
winControllerPlugin.BaseWinControllerPlugin.prototype.viewBuilderFactory = null;
winControllerPlugin.BaseWinControllerPlugin.prototype.assetRegistry = null;
winControllerPlugin.BaseWinControllerPlugin.prototype.busChanel = null;
winControllerPlugin.BaseWinControllerPlugin.prototype.container = null;
winControllerPlugin.BaseWinControllerPlugin.prototype.currentOutcome = null;
winControllerPlugin.BaseWinControllerPlugin.prototype.reelWithExpandedWild = null;
winControllerPlugin.BaseWinControllerPlugin.prototype.visibleReels = null;
winControllerPlugin.BaseWinControllerPlugin.prototype.viewBuilderContainerProvider = null;
winControllerPlugin.BaseWinControllerPlugin.prototype.animationPool = null;
winControllerPlugin.BaseWinControllerPlugin.prototype.reelCellsHelper = null;
winControllerPlugin.BaseWinControllerPlugin.prototype.winControllerPluginPort = null;
winControllerPlugin.BaseWinControllerPlugin.prototype.onForceDispose = function(e) {
	this.forceDispose();
};
winControllerPlugin.BaseWinControllerPlugin.prototype.onWinShowFirstTimeOnly = function(e) {
	this.linesIdStack = [];
	this.isFirstCycleSkipped = false;
	this.disposed = false;
};
winControllerPlugin.BaseWinControllerPlugin.prototype.onSkip = function() {
	this.isFirstCycleSkipped = true;
	this.immediateStopFirstCycle();
};
winControllerPlugin.BaseWinControllerPlugin.prototype.dispose = function() {
	this.currentWin = null;
	this.currentOutcome = null;
	this.disposed = true;
};
winControllerPlugin.BaseWinControllerPlugin.prototype.forceDispose = function() {
	this.dispose();
};
winControllerPlugin.BaseWinControllerPlugin.prototype.ready = function() {
};
winControllerPlugin.BaseWinControllerPlugin.prototype.setContainer = function(container) {
	this.container = container;
};
winControllerPlugin.BaseWinControllerPlugin.prototype.setCurrentWin = function(type,win) {
	this.currentWin = win;
};
winControllerPlugin.BaseWinControllerPlugin.prototype.setOutcome = function(outcome) {
	this.currentOutcome = outcome;
	if(winControllerPluginApi.WinPresentationOutcomeConfigurator.getWinPresentationCustomField(this.currentOutcome).animateBigSymbol) this.visibleReels = [true,false,false,false,true]; else {
		var _g = [];
		var _g2 = 0;
		var _g1 = this.reelCellsHelper.reelsNum;
		while(_g2 < _g1) {
			var i = _g2++;
			_g.push(true);
		}
		this.visibleReels = _g;
	}
};
winControllerPlugin.BaseWinControllerPlugin.prototype.setReelLayoutModel = function(reelLayoutModel) {
	this.reelLayoutModel = reelLayoutModel;
};
winControllerPlugin.BaseWinControllerPlugin.prototype.setWinAnimationRulesModel = function(winAnimationRulesModel) {
	this.winAnimationRulesModel = winAnimationRulesModel;
};
winControllerPlugin.BaseWinControllerPlugin.prototype.setWinSymbolsModel = function(winSymbolsModel) {
	this.winSymbolsModel = winSymbolsModel;
};
winControllerPlugin.BaseWinControllerPlugin.prototype.setLoadedAssets = function(loadedAssets) {
	this.loadedAssets = loadedAssets;
	this.viewBuilderContainerProvider = new uiHelper.ViewBuilderContainerProvider(this.viewBuilderFactory,loadedAssets,winControllerPlugin.BaseWinControllerPlugin.viewBuilderCache);
	var animationProvider = new uiHelper.VBAnimationComponentProvider(this.viewBuilderContainerProvider);
	var autogenAnimationPool = new uiHelper.AutogenAnimationPool(animationProvider,winControllerPlugin.BaseWinControllerPlugin.pool);
	this.animationPool = new uiHelper.AnimationPool(autogenAnimationPool);
};
winControllerPlugin.BaseWinControllerPlugin.prototype.showSummery = function(wins) {
	this.summaryWins = wins;
};
winControllerPlugin.BaseWinControllerPlugin.prototype.checkFirstCycle = function(win) {
	if(winControllerPluginApi.WinPresentationOutcomeConfigurator.getWinPresentationCustomField(this.currentOutcome).isSecondCycle) return false;
	var lineId;
	if(_hcmn_.js_Boot.__instanceof(win,slotModelApi.ScatterWin)) lineId = -1; else lineId = win.lineId;
	if(this.isFirstCycleSkipped || _hcmn_.HxOverrides.indexOf(this.linesIdStack,lineId,0) >= 0) return false; else {
		this.linesIdStack.push(lineId);
		return true;
	}
};
winControllerPlugin.BaseWinControllerPlugin.prototype.immediateStopFirstCycle = function() {
};
winControllerPlugin.BaseWinControllerPlugin.prototype.__class__ = winControllerPlugin.BaseWinControllerPlugin;
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin = function(assetRegistry,context,isAbove) {
	this.isLowWin = false;
	this.winSymbolsMap = [];
	this.vbAnimations = [];
	winControllerPlugin.BaseWinControllerPlugin.call(this,assetRegistry,context);
	this.winControllerPluginServiceHelper = new winControllerPlugin.WinControllerPluginServiceHelper(winControllerPlugin.ExternalService.getAnyService(winControllerApi.IWinControllerPluginService));
	this.winControllerConfiguration = winControllerPlugin.ExternalService.reelCellsHelper.winControllerConfiguration;
	this.isAbove = isAbove;
	this.winSymbolsMap = winControllerPlugin.ExternalService.reelCellsHelper.winControllerPluginConfig.additionalWinSymbolsAnimation.winSymbolsMap;
	this.winControllerPluginPort.onStopAnimation().subscribe($bind(this,this.handleLowWin));
};
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.__name__ = ["winControllerPlugin","AdditionalWinSymbolsAnimationPlugin"];
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.__super__ = winControllerPlugin.BaseWinControllerPlugin;
for(var k in winControllerPlugin.BaseWinControllerPlugin.prototype ) winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.prototype[k] = winControllerPlugin.BaseWinControllerPlugin.prototype[k];
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.prototype.winControllerPluginServiceHelper = null;
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.prototype.winControllerConfiguration = null;
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.prototype.isAbove = null;
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.prototype.vbAnimations = null;
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.prototype.winSymbolsMap = null;
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.prototype.isLowWin = null;
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.prototype.setCurrentWin = function(type,win) {
	winControllerPlugin.BaseWinControllerPlugin.prototype.setCurrentWin.call(this,type,win);
	this.hideAnimations();
	var customField = winControllerPluginApi.WinPresentationOutcomeConfigurator.getWinPresentationCustomField(this.currentOutcome);
	var showAdditionalAnimations = customField.showAdditionalAnimations;
	var scatterOnBigSymbol = customField.animateBigSymbol && type == "Scatter";
	var blankWinSymbol = this.reelCellsHelper.checkIsBlank(win.winningSymbol);
	if(showAdditionalAnimations && !blankWinSymbol && !scatterOnBigSymbol) this.showAboveWinSymbols(win);
};
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.prototype.immediateStopFirstCycle = function() {
	winControllerPlugin.BaseWinControllerPlugin.prototype.immediateStopFirstCycle.call(this);
	this.hideAnimations();
	if(this.currentWin == null) return;
	if(!this.reelCellsHelper.checkIsBlank(this.currentWin.winningSymbol)) this.showAboveWinSymbols(this.currentWin);
};
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.prototype.showAboveWinSymbols = function(win) {
	var lineId = win.lineId;
	var allWinSymbolsPerLine = this.winControllerPluginServiceHelper.getAllWinSymbolsPerLine();
	var winSymbolsPerWinLine = allWinSymbolsPerLine.h[lineId];
	var isFirstCycle = this.checkFirstCycle(win);
	var reelsInfo = this.currentWin.winPath.reelsInfo.slice();
	var _g = 0;
	while(_g < winSymbolsPerWinLine.length) {
		var winSymbol = winSymbolsPerWinLine[_g];
		++_g;
		var animations = this.getFilteredAnimations(win,winSymbol,isFirstCycle);
		var _g2 = 0;
		var _g1 = reelsInfo.length;
		while(_g2 < _g1) {
			var reel = _g2++;
			var _g4 = 0;
			var _g3 = reelsInfo[reel].length;
			while(_g4 < _g3) {
				var index = _g4++;
				if(reelsInfo[reel][index] == 1) {
					this.generateAnimationByPos(this.reelLayoutModel.getCellPosition(index,reel),animations);
					reelsInfo[reel][index] == 0;
				}
			}
		}
	}
};
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.prototype.generateAnimationByPos = function(pos,animations) {
	var _g = 0;
	while(_g < animations.length) {
		var animation = animations[_g];
		++_g;
		this.generateAndPlayAnimation(animation,pos);
	}
};
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.prototype.getFilteredAnimations = function(win,winSymbol,isFirstCycle) {
	var result = [];
	var winSymbolDefinitions = this.getWinSymbolsMapByAnimationIds([winSymbol.symbolName,win.winningSymbol]);
	var _g = 0;
	while(_g < winSymbolDefinitions.length) {
		var winSymbolDefinition = winSymbolDefinitions[_g];
		++_g;
		var _g1 = 0;
		var _g2 = winSymbolDefinition.animations;
		while(_g1 < _g2.length) {
			var animation = _g2[_g1];
			++_g1;
			var conditions = animation.conditions;
			var isPlayBothCycles = conditions.isPlayFirstCycle && conditions.isPlaySecondCycle;
			if(!isPlayBothCycles && conditions.isPlayFirstCycle != isFirstCycle) continue; else if(!isPlayBothCycles && conditions.isPlaySecondCycle == isFirstCycle) continue; else if(conditions.winType != null && conditions.winType != win.type) continue; else if(conditions.regExpWinType != null && commonTools.StringUtils.matches(win.type,conditions.regExpWinType)) continue;
			if(conditions.isAbove == this.isAbove) result.push(animation);
		}
	}
	return result;
};
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.prototype.generateAndPlayAnimation = function(animation,position) {
	var _g = this;
	var animationConfiguration = animation.animationConfiguration;
	var animationContent = this.animationPool.getAnimationFromPool(animationConfiguration.assetId);
	this.playAnimation(animationContent);
	this.adjustAnimationPosition(animationContent,position,animationConfiguration);
	if(animation.conditions.isPlayOnce) animationContent.addEventListener(animationConfiguration.stopEvent,function() {
		_g.backAnimationToPool(animationContent);
	});
	this.vbAnimations.push(animationContent);
};
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.prototype.playAnimation = function(animationContent) {
	var displayObject = animationContent.getDisplayObject();
	if(this.isLowWin) animationContent.gotoAndStop(false,"loop"); else animationContent.gotoAndPlay(false,"loop");
	this.container.addChild(displayObject);
};
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.prototype.adjustAnimationPosition = function(animationContent,position,animationConfiguration) {
	var displayObject = animationContent.getDisplayObject();
	displayObject.setX(position.get_x() + animationConfiguration.offsetX);
	displayObject.setY(position.get_y() + animationConfiguration.offsetY);
	uiHelper.ViewBuilderContainerExtension.setTrueScale(animationContent,animationConfiguration.scale);
	displayObject.setRotation(animationConfiguration.rotation);
	displayObject.setAlpha(animationConfiguration.alpha);
	if(animationConfiguration.bringToTop) displayObject.bringToTop();
	if(animationConfiguration.sendToBottom) displayObject.sendToBottom();
};
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.prototype.dispose = function() {
	this.hideAnimations();
	winControllerPlugin.BaseWinControllerPlugin.prototype.dispose.call(this);
};
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.prototype.hideAnimations = function() {
	var _g = 0;
	var _g1 = this.vbAnimations;
	while(_g < _g1.length) {
		var vbAnimation = _g1[_g];
		++_g;
		this.animationPool.backAnimationToPool(vbAnimation.getDisplayObject().getName(),vbAnimation);
	}
	this.vbAnimations = [];
};
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.prototype.backAnimationToPool = function(vbAnimation) {
	this.animationPool.backAnimationToPool(vbAnimation.getDisplayObject().getName(),vbAnimation);
};
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.prototype.getWinSymbolsMapByAnimationIds = function(ids) {
	var result = [];
	var _g = 0;
	while(_g < ids.length) {
		var id = ids[_g];
		++_g;
		result = result.concat(this.getWinSymbolsMapByAnimationId(id));
	}
	return result;
};
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.prototype.getWinSymbolsMapByAnimationId = function(symbolName) {
	return this.winSymbolsMap.filter(function(winSymbolDefinition) {
		return _hcmn_.HxOverrides.indexOf(winSymbolDefinition.symbolIds,symbolName,0) >= 0;
	});
};
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.prototype.handleLowWin = function(e) {
	this.isLowWin = e.getPayload();
};
winControllerPlugin.AdditionalWinSymbolsAnimationPlugin.prototype.__class__ = winControllerPlugin.AdditionalWinSymbolsAnimationPlugin;
winControllerPlugin.AnticipationAnimationPlugin = function(assetRegistry,context) {
	this.bonusAnticipation = false;
	this.vbAnimations = [];
	winControllerPlugin.BaseWinControllerPlugin.call(this,assetRegistry,context);
};
winControllerPlugin.AnticipationAnimationPlugin.__name__ = ["winControllerPlugin","AnticipationAnimationPlugin"];
winControllerPlugin.AnticipationAnimationPlugin.__super__ = winControllerPlugin.BaseWinControllerPlugin;
for(var k in winControllerPlugin.BaseWinControllerPlugin.prototype ) winControllerPlugin.AnticipationAnimationPlugin.prototype[k] = winControllerPlugin.BaseWinControllerPlugin.prototype[k];
winControllerPlugin.AnticipationAnimationPlugin.prototype.config = null;
winControllerPlugin.AnticipationAnimationPlugin.prototype.bonusConfig = null;
winControllerPlugin.AnticipationAnimationPlugin.prototype.vbAnimations = null;
winControllerPlugin.AnticipationAnimationPlugin.prototype.tensionReels = null;
winControllerPlugin.AnticipationAnimationPlugin.prototype.bonusAnticipation = null;
winControllerPlugin.AnticipationAnimationPlugin.prototype.bonusReelPosition = null;
winControllerPlugin.AnticipationAnimationPlugin.prototype.ready = function() {
	this.init(this.reelCellsHelper.winControllerPluginConfig.anticipation.animation);
	this.bonusConfig = this.reelCellsHelper.winControllerPluginConfig.anticipation.bonusAnimation;
};
winControllerPlugin.AnticipationAnimationPlugin.prototype.init = function(config) {
	this.config = config;
	this.busChanel.subscribe("reels:stopSpin",$bind(this,this.onStopSpin));
	this.busChanel.subscribe("reels:reelStopped",$bind(this,this.onReelStopped));
	this.busChanel.subscribe("reels:FREE_SPINS:reelStopped",$bind(this,this.onBigReelStopped));
	this.busChanel.subscribe("bonusreels:setActive",$bind(this,this.onBonusReelsActivate));
	this.busChanel.subscribe("bonusreels:startSpin",$bind(this,this.onBonusReelsStart));
	this.busChanel.subscribe("reels:BONUS_GAME:reelStopped",$bind(this,this.onBonusReelStopped));
	this.busChanel.subscribe("slotmodel:spinAborted",$bind(this,this.onBonusReelStopped));
};
winControllerPlugin.AnticipationAnimationPlugin.prototype.onStopSpin = function(e) {
	this.tensionReels = e.getPayload().tensionReels;
};
winControllerPlugin.AnticipationAnimationPlugin.prototype.onReelStopped = function(e) {
	this.hideAll();
	var nextReelId = e.getPayload() + 1;
	if(this.isAnticipationReel(nextReelId)) this.showAnimation(nextReelId);
};
winControllerPlugin.AnticipationAnimationPlugin.prototype.onBigReelStopped = function(e) {
	var lastReelId = this.reelCellsHelper.reelsNum - 1;
	if(this.isAnticipationReel(lastReelId)) this.showAnimation(lastReelId);
};
winControllerPlugin.AnticipationAnimationPlugin.prototype.isAnticipationReel = function(reelId) {
	return this.tensionReels.length > reelId && this.tensionReels[reelId] == 1;
};
winControllerPlugin.AnticipationAnimationPlugin.prototype.onBonusReelsActivate = function(e) {
	this.bonusAnticipation = e.getPayload().length == 1;
	if(this.bonusAnticipation) {
		var bonusReelId = e.getPayload()[0];
		var baseGameReel = bonusReelId / this.reelCellsHelper.cellsNum | 0;
		var baseGameCell = bonusReelId % this.reelCellsHelper.cellsNum;
		this.bonusReelPosition = this.reelLayoutModel.getCellPosition(baseGameCell,baseGameReel);
	}
};
winControllerPlugin.AnticipationAnimationPlugin.prototype.onBonusReelsStart = function(e) {
	if(this.bonusAnticipation) this.generateAndPlayAnimation(this.bonusConfig.assetId,this.bonusReelPosition);
};
winControllerPlugin.AnticipationAnimationPlugin.prototype.onBonusReelStopped = function(e) {
	if(this.bonusAnticipation) this.dispose();
};
winControllerPlugin.AnticipationAnimationPlugin.prototype.showAnimation = function(reelId) {
	var position = this.reelLayoutModel.getCellPosition(0,reelId);
	this.generateAndPlayAnimation(this.config.assetId,position);
};
winControllerPlugin.AnticipationAnimationPlugin.prototype.generateAndPlayAnimation = function(winAnimationID,position) {
	winControllerPlugin.ExternalService.busChanel.publish("WinControllerPlugin:anticipation_" + (this.bonusAnticipation?"ce":"fs"),null);
	if(winAnimationID != null && winAnimationID != "") {
		var animationContent = this.animationPool.getAnimationFromPool(winAnimationID);
		this.playAnimation(animationContent,position);
		this.vbAnimations.push(animationContent);
	}
};
winControllerPlugin.AnticipationAnimationPlugin.prototype.playAnimation = function(animationContent,position) {
	var displayObject = animationContent.getDisplayObject();
	animationContent.gotoAndPlay(false,"loop");
	var currConfig;
	if(this.bonusAnticipation) currConfig = this.bonusConfig; else currConfig = this.config;
	animationContent.addEventListener(currConfig.stopEvent,function() {
		animationContent.stop();
	});
	displayObject.setX(position.get_x() + currConfig.offsetX);
	displayObject.setY(position.get_y() + currConfig.offsetY);
	displayObject.setAlpha(currConfig.alpha);
	uiHelper.ViewBuilderContainerExtension.setTrueScale(animationContent,currConfig.scale);
	this.container.addChild(displayObject);
};
winControllerPlugin.AnticipationAnimationPlugin.prototype.dispose = function() {
	this.hideAll();
	winControllerPlugin.BaseWinControllerPlugin.prototype.dispose.call(this);
};
winControllerPlugin.AnticipationAnimationPlugin.prototype.hideAll = function() {
	var _g = 0;
	var _g1 = this.vbAnimations;
	while(_g < _g1.length) {
		var vbAnimation = _g1[_g];
		++_g;
		this.animationPool.backAnimationToPool(vbAnimation.getDisplayObject().getName(),vbAnimation);
	}
	this.vbAnimations = [];
	this.bonusAnticipation = false;
	this.bonusReelPosition = null;
};
winControllerPlugin.AnticipationAnimationPlugin.prototype.__class__ = winControllerPlugin.AnticipationAnimationPlugin;
winControllerPlugin.BigSymbolPlugin = function(assetRegistry,context) {
	this.isLowWin = false;
	this.currentAnimationId = "";
	this.assetId = new _hcmn_.haxe_ds_StringMap();
	winControllerPlugin.BaseWinControllerPlugin.call(this,assetRegistry,context);
	this.winControllerPluginPort.onStopAnimation().subscribe($bind(this,this.handleLowWin));
};
winControllerPlugin.BigSymbolPlugin.__name__ = ["winControllerPlugin","BigSymbolPlugin"];
winControllerPlugin.BigSymbolPlugin.__super__ = winControllerPlugin.BaseWinControllerPlugin;
for(var k in winControllerPlugin.BaseWinControllerPlugin.prototype ) winControllerPlugin.BigSymbolPlugin.prototype[k] = winControllerPlugin.BaseWinControllerPlugin.prototype[k];
winControllerPlugin.BigSymbolPlugin.prototype.config = null;
winControllerPlugin.BigSymbolPlugin.prototype.assetId = null;
winControllerPlugin.BigSymbolPlugin.prototype.currentAnimationId = null;
winControllerPlugin.BigSymbolPlugin.prototype.animation = null;
winControllerPlugin.BigSymbolPlugin.prototype.stopBonusSpinPayload = null;
winControllerPlugin.BigSymbolPlugin.prototype.labels = null;
winControllerPlugin.BigSymbolPlugin.prototype.fireballLabel = null;
winControllerPlugin.BigSymbolPlugin.prototype.labelData = null;
winControllerPlugin.BigSymbolPlugin.prototype.isLowWin = null;
winControllerPlugin.BigSymbolPlugin.prototype.ready = function() {
	this.init(this.reelCellsHelper.winControllerPluginConfig.bigSymbolPlugin);
};
winControllerPlugin.BigSymbolPlugin.prototype.init = function(config) {
	this.config = config;
	this.initAssetMap();
	this.addFireballLabels();
	this.winControllerPluginPort.onPlayBigSymbol($bind(this,this.onPlaySymbol));
	this.winControllerPluginPort.onSetBigFireballLabel($bind(this,this.onSetLabelValue));
	this.winControllerPluginPort.onHideIdleAnimations($bind(this,this.onHideIdle));
	this.busChanel.subscribe("fsreels:stopSpin",$bind(this,this.onStopBigReel));
	this.busChanel.subscribe("reels:FREE_SPINS:reelStopped",$bind(this,this.onBigReelStopped));
};
winControllerPlugin.BigSymbolPlugin.prototype.initAssetMap = function() {
	var _g = 0;
	var _g1 = this.config.winSymbolsMap;
	while(_g < _g1.length) {
		var item = _g1[_g];
		++_g;
		this.assetId.set(item.id,item.winAnimationID);
	}
};
winControllerPlugin.BigSymbolPlugin.prototype.addFireballLabels = function() {
	this.labels = new winControllerPlugin.FireballLabels();
	this.labels.init(this.loadedAssets,true);
	this.fireballLabel = this.labels.addLabel(this.config.baseReelId,this.config.baseCellId);
	this.setPosition(this.fireballLabel);
	this.fireballLabel.setScale(this.config.labelScale);
	this.fireballLabel.setVisible(false);
	this.container.addChild(this.fireballLabel);
};
winControllerPlugin.BigSymbolPlugin.prototype.setCurrentWin = function(type,win) {
	winControllerPlugin.BaseWinControllerPlugin.prototype.setCurrentWin.call(this,type,win);
	if(this.isPlayingFireball()) return;
	if(this.currentOutcome != null && winControllerPluginApi.WinPresentationOutcomeConfigurator.getWinPresentationCustomField(this.currentOutcome).animateBigSymbol) {
		var symbol = this.currentOutcome.reelStop.reels[this.config.baseReelId][this.config.baseCellId];
		this.onPlaySymbol(symbol);
	}
};
winControllerPlugin.BigSymbolPlugin.prototype.onPlaySymbol = function(id) {
	if(this.assetId.get(id) == this.currentAnimationId) return;
	this.currentAnimationId = this.assetId.get(id);
	this.initAndPlayAnimation();
};
winControllerPlugin.BigSymbolPlugin.prototype.isFireballSymbol = function(id) {
	return id.indexOf("v0") != -1;
};
winControllerPlugin.BigSymbolPlugin.prototype.isPlayingFireball = function() {
	return this.currentAnimationId == this.assetId.get("v01");
};
winControllerPlugin.BigSymbolPlugin.prototype.initAndPlayAnimation = function() {
	if(this.animation != null) this.animationPool.backAnimationToPool(this.animation.getDisplayObject().getName(),this.animation);
	this.animation = this.animationPool.getAnimationFromPool(this.currentAnimationId);
	var displayObject = this.animation.getDisplayObject();
	this.setPosition(displayObject);
	if(!this.isLowWin) this.animation.gotoAndPlay(false,"firstFrame");
	uiHelper.ViewBuilderContainerExtension.setTrueScale(this.animation,this.config.scale);
	this.container.addChild(displayObject);
	this.showFireballLabel();
};
winControllerPlugin.BigSymbolPlugin.prototype.setPosition = function(obj) {
	var position = this.reelLayoutModel.getCellPosition(this.config.baseCellId,this.config.baseReelId);
	obj.setX(position.get_x() + this.config.offsetX);
	obj.setY(position.get_y() + this.config.offsetY);
};
winControllerPlugin.BigSymbolPlugin.prototype.onStopBigReel = function(e) {
	this.stopBonusSpinPayload = e.getPayload();
};
winControllerPlugin.BigSymbolPlugin.prototype.onBigReelStopped = function(e) {
	var stopSymbol = this.stopBonusSpinPayload.reelPicture[0][1];
	if(this.isFireballSymbol(stopSymbol)) {
		this.currentAnimationId = this.assetId.get(stopSymbol);
		this.initAndPlayAnimation();
	}
};
winControllerPlugin.BigSymbolPlugin.prototype.onSetLabelValue = function(payload) {
	this.labelData = payload;
	this.showFireballLabel();
};
winControllerPlugin.BigSymbolPlugin.prototype.showFireballLabel = function() {
	if(this.isPlayingFireball()) {
		this.labels.updateOneLabel(this.config.baseReelId,this.config.baseCellId,this.labelData);
		this.fireballLabel.bringToTop();
	}
	this.fireballLabel.setVisible(this.isPlayingFireball());
};
winControllerPlugin.BigSymbolPlugin.prototype.onHideIdle = function() {
	this.hide();
};
winControllerPlugin.BigSymbolPlugin.prototype.dispose = function() {
	if(!this.isPlayingFireball()) this.hide();
};
winControllerPlugin.BigSymbolPlugin.prototype.hide = function() {
	if(this.animation != null) this.animationPool.backAnimationToPool(this.animation.getDisplayObject().getName(),this.animation);
	this.animation = null;
	this.currentAnimationId = "";
	this.fireballLabel.setVisible(false);
	winControllerPlugin.BaseWinControllerPlugin.prototype.dispose.call(this);
};
winControllerPlugin.BigSymbolPlugin.prototype.handleLowWin = function(e) {
	this.isLowWin = e.getPayload();
};
winControllerPlugin.BigSymbolPlugin.prototype.__class__ = winControllerPlugin.BigSymbolPlugin;
winControllerPlugin.DetailWinPlugin = function(assetRegistry,context) {
	winControllerPlugin.BaseWinControllerPlugin.call(this,assetRegistry,context);
	this.winControllerPluginService = winControllerPlugin.ExternalService.getAnyService(winControllerApi.IWinControllerPluginService);
	this.translationManager = winControllerPlugin.ExternalService.getAnyService(translationmanagerApi.ITranslationManager);
	this.label = new winControllerPlugin.DetailWinPluginLabel(this.translationManager);
};
winControllerPlugin.DetailWinPlugin.__name__ = ["winControllerPlugin","DetailWinPlugin"];
winControllerPlugin.DetailWinPlugin.__super__ = winControllerPlugin.BaseWinControllerPlugin;
for(var k in winControllerPlugin.BaseWinControllerPlugin.prototype ) winControllerPlugin.DetailWinPlugin.prototype[k] = winControllerPlugin.BaseWinControllerPlugin.prototype[k];
winControllerPlugin.DetailWinPlugin.prototype.winControllerPluginService = null;
winControllerPlugin.DetailWinPlugin.prototype.translationManager = null;
winControllerPlugin.DetailWinPlugin.prototype.detailWinConfig = null;
winControllerPlugin.DetailWinPlugin.prototype.label = null;
winControllerPlugin.DetailWinPlugin.prototype.ready = function() {
	winControllerPlugin.BaseWinControllerPlugin.prototype.ready.call(this);
	this.init(this.reelCellsHelper.winControllerPluginConfig.detailWin);
};
winControllerPlugin.DetailWinPlugin.prototype.init = function(detailWinConfig) {
	this.detailWinConfig = detailWinConfig;
	var this1 = this.winControllerPluginService.getAllPlugins();
	this1.remove("DETAIL_WIN");
	var this2 = this.winControllerPluginService.getAllPlugins();
	this2.set("DETAIL_WIN",this);
	this.label.initLabel(this.viewBuilderContainerProvider,detailWinConfig);
};
winControllerPlugin.DetailWinPlugin.prototype.setCurrentWin = function(type,win) {
	winControllerPlugin.BaseWinControllerPlugin.prototype.setCurrentWin.call(this,type,win);
	this.hide();
	var isNotZeroWin = winControllerPlugin.ExternalService.moneyValueProvider.provide(win.payout).isNotZero();
	var customField = winControllerPluginApi.WinPresentationOutcomeConfigurator.getWinPresentationCustomField(this.currentOutcome);
	if(isNotZeroWin && customField.showDetailWin != false) this.showDetailedWin(win);
};
winControllerPlugin.DetailWinPlugin.prototype.showDetailedWin = function(win) {
	var position = this.getCellPositionForDetailedWin(win);
	var style;
	if(this.isBonusOrScatter(win)) style = this.detailWinConfig.bonusScatterStyle; else style = this.getLineStyle(win.lineId);
	this.label.setupLabel(this.getDetailWinText(win),position,style);
	this.container.addChild(this.label.getDisplayObject());
};
winControllerPlugin.DetailWinPlugin.prototype.getDetailWinText = function(win) {
	var modernPrice = commonTools.FloatUtil.correctDivision(parseFloat(win.payout),win.multiplier) + "";
	return this.getFormattedPrice(modernPrice,win.multiplier);
};
winControllerPlugin.DetailWinPlugin.prototype.getLineStyle = function(lineId) {
	return this.detailWinConfig.lineStyles.filter(function(d) {
		return d.id == lineId;
	})[0];
};
winControllerPlugin.DetailWinPlugin.prototype.getFormattedPrice = function(price,multiplier) {
	if(multiplier == null) multiplier = 0;
	var formattedPrice = winControllerPlugin.ExternalService.moneyFormatter.format(price);
	var translatedPrice = this.translationManager.stringLookup(this.detailWinConfig.detailWinTextId,[formattedPrice]);
	if(multiplier > 1) translatedPrice = this.translationManager.stringLookup(this.detailWinConfig.detailWinWithMultiplierTextId,[formattedPrice,multiplier]);
	return translatedPrice;
};
winControllerPlugin.DetailWinPlugin.prototype.getCellPositionForDetailedWin = function(win) {
	var winPath = win.winPath.reelsInfo;
	var reelId = 0;
	var cellId = 0;
	if(this.isPositionByWinNameConfigured(win.name)) {
		var positionOnReels = this.getConfiguredPositionByWinName(win.name);
		reelId = positionOnReels.reel;
		cellId = positionOnReels.cell;
	} else if(this.isBonusOrScatter(win)) {
		reelId = this.getBestByPriorityReelWithSymbol(winPath);
		cellId = this.getBestByPriorityCellWithSymbol(winPath,reelId);
	} else {
		reelId = this.detailWinConfig.defaultReel;
		cellId = _hcmn_.HxOverrides.indexOf(winPath[reelId],1,0);
	}
	return this.reelLayoutModel.getCellPosition(cellId,reelId);
};
winControllerPlugin.DetailWinPlugin.prototype.isPositionByWinNameConfigured = function(name) {
	return _hcmn_.Lambda.exists(this.detailWinConfig.positionByWinName,function(item) {
		return item.name == name;
	});
};
winControllerPlugin.DetailWinPlugin.prototype.getConfiguredPositionByWinName = function(name) {
	return _hcmn_.Lambda.find(this.detailWinConfig.positionByWinName,function(item) {
		return item.name == name;
	});
};
winControllerPlugin.DetailWinPlugin.prototype.isBonusOrScatter = function(win) {
	return _hcmn_.HxOverrides.indexOf(this.detailWinConfig.bonusScatterWinPosition.symbols,win.winningSymbol,0) >= 0;
};
winControllerPlugin.DetailWinPlugin.prototype.getBestByPriorityReelWithSymbol = function(winPath) {
	var reelsOrder = this.detailWinConfig.bonusScatterWinPosition.bestReelIndexByPriority;
	var _g = 0;
	while(_g < reelsOrder.length) {
		var i = reelsOrder[_g];
		++_g;
		if(_hcmn_.HxOverrides.indexOf(winPath[i],1,0) >= 0) return i;
	}
	return 0;
};
winControllerPlugin.DetailWinPlugin.prototype.getBestByPriorityCellWithSymbol = function(winPath,reelId) {
	var cellsOrder = this.detailWinConfig.bonusScatterWinPosition.bestCellIndexByPriority;
	var _g = 0;
	while(_g < cellsOrder.length) {
		var j = cellsOrder[_g];
		++_g;
		if(winPath[reelId][j] == 1) return j;
	}
	return 0;
};
winControllerPlugin.DetailWinPlugin.prototype.dispose = function() {
	this.hide();
	winControllerPlugin.BaseWinControllerPlugin.prototype.dispose.call(this);
};
winControllerPlugin.DetailWinPlugin.prototype.hide = function() {
	this.container.removeChild(this.label.getDisplayObject());
};
winControllerPlugin.DetailWinPlugin.prototype.__class__ = winControllerPlugin.DetailWinPlugin;
winControllerPlugin.ExpandingWildsPlugin = function(assetRegistry,context) {
	this.isLowWin = false;
	this.numExpanding = 0;
	this.animations = [];
	winControllerPlugin.BaseWinControllerPlugin.call(this,assetRegistry,context);
	this.winControllerPluginPort.onStopAnimation().subscribe($bind(this,this.handleLowWin));
};
winControllerPlugin.ExpandingWildsPlugin.__name__ = ["winControllerPlugin","ExpandingWildsPlugin"];
winControllerPlugin.ExpandingWildsPlugin.__super__ = winControllerPlugin.BaseWinControllerPlugin;
for(var k in winControllerPlugin.BaseWinControllerPlugin.prototype ) winControllerPlugin.ExpandingWildsPlugin.prototype[k] = winControllerPlugin.BaseWinControllerPlugin.prototype[k];
winControllerPlugin.ExpandingWildsPlugin.prototype.config = null;
winControllerPlugin.ExpandingWildsPlugin.prototype.animations = null;
winControllerPlugin.ExpandingWildsPlugin.prototype.numExpanding = null;
winControllerPlugin.ExpandingWildsPlugin.prototype.isLowWin = null;
winControllerPlugin.ExpandingWildsPlugin.prototype.ready = function() {
	this.init(this.reelCellsHelper.winControllerPluginConfig.expanding);
};
winControllerPlugin.ExpandingWildsPlugin.prototype.init = function(config) {
	this.config = config;
	this.winControllerPluginPort.onExpandWilds($bind(this,this.onExpand));
	this.resetReelsWithExpandedWilds();
};
winControllerPlugin.ExpandingWildsPlugin.prototype.onExpand = function(payload) {
	if(payload.skipIntro) this.resetLoopedAnimation();
	var path = payload.path;
	this.numExpanding = 0;
	var _g1 = 0;
	var _g = path.length;
	while(_g1 < _g) {
		var reel = _g1++;
		var wildPosOnReel = _hcmn_.HxOverrides.indexOf(path[reel],1,0);
		if(wildPosOnReel >= 0) {
			this.showAnimation(reel,wildPosOnReel,payload.skipIntro);
			this.reelWithExpandedWild[reel] = true;
		}
	}
 _hcmn_.haxe_Timer.delay($bind(this,this.hideStaticSymbolsOnWildReels),payload.skipIntro?0:500);
};
winControllerPlugin.ExpandingWildsPlugin.prototype.resetLoopedAnimation = function() {
	var _g = 0;
	var _g1 = this.animations;
	while(_g < _g1.length) {
		var anim = _g1[_g];
		++_g;
		if(!this.isLowWin) anim.gotoAndPlay(false,"loop_anim");
	}
};
winControllerPlugin.ExpandingWildsPlugin.prototype.showAnimation = function(reelId,wildPosOnReel,skipIntro) {
	if(skipIntro == null) skipIntro = false;
	var position = this.reelLayoutModel.getCellPosition(0,reelId);
	this.generateAndPlayAnimation(this.config.animations[wildPosOnReel],position,skipIntro);
};
winControllerPlugin.ExpandingWildsPlugin.prototype.generateAndPlayAnimation = function(config,position,skipIntro) {
	if(skipIntro == null) skipIntro = false;
	var _g = this;
	var animationContent = this.animationPool.getAnimationFromPool(config.assetId);
	this.playAnimation(animationContent,position,config,skipIntro);
	this.numExpanding++;
	animationContent.addEventListener(config.stopEvent,function() {
		_g.onExpandFinished();
		animationContent.removeEventListener(config.stopEvent);
	});
	animationContent.addEventListener("loop_end",function() {
		_g.resetLoopedAnimation();
	});
	this.animations.push(animationContent);
};
winControllerPlugin.ExpandingWildsPlugin.prototype.playAnimation = function(animationContent,position,config,skipIntro) {
	if(skipIntro == null) skipIntro = false;
	var displayObject = animationContent.getDisplayObject();
	animationContent.gotoAndPlay(false,skipIntro?"loop_anim":"firstFrame");
	displayObject.setX(position.get_x() + config.offsetX);
	displayObject.setY(position.get_y() + config.offsetY);
	displayObject.setAlpha(config.alpha);
	uiHelper.ViewBuilderContainerExtension.setTrueScale(animationContent,config.scale);
	this.container.addChild(displayObject);
};
winControllerPlugin.ExpandingWildsPlugin.prototype.onExpandFinished = function() {
	this.numExpanding--;
	if(this.numExpanding == 0) this.sendExpanded();
};
winControllerPlugin.ExpandingWildsPlugin.prototype.sendExpanded = function() {
	this.winControllerPluginPort.wildsExpanded();
	if(this.isLowWin) {
		var _g = 0;
		var _g1 = this.animations;
		while(_g < _g1.length) {
			var anim = _g1[_g];
			++_g;
			anim.gotoAndStop(false,"loop_anim");
		}
	}
};
winControllerPlugin.ExpandingWildsPlugin.prototype.hideStaticSymbolsOnWildReels = function() {
	var visibilityArray = [];
	var _g1 = 0;
	var _g = this.reelCellsHelper.reelsNum;
	while(_g1 < _g) {
		var reel = _g1++;
		var value;
		if(this.reelWithExpandedWild[reel]) value = 1; else value = 0;
		visibilityArray.push((function($this) {
			var $r;
			var _g2 = [];
			{
				var _g4 = 0;
				var _g3 = $this.reelCellsHelper.cellsNum;
				while(_g4 < _g3) {
					var i = _g4++;
					_g2.push(value);
				}
			}
			$r = _g2;
			return $r;
		}(this)));
	}
	this.reelLayoutModel.setCellVisibility(visibilityArray);
};
winControllerPlugin.ExpandingWildsPlugin.prototype.forceDispose = function() {
	this.hide();
};
winControllerPlugin.ExpandingWildsPlugin.prototype.dispose = function() {
};
winControllerPlugin.ExpandingWildsPlugin.prototype.hide = function() {
	if(this.animations.length > 0) this.reelLayoutModel.resetReelVisibility();
	var _g = 0;
	var _g1 = this.animations;
	while(_g < _g1.length) {
		var anim = _g1[_g];
		++_g;
		anim.removeEventListener("loop_end");
		this.animationPool.backAnimationToPool(anim.getDisplayObject().getName(),anim);
	}
	this.animations = [];
	this.numExpanding = -1;
	this.resetReelsWithExpandedWilds();
	winControllerPlugin.BaseWinControllerPlugin.prototype.dispose.call(this);
};
winControllerPlugin.ExpandingWildsPlugin.prototype.resetReelsWithExpandedWilds = function() {
	var _g = [];
	var _g2 = 0;
	var _g1 = this.reelCellsHelper.reelsNum;
	while(_g2 < _g1) {
		var i = _g2++;
		_g.push(false);
	}
	this.reelWithExpandedWild = _g;
};
winControllerPlugin.ExpandingWildsPlugin.prototype.handleLowWin = function(e) {
	this.isLowWin = e.getPayload();
};
winControllerPlugin.ExpandingWildsPlugin.prototype.__class__ = winControllerPlugin.ExpandingWildsPlugin;
winControllerPlugin.ExternalService = function() { };
winControllerPlugin.ExternalService.__name__ = ["winControllerPlugin","ExternalService"];
winControllerPlugin.ExternalService.displayProvider = null;
winControllerPlugin.ExternalService.assetRegistry = null;
winControllerPlugin.ExternalService.variableRegistry = null;
winControllerPlugin.ExternalService.bus = null;
winControllerPlugin.ExternalService.busChanel = null;
winControllerPlugin.ExternalService.logger = null;
winControllerPlugin.ExternalService.viewBuilderFactory = null;
winControllerPlugin.ExternalService.uiHelper = null;
winControllerPlugin.ExternalService.reelCellsHelper = null;
winControllerPlugin.ExternalService.moneyFormatter = null;
winControllerPlugin.ExternalService.moneyValueProvider = null;
winControllerPlugin.ExternalService.context = null;
winControllerPlugin.ExternalService.initialize = function(context,calbackFunction) {
	winControllerPlugin.ExternalService.context = context;
	winControllerPlugin.ExternalService.displayProvider = commonControls.ModuleContextExtension.getService(context,displayEngineApi.IDisplayProvider);
	winControllerPlugin.ExternalService.assetRegistry = commonControls.ModuleContextExtension.getService(context,clientkernelLoaderApi.IAssetRegistry);
	winControllerPlugin.ExternalService.variableRegistry = commonControls.ModuleContextExtension.getService(context,clientkernelLoaderApi.IVariableRegistry);
	winControllerPlugin.ExternalService.viewBuilderFactory = commonControls.ModuleContextExtension.getService(context,viewBuilderApi.IViewBuilderFactory);
	winControllerPlugin.ExternalService.bus = commonControls.ModuleContextExtension.getService(context,clientkernelEventbusApi.IEventBus);
	winControllerPlugin.ExternalService.busChanel = winControllerPlugin.ExternalService.bus.getChannel("GFBus");
	var loggerFactory = commonControls.ModuleContextExtension.getService(context,clientkernelLoggerApi.ILoggerFactory);
	winControllerPlugin.ExternalService.logger = loggerFactory.getLogger(context.getModule().getSymbolicName());
	winControllerPlugin.ExternalService.moneyFormatter = commonControls.ModuleContextExtension.getService(context,moneyApi.IMoneyFormatter);
	winControllerPlugin.ExternalService.moneyValueProvider = new commonTools.MoneyValueProvider(winControllerPlugin.ExternalService.moneyFormatter);
	winControllerPlugin.ExternalService.uiHelper = uiHelper.UiHelper.getUiHelper(winControllerPlugin.ExternalService.displayProvider);
	var assets = ["slot-definition_json","reel-config_json","win-controller-assets/win-controller-configuration","win-controller-assets/WIN_CONTROLLER_CONFIGURATION"];
	winControllerPlugin.ExternalService.load(assets,function(data) {
		winControllerPlugin.ExternalService.reelCellsHelper = new winControllerPlugin.ReelCellsHelper(_hcmn_.__map_reserved["slot-definition_json"] != null?data.getReserved("slot-definition_json"):data.h["slot-definition_json"],_hcmn_.__map_reserved["reel-config_json"] != null?data.getReserved("reel-config_json"):data.h["reel-config_json"],_hcmn_.__map_reserved["win-controller-configuration"] != null?data.getReserved("win-controller-configuration"):data.h["win-controller-configuration"],_hcmn_.__map_reserved.WIN_CONTROLLER_CONFIGURATION != null?data.getReserved("WIN_CONTROLLER_CONFIGURATION"):data.h["WIN_CONTROLLER_CONFIGURATION"]);
		calbackFunction();
	});
};
winControllerPlugin.ExternalService.getAnyService = function(iface) {
	return commonControls.ModuleContextExtension.getService(winControllerPlugin.ExternalService.context,iface);
};
winControllerPlugin.ExternalService.load = function(assetsToBeLoaded,calbackFunction,timeoutToBeLoaded) {
	if(timeoutToBeLoaded == null) timeoutToBeLoaded = 60000;
	var timeoutId = window.setTimeout(function() {
		winControllerPlugin.ExternalService.logger.error("Would not loaded assets: " + _hcmn_.Std.string(assetsToBeLoaded) + " durin: " + timeoutToBeLoaded + " milliseconds");
	},timeoutToBeLoaded);
	winControllerPlugin.ExternalService.assetRegistry.getAssetsContent(assetsToBeLoaded).then(function(loadedAssets) {
		window.clearTimeout(timeoutId);
		calbackFunction(loadedAssets);
	});
};
winControllerPlugin.ExternalService.publish = function(topic,data) {
	winControllerPlugin.ExternalService.busChanel.publish(topic,data);
};
winControllerPlugin.ExternalService.loadConfig = function(config_id,configCallback) {
	winControllerPlugin.ExternalService.assetRegistry.getAsset(config_id).getContent().then(function(data) {
		configCallback(data);
	});
};
winControllerPlugin.ExternalService.prototype.__class__ = winControllerPlugin.ExternalService;
winControllerPlugin.LandingSymbolsPlugin = function(assetRegistry,context) {
	this.isLowWin = false;
	this.vbAnimations = new _hcmn_.haxe_ds_StringMap();
	winControllerPlugin.BaseWinControllerPlugin.call(this,assetRegistry,context);
};
winControllerPlugin.LandingSymbolsPlugin.__name__ = ["winControllerPlugin","LandingSymbolsPlugin"];
winControllerPlugin.LandingSymbolsPlugin.__super__ = winControllerPlugin.BaseWinControllerPlugin;
for(var k in winControllerPlugin.BaseWinControllerPlugin.prototype ) winControllerPlugin.LandingSymbolsPlugin.prototype[k] = winControllerPlugin.BaseWinControllerPlugin.prototype[k];
winControllerPlugin.LandingSymbolsPlugin.prototype.landingSymbols = null;
winControllerPlugin.LandingSymbolsPlugin.prototype.vbAnimations = null;
winControllerPlugin.LandingSymbolsPlugin.prototype.stopSpinPayload = null;
winControllerPlugin.LandingSymbolsPlugin.prototype.fireballLabels = null;
winControllerPlugin.LandingSymbolsPlugin.prototype.isLowWin = null;
winControllerPlugin.LandingSymbolsPlugin.prototype.ready = function() {
	this.init(this.reelCellsHelper.winControllerPluginConfig.landingSymbols);
};
winControllerPlugin.LandingSymbolsPlugin.prototype.init = function(landingSymbols) {
	this.landingSymbols = landingSymbols;
	this.fireballLabels = new winControllerPlugin.FireballLabels();
	this.fireballLabels.init(this.loadedAssets);
	this.busChanel.subscribe("reels:stopSpin",$bind(this,this.onStopSpin));
	this.busChanel.subscribe("reels:reelStopped",$bind(this,this.onReelStopped));
	this.busChanel.subscribe("bonusreels:stopSpin",$bind(this,this.onStopSpin));
	this.busChanel.subscribe("reels:BONUS_GAME:reelStopped",$bind(this,this.onBonusReelStopped));
	this.busChanel.subscribe("bonusreels:show",$bind(this,this.onShowBonus));
	this.winControllerPluginPort.onPlayIdleAnimations($bind(this,this.onPlayIdle));
	this.winControllerPluginPort.onHideIdleAnimations($bind(this,this.onHideIdle));
	this.winControllerPluginPort.onFireballLabelsUpdate($bind(this,this.onFireballLabelsUpdate));
	this.winControllerPluginPort.onStopAnimation().subscribe($bind(this,this.handleLowWin));
	this.winControllerPluginPort.onPlayAnimation().subscribe($bind(this,this.handlePlaySymbolAnimations));
};
winControllerPlugin.LandingSymbolsPlugin.prototype.onStopSpin = function(e) {
	this.stopSpinPayload = e.getPayload();
};
winControllerPlugin.LandingSymbolsPlugin.prototype.onPlayIdle = function(reelPicture) {
	var _g1 = 0;
	var _g = reelPicture.length;
	while(_g1 < _g) {
		var reel = _g1++;
		var _g3 = 0;
		var _g2 = this.reelCellsHelper.cellsNum;
		while(_g3 < _g2) {
			var cell = _g3++;
			var symbolId = reelPicture[reel][cell];
			if(this.isIdle(symbolId)) this.showAnimation(reel,cell,this.getAnimationConfig(symbolId));
		}
	}
	this.fireballLabels.updateLabels();
};
winControllerPlugin.LandingSymbolsPlugin.prototype.isIdle = function(symbolId) {
	var _g = this;
	return _hcmn_.Lambda.exists(this.landingSymbols,function(config) {
		return config.isIdle && _g.isMatch(symbolId,config);
	});
};
winControllerPlugin.LandingSymbolsPlugin.prototype.getAnimationConfig = function(symbolId) {
	return _hcmn_.Lambda.find(this.landingSymbols,(function(f,a1) {
		return function(a2) {
			return f(a1,a2);
		};
	})($bind(this,this.isMatch),symbolId));
};
winControllerPlugin.LandingSymbolsPlugin.prototype.isMatch = function(symbolId,config) {
	if(config.symbolIds.length > 0) return _hcmn_.HxOverrides.indexOf(config.symbolIds,symbolId,0) >= 0; else return new _hcmn_.EReg(config.symbolIdRegExp,"").match(symbolId);
};
winControllerPlugin.LandingSymbolsPlugin.prototype.onShowBonus = function(e) {
	var _g = 0;
	var _g1 = this.landingSymbols;
	while(_g < _g1.length) {
		var landingSymbol = _g1[_g];
		++_g;
		if(!this.isFireballSymbol(landingSymbol.id)) this.hideAnimations(landingSymbol.id);
	}
};
winControllerPlugin.LandingSymbolsPlugin.prototype.onBonusReelStopped = function(e) {
	var id = e.getPayload().id;
	var index = e.getPayload().index;
	var reelId = _hcmn_.Math.floor(id / this.reelCellsHelper.cellsNum);
	var cellId = id % this.reelCellsHelper.cellsNum;
	var isFireballLanded = false;
	var _g = 0;
	var _g1 = this.landingSymbols;
	while(_g < _g1.length) {
		var landingSymbol = _g1[_g];
		++_g;
		if(this.isFireballSymbol(landingSymbol.id) && this.isMatch(this.stopSpinPayload.reelPicture[index][1],landingSymbol)) {
			isFireballLanded = true;
			this.showAnimation(reelId,cellId,landingSymbol);
		}
	}
	if(isFireballLanded) this.busChanel.publish("bonusreel:onFireballLanded",null); else this.busChanel.publish("bonusreel:onSymbolLanded",null);
	this.fireballLabels.updateLabels();
};
winControllerPlugin.LandingSymbolsPlugin.prototype.onReelStopped = function(e) {
	var reelId = e.getPayload();
	var _g = 0;
	var _g1 = this.landingSymbols;
	while(_g < _g1.length) {
		var landingSymbol = _g1[_g];
		++_g;
		var _g3 = 0;
		var _g2 = this.reelCellsHelper.cellsNum;
		while(_g3 < _g2) {
			var cellId = _g3++;
			if(this.isMatch(this.stopSpinPayload.reelPicture[reelId][cellId],landingSymbol)) this.showAnimation(reelId,cellId,landingSymbol);
		}
	}
	this.fireballLabels.updateLabels();
};
winControllerPlugin.LandingSymbolsPlugin.prototype.onFireballLabelsUpdate = function(payloads) {
	this.fireballLabels.updatePayload(payloads);
};
winControllerPlugin.LandingSymbolsPlugin.prototype.showAnimation = function(reelId,cellId,config) {
	var animContent = this.generateAndPlayAnimation(reelId,cellId,config.animationConfiguration);
	this.addAnimationToMap(config.id,animContent);
	if(this.isFireballSymbol(config.id)) animContent.getDisplayObject().addChild(this.fireballLabels.addLabel(reelId,cellId));
};
winControllerPlugin.LandingSymbolsPlugin.prototype.generateAndPlayAnimation = function(reelId,cellId,config) {
	var animationContent = this.animationPool.getAnimationFromPool(config.assetId);
	this.playAnimation(animationContent,reelId,cellId,config);
	animationContent.addEventListener(config.stopEvent,function() {
		animationContent.stop();
	});
	return animationContent;
};
winControllerPlugin.LandingSymbolsPlugin.prototype.playAnimation = function(animationContent,reelId,cellId,config) {
	var position = this.reelLayoutModel.getCellPosition(cellId,reelId);
	var displayObject = animationContent.getDisplayObject();
	animationContent.gotoAndPlay(false,"loop");
	displayObject.setX(position.get_x() + config.offsetX);
	displayObject.setY(position.get_y() + config.offsetY);
	displayObject.setAlpha(config.alpha);
	uiHelper.ViewBuilderContainerExtension.setTrueScale(animationContent,config.scale);
	this.container.addChild(displayObject);
};
winControllerPlugin.LandingSymbolsPlugin.prototype.isFireballSymbol = function(id) {
	return id == "fireBall";
};
winControllerPlugin.LandingSymbolsPlugin.prototype.addAnimationToMap = function(id,anim) {
	if(this.vbAnimations.get(id) == null) this.vbAnimations.set(id,[]);
	this.vbAnimations.get(id).push(anim);
};
winControllerPlugin.LandingSymbolsPlugin.prototype.dispose = function() {
};
winControllerPlugin.LandingSymbolsPlugin.prototype.onHideIdle = function() {
	var _g = 0;
	var _g1 = this.landingSymbols;
	while(_g < _g1.length) {
		var landingSymbol = _g1[_g];
		++_g;
		this.hideAnimations(landingSymbol.id);
	}
	winControllerPlugin.BaseWinControllerPlugin.prototype.dispose.call(this);
};
winControllerPlugin.LandingSymbolsPlugin.prototype.setCurrentWin = function(type,win) {
	winControllerPlugin.BaseWinControllerPlugin.prototype.setCurrentWin.call(this,type,win);
	var _g = 0;
	var _g1 = this.landingSymbols;
	while(_g < _g1.length) {
		var landingSymbol = _g1[_g];
		++_g;
		if(landingSymbol.hideOnShowWin && this.isMatch(win.winningSymbol,landingSymbol)) this.hideAnimations(landingSymbol.id);
	}
};
winControllerPlugin.LandingSymbolsPlugin.prototype.hideAnimations = function(id) {
	var activeAnimations = this.vbAnimations.get(id);
	if(activeAnimations != null) {
		var _g = 0;
		while(_g < activeAnimations.length) {
			var anim = activeAnimations[_g];
			++_g;
			this.animationPool.backAnimationToPool(anim.getDisplayObject().getName(),anim);
		}
		this.vbAnimations.set(id,[]);
	}
	if(this.isFireballSymbol(id)) this.fireballLabels.clearLabels();
};
winControllerPlugin.LandingSymbolsPlugin.prototype.handleLowWin = function(e) {
	this.isLowWin = e.getPayload();
	if(this.isLowWin) this.stopSymbolAnimations();
};
winControllerPlugin.LandingSymbolsPlugin.prototype.stopSymbolAnimations = function() {
	var _g = 0;
	var _g1 = this.landingSymbols;
	while(_g < _g1.length) {
		var landingSymbol = _g1[_g];
		++_g;
		var activeAnimations = this.vbAnimations.get(landingSymbol.id);
		if(activeAnimations != null) {
			var _g2 = 0;
			while(_g2 < activeAnimations.length) {
				var anim = activeAnimations[_g2];
				++_g2;
				anim.gotoAndStop(false,"loop");
			}
		}
	}
};
winControllerPlugin.LandingSymbolsPlugin.prototype.handlePlaySymbolAnimations = function(e) {
	var _g = 0;
	var _g1 = this.landingSymbols;
	while(_g < _g1.length) {
		var landingSymbol = _g1[_g];
		++_g;
		var activeAnimations = this.vbAnimations.get(landingSymbol.id);
		if(activeAnimations != null) {
			var _g2 = 0;
			while(_g2 < activeAnimations.length) {
				var anim = activeAnimations[_g2];
				++_g2;
				anim.gotoAndPlay(false,"loop");
			}
		}
	}
};
winControllerPlugin.LandingSymbolsPlugin.prototype.__class__ = winControllerPlugin.LandingSymbolsPlugin;
winControllerPlugin.ReelCellsHelper = function(slotsDefinitions,reelConfig,winControllerConfiguration,winControllerPluginConfig) {
	this.winControllerConfiguration = winControllerConfiguration;
	this.winControllerPluginConfig = winControllerPluginConfig;
	this.slotsDefinitions = slotsDefinitions;
	this.linesAmount = slotsDefinitions.lines.length;
	this.reelsNum = slotsDefinitions.reelPictureSize.reelCount;
	this.cellsNum = slotsDefinitions.reelPictureSize.reelLength;
	this.symbolsAmount = slotsDefinitions.symbols.length;
	this.cellsWidth = reelConfig.defaultReelConfig.cellWidth;
	this.cellsHeight = reelConfig.defaultReelConfig.cellHeight;
	this.boundsCellWidth = reelConfig.defaultReelConfig.boundsCellWidth;
	this.boundsCellHeight = reelConfig.defaultReelConfig.boundsCellHeight;
	if(this.boundsCellWidth == null) this.boundsCellWidth = this.cellsWidth;
	if(this.boundsCellHeight == null) this.boundsCellHeight = this.cellsHeight;
	this.leftMergin = reelConfig.defaultReelConfig.leftMargin;
	this.cellSpacing = reelConfig.defaultReelConfig.cellSpacing;
	this.lines = [];
	var commonLineStyle = slotsDefinitions.commonLineStyle;
	components.winControllerPlugin.view.controls.LineStyle.mergeIfEmpty(commonLineStyle.strokeLineStyle,commonLineStyle);
	this.bonusScatterFrameStyle = slotsDefinitions.bonusScatterFrameStyle;
	components.winControllerPlugin.view.controls.LineStyle.mergeIfEmpty(this.bonusScatterFrameStyle,commonLineStyle);
	components.winControllerPlugin.view.controls.LineStyle.mergeIfEmpty(this.bonusScatterFrameStyle.strokeLineStyle,commonLineStyle.strokeLineStyle);
	components.winControllerPlugin.view.controls.LineStyle.mergeIfEmpty(this.bonusScatterFrameStyle.strokeLineStyle,commonLineStyle);
	var _g1 = 0;
	var _g = this.linesAmount;
	while(_g1 < _g) {
		var i = _g1++;
		var lineStyle = slotsDefinitions.lineStyles[i];
		components.winControllerPlugin.view.controls.LineStyle.mergeIfEmpty(lineStyle,commonLineStyle);
		components.winControllerPlugin.view.controls.LineWithStrokeStyle.makeCorection(lineStyle);
		components.winControllerPlugin.view.controls.LineStyle.mergeIfEmpty(lineStyle.strokeLineStyle,commonLineStyle.strokeLineStyle);
		components.winControllerPlugin.view.controls.LineStyle.mergeIfEmpty(lineStyle.strokeLineStyle,lineStyle);
		components.winControllerPlugin.view.controls.LineStyle.makeCorection(lineStyle.strokeLineStyle);
		var line = new winControllerPlugin.LineWithStyle(slotsDefinitions.lines[i].id,slotsDefinitions.lines[i].offsets,lineStyle);
		this.lines.push(line);
	}
	this.correctSlotDefinitionSymbols();
};
winControllerPlugin.ReelCellsHelper.__name__ = ["winControllerPlugin","ReelCellsHelper"];
winControllerPlugin.ReelCellsHelper.prototype.lines = null;
winControllerPlugin.ReelCellsHelper.prototype.linesAmount = null;
winControllerPlugin.ReelCellsHelper.prototype.symbolsAmount = null;
winControllerPlugin.ReelCellsHelper.prototype.reelsNum = null;
winControllerPlugin.ReelCellsHelper.prototype.cellsNum = null;
winControllerPlugin.ReelCellsHelper.prototype.cellsWidth = null;
winControllerPlugin.ReelCellsHelper.prototype.cellsHeight = null;
winControllerPlugin.ReelCellsHelper.prototype.boundsCellWidth = null;
winControllerPlugin.ReelCellsHelper.prototype.boundsCellHeight = null;
winControllerPlugin.ReelCellsHelper.prototype.cellSpacing = null;
winControllerPlugin.ReelCellsHelper.prototype.leftMergin = null;
winControllerPlugin.ReelCellsHelper.prototype.slotsDefinitions = null;
winControllerPlugin.ReelCellsHelper.prototype.winControllerConfiguration = null;
winControllerPlugin.ReelCellsHelper.prototype.wildSymbol = null;
winControllerPlugin.ReelCellsHelper.prototype.blankSymbol = null;
winControllerPlugin.ReelCellsHelper.prototype.bonusScatterFrameStyle = null;
winControllerPlugin.ReelCellsHelper.prototype.winControllerPluginConfig = null;
winControllerPlugin.ReelCellsHelper.prototype.correctSlotDefinitionSymbols = function() {
	var _g = 0;
	var _g1 = this.slotsDefinitions.symbols;
	while(_g < _g1.length) {
		var symbol = _g1[_g];
		++_g;
		if(symbol.isWild) this.wildSymbol = symbol;
		if(symbol.isBlank) this.blankSymbol = symbol;
		if(symbol.isScatter == null) symbol.isScatter = false; else symbol.isScatter = symbol.isScatter;
		if(symbol.isWild == null) symbol.isWild = false; else symbol.isWild = symbol.isWild;
		if(symbol.isBlank == null) symbol.isBlank = false; else symbol.isBlank = symbol.isBlank;
		if(symbol.isBleed == null) symbol.isBleed = false; else symbol.isBleed = symbol.isBleed;
	}
};
winControllerPlugin.ReelCellsHelper.prototype.getLineById = function(id) {
	return this.lines.filter(function(line) {
		return line.id == id;
	})[0];
};
winControllerPlugin.ReelCellsHelper.prototype.isCellOnTheLine = function(lineId,reel,cell) {
	var line = this.getLineById(lineId);
	return line.offsets[reel] == cell + 1;
};
winControllerPlugin.ReelCellsHelper.prototype.checkIsWild = function(symbolId) {
	return this.wildSymbol != null && this.wildSymbol.id == symbolId;
};
winControllerPlugin.ReelCellsHelper.prototype.checkIsBlank = function(symbolId) {
	return symbolId == null || this.blankSymbol != null && this.blankSymbol.id == symbolId;
};
winControllerPlugin.ReelCellsHelper.prototype.checkWinOnScatter = function(win) {
	return (this.checkIsScatter(win.winningSymbol) || win.type == "Scatter") && win.lineId <= 0;
};
winControllerPlugin.ReelCellsHelper.prototype.checkIsScatter = function(symbolId) {
	var winSymbol = this.getWinSymbol(symbolId);
	return winSymbol != null && winSymbol.isScatter;
};
winControllerPlugin.ReelCellsHelper.prototype.getWinSymbol = function(symbolId) {
	return this.slotsDefinitions.symbols.filter(function(s) {
		return s.id == symbolId;
	})[0];
};
winControllerPlugin.ReelCellsHelper.prototype.getEmptyMatrix = function(defaultValue) {
	if(defaultValue == null) defaultValue = 0;
	var _g = [];
	var _g2 = 0;
	var _g1 = this.reelsNum;
	while(_g2 < _g1) {
		var i = _g2++;
		_g.push((function($this) {
			var $r;
			var _g3 = [];
			{
				var _g5 = 0;
				var _g4 = $this.cellsNum;
				while(_g5 < _g4) {
					var j = _g5++;
					_g3.push(defaultValue);
				}
			}
			$r = _g3;
			return $r;
		}(this)));
	}
	return _g;
};
winControllerPlugin.ReelCellsHelper.prototype.doForAllCells = function(action) {
	var _g1 = 0;
	var _g = this.reelsNum;
	while(_g1 < _g) {
		var reel = _g1++;
		var _g3 = 0;
		var _g2 = this.cellsNum;
		while(_g3 < _g2) {
			var cell = _g3++;
			action(reel,cell);
		}
	}
};
winControllerPlugin.ReelCellsHelper.prototype.getWinFrameCell = function(reelNumber,cellNumber,framePadding) {
	var framePosition = this.getFramePosition(reelNumber,cellNumber);
	framePosition.x += framePadding;
	framePosition.y += framePadding;
	var width = this.cellsWidth - framePadding * 2;
	var height = this.boundsCellHeight - framePadding * 2;
	return new winControllerPlugin.WinFrameCell(framePosition.x,framePosition.y,width,height);
};
winControllerPlugin.ReelCellsHelper.prototype.getFramePosition = function(reelNumber,cellNumber) {
	var x = (this.cellsWidth + this.leftMergin) * reelNumber;
	var y = this.cellsHeight * cellNumber;
	return new displayEngineApi.Point(x,y);
};
winControllerPlugin.ReelCellsHelper.prototype.__class__ = winControllerPlugin.ReelCellsHelper;
winControllerPlugin.ShadowsPlugin = function(assetRegistry,context) {
	this.reelWithExpandedWildShadow = [];
	this.shadowsControl = new winControllerPlugin.ReelCellShadowsControl();
	winControllerPlugin.BaseWinControllerPlugin.call(this,assetRegistry,context);
};
winControllerPlugin.ShadowsPlugin.__name__ = ["winControllerPlugin","ShadowsPlugin"];
winControllerPlugin.ShadowsPlugin.__super__ = winControllerPlugin.BaseWinControllerPlugin;
for(var k in winControllerPlugin.BaseWinControllerPlugin.prototype ) winControllerPlugin.ShadowsPlugin.prototype[k] = winControllerPlugin.BaseWinControllerPlugin.prototype[k];
winControllerPlugin.ShadowsPlugin.prototype.shadowsControl = null;
winControllerPlugin.ShadowsPlugin.prototype.reelWithExpandedWildShadow = null;
winControllerPlugin.ShadowsPlugin.prototype.dispose = function() {
	this.shadowsControl.hideAllCells();
	winControllerPlugin.BaseWinControllerPlugin.prototype.dispose.call(this);
};
winControllerPlugin.ShadowsPlugin.prototype.ready = function() {
	var view = this.viewBuilderFactory.createView(this.loadedAssets.get("WIN_SHADOW"));
	this.shadowsControl.init(this.container,view);
	this.winControllerPluginPort.onExpandWildsForShadow($bind(this,this.expandWildsForShadow));
	this.winControllerPluginPort.onRemoveExpandWildsForShadow().subscribe($bind(this,this.removeExpandWildsForShadow));
};
winControllerPlugin.ShadowsPlugin.prototype.expandWildsForShadow = function(payload) {
	var path = payload.path;
	this.reelWithExpandedWildShadow = [];
	var _g1 = 0;
	var _g = path.length;
	while(_g1 < _g) {
		var reel = _g1++;
		var wildPosOnReel = _hcmn_.HxOverrides.indexOf(path[reel],1,0);
		if(wildPosOnReel >= 0) this.reelWithExpandedWildShadow[reel] = true;
	}
};
winControllerPlugin.ShadowsPlugin.prototype.removeExpandWildsForShadow = function(e) {
	this.reelWithExpandedWildShadow = [];
};
winControllerPlugin.ShadowsPlugin.prototype.setCurrentWin = function(type,win) {
	var modifiedPath = this.removeShadowOnWildsAndHiddenReels(win.winPath.reelsInfo);
	this.shadowsControl.showPath(modifiedPath);
};
winControllerPlugin.ShadowsPlugin.prototype.removeShadowOnWildsAndHiddenReels = function(winPath) {
	var result = [];
	var _g1 = 0;
	var _g = this.reelCellsHelper.reelsNum;
	while(_g1 < _g) {
		var reel = _g1++;
		if(this.reelWithExpandedWildShadow[reel] || !this.visibleReels[reel]) {
			if(_hcmn_.Lambda.has(winPath[reel],1)) result.push((function($this) {
				var $r;
				var _g2 = [];
				{
					var _g4 = 0;
					var _g3 = $this.reelCellsHelper.cellsNum;
					while(_g4 < _g3) {
						var i = _g4++;
						_g2.push(1);
					}
				}
				$r = _g2;
				return $r;
			}(this))); else if(this.visibleReels[reel] == false) result.push((function($this) {
				var $r;
				var _g21 = [];
				{
					var _g41 = 0;
					var _g31 = $this.reelCellsHelper.cellsNum;
					while(_g41 < _g31) {
						var i1 = _g41++;
						_g21.push(1);
					}
				}
				$r = _g21;
				return $r;
			}(this))); else result.push(winPath[reel]);
		} else result.push(winPath[reel]);
	}
	return result;
};
winControllerPlugin.ShadowsPlugin.prototype.__class__ = winControllerPlugin.ShadowsPlugin;
winControllerPlugin.WinControllerAdaptationPlugin = function(assetRegistry,context) {
	winControllerPlugin.BaseWinControllerPlugin.call(this,assetRegistry,context);
};
winControllerPlugin.WinControllerAdaptationPlugin.__name__ = ["winControllerPlugin","WinControllerAdaptationPlugin"];
winControllerPlugin.WinControllerAdaptationPlugin.__super__ = winControllerPlugin.BaseWinControllerPlugin;
for(var k in winControllerPlugin.BaseWinControllerPlugin.prototype ) winControllerPlugin.WinControllerAdaptationPlugin.prototype[k] = winControllerPlugin.BaseWinControllerPlugin.prototype[k];
winControllerPlugin.WinControllerAdaptationPlugin.prototype.ready = function() {
	winControllerPlugin.BaseWinControllerPlugin.prototype.ready.call(this);
	this.winControllerPluginPort.ready();
};
winControllerPlugin.WinControllerAdaptationPlugin.prototype.__class__ = winControllerPlugin.WinControllerAdaptationPlugin;
winControllerPlugin.WinControllerPlugin = function(context,winControllerPluginService) {
	this.context = context;
	this.winControllerPluginService = winControllerPluginService;
	this.registerPlugins();
};
winControllerPlugin.WinControllerPlugin.__name__ = ["winControllerPlugin","WinControllerPlugin"];
winControllerPlugin.WinControllerPlugin.prototype.context = null;
winControllerPlugin.WinControllerPlugin.prototype.winControllerPluginService = null;
winControllerPlugin.WinControllerPlugin.prototype.winControllerPluginConfig = null;
winControllerPlugin.WinControllerPlugin.prototype.registerPlugins = function() {
	this.winControllerPluginConfig = winControllerPlugin.ExternalService.reelCellsHelper.winControllerPluginConfig;
	var assetRegistry = winControllerPlugin.ExternalService.assetRegistry;
	this.registerAditionalWinSymbolsAnimation(this.context);
	this.winControllerPluginService.registerPlugin("DETAIL_WIN",new winControllerPlugin.DetailWinPlugin(assetRegistry,this.context));
	this.winControllerPluginService.registerPlugin("WIN_SHADOW",new winControllerPlugin.ShadowsPlugin(assetRegistry,this.context));
	this.registerAnticipationPlugin(this.context);
	this.winControllerPluginService.registerPlugin("LANDING_SYMBOLS",new winControllerPlugin.LandingSymbolsPlugin(assetRegistry,this.context));
	this.winControllerPluginService.registerPlugin("EXPANDING_WILD",new winControllerPlugin.ExpandingWildsPlugin(assetRegistry,this.context));
	this.winControllerPluginService.registerPlugin("BIG_SYMBOL",new winControllerPlugin.BigSymbolPlugin(assetRegistry,this.context));
	this.winControllerPluginService.registerPlugin("WIN_LINES",new winControllerPlugin.WinLinesAdaptationPlugin(assetRegistry,this.context));
	this.winControllerPluginService.registerPlugin("PLUGIN",new winControllerPlugin.WinControllerAdaptationPlugin(assetRegistry,this.context));
};
winControllerPlugin.WinControllerPlugin.prototype.registerAnticipationPlugin = function(context) {
	if(this.winControllerPluginConfig.anticipation.isEnable) {
		var anticipationPlugin = new winControllerPlugin.AnticipationAnimationPlugin(winControllerPlugin.ExternalService.assetRegistry,context);
		this.winControllerPluginService.registerPlugin("ANTICIPATION",anticipationPlugin);
	}
};
winControllerPlugin.WinControllerPlugin.prototype.registerAditionalWinSymbolsAnimation = function(context) {
	var isEnable = this.winControllerPluginConfig.additionalWinSymbolsAnimation.isEnable;
	if(isEnable) {
		var underWinSymbolsAnimationPlugin = new winControllerPlugin.AdditionalWinSymbolsAnimationPlugin(winControllerPlugin.ExternalService.assetRegistry,context,false);
		var aboveWinSymbolsAnimationPlugin = new winControllerPlugin.AdditionalWinSymbolsAnimationPlugin(winControllerPlugin.ExternalService.assetRegistry,context,true);
		this.winControllerPluginService.registerPlugin("UNDER_WIN_SYMBOLS",underWinSymbolsAnimationPlugin);
		this.winControllerPluginService.registerPlugin("ABOVE_WIN_SYMBOLS",aboveWinSymbolsAnimationPlugin);
	}
};
winControllerPlugin.WinControllerPlugin.prototype.__class__ = winControllerPlugin.WinControllerPlugin;
winControllerPlugin.WinControllerPluginFactory = function(context) {
	this.context = context;
};
winControllerPlugin.WinControllerPluginFactory = ck_implements(winControllerPlugin.WinControllerPluginFactory,clientkernelModulesApi.IService);
winControllerPlugin.WinControllerPluginFactory = ck_implements(winControllerPlugin.WinControllerPluginFactory,componentmodelComponentApi.IComponentFactory);
winControllerPlugin.WinControllerPluginFactory.__interfaces__ = [clientkernelModulesApi.IService,componentmodelComponentApi.IComponentFactory];
winControllerPlugin.WinControllerPluginFactory.__name__ = ["winControllerPlugin","WinControllerPluginFactory"];
winControllerPlugin.WinControllerPluginFactory.prototype.context = null;
winControllerPlugin.WinControllerPluginFactory.prototype.getComponentDeclaration = function() {
	return winControllerPluginApi.WinControllerPluginDeclaration;
};
winControllerPlugin.WinControllerPluginFactory.prototype.createComponent = function(context) {
	var cfgId = context.getConfiguration();
	new winControllerPlugin.WinControllerPlugin(context,this.context.getAnyService(winControllerApi.IWinControllerPluginService));
};
winControllerPlugin.WinControllerPluginFactory.prototype.__class__ = winControllerPlugin.WinControllerPluginFactory;
winControllerPlugin.WinLinesAdaptationPlugin = function(assetRegistry,context) {
	this.isLowWin = false;
	winControllerPlugin.BaseWinControllerPlugin.call(this,assetRegistry,context);
	this.winControllerPluginService = winControllerPlugin.ExternalService.getAnyService(winControllerApi.IWinControllerPluginService);
	this.winControllerPluginServiceHelper = new winControllerPlugin.WinControllerPluginServiceHelper(this.winControllerPluginService);
	this.config = winControllerPlugin.ExternalService.reelCellsHelper.winControllerPluginConfig.winLinesAdaptationPlugin;
	this.winControllerPluginPort.onStopAnimation().subscribe($bind(this,this.handleLowWin));
};
winControllerPlugin.WinLinesAdaptationPlugin.__name__ = ["winControllerPlugin","WinLinesAdaptationPlugin"];
winControllerPlugin.WinLinesAdaptationPlugin.__super__ = winControllerPlugin.BaseWinControllerPlugin;
for(var k in winControllerPlugin.BaseWinControllerPlugin.prototype ) winControllerPlugin.WinLinesAdaptationPlugin.prototype[k] = winControllerPlugin.BaseWinControllerPlugin.prototype[k];
winControllerPlugin.WinLinesAdaptationPlugin.prototype.winControllerPluginService = null;
winControllerPlugin.WinLinesAdaptationPlugin.prototype.winControllerPluginServiceHelper = null;
winControllerPlugin.WinLinesAdaptationPlugin.prototype.config = null;
winControllerPlugin.WinLinesAdaptationPlugin.prototype.isLowWin = null;
winControllerPlugin.WinLinesAdaptationPlugin.prototype.ready = function() {
	var this1 = this.winControllerPluginService.getAllPlugins();
	this1.remove("WIN_LINES");
	var this2 = this.winControllerPluginService.getAllPlugins();
	this2.set("WIN_LINES",this);
};
winControllerPlugin.WinLinesAdaptationPlugin.prototype.setCurrentWin = function(type,win) {
	winControllerPlugin.BaseWinControllerPlugin.prototype.setCurrentWin.call(this,type,win);
	this.resetWinSymbolsAnimation(win);
};
winControllerPlugin.WinLinesAdaptationPlugin.prototype.resetWinSymbolsAnimation = function(win) {
	var allWinSymbolsPerLine = this.winControllerPluginServiceHelper.getAllWinSymbolsPerLine();
	var $it0 = allWinSymbolsPerLine.iterator();
	while( $it0.hasNext() ) {
		var winSymbols = $it0.next();
		this.playSymbolsOnVisibleReels(winSymbols);
	}
};
winControllerPlugin.WinLinesAdaptationPlugin.prototype.playSymbolsOnVisibleReels = function(symbols) {
	var _g1 = 0;
	var _g = symbols.length;
	while(_g1 < _g) {
		var i = _g1++;
		if(this.visibleReels[i]) this.playSymbol(symbols[i].animationContent,this.config.regularAnimation.loopFrameLabel); else this.hideSymbol(symbols[i].animationContent);
	}
};
winControllerPlugin.WinLinesAdaptationPlugin.prototype.playSymbol = function(animationContent,loopFrameLabel) {
	if(animationContent != null) {
		animationContent.stop();
		animationContent.show();
		if(!this.isLowWin) animationContent.gotoAndPlay(false,loopFrameLabel);
	}
};
winControllerPlugin.WinLinesAdaptationPlugin.prototype.hideSymbol = function(animationContent) {
	if(animationContent != null) animationContent.hide();
};
winControllerPlugin.WinLinesAdaptationPlugin.prototype.handleLowWin = function(e) {
	this.isLowWin = e.getPayload();
};
winControllerPlugin.WinLinesAdaptationPlugin.prototype.__class__ = winControllerPlugin.WinLinesAdaptationPlugin;
winControllerPlugin.WinControllerPluginServiceHelper = function(winControllerPluginService) {
	this.winControllerPluginService = winControllerPluginService;
};
winControllerPlugin.WinControllerPluginServiceHelper.__name__ = ["winControllerPlugin","WinControllerPluginServiceHelper"];
winControllerPlugin.WinControllerPluginServiceHelper.prototype.winControllerPluginService = null;
winControllerPlugin.WinControllerPluginServiceHelper.prototype.getAllWinSymbolsPerLine = function() {
	var result = new _hcmn_.haxe_ds_IntMap();
	var allWinSymbolsPerLine = this.getAllWinSymbolsPerLineFromWinSymbolsPlugin();
	var allScattersSymbolsPerLine = this.getAllWinSymbolsPerLineFromScatterSymbolsPlugin();
	var $it0 = allWinSymbolsPerLine.keys();
	while( $it0.hasNext() ) {
		var key = $it0.next();
		var value = allWinSymbolsPerLine.h[key];
		result.h[key] = value;
	}
	var $it1 = allScattersSymbolsPerLine.keys();
	while( $it1.hasNext() ) {
		var key1 = $it1.next();
		var value1 = allScattersSymbolsPerLine.h[key1];
		result.h[key1] = value1;
	}
	return result;
};
winControllerPlugin.WinControllerPluginServiceHelper.prototype.getAllWinSymbolsPerLineFromScatterSymbolsPlugin = function() {
	return this.getAllWinSymbolsPerLineFromSymbolsPlugin("SCATTER_SYMBOLS");
};
winControllerPlugin.WinControllerPluginServiceHelper.prototype.getAllWinSymbolsPerLineFromWinSymbolsPlugin = function() {
	return this.getAllWinSymbolsPerLineFromSymbolsPlugin("WIN_SYMBOLS");
};
winControllerPlugin.WinControllerPluginServiceHelper.prototype.getAllWinSymbolsPerLineFromSymbolsPlugin = function(pluginName) {
	var winSymbolsPlugin;
	winSymbolsPlugin = (function($this) {
		var $r;
		var this1 = $this.winControllerPluginService.getAllPlugins();
		$r = this1.get(pluginName);
		return $r;
	}(this));
	var lineAnimationHelper = winSymbolsPlugin.lineAnimationHelper;
	var allWinSymbolsPerLine = lineAnimationHelper.allWinSymbolsPerLine;
	return allWinSymbolsPerLine;
};
winControllerPlugin.WinControllerPluginServiceHelper.prototype.__class__ = winControllerPlugin.WinControllerPluginServiceHelper;
winControllerPlugin.DetailWinPluginLabel = function(translationManager) {
	var this1 = translationManager.getStyleTables();
	this.styleTable = this1.get("styletable_json");
};
winControllerPlugin.DetailWinPluginLabel.__name__ = ["winControllerPlugin","DetailWinPluginLabel"];
winControllerPlugin.DetailWinPluginLabel.prototype.text = null;
winControllerPlugin.DetailWinPluginLabel.prototype.scaleFactor = null;
winControllerPlugin.DetailWinPluginLabel.prototype.detailWinConfig = null;
winControllerPlugin.DetailWinPluginLabel.prototype.styleTable = null;
winControllerPlugin.DetailWinPluginLabel.prototype.initLabel = function(viewBuilderContainerProvider,detailWinConfig) {
	this.detailWinConfig = detailWinConfig;
	var textContainer = viewBuilderContainerProvider.provide("textContainer");
	var textFieldContainer = textContainer.getContainerById("text_field_container");
	this.text = textFieldContainer.getLabelById("text_field");
	this.scaleFactor = uiHelper.ViewBuilderContainerExtension.getScaleFactor(textContainer);
};
winControllerPlugin.DetailWinPluginLabel.prototype.setupLabel = function(message,position,detailLineStyle) {
	this.text.getDisplayObject().setScale(this.detailWinConfig.scale / this.scaleFactor);
	this.text.getDisplayObject().setX(position.get_x() + detailLineStyle.offsetX);
	this.text.getDisplayObject().setY(position.get_y() + detailLineStyle.offsetY);
	this.text.getDisplayObject().setRotation(detailLineStyle.rotation);
	this.text.setText(message);
	this.applyStyle(detailLineStyle.textStyle);
};
winControllerPlugin.DetailWinPluginLabel.prototype.applyStyle = function(textStyle) {
	var style = this.styleTable.getAttributes(textStyle);
	var extendStyle = style.extendStyle;
	if(extendStyle != null) this.applyStyle(extendStyle);
	this.text.updateTo(null,style);
};
winControllerPlugin.DetailWinPluginLabel.prototype.getDisplayObject = function() {
	return this.text.getDisplayObject();
};
winControllerPlugin.DetailWinPluginLabel.prototype.__class__ = winControllerPlugin.DetailWinPluginLabel;
winControllerPlugin.FireballLabels = function() {
	this.ORIG_BIG_FONT_SIZE = 200;
	this.ORIG_FONT_SIZE = 80;
	this.BITMAP_HEIGHT_ORIG = 89;
	this.labels = [];
	this.pool = [];
	winControllerPlugin.ExternalService.busChanel.subscribe("flyingfireballs:onFireballFlyStart",$bind(this,this.onFireballFlyStart));
};
winControllerPlugin.FireballLabels.__name__ = ["winControllerPlugin","FireballLabels"];
winControllerPlugin.FireballLabels.prototype.symbolsContainer = null;
winControllerPlugin.FireballLabels.prototype.pool = null;
winControllerPlugin.FireballLabels.prototype.labels = null;
winControllerPlugin.FireballLabels.prototype.payloads = null;
winControllerPlugin.FireballLabels.prototype.isBigSymbol = null;
winControllerPlugin.FireballLabels.prototype.factory = null;
winControllerPlugin.FireballLabels.prototype.bitMap = null;
winControllerPlugin.FireballLabels.prototype.BITMAP_HEIGHT_ORIG = null;
winControllerPlugin.FireballLabels.prototype.ORIG_FONT_SIZE = null;
winControllerPlugin.FireballLabels.prototype.ORIG_BIG_FONT_SIZE = null;
winControllerPlugin.FireballLabels.prototype.labelPrefix = null;
winControllerPlugin.FireballLabels.prototype.init = function(assets,isBigSymbol) {
	if(isBigSymbol == null) isBigSymbol = false;
	this.isBigSymbol = isBigSymbol;
	var assetId;
	if(isBigSymbol) assetId = winControllerPlugin.FireballLabels.BIG_ASSET_ID; else assetId = winControllerPlugin.FireballLabels.ASSET_ID;
	if(isBigSymbol) this.labelPrefix = winControllerPlugin.FireballLabels.BIG_LABEL_PREFIX; else this.labelPrefix = "";
	this.symbolsContainer = winControllerPlugin.ExternalService.viewBuilderFactory.createView(_hcmn_.__map_reserved[assetId] != null?assets.getReserved(assetId):assets.h[assetId]);
	this.factory = winControllerPlugin.ExternalService.displayProvider.getFactory();
	this.bitMap = new _hcmn_.haxe_ds_StringMap();
};
winControllerPlugin.FireballLabels.prototype.addLabel = function(reelId,cellId) {
	var fireBallLabel = this.getLabelFromPool();
	this.setFireMaskVisible(fireBallLabel,false);
	var fireballLabelConfig = { reelId : reelId, cellId : cellId, container : fireBallLabel};
	this.labels.push(fireballLabelConfig);
	var scaleFactor = uiHelper.ViewBuilderContainerExtension.getScaleFactor(fireBallLabel);
	var displayObject = fireBallLabel.getDisplayObject();
	displayObject.setX(0);
	displayObject.setY(0);
	displayObject.setScale(scaleFactor);
	displayObject.setVisible(true);
	return displayObject;
};
winControllerPlugin.FireballLabels.prototype.updatePayload = function(payloads) {
	this.payloads = payloads;
	this.updateLabels();
};
winControllerPlugin.FireballLabels.prototype.updateLabels = function() {
	if(this.payloads != null && this.labels.length > 0) {
		var _g = 0;
		var _g1 = this.payloads;
		while(_g < _g1.length) {
			var payload = _g1[_g];
			++_g;
			var _g2 = 0;
			var _g3 = this.labels;
			while(_g2 < _g3.length) {
				var labelConfig = _g3[_g2];
				++_g2;
				if(payload.reelId == labelConfig.reelId && payload.cellId == labelConfig.cellId) this.setLabelText(labelConfig.container,payload.value,payload.type);
			}
		}
	}
};
winControllerPlugin.FireballLabels.prototype.updateOneLabel = function(reel,cell,payload) {
	if(payload == null) return;
	var _g = 0;
	var _g1 = this.labels;
	while(_g < _g1.length) {
		var label = _g1[_g];
		++_g;
		if(label.cellId == cell && label.reelId == reel) {
			this.setLabelText(label.container,payload.value,payload.type,true);
			this.setFireMaskVisible(label.container,false);
		}
	}
};
winControllerPlugin.FireballLabels.prototype.setLabelText = function(label,text,type,isBig) {
	if(isBig == null) isBig = false;
	label.getLabelById(this.labelPrefix + winControllerPlugin.FireballLabels.NUM_LABEL_ID).setText(type == 0?text:"");
	if(!isBig) this.createBitmapText(label,text,type,false);
	var _g1 = 1;
	var _g = winControllerPlugin.FireballLabels.TOTAL_TREASURE_LABELS + 1;
	while(_g1 < _g) {
		var i = _g1++;
		label.getLabelById(winControllerPlugin.FireballLabels.TREASURE_LABEL_ID + i).getDisplayObject().setVisible(i == type);
	}
	isBig = false;
};
winControllerPlugin.FireballLabels.prototype.createBitmapText = function(label,text,type,isBig) {
	if((function($this) {
		var $r;
		var key = uiHelper.ViewBuilderContainerExtension.getId(label);
		$r = $this.bitMap.exists(key);
		return $r;
	}(this))) {
		var labela = label.getLabelById(this.labelPrefix + winControllerPlugin.FireballLabels.NUM_LABEL_ID);
		var btmLabel;
		var key1 = uiHelper.ViewBuilderContainerExtension.getId(label);
		btmLabel = this.bitMap.get(key1);
		if(btmLabel.get_text() == text) {
			labela.setText("");
			return;
		} else {
			this.clearBitmapLabel(label);
			this.crearBitmapText(label,text,type,isBig);
		}
	} else this.crearBitmapText(label,text,type,isBig);
};
winControllerPlugin.FireballLabels.prototype.crearBitmapText = function(label,text,type,isBig) {
	var labela = label.getLabelById(this.labelPrefix + winControllerPlugin.FireballLabels.NUM_LABEL_ID);
	var fontSize = labela.getStyle().getFontSize();
	var labelaW = labela.getDisplayObject().getWidth();
	var labelaH = labela.getDisplayObject().getHeight();
	var labelaX = labela.getDisplayObject().getX();
	var labelaY = labela.getDisplayObject().getY();
	labela.setText("");
	var bitmapLabel;
	if(!isBig) bitmapLabel = this.factory.createBitmapText(type == 0?text:"",{ font : (fontSize == null?"null":"" + fontSize) + "px" + " " + "blackFont"}); else bitmapLabel = this.factory.createBitmapText(type == 0?text:"",{ font : (fontSize == null?"null":"" + fontSize) + "px" + " " + "BlackFontBig"});
	var bitmapLabelX;
	var bitmapLabelY;
	var bitmapLabelW = bitmapLabel.getWidth();
	var bitmapLabelH = bitmapLabel.getHeight();
	if(fontSize == this.ORIG_FONT_SIZE && !isBig) {
		bitmapLabelX = labelaX + (labelaW - bitmapLabelW) / 2 + 5;
		bitmapLabelY = labelaY;
	} else if(fontSize == this.ORIG_BIG_FONT_SIZE && isBig) {
		bitmapLabelX = labelaX + (labelaW - bitmapLabelW) / 2;
		bitmapLabelY = labelaY - (labelaH - bitmapLabelH);
	} else {
		bitmapLabelX = labelaX;
		if(isBig) {
			var dy = this.calculateDeltaY(text,fontSize);
			bitmapLabelY = labelaY - (labelaH - bitmapLabelH) / 2 + dy;
		} else if(text.split(".")[0].length == 3) bitmapLabelY = labelaY + 3; else bitmapLabelY = labelaY + (this.BITMAP_HEIGHT_ORIG - bitmapLabelH) / 2 + 3;
	}
	bitmapLabel.setX(bitmapLabelX);
	bitmapLabel.setY(bitmapLabelY);
	label.getDisplayObject().addChild(bitmapLabel);
	var key = uiHelper.ViewBuilderContainerExtension.getId(label);
	this.bitMap.set(key,bitmapLabel);
};
winControllerPlugin.FireballLabels.prototype.calculateDeltaY = function(text,fontSize) {
	var dy = 0;
	if(text.indexOf(",") == -1) {
		var t = text.split(".")[0];
		if(t.length == 4 && t.indexOf("1") != -1) dy = -10; else if(t.length == 4 && t.indexOf("1") == -1) dy = 0; else if(t.length == 5 && fontSize > 175) dy = 10; else if(t.length == 5 && fontSize < 175) dy = 0;
	}
	return dy;
};
winControllerPlugin.FireballLabels.prototype.clearBitmapLabel = function(label) {
	var bitmapLabel;
	var key = uiHelper.ViewBuilderContainerExtension.getId(label);
	bitmapLabel = this.bitMap.get(key);
	bitmapLabel.set_text("");
	label.getDisplayObject().removeChild(bitmapLabel);
};
winControllerPlugin.FireballLabels.prototype.clearLabels = function() {
	while(this.labels.length > 0) {
		var fireballLabelConfig = this.labels.shift();
		var label = fireballLabelConfig.container;
		var bitmapLabel;
		var key = uiHelper.ViewBuilderContainerExtension.getId(label);
		bitmapLabel = this.bitMap.get(key);
		bitmapLabel.set_text("");
		uiHelper.ViewBuilderContainerExtension.removeFromParent(label);
		label.getDisplayObject().removeChild(bitmapLabel);
		this.pool.push(label);
		var key1 = uiHelper.ViewBuilderContainerExtension.getId(label);
		this.bitMap.remove(key1);
	}
};
winControllerPlugin.FireballLabels.prototype.getLabelFromPool = function() {
	var fireBallLabel;
	if(this.pool.length > 0) fireBallLabel = this.pool.shift(); else fireBallLabel = this.symbolsContainer.createContainerFromStoredConfig(winControllerPlugin.FireballLabels.CONTAINER_ID);
	return fireBallLabel;
};
winControllerPlugin.FireballLabels.prototype.setFireMaskVisible = function(fireBallLabel,value) {
	var mask = fireBallLabel.getComponentById(winControllerPlugin.FireballLabels.FRAME_MASK);
	mask.getDisplayObject().setVisible(value);
};
winControllerPlugin.FireballLabels.prototype.onFireballFlyStart = function(e) {
	var payload = e.getPayload();
	var _g = 0;
	var _g1 = this.labels;
	while(_g < _g1.length) {
		var label = _g1[_g];
		++_g;
		if(label.cellId == payload.cellId && label.reelId == payload.reelId) this.setFireMaskVisible(label.container,true);
		if(payload.isBig == true && this.isBigSymbol) this.setFireMaskVisible(label.container,true);
	}
};
winControllerPlugin.FireballLabels.prototype.__class__ = winControllerPlugin.FireballLabels;
winControllerPlugin.BaseReelCellControl = function() {
	this.reelCellsHelper = winControllerPlugin.ExternalService.reelCellsHelper;
};
winControllerPlugin.BaseReelCellControl.__name__ = ["winControllerPlugin","BaseReelCellControl"];
winControllerPlugin.BaseReelCellControl.prototype.reelCellsHelper = null;
winControllerPlugin.BaseReelCellControl.prototype.doForAllCells = function(action) {
	var _g1 = 0;
	var _g = this.reelCellsHelper.reelsNum;
	while(_g1 < _g) {
		var reel = _g1++;
		var _g3 = 0;
		var _g2 = this.reelCellsHelper.cellsNum;
		while(_g3 < _g2) {
			var cell = _g3++;
			action(reel,cell);
		}
	}
};
winControllerPlugin.BaseReelCellControl.prototype.showAllCells = function() {
	this.doForAllCells($bind(this,this.showCell));
};
winControllerPlugin.BaseReelCellControl.prototype.hideAllCells = function() {
	this.doForAllCells($bind(this,this.hideCell));
};
winControllerPlugin.BaseReelCellControl.prototype.showCell = function(reel,cell) {
	this.setCellVisible(reel,cell,true);
};
winControllerPlugin.BaseReelCellControl.prototype.hideCell = function(reel,cell) {
	this.setCellVisible(reel,cell,false);
};
winControllerPlugin.BaseReelCellControl.prototype.setCellVisible = function(reel,cell,value) {
};
winControllerPlugin.BaseReelCellControl.prototype.__class__ = winControllerPlugin.BaseReelCellControl;
winControllerPlugin.LineWithStyle = function(id,offsets,style) {
	slotModelApi.Line.call(this,id,offsets);
	this.style = style;
};
winControllerPlugin.LineWithStyle.__name__ = ["winControllerPlugin","LineWithStyle"];
winControllerPlugin.LineWithStyle.__super__ = slotModelApi.Line;
for(var k in slotModelApi.Line.prototype ) winControllerPlugin.LineWithStyle.prototype[k] = slotModelApi.Line.prototype[k];
winControllerPlugin.LineWithStyle.prototype.style = null;
winControllerPlugin.LineWithStyle.prototype.__class__ = winControllerPlugin.LineWithStyle;
if(typeof components=='undefined') { var components = {}; };
if(!components.winControllerPlugin) { components.winControllerPlugin = {}; };
if(!components.winControllerPlugin.view) { components.winControllerPlugin.view = {}; };
if(!components.winControllerPlugin.view.controls) { components.winControllerPlugin.view.controls = {}; };
components.winControllerPlugin.view.controls.LineStyle = function(id,color,alpha,blendMode,lineAlignment,lineWidth,framePadding,topOffset,sideOffset,borderRadius,lineWithFrames) {
	if(lineWithFrames == null) lineWithFrames = true;
	this.id = id;
	this.color = color;
	this.alpha = alpha;
	this.blendMode = blendMode;
	this.lineAlignment = lineAlignment;
	this.lineWidth = lineWidth;
	this.framePadding = framePadding;
	this.topOffset = topOffset;
	this.sideOffset = sideOffset;
	this.borderRadius = borderRadius;
	this.lineWithFrames = lineWithFrames;
};
components.winControllerPlugin.view.controls.LineStyle.__name__ = ["components","winControllerPlugin","view","controls","LineStyle"];
components.winControllerPlugin.view.controls.LineStyle.prototype.id = null;
components.winControllerPlugin.view.controls.LineStyle.prototype.color = null;
components.winControllerPlugin.view.controls.LineStyle.prototype.alpha = null;
components.winControllerPlugin.view.controls.LineStyle.prototype.blendMode = null;
components.winControllerPlugin.view.controls.LineStyle.prototype.lineAlignment = null;
components.winControllerPlugin.view.controls.LineStyle.prototype.lineWidth = null;
components.winControllerPlugin.view.controls.LineStyle.prototype.framePadding = null;
components.winControllerPlugin.view.controls.LineStyle.prototype.blinkIntervalDelay = null;
components.winControllerPlugin.view.controls.LineStyle.prototype.topOffset = null;
components.winControllerPlugin.view.controls.LineStyle.prototype.sideOffset = null;
components.winControllerPlugin.view.controls.LineStyle.prototype.borderRadius = null;
components.winControllerPlugin.view.controls.LineStyle.prototype.lineWithFrames = null;
components.winControllerPlugin.view.controls.LineStyle.makeCorection = function(style) {
	if(style.alpha == null) style.alpha = 1;
	if(style.lineAlignment == null) style.lineAlignment = .5;
	if(typeof(style.color) == "string") style.color = _hcmn_.Std.parseInt(style.color);
};
components.winControllerPlugin.view.controls.LineStyle.mergeIfEmpty = function(style1,style2) {
	if(style1.borderRadius == null || style1.borderRadius == 0) style1.borderRadius = style2.borderRadius;
	if(style1.sideOffset == null || style1.sideOffset == 0) style1.sideOffset = style2.sideOffset;
	if(style1.topOffset == null || style1.topOffset == 0) style1.topOffset = style2.topOffset;
	if(style1.color == null) style1.color = style2.color;
	if(style1.blinkIntervalDelay == null) style1.blinkIntervalDelay = style2.blinkIntervalDelay;
	if(style1.blendMode == null) style1.blendMode = style2.blendMode;
	if(style1.lineWidth == null) style1.lineWidth = style2.lineWidth;
	if(style1.alpha == null) style1.alpha = style2.alpha;
	if(style1.lineAlignment == null) style1.lineAlignment = style2.lineAlignment;
	if(style1.framePadding == null) style1.framePadding = style2.framePadding;
	if(style1.lineWithFrames == null) style1.lineWithFrames = style2.lineWithFrames;
};
components.winControllerPlugin.view.controls.LineStyle.prototype.__class__ = components.winControllerPlugin.view.controls.LineStyle;
components.winControllerPlugin.view.controls.LineWithStrokeStyle = function(id,color,alpha,blendMode,lineAlignment,lineWidth,framePadding,topOffset,sideOffset,borderRadius,lineWithFrames) {
	components.winControllerPlugin.view.controls.LineStyle.call(this,id,color,alpha,blendMode,lineAlignment,lineWidth,framePadding,topOffset,sideOffset,borderRadius,lineWithFrames);
};
components.winControllerPlugin.view.controls.LineWithStrokeStyle.__name__ = ["components","winControllerPlugin","view","controls","LineWithStrokeStyle"];
components.winControllerPlugin.view.controls.LineWithStrokeStyle.__super__ = components.winControllerPlugin.view.controls.LineStyle;
for(var k in components.winControllerPlugin.view.controls.LineStyle.prototype ) components.winControllerPlugin.view.controls.LineWithStrokeStyle.prototype[k] = components.winControllerPlugin.view.controls.LineStyle.prototype[k];
components.winControllerPlugin.view.controls.LineWithStrokeStyle.prototype.strokeLineStyle = null;
components.winControllerPlugin.view.controls.LineWithStrokeStyle.makeCorection = function(style) {
	if(style.strokeLineStyle == null) style.strokeLineStyle = { };
	components.winControllerPlugin.view.controls.LineStyle.makeCorection(style);
};
components.winControllerPlugin.view.controls.LineWithStrokeStyle.prototype.__class__ = components.winControllerPlugin.view.controls.LineWithStrokeStyle;
winControllerPlugin.ReelCellShadowsControl = function() {
	winControllerPlugin.BaseReelCellControl.call(this);
};
winControllerPlugin.ReelCellShadowsControl.__name__ = ["winControllerPlugin","ReelCellShadowsControl"];
winControllerPlugin.ReelCellShadowsControl.__super__ = winControllerPlugin.BaseReelCellControl;
for(var k in winControllerPlugin.BaseReelCellControl.prototype ) winControllerPlugin.ReelCellShadowsControl.prototype[k] = winControllerPlugin.BaseReelCellControl.prototype[k];
winControllerPlugin.ReelCellShadowsControl.prototype.backgroundContainer = null;
winControllerPlugin.ReelCellShadowsControl.prototype.init = function(container,view) {
	this.backgroundContainer = view.getComponentById(winControllerPlugin.ReelCellShadowsControl.SHADOW_CONTAINER_ID).getDisplayObject();
	container.addChild(this.backgroundContainer);
	this.hideAllCells();
};
winControllerPlugin.ReelCellShadowsControl.prototype.setCellVisible = function(reel,cell,value) {
	var cellDisplayObj = this.getCellDisplayObj(reel,cell);
	cellDisplayObj.setAlpha(0.85);
	cellDisplayObj.setVisible(value);
};
winControllerPlugin.ReelCellShadowsControl.prototype.getCellDisplayObj = function(reel,cell) {
	var name = "" + winControllerPlugin.ReelCellShadowsControl.SHADOW_PREFIX + "_" + (cell + 1) + "_" + (reel + 1);
	return this.backgroundContainer.getChildByName(name);
};
winControllerPlugin.ReelCellShadowsControl.prototype.hideAllCells = function() {
	this.backgroundContainer.setVisible(false);
	winControllerPlugin.BaseReelCellControl.prototype.hideAllCells.call(this);
};
winControllerPlugin.ReelCellShadowsControl.prototype.showPath = function(reelsInfo) {
	var _g = this;
	this.hideAllCells();
	this.backgroundContainer.setVisible(true);
	this.doForAllCells(function(i,j) {
		if(reelsInfo[i][j] != 1) _g.showCell(i,j);
	});
};
winControllerPlugin.ReelCellShadowsControl.prototype.__class__ = winControllerPlugin.ReelCellShadowsControl;
winControllerPlugin.WinFrameCell = function(x,y,width,height) {
	this.x = x;
	this.y = y;
	this.width = width;
	this.height = height;
	this.topSegment = new uiHelper.Segment(new displayEngineApi.Point(x,y),new displayEngineApi.Point(x + width,y));
	this.rightSegment = new uiHelper.Segment(new displayEngineApi.Point(x + width,y),new displayEngineApi.Point(x + width,y + height));
	this.leftSegment = new uiHelper.Segment(new displayEngineApi.Point(x,y),new displayEngineApi.Point(x,y + height));
	this.bottomSegment = new uiHelper.Segment(new displayEngineApi.Point(x,y + height),new displayEngineApi.Point(x + width,y + height));
};
winControllerPlugin.WinFrameCell.__name__ = ["winControllerPlugin","WinFrameCell"];
winControllerPlugin.WinFrameCell.prototype.x = null;
winControllerPlugin.WinFrameCell.prototype.y = null;
winControllerPlugin.WinFrameCell.prototype.width = null;
winControllerPlugin.WinFrameCell.prototype.height = null;
winControllerPlugin.WinFrameCell.prototype.topSegment = null;
winControllerPlugin.WinFrameCell.prototype.rightSegment = null;
winControllerPlugin.WinFrameCell.prototype.leftSegment = null;
winControllerPlugin.WinFrameCell.prototype.bottomSegment = null;
winControllerPlugin.WinFrameCell.prototype.getIntersectionWithSegment = function(segment) {
	var result = uiHelper.GuiMath.getSegmentsIntersection(this.topSegment,segment);
	if(result == null) result = uiHelper.GuiMath.getSegmentsIntersection(this.rightSegment,segment);
	if(result == null) result = uiHelper.GuiMath.getSegmentsIntersection(this.leftSegment,segment);
	if(result == null) result = uiHelper.GuiMath.getSegmentsIntersection(this.bottomSegment,segment);
	return result;
};
winControllerPlugin.WinFrameCell.prototype.__class__ = winControllerPlugin.WinFrameCell;
if(typeof haxe=='undefined') { var haxe = {}; };

haxe.IMap = function() {}
haxe.IMap.prototype = {

	get: function (k) { return {arguments:["*"], returns:"null"};},
	set: function (k,v) { return {arguments:["*","*"], returns:"void"};},
	remove: function (k) { return {arguments:["*"], returns:"boolean"};}
};
winControllerPlugin.BaseWinControllerPlugin.WINFRAME_ASSETS_ID = "WIN_FRAME_ANIMATION_VB";
;
winControllerPlugin.BaseWinControllerPlugin.pool = new commonTools.Pool();
;
winControllerPlugin.BaseWinControllerPlugin.viewBuilderCache = new _hcmn_.haxe_ds_StringMap();
;
winControllerPlugin.FireballLabels.ASSET_ID = "FIREBALL_LABELS";
;
winControllerPlugin.FireballLabels.BIG_ASSET_ID = "BIG_FIREBALL_LABELS";
;
winControllerPlugin.FireballLabels.CONTAINER_ID = "fireballSymbol";
;
winControllerPlugin.FireballLabels.NUM_LABEL_ID = "fireball_value";
;
winControllerPlugin.FireballLabels.TREASURE_LABEL_ID = "fireball_txt_";
;
winControllerPlugin.FireballLabels.FRAME_MASK = "fireFrameMask";
;
winControllerPlugin.FireballLabels.BIG_LABEL_PREFIX = "big_";
;
winControllerPlugin.FireballLabels.TOTAL_TREASURE_LABELS = 3;
;
winControllerPlugin.ReelCellShadowsControl.SHADOW_CONTAINER_ID = "REELS_SHAPE_SMALL";
;
winControllerPlugin.ReelCellShadowsControl.SHADOW_PREFIX = "sq_small";
;
return {
  exports:winControllerPlugin,
  activator:winControllerPlugin.Activator
};
});
