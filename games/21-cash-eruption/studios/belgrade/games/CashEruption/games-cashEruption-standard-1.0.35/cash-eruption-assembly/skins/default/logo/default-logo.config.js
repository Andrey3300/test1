{
  loader: [
    {id: "logo-assets", type: "pack", url: ".", config: {
      loader: [
        {id: "logo_config_json", type: "viewbuilder", url: "logo.viewbuilder.json", config: {
          loader: [
            {id: "logo_spritesheet_img", type: "preload-asset", url: "logo_spritesheet.png"},
            {id: "logo_spritesheet_json", type: "preload-asset", url: "logo_spritesheet.json"}
          ]
        }}
      ]
    }}
  ]
}
