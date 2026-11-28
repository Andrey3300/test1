;(() => {
    const preventNoLeftClickEvents = ['mousedown', 'pointerdown']
    const gpts = document.getElementById('gpts')

    preventNoLeftClickEvents.forEach((eventName) => {
        gpts.addEventListener(
            eventName,
            (event) => {
                if (event.button > 0) {
                    event.preventDefault()
                    event.stopPropagation()

                    return false
                }
            },
            {
                passive: false,
                capture: true,
            }
        )
    })
})()
