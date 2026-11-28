{
    loader:[
    {id:"tutorial-assets", type:"pack", url:".", config:{
        loader:[
        {id:"tutorial.viewbuilder.json", type:"viewbuilder", url:"tutorial.viewbuilder.json", config:{
            loader:[
                {id:"tutorial_spritesheet_img", type:"preload-asset", url:"tutorial_spritesheet.png"},
                {id:"tutorial_spritesheet_json", type:"preload-asset", url:"tutorial_spritesheet.json"}
            ]}
        },
        {id:"tutorial_animation.viewbuilder.json", type:"viewbuilder", url:"../../default/tutorial/tutorial_animation.viewbuilder.json", config:{
            loader:[
                {id:"tutorial_animation_spritesheet_img", type:"preload-asset", url:"tutorial_animation_spritesheet.png"},
                {id:"tutorial_animation_spritesheet_json", type:"preload-asset", url:"tutorial_animation_spritesheet.json"}
            ]}
        },
        {id:"tutorial-configuration.json", type:"preload-asset", url:"tutorial-configuration.json"}
      ]}}
    ]
}
