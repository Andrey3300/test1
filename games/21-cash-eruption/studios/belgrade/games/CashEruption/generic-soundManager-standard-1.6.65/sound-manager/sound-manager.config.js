 {

	loader:[
	{id:"howler", type:"javascript", url:"../../core-externalLibs-standard-${externalLibs.version}/howler/howler.min.js", config:{module:"howler"}},
	{id:"cri", type:"javascript", url: "../../core-externalLibs-standard-${externalLibs.version}/criware-js/criadx2.min.js", config:{module:"cri", shim:"import:cri", loadempty : "${CRIWARE.exclude}"}},	
	
	{id:"sound-manager-component-api", type:"javascript", url:"../sound-manager-api/soundManagerApi.js"},
	{id:"sound-manager-component-loader", type:"javascript", url:"../sound-manager-loader/soundManagerLoader.js"},
	{id:"sound-manager-component", type:"javascript", url:"../sound-manager/soundManager.js"}
	]
}
