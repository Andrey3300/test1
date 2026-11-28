{
    loader: [{
            id: "paytable-assets",
            type: "pack",
            url: ".",
            config: {
                loader: [{
                        id: "paytable_definition_config.json",
                        type: "preload-asset",
                        url: "paytable_definition_config.json"
                    }
                ]
            }
        }
    ]
}
