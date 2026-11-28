{
    loader: [
        {id: "popups-assets", type: "config", url: "../default/popups/popups_assets.config.js"},
        {id: "default-background", type: "config", url: "../default/background/default-background.config.js"},
        {id: "mobile-bet-panel", type: "config", url: "../mobile/betpanel/mobile-bet-panel.config.js"},
        {id: "gamelayout-config", type: "preload-asset", url: "gamelayout/gamelayout.json${cache.value}"},
        {id: "reels-assets", type: "config", url: "../mobile/reels/reels-assets.config.js"},
        {id: "default-reelbackground", type: "config", url: "../default/reelbackground/default-reel-background.config.js${cache.value}"},
        {id: "default-reelforeground", type: "config", url: "../default/reelforeground/default-reel-foreground.config.js${cache.value}"},
        {id: "aspect_frame", type: "config", url: "../default/aspectframe/aspect-frame.config.js"},
        {id: "default-logo", type: "config", url: "../default/logo/default-logo.config.js"},
        {id: "default-treasures-bar", type: "config", url: "../default/treasuresbar/default-treasures-bar.config.js"},
        {id: "default-flying-fireballs", type: "config", url: "../default/flyingfireballs/default-flying-fireballs.config.js"},
        {id: "default-bonus-panels", type: "config", url: "../default/bonuspanels/default-bonus-panels.config.js"},
        {id: "default-promospins", type:"config", url:"../default/promospins/default-promospins.config.js"},
        {id: "winmeter-assets", type: "pack", url: "../default/winmeter/", config: { loader: [
                {id: "winmeter_layout.viewbuilder.json", type: "viewbuilder", url: "../../default/winmeter/winmeter_layout.viewbuilder.json"},
                {id: "winmeter_flame", type: "viewbuilder", url: "winmeter_flame.viewbuilder.json", config: {loader: [
                     {id:"winmeter_flame_spritesheet_json", type:"preload-asset", url:"winmeter_flame_spritesheet.json"},
                     {id:"winmeter_flame_spritesheet_img", type:"preload-asset", url:"winmeter_flame_spritesheet.png"},
                     {id:"PARTICLES_ANIMATION_animation_json", type:"preload-asset", url:"particles/animation.json"},
                     {id:"PARTICLES_ANIMATION_json", type:"preload-asset", url:"particles/particles.json"},
                    ]}},
                {id: "TEXT_CONTAINER", type: "viewbuilder", url: "../text/textFieldsContainer.viewbuilder.json", config: {loader: []}},
                {id: "winmeter_definition_config.json", type: "preload-asset", url: "../../mobile/winmeter/winmeter_definition_config.json${cache.value}"}
        ]}},
        {id: "freespin-panel-assets", type: "pack", url: "../mobile/freespins/", config: {loader: [
            {id: "freespin_panel_config_json", type: "viewbuilder", url: "freespins_betpanel.viewbuilder.json"},
        ]}},
		{id: "reel-config_json",type: "preload-asset",url: "./reels/reels_config.json"},
        {id: "win-controller-assets", type: "config", url: "../mobile/wincontroller/win-controller.config.js"},
        {id: "default-paytable", type: "config", url: "../default/paytable/default-paytable.config.js"},
        {id: "default-sounds", type: "config", url: "../default/sounds/default-sounds.config.js${cache.value}"},
        {id: "mobile-tutorial", type:"config", url:"../default/tutorial/default-tutorial.config.js"}
    ]
}
