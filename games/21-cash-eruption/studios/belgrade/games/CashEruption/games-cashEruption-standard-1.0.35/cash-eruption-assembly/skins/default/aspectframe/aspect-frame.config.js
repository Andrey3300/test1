{
  loader: [
    {id: "aspect-frame-assets", type: "pack", url: ".", config: {
      loader: [
        {id: "aspect_frame_config_json", type: "viewbuilder", url: "aspect_frame.viewbuilder.json", config: {
          loader: [
            {id: "aspect_frame_spritesheet_img", type: "preload-asset", url:  "aspect_frame_spritesheet.png"},
            {id: "aspect_frame_spritesheet_json", type: "preload-asset", url: "aspect_frame_spritesheet.json"}
          ]
        }}
      ]
    }}
  ]
}
