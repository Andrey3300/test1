{
    loader: [
        {id: "reel-assets", type: "pack", url: "./", config: { loader: [
            {id: "reel-config", type: "preload-asset", url: "reels_config.json${cache.value}"},
            {id: "bonus-reels-config", type: "preload-asset", url: "bonus_reels_config.json${cache.value}"},
            {id: "fs-reels-config", type: "preload-asset", url: "freespin_reel_config.json${cache.value}"},
            {id: "reels_graphics.viewbuilder_json", type: "viewbuilder", url: "reels_graphics.viewbuilder.json"},
            {id: "fireball_labels_json", type: "viewbuilder", url: "fireball_labels.viewbuilder.json"},
            {id: "fs_fireball_labels_json", type: "viewbuilder", url: "big_fireball_labels.viewbuilder.json"}
        ]}}
    ]
}
