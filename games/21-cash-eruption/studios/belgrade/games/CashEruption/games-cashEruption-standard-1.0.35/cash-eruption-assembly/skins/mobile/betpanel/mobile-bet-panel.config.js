{
	variables: [],
	loader: [
		{id: "betpanel-assets", type: "pack", url: ".", config: {loader: [
			{id: "panel_layout.viewbuilder.json", type: "viewbuilder", url: "panel_layout.viewbuilder.json"},
			{id: "betpanel_definition_config.json", type: "preload-asset", url: "betpanel_definition_config.json${cache.value}"}
		]}},
		{id: "betpanel-animations", type: "pack", url: ".",config: {loader: [
			{id: "panel_animations.viewbuilder.json", type: "viewbuilder", url: "panel_animations.viewbuilder.json"}
		]}}
	]
}
