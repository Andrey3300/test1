{
    loader: [
        {id: "popups-assets", type: "pack", url: ".", config: {
          loader: [
            {id:"popups.viewbuilder.json",type:"viewbuilder",url:"popups.viewbuilder.json",config:{
                loader:[
                    {id:"popups_spritesheet_json", type:"preload-asset", url:"popups_spritesheet.json"},
                    {id:"popups_spritesheet_img", type:"preload-asset", url:"popups_spritesheet.png"}
                    ]
                }
            },
             {id:"popups_animation.viewbuilder.json",type:"viewbuilder",url:"popups_animation.viewbuilder.json",config:{
                 loader:[
                     {id:"popups_animation_spritesheet_json", type:"preload-asset", url:"popups_animation_spritesheet.json"},
                     {id:"popups_animation_spritesheet_img", type:"preload-asset", url:"popups_animation_spritesheet.png"},
                     ]
                 }
             },
          ]
        }}
    ]
}
