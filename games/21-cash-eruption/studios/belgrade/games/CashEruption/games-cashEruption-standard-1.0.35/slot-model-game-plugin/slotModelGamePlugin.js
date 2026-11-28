define("slotModelGamePlugin",["slotModelPluginApi","clientkernelLoaderApi","slotModelApi","slotmodelGamePluginCommonGle","commonTools","money","clientkernelEventbusApi","clientkernelModulesApi","slotmodelGamePluginApi","clientkernelLoggerApi","moneyApi"],
function (slotModelPluginApi,clientkernelLoaderApi,slotModelApi,slotmodelGamePluginCommonGle,commonTools,money,clientkernelEventbusApi,clientkernelModulesApi,slotmodelGamePluginApi,clientkernelLoggerApi,moneyApi) { "use strict";
function $iterator(o) { if( o instanceof Array ) return function() { return { cur : 0, arr : o, hasNext : function() {return this.cur < this.arr.length;}, next : function() {return this.arr[this.cur++];}}; }; return typeof(o.iterator) == 'function' ? $bind(o,o.iterator) : o.iterator; };;
var $fid = 0;
function $bind(o,m) { if( m == null ) return null; if( m.__id__ == null ) m.__id__ = $fid++; var f; if( o.hx__closures__ == null ) o.hx__closures__ = {}; else f = o.hx__closures__[m.__id__]; if( f == null ) { f = function(){ return f.method.apply(f.scope, arguments); }; f.scope = o; f.method = m; o.hx__closures__[m.__id__] = f; } return f; };
var $_;
var $estr = function() { return _hcmn_.js_Boot.__string_rec(this,''); };
if(typeof haxe=='undefined') { var haxe = {}; };

haxe.IMap = function() {}
haxe.IMap.prototype = {

	get: function (k) { return {arguments:["*"], returns:"null"};},
	set: function (k,v) { return {arguments:["*","*"], returns:"void"};}
};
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
if(typeof slotModelGamePlugin=='undefined') { var slotModelGamePlugin = {}; };
slotModelGamePlugin.GamePlugin = function(logger,moneyFormatter) {
	this.logger = logger;
	this.commonParser = new slotModelGamePlugin.CustomResponseParser(slotModelGamePlugin.GamePlugin.GAME_ID,$bind(this,this.onError),slotModelGamePlugin.GamePlugin.PF_RESPONSE_PARSER_ERROR_ID);
	this.stripeParser = new slotModelGamePlugin.StripeParser();
	this.fireBallsParser = new slotModelGamePlugin.FireBallsParser();
	this.bonusParser = new slotModelGamePlugin.BonusParser();
};
slotModelGamePlugin.GamePlugin = ck_implements(slotModelGamePlugin.GamePlugin,clientkernelModulesApi.IService);
slotModelGamePlugin.GamePlugin = ck_implements(slotModelGamePlugin.GamePlugin,slotmodelGamePluginApi.IGamePlugin);
slotModelGamePlugin.GamePlugin.__interfaces__ = [clientkernelModulesApi.IService,slotmodelGamePluginApi.IGamePlugin];
slotModelGamePlugin.GamePlugin.__name__ = ["slotModelGamePlugin","GamePlugin"];
slotModelGamePlugin.GamePlugin.prototype.logger = null;
slotModelGamePlugin.GamePlugin.prototype.commonParser = null;
slotModelGamePlugin.GamePlugin.prototype.stripeParser = null;
slotModelGamePlugin.GamePlugin.prototype.fireBallsParser = null;
slotModelGamePlugin.GamePlugin.prototype.bonusParser = null;
slotModelGamePlugin.GamePlugin.prototype.denominator = null;
slotModelGamePlugin.GamePlugin.prototype.getAdditionalLineWins = function(platformResponse,stage,slotDefinition) {
	throw new js._Boot.HaxeError("Not implemented");
};
slotModelGamePlugin.GamePlugin.prototype.getBonusWins = function(platformResponse,stage,slotDefinition) {
	throw new js._Boot.HaxeError("Not implemented");
};
slotModelGamePlugin.GamePlugin.prototype.getCustomBigWin = function(totalStakeCredit,totalWinCredit) {
	throw new js._Boot.HaxeError("Not implemented");
};
slotModelGamePlugin.GamePlugin.prototype.getImplementedFeatures = function() {
	return [slotmodelGamePluginApi.EPluginFeature.CUSTOM_FIELD,slotmodelGamePluginApi.EPluginFeature.CUSTOM_DATA,slotmodelGamePluginApi.EPluginFeature.STRIPE_LAYER_PER_BET,slotmodelGamePluginApi.EPluginFeature.STRIPE_LAYER_FOR_SYNCHRONIZED_REELS];
};
slotModelGamePlugin.GamePlugin.prototype.getNextSpinStripeLayersForSynchronizedReels = function(platformResponse,slotDefinition) {
	return this.stripeParser.parseNextSpinStripeLayers(platformResponse,slotDefinition);
};
slotModelGamePlugin.GamePlugin.prototype.getNextSpinStripeLayersPerBet = function(paytableResponse,slotDefinition) {
	this.parseGameDenominator(paytableResponse);
	this.parseTreasuresBarPrizeInfo(paytableResponse);
	this.fireBallsParser.parseSchemaDigitReplacementBet(paytableResponse,this.denominator);
	this.commonParser.parsePayLines(paytableResponse);
	return null;
};
slotModelGamePlugin.GamePlugin.prototype.getProgressMeter = function(platformResponse,slotDefinition) {
	throw new js._Boot.HaxeError("Not implemented");
};
slotModelGamePlugin.GamePlugin.prototype.getResumePerStake = function(platformResponse,slotDefinition) {
	throw new js._Boot.HaxeError("Not implemented");
};
slotModelGamePlugin.GamePlugin.prototype.getScatterWins = function(platformResponse,stage,slotDefinition) {
	throw new js._Boot.HaxeError("Not implemented");
};
slotModelGamePlugin.GamePlugin.prototype.parseCustomField = function(platformResponse) {
	return this.parseCustomData(platformResponse);
};
slotModelGamePlugin.GamePlugin.prototype.parseCustomData = function(platformResponse) {
	var bet = this.parseLastBet(platformResponse);
	var stagePrefix;
	if(slotModelGamePlugin.Helper.isFreeSpinStage(platformResponse)) stagePrefix = "FreeSpin"; else stagePrefix = "";
	var result = { gameTotalWin : this.getDenominated(this.getPrizeByName(platformResponse,"Game.Total")), scatterAndFreeSpinWin : this.getDenominated(this.getPrizeByName(platformResponse,"FreeSpinWithBaseScatter.Total")), freeSpinTotalWin : this.getDenominated(this.getPrizeByName(platformResponse,"FreeSpin.Total")), cashEruptionTotalWin : this.getDenominated(this.getPrizeByName(platformResponse,stagePrefix + "CashEruption.Total")), bigReelSymbolId : this.commonParser.parseBigReelSymbolId(platformResponse), currentFireBallValues : this.fireBallsParser.parseFireBallsSet(platformResponse,"BaseGame.SchemaSet.Current",false,bet), nextFireBallValues : this.fireBallsParser.parseFireBallsSet(platformResponse,"BaseGame.SchemaSet",false,bet), currentFSFireBallValues : this.fireBallsParser.parseFireBallsSet(platformResponse,"FreeSpin.SchemaSet.Current",true,bet), nextFSFireBallValues : this.fireBallsParser.parseFireBallsSet(platformResponse,"FreeSpin.SchemaSet",true,bet), bonusOutcome : this.bonusParser.parseBonusOutcome(platformResponse,this.denominator), payLines : this.commonParser.get_payLines()};
	return result;
};
slotModelGamePlugin.GamePlugin.prototype.getPrizeByName = function(platformResponse,name) {
	return this.commonParser.parsePrizeOutcomeByName(platformResponse,name).getPayout();
};
slotModelGamePlugin.GamePlugin.prototype.parseGameDenominator = function(paytableResponse) {
	var denominationList = slotmodelGamePluginCommonGle.StdHelper.getField(paytableResponse,"DenominationList");
	var denom = slotmodelGamePluginCommonGle.StdHelper.getField(denominationList,"Denomination");
	var denomvalue = slotmodelGamePluginCommonGle.StdHelper.getField(denom,"#text");
	this.denominator = commonTools.FloatUtil.fixedFloat(parseFloat(denomvalue));
};
slotModelGamePlugin.GamePlugin.prototype.parseLastBet = function(platformResponse) {
	return slotmodelGamePluginCommonGle.StdHelper.getField(slotmodelGamePluginCommonGle.StdHelper.getField(platformResponse,"PatternSliderInput"),"BetPerPattern");
};
slotModelGamePlugin.GamePlugin.prototype.parseTreasuresBarPrizeInfo = function(paytableResponse) {
	var parsedListOfPrizes = slotmodelGamePluginCommonGle.StdHelper.getField(paytableResponse,"PrizeInfo");
	var listOfPrizes = parsedListOfPrizes.map($bind(this,this.getPrizesSet));
	slotModelPluginApi.TreasuresBarParsedData.setValues(listOfPrizes);
};
slotModelGamePlugin.GamePlugin.prototype.getPrizesSet = function(prizesSet) {
	var _g = this;
	var betInCredits = "0";
	var prizesPerBet = ["0","0","0","0"];
	var name = slotmodelGamePluginCommonGle.StdHelper.getField(prizesSet,"@name");
	if(commonTools.StringUtils.isContains(name,"JackpotBet")) {
		var regExp = new _hcmn_.EReg("JackpotBet","");
		betInCredits = regExp.replace(name,"");
		prizesPerBet = prizesSet.Prize.map(function(prizeElement) {
			var prizeValue = slotmodelGamePluginCommonGle.StdHelper.getField(prizeElement.PrizePay,"@value");
			return "" + _g.getDenominated(prizeValue);
		});
		prizesPerBet.reverse();
	}
	return { betInCredits : betInCredits, prizesPerBet : prizesPerBet};
};
slotModelGamePlugin.GamePlugin.prototype.getDenominated = function(value) {
	return commonTools.FloatUtil.correctMultiplication(this.denominator,_hcmn_.Std.parseFloat(value));
};
slotModelGamePlugin.GamePlugin.prototype.stop = function(context) {
};
slotModelGamePlugin.GamePlugin.prototype.onError = function(error) {
	slotmodelGamePluginCommonGle.Log.getLogger(this).error("[GamePlugin][" + error.id + "] " + error.message);
	throw new js._Boot.HaxeError(error);
};
slotModelGamePlugin.GamePlugin.prototype.__class__ = slotModelGamePlugin.GamePlugin;
slotModelGamePlugin.ModuleActivator = function() {
};
slotModelGamePlugin.ModuleActivator = ck_implements(slotModelGamePlugin.ModuleActivator,clientkernelModulesApi.IModuleActivator);
slotModelGamePlugin.ModuleActivator.__interfaces__ = [clientkernelModulesApi.IModuleActivator];
slotModelGamePlugin.ModuleActivator.__name__ = ["slotModelGamePlugin","ModuleActivator"];
slotModelGamePlugin.ModuleActivator.prototype.gamePlugin = null;
slotModelGamePlugin.ModuleActivator.prototype.registration = null;
slotModelGamePlugin.ModuleActivator.prototype.start = function(context) {
	var _g = this;
	context.getServiceTracker([clientkernelLoaderApi.IAssetRegistry,clientkernelLoggerApi.ILoggerFactory,clientkernelEventbusApi.IEventBus,moneyApi.IMoneyFormatter]).then(function(context1) {
		var loggerFactory = context1.getAnyService(clientkernelLoggerApi.ILoggerFactory,null);
		var logger = loggerFactory.getLogger(context1.getModule().getSymbolicName());
		slotmodelGamePluginCommonGle.Log.init(context1);
		var moneyFormatter = context1.getAnyService(moneyApi.IMoneyFormatter,null);
		_g.gamePlugin = new slotModelGamePlugin.GamePlugin(logger,moneyFormatter);
		_g.registration = context1.registerService(_g.gamePlugin,slotmodelGamePluginApi.IGamePlugin,null);
	});
};
slotModelGamePlugin.ModuleActivator.prototype.stop = function(context) {
	if(this.gamePlugin != null) this.gamePlugin.stop(context);
	if(this.registration != null) this.registration.unregister();
};
slotModelGamePlugin.ModuleActivator.main = function() {
};
slotModelGamePlugin.ModuleActivator.prototype.__class__ = slotModelGamePlugin.ModuleActivator;
slotModelGamePlugin.BonusParser = function() {
};
slotModelGamePlugin.BonusParser.__name__ = ["slotModelGamePlugin","BonusParser"];
slotModelGamePlugin.BonusParser.prototype.parseBonusOutcome = function(response,denominator) {
	var stagePrefix;
	if(slotModelGamePlugin.Helper.isFreeSpinStage(response)) stagePrefix = "FreeSpin"; else stagePrefix = "";
	var result = { respinsLeft : this.parseBonusRespinsLeft(response,stagePrefix), activeReelCells : this.parseBonusActiveCells(response,stagePrefix), reelPicture : this.parseBonusReelPicture(response,stagePrefix), fireBallValues : this.parseBonusFireballValues(response,stagePrefix,denominator)};
	return result;
};
slotModelGamePlugin.BonusParser.prototype.parseBonusRespinsLeft = function(response,prefix) {
	var status = slotModelGamePlugin.Helper.getOutcomeByName(response,"TriggerOutcome",prefix + "CashEruption.Status");
	if(status == null) return 0;
	var trigger = slotmodelGamePluginCommonGle.StdHelper.getField(status,"Trigger");
	if(trigger == null) return 0;
	var value = slotmodelGamePluginCommonGle.StdHelper.getField(trigger,"@name");
	if(value == "finished") return 0; else return 4 - _hcmn_.Std.parseInt(value);
};
slotModelGamePlugin.BonusParser.prototype.parseBonusActiveCells = function(response,prefix) {
	var result;
	var _g = [];
	var _g2 = 0;
	var _g1 = slotModelGamePlugin.Helper.NUM_REELS;
	while(_g2 < _g1) {
		var i = _g2++;
		_g.push((function($this) {
			var $r;
			var _g3 = [];
			{
				var _g5 = 0;
				var _g4 = slotModelGamePlugin.Helper.NUM_CELLS;
				while(_g5 < _g4) {
					var j = _g5++;
					_g3.push(0);
				}
			}
			$r = _g3;
			return $r;
		}(this)));
	}
	result = _g;
	var notFireballs = slotModelGamePlugin.Helper.getSymbolListOutcome(response,prefix + "CashEruption.Reels.SymbolList");
	this.parseSymbolList(notFireballs,function(reel,cell) {
		result[reel][cell] = 2;
	});
	var fireballs = slotModelGamePlugin.Helper.getSymbolListOutcome(response,prefix + "CashEruption.Reels.FireballList");
	this.parseSymbolList(fireballs,function(reel1,cell1) {
		result[reel1][cell1] = 1;
	});
	return result;
};
slotModelGamePlugin.BonusParser.prototype.parseSymbolList = function(symbolListOutcome,handler) {
	if(symbolListOutcome == null) return;
	var arr = slotmodelGamePluginCommonGle.StdHelper.getArrayField(symbolListOutcome,"Symbol");
	if(arr == null) return;
	var _g = 0;
	while(_g < arr.length) {
		var item = arr[_g];
		++_g;
		var pos = slotModelGamePlugin.Helper.getReelPosition(item,"@cellName");
		if(pos != null) handler(pos.reel,pos.cell);
	}
};
slotModelGamePlugin.BonusParser.prototype.parseBonusReelPicture = function(response,prefix) {
	return slotModelGamePlugin.Helper.getReelPictureByName(response,prefix + "CashEruption.Reels",$bind(this,this.valueAsSymbolId));
};
slotModelGamePlugin.BonusParser.prototype.valueAsSymbolId = function(i,j,value) {
	if(slotModelGamePlugin.BonusParser.FIREBALL_REGEXP.match(value)) {
		var id = i * slotModelGamePlugin.Helper.NUM_CELLS + j + 1;
		var addZero;
		if(id < 10) addZero = "0"; else addZero = "";
		return "v" + addZero + id;
	}
	return value;
};
slotModelGamePlugin.BonusParser.prototype.parseBonusFireballValues = function(response,prefix,denominator) {
	var _g = this;
	return slotModelGamePlugin.Helper.getReelPictureByName(response,prefix + "CashEruption.Reels",function(i,j,s) {
		return _g.valueAsMoney(s,denominator);
	});
};
slotModelGamePlugin.BonusParser.prototype.valueAsMoney = function(value,denominator) {
	if(slotModelGamePlugin.BonusParser.FIREBALL_REGEXP.match(value)) return slotModelGamePlugin.Helper.getFireballValueDenominated(value,denominator);
	return "-";
};
slotModelGamePlugin.BonusParser.prototype.onParseError = function(message) {
	slotmodelGamePluginCommonGle.Log.getLoggerBykey("PFResponseParser").error("[ParseFatalError]" + message);
};
slotModelGamePlugin.BonusParser.prototype.__class__ = slotModelGamePlugin.BonusParser;
slotModelGamePlugin.CustomResponseParser = function(gameId,onError,payloadErrorId) {
	slotmodelGamePluginCommonGle.PfPluginCommonResponseParser.call(this,gameId,onError,payloadErrorId);
};
slotModelGamePlugin.CustomResponseParser.__name__ = ["slotModelGamePlugin","CustomResponseParser"];
slotModelGamePlugin.CustomResponseParser.__super__ = slotmodelGamePluginCommonGle.PfPluginCommonResponseParser;
for(var k in slotmodelGamePluginCommonGle.PfPluginCommonResponseParser.prototype ) slotModelGamePlugin.CustomResponseParser.prototype[k] = slotmodelGamePluginCommonGle.PfPluginCommonResponseParser.prototype[k];
slotModelGamePlugin.CustomResponseParser.prototype.payLines = null;
slotModelGamePlugin.CustomResponseParser.prototype.parsePrizeOutcomeByName = function(gameLogicResponse,name) {
	var prizeOutcome = slotModelGamePlugin.Helper.getOutcomeByName(gameLogicResponse,"PrizeOutcome",name);
	return new slotModelGamePlugin.PrizeOutcomeParser(prizeOutcome);
};
slotModelGamePlugin.CustomResponseParser.prototype.parseBigReelSymbolId = function(gameLogicResponse) {
	var bigReelSymbolId = "s01";
	var freeSpinBlock = slotModelGamePlugin.Helper.getOutcomeByName(gameLogicResponse,"PopulationOutcome","FreeSpin.Block");
	if(freeSpinBlock != null) {
		var blockData = slotmodelGamePluginCommonGle.StdHelper.getField(slotmodelGamePluginCommonGle.StdHelper.getField(freeSpinBlock,"Entry"),"Cell");
		bigReelSymbolId = _hcmn_.Std.string(slotmodelGamePluginCommonGle.StdHelper.getField(blockData,"#text"));
	}
	return bigReelSymbolId;
};
slotModelGamePlugin.CustomResponseParser.prototype.parseTriggerOutcome = function(response,fieldName) {
	var triggerOutcome = slotModelGamePlugin.Helper.getOutcomeByName(response,"TriggerOutcome",fieldName);
	return new slotModelGamePlugin.TriggerOutcomeParser(triggerOutcome);
};
slotModelGamePlugin.CustomResponseParser.prototype.parsePayLines = function(paytableResponse) {
	this.payLines = new _hcmn_.haxe_ds_StringMap();
	var patterns = slotmodelGamePluginCommonGle.StdHelper.getArrayField(paytableResponse,"PatternInfo");
	var _g = 0;
	while(_g < patterns.length) {
		var pattern = patterns[_g];
		++_g;
		var isPayline = slotmodelGamePluginCommonGle.StdHelper.getField(pattern,"@name");
		if(isPayline == "Paylines") {
			var lines = slotmodelGamePluginCommonGle.StdHelper.getArrayField(pattern,"Pattern");
			var _g1 = 0;
			while(_g1 < lines.length) {
				var line = lines[_g1];
				++_g1;
				var lineId = slotmodelGamePluginCommonGle.StdHelper.getField(line,"@name").split("Line ")[1];
				var cells = slotmodelGamePluginCommonGle.StdHelper.getArrayField(line,"Cell");
				var linePositions = [];
				var position = null;
				var _g2 = 0;
				while(_g2 < cells.length) {
					var cell = cells[_g2];
					++_g2;
					var name = slotmodelGamePluginCommonGle.StdHelper.getField(cell,"@name");
					position = this.parsePosition(name);
					linePositions.push(position);
				}
				var this1 = this.get_payLines();
				this1.set("bg_" + lineId,linePositions);
			}
		}
	}
};
slotModelGamePlugin.CustomResponseParser.prototype.parsePosition = function(name) {
	var pos = { x : _hcmn_.Std.parseInt(name.split("C")[1].split("R")[0]), y : _hcmn_.Std.parseInt(name.split("R")[1])};
	return pos;
};
slotModelGamePlugin.CustomResponseParser.prototype.get_payLines = function() {
	return this.payLines;
};
slotModelGamePlugin.CustomResponseParser.prototype.__class__ = slotModelGamePlugin.CustomResponseParser;
slotModelGamePlugin.FireBallsParser = function() {
};
slotModelGamePlugin.FireBallsParser.__name__ = ["slotModelGamePlugin","FireBallsParser"];
slotModelGamePlugin.FireBallsParser.prototype.schemaDigitReplacementBet = null;
slotModelGamePlugin.FireBallsParser.prototype.freeSpinSchemaDigitReplacementBet = null;
slotModelGamePlugin.FireBallsParser.prototype.betsArray = null;
slotModelGamePlugin.FireBallsParser.prototype.parseSchemaDigitReplacementBet = function(gameLogicResponse,denom) {
	this.schemaDigitReplacementBet = new _hcmn_.haxe_ds_StringMap();
	this.freeSpinSchemaDigitReplacementBet = new _hcmn_.haxe_ds_StringMap();
	this.betsArray = [];
	var schemas = slotmodelGamePluginCommonGle.StdHelper.getArrayField(gameLogicResponse,"KeyValuePairInfo");
	var _g = 0;
	while(_g < schemas.length) {
		var schema = schemas[_g];
		++_g;
		var bet = slotmodelGamePluginCommonGle.StdHelper.getField(schema,"@betMultiplier");
		var name = slotmodelGamePluginCommonGle.StdHelper.getField(schema,"@name");
		this.betsArray.push(bet);
		var tmpMap = new _hcmn_.haxe_ds_StringMap();
		var mappingArray = slotmodelGamePluginCommonGle.StdHelper.getArrayField(schema,"Mapping");
		var _g1 = 0;
		while(_g1 < mappingArray.length) {
			var item = mappingArray[_g1];
			++_g1;
			var id = slotmodelGamePluginCommonGle.StdHelper.getField(item,"@key");
			var value = slotmodelGamePluginCommonGle.StdHelper.getField(item,"@value");
			var v = slotModelGamePlugin.Helper.getFireballValueDenominated(value,denom);
			if(_hcmn_.__map_reserved[id] != null) tmpMap.setReserved(id,v); else tmpMap.h[id] = v;
			v;
		}
		if(name.substring(0,8) == "FreeSpin") {
			this.freeSpinSchemaDigitReplacementBet.set(bet,tmpMap);
			tmpMap;
		} else {
			this.schemaDigitReplacementBet.set(bet,tmpMap);
			tmpMap;
		}
	}
};
slotModelGamePlugin.FireBallsParser.prototype.parseFireBallsSet = function(gameLogicResponse,fieldName,isFreeSpin,currentBet) {
	var historyMappingArray = this.getMappingArray(gameLogicResponse,"KeyValuePairOutcome",fieldName);
	var defaultValuesMapping = "";
	if(historyMappingArray == null) return new _hcmn_.haxe_ds_StringMap();
	var _g = 0;
	while(_g < historyMappingArray.length) {
		var item = historyMappingArray[_g];
		++_g;
		var bet = slotmodelGamePluginCommonGle.StdHelper.getField(item,"@key");
		var valuesMapping = slotmodelGamePluginCommonGle.StdHelper.getField(item,"@value");
		if(bet == currentBet) return this.getActualMap(valuesMapping,isFreeSpin);
		if(bet == "default") defaultValuesMapping = valuesMapping;
	}
	return this.getActualMap(defaultValuesMapping,isFreeSpin);
};
slotModelGamePlugin.FireBallsParser.prototype.getActualMap = function(valuesMapping,isFreeSpin) {
	var actualMap = new _hcmn_.haxe_ds_StringMap();
	var _g1 = 0;
	var _g = this.betsArray.length;
	while(_g1 < _g) {
		var i = _g1++;
		var v = this.createMapSymbolValue(valuesMapping,this.betsArray[i],isFreeSpin);
		actualMap.set(this.betsArray[i],v);
		v;
	}
	return actualMap;
};
slotModelGamePlugin.FireBallsParser.prototype.createMapSymbolValue = function(valuesMapping,bet,isFreeSpin) {
	var result = new _hcmn_.haxe_ds_StringMap();
	var schemaDigitRepl;
	if(isFreeSpin) schemaDigitRepl = this.freeSpinSchemaDigitReplacementBet; else schemaDigitRepl = this.schemaDigitReplacementBet;
	var _g1 = 0;
	var _g = valuesMapping.length;
	while(_g1 < _g) {
		var i = _g1++;
		var firstId = i / 6 | 0;
		var secondId = i % 6 + 1;
		var symbolId = "v" + firstId + secondId;
		var v;
		var this1;
		this1 = _hcmn_.__map_reserved[bet] != null?schemaDigitRepl.getReserved(bet):schemaDigitRepl.h[bet];
		var key = valuesMapping.charAt(i);
		v = this1.get(key);
		if(_hcmn_.__map_reserved[symbolId] != null) result.setReserved(symbolId,v); else result.h[symbolId] = v;
		v;
	}
	return result;
};
slotModelGamePlugin.FireBallsParser.prototype.parseNextFireBallsSet = function(gameLogicResponse,stage,denom) {
	return null;
};
slotModelGamePlugin.FireBallsParser.prototype.getMappingArray = function(gameLogicResponse,sectionName,fieldName) {
	var outcomes = slotmodelGamePluginCommonGle.StdHelper.getField(gameLogicResponse,sectionName);
	var _g = 0;
	while(_g < outcomes.length) {
		var outcome = outcomes[_g];
		++_g;
		var name = slotmodelGamePluginCommonGle.StdHelper.getField(outcome,"@name");
		if(name == fieldName) return slotmodelGamePluginCommonGle.StdHelper.getArrayField(outcome,"Mapping");
	}
	return null;
};
slotModelGamePlugin.FireBallsParser.prototype.__class__ = slotModelGamePlugin.FireBallsParser;
slotModelGamePlugin.Helper = function() { };
slotModelGamePlugin.Helper.__name__ = ["slotModelGamePlugin","Helper"];
slotModelGamePlugin.Helper.getPopulationOutcomeByName = function(response,name) {
	return slotModelGamePlugin.Helper.getOutcomeByName(response,"PopulationOutcome",name);
};
slotModelGamePlugin.Helper.getOutcomeByName = function(gameLogicResponse,outcomeType,name) {
	var items = slotmodelGamePluginCommonGle.StdHelper.getArrayField(gameLogicResponse,outcomeType);
	if(items == null) return null;
	var _g = 0;
	while(_g < items.length) {
		var outcome = items[_g];
		++_g;
		var nameFound = slotmodelGamePluginCommonGle.StdHelper.getField(outcome,"@name");
		if(nameFound == name) return outcome;
	}
	return null;
};
slotModelGamePlugin.Helper.getMapping = function(obj) {
	var array = slotmodelGamePluginCommonGle.StdHelper.getArrayField(obj,"Mapping");
	var map = new _hcmn_.haxe_ds_StringMap();
	if(array != null) {
		var $it0 = _hcmn_.HxOverrides.iter(array);
		while( $it0.hasNext() ) {
			var elem = $it0.next();
			var key = slotmodelGamePluginCommonGle.StdHelper.getField(elem,"@key");
			var value = slotmodelGamePluginCommonGle.StdHelper.getField(elem,"@value");
			if(_hcmn_.__map_reserved[key] != null) map.setReserved(key,value); else map.h[key] = value;
		}
	}
	return map;
};
slotModelGamePlugin.Helper.getDefaultValue = function(obj) {
	var array = slotmodelGamePluginCommonGle.StdHelper.getArrayField(obj,"Mapping");
	var $it0 = _hcmn_.HxOverrides.iter(array);
	while( $it0.hasNext() ) {
		var elem = $it0.next();
		if(slotmodelGamePluginCommonGle.StdHelper.getField(elem,"@key") == "default") return slotmodelGamePluginCommonGle.StdHelper.getField(elem,"@value");
	}
	return null;
};
slotModelGamePlugin.Helper.parseKeyValuePairOutcome = function(platformResponse,string) {
	var outcome = slotmodelGamePluginCommonGle.StdHelper.getArrayField(platformResponse,"KeyValuePairOutcome");
	if(outcome == null) outcome = slotmodelGamePluginCommonGle.StdHelper.getArrayField(platformResponse,"KeyValuePairInfo");
	var $it0 = _hcmn_.HxOverrides.iter(outcome);
	while( $it0.hasNext() ) {
		var data = $it0.next();
		var name = slotmodelGamePluginCommonGle.StdHelper.getField(data,"@name");
		if(name == string) return data;
	}
	return null;
};
slotModelGamePlugin.Helper.getSymbolListOutcome = function(response,name) {
	return slotModelGamePlugin.Helper.getOutcomeByName(response,"SymbolListOutcome",name);
};
slotModelGamePlugin.Helper.getStage = function(platformResponse) {
	var outcomeDetail = slotmodelGamePluginCommonGle.StdHelper.getField(platformResponse,"OutcomeDetail");
	return slotmodelGamePluginCommonGle.StdHelper.getField(outcomeDetail,"Stage");
};
slotModelGamePlugin.Helper.isFreeSpinStage = function(platformResponse) {
	var stage = slotModelGamePlugin.Helper.getStage(platformResponse);
	return stage.substring(0,2) == "FS";
};
slotModelGamePlugin.Helper.getReelPictureByName = function(response,name,convertValueFn) {
	var outcome = slotModelGamePlugin.Helper.getPopulationOutcomeByName(response,name);
	if(outcome == null) return [];
	var result;
	var _g = [];
	var _g2 = 0;
	var _g1 = slotModelGamePlugin.Helper.NUM_REELS;
	while(_g2 < _g1) {
		var i = _g2++;
		_g.push((function($this) {
			var $r;
			var _g3 = [];
			{
				var _g5 = 0;
				var _g4 = slotModelGamePlugin.Helper.NUM_CELLS;
				while(_g5 < _g4) {
					var j = _g5++;
					_g3.push("");
				}
			}
			$r = _g3;
			return $r;
		}(this)));
	}
	result = _g;
	var reels = slotmodelGamePluginCommonGle.StdHelper.getField(outcome,"Entry");
	var _g11 = 0;
	while(_g11 < reels.length) {
		var reel = reels[_g11];
		++_g11;
		var cells = slotmodelGamePluginCommonGle.StdHelper.getArrayField(reel,"Cell");
		var _g21 = 0;
		while(_g21 < cells.length) {
			var cell = cells[_g21];
			++_g21;
			var value = slotmodelGamePluginCommonGle.StdHelper.getField(cell,"#text");
			var pos = slotModelGamePlugin.Helper.getReelPosition(cell,"@name");
			if(pos != null) result[pos.reel][pos.cell] = convertValueFn(pos.reel,pos.cell,value);
		}
	}
	return result;
};
slotModelGamePlugin.Helper.getReelPosition = function(field,name) {
	var name1 = slotmodelGamePluginCommonGle.StdHelper.getField(field,name);
	if(slotModelGamePlugin.Helper.REEL_POS_REGEX.match(name1)) return { reel : _hcmn_.Std.parseInt(slotModelGamePlugin.Helper.REEL_POS_REGEX.matched(1)), cell : _hcmn_.Std.parseInt(slotModelGamePlugin.Helper.REEL_POS_REGEX.matched(2))};
	return null;
};
slotModelGamePlugin.Helper.getFireballValueDenominated = function(value,denomination) {
	var parsedValue = parseFloat(value);
	if(!isNaN(parsedValue)) return _hcmn_.Std.string(commonTools.FloatUtil.correctMultiplication(denomination,parsedValue));
	return value;
};
slotModelGamePlugin.Helper.prototype.__class__ = slotModelGamePlugin.Helper;
slotModelGamePlugin.NextSpinStripeLayersImpl = function(defaultBase,baseMap,defaultFreeSpin,freeSpinMap) {
	this.defaultBaseStripeLayer = defaultBase;
	this.baseStripeLayers = baseMap;
	this.defaultFreeSpinStripeLayer = defaultFreeSpin;
	this.freeSpinStripeLayers = freeSpinMap;
};
slotModelGamePlugin.NextSpinStripeLayersImpl = ck_implements(slotModelGamePlugin.NextSpinStripeLayersImpl,slotmodelGamePluginApi.INextSpinStripeLayers);
slotModelGamePlugin.NextSpinStripeLayersImpl.__interfaces__ = [slotmodelGamePluginApi.INextSpinStripeLayers];
slotModelGamePlugin.NextSpinStripeLayersImpl.__name__ = ["slotModelGamePlugin","NextSpinStripeLayersImpl"];
slotModelGamePlugin.NextSpinStripeLayersImpl.prototype.defaultBaseStripeLayer = null;
slotModelGamePlugin.NextSpinStripeLayersImpl.prototype.baseStripeLayers = null;
slotModelGamePlugin.NextSpinStripeLayersImpl.prototype.defaultFreeSpinStripeLayer = null;
slotModelGamePlugin.NextSpinStripeLayersImpl.prototype.freeSpinStripeLayers = null;
slotModelGamePlugin.NextSpinStripeLayersImpl.prototype.getBaseStripeLayers = function(betPerLineCredit) {
	if(this.baseStripeLayers != null) {
		if(this.baseStripeLayers.h.hasOwnProperty(betPerLineCredit)) return this.baseStripeLayers.h[betPerLineCredit];
	}
	return this.defaultBaseStripeLayer;
};
slotModelGamePlugin.NextSpinStripeLayersImpl.prototype.getFreeSpinStripeLayers = function(betPerLineCredit) {
	if(this.freeSpinStripeLayers != null) {
		if(this.freeSpinStripeLayers.h.hasOwnProperty(betPerLineCredit)) return this.freeSpinStripeLayers.h[betPerLineCredit];
	}
	return this.defaultFreeSpinStripeLayer;
};
slotModelGamePlugin.NextSpinStripeLayersImpl.prototype.getStripeLayersForSynchronizedReels = function(stage,lineCount,betPerLineCredit) {
	if(stage.indexOf("FreeSpin") != -1) return this.getFreeSpinStripeLayers(betPerLineCredit);
	return this.getBaseStripeLayers(betPerLineCredit);
};
slotModelGamePlugin.NextSpinStripeLayersImpl.prototype.getStripeLayersPerBet = function(slotDefinition,stage,stakeItems) {
	return this.getBaseStripeLayers(stakeItems.stakeItems.sideBet);
};
slotModelGamePlugin.NextSpinStripeLayersImpl.prototype.__class__ = slotModelGamePlugin.NextSpinStripeLayersImpl;
slotModelGamePlugin.PrizeOutcomeParser = function(data) {
	this.data = data;
};
slotModelGamePlugin.PrizeOutcomeParser.__name__ = ["slotModelGamePlugin","PrizeOutcomeParser"];
slotModelGamePlugin.PrizeOutcomeParser.prototype.data = null;
slotModelGamePlugin.PrizeOutcomeParser.prototype.getPayout = function() {
	if(this.data == null) return 0.0;
	var pay = slotmodelGamePluginCommonGle.StdHelper.getField(this.data,"@pay");
	if(pay == null || pay == "") return 0.0;
	return parseFloat(pay);
};
slotModelGamePlugin.PrizeOutcomeParser.prototype.__class__ = slotModelGamePlugin.PrizeOutcomeParser;
slotModelGamePlugin.StripeParser = function() {
};
slotModelGamePlugin.StripeParser.__name__ = ["slotModelGamePlugin","StripeParser"];
slotModelGamePlugin.StripeParser.prototype.parseNextSpinStripeLayers = function(response,slotDefinition) {
	var reelCount = slotDefinition.reelPictureSize.reelCount;
	var baseStripIndex = this.parseStripIndexFromPopulationOutcome(response,"BaseGame.ReelSet");
	var defaultBase = this.createIntArray(reelCount,baseStripIndex);
	var freeSpinStripIndex = this.parseStripIndexFromPopulationOutcome(response,"FreeSpin.ReelSet");
	var defaultFreeSpin = this.createIntArray(reelCount,freeSpinStripIndex);
	var baseMap = this.parseBetReelSetsFromKeyValuePairOutcome(response,"BaseGame");
	var baseMapConverted = this.convertMap(baseMap,reelCount);
	var freeSpinMap = this.parseBetReelSetsFromKeyValuePairOutcome(response,"FreeSpin");
	var freeSpinMapConverted = this.convertMap(freeSpinMap,reelCount);
	return new slotModelGamePlugin.NextSpinStripeLayersImpl(defaultBase,baseMapConverted,defaultFreeSpin,freeSpinMapConverted);
};
slotModelGamePlugin.StripeParser.prototype.parseStripIndexFromPopulationOutcome = function(response,reelSetName) {
	var reelSetEntry = slotModelGamePlugin.Helper.getPopulationOutcomeByName(response,reelSetName);
	var result = 0;
	if(reelSetEntry != null) {
		var entry = slotmodelGamePluginCommonGle.StdHelper.getField(reelSetEntry,"Entry");
		var stripIndex = _hcmn_.Std.parseInt(slotmodelGamePluginCommonGle.StdHelper.getField(entry,"@stripIndex"));
		return stripIndex;
	}
	return result;
};
slotModelGamePlugin.StripeParser.prototype.createIntArray = function(size,value) {
	if(size == 0) return null;
	var _g = [];
	var _g1 = 0;
	while(_g1 < size) {
		var _ = _g1++;
		_g.push(value);
	}
	return _g;
};
slotModelGamePlugin.StripeParser.prototype.parseBetReelSetsFromKeyValuePairOutcome = function(response,stage) {
	var keyValueOutcome = slotModelGamePlugin.Helper.parseKeyValuePairOutcome(response,stage + ".BetReelSets");
	if(keyValueOutcome == null) return null;
	return slotModelGamePlugin.Helper.getMapping(keyValueOutcome);
};
slotModelGamePlugin.StripeParser.prototype.convertMap = function(data,reelCount) {
	var result = new _hcmn_.haxe_ds_IntMap();
	var $it0 = data.keys();
	while( $it0.hasNext() ) {
		var key = $it0.next();
		if(key != "default") {
			var sectionId = _hcmn_.Std.parseInt(_hcmn_.__map_reserved[key] != null?data.getReserved(key):data.h[key]) - 1;
			var keyId = _hcmn_.Std.parseInt(key);
			var value = this.createIntArray(reelCount,sectionId);
			result.h[keyId] = value;
		}
	}
	return result;
};
slotModelGamePlugin.StripeParser.prototype.__class__ = slotModelGamePlugin.StripeParser;
slotModelGamePlugin.TriggerOutcomeParser = function(triggerOutcome) {
	this.triggerOutcome = triggerOutcome;
};
slotModelGamePlugin.TriggerOutcomeParser.__name__ = ["slotModelGamePlugin","TriggerOutcomeParser"];
slotModelGamePlugin.TriggerOutcomeParser.prototype.triggerOutcome = null;
slotModelGamePlugin.TriggerOutcomeParser.prototype.getProperty = function(name,defaultValue) {
	if(this.triggerOutcome == null) return defaultValue;
	return _hcmn_.Reflect.getProperty(this.triggerOutcome,name);
};
slotModelGamePlugin.TriggerOutcomeParser.prototype.getComponent = function() {
	return this.getProperty("@component");
};
slotModelGamePlugin.TriggerOutcomeParser.prototype.getName = function() {
	return this.getProperty("@name");
};
slotModelGamePlugin.TriggerOutcomeParser.prototype.getStage = function() {
	return this.getProperty("@stage");
};
slotModelGamePlugin.TriggerOutcomeParser.prototype.getTriggers = function() {
	var trigger = this.getProperty("Trigger",null);
	var result = [];
	if(trigger != null) {
		if((trigger instanceof Array) && trigger.__enum__ == null) {
			var triggers = trigger;
			var _g = 0;
			while(_g < triggers.length) {
				var trigger1 = triggers[_g];
				++_g;
				result.push(new slotmodel.gameplugin.parser.TriggerParser(trigger1));
			}
		} else result.push(new slotmodel.gameplugin.parser.TriggerParser(trigger));
	}
	return result;
};
slotModelGamePlugin.TriggerOutcomeParser.prototype.__class__ = slotModelGamePlugin.TriggerOutcomeParser;
if(typeof slotmodel=='undefined') { var slotmodel = {}; };
if(!slotmodel.gameplugin) { slotmodel.gameplugin = {}; };
if(!slotmodel.gameplugin.parser) { slotmodel.gameplugin.parser = {}; };
slotmodel.gameplugin.parser.TriggerParser = function(trigger) {
	this.trigger = trigger;
};
slotmodel.gameplugin.parser.TriggerParser.__name__ = ["slotmodel","gameplugin","parser","TriggerParser"];
slotmodel.gameplugin.parser.TriggerParser.prototype.trigger = null;
slotmodel.gameplugin.parser.TriggerParser.prototype.getName = function() {
	return this.getProperty("@name");
};
slotmodel.gameplugin.parser.TriggerParser.prototype.getPriority = function() {
	return this.getProperty("@priority");
};
slotmodel.gameplugin.parser.TriggerParser.prototype.getStageConnector = function() {
	return this.getProperty("@stageConnector");
};
slotmodel.gameplugin.parser.TriggerParser.prototype.getProperty = function(name,defaultValue) {
	if(this.trigger == null) return defaultValue;
	return _hcmn_.Reflect.getProperty(this.trigger,name);
};
slotmodel.gameplugin.parser.TriggerParser.prototype.__class__ = slotmodel.gameplugin.parser.TriggerParser;
slotModelGamePlugin.GamePlugin.GAME_ID = "GameTemplate";
;
slotModelGamePlugin.GamePlugin.PF_RESPONSE_PARSER_ERROR_ID = 9999;
;
slotModelGamePlugin.BonusParser.FIREBALL_REGEXP = new _hcmn_.EReg("^[v0-9M].+","");
;
slotModelGamePlugin.Helper.NUM_REELS = 5;
;
slotModelGamePlugin.Helper.NUM_CELLS = 3;
;
slotModelGamePlugin.Helper.REEL_POS_REGEX = new _hcmn_.EReg("L0C([0-9])R([0-9])","");
;
return {
  exports:slotModelGamePlugin,
  activator:slotModelGamePlugin.ModuleActivator
};
});
