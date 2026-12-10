// One duck walks in from the left, turns to face the viewer, jumps with a roll in the air, and stays.
// It then repeats a cycle: turn toward one side and share a publication of this year in a speech
// bubble there; and, between bubbles, make one random move (hop, one-foot skip, or a roll in the air).
// Nothing jumps while a bubble is showing.
// Loading or animating it never blocks the research text.
(() => {
    const stage = document.querySelector('.research-topics .duck-duel');
    if (!stage) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const bot = stage.querySelector('.duck-bot');
    const bubble = stage.querySelector('.duck-say');
    const card = bubble.querySelector('.duck-say-card');
    const cloud = bubble.querySelector('.duck-say-cloud');
    const label = bubble.querySelector('.duck-say-label');
    const text = bubble.querySelector('.duck-say-text');
    const year = String(new Date().getFullYear());
    const news = [...bubble.querySelector('template[data-news]').content.children]
        .filter(item => item.dataset.year === year)
        .map(item => `${item.dataset.label}\n${item.textContent.trim()}`);

    // Never repeat the previous choice on refresh, and use every option before reshuffling.
    function draw(key, options) {
        let history;
        try { history = JSON.parse(sessionStorage.getItem(key)); } catch {}
        let bag = options.filter(option => Array.isArray(history?.remaining) && history.remaining.includes(option));
        if (!bag.length) bag = [...options];
        const candidates = bag.filter(option => option !== history?.last);
        const pool = candidates.length ? candidates : bag;
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        try {
            sessionStorage.setItem(key, JSON.stringify({last: chosen, remaining: bag.filter(option => option !== chosen)}));
        } catch { /* The scene still works when storage is disabled. */ }
        return chosen;
    }

    // Waits stop the whole scene if motion is turned off, and pause while the tab is hidden.
    async function pause(ms) {
        await new Promise(resolve => setTimeout(resolve, ms));
        while (document.hidden && !motion.matches) {
            await new Promise(resolve => document.addEventListener('visibilitychange', resolve, {once: true}));
        }
        if (motion.matches) throw new Error('reduced motion');
    }

    const between = (min, max) => min + Math.random() * (max - min);
    const MOVES = ['is-hopping', 'is-flipping', 'is-looking-left', 'is-looking-right', 'is-skipping'];  // with is-holding / is-returning while looking
    const busy = () => MOVES.some(name => bot.classList.contains(name));

    // Moves start when the standing duck is at its resting pose, so they never jump from mid-sway.
    const atRest = () => new Promise(resolve => {
        const done = event => { if (event.animationName === 'duck-idle') finish(); };
        const timer = setTimeout(finish, 2600);
        function finish() {
            clearTimeout(timer);
            stage.removeEventListener('animationiteration', done);
            resolve();
        }
        stage.addEventListener('animationiteration', done);
    });
    // Claims the duck for one move. The claim is made in the same breath as the last check,
    // so two waiting moves can never start together.
    async function claim(name, immediate = false, mirrored = false) {
        do {
            while (busy()) await pause(120);
            if (!immediate) await atRest();
        } while (busy());
        bot.classList.toggle('is-mirrored', mirrored);
        bot.classList.add(name);
    }

    async function flip(immediate = false) {
        await claim('is-flipping', immediate);
        await pause(1440);
        bot.classList.remove('is-flipping');
    }

    // Plays one move once nothing else is going on, then clears it.
    async function perform(name, ms, mirrored = false) {
        await claim(name, false, mirrored);
        await pause(ms);
        bot.classList.remove(name);
        bot.classList.remove('is-mirrored');
    }

    // Each line stays on one line. If a long name would run off the screen, shrink the type.
    function fit() {
        bubble.style.setProperty('--fit', 1);
        const centre = stage.getBoundingClientRect();
        const middle = centre.left + centre.width / 2;
        const viewport = document.documentElement.clientWidth;
        const room = (bubble.dataset.side === 'right' ? viewport - middle : middle) - 41 - 6;
        const width = card.offsetWidth;
        if (width > room) bubble.style.setProperty('--fit', Math.max(.7, (room - 26) / (width - 26)).toFixed(3));
    }

    // Outlines the card as a cloud: lobes of slightly different sizes along a rounded rectangle.
    function shape() {
        const w = card.offsetWidth, h = card.offsetHeight, pad = 6;
        const inset = 4, radius = Math.min(h / 2 - inset, 14);
        const x0 = inset, y0 = inset, x1 = w - inset, y1 = h - inset;
        const run = [x1 - x0 - 2 * radius, y1 - y0 - 2 * radius], arc = Math.PI * radius / 2;
        const edges = [run[0], arc, run[1], arc, run[0], arc, run[1], arc];
        const length = edges.reduce((sum, part) => sum + part, 0);
        const lobes = Math.max(8, Math.round(length / 14));
        const at = distance => {
            let rest = distance;
            for (let i = 0; i < 8; i++) {
                if (rest > edges[i] && i < 7) { rest -= edges[i]; continue; }
                const f = rest / (edges[i] || 1), angle = f * Math.PI / 2;
                return [
                    [x0 + radius + f * run[0], y0],
                    [x1 - radius + radius * Math.sin(angle), y0 + radius - radius * Math.cos(angle)],
                    [x1, y0 + radius + f * run[1]],
                    [x1 - radius + radius * Math.cos(angle), y1 - radius + radius * Math.sin(angle)],
                    [x1 - radius - f * run[0], y1],
                    [x0 + radius - radius * Math.sin(angle), y1 - radius + radius * Math.cos(angle)],
                    [x0, y1 - radius - f * run[1]],
                    [x0 + radius - radius * Math.cos(angle), y0 + radius - radius * Math.sin(angle)],
                ][i];
            }
        };
        const points = Array.from({length: lobes}, (_, i) => at(i * length / lobes));
        let d = `M${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
        points.forEach((from, i) => {
            const to = points[(i + 1) % lobes];
            const chord = Math.hypot(to[0] - from[0], to[1] - from[1]);
            // Uneven lobes look like a real cloud, and stay the same each time for one text.
            const r = chord * (.56 + .14 * Math.abs(Math.sin(i * 7.3 + w)));
            d += `A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${to[0].toFixed(1)} ${to[1].toFixed(1)}`;
        });
        d += 'Z';
        cloud.setAttribute('width', w + 2 * pad);
        cloud.setAttribute('height', h + 2 * pad);
        cloud.setAttribute('viewBox', `${-pad} ${-pad} ${w + 2 * pad} ${h + 2 * pad}`);
        for (const path of cloud.querySelectorAll('path')) path.setAttribute('d', d);
    }

    // The duck knows which side the next bubble will open on. It turns its body that way, the
    // bubble opens as it turns, and the duck keeps looking that way until the bubble is gone.
    let lastMove;
    async function speak() {
        const [title, detail] = draw('research-duck-news', news).split('\n');
        const side = Math.random() < .5 ? 'left' : 'right';
        label.textContent = title;
        text.textContent = detail;
        bubble.dataset.side = side;
        fit();
        shape();
        await claim(`is-looking-${side}`);
        // Turn (0.73 s), then keep looking that way with small movements until the bubble has
        // gone, then turn back. The held part loops, so it lasts as long as the bubble does.
        const strip = stage.querySelector('.duck-strip');
        const next = (name, fallback) => new Promise(resolve => {
            const timer = setTimeout(done, fallback);
            function done(event) {
                if (event && event.animationName !== name) return;
                clearTimeout(timer);
                strip.removeEventListener('animationend', done);
                strip.removeEventListener('animationiteration', done);
                resolve();
            }
            strip.addEventListener('animationend', done);
            strip.addEventListener('animationiteration', done);
        });
        try {
            const turned = next('duck-look-in', 1200);
            await pause(450);
            bubble.dataset.state = 'in';
            await turned;
            bot.classList.add('is-holding');
            const hold = strip.getAnimations().find(a => a.animationName === 'duck-look-hold');
            await pause(2950 - (767 - 450));
            bubble.dataset.state = 'out';
            await pause(420);
            delete bubble.dataset.state;
            // The held loop is at rest in the turned pose at its start and halfway; turn back
            // from there, so the pose never jumps.
            const half = 2033 / 2;
            if (hold) await pause(half - (Number(hold.currentTime) % half));
            bot.classList.add('is-returning');
            await next('duck-look-out', 1000);
        } finally {
            bot.classList.remove('is-looking-left', 'is-looking-right', 'is-holding', 'is-returning');
        }
    }

    // Between bubbles, one move chosen at random: hop on both feet, skip on one, or roll in the air.
    async function maneuver() {
        const options = ['hop', 'skip', 'flip'].filter(name => name !== lastMove);
        lastMove = options[Math.floor(Math.random() * options.length)];
        if (lastMove === 'hop') await perform('is-hopping', 620);
        else if (lastMove === 'skip') await perform('is-skipping', 1540, Math.random() < .5);
        else await flip();
    }

    // The bubble and the moves take turns, so the duck never jumps while a bubble is on display.
    async function cycle() {
        await pause(between(700, 1400));
        for (;;) {
            if (news.length) {
                await speak();
                await pause(between(900, 1800));
            }
            await maneuver();
            await pause(between(900, 1800));
        }
    }

    const land = event => {
        if (event.animationName === 'duck-hop') bot.classList.remove('is-hopping');
    };
    stage.addEventListener('animationend', land);
    stage.addEventListener('animationcancel', land);

    function measure() {
        const viewport = document.documentElement.clientWidth;
        const mark = stage.querySelector('.duck-marks').getBoundingClientRect();
        stage.style.setProperty('--track-width', `${viewport}px`);
        stage.style.setProperty('--left-edge', `${-mark.left - bot.offsetWidth}px`);
        return mark.left + bot.offsetWidth;
    }

    async function walk(distance) {
        const strides = Math.max(2, Math.round(distance / 43));
        const duration = Math.max(1150, Math.min(7800, distance * 10));
        stage.style.setProperty('--entry-time', `${duration}ms`);
        stage.style.setProperty('--stride-time', `${duration / strides}ms`);
        window.addEventListener('resize', measure);
        stage.dataset.entry = 'walking';
        await Promise.allSettled(bot.getAnimations().map(animation => animation.finished));
        window.removeEventListener('resize', measure);
    }

    async function run() {
        try {
            if (motion.matches) return;
            await Promise.all([...stage.querySelectorAll('img')].map(img => img.decode()));
            if (document.hidden) {
                await new Promise(resolve => document.addEventListener('visibilitychange', resolve, {once: true}));
            }
            if (motion.matches) return;
            await walk(measure());
            stage.style.removeProperty('--track-width');
            stage.dataset.entry = 'turning';
            await pause(1540);
            delete stage.dataset.entry;
            await flip(true);
            await cycle();
        } catch { /* Leave the duck standing if the scene cannot play. */ }
        finally {
            window.removeEventListener('resize', measure);
            stage.style.removeProperty('--track-width');
            bot.classList.remove(...MOVES, 'is-mirrored');
            delete bubble.dataset.state;
            delete stage.dataset.entry;
        }
    }
    run();
})();
