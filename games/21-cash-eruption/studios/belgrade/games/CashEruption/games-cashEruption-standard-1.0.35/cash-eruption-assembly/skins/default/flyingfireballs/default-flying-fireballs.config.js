{
  loader: [
    {id: "flying-fireballs-assets", type: "pack", url: ".", config: {
      loader: [
        {id: "flying_fireballs_config_json", type: "viewbuilder", url: "flying_fireballs.viewbuilder.json"},
        {id: "flying_fireballs_animation_config_json", type: "viewbuilder", url: "flying_fireballs_animation.viewbuilder.json"},
        {id: "flying_fireballs_definition_config_json", type: "preload-asset", url: "flying_fireballs_definition_config.json${cache.value}"}
      ]
    }}
  ]
}
