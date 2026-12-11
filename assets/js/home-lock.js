// Block pinch and ctrl+wheel zoom. A one-finger move is left alone so the page can scroll.
(() => {
    const stop = event => event.preventDefault();
    for (const name of ['gesturestart', 'gesturechange', 'gestureend']) addEventListener(name, stop, {passive: false});
    addEventListener('wheel', event => { if (event.ctrlKey) event.preventDefault(); }, {passive: false});
})();
