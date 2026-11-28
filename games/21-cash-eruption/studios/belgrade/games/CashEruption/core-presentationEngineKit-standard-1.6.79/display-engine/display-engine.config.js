
{
	loader : [
		{
			id : "pixi-lib",
			type : "javascript",
			loadtype : "block",
			url : "../../core-externalLibs-standard-${externalLibs.version}/pixi-js/pixi.4.7.3.min.js",
			config :
			{
				module : "PIXI",
				shim : "PIXI",
				category : "bundle"
			}
		},
		{
			id : "babylon-lib",
			type : "javascript",
			loadtype : "block",
			url : "../../core-externalLibs-standard-${externalLibs.version}/babylon-js/babylon.js",
			config :
			{
				module : "BABYLON",
				shim : "BABYLON",
				category : "bundle",
				loadempty : "${BABYLON.exclude}"
			}
		},
		{
			id : "pixi-particles-lib",
			type : "javascript",
			url : "../../core-externalLibs-standard-${externalLibs.version}/pixi-particles/pixi-particles.min.js",
			config :
			{
				module : "PIXI.particles",
				shim : "import:PIXI.particles",
				category : "bundle"
			}
		},
		{
			id : "display-engine-utils",
			type : "javascript",
			url : "../display-engine-utils/displayEngineUtils.js"
		},
		{
			id : "display-engine-api",
			type : "javascript",
			url : "../display-engine-api/displayEngineApi.js"
		},
		{
			id : "display-engine-impl",
			type : "javascript",
			url : "displayEngine.js"
		},
		{
			id : "display-engine-loader",
			type : "javascript",
			url : "../display-engine-loader/displayEngineLoader.js"
		}
		
	]
}
