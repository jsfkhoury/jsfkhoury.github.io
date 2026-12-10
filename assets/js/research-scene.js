// Every visit opens with the flyover, then the ducks take over the same space.
// Artwork and code for a scene are requested only when its turn comes.
(() => {
    const slot = document.querySelector("[data-scene-slot]");
    if (!slot) return;
    const planes = slot.querySelector(':scope > [data-scene="planes"]');
    const later = slot.querySelector(":scope > template[data-scene-later]");
    const ducks = later ? later.content.firstElementChild : slot.querySelector(':scope > [data-scene="ducks"]');
    const motion = matchMedia("(prefers-reduced-motion: reduce)");

    function load(scene, done) {
        const script = document.createElement("script");
        script.integrity = scene.dataset.integrity;
        script.src = scene.dataset.script;
        if (done) script.onerror = done;
        document.head.append(script);
    }

    if (!planes || !ducks) {
        const only = planes || ducks;
        if (only) load(only);
        return;
    }
    // The ducks wait inside a template, so only one scene ever occupies the space.
    function handOver() {
        if (!later.isConnected) return;
        slot.insertBefore(document.importNode(ducks, true), planes);
        later.remove();
        planes.remove();
        load(ducks);
    }
    if (motion.matches) {
        handOver();
        return;
    }
    planes.addEventListener("scene:done", handOver, {once: true});
    load(planes, handOver);
})();
