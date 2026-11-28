{
  loader: [
    {id: "reel-background-assets", type: "pack", url: ".", config: {
      loader: [
        {id: "reel_background_config_json", type: "viewbuilder", url: "reel_background.viewbuilder.json", config: {
          loader: [
            {id: "reel_background_spritesheet_img", type: "preload-asset", url: "reel_background_spritesheet.png"},
            {id: "reel_background_spritesheet_json", type: "preload-asset", url: "reel_background_spritesheet.json"}
          ]
        }}
      ]
    }}
  ]
}
