define("gameController",["autoTestSupport","commonControls","winControllerPluginApi","slotModelPluginApi","componentmodelComponentApi","translationmanagerApi","clientkernelLoaderApi","slotModelApi","winMeterApi","winControllerApi","animationPort","reelsApi","commonTools","gameControllerApi","popupsApi","gameLayoutApi","EffectsApi","tutorialApi","clientkernelEventbusApi","stateMachineEngine","soundEventTool","backgroundApi","clientkernelModulesApi","paytableApi","betPanelApi","clientkernelLoggerApi","moneyApi"],
function (autoTestSupport,commonControls,winControllerPluginApi,slotModelPluginApi,componentmodelComponentApi,translationmanagerApi,clientkernelLoaderApi,slotModelApi,winMeterApi,winControllerApi,animationPort,reelsApi,commonTools,gameControllerApi,popupsApi,gameLayoutApi,EffectsApi,tutorialApi,clientkernelEventbusApi,stateMachineEngine,soundEventTool,backgroundApi,clientkernelModulesApi,paytableApi,betPanelApi,clientkernelLoggerApi,moneyApi) { "use strict";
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
if(typeof gameController=='undefined') { var gameController = {}; };
gameController.Activator = function() {
};
gameController.Activator = ck_implements(gameController.Activator,clientkernelModulesApi.IModuleActivator);
gameController.Activator.__interfaces__ = [clientkernelModulesApi.IModuleActivator];
gameController.Activator.__name__ = ["gameController","Activator"];
gameController.Activator.prototype.start = function(context) {
	context.getServiceTracker([translationmanagerApi.ITranslationManager,moneyApi.IMoneyFormatter]).then(function(context1) {
		gameController.ExternalService.initialize(context1);
		context1.registerService(new gameController.Factory(),gameControllerApi.GameControllerDeclaration,null);
	});
};
gameController.Activator.prototype.stop = function(context) {
};
gameController.Activator.main = function() {
};
gameController.Activator.prototype.__class__ = gameController.Activator;
gameController.ExternalService = function() { };
gameController.ExternalService.__name__ = ["gameController","ExternalService"];
gameController.ExternalService.bus = null;
gameController.ExternalService.assetRegistry = null;
gameController.ExternalService.moneyFormatter = null;
gameController.ExternalService.translationManager = null;
gameController.ExternalService.moneyValueProvider = null;
gameController.ExternalService.variableRegistry = null;
gameController.ExternalService.logger = null;
gameController.ExternalService.busChanel = null;
gameController.ExternalService.loggerFactory = null;
gameController.ExternalService._moduleContext = null;
gameController.ExternalService.initialize = function(context) {
	gameController.ExternalService._moduleContext = context;
	gameController.ExternalService.bus = context.getAnyService(clientkernelEventbusApi.IEventBus,null);
	gameController.ExternalService.busChanel = gameController.ExternalService.bus.getChannel("GFBus");
	gameController.ExternalService.assetRegistry = context.getAnyService(clientkernelLoaderApi.IAssetRegistry,null);
	gameController.ExternalService.moneyFormatter = context.getAnyService(moneyApi.IMoneyFormatter,null);
	gameController.ExternalService.moneyValueProvider = new commonTools.MoneyValueProvider(gameController.ExternalService.moneyFormatter);
	gameController.ExternalService.variableRegistry = context.getAnyService(clientkernelLoaderApi.IVariableRegistry,null);
	gameController.ExternalService.translationManager = context.getAnyService(translationmanagerApi.ITranslationManager,null);
	gameController.ExternalService.loggerFactory = context.getAnyService(clientkernelLoggerApi.ILoggerFactory,null);
	gameController.ExternalService.logger = gameController.ExternalService.loggerFactory.getLogger(context.getModule().getSymbolicName());
};
gameController.ExternalService.publish = function(topic,data) {
	gameController.ExternalService.busChanel.publish(topic,data);
};
gameController.ExternalService.isDevice = function() {
	return gameController.ExternalService.checkIsDevice("mobile") || gameController.ExternalService.checkIsDevice("tablet");
};
gameController.ExternalService.isMini = function() {
	return gameController.ExternalService.variableRegistry.get("presenttype") == "MIN" || gameController.ExternalService.variableRegistry.get("assetPack") == "desktopmini" || gameController.ExternalService.variableRegistry.get("assetPack") == "tabletmini";
};
gameController.ExternalService.checkIsDevice = function(deviceType) {
	var skin = gameController.ExternalService.variableRegistry.get("skin");
	var assetPack = gameController.ExternalService.variableRegistry.get("assetPack");
	return skin == deviceType || assetPack == deviceType;
};
gameController.ExternalService.prototype.__class__ = gameController.ExternalService;
gameController.Factory = function() {
};
gameController.Factory = ck_implements(gameController.Factory,clientkernelModulesApi.IService);
gameController.Factory = ck_implements(gameController.Factory,componentmodelComponentApi.IComponentFactory);
gameController.Factory.__interfaces__ = [clientkernelModulesApi.IService,componentmodelComponentApi.IComponentFactory];
gameController.Factory.__name__ = ["gameController","Factory"];
gameController.Factory.prototype.stateMachine = null;
gameController.Factory.prototype.smDispatcher = null;
gameController.Factory.prototype.smContext = null;
gameController.Factory.prototype.createComponent = function(context) {
	var _g = this;
	this.setupStateMachineContext();
	var gc;
	gc = new gameController.GameController(gameController.ExternalService.logger,this.stateMachine,this.smDispatcher,this.smContext);
	this.smContext.setupContextData(gc);
	new components.gamecontroller.imp.GameLoader(context).load(function(loader) {
		loader.apply(gc);
		_g.setupStateMachine();
		var soundControllerLogger = gameController.ExternalService.loggerFactory.getLogger("SoundController");
		new soundEventTool.SoundController(context,gameController.ExternalService.assetRegistry,soundControllerLogger,[gameController.ExternalService.busChanel]);
	});
};
gameController.Factory.prototype.getComponentDeclaration = function() {
	return gameControllerApi.GameControllerDeclaration;
};
gameController.Factory.prototype.setupStateMachineContext = function() {
	this.smDispatcher = new stateMachineEngine.EventDispatcher();
	this.smContext = new gameController.StateMachineContext(this.smDispatcher);
	this.stateMachine = new stateMachineEngine.StateMachine(this.smDispatcher,gameController.StateMachineDef.ID);
	this.stateMachine.logLevel = 3;
	this.stateMachine.logPrefix = "[GAME_CONTROLLER]";
	this.stateMachine.dispatchGlobalStateChange = false;
};
gameController.Factory.prototype.setupStateMachine = function() {
	this.stateMachine.setContext(this.smContext);
	stateMachineEngine.StateMachine.logger = gameController.ExternalService.logger;
	stateMachineEngine.FSMInjector.registerSM(this.stateMachine,gameController.StateMachineDef.FSM);
};
gameController.Factory.prototype.__class__ = gameController.Factory;
if(typeof components=='undefined') { var components = {}; };
if(!components.gamecontroller) { components.gamecontroller = {}; };
if(!components.gamecontroller.imp) { components.gamecontroller.imp = {}; };
components.gamecontroller.imp.GameLoader = function(context) {
	this.gameLoadingCollector = new commonTools.EnumConditionsCollector(gameController.GameLoadCriteria);
	var _g = this;
	this.context = context;
	this.gameLayoutControl = null;
	this.model = new gameController.GameModel();
	var reelsPort = context.getUsedPort(reelsApi.ICompositeReelsPort);
	this.controlsInjector = new commonControls.ControlsInjector(context);
	this.controlsInjector.registerCustomInject("model",function() {
		return _g.model;
	});
	this.controlsInjector.registerCustomInject("bonusReelsControl",function() {
		return new commonControls.ReelsControl(reelsPort.getBonusReels());
	});
	this.controlsInjector.registerCustomInject("freeSpinReelControl",function() {
		return new commonControls.ReelsControl(reelsPort.getFreeSpinReels());
	});
	this.controlsInjector.registerInject(gameController.WinMeterController,(function(f,a1) {
		return function() {
			return f(a1);
		};
	})(($_=this.controlsInjector,$bind($_,$_.inject)),new gameController.WinMeterController(null)));
	this.controlsInjector.registerInject(gameController.SkipController,(function(f1,a11) {
		return function() {
			return f1(a11);
		};
	})(($_=this.controlsInjector,$bind($_,$_.inject)),new gameController.SkipController(null)));
	this.controlsInjector.registerInject(gameController.WinPresentationFlowControl,(function(f2,a12) {
		return function() {
			return f2(a12);
		};
	})(($_=this.controlsInjector,$bind($_,$_.inject)),new gameController.WinPresentationFlowControl(null,null)));
	this.controlsInjector.registerCustomInjectionValue("translationManager",gameController.ExternalService.translationManager);
	this.controlsInjector.registerInjectionValue(commonTools.MoneyValueProvider,gameController.ExternalService.moneyValueProvider);
};
components.gamecontroller.imp.GameLoader.__name__ = ["components","gamecontroller","imp","GameLoader"];
components.gamecontroller.imp.GameLoader.prototype.slotModelPort = null;
components.gamecontroller.imp.GameLoader.prototype.gameLayoutControl = null;
components.gamecontroller.imp.GameLoader.prototype.model = null;
components.gamecontroller.imp.GameLoader.prototype.effectsPort = null;
components.gamecontroller.imp.GameLoader.prototype.gameLoadingCollector = null;
components.gamecontroller.imp.GameLoader.prototype.context = null;
components.gamecontroller.imp.GameLoader.prototype.controlsInjector = null;
components.gamecontroller.imp.GameLoader.prototype.load = function(callbackFunction) {
	var _g = this;
	this.controlsInjector.inject(this);
	this.gameLoadingCollector.catchError($bind(this,this.logUnresolvedConditions));
	this.gameLoadingCollector.then(function() {
		_g.slotModelPort.getStages().getInitStage().getGameLoaded().publish(null);
		callbackFunction(_g);
		_g.correctMobileGameCanvases();
	});
	this.context.getStarted().then(function(a) {
		_g.gameLoadingCollector.resolveCondition(gameController.GameLoadCriteria.ASSEMBLY_STARTED);
	});
	gameController.ExternalService.assetRegistry.getAsset("game-config_json").getContent().then(function(data) {
		_g.gameLoadingCollector.resolveCondition(gameController.GameLoadCriteria.CONFIG_LOADED);
		_g.model.setGameConfig(data.gameControllerConfig);
		_g.controlsInjector.registerCustomInject("storage",function() {
			return new commonTools.LocalStorage(data.gameControllerConfig.storageKey);
		});
	});
	this.gameLayoutControl.onGameLayoutUpdated(function() {
		_g.gameLoadingCollector.resolveCondition(gameController.GameLoadCriteria.LAYOUT_UPDATED);
		_g.correctMobileGameCanvases();
		_g.effectsPort.getShaker().stopAll();
	});
};
components.gamecontroller.imp.GameLoader.prototype.logUnresolvedConditions = function(conditions) {
	var noCompeletedConditions = "Unresolved conditions: \\n";
	var _g = 0;
	while(_g < conditions.length) {
		var condition = conditions[_g];
		++_g;
		noCompeletedConditions += "" + _hcmn_.Std.string(condition) + " \\n";
	}
	gameController.ExternalService.logger.error(noCompeletedConditions);
};
components.gamecontroller.imp.GameLoader.prototype.correctMobileGameCanvases = function() {
	if(this.model.config != null) {
		var topOffset = this.model.config.mobilePanelHeight;
		if(gameController.ExternalService.isDevice()) new commonTools.CanvasCorrector().correctGameCanvases(this.model.config.mobilePanelHeight);
		if(gameController.ExternalService.isMini()) new commonTools.CanvasCorrector().correctGameCanvases(this.model.config.miniPanelHeight);
	}
};
components.gamecontroller.imp.GameLoader.prototype.apply = function(controller) {
	this.controlsInjector.registerInjectionValue(gameController.GameController,controller);
	this.controlsInjector.inject(controller);
};
components.gamecontroller.imp.GameLoader.prototype.__class__ = components.gamecontroller.imp.GameLoader;
gameController.GameController = function(logger,stateMachine,smDispatcher,smContext) {
	this.fbOnReelsWhenStart = null;
	this.onReelsStartedCallback = function() {
	};
	this.isWaitingToStartReels = false;
	this.isTutorialOnScreen = false;
	this.requestReelSpinRequired = false;
	this.paytableOpened = false;
	this.promotionalSpinsActive = false;
	var _g = this;
	this.stateMachine = stateMachine;
	this.smDispatcher = smDispatcher;
	this.smContext = smContext;
	this.logger = logger;
	this.freeSpinWinCounter = new commonTools.WinCounter();
	autoTestSupport.TestSupport.getInstance().init(gameController.ExternalService.busChanel);
	autoTestSupport.TestSupport.getInstance().onPickBonus(function(data) {
		_g.onSpinPressed();
	},autoTestSupport.TestSupport.BONUS_PICK_INSTANCE_ID);
	logger.info("STARTED");
};
gameController.GameController.__name__ = ["gameController","GameController"];
gameController.GameController.prototype.stateMachine = null;
gameController.GameController.prototype.smDispatcher = null;
gameController.GameController.prototype.smContext = null;
gameController.GameController.prototype.model = null;
gameController.GameController.prototype.storage = null;
gameController.GameController.prototype.stopSpinRecieved = null;
gameController.GameController.prototype.promotionalSpinsActive = null;
gameController.GameController.prototype.paytableOpened = null;
gameController.GameController.prototype.promotionalSpinsCount = null;
gameController.GameController.prototype.requestReelSpinRequired = null;
gameController.GameController.prototype.isTutorialOnScreen = null;
gameController.GameController.prototype.isWaitingToStartReels = null;
gameController.GameController.prototype.onReelsStartedCallback = null;
gameController.GameController.prototype.logger = null;
gameController.GameController.prototype.skipController = null;
gameController.GameController.prototype.winMeterController = null;
gameController.GameController.prototype.slotModelPort = null;
gameController.GameController.prototype.popupsPort = null;
gameController.GameController.prototype.animationPort = null;
gameController.GameController.prototype.effectsPort = null;
gameController.GameController.prototype.tutorialPort = null;
gameController.GameController.prototype.betPanelControl = null;
gameController.GameController.prototype.reelsControl = null;
gameController.GameController.prototype.bonusReelsControl = null;
gameController.GameController.prototype.freeSpinReelControl = null;
gameController.GameController.prototype.winMeterControl = null;
gameController.GameController.prototype.winPresentationFlowControl = null;
gameController.GameController.prototype.paytableControl = null;
gameController.GameController.prototype.backgroundControl = null;
gameController.GameController.prototype.gameLayoutControl = null;
gameController.GameController.prototype.autoplayController = null;
gameController.GameController.prototype.freeSpinWinCounter = null;
gameController.GameController.prototype.fsOutcomeShownCallback = null;
gameController.GameController.prototype.fbOnReelsWhenStart = null;
gameController.GameController.prototype.dispatchEvent = function(action,timeout) {
	if(timeout == null) timeout = 1;
	this.smDispatcher.dispatchEvent(new stateMachineEngine.StateEvent(gameController.StateMachineDef.ID + stateMachineEngine.StateEvent.ACTION,action,null,timeout));
};
gameController.GameController.prototype.attachComponents = function() {
	var _g = this;
	this.logger.info("attachComponents");
	this.winPresentationFlowControl.init();
	this.slotModelPort.getGameContext().getBalance().subscribe($bind(this,this.onBalanceUpdate));
	this.slotModelPort.getGameContext().getGameOptionChangedFromPf().subscribe($bind(this,this.onGameOptionChanged));
	this.slotModelPort.getStages().getInitStage().getInitializeGamePhase().getInitializeGame().subscribe($bind(this,this.onSlotModelInitGame));
	this.slotModelPort.getStages().getResumeStage().getPrepareResume().subscribe($bind(this,this.onPrepareResume));
	this.slotModelPort.getStages().getIdleStage().getConfirmSelectedStake().subscribe($bind(this,this.onConfirmSelectedStake));
	this.slotModelPort.getStages().getIdleStage().getOpenPaytable().subscribe($bind(this,this.onOpenPaytable));
	this.slotModelPort.getStages().getIdleStage().getOpenHelp().subscribe($bind(this,this.onHelpPaytable));
	this.slotModelPort.getStages().getSpinStage().getStartReelSpin().subscribe($bind(this,this.onModelSpinStart));
	this.slotModelPort.getStages().getSpinStage().getOutcomePhase().getSpinOutcome().subscribe($bind(this,this.onSpinOutcome));
	this.slotModelPort.getStages().getSpinStage().getStopReelSpin().subscribe($bind(this,this.onModelSpinStop));
	this.slotModelPort.getStages().getSpinStage().getOutcomePhase().getPresentSpinOutcome().subscribe($bind(this,this.onSpinOutcomePresent));
	this.slotModelPort.getStages().getResultStage().getPresentResult().subscribe($bind(this,this.onPresentResult));
	this.slotModelPort.getStages().getPickerBonusStage().getSelectPickerBonus().subscribe($bind(this,this.onSelectPickerBonus));
	this.slotModelPort.getStages().getAbortStage().getAbortSpin().subscribe($bind(this,this.onAbortSpin));
	this.slotModelPort.getGameCommands().getSpinCommandAvailable().subscribe($bind(this,this.onSpinCommandAvailable));
	this.slotModelPort.getGameCommands().getContinueCommandAvailable().subscribe($bind(this,this.onContinueCommandAvailable));
	this.slotModelPort.getGameCommands().getPaytableCommandAvailable().subscribe($bind(this,this.onPaytableCommandAvailable));
	this.slotModelPort.getGameCommands().getStakeCommandAvailable().subscribe($bind(this,this.onStakeCommandAvailable));
	this.betPanelControl.onButtonPressed($bind(this,this.onBetPanelButtonPressed));
	this.betPanelControl.onStakeChanged($bind(this,this.onBetPanelStakeChanged));
	this.reelsControl.onReelStopped($bind(this,this.onReelStopped));
	this.reelsControl.onSpinStopped($bind(this,this.onSpinStopped));
	this.reelsControl.onStoppingStarted($bind(this,this.onReelStoppingStarted));
	this.reelsControl.onStartSpinReelPictureExit($bind(this,this.onReelOutcomeExit));
	this.bonusReelsControl.onSpinStopped($bind(this,this.onBonusSpinStopped));
	this.paytableControl.onPaytableClose($bind(this,this.onPaytableClose));
	this.tutorialPort.onCloseClicked($bind(this,this.onTutorialClose));
	this.tutorialPort.onCheckBoxChanged($bind(this,this.onTutorialCheckboxChange));
	this.autoplayController = new gameController.AutoplayController(this.betPanelControl,this.slotModelPort);
	this.skipController.onShown(($_=this.smContext,$bind($_,$_.setSkipAvailable)));
	this.skipController.onHidden(($_=this.smContext,$bind($_,$_.setSkipUnAvailable)));
	this.freeSpinWinCounter.setOnStepCallback(function(value) {
		var formatted = gameController.ExternalService.moneyValueProvider.provide("" + value).format(2);
		_g.animationPort.updateFreeSpinWin(formatted);
	});
	this.freeSpinWinCounter.setOnFinishCallback($bind(this,this.onFreeSpinWinCountUpFinished));
	this.winPresentationFlowControl.onWinCycleFinished($bind(this,this.onWinLineCycleFinished));
	gameController.ExternalService.busChanel.subscribe("flyingfireballs:onEnd",$bind(this,this.onFlyingFireballsAnimationComplete));
};
gameController.GameController.prototype.initGame = function() {
	var _g = this;
	this.initHotKeys();
	this.handleInitialSoundState();
	this.winMeterControl.clear();
	this.reelsControl.setFireballLabels(this.model.getFireballValuesForReelSpin());
 _hcmn_.haxe_Timer.delay(function() {
		_g.backgroundControl.show("mainBkg");
		_g.showOrSkipTutorial();
		_g.slotModelPort.getStages().getInitStage().getGameInitialized().publish(null);
	},1000);
};
gameController.GameController.prototype.prepareResume = function() {
	var _g = this;
	this.initHotKeys();
	this.handleInitialSoundState();
	this.disableMainControls();
	this.tutorialPort.hide();
	if(this.smContext.isNextFreeSpin()) {
		this.updatePromoSpinsCounter();
		this.switchToFreeSpins();
		this.popupsPort.showPressButtonScreen($bind(this,this.resumeFreeSpins));
	} else if(this.smContext.isNextBonusStage() || this.smContext.isNextFreeSpinBonusStage()) {
		this.updatePromoSpinsCounter();
		if(this.smContext.isNextFreeSpinBonusStage()) {
			this.switchToFreeSpins();
			this.animationPort.updateFreeSpinCounter(this.model.getCurrentFreeSpin());
			this.animationPort.showReelFrame(animationPort.BonusSkin.BONUS_FROM_FREE_SPIN);
		} else {
			if(!this.smContext.isSameStage()) this.setBaseGameOutcome();
			this.winMeterController.showImmediately(this.model.getFreeSpinAndScatterWinAsFloat());
			this.animationPort.showReelFrame(animationPort.BonusSkin.BONUS_FROM_BASE_GAME);
		}
		Promise.resolve(this.waitToWinContrAttach(900)).then(function(data) {
			_g.setupReelsOnResumeInBonus();
			_g.backgroundControl.show("bonusBkg");
			_g.animationPort.showBonusPanels();
			_g.animationPort.updateBonusCollectedCounter("" + _g.model.numCollectedFireBalls);
			_g.updateBonusMusic(_g.model.numCollectedFireBalls);
			_g.animationPort.showBonusPressStart(function() {
				_g.animationPort.showBonusRespins("" + _g.model.numBonusRespinsLeft);
				_g.dispatchEvent(gameController.StateMachineDef.BONUS_RESUME_PREPARED);
			});
		});
	}
 _hcmn_.haxe_Timer.delay(function() {
		_g.slotModelPort.getStages().getResumeStage().getResumePrepared().publish(null);
	},this.model.config.prepareResumeDelay);
};
gameController.GameController.prototype.waitToWinContrAttach = function(timeToWait) {
	return new Promise(function(resolve,reject) {
	 _hcmn_.haxe_Timer.delay(function() {
			resolve(null);
		},timeToWait);
	});
};
gameController.GameController.prototype.setupReelsOnResumeInBonus = function() {
	if(this.smContext.isSameStage()) {
		this.reelsControl.setReelPicture(this.model.bonusReelPicture);
		this.winPresentationFlowControl.updateFireballLabels(true);
		this.winPresentationFlowControl.playIdleSymbolAnimations(this.model.bonusReelPicture);
		this.model.updateActiveBonusReels();
	} else {
		this.winPresentationFlowControl.updateFireballLabels();
		this.winPresentationFlowControl.playIdleSymbolAnimations(this.model.outcome.reelStop.reels);
		this.model.setActiveBonusReelsOnEnter();
	}
	this.reelsControl.hide();
	this.bonusReelsControl.show();
};
gameController.GameController.prototype.resumeFreeSpins = function() {
	var _g = this;
	this.hidePopup();
 _hcmn_.haxe_Timer.delay(function() {
		_g.dispatchEvent(gameController.StateMachineDef.FS_INTRO_ENDED);
	},this.model.config.prepareResumeDelay);
};
gameController.GameController.prototype.disableMainControls = function() {
	this.betPanelControl.showSpinButton(false);
	this.betPanelControl.disableButton(betPanelApi.EButton.TOTAL_BET);
	this.betPanelControl.disableButton(betPanelApi.EButton.PAYTABLE);
};
gameController.GameController.prototype.handleInitialSoundState = function() {
	if(gameController.ExternalService.isMini()) this.slotModelPort.getGameContext().getGameOptionChangedFromGf().publish(new slotModelApi.Pair("sound","1")); else {
	}
};
gameController.GameController.prototype.requestReelSpin = function() {
	if(this.smContext.isSpinAvailable()) this.dispatchEvent(gameController.StateMachineDef.REQUEST_REEL_SPIN); else this.requestReelSpinRequired = true;
};
gameController.GameController.prototype.onRequestReelSpin = function() {
	this.slotModelPort.getGameCommands().getSpinCommandExecuted().publish(null);
};
gameController.GameController.prototype.onBaseGameIdle = function() {
	this.betPanelControl.showSpinButton(!this.requestReelSpinRequired);
	this.updatePromoSpinsCounter();
	if(this.requestReelSpinRequired) {
		this.requestReelSpinRequired = false;
		this.onRequestReelSpin();
	}
};
gameController.GameController.prototype.updateBaseGameBetPanel = function() {
	this.winMeterControl.showMessage(gameController.ExternalService.translationManager.stringLookup("GoodLuck"));
};
gameController.GameController.prototype.updateFreeSpinsBetPanel = function() {
	this.animationPort.updateFreeSpinCounter(this.model.getNextFreeSpin());
};
gameController.GameController.prototype.clearAllWins = function() {
	this.model.setAbortSpinPayload(null);
	if(!this.autoplayController.isFirstSpin()) this.hideWinAndIdleAnimations();
	this.stopSpinRecieved = false;
	this.model.resultPayload = null;
	this.winMeterController.clear();
};
gameController.GameController.prototype.startSpin = function() {
	this.betPanelControl.showSpinButton(false);
	this.betPanelControl.setConnectedSpinBtnState(false);
	this.forcePaytableClose();
	if(this.autoplayController.isFirstSpin()) this.startFirstAutoSpin(); else this.reelsControl.startSpin(this.model.startSpinPayload);
	if(this.smContext.isNextFreeSpin()) {
		this.freeSpinReelControl.show();
		this.freeSpinReelControl.startSpin(this.model.startSpinPayload);
	} else this.updateBaseGameBetPanel();
	if(this.model.getFireballsForWinController().length > 0) this.fbOnReelsWhenStart = this.model.getFireballValuesForReelSpin(); else if(this.model.getFireballsForWinController().length == 0) this.fbOnReelsWhenStart = this.model.getNextFireballValuesForReelSpin();
	this.model.isBonusSummary = false;
};
gameController.GameController.prototype.startFirstAutoSpin = function() {
	this.winPresentationFlowControl.hide();
	this.reelsControl.startSpin(this.model.startSpinPayload);
	this.autoplayController.updateCounter();
};
gameController.GameController.prototype.checkForStopOrAbort = function() {
	if(this.model.abortSpinPayload != null) this.dispatchEvent(gameController.StateMachineDef.ABORT_SPIN); else if(this.stopSpinRecieved) this.dispatchEvent(gameController.StateMachineDef.STOP_REEL_SPIN);
};
gameController.GameController.prototype.applyAbortData = function() {
	this.model.setOutcome(this.model.abortSpinPayload.stake.outcome);
	this.betPanelControl.setConnectedSpinBtnState(true);
	this.applyStakeItemsWithTotalBet(this.model.abortSpinPayload.stake);
	if(this.smContext.isNextFreeSpin()) {
		this.freeSpinReelControl.setReelPicture([this.model.getBlockReel()]);
		this.reelsControl.setReelPicture(this.model.outcome.reelStop.reels);
		this.winPresentationFlowControl.playIdleSymbolAnimations(this.model.outcome.reelStop.reels);
		if(gameController.OutcomeHelper.isFireball(slotModelPluginApi.CustomOutcomeExtension.getCustomData(this.model.spinOutcome).bigReelSymbolId)) {
			this.winPresentationFlowControl.playBigSymbolAnimation(gameController.GameModel.BONUS_SYMBOL);
			this.winPresentationFlowControl.setBigFireballLabel(this.model.getBigFireballForWinController());
		}
	} else {
		this.reelsControl.setReelPicture(this.model.outcome.reelStop.reels);
		this.winPresentationFlowControl.playIdleSymbolAnimations(this.model.outcome.reelStop.reels);
	}
	this.betPanelControl.disableButton(betPanelApi.EButton.TOTAL_BET);
	this.winMeterControl.clear();
	this.publishSpinAborted();
};
gameController.GameController.prototype.stopReels = function() {
	if(this.smContext.isFreeSpin()) this.freeSpinReelControl.stopSpin([this.model.getBlockReel()],null);
	this.reelsControl.stopSpin(this.model.outcome.reelStop.reels,this.model.tensionReels);
};
gameController.GameController.prototype.startReelsShaking = function() {
	return Promise.all([this.effectsPort.getShaker().start("layout"),this.effectsPort.getShaker().start("WINCONTROLLER")]);
};
gameController.GameController.prototype.stopReelsShaking = function() {
	this.effectsPort.getShaker().stopAll();
};
gameController.GameController.prototype.showBaseGameOutcome = function() {
	var _g = this;
	commonTools.PromiseExtension.thenCall(this.winPresentationFlowControl.expandWildsIfNeeded(),function() {
		if(_g.autoplayController.isActiveNotLast()) _g.showAutoPlayWinPresentation(); else _g.showRegularWinPresentatioin($bind(_g,_g.publishSpinOutcomePresented));
	});
};
gameController.GameController.prototype.showFreeSpinSummary = function() {
	this.updatePromoSpinsCounter();
	this.model.updateOutcomeTotalWin();
	this.winPresentationFlowControl.expandWildsIfNeeded(false,true);
	gameController.OutcomeHelper.setScatterWinPayout(this.model.outcome,this.model.scatterSymbolId,this.model.getFreeSpinAndScatterWin());
	this.showRegularWinPresentatioin($bind(this,this.dispatchContinueAction));
};
gameController.GameController.prototype.publishSpinOutcomePresented = function() {
	this.betPanelControl.showSpinButton(false);
	this.slotModelPort.getStages().getSpinStage().getOutcomePhase().getSpinOutcomePresented().publish(null);
};
gameController.GameController.prototype.publishSpinStopped = function() {
	this.slotModelPort.getStages().getSpinStage().getReelSpinFinished().publish(null);
};
gameController.GameController.prototype.publishResultPresented = function() {
	this.slotModelPort.getStages().getResultStage().getResultPresented().publish(null);
};
gameController.GameController.prototype.showAwardCapScreen = function() {
	var _g = this;
	if(this.smContext.isFreeSpin()) {
		this.setFreeSpinOutcome();
		if(this.model.haveExpandingWildsOnReels()) this.winPresentationFlowControl.expandWildsIfNeeded(true).then(function(data) {
			_g.awardCapScreen();
		}); else this.awardCapScreen();
	} else if(this.model.haveExpandingWildsOnReels()) this.winPresentationFlowControl.expandWildsIfNeeded(false).then(function(data1) {
		_g.awardCapScreen();
	}); else this.awardCapScreen();
};
gameController.GameController.prototype.awardCapScreen = function() {
	this.endAutoplay();
	this.updatePromoSpinsCounter();
	var maxValue = gameController.ExternalService.moneyFormatter.format(this.model.spinOutcome.acumulatedPayout);
	var isFreespinsFinished = this.smContext.isFreeSpin();
	var isBonusFinished = this.smContext.isBonusStage() || this.smContext.isFreeSpinBonusStage();
	this.hideWinPresentation();
	if(isBonusFinished) {
		this.animationPort.hideBonusPanels();
		this.hideBonus();
	}
	if(isFreespinsFinished || this.smContext.isFreeSpinBonusStage()) {
		if(this.model.haveExpandingWildsOnReels()) {
			this.winPresentationFlowControl.showWinForAwardCapExpandedWilds();
			this.switchToBaseGame();
		} else this.switchToBaseGame();
	}
	this.winPresentationFlowControl.playIdleSymbolAnimations(this.model.outcome.reelStop.reels);
	this.winMeterController.showImmediately(this.model.getAccumulatedWinAsFloat());
	this.popupsPort.showAwardCap(maxValue,isFreespinsFinished,isBonusFinished,$bind(this,this.hideAwardCapScreen));
};
gameController.GameController.prototype.hideAwardCapScreen = function() {
	var _g = this;
	this.popupsPort.hide().then(function(data) {
		if(_g.model.haveExpandingWildsOnReels()) {
			_g.winPresentationFlowControl.showWinForAwardCapExpandedWilds();
			_g.hideWinPresentation();
			_g.dispatchContinueAction();
		} else _g.dispatchContinueAction();
	});
};
gameController.GameController.prototype.dispatchContinueAction = function() {
	this.dispatchEvent(gameController.StateMachineDef.CONTINUE);
};
gameController.GameController.prototype.hidePopup = function() {
	return this.popupsPort.hide();
};
gameController.GameController.prototype.hideWinPresentation = function() {
	this.winPresentationFlowControl.hideOnlyWins();
	this.reelsControl.setReelPicture(this.model.outcome.reelStop.reels);
};
gameController.GameController.prototype.hideWinAndIdleAnimations = function() {
	this.winPresentationFlowControl.hide();
	this.reelsControl.setReelPicture(this.model.outcome.reelStop.reels);
};
gameController.GameController.prototype.showAutoPlayWinPresentation = function() {
	var _g = this;
	var outcome = this.model.spinOutcome.baseGame.outcome;
	if(!this.model.hasWin()) {
		this.betPanelControl.showSpinButton(true);
		this.waitAutoPlayLossOutcomeShown();
	} else if(this.model.isBigWin()) commonTools.PromiseExtension.thenCall(this.showSkipableWinMetter(outcome),function() {
		if(!_g.autoplayController.isActive()) {
			_g.publishSpinOutcomePresented();
			_g.winPresentationFlowControl.showWin(_g.model.outcome);
		} else _g.showWinLinesOnAutoPlay();
	}); else {
		this.showSkipableWinMetter(outcome);
		this.showWinLinesOnAutoPlay();
	}
};
gameController.GameController.prototype.waitAutoPlayLossOutcomeShown = function() {
	commonTools.PromiseExtension.thenCall(Promise.race([this.betPanelControl.onButtonPressedPromise(betPanelApi.EButton.SPIN),this.betPanelControl.onButtonPressedPromise(betPanelApi.EButton.AUTO_PLAY_BUTTON_STOP),commonTools.PromiseExtension.wait(this.model.config.nextAutoSpinOnLossDelay)]),$bind(this,this.publishSpinOutcomePresented));
};
gameController.GameController.prototype.showWinLinesOnAutoPlay = function() {
	commonTools.PromiseExtension.thenCall(Promise.race([this.betPanelControl.onButtonPressedPromise(betPanelApi.EButton.SPIN),this.betPanelControl.onButtonPressedPromise(betPanelApi.EButton.AUTO_PLAY_BUTTON_STOP),this.winPresentationFlowControl.showWinAndWait(this.model.outcome,this.model.config.nextAutoSpinOnWinDelay)]),$bind(this,this.publishSpinOutcomePresented));
};
gameController.GameController.prototype.onWinLineCycleFinished = function() {
	if(this.autoplayController.isActiveNotLast()) this.hideWinPresentation(); else this.winPresentationFlowControl.startSecondCycleIfNeeded();
};
gameController.GameController.prototype.showPreAwardCapOutcome = function() {
	this.publishSpinOutcomePresented();
};
gameController.GameController.prototype.showRegularWinPresentatioin = function(onComplete) {
	var _g = this;
	if(!this.model.hasWin()) onComplete(); else if(this.model.isBigWin()) commonTools.PromiseExtension.thenCall(this.showSkipableWinMetter(this.model.outcome),function() {
		onComplete();
		_g.winPresentationFlowControl.showWin(_g.model.outcome);
	}); else {
		commonTools.PromiseExtension.thenCall(this.showSkipableWinMetter(this.model.outcome),onComplete);
		this.winPresentationFlowControl.showWin(this.model.outcome);
	}
};
gameController.GameController.prototype.showSkipableWinMetter = function(outcome) {
	var _g = this;
	var winMeterPromise = this.winMeterController.show(parseFloat(outcome.totalPayout),outcome.bigWin,this.model.isLowWin());
	var skipPromise = this.skipController.show();
	var result = Promise.race([winMeterPromise,skipPromise]);
	result.then(function(data) {
		_g.winMeterController.stop();
		_g.skipController.hide(true);
	});
	return result;
};
gameController.GameController.prototype.updateWinImedialtly = function(win) {
	this.winMeterController.showImmediately(win.asFloat());
};
gameController.GameController.prototype.showScatterWins = function() {
	var _g = this;
	var outcome = gameController.OutcomeHelper.getOnlyScatterWin(this.model.outcome,this.model.scatterSymbolId);
	this.updateWinImedialtly(this.model.getScatterPayout(this.model.scatterSymbolId));
	commonTools.PromiseExtension.thenCall(this.winPresentationFlowControl.expandWildsIfNeeded(),function() {
		_g.winPresentationFlowControl.showWin(outcome).then(function(data) {
			_g.dispatchEvent(gameController.StateMachineDef.FS_ENTRY_SHOWN);
		});
	});
};
gameController.GameController.prototype.startFSIntroAnim = function() {
	var _g = this;
	this.updatePromoSpinsCounter();
	this.hidePopup();
	this.endAutoplay();
	this.freeSpinWinCounter.setTargetValue(0);
	this.popupsPort.showFreeSpinIntro(this.model.spinOutcome.freeSpin.total);
 _hcmn_.haxe_Timer.delay(function() {
		_g.hidePopup();
		_g.switchToFreeSpins();
		_g.popupsPort.showPressButtonScreen($bind(_g,_g.hideFreeSpinIntro));
	},this.model.config.fs_IntroScreenDuration);
};
gameController.GameController.prototype.endAutoplay = function() {
	if(this.autoplayController.isActiveNotLast()) this.autoplayController.stop();
	this.betPanelControl.setAutoPlayButtonState(betPanelApi.SetAutoPlayButtonState.PLAY_BUTTON_STATE);
};
gameController.GameController.prototype.hideFreeSpinIntro = function() {
	this.hidePopup();
	this.dispatchEvent(gameController.StateMachineDef.FS_INTRO_ENDED);
	gameController.ExternalService.busChanel.publish("gameController:hideFreeSpinIntro",null);
};
gameController.GameController.prototype.prepareFreeSpin = function() {
	this.winMeterControl.clear();
};
gameController.GameController.prototype.switchToFreeSpins = function() {
	var _g = this;
	Promise.resolve(this.waitToWinContrAttach(800)).then(function(data) {
		_g.winMeterController.clear();
		_g.winPresentationFlowControl.hide();
		_g.winPresentationFlowControl.changeWinInterval(_g.model.config.freeSpinsWinLineInterval);
		_g.backgroundControl.show("fsBkg");
		_g.animationPort.updateFreeSpinCounter(_g.model.getCurrentFreeSpin());
		_g.updateFreeSpinWinInstantly(_g.model.getFreeSpinAndScatterWinAsFloat());
		_g.animationPort.show(animationPort.AnimationComponent.FREE_SPIN_PANEL);
		_g.animationPort.showReelFrame(animationPort.BonusSkin.FREE_SPIN);
		_g.animationPort.showReelBackground(animationPort.BonusSkin.FREE_SPIN);
		_g.freeSpinReelControl.setReelPicture([_g.model.getBlockReel()]);
		_g.freeSpinReelControl.setFireballLabels(_g.model.getFireballsValuesForBigReelSpin());
		if(gameController.OutcomeHelper.isFireball(slotModelPluginApi.CustomOutcomeExtension.getCustomData(_g.model.spinOutcome).bigReelSymbolId)) {
			_g.winPresentationFlowControl.playBigSymbolAnimation(gameController.GameModel.BONUS_SYMBOL);
			_g.winPresentationFlowControl.setBigFireballLabel(_g.model.getBigFireballForWinController());
		}
		_g.freeSpinReelControl.show();
		_g.reelsControl.setVisibleReels([1,0,0,0,1]);
		_g.reelsControl.setActiveReels([0,2,4]);
		_g.gameLayoutControl.hideLayers("freeSpins");
		_g.setFreeSpinOutcome();
	});
};
gameController.GameController.prototype.showFreeSpinOutcome = function() {
	this.fsOutcomeShownCallback = $bind(this,this.continueFreeSpins);
	this.showFreeSpinWinPresentation($bind(this,this.onFreeSpinWinsShown));
};
gameController.GameController.prototype.showFreeSpinWinPresentation = function(onComplete) {
	var _g = this;
	if(this.model.hasWin()) {
		gameController.OutcomeHelper.adjustFreeSpinOutcome(this.model.outcome,this.smContext.isRetrigger(),this.model.scatterSymbolId);
		commonTools.PromiseExtension.thenCall(this.winPresentationFlowControl.expandWildsIfNeeded(true),function() {
			_g.freeSpinReelControl.hide();
			commonTools.PromiseExtension.thenCall(Promise.race([_g.betPanelControl.onButtonPressedPromise(betPanelApi.EButton.SPIN),_g.winPresentationFlowControl.showWin(_g.model.outcome)]),onComplete);
			_g.startFreeSpinWinCountUp();
		});
	} else {
		this.onFreeSpinWinCountUpFinished(null);
		commonTools.PromiseExtension.thenCall(Promise.race([this.betPanelControl.onButtonPressedPromise(betPanelApi.EButton.SPIN),commonTools.PromiseExtension.wait(this.model.getDelayForShowFreeSpinOutcome())]),onComplete);
	}
};
gameController.GameController.prototype.onFreeSpinWinsShown = function() {
	this.skipController.hide();
	if(this.fsOutcomeShownCallback != null) {
		this.fsOutcomeShownCallback();
		this.fsOutcomeShownCallback = null;
	}
	this.freeSpinWinCounter.skipToTarget();
};
gameController.GameController.prototype.continueFreeSpins = function() {
	if(this.stateMachine.isInState(gameController.StateMachineDef.FS_OUTCOME)) this.dispatchEvent(gameController.StateMachineDef.FS_OUTCOME_DONE);
};
gameController.GameController.prototype.updateFreeSpinWinInstantly = function(win) {
	this.freeSpinWinCounter.setTargetValue(win);
	this.freeSpinWinCounter.skipToTarget();
	var formatted = gameController.ExternalService.moneyValueProvider.provide("" + win).format(2);
	this.animationPort.updateFreeSpinWin(formatted);
};
gameController.GameController.prototype.startFreeSpinWinCountUp = function() {
	this.skipController.show().then($bind(this,this.onFreeSpinWinCountUpSkipped));
	this.freeSpinWinCounter.countUp(this.model.getFreeSpinAndScatterWinAsFloat(),this.model.config.fs_WinRollupDuration,this.model.config.fs_WinRollupCount);
	gameController.ExternalService.busChanel.publish("gameController:winCountUp_1",null);
};
gameController.GameController.prototype.onFreeSpinWinCountUpSkipped = function(data) {
	this.freeSpinWinCounter.skipToTarget();
};
gameController.GameController.prototype.onFreeSpinWinCountUpFinished = function(value) {
	var _g = this;
	gameController.ExternalService.busChanel.publish("gameController:winCountUpEnd",null);
	if(!this.smContext.isNextFreeSpin() && this.model.hasWin()) this.skipController.show().then(function(data) {
		_g.skipController.hide();
		_g.hideWinPresentation();
		_g.freeSpinReelControl.show();
	}); else if(this.smContext.isNextFreeSpin()) {
		var enableSpin;
		if(this.smContext.isRetrigger()) enableSpin = false; else enableSpin = this.fsOutcomeShownCallback != null;
		this.skipController.hide(enableSpin);
	}
};
gameController.GameController.prototype.showRetriggerScreen = function() {
	this.showRetrigger($bind(this,this.dispatchRetriggerShownAction));
};
gameController.GameController.prototype.showRetrigger = function(callback) {
	var _g = this;
	this.hideWinPresentation();
	this.freeSpinReelControl.show();
	this.skipController.hide();
	var freeSpinsOutcome = this.model.spinOutcome.freeSpin;
	this.popupsPort.showRetrigger(freeSpinsOutcome.total,freeSpinsOutcome.awarded,freeSpinsOutcome.isMaxAwarded);
	this.animationPort.updateFreeSpinCounter(this.model.getCurrentFreeSpin());
 _hcmn_.haxe_Timer.delay(function() {
		_g.hidePopup();
		callback();
	},this.model.config.fs_RetriggerScreenDuration);
};
gameController.GameController.prototype.dispatchRetriggerShownAction = function() {
	var _g = this;
 _hcmn_.haxe_Timer.delay(function() {
		_g.dispatchEvent(gameController.StateMachineDef.RETRIGGER_SHOWN);
	},this.model.config.fs_ShowOutcomeDelay);
};
gameController.GameController.prototype.startFSOutroAnim = function() {
	var _g = this;
	this.hideWinPresentation();
	this.freeSpinReelControl.show();
	this.popupsPort.showFreeSpinOutro(this.model.getFreeSpinAndScatterWinFormatted());
	this.model.isBonusSummary = true;
 _hcmn_.haxe_Timer.delay(function() {
		_g.hidePopup();
		_g.switchToBaseGame();
		_g.dispatchFSOutroEndAction();
	},this.model.config.fs_SummaryDuration);
};
gameController.GameController.prototype.switchToBaseGame = function() {
	this.backgroundControl.show("mainBkg");
	this.gameLayoutControl.unHideLayers();
	this.animationPort.hide(animationPort.AnimationComponent.FREE_SPIN_PANEL);
	this.winPresentationFlowControl.changeWinInterval(this.model.config.defaultWinLineInterval);
	this.reelsControl.setVisibleReels([1,1,1,1,1]);
	this.reelsControl.show();
	this.reelsControl.setActiveReels([0,1,2,3,4]);
	this.freeSpinReelControl.hide();
	this.hideWinAndIdleAnimations();
	this.animationPort.showReelFrame(animationPort.BonusSkin.NONE);
	this.animationPort.showReelBackground(animationPort.BonusSkin.NONE);
	this.setBaseGameOutcome();
	this.winPresentationFlowControl.updateFireballLabels();
	this.winPresentationFlowControl.playIdleSymbolAnimations(this.model.outcome.reelStop.reels);
};
gameController.GameController.prototype.dispatchFSOutroEndAction = function() {
	this.dispatchEvent(gameController.StateMachineDef.FS_OUTRO_END);
};
gameController.GameController.prototype.setBaseGameOutcome = function() {
	this.model.setOutcome(this.model.spinOutcome.baseGame.outcome);
	this.model.resetBonusValues();
	this.reelsControl.setReelPicture(this.model.outcome.reelStop.reels);
};
gameController.GameController.prototype.setFreeSpinOutcome = function() {
	this.model.setOutcome(this.model.spinOutcome.freeSpin.outcome);
	this.reelsControl.setReelPicture(this.model.outcome.reelStop.reels);
};
gameController.GameController.prototype.executeContinueCommand = function() {
	this.logger.info("executeContinueCommand:stage:" + this.model.spinOutcome.stage);
	var delay = this.model.getDelayForExecuteContinueCommand();
	var continueCommandExecuted = this.slotModelPort.getGameCommands().getContinueCommandExecuted();
 _hcmn_.haxe_Timer.delay(function() {
		continueCommandExecuted.publish(null);
	},delay);
};
gameController.GameController.prototype.showWinBeforeBonus = function() {
	var _g = this;
	this.winMeterController.showImmediately(this.model.getFreeSpinAndScatterWinAsFloat());
	commonTools.PromiseExtension.thenCall(this.winPresentationFlowControl.expandWildsIfNeeded(false),function() {
		var bonusOnly = gameController.OutcomeHelper.getAsBonusOutcome(_g.model.outcome,gameController.GameModel.BONUS_SYMBOL);
		_g.winPresentationFlowControl.showWin(bonusOnly).then(function(data) {
			_g.dispatchEvent(gameController.StateMachineDef.CONTINUE);
		});
	});
};
gameController.GameController.prototype.enterBonusGame = function() {
	var _g = this;
	this.hideWinPresentation();
	this.updatePromoSpinsCounter();
	this.endAutoplay();
	this.model.setActiveBonusReelsOnEnter();
	this.reelsControl.hide();
	this.backgroundControl.show("bonusBkg");
	this.bonusReelsControl.show();
	this.updateBonusMusic(this.model.numCollectedFireBalls);
	this.animationPort.showReelFrame(animationPort.BonusSkin.BONUS_FROM_BASE_GAME);
	this.animationPort.showBonusPanels();
	this.animationPort.updateBonusCollectedCounter("" + this.model.numCollectedFireBalls);
	this.animationPort.showBonusPressStart(function() {
		if(_g.smContext.isBaseGame()) _g.publishSpinOutcomePresented(); else _g.dispatchEvent(gameController.StateMachineDef.CONTINUE);
		_g.animationPort.showBonusRespins("" + _g.model.numBonusRespinsLeft);
	});
};
gameController.GameController.prototype.spinBonusReels = function() {
	this.bonusReelsControl.setActiveReels(this.model.activeBonusReels);
	this.bonusReelsControl.setFireballLabels(this.model.getFireballValuesForReelSpin());
	this.bonusReelsControl.startSpin(null);
	this.betPanelControl.setConnectedSpinBtnState(false);
	this.animationPort.showBonusRespins("" + (this.model.numBonusRespinsLeft - 1));
};
gameController.GameController.prototype.publishPickerSelect = function() {
	this.slotModelPort.getStages().getPickerBonusStage().getPickerBonusSelectedArray().publish([]);
};
gameController.GameController.prototype.stopBonusReels = function() {
	var tension;
	if(this.model.activeBonusReels.length == 1) tension = [1]; else tension = null;
	this.bonusReelsControl.setFireballLabels(this.model.getFireballsForStopBonusReels());
	this.bonusReelsControl.stopSpin(this.model.symbolsToReelPicture(this.model.bonusStopSymbols),tension);
	this.model.updateActiveBonusReels();
};
gameController.GameController.prototype.bonusIdle = function() {
	var _g = this;
	this.animationPort.updateBonusCollectedCounter("" + this.model.numCollectedFireBalls);
	this.animationPort.showBonusRespins("" + this.model.numBonusRespinsLeft);
	autoTestSupport.TestSupport.getInstance().onBonusReadyToPick(["1"],autoTestSupport.TestSupport.BONUS_PICK_INSTANCE_ID);
	this.updateBonusMusic(this.model.numCollectedFireBalls);
	commonTools.PromiseExtension.thenCall(Promise.race([this.betPanelControl.onButtonPressedPromise(betPanelApi.EButton.SPIN),commonTools.PromiseExtension.wait(this.model.config.bonusSpinDelay)]),function() {
		_g.betPanelControl.disableButton(betPanelApi.EButton.SPIN);
		_g.dispatchEvent(gameController.StateMachineDef.SPIN_BONUS_REELS);
	});
};
gameController.GameController.prototype.updateBonusMusic = function(totalFireballs) {
	gameController.ExternalService.publish("bonus:setMusic_" + totalFireballs,null);
};
gameController.GameController.prototype.startBonusOutroAnimation = function() {
	var _g = this;
	this.animationPort.updateBonusCollectedCounter("" + this.model.numCollectedFireBalls);
	this.animationPort.showBonusComplete();
 _hcmn_.haxe_Timer.delay(function() {
		_g.animationPort.hideBonusPanels();
		var treasuresBarValues = slotModelPluginApi.TreasuresBarParsedData.getValuesForStake(_g.model.getCurrentBetAsFloat());
		var isBigFireball = _g.smContext.isFreeSpinBonusStage();
		var flyingFireballsData = gameController.OutcomeHelper.getFlyingFireballsData(_g.model.getBonusOutcome(),treasuresBarValues,isBigFireball);
		if(_g.model.isGrandTresure()) {
			_g.startReelsShaking();
			_g.animationPort.showFlyingFireballs(flyingFireballsData,parseFloat(treasuresBarValues[0]),_g.model.getTotalBonusWinAsFloat());
		} else _g.animationPort.showFlyingFireballs(flyingFireballsData,0,_g.model.getTotalBonusWinAsFloat());
		if(isBigFireball) _g.freeSpinReelControl.setFireballLabels(_g.model.getFireballsValuesForBigReelSpin()); else _g.reelsControl.setFireballLabels(_g.model.getFireballValuesForReelSpin());
	},this.model.config.bonusRespinsCompleteDelay);
};
gameController.GameController.prototype.showGrandTreasureInBaseGame = function() {
	var treasuresBarValues = slotModelPluginApi.TreasuresBarParsedData.getValuesForStake(this.model.getCurrentBetAsFloat());
	var flyingFireballsData = gameController.OutcomeHelper.getFlyingFireballsData(this.model.getBonusOutcome(),treasuresBarValues,false);
	this.startReelsShaking();
	var totalWin = this.model.getAccumulatedWinAsFloat();
	this.animationPort.showFlyingFireballs(flyingFireballsData,parseFloat(treasuresBarValues[0]),totalWin);
};
gameController.GameController.prototype.exitGrandTreasureInBaseGame = function() {
	this.animationPort.hideFlyingFireballs();
	this.winPresentationFlowControl.playIdleSymbolAnimations(this.model.outcome.reelStop.reels);
	this.updatePromoSpinsCounter();
};
gameController.GameController.prototype.showWinAfterGrandTreasureInBaseGame = function() {
	this.showWinsAfterBonusGame();
};
gameController.GameController.prototype.onFlyingFireballsAnimationComplete = function(e) {
	var _g = this;
	if(this.smContext.isFreeSpinBonusStage()) this.freeSpinReelControl.setFireballLabels(this.model.getFireballsValuesForBigReelSpin());
 _hcmn_.haxe_Timer.delay(function() {
		_g.dispatchEvent(gameController.StateMachineDef.BONUS_OUTRO_END);
	},4500);
};
gameController.GameController.prototype.exitBonusGame = function() {
	this.hideBonus();
	this.winPresentationFlowControl.playIdleSymbolAnimations(this.model.outcome.reelStop.reels);
	this.showWinsAfterBonusGame();
	this.updatePromoSpinsCounter();
};
gameController.GameController.prototype.exitBonusGameInFreeSpins = function() {
	this.updateFreeSpinWinInstantly(this.model.getFreeSpinAndScatterWinAsFloat());
	this.hideBonus(true);
	this.dispatchEvent(gameController.StateMachineDef.CONTINUE);
};
gameController.GameController.prototype.hideBonus = function(returnToFreeSpin) {
	if(returnToFreeSpin == null) returnToFreeSpin = false;
	this.winPresentationFlowControl.hide();
	this.bonusReelsControl.hide();
	this.backgroundControl.show(returnToFreeSpin?"fsBkg":"mainBkg");
	this.reelsControl.show();
	this.reelsControl.setReelPicture(this.model.outcome.reelStop.reels);
	this.animationPort.showReelFrame(returnToFreeSpin?animationPort.BonusSkin.FREE_SPIN:animationPort.BonusSkin.NONE);
	this.animationPort.hideFlyingFireballs();
};
gameController.GameController.prototype.showWinsAfterBonusGame = function() {
	this.model.updateOutcomeTotalWin();
	if(this.model.hasRegularWins()) {
		this.winPresentationFlowControl.expandWildsIfNeeded(false,true);
		this.winPresentationFlowControl.setStartSecondCycleCallback($bind(this,this.startSecondWinCycleAfterBonus));
	} else {
		this.model.addLineWinForBonus();
		gameController.OutcomeHelper.setScatterWinPayout(this.model.outcome,this.model.scatterSymbolId,this.model.getFreeSpinAndScatterWin());
		gameController.OutcomeHelper.moveFreeSpinWin(this.model.outcome);
	}
	this.showRegularWinPresentatioin($bind(this,this.dispatchContinueAction));
};
gameController.GameController.prototype.startSecondWinCycleAfterBonus = function() {
	this.model.addLineWinForBonus();
	this.winPresentationFlowControl.showWin(this.model.outcome);
};
gameController.GameController.prototype.showFreeSpinWinBeforeBonus = function() {
	var _g = this;
	this.winPresentationFlowControl.showWin(gameController.OutcomeHelper.getAsFreeSpinOutcomeBeforeBonus(this.model.outcome)).then(function(data) {
		_g.dispatchEvent(gameController.StateMachineDef.CONTINUE);
	});
};
gameController.GameController.prototype.enterBonusInFreeSpins = function() {
	var _g = this;
	this.hideWinPresentation();
	this.model.setActiveBonusReelsOnEnter();
	this.reelsControl.hide();
	this.backgroundControl.show("bonusBkg");
	this.bonusReelsControl.show();
	this.updateBonusMusic(this.model.numCollectedFireBalls);
	this.animationPort.showReelFrame(animationPort.BonusSkin.BONUS_FROM_FREE_SPIN);
	this.animationPort.showBonusPanels();
	this.animationPort.updateBonusCollectedCounter("" + this.model.numCollectedFireBalls);
	this.animationPort.showBonusPressStart(function() {
		_g.publishSpinOutcomePresented();
		_g.animationPort.showBonusRespins("" + _g.model.numBonusRespinsLeft);
	});
};
gameController.GameController.prototype.onGameOptionChanged = function(e) {
	this.storage.writeOption(e.getPayload().key,e.getPayload().value);
};
gameController.GameController.prototype.onBalanceUpdate = function(e) {
	var payload = e.getPayload();
	this.setPromoFreeSpins(payload.freespin);
	this.updateBalanceOnPanel(payload.balance);
};
gameController.GameController.prototype.setPromoFreeSpins = function(remainingCount) {
	this.promotionalSpinsActive = remainingCount != null;
	this.promotionalSpinsCount = remainingCount;
	if(this.promotionalSpinsActive) {
		this.updatePromoSpinsCounter();
		this.betPanelControl.setBalance(gameController.ExternalService.translationManager.stringLookup("BalanceValueNotAvailable"));
		this.betPanelControl.disableButton(betPanelApi.EButton.TOTAL_BET);
	} else this.animationPort.hide(animationPort.AnimationComponent.PROMOBANNER_HOLDER);
};
gameController.GameController.prototype.updateBalanceOnPanel = function(value) {
	if(!this.promotionalSpinsActive) this.betPanelControl.setBalance(value);
};
gameController.GameController.prototype.onSlotModelInitGame = function(e) {
	this.logger.info("onSlotModelInitGame");
	this.model.setSlotDefinition(e.getPayload().slotDefinition);
	this.model.setRiskControlSettings(e.getPayload().riskControlSettings);
	this.model.setOutcome(e.getPayload().defaultStake.outcome);
	this.model.rgPresentation = e.getPayload().riskControlSettings.rgPresentation;
	this.reelsControl.setReelPicture(this.model.outcome.reelStop.reels);
	this.applyStakeItemsWithTotalBet(e.getPayload().defaultStake);
	this.betPanelControl.showSpinButton();
	this.dispatchEvent(gameController.StateMachineDef.INIT_ACTION);
};
gameController.GameController.prototype.onPrepareResume = function(e) {
	this.logger.info("onPrepareResume");
	var resumePayload = e.getPayload();
	this.model.rgPresentation = e.getPayload().initializationProperties.riskControlSettings.rgPresentation;
	this.smContext.setValues(resumePayload.spinOutcome);
	this.model.setSlotDefinition(resumePayload.initializationProperties.slotDefinition);
	this.model.setRiskControlSettings(e.getPayload().initializationProperties.riskControlSettings);
	this.model.setSpinOutcome(resumePayload.spinOutcome);
	this.applyStakeItemsWithTotalBet(resumePayload.stake);
	this.reelsControl.setReelPicture(this.model.outcome.reelStop.reels);
	this.dispatchEvent(gameController.StateMachineDef.PREPARE_RESUME);
};
gameController.GameController.prototype.onConfirmSelectedStake = function(e) {
	this.winMeterControl.clear();
	if(!this.isTutorialOnScreen) this.hideWinPresentation();
	this.hidePopup();
	this.applyStakeItemsWithTotalBet(e.getPayload());
	this.winPresentationFlowControl.updateFireballLabels();
	this.reelsControl.setFireballLabels(this.model.getFireballValuesForReelSpin());
};
gameController.GameController.prototype.applyStakeItemsWithTotalBet = function(stake) {
	this.logger.info("applyStakeItemsWithTotalBet");
	this.model.setCurrentStake(stake);
	this.setTreasuresBarValues();
	this.updateDynamicValuesInPaytable();
	this.betPanelControl.setStake(stake);
	this.animationPort.updateFreeSpinTotalBet(gameController.ExternalService.moneyFormatter.format(stake.totalBet));
	this.winPresentationFlowControl.playAnimation(true);
};
gameController.GameController.prototype.setTreasuresBarValues = function() {
	var QUANTITY_OF_TREASURES_BARS = 4;
	var treasuresBarValues = slotModelPluginApi.TreasuresBarParsedData.getValuesForStake(this.model.getCurrentBetAsFloat());
	var listOfTreasuresBarValues = [];
	var _g = 0;
	while(_g < QUANTITY_OF_TREASURES_BARS) {
		var i = _g++;
		listOfTreasuresBarValues[i] = gameController.ExternalService.moneyFormatter.format(treasuresBarValues[i]);
	}
	this.animationPort.sendTreasuresBarValues(listOfTreasuresBarValues);
};
gameController.GameController.prototype.updateDynamicValuesInPaytable = function() {
	this.updatePaytableFireballValues();
	this.updateSingleRTPValues();
};
gameController.GameController.prototype.updatePaytableFireballValues = function() {
	var maxFormatted = gameController.OutcomeHelper.getMaxFireballValueFromCurrentMap(this.model.outcome,this.model.getCurrentBet());
	var labelContent = new paytableApi.PaytableLabelContent("page_8",gameController.GameController.PAYTABLE_MAX_FIREBALL_VALUE_ID,maxFormatted);
	this.paytableControl.updateLabelContent(labelContent);
};
gameController.GameController.prototype.updateSingleRTPValues = function() {
	var rtp = this.model.slotDefinition.rtp;
	var minRTP = "";
	if(rtp.singleRTP != null && rtp.singleRTP == true) {
		if(rtp.minSingleRTP == null) throw new Error("minSingleRTP must exist if singleRTP==true");
		minRTP = rtp.minSingleRTP;
		var decimalSeparator = gameController.ExternalService.translationManager.stringLookup("rtpDecimalSeparator");
		if(decimalSeparator != null && decimalSeparator != "rtpDecimalSeparator") minRTP = _hcmn_.StringTools.replace(minRTP,".",decimalSeparator);
		var awardCap = this.model.riskControlSettings.awardCap;
		var formattedAwardCap = this.getFormattedAwardCap(awardCap,true);
		var newLabelContent = "";
		newLabelContent = gameController.ExternalService.translationManager.stringLookup(gameController.GameController.PAYTABLE_7_0_SINGLE_RTP,[minRTP,formattedAwardCap]);
		var labelContent = new paytableApi.PaytableLabelContent(gameController.GameController.PAYTABLE_PAGE_11,gameController.GameController.PAYTABLE_7_0,newLabelContent);
		console.log("[ivana] labelContent " + _hcmn_.Std.string(labelContent));
		this.paytableControl.updateLabelContent(labelContent);
	}
};
gameController.GameController.prototype.getFormattedAwardCap = function(awardCap,showDecimalValueInAwardCap) {
	var moneyFormatter = gameController.ExternalService.moneyFormatter;
	var currencyFormat = moneyFormatter.currencyFormat;
	var result = moneyFormatter.format(awardCap,true,showDecimalValueInAwardCap);
	var indexSeparator = result.lastIndexOf(currencyFormat.decimalSeparator);
	var decimal = _hcmn_.HxOverrides.substr(result,indexSeparator + 1,currencyFormat.decimalPrecision);
	if(_hcmn_.Std.parseInt(decimal) == 0) result = result.split(currencyFormat.decimalSeparator + decimal).join("");
	return result;
};
gameController.GameController.prototype.onSpinCommandAvailable = function(e) {
	var spinAvailable = e.getPayload();
	this.smContext.setSpinAvailable(spinAvailable);
	this.betPanelControl.showSpinButton(spinAvailable && !this.requestReelSpinRequired);
	if(spinAvailable && this.stateMachine.get_currentStateName() != gameController.StateMachineDef.IDLE_STATE) this.dispatchEvent(gameController.StateMachineDef.SPIN_ENABLED);
};
gameController.GameController.prototype.onStakeCommandAvailable = function(e) {
	if(!e.getPayload()) this.betPanelControl.disableButton(betPanelApi.EButton.TOTAL_BET); else if(!this.promotionalSpinsActive) this.betPanelControl.enableButton(betPanelApi.EButton.TOTAL_BET);
};
gameController.GameController.prototype.onModelSpinStart = function(e) {
	this.model.setStartSpinPayload(e.getPayload());
	this.betPanelControl.setConnectedSpinBtnState(true);
	this.dispatchEvent(gameController.StateMachineDef.START_REEL_SPIN);
};
gameController.GameController.prototype.onSpinOutcome = function(e) {
	this.model.setSpinOutcome(e.getPayload());
	this.smContext.setValues(e.getPayload());
	this.betPanelControl.setConnectedSpinBtnState();
	if(!this.isWaitingToStartReels) this.updateFireballsOnSpinOutcome(); else this.onReelsStartedCallback = $bind(this,this.updateFireballsOnSpinOutcome);
	this.smContext.setGrandTreasure(this.model.isGrandTresure());
	this.updatePaytableFireballValues();
};
gameController.GameController.prototype.updateFireballsOnSpinOutcome = function() {
	this.winPresentationFlowControl.updateFireballLabels(this.smContext.isBonusStage() || this.smContext.isFreeSpinBonusStage());
	this.winPresentationFlowControl.setBigFireballLabel(this.model.getBigFireballForWinController());
};
gameController.GameController.prototype.onSelectPickerBonus = function(e) {
	this.dispatchEvent(gameController.StateMachineDef.CONTINUE);
};
gameController.GameController.prototype.onModelSpinStop = function(e) {
	if(this.stateMachine.isInState(gameController.StateMachineDef.SPINNING_STATE)) this.dispatchEvent(gameController.StateMachineDef.STOP_REEL_SPIN); else this.stopSpinRecieved = true;
};
gameController.GameController.prototype.onAbortSpin = function(e) {
	this.model.setAbortSpinPayload(e.getPayload());
	if(this.stateMachine.isInState(gameController.StateMachineDef.SPINNING_STATE) || this.stateMachine.isInState(gameController.StateMachineDef.BONUS_SPINNING_STATE)) this.dispatchEvent(gameController.StateMachineDef.ABORT_SPIN);
};
gameController.GameController.prototype.abortBonusSpin = function() {
	this.bonusReelsControl.setReelPicture(this.model.getBonusReelPictureOnAbortSpin());
	this.betPanelControl.setConnectedSpinBtnState(true);
	this.betPanelControl.disableButton(betPanelApi.EButton.TOTAL_BET);
	this.publishSpinAborted();
};
gameController.GameController.prototype.onSpinOutcomePresent = function(e) {
	this.dispatchEvent(gameController.StateMachineDef.PRESENT_SPIN_OUTCOME);
};
gameController.GameController.prototype.onPresentResult = function(e) {
	this.model.resultPayload = e.getPayload();
	this.dispatchEvent(gameController.StateMachineDef.PRESENT_RESULT);
};
gameController.GameController.prototype.onContinueCommandAvailable = function(e) {
	if(e.getPayload()) this.dispatchEvent(gameController.StateMachineDef.CONTINUE_ENABLED);
};
gameController.GameController.prototype.onPaytableCommandAvailable = function(e) {
	this.betPanelControl.enableButton(betPanelApi.EButton.PAYTABLE,e.getPayload());
};
gameController.GameController.prototype.onHelpPaytable = function(e) {
};
gameController.GameController.prototype.onOpenPaytable = function(e) {
	this.logger.info("onOpenPaytable");
	this.hidePopup();
	if(this.paytableOpened) {
		this.onPaytableClose();
		return;
	}
	this.paytableOpened = true;
	this.paytableControl.show();
};
gameController.GameController.prototype.showOrSkipTutorial = function() {
	var _g = this;
	this.storage.writeOptionIfNotExists(gameController.GameController.SKIP_TUTORIAL_OPTION,"false");
	var skipTutorial = this.storage.readOption(gameController.GameController.SKIP_TUTORIAL_OPTION,"false");
	gameController.ExternalService.publish("skippingTutorial:" + skipTutorial);
	gameController.ExternalService.publish("testable:testcomponent:tutorialConfirmed",skipTutorial);
	if(skipTutorial == "false") {
		this.winPresentationFlowControl.updateFireballLabels();
		this.tutorialPort.show();
		this.isTutorialOnScreen = true;
	 _hcmn_.haxe_Timer.delay(function() {
			_g.gameLayoutControl.hideLayers("tutorial");
		},30);
	} else _hcmn_.haxe_Timer.delay(function() {
		_g.winPresentationFlowControl.updateFireballLabels();
		_g.betPanelControl.showSpinButton();
		_g.winPresentationFlowControl.playIdleSymbolAnimations(_g.model.outcome.reelStop.reels);
		_g.tutorialPort.hide();
	},0);
};
gameController.GameController.prototype.onTutorialClose = function() {
	this.tutorialPort.hide();
	this.gameLayoutControl.unHideLayers();
	this.isTutorialOnScreen = false;
	this.reelsControl.setReelPicture(this.model.outcome.reelStop.reels);
	this.winPresentationFlowControl.playIdleSymbolAnimations(this.model.outcome.reelStop.reels);
	this.updatePromoSpinsCounter();
};
gameController.GameController.prototype.onTutorialCheckboxChange = function(e) {
	this.storage.writeOption(gameController.GameController.SKIP_TUTORIAL_OPTION,"" + _hcmn_.Std.string(e.getPayload()));
};
gameController.GameController.prototype.onBetPanelButtonPressed = function(e) {
	this.hidePopup();
	var button = e.getPayload();
	switch(button[1]) {
	case 1:
		this.onSpinPressed();
		break;
	case 5:
		this.slotModelPort.getGameCommands().getPaytableCommandExecuted().publish(null);
		break;
	case 9:
		this.slotModelPort.getGameContext().getGameOptionChangedFromGf().publish(new slotModelApi.Pair("sound","1"));
		break;
	case 10:
		this.slotModelPort.getGameContext().getGameOptionChangedFromGf().publish(new slotModelApi.Pair("sound","0"));
		break;
	case 13:
		this.autoplayController.onOpenAutoSpinSettings();
		break;
	case 14:
		this.autoplayController.stop();
		break;
	default:
		this.logger.info("onBetPanelButtonPressed not handled for: " + _hcmn_.Std.string(button));
	}
};
gameController.GameController.prototype.onSpinPressed = function() {
	this.betPanelControl.showSpinButton(false);
	var isBonus = this.stateMachine.isInState(gameController.StateMachineDef.BONUS_IDLE_STATE);
	if(!this.autoplayController.isActive() && !this.smContext.isNextFreeSpin() && !isBonus) {
		this.betPanelControl.disableButton(betPanelApi.EButton.AUTO_PLAY_BUTTON);
		this.requestReelSpin();
	}
};
gameController.GameController.prototype.onBetPanelStakeChanged = function(e) {
	this.slotModelPort.getGameCommands().getStakeCommandExecuted().publish(e.getPayload());
	var buttonClickedEvent = this.model.getBetPanelTopicForNewStakeItems(e.getPayload());
	gameController.ExternalService.publish(buttonClickedEvent);
};
gameController.GameController.prototype.onPaytableClose = function(e) {
	if(this.stateMachine.isInState(gameController.StateMachineDef.IDLE_STATE)) this.betPanelControl.showSpinButton();
	this.forcePaytableClose();
};
gameController.GameController.prototype.forcePaytableClose = function() {
	this.logger.info("forcePaytableClose");
	this.paytableControl.hide();
	this.reelsControl.show();
	if(this.paytableOpened) {
	}
	this.paytableOpened = false;
};
gameController.GameController.prototype.onReelOutcomeExit = function(e) {
	this.logger.info("onReelOutcomeExit");
	if(e.getPayload() == 0) this.dispatchEvent(gameController.StateMachineDef.SPIN_STARTING_ENDED);
	if(e.getPayload() == this.model.reelsNum - 1) {
		this.isWaitingToStartReels = false;
		this.onReelsStartedCallback();
		this.onReelsStartedCallback = function() {
		};
	}
};
gameController.GameController.prototype.changeOnlyFBValForWhenItStop = function() {
	var winFBSymbolsVal = this.model.getFireballsForReelsFB();
	var prevfireBallValForReel = this.fbOnReelsWhenStart;
	var _g1 = 0;
	var _g = winFBSymbolsVal.length;
	while(_g1 < _g) {
		var i = _g1++;
		var fbId = winFBSymbolsVal[i].id;
		var val = winFBSymbolsVal[i].value;
		var type = winFBSymbolsVal[i].type;
		if((_hcmn_.__map_reserved[fbId] != null?prevfireBallValForReel.getReserved(fbId):prevfireBallValForReel.h[fbId]).value != val || (_hcmn_.__map_reserved[fbId] != null?prevfireBallValForReel.getReserved(fbId):prevfireBallValForReel.h[fbId]).type != type) {
			(_hcmn_.__map_reserved[fbId] != null?prevfireBallValForReel.getReserved(fbId):prevfireBallValForReel.h[fbId]).value = val;
			(_hcmn_.__map_reserved[fbId] != null?prevfireBallValForReel.getReserved(fbId):prevfireBallValForReel.h[fbId]).type = type;
		}
	}
	this.reelsControl.setFireballLabels(prevfireBallValForReel);
};
gameController.GameController.prototype.onReelStoppingStarted = function(e) {
	this.logger.info("onReelStoppingStarted");
	if(this.model.getFireballsForWinController().length > 0) this.changeOnlyFBValForWhenItStop();
	this.freeSpinReelControl.setFireballLabels(this.model.getFireballsValuesForBigReelSpin());
};
gameController.GameController.prototype.onReelStopped = function(e) {
	this.logger.info("onReelStopped " + e.getPayload());
	var stopSound = this.model.getReelStopSound(e.getPayload());
	if(this.model.getFireballsForWinController().length > 0 && e.getPayload() == 4) this.reelsControl.setFireballLabels(this.model.getFireballValuesForReelSpin()); else if(this.model.getFireballsForWinController().length == 0 && e.getPayload() == 4) this.reelsControl.setFireballLabels(this.model.getNextFireballValuesForReelSpin());
	gameController.ExternalService.busChanel.publish("gameController:ReelStopSound","stopReel" + stopSound);
};
gameController.GameController.prototype.onSpinStopped = function(e) {
	this.logger.info("GAME CONTROLLER onSpinStopped");
	if(this.stateMachine.isInState(gameController.StateMachineDef.IDLE_STATE)) return;
	if(this.model.spinOutcome == null || this.model.spinOutcome.stage == "BaseGame") this.winMeterControl.clear();
	if(this.stateMachine.isInState(gameController.StateMachineDef.STOPPING_STATE)) {
		this.slotModelPort.getStages().getSpinStage().getReelSpinFinished().publish(null);
		this.stopAutoSpinsIfPromoSpinsEnded();
	} else this.publishSpinAborted();
};
gameController.GameController.prototype.onBonusSpinStopped = function(e) {
	if(this.stateMachine.isInState(gameController.StateMachineDef.BONUS_STOPPING_STATE)) this.dispatchEvent(gameController.StateMachineDef.SHOW_BONUS_OUTCOME);
};
gameController.GameController.prototype.stopAutoSpinsIfPromoSpinsEnded = function() {
	if(this.promotionalSpinsActive && this.promotionalSpinsCount == 0) this.autoplayController.stop();
};
gameController.GameController.prototype.updatePromoSpinsCounter = function() {
	if(this.promotionalSpinsActive && !this.isTutorialOnScreen && this.smContext.isNextBaseGame()) {
		var translationManager = gameController.ExternalService.translationManager;
		var message = translationManager.stringLookup("PromotionalSpinsLeft",[this.promotionalSpinsCount]);
		this.animationPort.show(animationPort.AnimationComponent.PROMOBANNER_HOLDER);
		this.animationPort.additionalAction(animationPort.AnimationComponent.PROMOBANNER_HOLDER,message);
	} else this.animationPort.hide(animationPort.AnimationComponent.PROMOBANNER_HOLDER);
};
gameController.GameController.prototype.publishSpinAborted = function() {
	this.slotModelPort.getStages().getAbortStage().getSpinAborted().publish(null);
};
gameController.GameController.prototype.initHotKeys = function() {
};
gameController.GameController.prototype.__class__ = gameController.GameController;
components.gamecontroller.imp.GameConfig = function() { };
components.gamecontroller.imp.GameConfig.__name__ = ["components","gamecontroller","imp","GameConfig"];
components.gamecontroller.imp.GameConfig.prototype.gameControllerConfig = null;
components.gamecontroller.imp.GameConfig.prototype.__class__ = components.gamecontroller.imp.GameConfig;
gameController.GameLoadCriteria = { __ename__ : ["gameController","GameLoadCriteria"], __constructs__ : ["ASSEMBLY_STARTED","CONFIG_LOADED","LAYOUT_UPDATED"] };
gameController.GameLoadCriteria.ASSEMBLY_STARTED = ["ASSEMBLY_STARTED",0];
gameController.GameLoadCriteria.ASSEMBLY_STARTED.toString = $estr;
gameController.GameLoadCriteria.ASSEMBLY_STARTED.__enum__ = gameController.GameLoadCriteria;
gameController.GameLoadCriteria.CONFIG_LOADED = ["CONFIG_LOADED",1];
gameController.GameLoadCriteria.CONFIG_LOADED.toString = $estr;
gameController.GameLoadCriteria.CONFIG_LOADED.__enum__ = gameController.GameLoadCriteria;
gameController.GameLoadCriteria.LAYOUT_UPDATED = ["LAYOUT_UPDATED",2];
gameController.GameLoadCriteria.LAYOUT_UPDATED.toString = $estr;
gameController.GameLoadCriteria.LAYOUT_UPDATED.__enum__ = gameController.GameLoadCriteria;
gameController.GameModel = function() {
	this.rgPresentation = false;
	this.activeBonusReels = [];
	this.bonusStopSymbols = [];
	this.moneyValueProvider = gameController.ExternalService.moneyValueProvider;
	this.tensionCollector = new gameController.TensionCollector(this);
};
gameController.GameModel.__name__ = ["gameController","GameModel"];
gameController.GameModel.prototype.scatterSymbolId = null;
gameController.GameModel.prototype.spinOutcome = null;
gameController.GameModel.prototype.outcome = null;
gameController.GameModel.prototype.abortSpinPayload = null;
gameController.GameModel.prototype.startSpinPayload = null;
gameController.GameModel.prototype.tensionReels = null;
gameController.GameModel.prototype.reelStopSounds = null;
gameController.GameModel.prototype.cellsNum = null;
gameController.GameModel.prototype.reelsNum = null;
gameController.GameModel.prototype.stakeState = null;
gameController.GameModel.prototype.config = null;
gameController.GameModel.prototype.slotDefinition = null;
gameController.GameModel.prototype.riskControlSettings = null;
gameController.GameModel.prototype.denomination = null;
gameController.GameModel.prototype.resultPayload = null;
gameController.GameModel.prototype.bonusReelPicture = null;
gameController.GameModel.prototype.bonusStopSymbols = null;
gameController.GameModel.prototype.activeBonusReels = null;
gameController.GameModel.prototype.numBonusRespinsLeft = null;
gameController.GameModel.prototype.numCollectedFireBalls = null;
gameController.GameModel.prototype.moneyValueProvider = null;
gameController.GameModel.prototype.tensionCollector = null;
gameController.GameModel.prototype.isBonusSummary = null;
gameController.GameModel.prototype.totalBet = null;
gameController.GameModel.prototype.rgPresentation = null;
gameController.GameModel.prototype.setRiskControlSettings = function(riskControlSettings) {
	this.riskControlSettings = riskControlSettings;
	this.denomination = commonTools.FloatUtil.fixedFloat(parseFloat(riskControlSettings.denomination),2);
};
gameController.GameModel.prototype.setSlotDefinition = function(slotDefinition) {
	this.slotDefinition = slotDefinition;
	var symbols = this.slotDefinition.symbols;
	var getSymbolId = function(s) {
		return s.id;
	};
	this.scatterSymbolId = symbols.filter(function(s1) {
		return s1.isScatter;
	}).map(getSymbolId)[0];
	this.reelsNum = slotDefinition.reelPictureSize.reelCount;
	this.cellsNum = slotDefinition.reelPictureSize.reelLength;
	this.resetTensions();
};
gameController.GameModel.prototype.setGameConfig = function(config) {
	this.config = config;
};
gameController.GameModel.prototype.setSpinOutcome = function(spinOutcome) {
	this.resultPayload = null;
	this.spinOutcome = spinOutcome;
	if(spinOutcome.stage == "FreeSpin" || spinOutcome.stage == "FSCashEruptionBonus") this.setOutcome(this.spinOutcome.freeSpin.outcome); else this.setOutcome(this.spinOutcome.baseGame.outcome);
	this.resetBonusValues();
	if(commonTools.StringUtils.isContains(spinOutcome.stage,"CashEruption")) this.setBonusOutcome();
};
gameController.GameModel.prototype.resetBonusValues = function() {
	this.bonusReelPicture = this.outcome.reelStop.reels;
	this.numBonusRespinsLeft = 3;
	this.numCollectedFireBalls = this.countFireballsOnReels();
};
gameController.GameModel.prototype.getBlockReel = function() {
	var blockSymbol = slotModelPluginApi.CustomOutcomeExtension.getCustomData(this.spinOutcome).bigReelSymbolId;
	return ["",blockSymbol,""];
};
gameController.GameModel.prototype.setOutcome = function(outcome) {
	this.outcome = outcome;
	gameController.OutcomeHelper.sortWinLines(this.outcome);
	gameController.OutcomeHelper.adjustPatternWin(this.outcome);
	this.tensionCollector.collect();
};
gameController.GameModel.prototype.isGrandTresure = function() {
	return this.numCollectedFireBalls == 15;
};
gameController.GameModel.prototype.resetTensions = function() {
	var _g = [];
	var _g2 = 0;
	var _g1 = this.reelsNum;
	while(_g2 < _g1) {
		var _ = _g2++;
		_g.push(0);
	}
	this.tensionReels = _g;
	var _g11 = [];
	var _g3 = 0;
	var _g21 = this.reelsNum;
	while(_g3 < _g21) {
		var i = _g3++;
		_g11.push("" + i);
	}
	this.reelStopSounds = _g11;
};
gameController.GameModel.prototype.getReelStopSound = function(reelId) {
	if(reelId < 0 || reelId >= this.reelsNum) return "";
	return this.reelStopSounds[reelId];
};
gameController.GameModel.prototype.setCurrentStake = function(stakeState) {
	this.stakeState = stakeState;
	this.totalBet = stakeState.totalBet;
};
gameController.GameModel.prototype.setAbortSpinPayload = function(asp) {
	this.abortSpinPayload = asp;
};
gameController.GameModel.prototype.setStartSpinPayload = function(ssp) {
	var _g1 = 0;
	var _g = this.reelsNum;
	while(_g1 < _g) {
		var i = _g1++;
		if(ssp[i] == null) ssp[i] = 0; else ssp[i] = ssp[i];
	}
	this.startSpinPayload = ssp;
};
gameController.GameModel.prototype.hasWin = function() {
	return this.hasWinInOutcome(this.outcome);
};
gameController.GameModel.prototype.hasFreeSpinWin = function() {
	return this.getFreeSpinRegularWin().isNotZero();
};
gameController.GameModel.prototype.getFreeSpinRegularWin = function() {
	return this.moneyValueProvider.provide(this.spinOutcome.freeSpin.outcome.totalPayout);
};
gameController.GameModel.prototype.getDelayForExecuteContinueCommand = function() {
	if(this.spinOutcome.stage == "BaseGame" || this.abortSpinPayload != null) return this.config.fs_FirstSpinDelay;
	return 0;
};
gameController.GameModel.prototype.getDelayForShowFreeSpinOutcome = function() {
	if(this.isLastFreeSpin()) return this.config.fs_ShowOutcomeDelay;
	if(this.getFreeSpinRegularWin().isNotZero()) return 0;
	return this.config.fs_ShowOutcomeDelay;
};
gameController.GameModel.prototype.hasWinInOutcome = function(outcome) {
	if(outcome == null) outcome = this.outcome; else outcome = outcome;
	var hasWinLines = outcome.lineWins != null && outcome.lineWins.length > 0;
	var hasBonusWins = outcome.bonusWins != null && outcome.bonusWins.length > 0;
	var hasScatters = outcome.scatterWins != null && outcome.scatterWins.length > 0;
	return hasWinLines || hasBonusWins || hasScatters;
};
gameController.GameModel.prototype.getOutcomePayout = function() {
	return this.moneyValueProvider.provide(this.outcome.totalPayout);
};
gameController.GameModel.prototype.getAccumulatedWinAsFloat = function() {
	return this.moneyValueProvider.provide(this.spinOutcome.acumulatedPayout).asFixedFloat(2);
};
gameController.GameModel.prototype.getScatterPayout = function(symbol) {
	var scatterWin = _hcmn_.Lambda.find(this.outcome.scatterWins,function(win) {
		return win.winningSymbol == symbol;
	});
	return this.moneyValueProvider.provide(scatterWin.payout);
};
gameController.GameModel.prototype.getEmptyMatrix = function(defaultValue) {
	var visibility;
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
	visibility = _g;
	return visibility;
};
gameController.GameModel.prototype.getCurrentFreeSpin = function() {
	return this.formatCounter(this.getCurrentFreeSpinNumber(),this.getTotalFreeSpins());
};
gameController.GameModel.prototype.getNextFreeSpin = function() {
	return this.formatCounter(_hcmn_.Std["int"](_hcmn_.Math.min(this.getCurrentFreeSpinNumber() + 1,this.getTotalFreeSpins())),this.getTotalFreeSpins());
};
gameController.GameModel.prototype.getCurrentFreeSpinNumber = function() {
	if(this.hasFreeSpinOutcome()) return this.spinOutcome.freeSpin.current; else return 0;
};
gameController.GameModel.prototype.getTotalFreeSpins = function() {
	if(this.hasFreeSpinOutcome()) return this.spinOutcome.freeSpin.total; else return 0;
};
gameController.GameModel.prototype.hasFreeSpinOutcome = function() {
	return this.spinOutcome != null && this.spinOutcome.freeSpin != null;
};
gameController.GameModel.prototype.isLastFreeSpin = function() {
	var currentNr = this.getCurrentFreeSpinNumber();
	return currentNr > 0 && currentNr == this.getTotalFreeSpins();
};
gameController.GameModel.prototype.getFreeSpinAndScatterWin = function() {
	return "" + commonTools.FloatUtil.fixedFloat(this.getFreeSpinAndScatterWinAsFloat(),2);
};
gameController.GameModel.prototype.getFreeSpinAndScatterWinAsFloat = function() {
	return slotModelPluginApi.CustomOutcomeExtension.getCustomData(this.spinOutcome).scatterAndFreeSpinWin;
};
gameController.GameModel.prototype.getFreeSpinAndScatterWinFormatted = function() {
	return this.moneyValueProvider.provide(this.getFreeSpinAndScatterWin()).format(2);
};
gameController.GameModel.prototype.formatCounter = function(current,total) {
	return "" + current + "/" + total;
};
gameController.GameModel.prototype.getBetPanelTopicForNewStakeItems = function(stakeItems) {
	if(this.stakeState == null) return gameController.GameModel.BET_UNDEF_TOPIC;
	var newBet = parseFloat(stakeItems.betPerLine);
	var prevBet = parseFloat(this.stakeState.stakeItems.betPerLine);
	var prevLines = this.stakeState.stakeItems.lineCount;
	if(newBet != prevBet) return this.betPerLineChangeDirection(prevBet,newBet); else if(stakeItems.lineCount != prevLines) return this.numberOfLinesChangeDirection(prevLines,stakeItems.lineCount); else return gameController.GameModel.BET_UNDEF_TOPIC;
};
gameController.GameModel.prototype.betPerLineChangeDirection = function(prevBet,newBet) {
	if(newBet > prevBet) if(this.isMaxBetPerLine(newBet)) return gameController.GameModel.BET_MAX_TOPIC; else return gameController.GameModel.BET_UP_TOPIC;
	return gameController.GameModel.BET_DOWN_TOPIC;
};
gameController.GameModel.prototype.numberOfLinesChangeDirection = function(prevLines,newLines) {
	if(newLines > prevLines) return gameController.GameModel.BET_UP_TOPIC;
	return gameController.GameModel.BET_DOWN_TOPIC;
};
gameController.GameModel.prototype.isMaxBetPerLine = function(bet) {
	var lastBet = _hcmn_.Std.parseFloat(this.getLastValue(this.stakeState.totalBetsForSelectedLines));
	return bet == lastBet;
};
gameController.GameModel.prototype.getLastValue = function(arr) {
	var lastPair = arr[arr.length - 1];
	return lastPair.value;
};
gameController.GameModel.prototype.isBigWin = function() {
	return this.isWinGroupAtLeast(2);
};
gameController.GameModel.prototype.isWinGroupAtLeast = function(groupId) {
	if(this.resultPayload != null && this.resultPayload.bigWin.winGroup >= groupId) return true;
	return this.outcome != null && this.outcome.bigWin != null && this.outcome.bigWin.winGroup >= groupId;
};
gameController.GameModel.prototype.updateOutcomeTotalWin = function() {
	if(this.resultPayload != null) gameController.OutcomeHelper.addResult(this.outcome,this.resultPayload.totalWin,this.resultPayload.bigWin);
};
gameController.GameModel.prototype.isExpandingWild = function(isFreeSpin) {
	if(isFreeSpin == null) isFreeSpin = false;
	if(this.outcome.reelStopAdditional == null) return false;
	var _g1 = 0;
	var _g = this.reelsNum;
	while(_g1 < _g) {
		var i = _g1++;
		var underTheBigSymbol = isFreeSpin && this.isUnderTheBigSymbol(i);
		if(!underTheBigSymbol && this.hasOnlyWilds(this.outcome.reelStopAdditional.reels[i])) return true;
	}
	return false;
};
gameController.GameModel.prototype.haveExpandingWildsOnReels = function() {
	var haveWilds = false;
	var _g1 = 0;
	var _g = this.reelsNum;
	while(_g1 < _g) {
		var i = _g1++;
		if(this.hasOnlyWilds(this.outcome.reelStopAdditional.reels[i])) haveWilds = true;
	}
	return haveWilds;
};
gameController.GameModel.prototype.hasOnlyWilds = function(reel) {
	var _g1 = 0;
	var _g = this.cellsNum;
	while(_g1 < _g) {
		var cell = _g1++;
		if(!this.isWildSymbol(reel[cell])) return false;
	}
	return true;
};
gameController.GameModel.prototype.isUnderTheBigSymbol = function(reel) {
	return _hcmn_.HxOverrides.indexOf(gameController.GameModel.REELS_UNDER_THE_BIG_SYMBOL,reel,0) >= 0;
};
gameController.GameModel.prototype.isWildSymbol = function(id) {
	return id.indexOf("w") == 0;
};
gameController.GameModel.prototype.getWildsToExpand = function(isFreeSpin) {
	if(isFreeSpin == null) isFreeSpin = false;
	var result = [];
	var symbolsBefore = this.outcome.reelStop.reels;
	var symbolsAfter = this.outcome.reelStopAdditional.reels;
	var _g1 = 0;
	var _g = this.reelsNum;
	while(_g1 < _g) {
		var reel = _g1++;
		var wildsOfTheReel;
		var _g2 = [];
		var _g4 = 0;
		var _g3 = this.cellsNum;
		while(_g4 < _g3) {
			var i = _g4++;
			_g2.push(0);
		}
		wildsOfTheReel = _g2;
		var underTheBigSymbol = isFreeSpin && this.isUnderTheBigSymbol(reel);
		if(!underTheBigSymbol && this.hasOnlyWilds(symbolsAfter[reel])) {
			var positionBefore = this.getPositionOfWildOnReel(symbolsBefore[reel]);
			wildsOfTheReel[positionBefore] = 1;
		}
		result.push(wildsOfTheReel);
	}
	return result;
};
gameController.GameModel.prototype.getPositionOfWildOnReel = function(reel) {
	var _g1 = 0;
	var _g = this.cellsNum;
	while(_g1 < _g) {
		var cell = _g1++;
		if(this.isWildSymbol(reel[cell])) return cell;
	}
	return -1;
};
gameController.GameModel.prototype.getReelVisibilityWithWilds = function() {
	var result = this.getEmptyMatrix(0);
	if(!this.isExpandingWild()) return result;
	var _g1 = 0;
	var _g = this.reelsNum;
	while(_g1 < _g) {
		var reel = _g1++;
		if(this.hasOnlyWilds(this.outcome.reelStopAdditional.reels[reel])) {
			var _g2 = [];
			var _g4 = 0;
			var _g3 = this.cellsNum;
			while(_g4 < _g3) {
				var j = _g4++;
				_g2.push(1);
			}
			result[reel] = _g2;
		}
	}
	return result;
};
gameController.GameModel.prototype.getCurrentBetAsFloat = function() {
	var betPerLine = parseFloat(this.stakeState.stakeItems.betPerLine);
	return commonTools.FloatUtil.fixedFloat(commonTools.FloatUtil.correctDivision(betPerLine,this.denomination),2);
};
gameController.GameModel.prototype.getCurrentBet = function() {
	return "" + this.getCurrentBetAsFloat();
};
gameController.GameModel.prototype.isFireBallPosition = function(reel,cell) {
	if(this.outcome == null || this.outcome.reelStop == null) return false;
	return gameController.OutcomeHelper.isFireball(this.outcome.reelStop.reels[reel][cell]);
};
gameController.GameModel.prototype.setBonusOutcome = function() {
	this.bonusStopSymbols = [];
	this.numCollectedFireBalls = 0;
	var activeReelInfo = slotModelPluginApi.CustomOutcomeExtension.getCustomData(this.spinOutcome).bonusOutcome.activeReelCells;
	this.bonusReelPicture = slotModelPluginApi.CustomOutcomeExtension.getCustomData(this.spinOutcome).bonusOutcome.reelPicture;
	var _g1 = 0;
	var _g = this.reelsNum;
	while(_g1 < _g) {
		var i = _g1++;
		var _g3 = 0;
		var _g2 = this.cellsNum;
		while(_g3 < _g2) {
			var j = _g3++;
			if(activeReelInfo[i][j] != 0) this.bonusStopSymbols.push(this.bonusReelPicture[i][j]);
			if(activeReelInfo[i][j] != 2) this.numCollectedFireBalls++;
		}
	}
	this.numBonusRespinsLeft = slotModelPluginApi.CustomOutcomeExtension.getCustomData(this.spinOutcome).bonusOutcome.respinsLeft;
};
gameController.GameModel.prototype.getBonusOutcome = function() {
	return slotModelPluginApi.CustomOutcomeExtension.getCustomData(this.spinOutcome).bonusOutcome;
};
gameController.GameModel.prototype.getFireballsForWinController = function(isBonus) {
	if(isBonus == null) isBonus = false;
	if(isBonus) return this.getBonusFireballsForWinController(); else {
		var currbet = this.getCurrentBet();
		return gameController.OutcomeHelper.getFireBallLabeles(this.outcome,currbet);
	}
};
gameController.GameModel.prototype.getFireballsForReelsFB = function() {
	var currbet = this.getCurrentBet();
	return gameController.OutcomeHelper.getFireBallLabelesForReels(this.outcome,currbet);
};
gameController.GameModel.prototype.getBonusFireballsForWinController = function() {
	var arr = [];
	this.forAllFireballsInOutcome(function(reel,cell,val) {
		if(val != "-") {
			var valType = gameController.OutcomeHelper.getFireballValueType(val);
			var formatted = gameController.OutcomeHelper.formatFireballValue(val);
			var labelData = { reelId : reel, cellId : cell, value : formatted, type : valType};
			arr.push(labelData);
		}
	});
	return arr;
};
gameController.GameModel.prototype.getFireballsForStopBonusReels = function() {
	var mapForBet = gameController.OutcomeHelper.getFireballValuesForReelSpin(this.outcome,this.getCurrentBet());
	var symbols = slotModelPluginApi.CustomOutcomeExtension.getCustomData(this.spinOutcome).bonusOutcome.reelPicture;
	this.forAllFireballsInOutcome(function(reel,cell,val) {
		if(val != "-") {
			var valType = gameController.OutcomeHelper.getFireballValueType(val);
			var formatted = gameController.OutcomeHelper.formatFireballValue(val);
			mapForBet.set(symbols[reel][cell],{ value : formatted, type : valType});
		}
	});
	return mapForBet;
};
gameController.GameModel.prototype.getFireballsValuesForBigReelSpin = function() {
	return gameController.OutcomeHelper.getFireballValuesForFreeSpin(this.outcome,this.getCurrentBet());
};
gameController.GameModel.prototype.getNextFireballsValuesForBigReelSpin = function() {
	return gameController.OutcomeHelper.getNextFireballValuesForFreeSpin(this.outcome,this.getCurrentBet());
};
gameController.GameModel.prototype.getFireballValuesForReelSpin = function() {
	return gameController.OutcomeHelper.getFireballValuesForReelSpin(this.outcome,this.getCurrentBet());
};
gameController.GameModel.prototype.getNextFireballValuesForReelSpin = function() {
	return gameController.OutcomeHelper.getNextFireballValuesForReelSpin(this.outcome,this.getCurrentBet());
};
gameController.GameModel.prototype.getBigFireballForWinController = function() {
	return gameController.OutcomeHelper.getBigFireballLabel(this.outcome,this.getCurrentBet());
};
gameController.GameModel.prototype.forAllFireballsInOutcome = function(callback) {
	var values = slotModelPluginApi.CustomOutcomeExtension.getCustomData(this.spinOutcome).bonusOutcome.fireBallValues;
	var _g1 = 0;
	var _g = values.length;
	while(_g1 < _g) {
		var i = _g1++;
		var _g3 = 0;
		var _g2 = values[i].length;
		while(_g3 < _g2) {
			var j = _g3++;
			callback(i,j,values[i][j]);
		}
	}
};
gameController.GameModel.prototype.getTotalBonusWin = function() {
	if(this.spinOutcome == null || slotModelPluginApi.CustomOutcomeExtension.getCustomData(this.spinOutcome) == null) return "0";
	return "" + slotModelPluginApi.CustomOutcomeExtension.getCustomData(this.spinOutcome).cashEruptionTotalWin;
};
gameController.GameModel.prototype.getTotalBonusWinAsFloat = function() {
	return this.moneyValueProvider.provide(this.getTotalBonusWin()).asFixedFloat(2);
};
gameController.GameModel.prototype.setActiveBonusReelsOnEnter = function() {
	this.activeBonusReels = [];
	var _g1 = 0;
	var _g = this.reelsNum;
	while(_g1 < _g) {
		var reel = _g1++;
		var _g3 = 0;
		var _g2 = this.cellsNum;
		while(_g3 < _g2) {
			var cell = _g3++;
			if(!this.isFireBallPosition(reel,cell)) this.activeBonusReels.push(reel * this.cellsNum + cell);
		}
	}
};
gameController.GameModel.prototype.updateActiveBonusReels = function() {
	var activeReelInfo = slotModelPluginApi.CustomOutcomeExtension.getCustomData(this.spinOutcome).bonusOutcome.activeReelCells;
	this.activeBonusReels = [];
	var _g1 = 0;
	var _g = this.reelsNum;
	while(_g1 < _g) {
		var reel = _g1++;
		var _g3 = 0;
		var _g2 = this.cellsNum;
		while(_g3 < _g2) {
			var cell = _g3++;
			if(activeReelInfo[reel][cell] == 2) this.activeBonusReels.push(reel * this.cellsNum + cell);
		}
	}
};
gameController.GameModel.prototype.countFireballsOnReels = function() {
	var result = 0;
	var _g1 = 0;
	var _g = this.reelsNum;
	while(_g1 < _g) {
		var reel = _g1++;
		var _g3 = 0;
		var _g2 = this.cellsNum;
		while(_g3 < _g2) {
			var cell = _g3++;
			if(this.isFireBallPosition(reel,cell)) result++;
		}
	}
	return result;
};
gameController.GameModel.prototype.symbolsToReelPicture = function(stopSymbols) {
	return _hcmn_.Lambda.array(_hcmn_.Lambda.map(stopSymbols,function(s) {
		return ["",s,""];
	}));
};
gameController.GameModel.prototype.hasRegularWins = function() {
	return this.outcome.lineWins != null && this.outcome.lineWins.length > 0;
};
gameController.GameModel.prototype.addLineWinForBonus = function() {
	gameController.OutcomeHelper.addLineWinForBonus(this.outcome,gameController.GameModel.BONUS_SYMBOL,this.getTotalBonusWin());
};
gameController.GameModel.prototype.getBonusReelPictureOnAbortSpin = function() {
	var stopSymbols;
	if(commonTools.StringUtils.isContains(this.spinOutcome.stage,"CashEruption")) stopSymbols = this.bonusStopSymbols.filter(function(s) {
		return !gameController.OutcomeHelper.isFireball(s);
	}); else {
		stopSymbols = [];
		var _g1 = 0;
		var _g = this.reelsNum;
		while(_g1 < _g) {
			var i = _g1++;
			var _g3 = 0;
			var _g2 = this.cellsNum;
			while(_g3 < _g2) {
				var j = _g3++;
				var symbol = this.outcome.reelStop.reels[i][j];
				if(!gameController.OutcomeHelper.isFireball(symbol)) stopSymbols.push(symbol);
			}
		}
	}
	return this.symbolsToReelPicture(stopSymbols);
};
gameController.GameModel.prototype.isHighWin = function() {
	if(this.spinOutcome != null) {
		var totalPayout = parseFloat(this.spinOutcome.baseGame.outcome.totalPayout);
		if(this.spinOutcome.stage == "FreeSpin" && this.spinOutcome.nextStage == "BaseGame" && this.isBonusSummary) totalPayout = parseFloat(this.spinOutcome.acumulatedPayout); else if(this.spinOutcome.stage == "FreeSpin" && this.spinOutcome.nextStage == "BaseGame" && !this.isBonusSummary) totalPayout = parseFloat(this.spinOutcome.freeSpin.outcome.totalPayout); else if(this.spinOutcome.stage == "FreeSpin" && this.spinOutcome.nextStage == "FreeSpin") totalPayout = parseFloat(this.spinOutcome.freeSpin.outcome.totalPayout);
		var totalBetValue = parseFloat(this.totalBet);
		if(totalPayout > totalBetValue || totalPayout == 0) return true;
		if(this.spinOutcome.stage == "BaseGame" && this.spinOutcome.nextStage == "CashEruptionBonus") return true;
	}
	return false;
};
gameController.GameModel.prototype.isLowWin = function() {
	var isLowWin = false;
	if(this.rgPresentation) {
		if(!this.isHighWin()) isLowWin = true;
	}
	return isLowWin;
};
gameController.GameModel.prototype.__class__ = gameController.GameModel;
gameController.StateMachineContext = function(dispatcher) {
	stateMachineEngine.SMContext.call(this,dispatcher);
};
gameController.StateMachineContext.__name__ = ["gameController","StateMachineContext"];
gameController.StateMachineContext.__super__ = stateMachineEngine.SMContext;
for(var k in stateMachineEngine.SMContext.prototype ) gameController.StateMachineContext.prototype[k] = stateMachineEngine.SMContext.prototype[k];
gameController.StateMachineContext.prototype.setupContextData = function(game) {
	this.set_contextValues(new _hcmn_.haxe_ds_StringMap());
	var this1 = this.get_contextValues();
	this1.set("Stage","BaseGame");
	var this2 = this.get_contextValues();
	this2.set("retrigger",false);
	var this3 = this.get_contextValues();
	this3.set("NextStage","BaseGame");
	var this4 = this.get_contextValues();
	this4.set("isSkipAvailable",false);
	var this5 = this.get_contextValues();
	this5.set("awardCapExceeded",false);
	var this6 = this.get_contextValues();
	this6.set("spinAvailable",false);
	var this7 = this.get_contextValues();
	this7.set("grandTreasure",false);
	this.set_contextMethods(new _hcmn_.haxe_ds_StringMap());
	var this8 = this.get_contextMethods();
	this8.set("showPreAwardCapOutcome",$bind(game,game.showPreAwardCapOutcome));
	var this9 = this.get_contextMethods();
	this9.set("attachComponents",$bind(game,game.attachComponents));
	var this10 = this.get_contextMethods();
	this10.set("initGame",$bind(game,game.initGame));
	var this11 = this.get_contextMethods();
	this11.set("prepareResume",$bind(game,game.prepareResume));
	var this12 = this.get_contextMethods();
	this12.set("onBaseGameIdle",$bind(game,game.onBaseGameIdle));
	var this13 = this.get_contextMethods();
	this13.set("onRequestReelSpin",$bind(game,game.onRequestReelSpin));
	var this14 = this.get_contextMethods();
	this14.set("updateBaseGameBetPanel",$bind(game,game.updateBaseGameBetPanel));
	var this15 = this.get_contextMethods();
	this15.set("startSpin",$bind(game,game.startSpin));
	var this16 = this.get_contextMethods();
	this16.set("clearAllWins",$bind(game,game.clearAllWins));
	var this17 = this.get_contextMethods();
	this17.set("checkForStopOrAbort",$bind(game,game.checkForStopOrAbort));
	var this18 = this.get_contextMethods();
	this18.set("applyAbortData",$bind(game,game.applyAbortData));
	var this19 = this.get_contextMethods();
	this19.set("stopReels",$bind(game,game.stopReels));
	var this20 = this.get_contextMethods();
	this20.set("showBaseGameOutcome",$bind(game,game.showBaseGameOutcome));
	var this21 = this.get_contextMethods();
	this21.set("showAwardCapScreen",$bind(game,game.showAwardCapScreen));
	var this22 = this.get_contextMethods();
	this22.set("publishResultPresented",$bind(game,game.publishResultPresented));
	var this23 = this.get_contextMethods();
	this23.set("publishSpinOutcomePresented",$bind(game,game.publishSpinOutcomePresented));
	var this24 = this.get_contextMethods();
	this24.set("setBaseGameOutcome",$bind(game,game.setBaseGameOutcome));
	var this25 = this.get_contextMethods();
	this25.set("showScatterWins",$bind(game,game.showScatterWins));
	var this26 = this.get_contextMethods();
	this26.set("startFSIntroAnim",$bind(game,game.startFSIntroAnim));
	var this27 = this.get_contextMethods();
	this27.set("prepareFreeSpin",$bind(game,game.prepareFreeSpin));
	var this28 = this.get_contextMethods();
	this28.set("publishSpinOutcomePresented",$bind(game,game.publishSpinOutcomePresented));
	var this29 = this.get_contextMethods();
	this29.set("executeContinueCommand",$bind(game,game.executeContinueCommand));
	var this30 = this.get_contextMethods();
	this30.set("updateFreeSpinsBetPanel",$bind(game,game.updateFreeSpinsBetPanel));
	var this31 = this.get_contextMethods();
	this31.set("showFreeSpinOutcome",$bind(game,game.showFreeSpinOutcome));
	var this32 = this.get_contextMethods();
	this32.set("showRetriggerScreen",$bind(game,game.showRetriggerScreen));
	var this33 = this.get_contextMethods();
	this33.set("startFSOutroAnim",$bind(game,game.startFSOutroAnim));
	var this34 = this.get_contextMethods();
	this34.set("setBaseGameOutcome",$bind(game,game.setBaseGameOutcome));
	var this35 = this.get_contextMethods();
	this35.set("showFreeSpinSummary",$bind(game,game.showFreeSpinSummary));
	var this36 = this.get_contextMethods();
	this36.set("showWinBeforeBonus",$bind(game,game.showWinBeforeBonus));
	var this37 = this.get_contextMethods();
	this37.set("enterBonusGame",$bind(game,game.enterBonusGame));
	var this38 = this.get_contextMethods();
	this38.set("spinBonusReels",$bind(game,game.spinBonusReels));
	var this39 = this.get_contextMethods();
	this39.set("abortBonusSpin",$bind(game,game.abortBonusSpin));
	var this40 = this.get_contextMethods();
	this40.set("stopBonusReels",$bind(game,game.stopBonusReels));
	var this41 = this.get_contextMethods();
	this41.set("bonusIdle",$bind(game,game.bonusIdle));
	var this42 = this.get_contextMethods();
	this42.set("startBonusOutroAnimation",$bind(game,game.startBonusOutroAnimation));
	var this43 = this.get_contextMethods();
	this43.set("exitBonusGame",$bind(game,game.exitBonusGame));
	var this44 = this.get_contextMethods();
	this44.set("showFreeSpinWinBeforeBonus",$bind(game,game.showFreeSpinWinBeforeBonus));
	var this45 = this.get_contextMethods();
	this45.set("enterBonusInFreeSpins",$bind(game,game.enterBonusInFreeSpins));
	var this46 = this.get_contextMethods();
	this46.set("publishPickerSelect",$bind(game,game.publishPickerSelect));
	var this47 = this.get_contextMethods();
	this47.set("exitBonusGameInFreeSpins",$bind(game,game.exitBonusGameInFreeSpins));
	var this48 = this.get_contextMethods();
	this48.set("showGrandTreasureInBaseGame",$bind(game,game.showGrandTreasureInBaseGame));
	var this49 = this.get_contextMethods();
	this49.set("exitGrandTreasureInBaseGame",$bind(game,game.exitGrandTreasureInBaseGame));
	var this50 = this.get_contextMethods();
	this50.set("showWinAfterGrandTreasureInBaseGame",$bind(game,game.showWinAfterGrandTreasureInBaseGame));
};
gameController.StateMachineContext.prototype.setValues = function(spinOutcome) {
	this.setContextValue("Stage",this.convertStageName(spinOutcome.stage));
	this.setContextValue("NextStage",this.convertStageName(spinOutcome.nextStage));
	this.setContextValue("awardCapExceeded",spinOutcome.awardCapExceeded);
	if(this.isFreeSpin()) this.setContextValue("retrigger",spinOutcome.freeSpin.isIncrementTriggered);
};
gameController.StateMachineContext.prototype.convertStageName = function(name) {
	if(name == "CashEruptionBonus") return "BGCashEruptionBonus";
	return name;
};
gameController.StateMachineContext.prototype.isSpinAvailable = function() {
	var this1 = this.get_contextValues();
	return this1.get("spinAvailable");
};
gameController.StateMachineContext.prototype.setSpinAvailable = function(value) {
	var this1 = this.get_contextValues();
	this1.set("spinAvailable",value);
};
gameController.StateMachineContext.prototype.setAwardCapExceeded = function(value) {
	var this1 = this.get_contextValues();
	this1.set("awardCapExceeded",value);
};
gameController.StateMachineContext.prototype.isAwardCapExceeded = function() {
	var this1 = this.get_contextValues();
	return this1.get("awardCapExceeded");
};
gameController.StateMachineContext.prototype.setGrandTreasure = function(value) {
	var this1 = this.get_contextValues();
	this1.set("grandTreasure",value);
};
gameController.StateMachineContext.prototype.isGrandTreasure = function() {
	var this1 = this.get_contextValues();
	return this1.get("grandTreasure");
};
gameController.StateMachineContext.prototype.isFreeSpinSummary = function() {
	var this1 = this.get_contextValues();
	return this1.get("freeSpinSummary");
};
gameController.StateMachineContext.prototype.isFreeSpin = function() {
	return (function($this) {
		var $r;
		var this1 = $this.get_contextValues();
		$r = this1.get("Stage");
		return $r;
	}(this)) == "FreeSpin";
};
gameController.StateMachineContext.prototype.isNextFreeSpin = function() {
	return (function($this) {
		var $r;
		var this1 = $this.get_contextValues();
		$r = this1.get("NextStage");
		return $r;
	}(this)) == "FreeSpin";
};
gameController.StateMachineContext.prototype.isBaseGame = function() {
	return (function($this) {
		var $r;
		var this1 = $this.get_contextValues();
		$r = this1.get("Stage");
		return $r;
	}(this)) == "BaseGame";
};
gameController.StateMachineContext.prototype.isNextBaseGame = function() {
	return (function($this) {
		var $r;
		var this1 = $this.get_contextValues();
		$r = this1.get("NextStage");
		return $r;
	}(this)) == "BaseGame";
};
gameController.StateMachineContext.prototype.setSkipAvailable = function() {
	var this1 = this.get_contextValues();
	this1.set("isSkipAvailable",true);
};
gameController.StateMachineContext.prototype.setSkipUnAvailable = function() {
	var this1 = this.get_contextValues();
	this1.set("isSkipAvailable",false);
};
gameController.StateMachineContext.prototype.isSkipAvailable = function() {
	return (function($this) {
		var $r;
		var this1 = $this.get_contextValues();
		$r = this1.get("isSkipAvailable");
		return $r;
	}(this)) == true;
};
gameController.StateMachineContext.prototype.isRetrigger = function() {
	var this1 = this.get_contextValues();
	return this1.get("retrigger");
};
gameController.StateMachineContext.prototype.isBonusStage = function() {
	return (function($this) {
		var $r;
		var this1 = $this.get_contextValues();
		$r = this1.get("Stage");
		return $r;
	}(this)) == "BGCashEruptionBonus";
};
gameController.StateMachineContext.prototype.isFreeSpinBonusStage = function() {
	return (function($this) {
		var $r;
		var this1 = $this.get_contextValues();
		$r = this1.get("Stage");
		return $r;
	}(this)) == "FSCashEruptionBonus";
};
gameController.StateMachineContext.prototype.isNextBonusStage = function() {
	return (function($this) {
		var $r;
		var this1 = $this.get_contextValues();
		$r = this1.get("NextStage");
		return $r;
	}(this)) == "BGCashEruptionBonus";
};
gameController.StateMachineContext.prototype.isNextFreeSpinBonusStage = function() {
	return (function($this) {
		var $r;
		var this1 = $this.get_contextValues();
		$r = this1.get("NextStage");
		return $r;
	}(this)) == "FSCashEruptionBonus";
};
gameController.StateMachineContext.prototype.isSameStage = function() {
	return (function($this) {
		var $r;
		var this1 = $this.get_contextValues();
		$r = this1.get("Stage");
		return $r;
	}(this)) == (function($this) {
		var $r;
		var this2 = $this.get_contextValues();
		$r = this2.get("NextStage");
		return $r;
	}(this));
};
gameController.StateMachineContext.prototype.__class__ = gameController.StateMachineContext;
gameController.StateMachineDef = function() { };
gameController.StateMachineDef.__name__ = ["gameController","StateMachineDef"];
gameController.StateMachineDef.prototype.__class__ = gameController.StateMachineDef;
gameController.WinPresentationFlowControl = function(winControllerControl,model) {
	this.winControllerControl = winControllerControl;
	this.model = model;
};
gameController.WinPresentationFlowControl.__name__ = ["gameController","WinPresentationFlowControl"];
gameController.WinPresentationFlowControl.prototype.winControllerControl = null;
gameController.WinPresentationFlowControl.prototype.winControllerConfiguration = null;
gameController.WinPresentationFlowControl.prototype.model = null;
gameController.WinPresentationFlowControl.prototype.winControllerPluginPort = null;
gameController.WinPresentationFlowControl.prototype.onInitPromize = null;
gameController.WinPresentationFlowControl.prototype.secondCycleCallback = null;
gameController.WinPresentationFlowControl.prototype.onInit = function() {
	var _g = this;
	var promise = new Promise(function(resolve,reject) {
		var timeoutId = 0;
		_g.winControllerControl.onReady(function() {
			window.clearTimeout(timeoutId);
			resolve(null);
		});
		timeoutId = window.setTimeout(reject,60000);
	});
	return Promise.all([promise,this.onInitPromize]);
};
gameController.WinPresentationFlowControl.prototype.onWinLineShown = function(callback) {
	return this.winControllerControl.onCurrentWinLineShown(callback);
};
gameController.WinPresentationFlowControl.prototype.onWinCycleFinished = function(callback) {
	return this.winControllerControl.onWinCycleFinished(callback);
};
gameController.WinPresentationFlowControl.prototype.showWinsIfAny = function(outcome,callback) {
	if((outcome.lineWins == null || outcome.lineWins.length == 0) && (outcome.scatterWins == null || outcome.scatterWins.length == 0)) callback(); else this.showWin(outcome).then(function(data) {
		callback();
	});
};
gameController.WinPresentationFlowControl.prototype.init = function() {
	var _g = this;
	this.onInitPromize = this.winControllerControl.requestConfiguration().then(function(data) {
		_g.winControllerConfiguration = data;
	});
};
gameController.WinPresentationFlowControl.prototype.updateFireballLabels = function(isBonusGame) {
	if(isBonusGame == null) isBonusGame = false;
	var labelValues = this.model.getFireballsForWinController(isBonusGame);
	this.winControllerPluginPort.updateFireballLabels(labelValues);
};
gameController.WinPresentationFlowControl.prototype.showWin = function(outcome) {
	var _g = this;
	this.winControllerPluginPort.onStopAnimation().publish(this.model.isLowWin());
	return new Promise(function(resolve,reject) {
		_g.winControllerControl.showWin(gameController.OutcomeHelper.outcomeWithExpandedWilds(outcome)).then(function(d) {
			resolve(true);
		});
	});
};
gameController.WinPresentationFlowControl.prototype.showWinAndWait = function(outcome,delay) {
	var _g = this;
	var showWinPromiseProvider = function() {
		return _g.showWin(outcome);
	};
	return commonTools.PromiseExtension.successivelyFor(Promise,[showWinPromiseProvider,commonTools.PromiseExtension.getAwaiter(delay)],true);
};
gameController.WinPresentationFlowControl.prototype.hide = function() {
	this.secondCycleCallback = null;
	this.hideOnlyWins();
	this.winControllerPluginPort.hideIdleAnimations();
};
gameController.WinPresentationFlowControl.prototype.hideOnlyWins = function() {
	this.secondCycleCallback = null;
	this.winControllerControl.hide();
	this.winControllerPluginPort.onRemoveExpandWildsForShadow().publish(null);
};
gameController.WinPresentationFlowControl.prototype.changeWinInterval = function(winLineInterval) {
	this.winControllerConfiguration.winAnimationRules.winLineInterval = winLineInterval;
	this.winControllerControl.reconfigure();
};
gameController.WinPresentationFlowControl.prototype.expandWildsIfNeeded = function(isFreeSpin,skipIntro) {
	if(skipIntro == null) skipIntro = false;
	if(isFreeSpin == null) isFreeSpin = false;
	var _g = this;
	return new Promise(function(resolve,reject) {
		if(_g.model.isExpandingWild(isFreeSpin)) {
			_g.winControllerPluginPort.onStopAnimation().publish(_g.model.isLowWin());
			_g.expandWilds(_g.model.getWildsToExpand(isFreeSpin),skipIntro).then(resolve);
		} else resolve(null);
	});
};
gameController.WinPresentationFlowControl.prototype.expandWilds = function(path,skipIntro) {
	if(skipIntro == null) skipIntro = false;
	return this.winControllerPluginPort.expandWilds(new winControllerPluginApi.ExpandWildsPayload(path,skipIntro));
};
gameController.WinPresentationFlowControl.prototype.playIdleSymbolAnimations = function(payload) {
	this.winControllerPluginPort.playIdleAnimations(payload);
};
gameController.WinPresentationFlowControl.prototype.playBigSymbolAnimation = function(symbol) {
	this.winControllerPluginPort.onStopAnimation().publish(this.model.isLowWin());
	this.winControllerPluginPort.playBigSymbol(symbol);
};
gameController.WinPresentationFlowControl.prototype.setBigFireballLabel = function(data) {
	this.winControllerPluginPort.setBigFireballLabel(data);
};
gameController.WinPresentationFlowControl.prototype.setStartSecondCycleCallback = function(callback) {
	this.secondCycleCallback = callback;
};
gameController.WinPresentationFlowControl.prototype.startSecondCycleIfNeeded = function() {
	if(this.winControllerControl.isActive() && this.secondCycleCallback != null) this.secondCycleCallback();
	this.secondCycleCallback = null;
};
gameController.WinPresentationFlowControl.prototype.isActive = function() {
	return this.winControllerControl.isActive();
};
gameController.WinPresentationFlowControl.prototype.playAnimation = function(play) {
	this.winControllerPluginPort.onPlayAnimation().publish(play);
};
gameController.WinPresentationFlowControl.prototype.showWinForAwardCapExpandedWilds = function() {
	var outcomeAwdCap = _hcmn_.Reflect.copy(this.model.outcome);
	outcomeAwdCap.lineWins = [];
	this.showWin(outcomeAwdCap);
};
gameController.WinPresentationFlowControl.prototype.__class__ = gameController.WinPresentationFlowControl;
gameController.AutoplayController = function(betPanel,slotmodelPort) {
	this.betPanelControl = betPanel;
	this.slotModelPort = slotmodelPort;
	slotmodelPort.getStages().getIdleStage().getAutoSpinStarted().subscribe($bind(this,this.onAutospinStarted));
	slotmodelPort.getStages().getIdleStage().getAutoSpinsStopped().subscribe($bind(this,this.onAutospinStopped));
	slotmodelPort.getGameCommands().getStartAutoSpinsCommandAvailable().subscribe($bind(this,this.onStartAvailable));
	slotmodelPort.getGameCommands().getStopAutoSpinsCommandAvailable().subscribe($bind(this,this.onStopAvailable));
	this.deactivate();
};
gameController.AutoplayController.__name__ = ["gameController","AutoplayController"];
gameController.AutoplayController.prototype.currentInfo = null;
gameController.AutoplayController.prototype.betPanelControl = null;
gameController.AutoplayController.prototype.slotModelPort = null;
gameController.AutoplayController.prototype.isActive = function() {
	return this.currentInfo != null;
};
gameController.AutoplayController.prototype.isActiveNotLast = function() {
	return this.isActive() && !this.isLastSpin();
};
gameController.AutoplayController.prototype.onOpenAutoSpinSettings = function() {
	this.betPanelControl.disableButton(betPanelApi.EButton.SPIN);
	this.slotModelPort.getGameCommands().getStartAutoSpinsCommandExecuted().publish(new slotModelApi.AutospinCommandPayload());
};
gameController.AutoplayController.prototype.stop = function() {
	if(!this.isActive()) return;
	this.deactivate();
	this.slotModelPort.getGameCommands().getStopAutoSpinsCommandExecuted().publish(null);
	this.betPanelControl.disableButton(betPanelApi.EButton.AUTO_PLAY_BUTTON);
	this.betPanelControl.setAutoPlayButtonState(betPanelApi.SetAutoPlayButtonState.PLAY_BUTTON_STATE);
};
gameController.AutoplayController.prototype.onStopAvailable = function(e) {
	if(e.getPayload()) this.betPanelControl.setAutoPlayButtonState(betPanelApi.SetAutoPlayButtonState.STOP_BUTTON_STATE);
	this.betPanelControl.enableButton(betPanelApi.EButton.AUTO_PLAY_BUTTON,e.getPayload());
};
gameController.AutoplayController.prototype.onStartAvailable = function(e) {
	if(e.getPayload()) this.betPanelControl.setAutoPlayButtonState(betPanelApi.SetAutoPlayButtonState.PLAY_BUTTON_STATE);
	this.betPanelControl.enableButton(betPanelApi.EButton.AUTO_PLAY_BUTTON,e.getPayload());
};
gameController.AutoplayController.prototype.onAutospinStopped = function(e) {
	this.deactivate();
};
gameController.AutoplayController.prototype.onAutospinStarted = function(e) {
	this.currentInfo = e.getPayload();
	if(this.isFirstSpin()) this.betPanelControl.setNumberOffAutoSpinsLeft("" + this.currentInfo.total); else if(this.isLastSpin()) {
		this.betPanelControl.disableButton(betPanelApi.EButton.AUTO_PLAY_BUTTON);
		this.betPanelControl.setAutoPlayButtonState(betPanelApi.SetAutoPlayButtonState.PLAY_BUTTON_STATE);
	} else this.updateCounter();
};
gameController.AutoplayController.prototype.updateCounter = function() {
	if(this.isActiveNotLast()) this.betPanelControl.setNumberOffAutoSpinsLeft("" + (this.currentInfo.total - this.currentInfo.current));
};
gameController.AutoplayController.prototype.deactivate = function() {
	this.currentInfo = null;
};
gameController.AutoplayController.prototype.isLastSpin = function() {
	return this.currentInfo.current == this.currentInfo.total;
};
gameController.AutoplayController.prototype.isFirstSpin = function() {
	return this.isActive() && this.currentInfo.current == 1;
};
gameController.AutoplayController.prototype.__class__ = gameController.AutoplayController;
gameController.SkipController = function(betPanelControl) {
	this.skipListeners = [];
	this.shownListeners = [];
	this.hiddenListeners = [];
	this.betPanelControl = betPanelControl;
};
gameController.SkipController.__name__ = ["gameController","SkipController"];
gameController.SkipController.prototype.betPanelControl = null;
gameController.SkipController.prototype.skipBtnSubscription = null;
gameController.SkipController.prototype.resolveFn = null;
gameController.SkipController.prototype.hiddenListeners = null;
gameController.SkipController.prototype.shownListeners = null;
gameController.SkipController.prototype.skipListeners = null;
gameController.SkipController.prototype.onHidden = function(listener) {
	this.hiddenListeners.push(listener);
};
gameController.SkipController.prototype.onShown = function(listener) {
	this.shownListeners.push(listener);
};
gameController.SkipController.prototype.onSkipped = function(listener) {
	this.skipListeners.push(listener);
};
gameController.SkipController.prototype.show = function() {
	var _g = this;
	var p = new Promise(function(resolve,reject) {
		_g.resolveFn = resolve;
		_g.skipBtnSubscription = _g.betPanelControl.onButtonPressed($bind(_g,_g.onButtonPressed),betPanelApi.EButton.SKIP);
		_g.betPanelControl.showSkipButton();
		commonTools.ArrayUtil.each(_g.shownListeners,$bind(_g,_g.callVoidedListener));
	});
	return p;
};
gameController.SkipController.prototype.callVoidedListener = function(listener) {
	listener();
};
gameController.SkipController.prototype.skipImmediately = function() {
	if(this.resolveFn != null) {
		this.resolveFn(null);
		commonTools.ArrayUtil.each(this.skipListeners,$bind(this,this.callVoidedListener));
		this.resolveFn = null;
	}
};
gameController.SkipController.prototype.hide = function(enableSpin) {
	if(enableSpin == null) enableSpin = false;
	this.betPanelControl.showSpinButton(enableSpin);
	if(this.skipBtnSubscription != null) this.skipBtnSubscription.unsubscribe();
	commonTools.ArrayUtil.each(this.hiddenListeners,$bind(this,this.callVoidedListener));
};
gameController.SkipController.prototype.onButtonPressed = function(e) {
	this.skipImmediately();
};
gameController.SkipController.prototype.__class__ = gameController.SkipController;
gameController.TopicToRequest = function(winMetterControl) {
	this.winMetterControl = winMetterControl;
};
gameController.TopicToRequest.__name__ = ["gameController","TopicToRequest"];
gameController.TopicToRequest.prototype.winMetterControl = null;
gameController.TopicToRequest.prototype.onDisplayWinFinished = null;
gameController.TopicToRequest.prototype.resolve = null;
gameController.TopicToRequest.prototype.beforeResolve = null;
gameController.TopicToRequest.prototype.onBeforeResolve = function(callback) {
	this.beforeResolve = callback;
	return this;
};
gameController.TopicToRequest.prototype.execute = function(payload) {
	var _g = this;
	var p = new Promise(function(resolve,reject) {
		_g.resolve = resolve;
		_g.onDisplayWinFinished = _g.winMetterControl.onDisplayWinFinished($bind(_g,_g.onResponse));
		_g.winMetterControl.displayWin(payload.winAmount,payload.winSegments,payload.instantShow,payload.startingAmount);
	});
	return p;
};
gameController.TopicToRequest.prototype.onResponse = function(e) {
	var payload = e.getPayload();
	this.onDisplayWinFinished.unsubscribe();
	if(this.beforeResolve != null) this.beforeResolve(payload);
	this.resolve(payload);
	this.resolve = null;
};
gameController.TopicToRequest.prototype.__class__ = gameController.TopicToRequest;
gameController.WinMeterController = function(winMeterControl) {
	this.winMeterControl = winMeterControl;
};
gameController.WinMeterController.__name__ = ["gameController","WinMeterController"];
gameController.WinMeterController.prototype.winMeterControl = null;
gameController.WinMeterController.prototype.payload = null;
gameController.WinMeterController.prototype.showWin = function(payload) {
	this.payload = payload;
	var request = new gameController.TopicToRequest(this.winMeterControl);
	return request.execute(payload);
};
gameController.WinMeterController.prototype.show = function(winAmount,bigWin,instant) {
	if(instant == null) instant = false;
	if(instant) gameController.ExternalService.busChanel.publish("instantWin",null); else gameController.ExternalService.busChanel.publish("gameController:winCountUp_" + bigWin.winGroup,null);
	var payload = new winMeterApi.WinMeterPayload(commonTools.FloatUtil.fixedFloat(winAmount,2) + "",bigWin.winSegments,instant);
	return this.showWin(payload);
};
gameController.WinMeterController.prototype.showImmediately = function(winAmount) {
	var payload = new winMeterApi.WinMeterPayload(commonTools.FloatUtil.fixedFloat(winAmount,2) + "",[],true);
	return this.showWin(payload);
};
gameController.WinMeterController.prototype.stop = function() {
	if(this.payload == null) return;
	this.winMeterControl.displayWin(this.payload.winAmount,this.payload.winSegments,true);
};
gameController.WinMeterController.prototype.clear = function() {
	this.payload = null;
	this.winMeterControl.clear();
};
gameController.WinMeterController.prototype.__class__ = gameController.WinMeterController;
gameController.OutcomeHelper = function() { };
gameController.OutcomeHelper.__name__ = ["gameController","OutcomeHelper"];
gameController.OutcomeHelper.getFireBallLabeles = function(outcome,bet) {
	var currentFireBallValues = outcome.customField.currentFireBallValues;
	var arr = [];
	var _g1 = 0;
	var _g = outcome.reelStop.reels.length;
	while(_g1 < _g) {
		var i = _g1++;
		var reel = outcome.reelStop.reels[i];
		var _g3 = 0;
		var _g2 = reel.length;
		while(_g3 < _g2) {
			var j = _g3++;
			var id = reel[j];
			if(gameController.OutcomeHelper.isFireball(id)) {
				var value = gameController.OutcomeHelper.formatFireballValue((function($this) {
					var $r;
					var this1;
					this1 = _hcmn_.__map_reserved[bet] != null?currentFireBallValues.getReserved(bet):currentFireBallValues.h[bet];
					$r = this1.get(id);
					return $r;
				}(this)));
				var labelData = { reelId : i, cellId : j, value : value, type : gameController.OutcomeHelper.getFireballValueType(value)};
				arr.push(labelData);
			}
		}
	}
	return arr;
};
gameController.OutcomeHelper.getFireBallLabelesForReels = function(outcome,bet) {
	var currentFireBallValues = outcome.customField.currentFireBallValues;
	var arr = [];
	var _g1 = 0;
	var _g = outcome.reelStop.reels.length;
	while(_g1 < _g) {
		var i = _g1++;
		var reel = outcome.reelStop.reels[i];
		var _g3 = 0;
		var _g2 = reel.length;
		while(_g3 < _g2) {
			var j = _g3++;
			var id = reel[j];
			if(gameController.OutcomeHelper.isFireball(id)) {
				var value = gameController.OutcomeHelper.formatFireballValue((function($this) {
					var $r;
					var this1;
					this1 = _hcmn_.__map_reserved[bet] != null?currentFireBallValues.getReserved(bet):currentFireBallValues.h[bet];
					$r = this1.get(id);
					return $r;
				}(this)));
				var labelData = { reelId : i, cellId : j, value : value, type : gameController.OutcomeHelper.getFireballValueType(value), id : id};
				arr.push(labelData);
			}
		}
	}
	return arr;
};
gameController.OutcomeHelper.formatFireballValue = function(value) {
	var floatVal = parseFloat(value);
	if(!isNaN(floatVal)) {
		var moneyVal = gameController.ExternalService.moneyFormatter.format(value,false,true);
		var specialSpace = String.fromCharCode(160);
		if(moneyVal.indexOf(specialSpace) != -1) moneyVal = _hcmn_.StringTools.replace(moneyVal,specialSpace,"");
		return moneyVal;
	}
	return value;
};
gameController.OutcomeHelper.getBigFireballLabel = function(outcome,bet) {
	var bigSymbolId = outcome.customField.bigReelSymbolId;
	if(!gameController.OutcomeHelper.isFireball(bigSymbolId)) return null;
	var currentMap = outcome.customField.currentFSFireBallValues;
	var value = gameController.OutcomeHelper.formatFireballValue((function($this) {
		var $r;
		var this1;
		this1 = _hcmn_.__map_reserved[bet] != null?currentMap.getReserved(bet):currentMap.h[bet];
		$r = this1.get(bigSymbolId);
		return $r;
	}(this)));
	var labelData = { reelId : 1, cellId : 0, value : value, type : gameController.OutcomeHelper.getFireballValueType(value)};
	return labelData;
};
gameController.OutcomeHelper.getNextFireballValuesForReelSpin = function(outcome,bet) {
	var nextFireBallValues = outcome.customField.nextFireBallValues;
	return gameController.OutcomeHelper.getFireballValues(_hcmn_.__map_reserved[bet] != null?nextFireBallValues.getReserved(bet):nextFireBallValues.h[bet]);
};
gameController.OutcomeHelper.getFireballValuesForReelSpin = function(outcome,bet) {
	var currentFireBallValues = outcome.customField.currentFireBallValues;
	return gameController.OutcomeHelper.getFireballValues(_hcmn_.__map_reserved[bet] != null?currentFireBallValues.getReserved(bet):currentFireBallValues.h[bet]);
};
gameController.OutcomeHelper.getFireballValuesForFreeSpin = function(outcome,bet) {
	var currentFSFireBallValues = outcome.customField.currentFSFireBallValues;
	return gameController.OutcomeHelper.getFireballValues(_hcmn_.__map_reserved[bet] != null?currentFSFireBallValues.getReserved(bet):currentFSFireBallValues.h[bet]);
};
gameController.OutcomeHelper.getNextFireballValuesForFreeSpin = function(outcome,bet) {
	var nextFSFireBallValues = outcome.customField.nextFSFireBallValues;
	return gameController.OutcomeHelper.getFireballValues(_hcmn_.__map_reserved[bet] != null?nextFSFireBallValues.getReserved(bet):nextFSFireBallValues.h[bet]);
};
gameController.OutcomeHelper.getFireballValues = function(currentBetValues) {
	var out = new _hcmn_.haxe_ds_StringMap();
	var $it0 = currentBetValues.keys();
	while( $it0.hasNext() ) {
		var key = $it0.next();
		var value = gameController.OutcomeHelper.formatFireballValue(_hcmn_.__map_reserved[key] != null?currentBetValues.getReserved(key):currentBetValues.h[key]);
		var v = { value : value, type : gameController.OutcomeHelper.getFireballValueType(value)};
		out.set(key,v);
		v;
	}
	return out;
};
gameController.OutcomeHelper.getMaxFireballValueFromCurrentMap = function(outcome,bet) {
	var currentMap = outcome.customField.currentFireBallValues;
	var currentMapForBet;
	currentMapForBet = _hcmn_.__map_reserved[bet] != null?currentMap.getReserved(bet):currentMap.h[bet];
	var max = 0;
	var $it0 = currentMapForBet.keys();
	while( $it0.hasNext() ) {
		var key = $it0.next();
		var value;
		value = _hcmn_.__map_reserved[key] != null?currentMapForBet.getReserved(key):currentMapForBet.h[key];
		var floatVal = _hcmn_.Std.parseFloat(value);
		if(!isNaN(floatVal) && max < floatVal) max = floatVal;
	}
	return gameController.OutcomeHelper.formatFireballValue("" + max);
};
gameController.OutcomeHelper.getFireballValueType = function(value) {
	if(_hcmn_.HxOverrides.indexOf(gameController.OutcomeHelper.TREASURE_VALUES,value,0) != -1) return 4 - _hcmn_.HxOverrides.indexOf(gameController.OutcomeHelper.TREASURE_VALUES,value,0); else return 0;
};
gameController.OutcomeHelper.isFireball = function(id) {
	return gameController.OutcomeHelper.FIREBALL_REGEXP.match(id);
};
gameController.OutcomeHelper.containsFireball = function(reelPicture) {
	return _hcmn_.Lambda.exists(reelPicture,gameController.OutcomeHelper.isFireball);
};
gameController.OutcomeHelper.getFlyingFireballsData = function(bonusOutcome,treasures,isBigFireball) {
	var arr = [];
	var fireBallValues = bonusOutcome.fireBallValues;
	var _g1 = 0;
	var _g = fireBallValues.length;
	while(_g1 < _g) {
		var i = _g1++;
		var reel = fireBallValues[i];
		var _g3 = 0;
		var _g2 = reel.length;
		while(_g3 < _g2) {
			var j = _g3++;
			var strValue = reel[j];
			if(strValue != "-") {
				var trasureIndex = _hcmn_.HxOverrides.indexOf(gameController.OutcomeHelper.TREASURE_VALUES,strValue,0);
				var numValue;
				if(trasureIndex != -1) numValue = _hcmn_.Std.parseFloat(treasures[trasureIndex]); else numValue = parseFloat(strValue);
				var isBigSkip = isBigFireball && i != 0 && i != fireBallValues.length - 1;
				if(!isBigSkip) arr.push({ reelId : i, cellId : j, isBig : false, value : numValue});
				if(isBigFireball && i == 2 && j == 1) arr.push({ reelId : i, cellId : j, isBig : true, value : numValue});
			}
		}
	}
	return arr;
};
gameController.OutcomeHelper.setBigReelSymbol = function(outcome,symboId) {
	outcome.customField.bigReelSymbolId = symboId;
};
gameController.OutcomeHelper.sortWinLines = function(outcome) {
	if(outcome == null || outcome.lineWins == null || outcome.lineWins.length == 0) return;
	outcome.lineWins.sort(function(a,b) {
		var isBlankLine = a.winningSymbol == null || b.winningSymbol == null;
		if(isBlankLine) return 0;
		var payoutsDiff = parseFloat(a.payout) - parseFloat(b.payout);
		if(payoutsDiff < 0) return 1; else if(payoutsDiff > 0) return -1;
		if(a.lineId > b.lineId) return 1; else return -1;
	});
};
gameController.OutcomeHelper.getOnlyScatterWin = function(outcome,scatterSymbolId) {
	var win = _hcmn_.Lambda.find(outcome.scatterWins,function(s) {
		return s.winningSymbol == scatterSymbolId;
	});
	return gameController.OutcomeHelper.modifyOutcome(outcome,null,[win],null,null,outcome.customField);
};
gameController.OutcomeHelper.getAsBonusOutcome = function(outcome,symbolId) {
	var win = gameController.OutcomeHelper.createBonusLineWin(outcome.reelStop.reels,symbolId,"0");
	return gameController.OutcomeHelper.modifyOutcome(outcome,[win],null,null,null,outcome.customField);
};
gameController.OutcomeHelper.addLineWinForBonus = function(outcome,symbolId,win) {
	gameController.OutcomeHelper.addLineWin(outcome,gameController.OutcomeHelper.createBonusLineWin(outcome.reelStop.reels,symbolId,win));
};
gameController.OutcomeHelper.moveFreeSpinWin = function(outcome) {
	if(outcome.scatterWins == null || outcome.scatterWins.length == 0) return;
	gameController.OutcomeHelper.addLineWin(outcome,gameController.OutcomeHelper.createLineWinFromScatter(outcome.scatterWins[0]));
	outcome.scatterWins = null;
};
gameController.OutcomeHelper.addLineWin = function(outcome,win) {
	if(outcome.lineWins == null) outcome.lineWins = [win]; else outcome.lineWins.unshift(win);
};
gameController.OutcomeHelper.createBonusLineWin = function(reelPicture,symbolId,payout) {
	var reelPicInfo = gameController.OutcomeHelper.getWinPathForSymbol(reelPicture,symbolId,true);
	return new slotModelApi.LineWin("LineB",0,"0",1,payout,reelPicInfo,symbolId,1,"Bonus");
};
gameController.OutcomeHelper.createLineWinFromScatter = function(win) {
	return new slotModelApi.LineWin("LineSc",0,"0",1,win.payout,win.winPath,win.winningSymbol,win.symbolCount,"Scatter");
};
gameController.OutcomeHelper.createScatterWin = function(reelPicture,symbolId,hasMultipleIds,payout) {
	var reelPicInfo = gameController.OutcomeHelper.getWinPathForSymbol(reelPicture,symbolId,hasMultipleIds);
	return new slotModelApi.ScatterWin(symbolId,"0",1,payout,reelPicInfo,symbolId,1);
};
gameController.OutcomeHelper.getWinPathForSymbol = function(reelPicture,symbolId,hasMultipleIds) {
	var winPath = [];
	var matchSymbolFn;
	if(hasMultipleIds) matchSymbolFn = (function(f,a1) {
		return function(a2) {
			return f(a1,a2);
		};
	})(gameController.OutcomeHelper.matchFirstChar,symbolId); else matchSymbolFn = (function(f1,a11) {
		return function(a21) {
			return f1(a11,a21);
		};
	})(gameController.OutcomeHelper.matchSymbolExact,symbolId);
	var _g = 0;
	while(_g < reelPicture.length) {
		var reel = reelPicture[_g];
		++_g;
		winPath.push(_hcmn_.Lambda.array(_hcmn_.Lambda.map(reel,function(s) {
			if(matchSymbolFn(s)) return 1; else return 0;
		})));
	}
	return new slotModelApi.ReelPictureInfo(winPath);
};
gameController.OutcomeHelper.getAsFreeSpinOutcomeBeforeBonus = function(outcome) {
	var scatterWin = gameController.OutcomeHelper.createScatterWin(outcome.reelStop.reels,"-",false,"0");
	gameController.OutcomeHelper.setAnimateBigSymbol(outcome);
	return gameController.OutcomeHelper.modifyOutcome(outcome,null,[scatterWin],null,null,outcome.customField);
};
gameController.OutcomeHelper.matchSymbolExact = function(referenceSymbol,inputSymbol) {
	return referenceSymbol == inputSymbol;
};
gameController.OutcomeHelper.matchFirstChar = function(referenceSymbol,inputSymbol) {
	return referenceSymbol.charAt(0) == inputSymbol.charAt(0);
};
gameController.OutcomeHelper.setScatterWinPayout = function(outcome,symbolId,payout) {
	if(outcome.scatterWins == null || payout == "0") return;
	var _g = 0;
	var _g1 = outcome.scatterWins;
	while(_g < _g1.length) {
		var win = _g1[_g];
		++_g;
		if(win.winningSymbol == symbolId) win.payout = payout;
	}
};
gameController.OutcomeHelper.addResult = function(outcome,totalPayout,bigWin) {
	outcome.totalPayout = totalPayout;
	outcome.bigWin = bigWin;
};
gameController.OutcomeHelper.adjustPatternWin = function(outcome) {
	if(outcome.lineWins == null) return;
	var _g = 0;
	var _g1 = outcome.lineWins;
	while(_g < _g1.length) {
		var line = _g1[_g];
		++_g;
		if(line.name == "patternPay") {
			outcome.customField.showDetailWin = true;
			outcome.customField.showAdditionalAnimations = false;
			line.lineId = 1;
			line.winningSymbol = outcome.reelStop.reels[0][0];
			line.winPath = new slotModelApi.ReelPictureInfo((function($this) {
				var $r;
				var _g2 = [];
				{
					var _g3 = 0;
					var _g4 = outcome.reelStop.reels;
					while(_g3 < _g4.length) {
						var _ = _g4[_g3];
						++_g3;
						_g2.push([1,1,1]);
					}
				}
				$r = _g2;
				return $r;
			}(this)));
			break;
		}
	}
};
gameController.OutcomeHelper.adjustFreeSpinOutcome = function(outcome,isRetrigger,scatterSymbolId) {
	gameController.OutcomeHelper.setAnimateBigSymbol(outcome);
	if(isRetrigger) gameController.OutcomeHelper.clearWinPathForScatterWin(outcome,scatterSymbolId);
};
gameController.OutcomeHelper.setAnimateBigSymbol = function(outcome) {
	outcome.customField.animateBigSymbol = true;
};
gameController.OutcomeHelper.clearWinPathForScatterWin = function(outcome,symbolId) {
	var _g = 0;
	var _g1 = outcome.scatterWins;
	while(_g < _g1.length) {
		var win = _g1[_g];
		++_g;
		if(win.winningSymbol == symbolId) {
			win.winPath = new slotModelApi.ReelPictureInfo((function($this) {
				var $r;
				var _g2 = [];
				{
					var _g3 = 0;
					var _g4 = outcome.reelStop.reels;
					while(_g3 < _g4.length) {
						var _ = _g4[_g3];
						++_g3;
						_g2.push([0,0,0]);
					}
				}
				$r = _g2;
				return $r;
			}(this)));
			break;
		}
	}
};
gameController.OutcomeHelper.outcomeWithExpandedWilds = function(outcome) {
	var expanded;
	if(outcome.reelStopAdditional == null) expanded = outcome.reelStop; else expanded = outcome.reelStopAdditional;
	return new slotModelApi.Outcome(expanded,outcome.reelStopAdditional,outcome.lineWins,outcome.scatterWins,outcome.bonusWins,outcome.pickerWins,outcome.totalPayout,outcome.bigWin,outcome.customField);
};
gameController.OutcomeHelper.modifyOutcome = function(outcome,lineWins,scatterWins,totalPayout,bigWin,customField) {
	return new slotModelApi.Outcome(outcome.reelStop,outcome.reelStopAdditional,lineWins,scatterWins,outcome.bonusWins,outcome.pickerWins,totalPayout,bigWin,customField);
};
gameController.OutcomeHelper.prototype.__class__ = gameController.OutcomeHelper;
gameController.TensionCollector = function(model) {
	this.model = model;
};
gameController.TensionCollector.__name__ = ["gameController","TensionCollector"];
gameController.TensionCollector.prototype.model = null;
gameController.TensionCollector.prototype.collect = function() {
	if(this.model.spinOutcome == null) return;
	this.model.resetTensions();
	this.setReelStopSounds();
	if(this.isFreeSpinStage() && this.isBigWildSymbol()) this.model.tensionReels[this.model.reelsNum - 1] = 1;
	if(this.isBaseGameStage()) {
		var numFireballs = 0;
		var numScatters = 0;
		var _g1 = 0;
		var _g = this.model.reelsNum - 1;
		while(_g1 < _g) {
			var i = _g1++;
			var reel = this.model.outcome.reelStop.reels[i];
			if(_hcmn_.HxOverrides.indexOf(reel,this.model.scatterSymbolId,0) >= 0) numScatters++;
			numFireballs += _hcmn_.Lambda.count(reel,gameController.OutcomeHelper.isFireball);
			if(numFireballs >= 5 || numScatters >= 2) this.model.tensionReels[i + 1] = 1;
		}
	}
};
gameController.TensionCollector.prototype.setReelStopSounds = function() {
	var _g1 = 0;
	var _g = this.model.reelsNum;
	while(_g1 < _g) {
		var i = _g1++;
		var reelSymbols = this.model.outcome.reelStop.reels[i];
		if(gameController.OutcomeHelper.containsFireball(reelSymbols)) this.model.reelStopSounds[i] = "Fireball";
		if(_hcmn_.HxOverrides.indexOf(reelSymbols,this.model.scatterSymbolId,0) >= 0) this.model.reelStopSounds[i] = "Scatter";
	}
};
gameController.TensionCollector.prototype.isBaseGameStage = function() {
	return this.model.spinOutcome.stage == "BaseGame";
};
gameController.TensionCollector.prototype.isFreeSpinStage = function() {
	return this.model.spinOutcome.stage == "FreeSpin";
};
gameController.TensionCollector.prototype.isBigWildSymbol = function() {
	return this.model.isWildSymbol(this.model.spinOutcome.customData.bigReelSymbolId);
};
gameController.TensionCollector.prototype.__class__ = gameController.TensionCollector;
if(typeof haxe=='undefined') { var haxe = {}; };

haxe.IMap = function() {}
haxe.IMap.prototype = {

	get: function (k) { return {arguments:["*"], returns:"null"};},
	set: function (k,v) { return {arguments:["*","*"], returns:"void"};}
};
gameController.GameController.SKIP_TUTORIAL_OPTION = "tutorialConfirmed";
;
gameController.GameController.PAYTABLE_MAX_FIREBALL_VALUE_ID = "paytable_page_8_fire_4";
;
gameController.GameController.PAYTABLE_7_0_SINGLE_RTP = "PaytableContent_7_0_singleRTP";
;
gameController.GameController.PAYTABLE_7_0 = "PaytableContent_7_0";
;
gameController.GameController.PAYTABLE_PAGE_11 = "page_11";
;
gameController.GameModel.BONUS_SYMBOL = "v01";
;
gameController.GameModel.BIG_WIN_GROUP_MIN = 2;
;
gameController.GameModel.REELS_UNDER_THE_BIG_SYMBOL = [1,2,3];
;
gameController.GameModel.BET_UP_TOPIC = "betButtonPressed:nextBet";
;
gameController.GameModel.BET_DOWN_TOPIC = "betButtonPressed:previousBet";
;
gameController.GameModel.BET_MAX_TOPIC = "betButtonPressed:maxBet";
;
gameController.GameModel.BET_UNDEF_TOPIC = "betButtonPressed:undefined";
;
gameController.StateMachineDef.ID = "GAMECONTROLLE_RSM";
;
gameController.StateMachineDef.REQUEST_REEL_SPIN = "REQUEST_REEL_SPIN";
;
gameController.StateMachineDef.FS_INTRO_ENDED = "FS_INTRO_ENDED";
;
gameController.StateMachineDef.START_REEL_SPIN = "START_REEL_SPIN";
;
gameController.StateMachineDef.PRESENT_SPIN_OUTCOME = "PRESENT_SPIN_OUTCOME";
;
gameController.StateMachineDef.FS_OUTRO_END = "FS_OUTRO_END";
;
gameController.StateMachineDef.CONTINUE_ENABLED = "CONTINUE_ENABLED";
;
gameController.StateMachineDef.ABORT_SPIN = "ABORT_SPIN";
;
gameController.StateMachineDef.SPIN_ENABLED = "SPIN_ENABLED";
;
gameController.StateMachineDef.PRESENT_RESULT = "PRESENT_RESULT";
;
gameController.StateMachineDef.INIT_ACTION = "INIT_ACTION";
;
gameController.StateMachineDef.FS_OUTCOME_DONE = "FS_OUTCOME_DONE";
;
gameController.StateMachineDef.STOP_REEL_SPIN = "STOP_REEL_SPIN";
;
gameController.StateMachineDef.RETRIGGER_SHOWN = "RETRIGGER_SHOWN";
;
gameController.StateMachineDef.PREPARE_RESUME = "PREPARE_RESUME";
;
gameController.StateMachineDef.FS_ENTRY_SHOWN = "FS_ENTRY_SHOWN";
;
gameController.StateMachineDef.CONTINUE = "CONTINUE";
;
gameController.StateMachineDef.SPIN_STARTING_ENDED = "SPIN_STARTING_ENDED";
;
gameController.StateMachineDef.BONUS_RESUME_PREPARED = "BONUS_RESUME_PREPARED";
;
gameController.StateMachineDef.LOADING_STATE = "LOADING_STATE";
;
gameController.StateMachineDef.INIT_STATE = "INIT_STATE";
;
gameController.StateMachineDef.INTRO_STATE = "INTRO_STATE";
;
gameController.StateMachineDef.IDLE_STATE = "IDLE_STATE";
;
gameController.StateMachineDef.SPINNING_STATE = "SPINNING_STATE";
;
gameController.StateMachineDef.FS_IDLE = "FS_IDLE";
;
gameController.StateMachineDef.ABORT_SPIN_STATE = "ABORT_SPIN_STATE";
;
gameController.StateMachineDef.STOPPING_STATE = "STOPPING_STATE";
;
gameController.StateMachineDef.AWARD_CAP_STATE = "AWARD_CAP_STATE";
;
gameController.StateMachineDef.AWARD_CAP_PREPARE = "AWARD_CAP_PREPARE";
;
gameController.StateMachineDef.FS_ENTRY = "FS_ENTRY";
;
gameController.StateMachineDef.BASEGAME_OUTCOME = "BASEGAME_OUTCOME";
;
gameController.StateMachineDef.FS_OUTCOME = "FS_OUTCOME";
;
gameController.StateMachineDef.FS_INTRO = "FS_INTRO";
;
gameController.StateMachineDef.FS_OUTRO = "FS_OUTRO";
;
gameController.StateMachineDef.RETRIGGER_STATE = "RETRIGGER_STATE";
;
gameController.StateMachineDef.FS_OUTCOME_PRESENTED = "FS_OUTCOME_PRESENTED";
;
gameController.StateMachineDef.FS_SUMMARY = "FS_SUMMARY";
;
gameController.StateMachineDef.BET_CONFIRM = "BET_CONFIRM";
;
gameController.StateMachineDef.SHOW_WIN_STATE = "SHOW_WIN_STATE";
;
gameController.StateMachineDef.SPIN_STARTING_STATE = "SPIN_STARTING_STATE";
;
gameController.StateMachineDef.BONUS_IDLE_STATE = "BONUS_IDLE_STATE";
;
gameController.StateMachineDef.BONUS_SPINNING_STATE = "BONUS_SPINNING_STATE";
;
gameController.StateMachineDef.BONUS_STOPPING_STATE = "BONUS_STOPPING_STATE";
;
gameController.StateMachineDef.SPIN_BONUS_REELS = "SPIN_BONUS_REELS";
;
gameController.StateMachineDef.SHOW_BONUS_OUTCOME = "SHOW_BONUS_OUTCOME";
;
gameController.StateMachineDef.BONUS_OUTRO_END = "BONUS_OUTRO_END";
;
gameController.StateMachineDef.FS_BONUS_ENTRY = "FS_BONUS_ENTRY";
;
gameController.StateMachineDef.FSM = "<fsm initial='LOADING_STATE'>\r\n  <state name='LOADING_STATE'>\r\n    <transition target='PREPARE_RESUME_STATE' action='PREPARE_RESUME'/>\r\n    <transition target='INIT_STATE' action='INIT_ACTION'/>\r\n    <operation type='do' method='attachComponents'/>\r\n  </state>\r\n  <state name='PREPARE_RESUME_STATE'>\r\n    <transition target='FS_IDLE' action='FS_INTRO_ENDED'/>\r\n    <transition target='BONUS_IDLE_STATE' action='BONUS_RESUME_PREPARED'/>\r\n    <operation type='do' method='prepareResume'/>\r\n  </state>\r\n  <state name='INIT_STATE'>\r\n    <transition target='IDLE_STATE' action='SPIN_ENABLED'/>\r\n    <operation type='do' method='initGame'/>\r\n  </state>\r\n  <state name='IDLE_STATE'>\r\n    <transition target='PREPARE_TO_SPIN_STATE' action='REQUEST_REEL_SPIN'/>\r\n    <transition target='SPIN_STARTING_STATE' action='START_REEL_SPIN'/>\r\n    <operation type='do' method='onBaseGameIdle'/>\r\n  </state>\r\n  <state name='PREPARE_TO_SPIN_STATE'>\r\n    <transition target='SPIN_STARTING_STATE' action='START_REEL_SPIN'/>\r\n    <operation type='do' method='onRequestReelSpin'/>\r\n  </state>\r\n  <state name='SPIN_STARTING_STATE'>\r\n    <transition target='SPINNING_STATE' action='SPIN_STARTING_ENDED'/>\r\n    <operation type='do' method='clearAllWins'/>\r\n    <operation type='do' method='startSpin'/>\r\n  </state>\r\n  <state name='SPINNING_STATE'>\r\n    <transition target='STOPPING_STATE' action='STOP_REEL_SPIN'/>\r\n    <transition target='ABORT_SPIN_STATE' action='ABORT_SPIN'/>\r\n    <operation type='do' method='checkForStopOrAbort'/>\r\n  </state>\r\n  <state name='FS_IDLE'>\r\n    <transition target='SPIN_STARTING_STATE' action='START_REEL_SPIN'/>\r\n    <operation type='do' method='executeContinueCommand'/>\r\n    <operation type='exit' method='updateFreeSpinsBetPanel'/>\r\n  </state>\r\n  <state name='ABORT_SPIN_STATE'>\r\n    <transition target='IDLE_STATE' action='SPIN_ENABLED'/>\r\n    <transition target='FS_IDLE' action='CONTINUE_ENABLED'/>\r\n    <operation type='entry' method='applyAbortData'/>\r\n  </state>\r\n  <state name='STOPPING_STATE'>\r\n    <transition target='BASEGAME_GRAND_TREASURE_WIN' condition='!awardCapExceeded,Stage==BaseGame,NextStage==BaseGame,grandTreasure' action='PRESENT_SPIN_OUTCOME'/>\r\n    <transition target='BASEGAME_OUTCOME' condition='!awardCapExceeded,Stage==BaseGame,NextStage==BaseGame' action='PRESENT_SPIN_OUTCOME'/>\r\n    <transition target='AWARD_CAP_PREPARE' condition='awardCapExceeded' action='PRESENT_SPIN_OUTCOME'/>\r\n    <transition target='FS_ENTRY' condition='!awardCapExceeded,Stage==BaseGame,NextStage==FreeSpin' action='PRESENT_SPIN_OUTCOME'/>\r\n    <transition target='SHOW_WIN_BEFORE_BONUS' condition='!awardCapExceeded,Stage==BaseGame,NextStage==BGCashEruptionBonus' action='PRESENT_SPIN_OUTCOME'/>\r\n    <transition target='SHOW_WIN_BEFORE_FS_BONUS' condition='!awardCapExceeded,Stage==FreeSpin,NextStage==FSCashEruptionBonus' action='PRESENT_SPIN_OUTCOME'/>\r\n    <transition target='FS_OUTCOME' condition='!awardCapExceeded,Stage==FreeSpin,NextStage!=FSCashEruptionBonus' action='PRESENT_SPIN_OUTCOME'/>\r\n    <operation type='entry' method='stopReels'/>\r\n  </state>\r\n  <state name='BASEGAME_GRAND_TREASURE_WIN'>\r\n    <transition target='BASEGAME_GRAND_TREASURE_EXIT' action='BONUS_OUTRO_END'/>\r\n    <operation type='do' method='showGrandTreasureInBaseGame'/>\r\n  </state>\r\n  <state name='BASEGAME_GRAND_TREASURE_EXIT'>\r\n    <transition target='SHOW_WIN_AFTER_BASEGAME_GRAND_TREASURE' action='PRESENT_RESULT'/>\r\n    <operation type='do' method='publishSpinOutcomePresented'/>\r\n    <operation type='do' method='exitGrandTreasureInBaseGame'/>\r\n  </state>\r\n  <state name='SHOW_WIN_AFTER_BASEGAME_GRAND_TREASURE'>\r\n    <transition target='BET_CONFIRM' action='CONTINUE'/>\r\n    <operation type='do' method='showWinAfterGrandTreasureInBaseGame'/>\r\n  </state>\r\n  <state name='AWARD_CAP_PREPARE'>\r\n    <transition target='AWARD_CAP_STATE' action='PRESENT_RESULT'/>\r\n    <operation type='do' method='showPreAwardCapOutcome'/>\r\n  </state>\r\n  <state name='AWARD_CAP_STATE'>\r\n    <transition target='BET_CONFIRM' action='CONTINUE'/>\r\n    <operation type='do' method='setBaseGameOutcome'/>\r\n    <operation type='do' method='showAwardCapScreen'/>\r\n  </state>\r\n  <state name='SHOW_WIN_BEFORE_BONUS'>\r\n    <transition target='BONUS_ENTRY' action='CONTINUE'/>\r\n    <operation type='do' method='showWinBeforeBonus'/>\r\n  </state>\r\n  <state name='BONUS_ENTRY'>\r\n    <transition target='BONUS_IDLE_STATE' action='CONTINUE'/>\r\n    <operation type='entry' method='enterBonusGame'/>\r\n  </state>\r\n  <state name='BONUS_IDLE_STATE'>\r\n    <transition target='BONUS_SPINNING_STATE' action='SPIN_BONUS_REELS'/>\r\n    <operation type='entry' method='bonusIdle'/>\r\n  </state>\r\n  <state name='BONUS_SPINNING_STATE'>\r\n    <transition target='BONUS_STOPPING_STATE' action='PRESENT_SPIN_OUTCOME'/>\r\n    <transition target='ABORT_BONUS_SPIN' action='ABORT_SPIN'/>\r\n    <operation type='do' method='spinBonusReels'/>\r\n    <operation type='do' method='publishPickerSelect'/>\r\n  </state>\r\n  <state name='ABORT_BONUS_SPIN'>\r\n    <transition target='BONUS_IDLE_STATE' action='CONTINUE'/>\r\n    <operation type='entry' method='abortBonusSpin'/>\r\n  </state>\r\n  <state name='BONUS_STOPPING_STATE'>\r\n    <transition target='BONUS_OUTCOME' action='SHOW_BONUS_OUTCOME'/>\r\n    <operation type='do' method='stopBonusReels'/>\r\n  </state>\r\n  <state name='BONUS_OUTCOME'>\r\n    <transition target='BONUS_IDLE_STATE' condition='!awardCapExceeded,Stage==BGCashEruptionBonus,NextStage==BGCashEruptionBonus' action='CONTINUE'/>\r\n    <transition target='BONUS_OUTRO_STATE' condition='!awardCapExceeded,Stage==BGCashEruptionBonus,NextStage==BaseGame' action='PRESENT_RESULT'/>\r\n    <transition target='BONUS_IDLE_STATE' condition='!awardCapExceeded,Stage==FSCashEruptionBonus,NextStage==FSCashEruptionBonus' action='CONTINUE'/>\r\n    <transition target='FS_BONUS_OUTRO_STATE' condition='!awardCapExceeded,NextStage==FreeSpin' action='CONTINUE_ENABLED'/>\r\n    <transition target='FS_BONUS_OUTRO_STATE' condition='!awardCapExceeded,Stage==FSCashEruptionBonus,NextStage==BGCashEruptionBonus' action='CONTINUE'/>\r\n    <transition target='FS_BONUS_OUTRO_STATE' condition='!awardCapExceeded,Stage==FSCashEruptionBonus,NextStage==BaseGame' action='PRESENT_RESULT'/>\r\n    <transition target='AWARD_CAP_STATE' condition='awardCapExceeded' action='PRESENT_RESULT'/>\r\n    <operation type='do' method='publishSpinOutcomePresented'/>\r\n  </state>\r\n  <state name='BONUS_OUTRO_STATE'>\r\n    <transition target='BONUS_SUMMARY' action='BONUS_OUTRO_END'/>\r\n    <operation type='do' method='startBonusOutroAnimation'/>\r\n  </state>\r\n  <state name='BONUS_SUMMARY'>\r\n    <transition target='BET_CONFIRM' action='CONTINUE'/>\r\n    <operation type='do' method='exitBonusGame'/>\r\n  </state>\r\n  <state name='SHOW_WIN_BEFORE_FS_BONUS'>\r\n    <transition target='FS_BONUS_ENTRY' action='CONTINUE'/>\r\n    <operation type='do' method='showFreeSpinWinBeforeBonus'/>\r\n  </state>\r\n  <state name='FS_BONUS_ENTRY'>\r\n    <transition target='BONUS_IDLE_STATE' action='CONTINUE'/>\r\n    <operation type='entry' method='enterBonusInFreeSpins'/>\r\n  </state>\r\n   <state name='FS_BONUS_OUTRO_STATE'>\r\n    <transition target='FS_BONUS_EXIT' action='BONUS_OUTRO_END'/>\r\n    <operation type='do' method='startBonusOutroAnimation'/>\r\n  </state>\r\n  <state name='FS_BONUS_EXIT'>\r\n    <transition target='FS_IDLE' condition='NextStage==FreeSpin' action='CONTINUE'/>\r\n    <transition target='FS_OUTRO' condition='NextStage==BaseGame' action='CONTINUE'/>\r\n    <transition target='FS_OUTRO' condition='NextStage==BGCashEruptionBonus' action='CONTINUE'/>\r\n    <operation type='do' method='exitBonusGameInFreeSpins'/>\r\n  </state>\r\n  <state name='FS_ENTRY'>\r\n    <transition target='FS_INTRO' action='FS_ENTRY_SHOWN'/>\r\n    <operation type='do' method='showScatterWins'/>\r\n  </state>\r\n  <state name='BASEGAME_OUTCOME'>\r\n    <transition target='BET_CONFIRM' action='PRESENT_RESULT'/>\r\n    <operation type='entry' method='showBaseGameOutcome'/>\r\n  </state>\r\n  <state name='FS_OUTCOME'>\r\n    <transition target='RETRIGGER_STATE' condition='retrigger' action='FS_OUTCOME_DONE'/>\r\n    <transition target='FS_OUTCOME_PRESENTED' condition='!retrigger' action='FS_OUTCOME_DONE'/>\r\n    <operation type='do' method='showFreeSpinOutcome'/>\r\n  </state>\r\n  <state name='FS_INTRO'>\r\n    <transition target='FS_OUTCOME_PRESENTED' condition='Stage==BaseGame' action='FS_INTRO_ENDED'/>\r\n    <transition target='FS_IDLE' condition='Stage==BonusGame' action='FS_INTRO_ENDED'/>\r\n    <operation type='entry' method='startFSIntroAnim'/>\r\n    <operation type='exit' method='prepareFreeSpin'/>\r\n  </state>\r\n  <state name='RETRIGGER_STATE'>\r\n    <transition target='FS_OUTCOME_PRESENTED' action='RETRIGGER_SHOWN'/>\r\n    <operation type='do' method='showRetriggerScreen'/>\r\n  </state>\r\n  <state name='FS_OUTCOME_PRESENTED'>\r\n    <transition target='FS_IDLE' action='CONTINUE_ENABLED'/>\r\n    <transition target='FS_OUTRO' action='PRESENT_RESULT'/>\r\n    <transition target='FS_OUTRO' action='CONTINUE'/>\r\n    <operation type='do' method='publishSpinOutcomePresented'/>\r\n  </state>\r\n  <state name='FS_OUTRO'>\r\n    <transition target='FS_SUMMARY' condition='NextStage==BaseGame' action='FS_OUTRO_END'/>\r\n    <transition target='SHOW_WIN_BEFORE_BONUS' condition='NextStage==BGCashEruptionBonus' action='FS_OUTRO_END'/>\r\n    <operation type='do' method='startFSOutroAnim'/>\r\n  </state>\r\n  <state name='FS_SUMMARY'>\r\n    <transition target='BET_CONFIRM' action='CONTINUE'/>\r\n    <operation type='do' method='showFreeSpinSummary'/>\r\n  </state>\r\n  <state name='BET_CONFIRM'>\r\n    <transition target='IDLE_STATE' action='SPIN_ENABLED'/>\r\n    <transition target='SPIN_STARTING_STATE' action='START_REEL_SPIN'/>\r\n    <operation type='do' method='publishResultPresented'/>\r\n  </state>\r\n</fsm>";
;
gameController.OutcomeHelper.TREASURE_VALUES = ["GRAND","MAJOR","MINOR","MINI"];
;
gameController.OutcomeHelper.FIREBALL_REGEXP = new _hcmn_.EReg("^[v0-9M].+","");
;
gameController.TensionCollector.NUM_SYMBOLS_FOR_BONUS_TENSION = 5;
;
gameController.TensionCollector.NUM_SYMBOLS_FOR_FREESPIN_TENSION = 2;
;
return {
  exports:gameController,
  activator:gameController.Activator
};
});
