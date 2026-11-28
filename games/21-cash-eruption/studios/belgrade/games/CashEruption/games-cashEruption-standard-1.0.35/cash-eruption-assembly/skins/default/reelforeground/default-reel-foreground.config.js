{
  loader: [
    {id: "reel-foreground-assets", type: "pack", url: ".", config: {
      loader: [
        {id: "reel_foreground_config_json", type: "viewbuilder", url: "reel_foreground.viewbuilder.json", config: {
          loader: [
            {id: "reel_foreground_spritesheet_img", type: "preload-asset", url: "reel_foreground_spritesheet.png"},
            {id: "reel_foreground_spritesheet_json", type: "preload-asset", url: "reel_foreground_spritesheet.json"}
          ]
        }}
      ]
    }}
  ]
}
