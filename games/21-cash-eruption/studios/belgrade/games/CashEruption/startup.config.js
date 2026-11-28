{
    variables : [
        {
            name: "cache.value",
            value: "true" === "false" ? "?cache=" + Date.now() : ""
        },
        {
            name: "paths.skins",
            value: "games-cashEruption-standard-1.0.35/cash-eruption-assembly/skins"
        },
        {
            name: "BABYLON.exclude",
            value: "true"
        },
        {
            name: "auto.hide.preloader",
            value: "false"
        },
        {
            name: "CRIWARE.exclude",
            value: "true"
        },
        {
            name: "language",
            value: "en"
        },
        {
            name: "componentModel.version",
            value: "1.6.79"
        },
        {
            name: "reels.version",
            value: "1.6.65"
        },
        {
            name: "betPanel.version",
            value: "1.6.65"
        },
        {
            name: "winMeter.version",
            value: "1.6.65"
        },
        {
            name: "winController.version",
            value: "1.6.62"
        },
        {
            name: "gameLayout.version",
            value: "1.6.65"
        },
        {
            name: "pfCommunicator.version",
            value: "1.6.79"
        },
        {
            name: "soundManager.version",
            value: "1.6.65"
        },
        {
            name: "paytable.version",
            value: "1.6.65"
        },
        {
            name: "money.version",
            value: "1.6.80"
        },
        {
            name: "background.version",
            value: "1.6.65"
        },
        {
            name: "presentationEngineKit.version",
            value: "1.6.79"
        },
        {
            name: "externalLibs.version",
            value: "1.6.80"
        },
        {
            name: "stateMachine.version",
            value: "1.6.79"
        },
        {
            name: "slotModel.version",
            value: "1.6.78"
        },
        {
            name: "clientKernel.version",
            value: "1.6.80"
        },
        {
            name: "cashEruption.version",
            value: "1.0.35"
        },
        {
            name: "translationManager.version",
            value: "1.6.79"
        },
        {
            name: "gaff.version",
            value: "1.1.17"
        },
        {
            name: "qaTools.version",
            value: "1.1.12"
        },
        {
            name: "clientTestComponent.version",
            value: "1.1.9"
        },
        {
            name: "fps.version",
            value: "1.1.10"
        },
        {
            name: "soundTestTool.version",
            value: "1.1.7"
        }
    ],
    importurlvariables :[],
    preloadvariables: [
        {
            name: "skin.scaleoptions",
            value: "high"
        },
        {
            name: "skin.scaleoptions.high",
            value: "100"
        },
        {
            name: "skin.scaleoptions.default",
            value: "high"
        },
        {
            name: "skin.targetfps.medium",
            value: "60"
        },
        {
            name: "skin.targetfps.high",
            value: "60"
        },
        {
            name: "totalItems.default",
            value: "199"
        },
        {
            name: "totalItems.desktop",
            value: "199"
        },
        {
            name: "totalItems.mobile",
            value: "204"
        },
        {
            name: "totalItems.tablet",
            value: "204"
        }
    ],
    loader: [
        {
            id: "environment",
            type: "preload-asset",
            url: "environment.json"
        },
        {
            id: "logger-impl",
            type: "preload-asset",
            url: "core-clientKernel-standard-1.6.80/logger/logger-impl.json"
        },
        {
            condition: "'${config}'!='displayengine' && '${config}'!='viewbuildervisual'",
            id: 'assembly-config',
            type: 'config',
            url: 'games-cashEruption-standard-${cashEruption.version}/cash-eruption-assembly/assembly.config.js${cache.value}'
        },
        {
            condition: "'${config}'=='displayengine'",
            id: 'displayengine',
            type: 'config',
            url: 'core-presentationEngineKit-standard-1.6.79/display-engine-demo/display-engine-demo.config.js'
        },
        {
            condition: "'${config}'=='viewbuildervisual'",
            id: 'viewbuildervisual',
            type: 'config',
            url: 'core-presentationEngineKit-standard-1.6.79/view-builder-visual/view-builder-visual.config.js'
        }
    ]
}
