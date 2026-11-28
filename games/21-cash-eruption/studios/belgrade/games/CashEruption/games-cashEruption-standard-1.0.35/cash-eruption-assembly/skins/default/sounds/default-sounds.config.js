{
    loader:[
        {id:"soundplayer-assets", type:"pack", url:".", config:{
        loader:[
            {id: "sounds", condition: "'${browserIE}'=='false'", type: "sound", url: "SOUND_FILE", config: {types: ["mp3"]}},
            {id: "soundsIE", loadtype: "block", condition: "'${browserIE}'=='true'", type: "sound-pack", url: "./soundsIE", config:
                {
                    loader: [
                       {type: "sound", id: "SpinButton", url: "SpinButton", config:{types:["mp3"]}},
                       {type: "sound", id: "SpinButton", url: "SpinButton", config:{types:["mp3"]}},
                       {type: "sound", id: "OptionsButton", url: "OptionsButton", config:{types:["mp3"]}},
                       {type: "sound", id: "OptionsCloseButton", url: "OptionsCloseButton", config:{types:["mp3"]}},
                       {type: "sound", id: "OptionsSelectButton", url: "OptionsSelectButton", config:{types:["mp3"]}},
                       {type: "sound", id: "PaysButton", url: "PaysButton", config:{types:["mp3"]}},
                       {type: "sound", id: "PaysCloseButton", url: "PaysCloseButton", config:{types:["mp3"]}},
                       {type: "sound", id: "BetDown", url: "BetDown", config:{types:["mp3"]}},
                       {type: "sound", id: "BetUp", url: "BetUp", config:{types:["mp3"]}},
                       {type: "sound", id: "MaxBetReached", url: "MaxBetReached", config:{types:["mp3"]}},
                       {type: "sound", id: "AutoPlayButton", url: "AutoPlayButton", config:{types:["mp3"]}},
                       {type: "sound", id: "MultiplierSmartSound0", url: "MultiplierSmartSound0", config:{types:["mp3"]}},
                       {type: "sound", id: "MultiplierSmartSound1", url: "MultiplierSmartSound1", config:{types:["mp3"]}},
                       {type: "sound", id: "MultiplierSmartSound2", url: "MultiplierSmartSound2", config:{types:["mp3"]}},
                       {type: "sound", id: "Smart1", url: "Smart1", config:{types:["mp3"]}},
                       {type: "sound", id: "Smart2", url: "Smart2", config:{types:["mp3"]}},
                       {type: "sound", id: "Smart3", url: "Smart3", config:{types:["mp3"]}},
                       {type: "sound", id: "ReelIndex0", url: "ReelIndex0", config:{types:["mp3"]}},
                       {type: "sound", id: "ReelIndex1", url: "ReelIndex1", config:{types:["mp3"]}},
                       {type: "sound", id: "ReelIndex2", url: "ReelIndex2", config:{types:["mp3"]}},
                       {type: "sound", id: "Symbolx3", url: "Symbolx3", config:{types:["mp3"]}},
                       {type: "sound", id: "Anticipation", url: "Anticipation", config:{types:["mp3"]}},
                       {type: "sound", id: "BonusBell", url: "BonusBell", config:{types:["mp3"]}},
                       {type: "sound", id: "BonusPreshow", url: "BonusPreshow", config:{types:["mp3"]}},
                       {type: "sound", id: "BonusInitiated", url: "BonusInitiated", config:{types:["mp3"]}},
                       {type: "sound", id: "FireLoop", url: "FireLoop", config:{types:["mp3"]}},
                       {type: "sound", id: "Rollup", url: "Rollup", config:{types:["mp3"]}},
                       {type: "sound", id: "RollupTerm", url: "RollupTerm", config:{types:["mp3"]}},
                       {type: "sound", id: "Multiplier", url: "Multiplier", config:{types:["mp3"]}},
                       {type: "sound", id: "RS0", url: "RS0", config:{types:["mp3"]}},
                       {type: "sound", id: "BonusTransitionInMusic", url: "BonusTransitionInMusic", config:{types:["mp3"]}},
                       {type: "sound", id: "HotRollBonus", url: "HotRollBonus", config:{types:["mp3"]}},
                       {type: "sound", id: "BonusWin", url: "BonusWin", config:{types:["mp3"]}},
                       {type: "sound", id: "TransitionOut", url: "TransitionOut", config:{types:["mp3"]}},
                       {type: "sound", id: "IntroMusic", url: "IntroMusic", config:{types:["mp3"]}},
                       {type: "sound", id: "TutorialMusic", url: "TutorialMusic", config:{types:["mp3"]}},
                       {type: "sound", id: "BaseGameMusic", url: "BaseGameMusic", config:{types:["mp3"]}},
                       {type: "sound", id: "BonusMusic", url: "BonusMusic", config:{types:["mp3"]}},
                       {type: "sound", id: "ReelSpinStop", url: "ReelSpinStop", config:{types:["mp3"]}},
                       {type: "sound", id: "GameInfo", url: "GameInfo", config:{types:["mp3"]}}
                    ]
                }
            },
            {id: "soundMapIE", type: "preload-asset", url: "SOUND_FILE.soundmap.json",config: {}},
            {id: "soundevents", type:"preload-asset", url:"soundevents.json${cache.value}"}
        ]}}
    ]
}
