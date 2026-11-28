{
    loader: [
        {id:"win-controller-assets", type:"pack", url:"./", config:{ loader:[
            {id:"win-controller-configuration", type:"preload-asset", url:"win-controller-configuration.json${cache.value}"},
            // (*1) for loading default viewbuilder files in pack (spritesheet JSON & PNG) sub loader can be omitted
            {id:"WIN_FRAME_VB", type:"viewbuilder", url:"WIN_FRAME_VB.viewbuilder.json" },
            {id:"WIN_FRAME_DISABLED_VB", type:"viewbuilder", url:"WIN_FRAME_DISABLED_VB.viewbuilder.json"},
            {id:"WIN_TENSION_FRAME_VB", type:"viewbuilder", url:"WIN_TENSION_FRAME_VB.viewbuilder.json"},
            {id:"WIN_SYMBOLS_MERGED_VB", type:"viewbuilder", url:"WIN_SYMBOLS_MERGED_VB.viewbuilder.json"},
            {id:"WIN_SYMBOLS_MERGED_VB_2", type:"viewbuilder", url:"WIN_SYMBOLS_MERGED_VB_2.viewbuilder.json" },
            {id:"WIN_SYMBOLS_MERGED_VB_3", type:"viewbuilder", url:"WIN_SYMBOLS_MERGED_VB_3.viewbuilder.json" },
            {id:"WIN_SYMBOLS_MERGED_VB_4", type:"viewbuilder", url:"WIN_SYMBOLS_MERGED_VB_4.viewbuilder.json" },
            {id:"WIN_SYMBOLS_MERGED_VB_5", type:"viewbuilder", url:"WIN_SYMBOLS_MERGED_VB_5.viewbuilder.json" },
            {id:"WIN_CONTROLLER_TEXT_CONTAINER", type:"viewbuilder", url:"../../default/text/textFieldsContainer.viewbuilder.json", config: {loader: []}},
            {id:"WIN_SHADOW", type: "viewbuilder", url: "WIN_SHADOW.viewbuilder.json", config:{loader:[]}},
            {id:"WIN_EXPANDING_WILD", type:"viewbuilder", url:"WIN_EXPANDING_WILD.viewbuilder.json"},
            {id:"WIN_CONTROLLER_CONFIGURATION", type:"preload-asset", url:"../../../../win-controller-plugin/mobile-winControllerPlugin.config.json${cache.value}"},
            {id:"FIREBALL_LABELS", type: "viewbuilder", url: "../reels/fireball_labels.viewbuilder.json"},
            {id:"BIG_FIREBALL_LABELS", type: "viewbuilder", url: "../reels/big_fireball_labels.viewbuilder.json"},
			{id: "blackFont", type: "bitmapfont", url: "blackFont.xml"},
			{id: "BlackFontBig", type: "bitmapfont", url: "BlackFontBig.xml"}
          ]}}
    ]
}
