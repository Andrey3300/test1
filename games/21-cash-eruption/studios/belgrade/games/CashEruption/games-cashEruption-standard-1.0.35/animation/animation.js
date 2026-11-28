define("animation",["autoTestSupport","animationDeclaration","viewBuilderApi","commonControls","componentmodelComponentApi","translationmanagerApi","clientkernelLoaderApi","slotModelApi","uiHelper","winMeterApi","displayEngineApi","animationPort","commonTools","displayEngineUtils","gameLayoutApi","PIXI","BABYLON","clientkernelEventbusApi","clientkernelModulesApi","clientkernelLoggerApi","moneyApi"],
function (autoTestSupport,animationDeclaration,viewBuilderApi,commonControls,componentmodelComponentApi,translationmanagerApi,clientkernelLoaderApi,slotModelApi,uiHelper,winMeterApi,displayEngineApi,animationPort,commonTools,displayEngineUtils,gameLayoutApi,PIXI,BABYLON,clientkernelEventbusApi,clientkernelModulesApi,clientkernelLoggerApi,moneyApi) { "use strict";
function $iterator(o) { if( o instanceof Array ) return function() { return { cur : 0, arr : o, hasNext : function() {return this.cur < this.arr.length;}, next : function() {return this.arr[this.cur++];}}; }; return typeof(o.iterator) == 'function' ? $bind(o,o.iterator) : o.iterator; };;
var $fid = 0;
function $bind(o,m) { if( m == null ) return null; if( m.__id__ == null ) m.__id__ = $fid++; var f; if( o.hx__closures__ == null ) o.hx__closures__ = {}; else f = o.hx__closures__[m.__id__]; if( f == null ) { f = function(){ return f.method.apply(f.scope, arguments); }; f.scope = o; f.method = m; o.hx__closures__[m.__id__] = f; } return f; };
var $_;
var $estr = function() { return _hcmn_.js_Boot.__string_rec(this,''); };
if(typeof animation=='undefined') { var animation = {}; };
animation.Activator = function(context) {
};
animation.Activator = ck_implements(animation.Activator,clientkernelModulesApi.IModuleActivator);
animation.Activator.__interfaces__ = [clientkernelModulesApi.IModuleActivator];
animation.Activator.__name__ = ["animation","Activator"];
animation.Activator.prototype.start = function(context) {
	var services = [viewBuilderApi.IViewBuilderFactory,clientkernelLoaderApi.IAssetRegistry,displayEngineApi.IDisplayProvider];
	context.getServiceTracker(services).then(function(context1) {
		animation.ExternalService.initialize(context1);
		var vbf = context1.getAnyService(viewBuilderApi.IViewBuilderFactory,null);
		animation.ExternalService.viewBuilderFactory = vbf;
		context1.registerService(new animation.AnimationFactory(vbf,context1),animationDeclaration.AnimationDeclaration,null);
	});
};
animation.Activator.prototype.stop = function(context) {
};
animation.Activator.main = function() {
};
animation.Activator.prototype.__class__ = animation.Activator;
animation.Animation = function(context,vbf,configId) {
	this.initialized = false;
	this.layoutPayload = null;
	this.vba = null;
	var _g = this;
	this.context = context;
	this.controlsInjector = new commonControls.ControlsInjector(context);
	this.vbf = vbf;
	this.configId = configId;
	this.port = context.getImplementedPort(animationPort.IAnimationImplementationPort);
	this.layoutPort = context.getUsedPort(gameLayoutApi.IGameLayoutPort);
	this.layoutPort.getUpdateComponentLayout().subscribe($bind(this,this.onUpdateComponentLayout));
	animation.ExternalService.loadConfig(configId,function(vba) {
		_g.vba = vba;
		_g.initialize();
	});
};
animation.Animation.__name__ = ["animation","Animation"];
animation.Animation.prototype.view = null;
animation.Animation.prototype.configId = null;
animation.Animation.prototype.port = null;
animation.Animation.prototype.layoutPort = null;
animation.Animation.prototype.component = null;
animation.Animation.prototype.context = null;
animation.Animation.prototype.vba = null;
animation.Animation.prototype.vbf = null;
animation.Animation.prototype.controller = null;
animation.Animation.prototype.layoutPayload = null;
animation.Animation.prototype.initialized = null;
animation.Animation.prototype.controlsInjector = null;
animation.Animation.prototype.onUpdateComponentLayout = function(e) {
	this.layoutPayload = e.getPayload();
	if(!this.initialized) this.initialize(); else this.updateLayout();
};
animation.Animation.prototype.initialize = function() {
	if(!this.initialized && this.vba != null && this.layoutPayload != null) {
		this.controller = new animation.AnimationController(this);
		this.view = this.vbf.createView(this.vba);
		this.registerAllComponents();
		this.controller.init();
		this.updateLayout();
		this.initialized = true;
	}
};
animation.Animation.prototype.updateLayout = function() {
	this.controller.updateLayout(this.layoutPayload);
	this.layoutPort.getComponentLayoutUpdated().publish(this.context.getInstance());
};
animation.Animation.prototype.registerAllComponents = function() {
	var keys;
	var this1 = this.view.getChildComponents();
	keys = this1.keys();
	if(!keys.hasNext()) keys = this.view.storedConfigs.keys();
	while( keys.hasNext() ) {
		var compId = keys.next();
		var comp = this.idToComponentEnum(compId);
		if(comp != animationPort.AnimationComponent.NONE) this.registerComponent(comp);
	}
};
animation.Animation.prototype.idToComponentEnum = function(id) {
	var ind;
	var _this = _hcmn_.Type.getEnumConstructs(animationPort.AnimationComponent);
	ind = _hcmn_.HxOverrides.indexOf(_this,id,0);
	if(ind < 0) {
		if(animation.Animation.PARENT_COMPONENT_ID.exists(id)) return animation.Animation.PARENT_COMPONENT_ID.get(id);
		return animationPort.AnimationComponent.NONE;
	}
	return _hcmn_.Type.createEnum(animationPort.AnimationComponent,id,null);
};
animation.Animation.prototype.registerComponent = function(componentEnum) {
	this.component = null;
	switch(componentEnum[1]) {
	case 1:
		this.registerContainerComponent(animationPort.AnimationComponent.REEL_BACKGROUND,animation.WinMetterComponent);
		if(animation.ExternalService.isDesktop()) this.registerContainerComponent(animationPort.AnimationComponent.REEL_BACKGROUND,animation.BetPanelAdaptorComponent);
		this.registerContainerComponent(animationPort.AnimationComponent.REEL_BACKGROUND,animation.ReelBackground);
		break;
	case 2:
		this.registerContainerComponent(animationPort.AnimationComponent.REEL_FRAMES_CONTAINER,animation.ReelFrames);
		break;
	case 0:
		this.registerContainerComponent(animationPort.AnimationComponent.ASPECT_FRAME,animation.AnimationComponentViewLogic);
		this.component.hide();
		break;
	case 3:
		this.registerContainerComponent(animationPort.AnimationComponent.LOGO,animation.LogoComponent);
		break;
	case 4:
		this.registerContainerComponent(componentEnum,animation.TreasuresBarComponent,true);
		break;
	case 5:
		this.registerContainerComponent(componentEnum,animation.FlyingFireballs,true);
		break;
	case 6:
		this.registerContainerComponent(componentEnum,animation.BonusPanels,true);
		break;
	case 7:
		this.registerContainerComponent(componentEnum,animation.FreeSpinPanel,true);
		break;
	case 8:
		this.registerContainerComponent(componentEnum,animation.FreeSpinsInfoPanel,true);
		break;
	case 10:
		this.registerContainerComponent(componentEnum,animation.PromoSpinsPanel);
		break;
	default:
		return false;
	}
	return true;
};
animation.Animation.prototype.registerContainerComponent = function(componentEnum,componentClass,isAnimated) {
	if(isAnimated == null) isAnimated = false;
	var name = componentEnum[0];
	var container = this.view.getComponentById(name);
	var keys = this.view.storedConfigs.keys();
	if(container == null && keys.hasNext()) {
		var newComponent = this.view.createContainerFromStoredConfig(name);
		this.view.addChildComponent(newComponent,name);
		container = this.view.getComponentById(name);
	}
	if(container != null) {
		var scalefactor = this.vba.getConfiguration().scalefactor;
		this.component = _hcmn_.Type.createInstance(componentClass,[container,scalefactor,isAnimated]);
		animation.Animation.COMPONENTS.set(componentEnum,this.component);
		if(_hcmn_.js_Boot.__instanceof(this.component,animation.IViewBuilderSetter)) (_hcmn_.js_Boot.__cast(this.component , animation.IViewBuilderSetter)).setViewBuilder(this.view);
		if(_hcmn_.js_Boot.__instanceof(this.component,animation.IAnimationPortSetter)) (_hcmn_.js_Boot.__cast(this.component , animation.IAnimationPortSetter)).setAnimationPort(this.port);
		this.controlsInjector.inject(this.component);
		this.component.init();
	}
};
animation.Animation.prototype.getComponent = function() {
	return this.component;
};
animation.Animation.prototype.isComponent = function(key) {
	return this.getComponent() == this.getComponentByKey(key);
};
animation.Animation.prototype.getComponentByKey = function(key) {
	return animation.Animation.COMPONENTS.get(key);
};
animation.Animation.prototype.getContainerForUpdateLayout = function(layerId,isSubComponent) {
	if(isSubComponent) return this.getInnerDisplayObjectContainer(layerId); else return this.getDisplayObjectContainer(layerId);
};
animation.Animation.prototype.getDisplayObjectContainer = function(layerId) {
	return this.view.getComponentById(layerId).getDisplayObject();
};
animation.Animation.prototype.getInnerDisplayObjectContainer = function(containerId) {
	var $it0 = (function($this) {
		var $r;
		var this1 = $this.view.getChildComponents();
		$r = this1.keys();
		return $r;
	}(this));
	while( $it0.hasNext() ) {
		var compId = $it0.next();
		var comp = this.view.getContainerById(compId).getComponentById(containerId);
		if(comp != null) return comp.getDisplayObject();
	}
	return null;
};
animation.Animation.prototype.__class__ = animation.Animation;
animation.AnimationController = function(animation) {
	this.isAddedToStage = false;
	this.animation = animation;
};
animation.AnimationController.__name__ = ["animation","AnimationController"];
animation.AnimationController.prototype.isAddedToStage = null;
animation.AnimationController.prototype.animation = null;
animation.AnimationController.prototype.init = function() {
	this.animation.port.getAnimationAction().subscribe($bind(this,this.onAnimationAction));
};
animation.AnimationController.prototype.updateLayout = function(layoutPayload) {
	var $it0 = layoutPayload.containers.keys();
	while( $it0.hasNext() ) {
		var layerId = $it0.next();
		var layerPayload = layoutPayload.containers.get(layerId);
		var cfg = layerPayload.configuration;
		var stage;
		var this1 = animation.ExternalService.displayProvider.getStages();
		stage = this1.get(layerPayload.stage);
		var isSubComponent = cfg != null && cfg.subComponent == true;
		var container = this.animation.getContainerForUpdateLayout(layerId,isSubComponent);
		if(!this.isAddedToStage) stage.addChild(container);
		container.setX(layerPayload.left);
		container.setY(layerPayload.top);
		var userData = uiHelper.UiHelper.getSimpleHelper().getUserData(container);
		if(layerPayload.width == null) {
			stage.getCanvas().style.pointerEvents = "none";
			stage.setWidth((_hcmn_.js_Boot.__cast(stage.getCanvas() , HTMLCanvasElement)).width);
			stage.setHeight((_hcmn_.js_Boot.__cast(stage.getCanvas() , HTMLCanvasElement)).height);
			stage.setScaleX(1);
			stage.setScaleY(1);
		} else {
			container.setScaleX(layerPayload.width / userData.viewBuilderW);
			container.setScaleY(layerPayload.height / userData.viewBuilderH);
		}
		container.setZIndex(layerPayload.zIndex);
		this.animation.getComponent().configure(cfg);
	}
	if(!this.isAddedToStage) this.isAddedToStage = true;
};
animation.AnimationController.prototype.onAnimationAction = function(e) {
	var acimationAction = e.getPayload();
	var animationComponent = acimationAction.animationComponent;
	if(this.animation.isComponent(animationComponent)) this.handleAnimationAction(acimationAction);
};
animation.AnimationController.prototype.handleAnimationAction = function(action) {
	var component = this.animation.getComponent();
	component.action(action);
};
animation.AnimationController.prototype.__class__ = animation.AnimationController;
animation.AnimationFactory = function(vbf,context) {
	this.context = context;
	this.vbf = vbf;
};
animation.AnimationFactory = ck_implements(animation.AnimationFactory,clientkernelModulesApi.IService);
animation.AnimationFactory = ck_implements(animation.AnimationFactory,componentmodelComponentApi.IComponentFactory);
animation.AnimationFactory.__interfaces__ = [clientkernelModulesApi.IService,componentmodelComponentApi.IComponentFactory];
animation.AnimationFactory.__name__ = ["animation","AnimationFactory"];
animation.AnimationFactory.prototype.vbf = null;
animation.AnimationFactory.prototype.context = null;
animation.AnimationFactory.prototype.getComponentDeclaration = function() {
	return animationDeclaration.AnimationDeclaration;
};
animation.AnimationFactory.prototype.createComponent = function(context) {
	var cfgId = context.getConfiguration();
	new animation.Animation(context,this.vbf,cfgId);
};
animation.AnimationFactory.prototype.__class__ = animation.AnimationFactory;
animation.ExternalService = function() { };
animation.ExternalService.__name__ = ["animation","ExternalService"];
animation.ExternalService.displayProvider = null;
animation.ExternalService.assetRegistry = null;
animation.ExternalService.variableRegistry = null;
animation.ExternalService.bus = null;
animation.ExternalService.busChanel = null;
animation.ExternalService.logger = null;
animation.ExternalService.viewBuilderFactory = null;
animation.ExternalService.moneyFormatter = null;
animation.ExternalService.moneyValueProvider = null;
animation.ExternalService.uiHelper = null;
animation.ExternalService.translationManager = null;
animation.ExternalService.initialize = function(context) {
	animation.ExternalService.displayProvider = context.getAnyService(displayEngineApi.IDisplayProvider,null);
	animation.ExternalService.assetRegistry = context.getAnyService(clientkernelLoaderApi.IAssetRegistry,null);
	animation.ExternalService.variableRegistry = context.getAnyService(clientkernelLoaderApi.IVariableRegistry,null);
	animation.ExternalService.bus = context.getAnyService(clientkernelEventbusApi.IEventBus,null);
	animation.ExternalService.busChanel = animation.ExternalService.bus.getChannel("GFBus");
	animation.ExternalService.moneyFormatter = context.getAnyService(moneyApi.IMoneyFormatter,null);
	animation.ExternalService.moneyValueProvider = new commonTools.MoneyValueProvider(animation.ExternalService.moneyFormatter);
	var loggerFactory = context.getAnyService(clientkernelLoggerApi.ILoggerFactory,null);
	animation.ExternalService.logger = loggerFactory.getLogger(context.getModule().getSymbolicName());
	animation.ExternalService.uiHelper = uiHelper.UiHelper.getUiHelper(animation.ExternalService.displayProvider);
	animation.ExternalService.translationManager = context.getAnyService(translationmanagerApi.ITranslationManager);
};
animation.ExternalService.getBus = function() {
	return animation.ExternalService.bus;
};
animation.ExternalService.loadVbAssets = function(assetsToBeLoaded,calbackFunction,timeoutToBeLoaded) {
	if(timeoutToBeLoaded == null) timeoutToBeLoaded = 60000;
	animation.ExternalService.load(assetsToBeLoaded,calbackFunction,timeoutToBeLoaded);
};
animation.ExternalService.load = function(assetsToBeLoaded,calbackFunction,timeoutToBeLoaded) {
	if(timeoutToBeLoaded == null) timeoutToBeLoaded = 60000;
	var timeoutId = window.setTimeout(function() {
		animation.ExternalService.logger.error("Would not loaded assets: " + _hcmn_.Std.string(assetsToBeLoaded) + " durin: " + timeoutToBeLoaded + " milliseconds");
	},timeoutToBeLoaded);
	animation.ExternalService.assetRegistry.getAssetsContent(assetsToBeLoaded).then(function(loadedAssets) {
		window.clearTimeout(timeoutId);
		calbackFunction(loadedAssets);
	});
};
animation.ExternalService.loadConfig = function(config_id,configCallback) {
	animation.ExternalService.assetRegistry.getAsset(config_id).getContent().then(function(data) {
		configCallback(data);
	});
};
animation.ExternalService.getAsset = function(id) {
	return animation.ExternalService.assetRegistry.getAsset(id).getContent();
};
animation.ExternalService.isDesktop = function() {
	return !animation.ExternalService.isDevice() && !animation.ExternalService.isMini();
};
animation.ExternalService.isDevice = function() {
	return animation.ExternalService.checkIsDevice("mobile") || animation.ExternalService.checkIsDevice("tablet");
};
animation.ExternalService.isMini = function() {
	return animation.ExternalService.variableRegistry.get("presenttype") == "MIN" || animation.ExternalService.variableRegistry.get("assetPack") == "desktopmini" || animation.ExternalService.variableRegistry.get("assetPack") == "tabletmini";
};
animation.ExternalService.checkIsDevice = function(deviceType) {
	var skin = animation.ExternalService.variableRegistry.get("skin");
	var assetPack = animation.ExternalService.variableRegistry.get("assetPack");
	return skin == deviceType || assetPack == deviceType;
};
animation.ExternalService.prototype.__class__ = animation.ExternalService;

animation.IAnimationComponent = function() {}
animation.IAnimationComponent.prototype = {

	action: function (animAction) { return {arguments:["*"], returns:"void"};},
	init: function () { return {arguments:[], returns:"void"};},
	show: function () { return {arguments:[], returns:"void"};},
	hide: function () { return {arguments:[], returns:"void"};},
	configure: function (config) { return {arguments:["*"], returns:"void"};}
};
animation.AnimationComponentViewLogic = function(container,scalefactor,isAnimated) {
	if(isAnimated == null) isAnimated = false;
	this.container = container;
	this.scalefactor = scalefactor;
	this.isAnimated = isAnimated;
	this.show();
	this.logger = animation.ExternalService.logger;
	this.uiHelper = animation.ExternalService.uiHelper;
};
animation.AnimationComponentViewLogic = ck_implements(animation.AnimationComponentViewLogic,animation.IAnimationComponent);
animation.AnimationComponentViewLogic.__interfaces__ = [animation.IAnimationComponent];
animation.AnimationComponentViewLogic.__name__ = ["animation","AnimationComponentViewLogic"];
animation.AnimationComponentViewLogic.prototype.logger = null;
animation.AnimationComponentViewLogic.prototype.container = null;
animation.AnimationComponentViewLogic.prototype.isAnimated = null;
animation.AnimationComponentViewLogic.prototype.scalefactor = null;
animation.AnimationComponentViewLogic.prototype.stage = null;
animation.AnimationComponentViewLogic.prototype.userData = null;
animation.AnimationComponentViewLogic.prototype.uiHelper = null;
animation.AnimationComponentViewLogic.prototype.init = function() {
};
animation.AnimationComponentViewLogic.prototype.show = function() {
	this.container.show();
};
animation.AnimationComponentViewLogic.prototype.hide = function() {
	this.container.hide();
};
animation.AnimationComponentViewLogic.prototype.action = function(animAction) {
	var _g = animAction.action;
	switch(_g[1]) {
	case 0:
		this.show();
		break;
	case 1:
		this.hide();
		break;
	case 2:
		this.handleAdditionalAction(animAction);
		break;
	}
};
animation.AnimationComponentViewLogic.prototype.handleAdditionalAction = function(animAction) {
};
animation.AnimationComponentViewLogic.prototype.configure = function(config) {
	this.stage = this.container.getDisplayObject().getParent();
	this.userData = this.uiHelper.getUserDataFromVBContainer(this.container);
};
animation.AnimationComponentViewLogic.prototype.__class__ = animation.AnimationComponentViewLogic;
animation.BetPanelAdaptorComponent = function(container,scalefactor) {
	animation.AnimationComponentViewLogic.call(this,container,scalefactor);
	this.waitStageIsPresent($bind(this,this.waitBarAndSetRunAdaptaion));
};
animation.BetPanelAdaptorComponent.__name__ = ["animation","BetPanelAdaptorComponent"];
animation.BetPanelAdaptorComponent.__super__ = animation.AnimationComponentViewLogic;
for(var k in animation.AnimationComponentViewLogic.prototype ) animation.BetPanelAdaptorComponent.prototype[k] = animation.AnimationComponentViewLogic.prototype[k];
animation.BetPanelAdaptorComponent.prototype.layout = null;
animation.BetPanelAdaptorComponent.prototype.bleed = null;
animation.BetPanelAdaptorComponent.prototype.waitStageIsPresent = function(calback) {
	var _g = this;
	commonTools.Await.await(this.getParentIsStageBoolSupplier(),function() {
		calback(_hcmn_.js_Boot.__cast(_g.container.getDisplayObject().getParent() , displayEngineApi.IStage));
	});
};
animation.BetPanelAdaptorComponent.prototype.waitBarAndSetRunAdaptaion = function(stage) {
	var _g = this;
	commonTools.Await.await(this.getChildsIsPresentBoolSupplier(stage,["bp_bar"]),function() {
		_g.adapt(stage.getChildByID("bp_bar"));
	});
};
animation.BetPanelAdaptorComponent.prototype.adapt = function(bpBar) {
	var _g = 0;
	var _g1 = bpBar.getChildren();
	while(_g < _g1.length) {
		var child = _g1[_g];
		++_g;
		var child1 = child;
		if(child1.getName() == "") {
		}
	}
};
animation.BetPanelAdaptorComponent.prototype.getParentIsStageBoolSupplier = function() {
	var _g = this;
	return function() {
		return _hcmn_.Std["is"](_g.container.getDisplayObject().getParent(),displayEngineApi.IStage);
	};
};
animation.BetPanelAdaptorComponent.prototype.getChildsIsPresentBoolSupplier = function(stage,childs) {
	var _g = this;
	return function() {
		return _g.isChildsPresent(stage,childs);
	};
};
animation.BetPanelAdaptorComponent.prototype.isChildsPresent = function(stage,childs) {
	var _g = 0;
	while(_g < childs.length) {
		var childName = childs[_g];
		++_g;
		if(stage.getChildByID(childName) == null) return false;
	}
	return true;
};
animation.BetPanelAdaptorComponent.prototype.__class__ = animation.BetPanelAdaptorComponent;
animation.BonusPanels = function(container,scalefactor,isAnimated) {
	if(isAnimated == null) isAnimated = true;
	this.currentRespinsValue = -1;
	var _g = this;
	animation.AnimationComponentViewLogic.call(this,container,scalefactor,true);
	animation.ExternalService.busChanel.subscribe("slotmodel:abortSpin",function(e) {
		_g.resetCurrentRespinsCount();
	});
	this.collectedPanel = container.getVBAnimationById("collectedPanel");
	this.collectedLabel = this.collectedPanel.getLabelById("bonus_collectedLabel");
	this.grandTreasurePanel = container.getVBAnimationById("grandTreasurePanel");
	this.grandTreasureAmount = this.grandTreasurePanel.getLabelById("bonus_grand_treasureAmount");
	this.grandTreasureLabel = this.grandTreasurePanel.getLabelById("bonus_grand_treasureLabel");
	this.respinsCompletePanel = container.getVBAnimationById("respinsCompletePanel");
	this.respinsRemainingPanel = container.getVBAnimationById("respinsRemainingPanel");
	this.pressStartPanel = container.getVBAnimationById("pressStartPanel");
	this.pressStartLabel = this.pressStartPanel.getLabelById("bonus_press_button");
	this.startButtonContainer = container.getVBAnimationById("BONUS_BUTTON");
	this.startButton = this.startButtonContainer.getButtonById("START_BONUS_BTN");
	this.startButton.getEvents().DOWN().addListener($bind(this,this.onStartClicked));
	this.startButton.disable();
	autoTestSupport.TestSupport.getInstance().onStartBonus($bind(this,this.onStartClicked));
	this.respinsLeftValue = this.respinsRemainingPanel.getLabelById("respinsLeftValue");
	this.respinsLeftLabel = this.respinsRemainingPanel.getLabelById("bonus_respinsLeftLabel");
	this.updateGrandTreasurePanel();
	this.hide();
	this.loadAssets();
};
animation.BonusPanels.__name__ = ["animation","BonusPanels"];
animation.BonusPanels.__super__ = animation.AnimationComponentViewLogic;
for(var k in animation.AnimationComponentViewLogic.prototype ) animation.BonusPanels.prototype[k] = animation.AnimationComponentViewLogic.prototype[k];
animation.BonusPanels.prototype.collectedPanel = null;
animation.BonusPanels.prototype.grandTreasurePanel = null;
animation.BonusPanels.prototype.collectedLabel = null;
animation.BonusPanels.prototype.grandTreasureAmount = null;
animation.BonusPanels.prototype.grandTreasureLabel = null;
animation.BonusPanels.prototype.respinsCompletePanel = null;
animation.BonusPanels.prototype.respinsRemainingPanel = null;
animation.BonusPanels.prototype.pressStartPanel = null;
animation.BonusPanels.prototype.pressStartLabel = null;
animation.BonusPanels.prototype.startButtonContainer = null;
animation.BonusPanels.prototype.startButton = null;
animation.BonusPanels.prototype.respinsLeftValue = null;
animation.BonusPanels.prototype.respinsLeftLabel = null;
animation.BonusPanels.prototype.pressStartTimeout = null;
animation.BonusPanels.prototype.buttonCallback = null;
animation.BonusPanels.prototype.loadedAssets = null;
animation.BonusPanels.prototype.autogenAnimationPool = null;
animation.BonusPanels.prototype.boomAnimation = null;
animation.BonusPanels.prototype.currentRespinsValue = null;
animation.BonusPanels.prototype.loadAssets = function() {
	var _g = this;
	animation.ExternalService.load(["bonus_panels_animation_config_json"],function(loadedAssets) {
		_g.loadedAssets = loadedAssets;
		_g.createAnimationPool(loadedAssets);
		_g.createBoomAnimation();
	});
};
animation.BonusPanels.prototype.playBoomAnimation = function() {
	var _g = this;
	animation.ExternalService.busChanel.publish("bonus:onRespinsRefilled",null);
	this.boomAnimation.getDisplayObject().setVisible(true);
	this.boomAnimation.gotoAndPlay(false,"bonus_start");
	this.boomAnimation.addEventListener("bonus_end",function() {
		_g.boomAnimation.getDisplayObject().setVisible(false);
		_g.boomAnimation.stop();
		_g.boomAnimation.removeEventListener("bonus_end");
	});
};
animation.BonusPanels.prototype.createBoomAnimation = function() {
	this.boomAnimation = this.autogenAnimationPool.getFromPool("BONUS_ANIMATION");
	this.boomAnimation.getDisplayObject().setVisible(false);
	var placeholder = this.respinsRemainingPanel.getVBAnimationById("target_point");
	placeholder.getDisplayObject().addChild(this.boomAnimation.getDisplayObject());
};
animation.BonusPanels.prototype.onStartClicked = function() {
	this.startButton.disable();
	this.startButton.getDisplayObject().setVisible(false);
	animation.ExternalService.busChanel.publish("bonus:onStartClicked",null);
	if(this.buttonCallback != null) {
		this.buttonCallback();
		this.buttonCallback = null;
	}
};
animation.BonusPanels.prototype.updateGrandTreasurePanel = function() {
	this.grandTreasureAmount.setText(animation.ExternalService.translationManager.stringLookup("bonus_grand_treasureAmount",[animation.BonusPanels.GRAND_TREASURE_TOTAL_AMOUNT]));
};
animation.BonusPanels.prototype.updateCollectedValue = function(value) {
	this.collectedLabel.setText(animation.ExternalService.translationManager.stringLookup("bonus_collectedLabel",[value]));
};
animation.BonusPanels.prototype.handleAdditionalAction = function(animAction) {
	var data = animAction.data;
	if(data.state != null) this.updateBottomPanelsState(data.state);
	if(data.collectedCount != null) this.updateCollectedValue(data.collectedCount);
	if(data.respinsCount != null) this.updateRespinsRemaining(data.respinsCount);
	if(data.cb != null) this.buttonCallback = data.cb;
};
animation.BonusPanels.prototype.updateBottomPanelsState = function(stateId) {
	switch(stateId[1]) {
	case 0:
		this.showPressStart();
		break;
	case 1:
		this.showRespinsRemaining();
		break;
	case 2:
		this.showRespinsComplete();
		break;
	}
};
animation.BonusPanels.prototype.resetBottomContainers = function() {
	this.stopPressStartBlinkAnimation();
	this.respinsCompletePanel.getDisplayObject().setVisible(false);
	this.respinsRemainingPanel.getDisplayObject().setVisible(false);
	this.pressStartPanel.getDisplayObject().setVisible(false);
};
animation.BonusPanels.prototype.resetCurrentRespinsCount = function() {
	this.currentRespinsValue = -1;
};
animation.BonusPanels.prototype.showPressStart = function() {
	this.resetCurrentRespinsCount();
	this.resetBottomContainers();
	this.pressStartPanel.getDisplayObject().setVisible(true);
	this.pressStartLabel.getDisplayObject().setVisible(true);
	this.playPressStartBlinkAnimation();
	this.startButton.enable();
	this.startButton.getDisplayObject().setVisible(true);
 _hcmn_.haxe_Timer.delay(function() {
		autoTestSupport.TestSupport.getInstance().onBonusReadyToStart(autoTestSupport.TestSupport.START_BONUS_INSTANCE_ID);
	},500);
};
animation.BonusPanels.prototype.playPressStartBlinkAnimation = function() {
	this.pressStartTimeout = window.setTimeout($bind(this,this.onPressStartBlink),animation.BonusPanels.PRESS_START_BLINK_DELAY);
};
animation.BonusPanels.prototype.stopPressStartBlinkAnimation = function() {
	window.clearTimeout(this.pressStartTimeout);
};
animation.BonusPanels.prototype.onPressStartBlink = function() {
	var isVisible = !this.pressStartLabel.getDisplayObject().getVisible();
	this.pressStartLabel.getDisplayObject().setVisible(isVisible);
	this.playPressStartBlinkAnimation();
};
animation.BonusPanels.prototype.showRespinsRemaining = function() {
	this.resetBottomContainers();
	this.respinsRemainingPanel.getDisplayObject().setVisible(true);
};
animation.BonusPanels.prototype.updateRespinsRemaining = function(value) {
	var numValue = _hcmn_.Std.parseInt(value);
	this.checkRespinsRefilled(numValue);
	var isVisible = numValue > 0;
	this.respinsLeftValue.getDisplayObject().setVisible(isVisible);
	this.respinsLeftLabel.getDisplayObject().setVisible(isVisible);
	if(isVisible) {
		this.respinsLeftValue.setText(value);
		this.respinsLeftLabel.setText(animation.ExternalService.translationManager.stringLookup(animation.BonusPanels.RESPINS_LEFT_LABEL_IDS[numValue]));
	}
};
animation.BonusPanels.prototype.checkRespinsRefilled = function(numValue) {
	if(this.currentRespinsValue != -1 && numValue > this.currentRespinsValue) this.playBoomAnimation();
	this.currentRespinsValue = numValue;
};
animation.BonusPanels.prototype.showRespinsComplete = function() {
	animation.ExternalService.busChanel.publish("bonus:onRespinsComplete",null);
	this.resetBottomContainers();
	this.respinsCompletePanel.getDisplayObject().setVisible(true);
};
animation.BonusPanels.prototype.updateLayout = function(config) {
	if(config != null) {
		var startButtonScale;
		if(config.StartButtonScale != null) startButtonScale = _hcmn_.Std.parseFloat(config.StartButtonScale); else startButtonScale = 1;
		var startButtonX;
		if(config.StartButtonX != null) startButtonX = _hcmn_.Std.parseFloat(config.StartButtonX); else startButtonX = 0;
		var startButtonY;
		if(config.StartButtonY != null) startButtonY = _hcmn_.Std.parseFloat(config.StartButtonY); else startButtonY = 0;
		uiHelper.ViewBuilderContainerExtension.setScale(this.startButtonContainer,startButtonScale);
		uiHelper.ViewBuilderContainerExtension.setPos(this.startButtonContainer,startButtonX,startButtonY);
	}
};
animation.BonusPanels.prototype.configure = function(config) {
	this.updateLayout(config);
};
animation.BonusPanels.prototype.createAnimationPool = function(loadedAssets) {
	var viewBuilderFactory = animation.ExternalService.viewBuilderFactory;
	var viewBuilderCache = new _hcmn_.haxe_ds_StringMap();
	var viewBuilderContainerProvider = new uiHelper.ViewBuilderContainerProvider(viewBuilderFactory,loadedAssets,viewBuilderCache);
	var animationProvider = new uiHelper.VBAnimationComponentProvider(viewBuilderContainerProvider);
	this.autogenAnimationPool = new uiHelper.AutogenAnimationPool(animationProvider,new commonTools.Pool());
};
animation.BonusPanels.prototype.__class__ = animation.BonusPanels;
animation.FlyingFireballs = function(container,scalefactor,isAnimated) {
	if(isAnimated == null) isAnimated = true;
	this.currentWin = 0;
	this.totalWin = 0;
	this.winCounter = new commonTools.WinCounter();
	this.fireballDelay = 0;
	this.currentFireballTween = null;
	this.fireballPositions = null;
	this.fireballGotoPoint = new displayEngineApi.Point();
	this.config = null;
	var _g = this;
	animation.AnimationComponentViewLogic.call(this,container,scalefactor,true);
	this.currentOrientation = animation.FlyingFireballs.HORIZONTAL_ORIENTATION;
	this.fireballBlur = container.getVBAnimationById("fireball_blur");
	this.fireballBlur.getDisplayObject().setVisible(false);
	this.winnerPanel = container.getVBAnimationById("winner_panel");
	this.grandTreasureWinner = this.winnerPanel.getVBAnimationById("grand_treasure_winner");
	this.cashEruptionWinner = this.winnerPanel.getVBAnimationById("cash_eruption_winner");
	this.winLabel = container.getVBAnimationById("win_label");
	this.valueContainer = this.winLabel.getContainerById("winner_value_container");
	this.updateValueText("");
	this.updateGotoPoint();
	this.showWinnerPanel(animation.FlyingFireballs.CASH_ERUPTION);
	this.hide();
	this.winCounter.setOnStepCallback(function(value) {
		var formattedStr = animation.ExternalService.moneyValueProvider.provide("" + _hcmn_.Math.max(0.01,value)).format(2);
		_g.updateValueText(formattedStr);
	});
	animation.ExternalService.loadConfig("flying_fireballs_definition_config_json",function(config) {
		_g.config = config;
		_g.loadAssets();
	});
};
animation.FlyingFireballs.__name__ = ["animation","FlyingFireballs"];
animation.FlyingFireballs.__super__ = animation.AnimationComponentViewLogic;
for(var k in animation.AnimationComponentViewLogic.prototype ) animation.FlyingFireballs.prototype[k] = animation.AnimationComponentViewLogic.prototype[k];
animation.FlyingFireballs.prototype.config = null;
animation.FlyingFireballs.prototype.fireballBlur = null;
animation.FlyingFireballs.prototype.winLabel = null;
animation.FlyingFireballs.prototype.winnerPanel = null;
animation.FlyingFireballs.prototype.grandTreasureWinner = null;
animation.FlyingFireballs.prototype.cashEruptionWinner = null;
animation.FlyingFireballs.prototype.valueContainer = null;
animation.FlyingFireballs.prototype.fireballGotoPoint = null;
animation.FlyingFireballs.prototype.fireballPositions = null;
animation.FlyingFireballs.prototype.currentFireballIndex = null;
animation.FlyingFireballs.prototype.currentOrientation = null;
animation.FlyingFireballs.prototype.currentFireballTween = null;
animation.FlyingFireballs.prototype.loadedAssets = null;
animation.FlyingFireballs.prototype.autogenAnimationPool = null;
animation.FlyingFireballs.prototype.hitAnimation = null;
animation.FlyingFireballs.prototype.fireballDelay = null;
animation.FlyingFireballs.prototype.winCounter = null;
animation.FlyingFireballs.prototype.totalWin = null;
animation.FlyingFireballs.prototype.currentWin = null;
animation.FlyingFireballs.prototype.showWinnerPanel = function(type) {
	this.grandTreasureWinner.getDisplayObject().setVisible(type == animation.FlyingFireballs.GRAND_TREASURE);
	this.cashEruptionWinner.getDisplayObject().setVisible(type == animation.FlyingFireballs.CASH_ERUPTION);
};
animation.FlyingFireballs.prototype.loadAssets = function() {
	var _g = this;
	animation.ExternalService.load(["flying_fireballs_animation_config_json"],function(loadedAssets) {
		_g.loadedAssets = loadedAssets;
		_g.createAnimationPool(loadedAssets);
		_g.createHitAnimation();
	});
};
animation.FlyingFireballs.prototype.createAnimationPool = function(loadedAssets) {
	var viewBuilderFactory = animation.ExternalService.viewBuilderFactory;
	var viewBuilderCache = new _hcmn_.haxe_ds_StringMap();
	var viewBuilderContainerProvider = new uiHelper.ViewBuilderContainerProvider(viewBuilderFactory,loadedAssets,viewBuilderCache);
	var animationProvider = new uiHelper.VBAnimationComponentProvider(viewBuilderContainerProvider);
	this.autogenAnimationPool = new uiHelper.AutogenAnimationPool(animationProvider,new commonTools.Pool());
};
animation.FlyingFireballs.prototype.createHitAnimation = function() {
	this.hitAnimation = this.autogenAnimationPool.getFromPool("BONUS_ANIMATION");
	this.hitAnimation.getDisplayObject().setVisible(false);
	var placeholder = this.winnerPanel.getVBAnimationById("anim_container");
	placeholder.getDisplayObject().addChild(this.hitAnimation.getDisplayObject());
};
animation.FlyingFireballs.prototype.handleAdditionalAction = function(animAction) {
	this.fireballPositions = animAction.data.fireballPositions;
	this.totalWin = animAction.data.totalWin;
	this.currentWin = 0;
	this.currentFireballIndex = 0;
	this.fireballDelay = 0;
	this.updateValueText("");
	this.winCounter.setTargetValue(0);
	if(animAction.data.grandTreasureWin > 0) {
		this.showWinnerPanel(animation.FlyingFireballs.GRAND_TREASURE);
		animation.ExternalService.busChanel.publish("flyingfireballs:onGrandTreasureWin",null);
		this.playGrandTreasureWin(animAction.data.grandTreasureWin);
	} else {
		this.showWinnerPanel(animation.FlyingFireballs.CASH_ERUPTION);
		this.playNextFireball();
	}
};
animation.FlyingFireballs.prototype.playGrandTreasureWin = function(win) {
	var _g = this;
	this.addToCurrentWin(win);
 _hcmn_.haxe_Timer.delay(function() {
		_g.winCounter.countUp(_g.currentWin,_g.config.grandTreasureCounterTime,_g.config.grandTreasureCounterSteps);
		_g.winCounter.setOnFinishCallback($bind(_g,_g.onGrandTreasureWinCounterEnd));
	},this.config.grandTreasureIntroDelay);
};
animation.FlyingFireballs.prototype.addToCurrentWin = function(win) {
	this.currentWin += win;
	if(this.currentWin > this.totalWin) {
		this.currentWin = this.totalWin;
		haxe.Log.trace("Got sum of fireball values greater than total win: " + this.currentWin + " > " + this.totalWin,{ fileName : "FlyingFireballs.hx", lineNumber : 157, className : "components.animation.components.FlyingFireballs", methodName : "addToCurrentWin"});
	}
};
animation.FlyingFireballs.prototype.onGrandTreasureWinCounterEnd = function(value) {
	var _g = this;
	this.winCounter.setOnFinishCallback(null);
 _hcmn_.haxe_Timer.delay(function() {
		_g.playNextFireball();
	},this.config.grandTreasureExitDelay);
};
animation.FlyingFireballs.prototype.updateGotoPoint = function() {
	var targetMarker = this.container.getVBAnimationById("target_point");
	this.fireballGotoPoint.x = targetMarker.getDisplayObject().getX();
	this.fireballGotoPoint.y = targetMarker.getDisplayObject().getY();
};
animation.FlyingFireballs.prototype.playNextFireball = function() {
	if(this.currentFireballIndex < this.fireballPositions.length) _hcmn_.haxe_Timer.delay($bind(this,this.onFireballDelay),this.fireballDelay); else this.onFireballsEnd();
};
animation.FlyingFireballs.prototype.onFireballsEnd = function() {
	animation.ExternalService.busChanel.publish("flyingfireballs:onCounterEnd",null);
 _hcmn_.haxe_Timer.delay(function() {
		animation.ExternalService.busChanel.publish("flyingfireballs:onEnd",null);
	},this.config.exitDelay);
};
animation.FlyingFireballs.prototype.onFireballDelay = function() {
	var fireballPosition = this.fireballPositions[this.currentFireballIndex];
	var fromPos = this.getCellPosition(fireballPosition.reelId,fireballPosition.cellId);
	animation.ExternalService.busChanel.publish("flyingfireballs:onFireballFlyStart",{ reelId : fireballPosition.reelId, cellId : fireballPosition.cellId, isBig : fireballPosition.isBig});
	animation.ExternalService.busChanel.publish("flyingfireballs:onFireballFly_" + (fireballPosition.reelId + 1),null);
	this.playFireballTweenAnim(fromPos,this.fireballGotoPoint,fireballPosition.isBig);
};
animation.FlyingFireballs.prototype.playFireballTweenAnim = function(from,to,isBig) {
	var fireballBlurDO = this.fireballBlur.getDisplayObject();
	fireballBlurDO.setX(from.x);
	fireballBlurDO.setY(from.y);
	fireballBlurDO.setVisible(true);
	var scaleFrom;
	if(isBig) scaleFrom = 3; else scaleFrom = 1;
	fireballBlurDO.setScale(scaleFrom / this.scalefactor);
	var time = this.getTweenTime(from,to);
	this.fireballDelay = _hcmn_.Math.round(_hcmn_.Math.max(0,this.config.fireballDelay - time));
	this.currentFireballTween = displayEngineUtils.TweenX.to(fireballBlurDO,{ scaleX : 1 / this.scalefactor, scaleY : 1 / this.scalefactor, x : to.x, y : to.y},time,null,null,null,null,null,null,null,{ fileName : "FlyingFireballs.hx", lineNumber : 206, className : "components.animation.components.FlyingFireballs", methodName : "playFireballTweenAnim"}).ease(displayEngineUtils.EaseX.linear).onFinish($bind(this,this.onFireballHit));
};
animation.FlyingFireballs.prototype.getTweenTime = function(from,to) {
	var dx = to.x - from.x;
	var dy = to.y - from.y;
	var dist = _hcmn_.Math.sqrt(dx * dx + dy * dy);
	return dist * this.config.fireballSpeed;
};
animation.FlyingFireballs.prototype.onFireballHit = function() {
	animation.ExternalService.busChanel.publish("flyingfireballs:onHit",null);
	this.currentFireballTween = null;
	this.fireballBlur.getDisplayObject().setVisible(false);
	this.winCounter.stop();
	this.addToCurrentWin(this.fireballPositions[this.currentFireballIndex].value);
	this.winCounter.countUp(this.currentWin,this.config.counterTime,this.config.counterSteps);
	this.currentFireballIndex++;
	this.playHitAnimation();
	this.playNextFireball();
};
animation.FlyingFireballs.prototype.playHitAnimation = function() {
	var _g = this;
	this.hitAnimation.getDisplayObject().setVisible(true);
	this.hitAnimation.gotoAndPlay(false,"bonus_start");
	this.hitAnimation.addEventListener("bonus_end",function() {
		_g.hitAnimation.getDisplayObject().setVisible(false);
		_g.hitAnimation.stop();
		_g.hitAnimation.removeEventListener("bonus_end");
	});
	var valueContainerDO = this.valueContainer.getDisplayObject();
	valueContainerDO.setScale(1);
	var scale = this.config.valueLabelZoomTo;
	displayEngineUtils.TweenX.to(valueContainerDO,{ scaleX : scale, scaleY : scale},this.config.valueLabelTweenTime,null,null,null,null,null,null,null,{ fileName : "FlyingFireballs.hx", lineNumber : 240, className : "components.animation.components.FlyingFireballs", methodName : "playHitAnimation"}).ease(displayEngineUtils.EaseX.cubicInOut).repeat(2).yoyo();
};
animation.FlyingFireballs.prototype.getCellPosition = function(i,j) {
	var x = i * (this.config.cellWidth + this.config.reelLeftMargin) + this.config.cellWidth * 0.5;
	var y = j * (this.config.cellHeight + this.config.cellSpacing) + this.config.cellHeight * 0.5;
	return new displayEngineApi.Point(x,y);
};
animation.FlyingFireballs.prototype.updateValueText = function(value) {
	var valueText = this.valueContainer.getLabelById("bonus_winner_value_text");
	valueText.setText(value);
};
animation.FlyingFireballs.prototype.onOrientationChange = function() {
	this.updateGotoPoint();
	if(this.currentFireballTween != null) {
		this.currentFireballTween.stop();
		this.onFireballHit();
	}
};
animation.FlyingFireballs.prototype.updateLayout = function(config) {
	if(config != null) {
		var targetPointX;
		if(config.targetPointX != null) targetPointX = parseFloat(config.targetPointX); else targetPointX = 0;
		var targetPointY;
		if(config.targetPointY != null) targetPointY = parseFloat(config.targetPointY); else targetPointY = 0;
		var panelPosY;
		if(config.panelPosY != null) panelPosY = parseFloat(config.panelPosY); else panelPosY = 0;
		var panelScale;
		if(config.panelScale != null) panelScale = parseFloat(config.panelScale); else panelScale = 1;
		if(this.winnerPanel != null) {
			var winnerPanelDO = this.winnerPanel.getDisplayObject();
			winnerPanelDO.setScale(panelScale);
			winnerPanelDO.setY(panelPosY);
		}
		if(this.winLabel != null) {
			var winLabelDO = this.winLabel.getDisplayObject();
			winLabelDO.setScale(panelScale);
			winLabelDO.setY(panelPosY);
		}
		var targetMarker = this.container.getVBAnimationById("target_point");
		targetMarker.getDisplayObject().setX(targetPointX);
		targetMarker.getDisplayObject().setY(targetPointY);
		this.updateGotoPoint();
	}
};
animation.FlyingFireballs.prototype.configure = function(config) {
	this.updateLayout(config);
	if(!config || config.type == this.currentOrientation) return;
	if(config.type == animation.FlyingFireballs.HORIZONTAL_ORIENTATION) this.onOrientationChange(); else if(config.type == animation.FlyingFireballs.VERTICAL_ORIENTATION) this.onOrientationChange();
	this.currentOrientation = config.type;
};
animation.FlyingFireballs.prototype.__class__ = animation.FlyingFireballs;
animation.FreeSpinPanel = function(container,scalefactor,isAnimated) {
	if(isAnimated == null) isAnimated = true;
	animation.AnimationComponentViewLogic.call(this,container,scalefactor,false);
	this.winAmountLabel = this.getLabel("BONUS_WIN","freespin_panel_win_amount");
	this.spinCounterLabel = this.getLabel("SPINS_PLAYED","freespin_panel_counter_value");
	this.totalBetLabel = this.getLabel("BALANCE_DISPLAY","freespin_panel_balance_value");
	this.hide();
};
animation.FreeSpinPanel.__name__ = ["animation","FreeSpinPanel"];
animation.FreeSpinPanel.__super__ = animation.AnimationComponentViewLogic;
for(var k in animation.AnimationComponentViewLogic.prototype ) animation.FreeSpinPanel.prototype[k] = animation.AnimationComponentViewLogic.prototype[k];
animation.FreeSpinPanel.prototype.winAmountLabel = null;
animation.FreeSpinPanel.prototype.spinCounterLabel = null;
animation.FreeSpinPanel.prototype.totalBetLabel = null;
animation.FreeSpinPanel.prototype.getLabel = function(containerId,labelId) {
	var labelContainer = this.container.getContainerById(containerId);
	return labelContainer.getLabelById(labelId);
};
animation.FreeSpinPanel.prototype.hide = function() {
	this.winAmountLabel.setText("");
	animation.AnimationComponentViewLogic.prototype.hide.call(this);
};
animation.FreeSpinPanel.prototype.handleAdditionalAction = function(animAction) {
	haxe.Log.trace("[LNios] FreeSpinPanel handleAdditionalAction: ",{ fileName : "FreeSpinPanel.hx", lineNumber : 32, className : "components.animation.components.FreeSpinPanel", methodName : "handleAdditionalAction", customParams : [animAction]});
	haxe.Log.trace("[LNios] FreeSpinPanel winAmount: ",{ fileName : "FreeSpinPanel.hx", lineNumber : 33, className : "components.animation.components.FreeSpinPanel", methodName : "handleAdditionalAction", customParams : [animAction.data.winAmount]});
	var winAmount = animAction.data.winAmount;
	if(winAmount != null) this.winAmountLabel.setText(winAmount);
	var counter = animAction.data.counter;
	if(counter != null) this.spinCounterLabel.setText(counter);
	var totalBet = animAction.data.totalBet;
	if(totalBet != null) this.totalBetLabel.setText(totalBet);
};
animation.FreeSpinPanel.prototype.__class__ = animation.FreeSpinPanel;
animation.FreeSpinsInfoPanel = function(container,scalefactor,isAnimated) {
	this.initialRun = true;
	this.symbols = new _hcmn_.haxe_ds_StringMap();
	animation.AnimationComponentViewLogic.call(this,container,scalefactor,isAnimated);
	animation.ExternalService.loadVbAssets(["freespin_static_info_panel_config_json","reels_graphics.viewbuilder_json"],$bind(this,this.initAssets));
};
animation.FreeSpinsInfoPanel.__name__ = ["animation","FreeSpinsInfoPanel"];
animation.FreeSpinsInfoPanel.__super__ = animation.AnimationComponentViewLogic;
for(var k in animation.AnimationComponentViewLogic.prototype ) animation.FreeSpinsInfoPanel.prototype[k] = animation.AnimationComponentViewLogic.prototype[k];
animation.FreeSpinsInfoPanel.prototype.animation = null;
animation.FreeSpinsInfoPanel.prototype.staticScroll = null;
animation.FreeSpinsInfoPanel.prototype.symbolsContainer = null;
animation.FreeSpinsInfoPanel.prototype.holderContainer = null;
animation.FreeSpinsInfoPanel.prototype.symbols = null;
animation.FreeSpinsInfoPanel.prototype.symbol = null;
animation.FreeSpinsInfoPanel.prototype.initialRun = null;
animation.FreeSpinsInfoPanel.prototype.initAssets = function(data) {
	var freeSpinInfoPanel = animation.ExternalService.viewBuilderFactory.createView(_hcmn_.__map_reserved.freespin_static_info_panel_config_json != null?data.getReserved("freespin_static_info_panel_config_json"):data.h["freespin_static_info_panel_config_json"]);
	this.symbolsContainer = animation.ExternalService.viewBuilderFactory.createView(_hcmn_.__map_reserved["reels_graphics.viewbuilder_json"] != null?data.getReserved("reels_graphics.viewbuilder_json"):data.h["reels_graphics.viewbuilder_json"]);
	this.staticScroll = freeSpinInfoPanel.getComponentById("FREE_SPIN_INFO_PANEL");
	this.container.addChildComponent(this.staticScroll,"static_Scroll");
	this.holderContainer = this.staticScroll.getDisplayObject().getChildByName("bs_holder");
	this.staticScroll.hide();
	this.animation = this.container.getVBAnimationById("ANIMATION_CONTENT");
};
animation.FreeSpinsInfoPanel.prototype.show = function() {
	var _g = this;
	animation.AnimationComponentViewLogic.prototype.show.call(this);
	if(this.initialRun) {
		this.initialRun = false;
		return;
	}
	if(this.staticScroll.getDisplayObject().getVisible()) return;
	this.animation.addEventListener("intro_end",function() {
		_g.animation.stop();
		_g.staticScroll.show();
		_g.symbol.setX(_g.symbol.getWidth() * -0.5);
		_g.symbol.setY(_g.symbol.getHeight() * -0.5);
		_g.symbol.setScale(2 / _g.scalefactor);
		displayEngineUtils.TweenX.to(_g.symbol,{ x : 0, y : 0, scaleX : 1 / _g.scalefactor, scaleY : 1 / _g.scalefactor},500,null,null,null,null,null,null,null,{ fileName : "FreeSpinsInfoPanel.hx", lineNumber : 56, className : "components.animation.components.FreeSpinsInfoPanel", methodName : "show"}).ease(displayEngineUtils.EaseX.cubicInOut);
		if(_g.symbol != null) {
			_g.holderContainer.removeChildAt(0);
			_g.holderContainer.addChild(_g.symbol);
		}
	});
	uiHelper.VBAnimationExtension.goFrom(this.animation,"intro_start");
};
animation.FreeSpinsInfoPanel.prototype.handleAdditionalAction = function(animAction) {
	animation.AnimationComponentViewLogic.prototype.handleAdditionalAction.call(this,animAction);
	haxe.Log.trace("[LNios] FreeSpinsInfoPanel handleAdditionalAction: ",{ fileName : "FreeSpinsInfoPanel.hx", lineNumber : 67, className : "components.animation.components.FreeSpinsInfoPanel", methodName : "handleAdditionalAction", customParams : [animAction]});
	this.symbol = this.getSymbol(animAction.data);
};
animation.FreeSpinsInfoPanel.prototype.getSymbol = function(symbolId) {
	if(!this.symbols.exists(symbolId)) {
		var symbolContainer = this.symbolsContainer.createContainerFromStoredConfig(symbolId);
		var symbol = symbolContainer.getDisplayObject().getChildAt(0);
		this.symbols.set(symbolId,symbol);
	}
	return this.symbols.get(symbolId);
};
animation.FreeSpinsInfoPanel.prototype.hide = function() {
	this.hideWithAnim();
};
animation.FreeSpinsInfoPanel.prototype.hideWithAnim = function() {
	this.animation.addEventListener("outro_end",$bind(this,this.onOutroEnd));
	uiHelper.VBAnimationExtension.goFrom(this.animation,"outro_start");
	this.staticScroll.hide();
};
animation.FreeSpinsInfoPanel.prototype.onOutroEnd = function() {
	this.animation.stop();
	animation.AnimationComponentViewLogic.prototype.hide.call(this);
};
animation.FreeSpinsInfoPanel.prototype.__class__ = animation.FreeSpinsInfoPanel;
animation.LogoComponent = function(container,scalefactor,isAnimated) {
	if(isAnimated == null) isAnimated = true;
	this.playTimeoutId = 0;
	animation.AnimationComponentViewLogic.call(this,container,scalefactor,true);
	this.hLogo = container.getVBAnimationById("LOGOHEADER_H");
	this.vLogo = container.getVBAnimationById("LOGOHEADER_V");
	this.hLogo.show();
	this.vLogo.hide();
	this.logoheader = this.hLogo;
	this.hLogo.addEventListener(animation.LogoComponent.ANIMATION_END_EVENT,$bind(this,this.onAnimationEndHandler));
	this.currentOrientation = "horizontal";
	this.playAnimation();
};
animation.LogoComponent.__name__ = ["animation","LogoComponent"];
animation.LogoComponent.__super__ = animation.AnimationComponentViewLogic;
for(var k in animation.AnimationComponentViewLogic.prototype ) animation.LogoComponent.prototype[k] = animation.AnimationComponentViewLogic.prototype[k];
animation.LogoComponent.prototype.logoheader = null;
animation.LogoComponent.prototype.hLogo = null;
animation.LogoComponent.prototype.vLogo = null;
animation.LogoComponent.prototype.playTimeoutId = null;
animation.LogoComponent.prototype.currentOrientation = null;
animation.LogoComponent.prototype.onAnimationEndHandler = function() {
	this.pauseAnimation();
	var timeout = (_hcmn_.Std.random(10) + 5) * 1000;
	this.playTimeoutId = _hcmn_.haxe_Timer.delay($bind(this,this.playAnimation),timeout);
};
animation.LogoComponent.prototype.playAnimation = function() {
	this.logoheader.play(false);
};
animation.LogoComponent.prototype.pauseAnimation = function() {
	this.logoheader.gotoAndStop(false,"firstFrame");
	this.playTimeoutId = null;
};
animation.LogoComponent.prototype.configure = function(config) {
	if(!config || config.type == this.currentOrientation) return;
	this.pauseAnimation();
	this.logoheader.removeEventListener(animation.LogoComponent.ANIMATION_END_EVENT);
	var _g = config.type;
	switch(_g) {
	case "horizontal":
		this.hLogo.show();
		this.vLogo.hide();
		this.logoheader = this.hLogo;
		break;
	case "vertical":
		this.hLogo.hide();
		this.vLogo.show();
		this.logoheader = this.vLogo;
		break;
	}
	this.currentOrientation = config.type;
	this.logoheader.addEventListener(animation.LogoComponent.ANIMATION_END_EVENT,$bind(this,this.onAnimationEndHandler));
	this.playAnimation();
};
animation.LogoComponent.prototype.__class__ = animation.LogoComponent;
animation.PromoSpinsPanel = function(container,scalefactor,isAnimated) {
	if(isAnimated == null) isAnimated = true;
	animation.AnimationComponentViewLogic.call(this,container,scalefactor,isAnimated);
	this.label = container.getLabelById("PromotionalSpinsLeft");
	this.hide();
};
animation.PromoSpinsPanel.__name__ = ["animation","PromoSpinsPanel"];
animation.PromoSpinsPanel.__super__ = animation.AnimationComponentViewLogic;
for(var k in animation.AnimationComponentViewLogic.prototype ) animation.PromoSpinsPanel.prototype[k] = animation.AnimationComponentViewLogic.prototype[k];
animation.PromoSpinsPanel.prototype.label = null;
animation.PromoSpinsPanel.prototype.hide = function() {
	this.label.setText("");
	animation.AnimationComponentViewLogic.prototype.hide.call(this);
};
animation.PromoSpinsPanel.prototype.handleAdditionalAction = function(animAction) {
	haxe.Log.trace("[LNios] PromoSpinsPanel handleAdditionalAction: ",{ fileName : "PromoSpinsPanel.hx", lineNumber : 22, className : "components.animation.components.PromoSpinsPanel", methodName : "handleAdditionalAction", customParams : [animAction]});
	var promoSpinsText = animAction.data;
	this.label.setText(promoSpinsText);
};
animation.PromoSpinsPanel.prototype.__class__ = animation.PromoSpinsPanel;
animation.ReelBackground = function(container,scalefactor,isAnimated) {
	if(isAnimated == null) isAnimated = true;
	animation.AnimationComponentViewLogic.call(this,container,scalefactor,false);
	container.getContainerById(animation.ReelBackground.BASE_BACKGROUND).show();
	container.getContainerById(animation.ReelBackground.FS_BACKGROUND).hide();
};
animation.ReelBackground.__name__ = ["animation","ReelBackground"];
animation.ReelBackground.__super__ = animation.AnimationComponentViewLogic;
for(var k in animation.AnimationComponentViewLogic.prototype ) animation.ReelBackground.prototype[k] = animation.AnimationComponentViewLogic.prototype[k];
animation.ReelBackground.prototype.action = function(animAction) {
	var _g = animAction.action;
	switch(_g[1]) {
	case 0:
		this.show();
		if(animAction.data != null) this.showSkin(animAction.data);
		break;
	case 1:
		this.hide();
		break;
	default:
	}
};
animation.ReelBackground.prototype.showSkin = function(data) {
	var skin = data;
	if(skin == animationPort.BonusSkin.NONE || skin == animationPort.BonusSkin.BONUS_FROM_BASE_GAME) {
		this.container.getContainerById(animation.ReelBackground.BASE_BACKGROUND).show();
		this.container.getContainerById(animation.ReelBackground.FS_BACKGROUND).hide();
	} else if(skin == animationPort.BonusSkin.FREE_SPIN || skin == animationPort.BonusSkin.BONUS_FROM_FREE_SPIN) {
		this.container.getContainerById(animation.ReelBackground.BASE_BACKGROUND).hide();
		this.container.getContainerById(animation.ReelBackground.FS_BACKGROUND).show();
	}
};
animation.ReelBackground.prototype.__class__ = animation.ReelBackground;
animation.ReelFrames = function(container,scalefactor,isAnimated) {
	if(isAnimated == null) isAnimated = true;
	animation.AnimationComponentViewLogic.call(this,container,scalefactor,false);
	this.showParts([]);
};
animation.ReelFrames.__name__ = ["animation","ReelFrames"];
animation.ReelFrames.__super__ = animation.AnimationComponentViewLogic;
for(var k in animation.AnimationComponentViewLogic.prototype ) animation.ReelFrames.prototype[k] = animation.AnimationComponentViewLogic.prototype[k];
animation.ReelFrames.prototype.action = function(animAction) {
	var _g = animAction.action;
	switch(_g[1]) {
	case 0:
		this.show();
		if(animAction.data != null) this.showSkin(animAction.data);
		break;
	case 1:
		this.hide();
		break;
	default:
	}
};
animation.ReelFrames.prototype.showSkin = function(data) {
	var skin = data;
	switch(skin[1]) {
	case 3:
		this.showParts([]);
		break;
	case 0:
		this.showParts([animation.ReelFrames.FS_FRAMES]);
		break;
	case 1:
		this.showParts([animation.ReelFrames.BONUS_FRAMES]);
		break;
	case 2:
		this.showParts([animation.ReelFrames.FS_FRAMES,animation.ReelFrames.BONUS_FRAMES_IN_FREESPINS]);
		break;
	}
};
animation.ReelFrames.prototype.showParts = function(partsToshow) {
	var _g = 0;
	var _g1 = animation.ReelFrames.CHANGING_PARTS;
	while(_g < _g1.length) {
		var id = _g1[_g];
		++_g;
		if(_hcmn_.HxOverrides.indexOf(partsToshow,id,0) >= 0) this.container.getContainerById(id).show(); else this.container.getContainerById(id).hide();
	}
};
animation.ReelFrames.prototype.__class__ = animation.ReelFrames;
animation.TreasuresBarComponent = function(container,scalefactor,isAnimated) {
	this.treasureValueLabel = [];
	animation.AnimationComponentViewLogic.call(this,container,scalefactor,isAnimated);
	var _g1 = 0;
	var _g = animation.TreasuresBarComponent.NUM_TREASURES;
	while(_g1 < _g) {
		var i = _g1++;
		haxe.Log.trace("[LNios] treasure_bar: ",{ fileName : "TreasuresBarComponent.hx", lineNumber : 24, className : "components.animation.components.TreasuresBarComponent", methodName : "new", customParams : [animation.TreasuresBarComponent.VALUE_LABEL_ID[i]]});
		var msgContainer = container.getContainerById("treasure_bar_" + (i + 1));
		this.treasureValueLabel.push(msgContainer.getLabelById(animation.TreasuresBarComponent.VALUE_LABEL_ID[i]));
	}
};
animation.TreasuresBarComponent.__name__ = ["animation","TreasuresBarComponent"];
animation.TreasuresBarComponent.__super__ = animation.AnimationComponentViewLogic;
for(var k in animation.AnimationComponentViewLogic.prototype ) animation.TreasuresBarComponent.prototype[k] = animation.AnimationComponentViewLogic.prototype[k];
animation.TreasuresBarComponent.prototype.treasureValueLabel = null;
animation.TreasuresBarComponent.prototype.handleAdditionalAction = function(animAction) {
	var _g1 = 0;
	var _g = animation.TreasuresBarComponent.NUM_TREASURES;
	while(_g1 < _g) {
		var i = _g1++;
		haxe.Log.trace("[LNios] TreasuresBarComponent handleAdditionalAction: ",{ fileName : "TreasuresBarComponent.hx", lineNumber : 32, className : "components.animation.components.TreasuresBarComponent", methodName : "handleAdditionalAction", customParams : [i,animAction.data[i]]});
		this.treasureValueLabel[i].setText(animAction.data[i]);
	}
};
animation.TreasuresBarComponent.prototype.__class__ = animation.TreasuresBarComponent;

animation.IAnimationPortSetter = function() {}
animation.IAnimationPortSetter.prototype = {

	setAnimationPort: function (port) { return {arguments:["*"], returns:"void"};}
};

animation.IViewBuilderSetter = function() {}
animation.IViewBuilderSetter.prototype = {

	setViewBuilder: function (value) { return {arguments:["*"], returns:"void"};}
};
animation.AnimationParticleSimulator = function(container,animationPool,particleConfig) {
	this.container = container;
	this.range = particleConfig.spawn.positionRange;
	this.animationPool = animationPool;
	this.particleConfig = particleConfig;
};
animation.AnimationParticleSimulator.__name__ = ["animation","AnimationParticleSimulator"];
animation.AnimationParticleSimulator.prototype.container = null;
animation.AnimationParticleSimulator.prototype.range = null;
animation.AnimationParticleSimulator.prototype.animationPool = null;
animation.AnimationParticleSimulator.prototype.particleConfig = null;
animation.AnimationParticleSimulator.prototype.intervalId = null;
animation.AnimationParticleSimulator.prototype.rangeZone = null;
animation.AnimationParticleSimulator.prototype.run = function() {
	var _g = this;
	window.clearInterval(this.intervalId);
	this.drawSpawnRangeZone();
	this.intervalId = window.setInterval(function() {
		var animation = _g.particleConfig.animation;
		var explosionAnimation = _g.animationPool.getAnimationFromPool(animation.assetId);
		var displayObject = explosionAnimation.getDisplayObject();
		_g.container.addChild(displayObject);
		explosionAnimation.show();
		explosionAnimation.gotoAndPlay(false,"loop");
		var rangeOfScale = _g.calculateRangeValue(animation.scale,_g.particleConfig.spawn.scaleRange);
		var rangeOffsetX = _g.calculateRangeValue(animation.offsetX,_g.range.x);
		var rangeOffsetY = _g.calculateRangeValue(animation.offsetY,_g.range.y);
		var rangeOfRotation = _g.calculateRangeValue(animation.rotation,_g.particleConfig.spawn.rotationRange);
		uiHelper.ViewBuilderContainerExtension.setTrueScale(explosionAnimation,rangeOfScale);
		displayObject.setX((rangeOffsetX | 0) - displayObject.getWidth() / 2);
		displayObject.setY((rangeOffsetY | 0) - displayObject.getHeight() / 2);
		displayObject.setRotation(rangeOfRotation);
		displayObject.setAlpha(animation.alpha);
		if(animation.sendToBottom) displayObject.sendToBottom(); else if(animation.bringToTop) displayObject.bringToTop();
		explosionAnimation.addEventListener(animation.stopEvent,function() {
			_g.animationPool.backAnimationToPool(animation.assetId,explosionAnimation);
		});
	},this.particleConfig.spawn.interval);
};
animation.AnimationParticleSimulator.prototype.calculateRangeValue = function(initialValue,range) {
	return initialValue + _hcmn_.Math.random() * (range * 2) - range;
};
animation.AnimationParticleSimulator.prototype.stop = function() {
	window.clearInterval(this.intervalId);
	if(this.rangeZone != null) this.container.removeChild(this.rangeZone);
};
animation.AnimationParticleSimulator.prototype.drawSpawnRangeZone = function() {
	if(this.particleConfig.spawn.showRange) {
		var drawer = animation.ExternalService.uiHelper.getGraphicsDrawer();
		var range = this.particleConfig.spawn.positionRange;
		var x = this.particleConfig.animation.offsetX;
		var y = this.particleConfig.animation.offsetY;
		this.rangeZone = drawer.addRoundRect(x - range.x,y - range.y,range.x * 2,range.y * 2,5).withFillStyle(16711680,.5).draw();
		this.container.addChild(this.rangeZone);
	}
};
animation.AnimationParticleSimulator.prototype.__class__ = animation.AnimationParticleSimulator;
animation.AnimationParticlesRunner = function(animationPool) {
	this.particles = [];
	this.animationPool = animationPool;
};
animation.AnimationParticlesRunner.__name__ = ["animation","AnimationParticlesRunner"];
animation.AnimationParticlesRunner.prototype.particles = null;
animation.AnimationParticlesRunner.prototype.animationPool = null;
animation.AnimationParticlesRunner.prototype.run = function(container,particles) {
	var _g = 0;
	while(_g < particles.length) {
		var particle = particles[_g];
		++_g;
		var particle1 = new animation.AnimationParticleSimulator(container,this.animationPool,particle);
		particle1.run();
		this.particles.push(particle1);
	}
};
animation.AnimationParticlesRunner.prototype.stop = function() {
	var _g = 0;
	var _g1 = this.particles;
	while(_g < _g1.length) {
		var particle = _g1[_g];
		++_g;
		particle.stop();
	}
	this.particles = [];
};
animation.AnimationParticlesRunner.prototype.__class__ = animation.AnimationParticlesRunner;
animation.WinMetterComponent = function(container,scalefactor,isAnimated) {
	this.backgroundAnimations = [];
	animation.AnimationComponentViewLogic.call(this,container,scalefactor,isAnimated);
};
animation.WinMetterComponent.__name__ = ["animation","WinMetterComponent"];
animation.WinMetterComponent.__super__ = animation.AnimationComponentViewLogic;
for(var k in animation.AnimationComponentViewLogic.prototype ) animation.WinMetterComponent.prototype[k] = animation.AnimationComponentViewLogic.prototype[k];
animation.WinMetterComponent.prototype.winMeterControl = null;
animation.WinMetterComponent.prototype.backgroundAnimations = null;
animation.WinMetterComponent.prototype.config = null;
animation.WinMetterComponent.prototype.animationPool = null;
animation.WinMetterComponent.prototype.bigWinLabel = null;
animation.WinMetterComponent.prototype.particlesRunner = null;
animation.WinMetterComponent.prototype.loadedAssets = null;
animation.WinMetterComponent.prototype.currentWinMeterPayload = null;
animation.WinMetterComponent.prototype.init = function() {
	var _g = this;
	animation.AnimationComponentViewLogic.prototype.init.call(this);
	this.winMeterControl.onBigAnimationStart($bind(this,this.onBigAnimationStart));
	this.winMeterControl.onDisplayWinFinished($bind(this,this.onFinished));
	this.winMeterControl.onMediumAnimationStart($bind(this,this.onMediumAnimationStart));
	this.winMeterControl.getImplemetationControl().onDisplayWin($bind(this,this.onDisplayWin));
	this.winMeterControl.getImplemetationControl().onShowMessage($bind(this,this.onShowMessage));
	animation.ExternalService.loadConfig("winmeter-assets/winmeter_definition_config.json",function(config) {
		_g.config = config;
		_g.loadAssets();
	});
};
animation.WinMetterComponent.prototype.loadAssets = function() {
	var _g = this;
	animation.ExternalService.load(this.config.tier.assetsToLoad,function(loadedAssets) {
		_g.loadedAssets = loadedAssets;
		_g.crateAnimationPool(loadedAssets);
		_g.createBigWinLabel();
		_g.runInitializingCache();
		_g.particlesRunner = new animation.AnimationParticlesRunner(_g.animationPool);
	});
};
animation.WinMetterComponent.prototype.runInitializingCache = function() {
	var _g1 = this;
	var uniqueBackgroundAnimations = [];
	var _g = 0;
	var _g11 = this.config.tier.decorations;
	while(_g < _g11.length) {
		var decoration = _g11[_g];
		++_g;
		var _g2 = 0;
		var _g3 = decoration.backgroundAnimations;
		while(_g2 < _g3.length) {
			var backgroundAnimation = _g3[_g2];
			++_g2;
			if(_hcmn_.HxOverrides.indexOf(uniqueBackgroundAnimations,backgroundAnimation.assetId,0) == -1) uniqueBackgroundAnimations.push(backgroundAnimation.assetId);
		}
	}
	var stage = animation.ExternalService.displayProvider.getDefaultStage();
	var _g4 = 0;
	while(_g4 < uniqueBackgroundAnimations.length) {
		var backgroundAnimation1 = [uniqueBackgroundAnimations[_g4]];
		++_g4;
		var animationFromPool = [this.animationPool.getAnimationFromPool(backgroundAnimation1[0])];
		animationFromPool[0].getDisplayObject().setAlpha(0.001);
		stage.addChild(animationFromPool[0].getDisplayObject());
		animationFromPool[0].play(false);
	 _hcmn_.haxe_Timer.delay((function(animationFromPool,backgroundAnimation1) {
			return function() {
				animationFromPool[0].stop();
				animationFromPool[0].getDisplayObject().setAlpha(1);
				_g1.animationPool.backAnimationToPool(backgroundAnimation1[0],animationFromPool[0]);
				stage.removeChild(animationFromPool[0].getDisplayObject());
			};
		})(animationFromPool,backgroundAnimation1),1000);
	}
};
animation.WinMetterComponent.prototype.crateAnimationPool = function(loadedAssets) {
	var viewBuilderFactory = animation.ExternalService.viewBuilderFactory;
	var vBAnimationProvider = new uiHelper.VbAnimationProvider(viewBuilderFactory,loadedAssets);
	var autogenAnimatioPool = new uiHelper.AutogenAnimationPool(vBAnimationProvider);
	this.animationPool = new uiHelper.AnimationPool(autogenAnimatioPool);
};
animation.WinMetterComponent.prototype.createBigWinLabel = function() {
	if(this.bigWinLabel == null) {
		var viewBuilderFactory = animation.ExternalService.viewBuilderFactory;
		var viewBuilderContainerProvider = new uiHelper.ViewBuilderContainerProvider(viewBuilderFactory,this.loadedAssets);
		var textContainer = viewBuilderContainerProvider.provide("textContainer");
		var textFieldContainer = textContainer.getContainerById("text_field_container");
		this.bigWinLabel = textFieldContainer.getLabelById("text_field");
	}
};
animation.WinMetterComponent.prototype.onShowMessage = function(message) {
	this.stop();
};
animation.WinMetterComponent.prototype.onDisplayWin = function(payload) {
	this.currentWinMeterPayload = payload;
	this.stop();
};
animation.WinMetterComponent.prototype.onFinished = function(e) {
	this.stop();
};
animation.WinMetterComponent.prototype.stop = function() {
	var _g = 0;
	var _g1 = this.backgroundAnimations;
	while(_g < _g1.length) {
		var anim = _g1[_g];
		++_g;
		this.backAnimationToPool(anim);
	}
	this.backgroundAnimations = [];
	this.stopParticlesIfPresents();
	commonTools.TimeoutInvoker.clearTimeouts("showParticlesTimeOutGroupId");
};
animation.WinMetterComponent.prototype.stopParticlesIfPresents = function() {
	this.particlesRunner.stop();
};
animation.WinMetterComponent.prototype.onMediumAnimationStart = function(e) {
	var container = e.getPayload();
	this.showAnimationStart(container,this.config.win_mapping.MEDIUM);
};
animation.WinMetterComponent.prototype.onBigAnimationStart = function(e) {
	var container = e.getPayload();
	this.showAnimationStart(container,this.config.win_mapping.BIG);
};
animation.WinMetterComponent.prototype.showAnimationStart = function(container,winMap) {
	var winSegments = this.currentWinMeterPayload.winSegments.filter(function(w) {
		return _hcmn_.HxOverrides.indexOf(winMap,w.winGroup,0) >= 0;
	});
	var tierDecoration = this.config.tier.decorations.filter(function(d) {
		return _hcmn_.HxOverrides.indexOf(d.ids,winSegments[0].winGroup,0) >= 0;
	})[0];
	this.showNextTier(container,tierDecoration);
	var _g = 0;
	var _g1 = winSegments.slice(1);
	while(_g < _g1.length) {
		var winSegment = [_g1[_g]];
		++_g;
		tierDecoration = this.config.tier.decorations.filter((function(winSegment) {
			return function(d1) {
				return _hcmn_.HxOverrides.indexOf(d1.ids,winSegment[0].winGroup,0) >= 0;
			};
		})(winSegment))[0];
		var delay = this.getTierCounterProperties(winSegment[0].winGroup - 1).time;
		commonTools.TimeoutInvoker.setTimeout("showParticlesTimeOutGroupId",((function() {
			return function(f,a1,a2) {
				return (function() {
					return function() {
						f(a1,a2);
					};
				})();
			};
		})())($bind(this,this.showNextTier),container,tierDecoration),delay);
	}
};
animation.WinMetterComponent.prototype.showNextTier = function(container,tierDecoration) {
	this.showLabel(container,tierDecoration);
	this.showBackground(container,tierDecoration);
	this.showParticle(container,tierDecoration);
};
animation.WinMetterComponent.prototype.showLabel = function(container,tierDecoration) {
	container.addChild(this.bigWinLabel.getDisplayObject());
	this.adjustLabelConfiguration(this.bigWinLabel,tierDecoration.textContainer);
};
animation.WinMetterComponent.prototype.showBackground = function(container,tierDecoration) {
	var _g = 0;
	var _g1 = this.backgroundAnimations;
	while(_g < _g1.length) {
		var anim = _g1[_g];
		++_g;
		this.backAnimationToPool(anim);
	}
	this.backgroundAnimations = [];
	if(tierDecoration.backgroundAnimations != null) {
		var _g2 = 0;
		var _g11 = tierDecoration.backgroundAnimations;
		while(_g2 < _g11.length) {
			var animationEntry = _g11[_g2];
			++_g2;
			var animation = this.animationPool.getAnimationFromPool(animationEntry.assetId);
			container.addChild(animation.getDisplayObject());
			this.adjustAnimPositions(animation,animationEntry);
			this.backgroundAnimations.push(animation);
		}
	}
};
animation.WinMetterComponent.prototype.showParticle = function(container,tierDecoration) {
	this.stopParticlesIfPresents();
	this.particlesRunner.run(container,tierDecoration.particles);
	animation.ExternalService.busChanel.publish("winMetterController:showParticle",null);
};
animation.WinMetterComponent.prototype.adjustLabelConfiguration = function(text,animConfig) {
	text.getDisplayObject().setX(animConfig.offsetX);
	text.getDisplayObject().setY(animConfig.offsetY);
	text.getDisplayObject().setRotation(animConfig.rotation);
	text.setText(animation.ExternalService.translationManager.stringLookup(animConfig.translationTextId));
	this.applyStyle(text,animConfig.textStyle);
};
animation.WinMetterComponent.prototype.applyStyle = function(text,textStyle) {
	var styleTable;
	var this1 = animation.ExternalService.translationManager.getStyleTables();
	styleTable = this1.get("styletable_json");
	var style = styleTable.getAttributes(textStyle);
	var extendStyle = style.extendStyle;
	if(extendStyle != null) this.applyStyle(text,extendStyle);
	text.updateTo(null,style);
};
animation.WinMetterComponent.prototype.backAnimationToPool = function(animation) {
	if(animation != null) {
		var id = animation.getDisplayObject().getId();
		this.animationPool.backAnimationToPool(id,animation);
		animation = null;
	}
};
animation.WinMetterComponent.prototype.adjustAnimPositions = function(anim,animConfig) {
	var displayObject = anim.getDisplayObject();
	anim.show();
	anim.gotoAndPlay(false,"loop");
	displayObject.setX(animConfig.offsetX);
	displayObject.setY(animConfig.offsetY);
	uiHelper.ViewBuilderContainerExtension.setTrueScale(anim,animConfig.scale);
	displayObject.setRotation(animConfig.rotation);
	displayObject.setAlpha(animConfig.alpha);
	if(animConfig.sendToBottom) displayObject.sendToBottom(); else if(animConfig.bringToTop) displayObject.bringToTop();
};
animation.WinMetterComponent.prototype.getTierCounterProperties = function(tierId) {
	return this.config.counter_properties.filter(function(t) {
		return t.id == tierId;
	})[0];
};
animation.WinMetterComponent.prototype.__class__ = animation.WinMetterComponent;
if(typeof haxe=='undefined') { var haxe = {}; };

haxe.IMap = function() {}
haxe.IMap.prototype = {

	get: function (k) { return {arguments:["*"], returns:"null"};},
	keys: function () { return {arguments:[], returns:"null"};}
};
haxe.Log = function() { };
haxe.Log.__name__ = ["haxe","Log"];
haxe.Log.trace = function(v,infos) {
 _hcmn_.js_Boot.__trace(v,infos);
};
haxe.Log.prototype.__class__ = haxe.Log;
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
haxe.ds.BalancedTree.prototype.keys = function() {
	var ret = [];
	this.keysLoop(this.root,ret);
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
haxe.ds.BalancedTree.prototype.keysLoop = function(node,acc) {
	if(node != null) {
		this.keysLoop(node.left,acc);
		acc.push(node.key);
		this.keysLoop(node.right,acc);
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
animation.Animation.PARENT_COMPONENT_ID = (function($this) {
	var $r;
	var _g = new _hcmn_.haxe_ds_StringMap();
	_g.set("treasure_bar_1",animationPort.AnimationComponent.TREASURES_BAR);
	$r = _g;
	return $r;
}(this));
;
animation.Animation.COMPONENTS = new haxe.ds.EnumValueMap();
;
animation.ExternalService.loadedAssets = new _hcmn_.haxe_ds_StringMap();
;
animation.BonusPanels.PRESS_START_BLINK_DELAY = 600;
;
animation.BonusPanels.GRAND_TREASURE_TOTAL_AMOUNT = 15;
;
animation.BonusPanels.RESPINS_LEFT_LABEL_IDS = [null,"bonus_1_respin_left_text","bonus_2_respins_left_text","bonus_3_respins_left_text"];
;
animation.FlyingFireballs.HORIZONTAL_ORIENTATION = "horizontal";
;
animation.FlyingFireballs.VERTICAL_ORIENTATION = "vertical";
;
animation.FlyingFireballs.GRAND_TREASURE = "grand";
;
animation.FlyingFireballs.CASH_ERUPTION = "cash";
;
animation.LogoComponent.ANIMATION_END_EVENT = "ANIMATION::end";
;
animation.ReelBackground.BASE_BACKGROUND = "REEL_BACKGROUND_BASEGAME";
;
animation.ReelBackground.FS_BACKGROUND = "REEL_BACKGROUND_FREESPINS";
;
animation.ReelFrames.FS_FRAMES = "REEL_FRAME_FREE";
;
animation.ReelFrames.BONUS_FRAMES = "REEL_CE";
;
animation.ReelFrames.BONUS_FRAMES_IN_FREESPINS = "REEL_FREE_CE";
;
animation.ReelFrames.CHANGING_PARTS = [animation.ReelFrames.FS_FRAMES,animation.ReelFrames.BONUS_FRAMES,animation.ReelFrames.BONUS_FRAMES_IN_FREESPINS];
;
animation.TreasuresBarComponent.NUM_TREASURES = 4;
;
animation.TreasuresBarComponent.VALUE_LABEL_ID = ["treasures_grand_value","treasures_major_value","treasures_minor_value","treasures_mini_value"];
;
animation.WinMetterComponent.TIMEOUT_GROUP = "showParticlesTimeOutGroupId";
;
animation.WinMetterComponent.CONFIG_ID = "winmeter-assets/winmeter_definition_config.json";
;
return {
  exports:animation,
  activator:animation.Activator
};
});
