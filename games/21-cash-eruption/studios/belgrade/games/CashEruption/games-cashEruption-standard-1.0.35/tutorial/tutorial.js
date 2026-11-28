define("tutorial",["viewBuilderApi","commonControls","componentmodelComponentApi","translationmanagerApi","clientkernelLoaderApi","uiHelper","displayEngineApi","commonTools","gameLayoutApi","PIXI","BABYLON","tutorialApi","clientkernelEventbusApi","clientkernelModulesApi","moneyApi"],
function (viewBuilderApi,commonControls,componentmodelComponentApi,translationmanagerApi,clientkernelLoaderApi,uiHelper,displayEngineApi,commonTools,gameLayoutApi,PIXI,BABYLON,tutorialApi,clientkernelEventbusApi,clientkernelModulesApi,moneyApi) { "use strict";
function $iterator(o) { if( o instanceof Array ) return function() { return { cur : 0, arr : o, hasNext : function() {return this.cur < this.arr.length;}, next : function() {return this.arr[this.cur++];}}; }; return typeof(o.iterator) == 'function' ? $bind(o,o.iterator) : o.iterator; };;
var $fid = 0;
function $bind(o,m) { if( m == null ) return null; if( m.__id__ == null ) m.__id__ = $fid++; var f; if( o.hx__closures__ == null ) o.hx__closures__ = {}; else f = o.hx__closures__[m.__id__]; if( f == null ) { f = function(){ return f.method.apply(f.scope, arguments); }; f.scope = o; f.method = m; o.hx__closures__[m.__id__] = f; } return f; };
var $_;
var $estr = function() { return _hcmn_.js_Boot.__string_rec(this,''); };
if(typeof tutorial=='undefined') { var tutorial = {}; };
tutorial.Activator = function(context) {
};
tutorial.Activator = ck_implements(tutorial.Activator,clientkernelModulesApi.IModuleActivator);
tutorial.Activator.__interfaces__ = [clientkernelModulesApi.IModuleActivator];
tutorial.Activator.__name__ = ["tutorial","Activator"];
tutorial.Activator.prototype.start = function(context) {
	context.getServiceTracker([clientkernelLoaderApi.IAssetRegistry,viewBuilderApi.IViewBuilderFactory,displayEngineApi.IDisplayProvider,translationmanagerApi.ITranslationManager,moneyApi.IMoneyFormatter]).then(function(context1) {
		tutorial.ExternalService.initialize(context1);
		context1.registerService(new tutorial.TutorialFactory(context1),tutorialApi.TutorialDeclaration,null);
	});
};
tutorial.Activator.prototype.stop = function(context) {
};
tutorial.Activator.main = function() {
};
tutorial.Activator.prototype.__class__ = tutorial.Activator;
tutorial.ExternalService = function() { };
tutorial.ExternalService.__name__ = ["tutorial","ExternalService"];
tutorial.ExternalService.assetRegistry = null;
tutorial.ExternalService.viewBuilderFactory = null;
tutorial.ExternalService.displayProvider = null;
tutorial.ExternalService.bus = null;
tutorial.ExternalService.uiHelper = null;
tutorial.ExternalService.initialize = function(context) {
	tutorial.ExternalService.assetRegistry = context.getAnyService(clientkernelLoaderApi.IAssetRegistry,null);
	tutorial.ExternalService.viewBuilderFactory = context.getAnyService(viewBuilderApi.IViewBuilderFactory,null);
	tutorial.ExternalService.displayProvider = context.getAnyService(displayEngineApi.IDisplayProvider,null);
	tutorial.ExternalService.bus = context.getAnyService(clientkernelEventbusApi.IEventBus,null);
	tutorial.ExternalService.uiHelper = uiHelper.UiHelper.getUiHelper(tutorial.ExternalService.displayProvider);
};
tutorial.ExternalService.getAsset = function(id) {
	return tutorial.ExternalService.assetRegistry.getAsset(id).getContent();
};
tutorial.ExternalService.prototype.__class__ = tutorial.ExternalService;
tutorial.Tutorial = function(context) {
	this.initialized = false;
	var _g = this;
	this.context = context;
	this.controller = new tutorial.TutorialController(context);
	this.layoutPort = context.getUsedPort(gameLayoutApi.IGameLayoutPort);
	this.layoutPort.getUpdateComponentLayout().subscribe($bind(this,this.onUpdateLayout));
	var assetsList = [];
	assetsList.push("tutorial-assets/" + "tutorial.viewbuilder.json");
	assetsList.push("tutorial-assets/" + "tutorial-configuration.json");
	tutorial.ExternalService.assetRegistry.getAssetsContent(assetsList).then(function(data) {
		tutorial.ExternalService.loadedAssets = data;
		tutorial.TutorialConfig.init(tutorial.ExternalService.loadedAssets.get("tutorial-configuration.json"));
		_g.vba = tutorial.ExternalService.loadedAssets.get("tutorial.viewbuilder.json");
		_g.initialize();
	});
};
tutorial.Tutorial.__name__ = ["tutorial","Tutorial"];
tutorial.Tutorial.prototype.context = null;
tutorial.Tutorial.prototype.layoutPort = null;
tutorial.Tutorial.prototype.layoutPayload = null;
tutorial.Tutorial.prototype.initialized = null;
tutorial.Tutorial.prototype.vba = null;
tutorial.Tutorial.prototype.controller = null;
tutorial.Tutorial.prototype.onUpdateLayout = function(e) {
	this.layoutPayload = e.getPayload();
	if(!this.initialized) this.initialize(); else this.updateLayout();
};
tutorial.Tutorial.prototype.updateLayout = function() {
	this.controller.updateLayout(this.layoutPayload);
	this.layoutPort.getComponentLayoutUpdated().publish(this.context.getInstance());
};
tutorial.Tutorial.prototype.initialize = function() {
	if(this.layoutPayload != null && this.vba != null) {
		this.initialized = true;
		var view = tutorial.ExternalService.viewBuilderFactory.createView(this.vba);
		this.controller.init(view);
		this.updateLayout();
	}
};
tutorial.Tutorial.prototype.__class__ = tutorial.Tutorial;
tutorial.TutorialFactory = function(context) {
	this.context = context;
};
tutorial.TutorialFactory = ck_implements(tutorial.TutorialFactory,clientkernelModulesApi.IService);
tutorial.TutorialFactory = ck_implements(tutorial.TutorialFactory,componentmodelComponentApi.IComponentFactory);
tutorial.TutorialFactory.__interfaces__ = [clientkernelModulesApi.IService,componentmodelComponentApi.IComponentFactory];
tutorial.TutorialFactory.__name__ = ["tutorial","TutorialFactory"];
tutorial.TutorialFactory.prototype.context = null;
tutorial.TutorialFactory.prototype.getComponentDeclaration = function() {
	return tutorialApi.TutorialDeclaration;
};
tutorial.TutorialFactory.prototype.createComponent = function(context) {
	new tutorial.Tutorial(context);
};
tutorial.TutorialFactory.prototype.__class__ = tutorial.TutorialFactory;
tutorial.TutorialBaseComponent = function() {
	this.addedToStage = [];
};
tutorial.TutorialBaseComponent.__name__ = ["tutorial","TutorialBaseComponent"];
tutorial.TutorialBaseComponent.prototype.id = null;
tutorial.TutorialBaseComponent.prototype.rootContainer = null;
tutorial.TutorialBaseComponent.prototype.container = null;
tutorial.TutorialBaseComponent.prototype.currentOrientation = null;
tutorial.TutorialBaseComponent.prototype.addedToStage = null;
tutorial.TutorialBaseComponent.prototype.init = function(id,container) {
	this.id = id;
	this.rootContainer = container;
	this.rootContainer.hide();
	this.setOrientation(tutorial.TutorialBaseComponent.ORIENTATION_LANDSCAPE);
};
tutorial.TutorialBaseComponent.prototype.showPage = function(page) {
	this.show();
};
tutorial.TutorialBaseComponent.prototype.show = function() {
	this.rootContainer.show();
	this.container.show();
};
tutorial.TutorialBaseComponent.prototype.hide = function() {
	this.rootContainer.hide();
	this.container.hide();
};
tutorial.TutorialBaseComponent.prototype.dispose = function() {
	var stage = this.container.getDisplayObject().getParent();
	var _g = 0;
	var _g1 = this.addedToStage;
	while(_g < _g1.length) {
		var item = _g1[_g];
		++_g;
		stage.removeChild(item);
	}
	this.rootContainer.dispose();
	this.rootContainer = null;
};
tutorial.TutorialBaseComponent.prototype.executeAfterDelay = function(callback,delay) {
	commonTools.TimeoutInvoker.setTimeout(tutorial.TutorialController.TIMEOUT_GROUP,callback,delay);
};
tutorial.TutorialBaseComponent.prototype.updateLayout = function(layoutPayload) {
	var $it0 = layoutPayload.containers.keys();
	while( $it0.hasNext() ) {
		var layerId = $it0.next();
		if(this.id != layerId) continue;
		var layerPayload = layoutPayload.containers.get(layerId);
		this.configure(layerId,layerPayload.configuration);
		var containerDO = this.container.getDisplayObject();
		var stage;
		var this1 = tutorial.ExternalService.displayProvider.getStages();
		stage = this1.get(layerPayload.stage);
		if(stage.getChildByID(containerDO.getId()) == null) {
			stage.addChild(containerDO);
			this.addedToStage.push(containerDO);
		}
		containerDO.setX(layerPayload.left);
		containerDO.setY(layerPayload.top);
		containerDO.setScaleX(layerPayload.width / uiHelper.DisplayObjectExtension.getTUserData(containerDO).viewBuilderW);
		containerDO.setScaleY(layerPayload.height / uiHelper.DisplayObjectExtension.getTUserData(containerDO).viewBuilderH);
		containerDO.setZIndex(layerPayload.zIndex);
	}
};
tutorial.TutorialBaseComponent.prototype.configure = function(layerId,configuration) {
	if(this.id != layerId || configuration == null || this.currentOrientation == configuration.type) return;
	this.setOrientation(configuration.type);
};
tutorial.TutorialBaseComponent.prototype.setOrientation = function(type) {
	switch(type) {
	case "PORTRAIT":
		this.rootContainer.getContainerById(this.id + "_" + tutorial.TutorialBaseComponent.ORIENTATION_LANDSCAPE).hide();
		this.rootContainer.getContainerById(this.id + "_" + tutorial.TutorialBaseComponent.ORIENTATION_PORTRAIT).show();
		break;
	case "LANDSCAPE":
		this.rootContainer.getContainerById(this.id + "_" + tutorial.TutorialBaseComponent.ORIENTATION_LANDSCAPE).show();
		this.rootContainer.getContainerById(this.id + "_" + tutorial.TutorialBaseComponent.ORIENTATION_PORTRAIT).hide();
		break;
	default:
		return;
	}
	this.currentOrientation = type;
	this.container = this.rootContainer.getContainerById(this.id + "_" + this.currentOrientation);
};
tutorial.TutorialBaseComponent.prototype.__class__ = tutorial.TutorialBaseComponent;
tutorial.TutorialPanel = function() {
	this.checkboxState = false;
	tutorial.TutorialBaseComponent.call(this);
};
tutorial.TutorialPanel.__name__ = ["tutorial","TutorialPanel"];
tutorial.TutorialPanel.__super__ = tutorial.TutorialBaseComponent;
for(var k in tutorial.TutorialBaseComponent.prototype ) tutorial.TutorialPanel.prototype[k] = tutorial.TutorialBaseComponent.prototype[k];
tutorial.TutorialPanel.prototype.closeBtnCallback = null;
tutorial.TutorialPanel.prototype.nextPageBtnCallback = null;
tutorial.TutorialPanel.prototype.prevPageBtnCallback = null;
tutorial.TutorialPanel.prototype.checkboxCallback = null;
tutorial.TutorialPanel.prototype.checkboxState = null;
tutorial.TutorialPanel.prototype.checkboxActiveSkin = null;
tutorial.TutorialPanel.prototype.init = function(id,container) {
	tutorial.TutorialBaseComponent.prototype.init.call(this,id,container);
	this.setOrientation(tutorial.TutorialBaseComponent.ORIENTATION_PORTRAIT);
	this.initControls();
	this.setOrientation(tutorial.TutorialBaseComponent.ORIENTATION_LANDSCAPE);
	this.initControls();
	this.checkboxActiveSkin = this.container.getComponentById("STICKER_ON");
	this.checkboxActiveSkin.hide();
};
tutorial.TutorialPanel.prototype.dispose = function() {
	this.closeBtnCallback = null;
	this.nextPageBtnCallback = null;
	this.prevPageBtnCallback = null;
	this.checkboxCallback = null;
	this.checkboxState = null;
	this.checkboxActiveSkin = null;
	tutorial.TutorialBaseComponent.prototype.dispose.call(this);
};
tutorial.TutorialPanel.prototype.initControls = function() {
	this.initButton("CLOSE_BUTTON",this.closeBtnCallback);
	this.initButton("STICKER_OFF",$bind(this,this.onCheckboxClick),false);
};
tutorial.TutorialPanel.prototype.initButton = function(containerID,callback,disableDuringSpin) {
	if(disableDuringSpin == null) disableDuringSpin = true;
	var btnContainer = this.container.getButtonContainerById(containerID);
	var btn = btnContainer.getButtonById("btn");
	btn.getEvents().DOWN().addListener(callback);
};
tutorial.TutorialPanel.prototype.onCheckboxClick = function() {
	this.checkboxState = !this.checkboxState;
	if(this.checkboxState) this.checkboxActiveSkin.show(); else this.checkboxActiveSkin.hide();
	this.checkboxCallback(this.checkboxState);
};
tutorial.TutorialPanel.prototype.configure = function(layerId,configuration) {
	tutorial.TutorialBaseComponent.prototype.configure.call(this,layerId,configuration);
	this.checkboxActiveSkin = this.container.getComponentById("STICKER_ON");
	if(this.checkboxState) this.checkboxActiveSkin.show(); else this.checkboxActiveSkin.hide();
};
tutorial.TutorialPanel.prototype.__class__ = tutorial.TutorialPanel;
tutorial.TutorialConfig = function() { };
tutorial.TutorialConfig.__name__ = ["tutorial","TutorialConfig"];
tutorial.TutorialConfig.definition = null;
tutorial.TutorialConfig.init = function(config) {
	tutorial.TutorialConfig.definition = config;
};
tutorial.TutorialConfig.getNumPages = function() {
	return tutorial.TutorialConfig.definition.numPages;
};
tutorial.TutorialConfig.prototype.__class__ = tutorial.TutorialConfig;
if(typeof game=='undefined') { var game = {}; };
if(!game.tutorial) { game.tutorial = {}; };
if(!game.tutorial.controller) { game.tutorial.controller = {}; };
game.tutorial.controller.Components = { __ename__ : ["game","tutorial","controller","Components"], __constructs__ : ["TUTORIAL_PANEL","TUTORIAL_TEXT"] };
game.tutorial.controller.Components.TUTORIAL_PANEL = ["TUTORIAL_PANEL",0];
game.tutorial.controller.Components.TUTORIAL_PANEL.toString = $estr;
game.tutorial.controller.Components.TUTORIAL_PANEL.__enum__ = game.tutorial.controller.Components;
game.tutorial.controller.Components.TUTORIAL_TEXT = ["TUTORIAL_TEXT",1];
game.tutorial.controller.Components.TUTORIAL_TEXT.toString = $estr;
game.tutorial.controller.Components.TUTORIAL_TEXT.__enum__ = game.tutorial.controller.Components;
tutorial.TutorialController = function(context) {
	this.components = new _hcmn_.List();
	this.context = context;
	this.tutorialPort = commonControls.ComponentContextExtension.getPort(context,tutorialApi.ITutorialImplementationPort);
	this.listeners = [this.tutorialPort.getShow().subscribe($bind(this,this.onShow)),this.tutorialPort.getHide().subscribe($bind(this,this.onHide)),this.tutorialPort.getPrevPageClicked().subscribe($bind(this,this.showPrevPage)),this.tutorialPort.getNextPageClicked().subscribe($bind(this,this.showNextPage))];
};
tutorial.TutorialController.__name__ = ["tutorial","TutorialController"];
tutorial.TutorialController.prototype.context = null;
tutorial.TutorialController.prototype.tutorialPort = null;
tutorial.TutorialController.prototype.rootContainer = null;
tutorial.TutorialController.prototype.components = null;
tutorial.TutorialController.prototype.currentPage = null;
tutorial.TutorialController.prototype.bus = null;
tutorial.TutorialController.prototype.listeners = null;
tutorial.TutorialController.prototype.init = function(container) {
	this.rootContainer = container;
	this.addComponent(game.tutorial.controller.Components.TUTORIAL_TEXT,new tutorial.TutorialBaseComponent());
	var panel = new tutorial.TutorialPanel();
	panel.closeBtnCallback = $bind(this,this.onCloseClick);
	panel.nextPageBtnCallback = $bind(this,this.onNextPageClick);
	panel.prevPageBtnCallback = $bind(this,this.onPrevPageClick);
	panel.checkboxCallback = $bind(this,this.onCheckboxClick);
	this.addComponent(game.tutorial.controller.Components.TUTORIAL_PANEL,panel);
	this.bus = tutorial.ExternalService.bus;
	this.bus.getChannel("GFBus").publish("testable:testcomponent:tutorialTotalPages",tutorial.TutorialConfig.getNumPages());
};
tutorial.TutorialController.prototype.addComponent = function(id,component) {
	component.init(id[0],this.rootContainer.getContainerById(id[0]));
	this.components.push(component);
};
tutorial.TutorialController.prototype.onShow = function(e) {
	this.show(e.getPayload());
};
tutorial.TutorialController.prototype.onHide = function(e) {
	this.dispose();
};
tutorial.TutorialController.prototype.dispose = function() {
	this.hide();
	var _g = 0;
	var _g1 = this.listeners;
	while(_g < _g1.length) {
		var listener = _g1[_g];
		++_g;
		listener.unsubscribe();
	}
	this.rootContainer = null;
	this.components = null;
};
tutorial.TutorialController.prototype.show = function(page) {
	commonTools.TimeoutInvoker.clearTimeouts(tutorial.TutorialController.TIMEOUT_GROUP);
	this.currentPage = page;
	var _g_head = this.components.h;
	var _g_val = null;
	while(_g_head != null) {
		var component;
		component = (function($this) {
			var $r;
			_g_val = _g_head[0];
			_g_head = _g_head[1];
			$r = _g_val;
			return $r;
		}(this));
		component.showPage(page);
	}
	this.tutorialPort.pageChanged(this.currentPage);
};
tutorial.TutorialController.prototype.hide = function() {
	commonTools.TimeoutInvoker.clearTimeouts(tutorial.TutorialController.TIMEOUT_GROUP);
	var _g_head = this.components.h;
	var _g_val = null;
	while(_g_head != null) {
		var component;
		component = (function($this) {
			var $r;
			_g_val = _g_head[0];
			_g_head = _g_head[1];
			$r = _g_val;
			return $r;
		}(this));
		component.hide();
		component.dispose();
	}
};
tutorial.TutorialController.prototype.onCloseClick = function() {
	this.tutorialPort.closeClicked();
};
tutorial.TutorialController.prototype.onNextPageClick = function() {
	this.tutorialPort.nextPageClicked();
};
tutorial.TutorialController.prototype.onPrevPageClick = function() {
	this.tutorialPort.prevPageClicked();
};
tutorial.TutorialController.prototype.showNextPage = function(e) {
	this.show((this.currentPage + 1) % tutorial.TutorialConfig.getNumPages());
};
tutorial.TutorialController.prototype.showPrevPage = function(e) {
	this.show((this.currentPage + tutorial.TutorialConfig.getNumPages() - 1) % tutorial.TutorialConfig.getNumPages());
};
tutorial.TutorialController.prototype.onCheckboxClick = function(value) {
	this.tutorialPort.checkBoxChanged(value);
};
tutorial.TutorialController.prototype.updateLayout = function(layoutPayload) {
	if(this.rootContainer == null) return;
	var _g_head = this.components.h;
	var _g_val = null;
	while(_g_head != null) {
		var component;
		component = (function($this) {
			var $r;
			_g_val = _g_head[0];
			_g_head = _g_head[1];
			$r = _g_val;
			return $r;
		}(this));
		component.updateLayout(layoutPayload);
	}
};
tutorial.TutorialController.prototype.__class__ = tutorial.TutorialController;
if(typeof haxe=='undefined') { var haxe = {}; };

haxe.IMap = function() {}
haxe.IMap.prototype = {

	get: function (k) { return {arguments:["*"], returns:"null"};}
};
tutorial.ExternalService.loadedAssets = new _hcmn_.haxe_ds_StringMap();
;
tutorial.Tutorial.PATH_TUTORIAL_BASE = "tutorial-assets/";
;
tutorial.Tutorial.VB_MAIN_ID = "tutorial.viewbuilder.json";
;
tutorial.Tutorial.CONFIG_ID = "tutorial-configuration.json";
;
tutorial.TutorialBaseComponent.ORIENTATION_LANDSCAPE = "LANDSCAPE";
;
tutorial.TutorialBaseComponent.ORIENTATION_PORTRAIT = "PORTRAIT";
;
tutorial.TutorialPanel.CLOSE_BUTTON = "CLOSE_BUTTON";
;
tutorial.TutorialPanel.STICKER_OFF = "STICKER_OFF";
;
tutorial.TutorialPanel.STICKER_ON = "STICKER_ON";
;
tutorial.TutorialPanel.BUTTON = "btn";
;
tutorial.TutorialController.TIMEOUT_GROUP = "tutorialPage";
;
return {
  exports:tutorial,
  activator:tutorial.Activator
};
});
