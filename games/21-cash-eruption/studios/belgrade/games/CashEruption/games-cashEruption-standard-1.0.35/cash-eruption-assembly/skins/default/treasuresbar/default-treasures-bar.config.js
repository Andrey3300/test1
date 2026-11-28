{
  loader: [
    {id: "treasures-bar-assets", type: "pack", url: ".", config: {
      loader: [
        {id: "treasures_bar_config_json", type: "viewbuilder", url: "treasures_bar.viewbuilder.json", config: {
          loader: [
            {id: "treasures_bar_spritesheet_img", type: "preload-asset", url: "treasures_bar_spritesheet.png"},
            {id: "treasures_bar_spritesheet_json", type: "preload-asset", url: "treasures_bar_spritesheet.json"}
          ]
        }}
      ]
    }}
  ]
}
