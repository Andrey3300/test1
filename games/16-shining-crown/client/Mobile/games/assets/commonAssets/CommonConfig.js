function CommonConfig() {
    this.commonSounds = [
        {
            src: 'mainGameSounds.mp3',
            id: 'mainSounds',
            sounds: [
                {
                    name: 'changeDenominationSound',
                    // This event uses the spinSound audio data
                    start: 51.058,
                    duration: 0.75,
                    type: 'common',
                },
                { name: 'coinsSound', start: 0.55, duration: 10, type: 'common' },
                {
                    name: 'collectSound',
                    start: 10.6,
                    duration: 1.839,
                    type: 'common',
                },
                {
                    name: 'creditSound',
                    start: 12.489,
                    duration: 0.777,
                    type: 'common',
                },
                {
                    name: 'currencySound',
                    start: 13.316,
                    duration: 1.464,
                    type: 'common',
                },
                {
                    name: 'fastPlayButtonSound_0',
                    start: 14.83,
                    duration: 0.464,
                    type: 'common',
                },
                {
                    name: 'fastPlayButtonSound_1',
                    start: 15.343,
                    duration: 0.5,
                    type: 'common',
                },
                {
                    name: 'fastPlayButtonSound_2',
                    start: 15.894,
                    duration: 0.504,
                    type: 'common',
                },
                {
                    name: 'fullLine1',
                    start: 16.448,
                    duration: 4.839,
                    type: 'common',
                },
                {
                    name: 'fullLine2',
                    start: 21.337,
                    duration: 4.839,
                    type: 'common',
                },
                {
                    name: 'fullLine3',
                    start: 26.226,
                    duration: 4.839,
                    type: 'common',
                },
                {
                    name: 'fullLine4',
                    start: 31.115,
                    duration: 5.839,
                    type: 'common',
                },
                {
                    name: 'gambleCardClickSound',
                    start: 37.004,
                    duration: 0.099,
                    type: 'common',
                },
                {
                    name: 'gambleLostSound',
                    start: 37.153,
                    duration: 0.995,
                    type: 'common',
                },
                {
                    name: 'gambleOpenSound',
                    start: 38.198,
                    duration: 1.964,
                    type: 'common',
                },
                {
                    name: 'gambleWonSound',
                    start: 40.212,
                    duration: 1,
                    type: 'common',
                },
                {
                    name: 'hideDenominationsSound',
                    start: 41.262,
                    duration: 0.991,
                    type: 'common',
                },
                {
                    name: 'lineChangeSound1',
                    start: 42.303,
                    duration: 0.964,
                    type: 'common',
                },
                {
                    name: 'lineChangeSound2',
                    start: 43.317,
                    duration: 0.964,
                    type: 'common',
                },
                {
                    name: 'lineChangeSound3',
                    start: 44.331,
                    duration: 0.964,
                    type: 'common',
                },
                {
                    name: 'lineChangeSound4',
                    start: 45.345,
                    duration: 0.964,
                    type: 'common',
                },
                {
                    name: 'lineChangeSound5',
                    start: 46.359,
                    duration: 0.964,
                    type: 'common',
                },
                {
                    name: 'moneyAnimationEndSound',
                    start: 47.373,
                    duration: 1.714,
                    type: 'common',
                },
                {
                    name: 'paytableSound',
                    start: 49.137,
                    duration: 0.839,
                    type: 'common',
                },
                {
                    name: 'showDenominationsSound',
                    start: 50.026,
                    duration: 0.983,
                    type: 'common',
                },
                {
                    name: 'spinSound',
                    start: 51.058,
                    duration: 0.75,
                    type: 'common',
                },
                {
                    name: 'startAutoplaySound',
                    start: 51.858,
                    duration: 0.777,
                    type: 'common',
                },
                {
                    name: 'stopAutoplaySound',
                    start: 52.685,
                    duration: 0.902,
                    type: 'common',
                },
                {
                    name: 'stopReelAllSound',
                    start: 53.636,
                    duration: 0.688,
                    type: 'common',
                },
                {
                    name: 'stopReelSound',
                    start: 54.374,
                    duration: 0.75,
                    type: 'common',
                },
                {
                    name: 'unmuteSound',
                    start: 55.174,
                    duration: 1.777,
                    type: 'common',
                },
            ],
        },
        {
            src: 'mobileMainSounds.mp3',
            id: 'mobileMainSounds',
            sounds: [
                { name: 'selectBetSound1', start: 16.036, duration: 0.75 },
                { name: 'selectBetSound2', start: 17.036, duration: 0.6 },
                { name: 'selectBetSound3', start: 18.036, duration: 0.7 },
                { name: 'selectBetSound4', start: 19.036, duration: 0.55 },
                { name: 'selectBetSound5', start: 20.036, duration: 0.7 },
            ],
        },
    ]

    this.jackpotSounds = [
        {
            src: 'jackpotSounds.mp3',
            id: 'jackpotSounds',
            sounds: [
                { name: 'jackpotBackgroundSound', start: 0.036, duration: 8 },
                { name: 'jackpotCardOpenSound', start: 9.036, duration: 0.29 },
                { name: 'jackpotShowWinnerSound', start: 10.036, duration: 0.79 },
                { name: 'jackpotWinSound1', start: 12.036, duration: 6.85 },
                { name: 'jackpotWinSound2', start: 20.036, duration: 5.96 },
                { name: 'jackpotWinSound3', start: 27.036, duration: 6.85 },
                { name: 'jackpotWinSound4', start: 35.036, duration: 6.05 },
                { name: 'jackpotIntroSound', start: 42.036, duration: 5.15 },
                { name: 'jackpotCardClickSound', start: 48.036, duration: 0.18 },
                { name: 'jackpotCardFigurePulse', start: 49.036, duration: 0.28 },
                { name: 'jackpotCardFigureMove', start: 50.036, duration: 0.6 },
            ],
        },
    ]

    this.jackpotScarabSounds = [
        {
            src: 'jackpotScarabSounds.mp3',
            id: 'jackpotScarabSounds',
            sounds: [
                { name: 'jackpotScarabIntroSound', start: 0, duration: 4.475 },
                { name: 'jackpotScarabCrackSound', start: 5, duration: 0.472 },
                { name: 'jackpotScarabPlacingCrystalSound', start: 6, duration: 1.132 },
                { name: 'jackpotScarabStepsSound', start: 8, duration: 0.7 },
                { name: 'jackpotScarabBackgroundSound', start: 9, duration: 9.6 },
                { name: 'jackpotScarabPopUpSound', start: 19, duration: 16.695 },
                { name: 'jackpotScarabLevelComplete0', start: 36, duration: 1.2 },
                { name: 'jackpotScarabLevelComplete1', start: 38, duration: 1.2 },
                { name: 'jackpotScarabLevelComplete2', start: 40, duration: 1.2 },
                { name: 'jackpotScarabLevelComplete3', start: 42, duration: 1.2 },
                { name: 'jackpotScarabLevelComplete4', start: 44, duration: 1.2 },
                { name: 'jackpotScarabCollect', start: 46, duration: 0.879 },
                { name: 'jackpotShowWinnerSound', start: 47, duration: 0.984 },
            ],
        },
    ]
}

window['egtGlobal'].CommonConfig = CommonConfig
