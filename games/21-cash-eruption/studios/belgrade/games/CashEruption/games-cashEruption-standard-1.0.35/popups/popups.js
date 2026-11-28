define("popups",["autoTestSupport","viewBuilderApi","componentmodelComponentApi","translationmanagerApi","clientkernelLoaderApi","uiHelper","displayEngineApi","popupsApi","displayEngineUtils","gameLayoutApi","PIXI","BABYLON","clientkernelEventbusApi","clientkernelModulesApi","clientkernelLoggerApi","moneyApi"],
function (autoTestSupport,viewBuilderApi,componentmodelComponentApi,translationmanagerApi,clientkernelLoaderApi,uiHelper,displayEngineApi,popupsApi,displayEngineUtils,gameLayoutApi,PIXI,BABYLON,clientkernelEventbusApi,clientkernelModulesApi,clientkernelLoggerApi,moneyApi) { "use strict";
function $iterator(o) { if( o instanceof Array ) return function() { return { cur : 0, arr : o, hasNext : function() {return this.cur < this.arr.length;}, next : function() {return this.arr[this.cur++];}}; }; return typeof(o.iterator) == 'function' ? $bind(o,o.iterator) : o.iterator; };;
var $fid = 0;
function $bind(o,m) { if( m == null ) return null; if( m.__id__ == null ) m.__id__ = $fid++; var f; if( o.hx__closures__ == null ) o.hx__closures__ = {}; else f = o.hx__closures__[m.__id__]; if( f == null ) { f = function(){ return f.method.apply(f.scope, arguments); }; f.scope = o; f.method = m; o.hx__closures__[m.__id__] = f; } return f; };
var $_;
var $estr = function() { return _hcmn_.js_Boot.__string_rec(this,''); };
if(typeof popups=='undefined') { var popups = {}; };
popups.Activator = function(context) {
};
popups.Activator = ck_implements(popups.Activator,clientkernelModulesApi.IModuleActivator);
popups.Activator.__interfaces__ = [clientkernelModulesApi.IModuleActivator];
popups.Activator.__name__ = ["popups","Activator"];
popups.Activator.prototype.start = function(context) {
	context.getServiceTracker([clientkernelLoaderApi.IAssetRegistry,viewBuilderApi.IViewBuilderFactory,displayEngineApi.IDisplayProvider,translationmanagerApi.ITranslationManager,moneyApi.IMoneyFormatter]).then(function(context1) {
		popups.ExternalService.initialize(context1);
		context1.registerService(new popups.PopupsFactory(context1),popupsApi.PopupsDeclaration,null);
	});
};
popups.Activator.prototype.stop = function(context) {
};
popups.Activator.main = function() {
};
popups.Activator.prototype.__class__ = popups.Activator;
popups.ExternalService = function() { };
popups.ExternalService.__name__ = ["popups","ExternalService"];
popups.ExternalService.assetRegistry = null;
popups.ExternalService.viewBuilderFactory = null;
popups.ExternalService.displayProvider = null;
popups.ExternalService.translationManager = null;
popups.ExternalService.bus = null;
popups.ExternalService.uiHelper = null;
popups.ExternalService.logger = null;
popups.ExternalService.initialize = function(context) {
	popups.ExternalService.assetRegistry = context.getAnyService(clientkernelLoaderApi.IAssetRegistry,null);
	popups.ExternalService.viewBuilderFactory = context.getAnyService(viewBuilderApi.IViewBuilderFactory,null);
	popups.ExternalService.displayProvider = context.getAnyService(displayEngineApi.IDisplayProvider,null);
	popups.ExternalService.translationManager = context.getAnyService(translationmanagerApi.ITranslationManager,null);
	var loggerFactory = context.getAnyService(clientkernelLoggerApi.ILoggerFactory,null);
	popups.ExternalService.logger = loggerFactory.getLogger(context.getModule().getSymbolicName());
	popups.ExternalService.bus = context.getAnyService(clientkernelEventbusApi.IEventBus,null);
	popups.ExternalService.uiHelper = uiHelper.UiHelper.getUiHelper(popups.ExternalService.displayProvider);
};
popups.ExternalService.getAsset = function(id) {
	return popups.ExternalService.assetRegistry.getAsset(id).getContent();
};
popups.ExternalService.prototype.__class__ = popups.ExternalService;
popups.Popups = function(context,cfgId) {
	this.checkerTimeoutId = -1;
	this.pressButtonScreen = new popups.PressButtonScreen();
	this.freeSpinOutroScreen = new popups.FreeSpinOutroScreen();
	this.freeSpinIntroScreen = new popups.FreeSpinIntroScreen();
	this.retriggerScreen = new popups.RetriggerScreen();
	this.awardCapScreen = new popups.AwardCapScreen();
	this.initialized = false;
	var _g = this;
	this.context = context;
	this.layoutPort = context.getUsedPort(gameLayoutApi.IGameLayoutPort);
	this.layoutPort.getUpdateComponentLayout().subscribe($bind(this,this.onUpdateLayout));
	this.popupsImplPort = context.getImplementedPort(popupsApi.IPopupsImplementationPort);
	this.popupsImplPort.onShowAwardCap(this.getPopupShower(this.awardCapScreen));
	this.popupsImplPort.onShowRetriger(this.getPopupShower(this.retriggerScreen));
	this.popupsImplPort.onShowFreeSpinIntro(this.getPopupShower(this.freeSpinIntroScreen));
	this.popupsImplPort.onShowFreeSpinOutro(this.getPopupShower(this.freeSpinOutroScreen));
	this.popupsImplPort.onShowPressButtonScreen(this.getPopupShower(this.pressButtonScreen));
	this.popupsImplPort.onHide($bind(this,this.onHide));
	autoTestSupport.TestSupport.getInstance().onStartFreeSpins(($_=this.pressButtonScreen,$bind($_,$_.onStartClicked)));
	var assetsList = [];
	assetsList.push("popups-assets/" + "popups.viewbuilder.json");
	assetsList.push("popups-assets/" + "popups_animation.viewbuilder.json");
	popups.ExternalService.assetRegistry.getAssetsContent(assetsList).then(function(data) {
		popups.ExternalService.loadedAssets = data;
		_g.vba = popups.ExternalService.loadedAssets.get("popups.viewbuilder.json");
		_g.initialize();
	});
};
popups.Popups.__name__ = ["popups","Popups"];
popups.Popups.prototype.popupsImplPort = null;
popups.Popups.prototype.context = null;
popups.Popups.prototype.layoutPort = null;
popups.Popups.prototype.layoutPayload = null;
popups.Popups.prototype.initialized = null;
popups.Popups.prototype.vba = null;
popups.Popups.prototype.view = null;
popups.Popups.prototype.layerContainer = null;
popups.Popups.prototype.popupAnimationBackground = null;
popups.Popups.prototype.awardCapScreen = null;
popups.Popups.prototype.retriggerScreen = null;
popups.Popups.prototype.freeSpinIntroScreen = null;
popups.Popups.prototype.freeSpinOutroScreen = null;
popups.Popups.prototype.pressButtonScreen = null;
popups.Popups.prototype.currentPopup = null;
popups.Popups.prototype.checkerTimeoutId = null;
popups.Popups.prototype.onHide = function(e) {
	var _g = this;
	var popupToHide = this.currentPopup;
	this.currentPopup = null;
	this.hidePopup(popupToHide).then(function(d) {
		_g.popupsImplPort.popupHidden();
	});
};
popups.Popups.prototype.onUpdateLayout = function(e) {
	this.layoutPayload = e.getPayload();
	if(!this.initialized) this.initialize(); else this.updateLayout();
};
popups.Popups.prototype.hidePopup = function(popup) {
	return new Promise(function(onResolve,onDecline) {
		if(popup != null) popup.hide().then(onResolve); else onResolve(null);
	});
};
popups.Popups.prototype.getPopupShower = function(popup) {
	var _g = this;
	return function(e) {
		_g.showPopup(popup,e.getPayload());
	};
};
popups.Popups.prototype.showPopup = function(popup,payload) {
	var _g = this;
	window.clearTimeout(this.checkerTimeoutId);
	this.checkerTimeoutId = null;
	this.hidePopup(this.currentPopup).then(function(d) {
		_g.currentPopup = popup;
		_g.currentPopup.show(payload).then(function(d1) {
			_g.popupsImplPort.popupShown();
		});
	});
};
popups.Popups.prototype.initialize = function() {
	if(this.layoutPayload != null && this.vba != null) {
		this.initialized = true;
		this.view = popups.ExternalService.viewBuilderFactory.createView(this.vba);
		this.layerContainer = this.view.getContainerById("POPUP");
		this.initAllScreens();
		this.updateLayout();
		this.checkerTimeoutId = window.setTimeout($bind(this,this.checkRedundentPopups),5000);
	}
};
popups.Popups.prototype.checkRedundentPopups = function() {
	var $it0 = (function($this) {
		var $r;
		var this1 = $this.layerContainer.getChildComponents();
		$r = this1.iterator();
		return $r;
	}(this));
	while( $it0.hasNext() ) {
		var v = $it0.next();
		if(v.getDisplayObject().getVisible()) {
			v.hide();
			popups.ExternalService.logger.warn("popup: " + v.getDisplayObject().getName() + " which not supported by code. Need to adjust or remove it");
		}
	}
};
popups.Popups.prototype.initAllScreens = function() {
	this.initPopup(this.awardCapScreen,new popups.AnimationHolder("MAXAWARD_HOLDER"));
	this.initPopup(this.pressButtonScreen,new popups.AnimationHolder("FSSTART_HOLDER"));
	this.initPopup(this.freeSpinIntroScreen,new popups.AnimationHolder("FS_HOLDER"));
	this.initPopup(this.freeSpinOutroScreen,new popups.AnimationHolder("FS_HOLDER"));
	this.initPopup(this.retriggerScreen,new popups.AnimationHolder("MAXRETRIGGER_HOLDER"));
};
popups.Popups.prototype.initPopup = function(popup,animationHolder) {
	if(_hcmn_.js_Boot.__instanceof(popup,popups.IAnimationBackgroundSetter)) (_hcmn_.js_Boot.__cast(popup , popups.IAnimationBackgroundSetter)).setAnimationPopup(animationHolder);
	popup.init(this.layerContainer);
};
popups.Popups.prototype.updateLayout = function() {
	var layoutPayload = this.layoutPayload.containers.get("POPUP");
	var containerDisplayObject = this.view.getContainerById("POPUP").getDisplayObject();
	var stage;
	var this1 = popups.ExternalService.displayProvider.getStages();
	stage = this1.get(layoutPayload.stage);
	stage.removeChild(containerDisplayObject);
	stage.addChild(containerDisplayObject);
	containerDisplayObject.setX(layoutPayload.left);
	containerDisplayObject.setY(layoutPayload.top);
	containerDisplayObject.setZIndex(layoutPayload.zIndex);
	containerDisplayObject.setScaleX(layoutPayload.width / uiHelper.DisplayObjectExtension.getTUserData(containerDisplayObject).viewBuilderW);
	containerDisplayObject.setScaleY(layoutPayload.height / uiHelper.DisplayObjectExtension.getTUserData(containerDisplayObject).viewBuilderH);
	this.pressButtonScreen.updateButtonPosition(layoutPayload.configuration);
	this.awardCapScreen.updateButtonPosition(layoutPayload.configuration);
	this.layoutPort.getComponentLayoutUpdated().publish(this.context.getInstance());
};
popups.Popups.prototype.__class__ = popups.Popups;
popups.PopupsFactory = function(context) {
	this.context = context;
};
popups.PopupsFactory = ck_implements(popups.PopupsFactory,clientkernelModulesApi.IService);
popups.PopupsFactory = ck_implements(popups.PopupsFactory,componentmodelComponentApi.IComponentFactory);
popups.PopupsFactory.__interfaces__ = [clientkernelModulesApi.IService,componentmodelComponentApi.IComponentFactory];
popups.PopupsFactory.__name__ = ["popups","PopupsFactory"];
popups.PopupsFactory.prototype.context = null;
popups.PopupsFactory.prototype.getComponentDeclaration = function() {
	return popupsApi.PopupsDeclaration;
};
popups.PopupsFactory.prototype.createComponent = function(context) {
	var cfgId = context.getConfiguration();
	new popups.Popups(context,cfgId);
};
popups.PopupsFactory.prototype.__class__ = popups.PopupsFactory;

popups.IPopupAnimationBackground = function() {}
popups.IPopupAnimationBackground.prototype = {

	attachTo: function (animationHolder) { return {arguments:["*"], returns:"void"};},
	detach: function () { return {arguments:[], returns:"void"};},
	playIntro: function (stopPlayingOnEnd) { return {arguments:[{type:"boolean", opt:true}], returns:"*"};},
	playOutro: function (stopPlayingOnEnd) { return {arguments:[{type:"boolean", opt:true}], returns:"*"};},
	showIdle: function () { return {arguments:[], returns:"*"};}
};
popups.AnimationHolder = function(holderName) {
	this.animation = this.getAnimation(holderName,"ANIMATION_CONTENT");
	uiHelper.DisplayObjectExtension.removeFromParent(this.animation.getDisplayObject());
};
popups.AnimationHolder = ck_implements(popups.AnimationHolder,popups.IPopupAnimationBackground);
popups.AnimationHolder.__interfaces__ = [popups.IPopupAnimationBackground];
popups.AnimationHolder.__name__ = ["popups","AnimationHolder"];
popups.AnimationHolder.prototype.animation = null;
popups.AnimationHolder.prototype.animationHolder = null;
popups.AnimationHolder.prototype.getAnimation = function(holderID,animationID) {
	var animAssets = popups.ExternalService.loadedAssets.get("popups_animation.viewbuilder.json");
	var animView = popups.ExternalService.viewBuilderFactory.createView(animAssets);
	var animHolder = animView.createContainerFromStoredConfig(holderID);
	return animHolder.getVBAnimationById(animationID);
};
popups.AnimationHolder.prototype.attachTo = function(animationHolder) {
	if(this.animationHolder != null) this.detach();
	this.animationHolder = animationHolder;
	animationHolder.addChildComponent(this.animation,this.animation.getDisplayObject().getId());
};
popups.AnimationHolder.prototype.detach = function() {
	if(this.animationHolder != null) {
		var displayObject = this.animation.getDisplayObject();
		var this1 = this.animationHolder.getChildComponents();
		var key = displayObject.getId();
		this1.remove(key);
		uiHelper.DisplayObjectExtension.removeFromParent(displayObject);
		this.animationHolder = null;
	}
};
popups.AnimationHolder.prototype.playIntro = function(stopPlayingOnEnd) {
	if(stopPlayingOnEnd == null) stopPlayingOnEnd = true;
	var _g = this;
	var onResolveF = null;
	var p = new Promise(function(onResolve,onDecline) {
		onResolveF = onResolve;
		if(uiHelper.DisplayObjectExtension.hasNoParent(_g.animation.getDisplayObject())) onResolveF(null);
	});
	if(uiHelper.DisplayObjectExtension.hasNoParent(this.animation.getDisplayObject())) return p;
	this.animation.addEventListener("intro_end",function() {
		if(stopPlayingOnEnd) _g.animation.stop();
		_g.animation.removeEventListener("intro_end");
		onResolveF(null);
	});
	this.animation.gotoAndPlay(false,"intro_start");
	return p;
};
popups.AnimationHolder.prototype.playOutro = function(stopPlayingOnEnd) {
	if(stopPlayingOnEnd == null) stopPlayingOnEnd = true;
	var _g = this;
	var onResolveF = null;
	var p = new Promise(function(onResolve,onDecline) {
		onResolveF = onResolve;
		if(uiHelper.DisplayObjectExtension.hasNoParent(_g.animation.getDisplayObject())) onResolveF(null);
	});
	if(uiHelper.DisplayObjectExtension.hasNoParent(this.animation.getDisplayObject())) return p;
	this.animation.addEventListener("outro_end",function() {
		if(stopPlayingOnEnd) _g.animation.stop();
		_g.animation.removeEventListener("outro_end");
		onResolveF(null);
	});
	this.animation.gotoAndPlay(false,"outro_start");
	return p;
};
popups.AnimationHolder.prototype.showIdle = function() {
	this.animation.gotoAndPlay(false,"intro_end");
	var p = new Promise(function(onResolve,onDecline) {
		onResolve(null);
	});
	return p;
};
popups.AnimationHolder.prototype.__class__ = popups.AnimationHolder;

popups.IAnimationBackgroundSetter = function() {}
popups.IAnimationBackgroundSetter.prototype = {

	setAnimationPopup: function (backgroundAnimation) { return {arguments:["*"], returns:"void"};}
};

popups.IPopup = function() {}
popups.IPopup.prototype = {

	init: function (container) { return {arguments:["*"], returns:"void"};},
	show: function (payload) { return {arguments:["*"], returns:"*"};},
	hide: function () { return {arguments:[], returns:"*"};}
};
popups.AwardCapScreen = function() {
};
popups.AwardCapScreen = ck_implements(popups.AwardCapScreen,popups.IAnimationBackgroundSetter);
popups.AwardCapScreen = ck_implements(popups.AwardCapScreen,popups.IPopup);
popups.AwardCapScreen.__interfaces__ = [popups.IAnimationBackgroundSetter,popups.IPopup];
popups.AwardCapScreen.__name__ = ["popups","AwardCapScreen"];
popups.AwardCapScreen.prototype.layerContainer = null;
popups.AwardCapScreen.prototype.payload = null;
popups.AwardCapScreen.prototype.backgroundAnimation = null;
popups.AwardCapScreen.prototype.btnAwardCap = null;
popups.AwardCapScreen.prototype.btnAwardCapContainer = null;
popups.AwardCapScreen.prototype.btnAwardCapCallback = null;
popups.AwardCapScreen.prototype.init = function(container) {
	this.layerContainer = container.getContainerById("popup_AwardCup");
	this.btnAwardCapContainer = this.layerContainer.getContainerById("AWARD_CUP_BUTTON");
	this.btnAwardCap = this.btnAwardCapContainer.getButtonContainerById("START_BONUS_BTN");
	this.btnAwardCap.disable();
	this.btnAwardCap.getEvents().DOWN().addListener($bind(this,this.onStartClicked));
	this.hide();
};
popups.AwardCapScreen.prototype.onStartClicked = function() {
	this.btnAwardCap.disable();
	this.btnAwardCap.hide();
	if(this.btnAwardCapCallback != null) this.btnAwardCapCallback();
};
popups.AwardCapScreen.prototype.setAnimationPopup = function(backgroundAnimation) {
	this.backgroundAnimation = backgroundAnimation;
};
popups.AwardCapScreen.prototype.show = function(popupPayload) {
	this.payload = popupPayload;
	this.btnAwardCapCallback = this.payload.callback;
	this.btnAwardCap.enable();
	this.btnAwardCap.show();
	var result = this.showBackroundAnimation();
	this.layerContainer.getContainerById("TEXTS_POPUP").getLabelById("popups_AwardCap_amount").setText(popupPayload.maxValue);
	this.hideLabels();
	this.layerContainer.show();
	return result;
};
popups.AwardCapScreen.prototype.showBackroundAnimation = function() {
	this.backgroundAnimation.attachTo(this.layerContainer.getContainerById("ANIMATION_PLACE"));
	return this.backgroundAnimation.playIntro().then($bind(this,this.onIntroEnd));
};
popups.AwardCapScreen.prototype.hide = function() {
	this.layerContainer.getContainerById("TEXTS_POPUP").getDisplayObject().setVisible(false);
	return this.backgroundAnimation.playOutro().then($bind(this,this.onOutroEnd));
};
popups.AwardCapScreen.prototype.onOutroEnd = function(data) {
	this.layerContainer.hide();
	this.backgroundAnimation.detach();
	this.hideLabels();
};
popups.AwardCapScreen.prototype.onIntroEnd = function(data) {
	this.showLabels();
};
popups.AwardCapScreen.prototype.hideLabels = function() {
	this.layerContainer.getDisplayObject().getChildByName("TEXTS_POPUP").setVisible(false);
};
popups.AwardCapScreen.prototype.showLabels = function() {
	var displayObject = this.layerContainer.getDisplayObject().getChildByName("TEXTS_POPUP");
	displayObject.setVisible(true);
	displayObject.getChildByName("popups_AwardCap_isBonusgame_finished").setVisible(this.payload.isBonusEnded);
	displayObject.getChildByName("popups_AwardCap_isFreespins_finished").setVisible(this.payload.isFreeSpinsEnded);
	this.layerContainer.getDisplayObject().getChildByName("TEXTS_POPUP").setVisible(true);
};
popups.AwardCapScreen.prototype.updateButtonPosition = function(configuration) {
	this.btnAwardCapContainer.setX(_hcmn_.Std.parseInt(configuration.StartButtonX));
	this.btnAwardCapContainer.setY(_hcmn_.Std.parseInt(configuration.StartButtonY));
	this.btnAwardCap.getDisplayObject().setScale(_hcmn_.Std.parseFloat(configuration.StartButtonScale));
};
popups.AwardCapScreen.prototype.__class__ = popups.AwardCapScreen;
popups.FreeSpinIntroScreen = function() {
};
popups.FreeSpinIntroScreen = ck_implements(popups.FreeSpinIntroScreen,popups.IAnimationBackgroundSetter);
popups.FreeSpinIntroScreen = ck_implements(popups.FreeSpinIntroScreen,popups.IPopup);
popups.FreeSpinIntroScreen.__interfaces__ = [popups.IAnimationBackgroundSetter,popups.IPopup];
popups.FreeSpinIntroScreen.__name__ = ["popups","FreeSpinIntroScreen"];
popups.FreeSpinIntroScreen.prototype.layerContainer = null;
popups.FreeSpinIntroScreen.prototype.backgroundAnimation = null;
popups.FreeSpinIntroScreen.prototype.freeSpinsAwarded = null;
popups.FreeSpinIntroScreen.prototype.init = function(container) {
	this.layerContainer = container.getContainerById("popup_FSIntro");
	this.hide();
};
popups.FreeSpinIntroScreen.prototype.setAnimationPopup = function(backgroundAnimation) {
	this.backgroundAnimation = backgroundAnimation;
};
popups.FreeSpinIntroScreen.prototype.show = function(freeSpinsAwarded) {
	this.freeSpinsAwarded = freeSpinsAwarded;
	this.layerContainer.show();
	this.layerContainer.getContainerById("TEXTS_POPUP").hide();
	return this.showBackroundAnimation();
};
popups.FreeSpinIntroScreen.prototype.showBackroundAnimation = function() {
	this.backgroundAnimation.attachTo(this.layerContainer.getContainerById("ANIMATION_PLACE"));
	return this.backgroundAnimation.playIntro().then($bind(this,this.onIntroEnd));
};
popups.FreeSpinIntroScreen.prototype.onIntroEnd = function(data) {
	this.showContent();
};
popups.FreeSpinIntroScreen.prototype.showContent = function() {
	this.layerContainer.getContainerById("TEXTS_POPUP").show();
	this.layerContainer.getContainerById("TEXTS_POPUP").getLabelById("popups_Fsintro_amount").setText("" + this.freeSpinsAwarded);
};
popups.FreeSpinIntroScreen.prototype.hide = function() {
	return this.backgroundAnimation.showIdle().then($bind(this,this.onOutroEnd));
};
popups.FreeSpinIntroScreen.prototype.onOutroEnd = function(data) {
	this.layerContainer.hide();
	this.backgroundAnimation.detach();
};
popups.FreeSpinIntroScreen.prototype.__class__ = popups.FreeSpinIntroScreen;
popups.FreeSpinOutroScreen = function() {
};
popups.FreeSpinOutroScreen = ck_implements(popups.FreeSpinOutroScreen,popups.IAnimationBackgroundSetter);
popups.FreeSpinOutroScreen = ck_implements(popups.FreeSpinOutroScreen,popups.IPopup);
popups.FreeSpinOutroScreen.__interfaces__ = [popups.IAnimationBackgroundSetter,popups.IPopup];
popups.FreeSpinOutroScreen.__name__ = ["popups","FreeSpinOutroScreen"];
popups.FreeSpinOutroScreen.prototype.congratsScreen = null;
popups.FreeSpinOutroScreen.prototype.completeScreen = null;
popups.FreeSpinOutroScreen.prototype.backgroundAnimation = null;
popups.FreeSpinOutroScreen.prototype.init = function(container) {
	this.congratsScreen = container.getContainerById("popup_FSOutro_Win");
	this.completeScreen = container.getContainerById("popup_FSOutro_NoWin");
	this.hide();
};
popups.FreeSpinOutroScreen.prototype.setAnimationPopup = function(backgroundAnimation) {
	this.backgroundAnimation = backgroundAnimation;
};
popups.FreeSpinOutroScreen.prototype.show = function(winAmount) {
	if(winAmount == "0") this.completeScreen.show(); else {
		this.congratsScreen.getContainerById("TEXTS_POPUP").getLabelById("popups_FsOutro_winAmount").setText(winAmount);
		this.congratsScreen.getContainerById("TEXTS_POPUP").hide();
		this.congratsScreen.show();
	}
	return this.showBackroundAnimation();
};
popups.FreeSpinOutroScreen.prototype.showBackroundAnimation = function() {
	if(this.congratsScreen.getDisplayObject().getVisible()) this.backgroundAnimation.attachTo(this.congratsScreen.getContainerById("ANIMATION_PLACE")); else this.backgroundAnimation.attachTo(this.completeScreen.getContainerById("ANIMATION_PLACE"));
	return this.backgroundAnimation.playIntro().then($bind(this,this.onIntroEnd));
};
popups.FreeSpinOutroScreen.prototype.onIntroEnd = function(data) {
	this.showContent();
};
popups.FreeSpinOutroScreen.prototype.showContent = function() {
	if(this.congratsScreen.getDisplayObject().getVisible()) this.congratsScreen.getContainerById("TEXTS_POPUP").show();
	if(this.completeScreen.getDisplayObject().getVisible()) this.completeScreen.getContainerById("TEXTS_POPUP").show();
};
popups.FreeSpinOutroScreen.prototype.hide = function() {
	this.congratsScreen.getContainerById("TEXTS_POPUP").hide();
	this.completeScreen.getContainerById("TEXTS_POPUP").hide();
	return this.backgroundAnimation.playOutro().then($bind(this,this.onOutroEnd));
};
popups.FreeSpinOutroScreen.prototype.onOutroEnd = function(data) {
	this.backgroundAnimation.detach();
	this.completeScreen.hide();
	this.congratsScreen.hide();
};
popups.FreeSpinOutroScreen.prototype.__class__ = popups.FreeSpinOutroScreen;
popups.PressButtonScreen = function() {
};
popups.PressButtonScreen = ck_implements(popups.PressButtonScreen,popups.IAnimationBackgroundSetter);
popups.PressButtonScreen = ck_implements(popups.PressButtonScreen,popups.IPopup);
popups.PressButtonScreen.__interfaces__ = [popups.IAnimationBackgroundSetter,popups.IPopup];
popups.PressButtonScreen.__name__ = ["popups","PressButtonScreen"];
popups.PressButtonScreen.prototype.backgroundAnimation = null;
popups.PressButtonScreen.prototype.layerContainer = null;
popups.PressButtonScreen.prototype.btnStart = null;
popups.PressButtonScreen.prototype.btnStartContainer = null;
popups.PressButtonScreen.prototype.startButtonCallback = null;
popups.PressButtonScreen.prototype.text = null;
popups.PressButtonScreen.prototype.init = function(container) {
	this.layerContainer = container.getContainerById("popup_FSIntro_Start");
	this.btnStartContainer = this.layerContainer.getContainerById("FREESPIN_BUTTON");
	this.btnStart = this.btnStartContainer.getButtonContainerById("START_BONUS_BTN");
	this.btnStart.enable();
	this.btnStart.getEvents().DOWN().addListener($bind(this,this.onStartClicked));
	this.hide();
};
popups.PressButtonScreen.prototype.setAnimationPopup = function(backgroundAnimation) {
	this.backgroundAnimation = backgroundAnimation;
};
popups.PressButtonScreen.prototype.show = function(payload) {
	this.btnStart.enable();
	this.text = payload.text;
	this.startButtonCallback = payload.callback;
	this.layerContainer.show();
	this.layerContainer.getContainerById("TEXTS_POPUP").hide();
 _hcmn_.haxe_Timer.delay(function() {
		autoTestSupport.TestSupport.getInstance().onBonusReadyToStart(autoTestSupport.TestSupport.START_FS_INSTANCE_ID);
	},500);
	return this.showBackroundAnimation();
};
popups.PressButtonScreen.prototype.onStartClicked = function() {
	if(this.startButtonCallback != null) {
		this.btnStart.disable();
		this.startButtonCallback();
	}
};
popups.PressButtonScreen.prototype.showBackroundAnimation = function() {
	this.backgroundAnimation.attachTo(this.layerContainer.getContainerById("ANIMATION_PLACE"));
	return this.backgroundAnimation.showIdle().then($bind(this,this.onIntroEnd));
};
popups.PressButtonScreen.prototype.onIntroEnd = function(data) {
	this.showContent();
};
popups.PressButtonScreen.prototype.showContent = function() {
	this.layerContainer.getContainerById("TEXTS_POPUP").show();
	if(this.text != null) this.layerContainer.getContainerById("TEXTS_POPUP").getLabelById("popup_FSIntro_Start_press").setText(this.text);
};
popups.PressButtonScreen.prototype.hide = function() {
	this.layerContainer.getContainerById("TEXTS_POPUP").hide();
	return this.backgroundAnimation.playOutro().then($bind(this,this.onOutroEnd));
};
popups.PressButtonScreen.prototype.onOutroEnd = function(data) {
	this.layerContainer.hide();
	this.backgroundAnimation.detach();
};
popups.PressButtonScreen.prototype.updateButtonPosition = function(configuration) {
	this.btnStartContainer.setX(_hcmn_.Std.parseInt(configuration.StartButtonX));
	this.btnStartContainer.setY(_hcmn_.Std.parseInt(configuration.StartButtonY));
	this.btnStart.getDisplayObject().setScale(_hcmn_.Std.parseFloat(configuration.StartButtonScale));
};
popups.PressButtonScreen.prototype.__class__ = popups.PressButtonScreen;
popups.RetriggerScreen = function() {
};
popups.RetriggerScreen = ck_implements(popups.RetriggerScreen,popups.IAnimationBackgroundSetter);
popups.RetriggerScreen = ck_implements(popups.RetriggerScreen,popups.IPopup);
popups.RetriggerScreen.__interfaces__ = [popups.IAnimationBackgroundSetter,popups.IPopup];
popups.RetriggerScreen.__name__ = ["popups","RetriggerScreen"];
popups.RetriggerScreen.prototype.maxRetrigger = null;
popups.RetriggerScreen.prototype.simpleRetrigger = null;
popups.RetriggerScreen.prototype.backgroundAnimation = null;
popups.RetriggerScreen.prototype.payload = null;
popups.RetriggerScreen.prototype.init = function(container) {
	this.maxRetrigger = container.getContainerById("popup_MaxReTrigger");
	this.simpleRetrigger = container.getContainerById("popup_ReTrigger");
	this.hide();
};
popups.RetriggerScreen.prototype.setAnimationPopup = function(backgroundAnimation) {
	this.backgroundAnimation = backgroundAnimation;
};
popups.RetriggerScreen.prototype.show = function(payload) {
	this.payload = payload;
	if(payload.isMaxAwarded) {
		this.maxRetrigger.show();
		this.maxRetrigger.getContainerById("TEXTS_POPUP").hide();
	} else {
		this.simpleRetrigger.show();
		this.simpleRetrigger.getContainerById("TEXTS_POPUP").hide();
	}
	return this.showBackroundAnimation();
};
popups.RetriggerScreen.prototype.showBackroundAnimation = function() {
	if(this.payload.isMaxAwarded) this.backgroundAnimation.attachTo(this.maxRetrigger.getContainerById("ANIMATION_PLACE")); else this.backgroundAnimation.attachTo(this.simpleRetrigger.getContainerById("ANIMATION_PLACE"));
	return this.backgroundAnimation.playIntro(false).then($bind(this,this.onIntroEnd));
};
popups.RetriggerScreen.prototype.onIntroEnd = function(data) {
	this.showContent();
};
popups.RetriggerScreen.prototype.showContent = function() {
	if(this.payload.isMaxAwarded) this.showMaxRetrigger(this.payload); else this.showSimpleRetrigger(this.payload);
};
popups.RetriggerScreen.prototype.showMaxRetrigger = function(payload) {
	this.maxRetrigger.getContainerById("TEXTS_POPUP").show();
	this.maxRetrigger.getContainerById("TEXTS_POPUP").getLabelById("popups_Fs_max_retrigger_amount").setText("" + payload.freespinsTotal);
	var freeSpinsAddedText;
	freeSpinsAddedText = this.getTextTranslated("popups_Fs_max_retrigger_noMoreFS");
	this.maxRetrigger.getContainerById("TEXTS_POPUP").getLabelById("popups_Fs_max_retrigger_noMoreFS").setText(freeSpinsAddedText);
	this.maxRetrigger.show();
};
popups.RetriggerScreen.prototype.showSimpleRetrigger = function(payload) {
	this.simpleRetrigger.getContainerById("TEXTS_POPUP").show();
	this.simpleRetrigger.getContainerById("TEXTS_POPUP").getLabelById("popups_Fs_retrigger_amount").setText("" + payload.freeSpinsAdded);
	this.simpleRetrigger.show();
};
popups.RetriggerScreen.prototype.hide = function() {
	this.maxRetrigger.getContainerById("TEXTS_POPUP").hide();
	this.simpleRetrigger.getContainerById("TEXTS_POPUP").hide();
	return this.backgroundAnimation.playOutro().then($bind(this,this.onOutroEnd));
};
popups.RetriggerScreen.prototype.onOutroEnd = function(data) {
	this.maxRetrigger.hide();
	this.simpleRetrigger.hide();
	this.backgroundAnimation.detach();
};
popups.RetriggerScreen.prototype.getTextTranslated = function(textId,valuesToShow) {
	return popups.ExternalService.translationManager.stringLookup(textId,valuesToShow);
};
popups.RetriggerScreen.prototype.__class__ = popups.RetriggerScreen;
if(typeof haxe=='undefined') { var haxe = {}; };

haxe.IMap = function() {}
haxe.IMap.prototype = {

	get: function (k) { return {arguments:["*"], returns:"null"};},
	remove: function (k) { return {arguments:["*"], returns:"boolean"};},
	iterator: function () { return {arguments:[], returns:"null"};}
};
if(!haxe.ds) { haxe.ds = {}; };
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
popups.ExternalService.loadedAssets = new _hcmn_.haxe_ds_StringMap();
;
popups.Popups.PATH_POPUP_BASE = "popups-assets/";
;
popups.Popups.VB_MAIN_ID = "popups.viewbuilder.json";
;
popups.Popups.VB_POPUP_ANIMATIONS_ID = "popups_animation.viewbuilder.json";
;
popups.Popups.POPUP_ID = "POPUP";
;
popups.AwardCapScreen.POPUP_AWARD_CUP_ID = "popup_AwardCup";
;
popups.AwardCapScreen.TEXT_CONTAINER_ID = "TEXTS_POPUP";
;
popups.AwardCapScreen.AMOUNT_ID = "popups_AwardCap_amount";
;
popups.AwardCapScreen.ANIMATION_PLACE_ID = "ANIMATION_PLACE";
;
popups.AwardCapScreen.IS_FREESPINS_ID = "popups_AwardCap_isFreespins_finished";
;
popups.AwardCapScreen.IS_BONUS_ID = "popups_AwardCap_isBonusgame_finished";
;
popups.FreeSpinIntroScreen.POPUP_FREESPINS_INTRO_ID = "popup_FSIntro";
;
popups.FreeSpinIntroScreen.TEXT_CONTAINER_ID = "TEXTS_POPUP";
;
popups.FreeSpinIntroScreen.AMOUNT_ID = "popups_Fsintro_amount";
;
popups.FreeSpinIntroScreen.ANIMATION_PLACE_ID = "ANIMATION_PLACE";
;
popups.FreeSpinOutroScreen.AMOUNT_ID = "popups_FsOutro_winAmount";
;
popups.FreeSpinOutroScreen.TEXT_CONTAINER_ID = "TEXTS_POPUP";
;
popups.PressButtonScreen.TEXT_CONTAINER_ID = "TEXTS_POPUP";
;
popups.PressButtonScreen.TEXT_ID = "popup_FSIntro_Start_press";
;
popups.PressButtonScreen.ANIMATION_PLACE_ID = "ANIMATION_PLACE";
;
popups.RetriggerScreen.MAX_AMOUNT_ID = "popups_Fs_max_retrigger_amount";
;
popups.RetriggerScreen.AMOUNT_ID = "popups_Fs_retrigger_amount";
;
popups.RetriggerScreen.NO_MORE_FS_ID = "popups_Fs_max_retrigger_noMoreFS";
;
popups.RetriggerScreen.TEXT_CONTAINER_ID = "TEXTS_POPUP";
;
return {
  exports:popups,
  activator:popups.Activator
};
});
