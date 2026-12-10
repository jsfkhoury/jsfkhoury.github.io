// One silent airshow pass. The WebP is a turntable of a 3D model rolling on its long axis,
// and the smoke behind the formation skywrites a greeting for the visitor's time of day.
(() => {
    const canvas = document.querySelector(".f16-flyover");
    if (!canvas) return;
    const heading = document.getElementById("topics-heading");
    const section = canvas.parentElement;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const ctx = canvas.getContext("2d");
    if (!ctx || !heading) return;

    const atlas = new Image();
    const columns = 9, rows = 8, frames = columns * rows;
    const pass = 4.65, smokeLife = 1.65;
    // Draw far to near. The leader arrives first; the two wingmen trail in different lanes.
    const formation = [
        {gap: 1.08, lane: .36, scale: .80},
        {gap: 0,    lane: .50, scale: .94},
        {gap: 2.03, lane: .63, scale: 1},
    ];
    let width, height, size, target, speed, rollSpan;
    let puffs = [], writeLag = 0, fullyWritten = 0, textEnd = 0;
    let time = 0, previous = null, raf = 0, inView = false, loading = false, ready = false, done = false;
    const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

    function measure() {
        width = document.documentElement.clientWidth;
        canvas.style.width = `${width}px`;
        canvas.style.left = `${-section.getBoundingClientRect().left}px`;
        height = canvas.getBoundingClientRect().height;
        const label = heading.getBoundingClientRect();
        target = label.left + label.width / 2 - canvas.getBoundingClientRect().left;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.imageSmoothingQuality = "high";
        size = Math.min(clamp(width * .136, 65, 116), height * 1.18);
        speed = (width + 2 * size) / pass;
        rollSpan = Math.max(size * .98, speed * .74);
        planGreeting();
    }

    const greeting = () => {
        const hour = new Date().getHours();
        return hour >= 5 && hour < 12 ? "Good morning!" : hour >= 12 && hour < 18 ? "Good afternoon!" : "Good evening!";
    };

    // One soft puff in the site's blue (--navy), reused for every dot of the message.
    const puff = document.createElement("canvas");
    puff.width = puff.height = 32;
    {
        const g = puff.getContext("2d"), fade = g.createRadialGradient(16, 16, 0, 16, 16, 16);
        const rgb = (getComputedStyle(document.documentElement).getPropertyValue("--navy").match(/\d+/g) || [52, 108, 184]).slice(0, 3).join(",");
        fade.addColorStop(0, `rgba(${rgb},1)`);
        fade.addColorStop(.55, `rgba(${rgb},.6)`);
        fade.addColorStop(1, `rgba(${rgb},0)`);
        g.fillStyle = fade;
        g.fillRect(0, 0, 32, 32);
    }

    // Turn the greeting into smoke dots. Each dot is laid down by the plane in its band of
    // letters, just as the rearmost jet clears it, then eases out of that trail into place.
    function planGreeting() {
        const text = greeting();
        canvas.dataset.greeting = text;
        const scratch = document.createElement("canvas"), g = scratch.getContext("2d", {willReadFrequently: true});
        const family = '"SF Pro Rounded", ui-rounded, system-ui, -apple-system, "Segoe UI", sans-serif';
        let font = clamp(height * .6, 21, 36);
        g.font = `800 ${font}px ${family}`;
        const fit = Math.min(1, width * .84 / g.measureText(text).width);
        font *= fit;
        g.font = `800 ${font}px ${family}`;
        const textWidth = Math.ceil(g.measureText(text).width) + 6, textHeight = Math.ceil(font * 1.35);
        scratch.width = textWidth;
        scratch.height = textHeight;
        g.font = `800 ${font}px ${family}`;
        g.textAlign = "center";
        g.textBaseline = "alphabetic";
        g.fillText(text, textWidth / 2, font * .98);
        const pixels = g.getImageData(0, 0, textWidth, textHeight).data;
        const left = target - textWidth / 2, top = height * .5 - font * .52;
        const step = Math.max(1.15, font / 25);
        let seed = 7;
        const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
        puffs = [];
        for (let y = 0; y < textHeight; y += step) for (let x = 0; x < textWidth; x += step) {
            if (pixels[(Math.floor(y) * textWidth + Math.floor(x)) * 4 + 3] < 120) continue;
            const row = y / textHeight;
            // Upper strokes come from the upper plane, the middle from the leader, the rest from the third.
            const jet = formation[row < .36 ? 0 : row < .68 ? 1 : 2];
            puffs.push({
                x: left + x + (random() - .5) * step * .5,
                y: top + y + (random() - .5) * step * .5,
                u: x / textWidth,
                jet,
                radius: step * (.78 + random() * .3),
                late: (random() - .5) * .16,
            });
        }
        // Writing is paced by the formation: a column appears once the last tail has passed it.
        writeLag = size * (1 + Math.max(...formation.map(jet => jet.gap + jet.scale * .385)));
        fullyWritten = (left + textWidth + writeLag) / speed;
        textEnd = fullyWritten + 1.15 + .55 + 1.5 + .2;
    }

    function skywrite() {
        const settle = .55, hold = fullyWritten + 1.15;
        for (const dot of puffs) {
            const age = time - (dot.x + writeLag) / speed - dot.late;
            if (age <= 0) continue;
            // Born in the plane's own trail, then pulled into the letter.
            const move = 1 - Math.pow(1 - clamp(age / settle, 0, 1), 3);
            const trailY = altitude(dot.x + size * dot.jet.scale * .385, dot.jet) + size * dot.jet.scale * .017;
            const grow = 1 + Math.min(age, 4) * .03;
            const fade = clamp((time - hold - dot.u * .55) / 1.5, 0, 1);
            const alpha = clamp(age / .3, 0, 1) * (.9 - Math.min(age, 4) * .02) * (1 - fade * fade * (3 - 2 * fade));
            if (alpha <= .004) continue;
            const r = dot.radius * grow * 1.1;
            ctx.globalAlpha = alpha;
            ctx.drawImage(puff, dot.x - r, trailY + (dot.y - trailY) * move - Math.min(age, 4) * .12 - r, 2 * r, 2 * r);
        }
        ctx.globalAlpha = 1;
    }

    function altitude(x, jet) {
        const d = (x - target) / (rollSpan * 1.3);
        return height * (jet.lane + .055 - .095 * Math.exp(-d * d));
    }

    function smoke(x, jet, jetWidth) {
        const tail = x - jetWidth * .385;
        const length = speed * smokeLife;
        if (tail < 0 || tail - length > width) return;
        const samples = 44, trail = [];
        for (let i = 0; i <= samples; i++) {
            const age = i / samples, px = tail - length * age;
            // Older smoke hangs at its emission point, drifts upward, and loses definition.
            const wave = Math.sin(px * .035 + time * 1.3 + jet.gap) +
                         .45 * Math.sin(px * .081 - time * .62);
            trail.push({
                x: px,
                y: altitude(px + jetWidth * .385, jet) + jetWidth * .017
                    - age * age * height * .09 + wave * age * height * .028,
                radius: jetWidth * (.010 + .085 * age) * (1 + .21 * age * wave),
            });
        }
        // Nested translucent ribbons give the smoke a soft edge without per-frame blur filters.
        const shade = ctx.createLinearGradient(tail - length, 0, tail, 0);
        shade.addColorStop(0, "rgba(113,131,147,0)");
        shade.addColorStop(.32, "rgba(113,131,147,.045)");
        shade.addColorStop(.72, "rgba(125,142,157,.15)");
        shade.addColorStop(1, "rgba(132,148,162,.26)");
        ctx.fillStyle = shade;
        for (const spread of [1.32, .94, .61, .32]) {
            ctx.beginPath();
            trail.forEach((p,i) => i ? ctx.lineTo(p.x,p.y-p.radius*spread) : ctx.moveTo(p.x,p.y-p.radius*spread));
            for (let i = samples; i >= 0; i--) {
                const p = trail[i];
                ctx.lineTo(p.x, p.y + p.radius * spread);
            }
            ctx.closePath();
            ctx.fill();
        }
    }

    function draw(now) {
        raf = 0;
        if (previous !== null) time += Math.min((now - previous) / 1000, .1);
        previous = now;
        ctx.clearRect(0, 0, width, height);
        const leadX = speed * time - size;
        if (time > textEnd && leadX - (formation[2].gap + 1) * size - smokeLife * speed > width) {
            finish();
            return;
        }
        for (const jet of formation) smoke(leadX - jet.gap * size, jet, jet.scale * size);
        skywrite();
        for (const jet of formation) {
            const x = leadX - jet.gap * size, w = size * jet.scale;
            if (x + w / 2 < 0 || x - w / 2 > width) continue;
            const t = clamp((x - target + rollSpan) / (2 * rollSpan), 0, 1);
            const bank = t * t * (3 - 2 * t);
            const frame = (3 + Math.round(bank * frames)) % frames;
            const sw = atlas.naturalWidth / columns, sh = atlas.naturalHeight / rows;
            const h = w * sh / sw;
            ctx.drawImage(atlas, (frame % columns) * sw, Math.floor(frame / columns) * sh, sw, sh,
                x - w / 2, altitude(x, jet) - h / 2, w, h);
        }
        raf = requestAnimationFrame(draw);
    }

    function sync() {
        if (done) return;
        if (motion.matches || document.hidden || !inView) {
            cancelAnimationFrame(raf);
            raf = 0;
            previous = null;
            if (motion.matches && loading) finish();
            return;
        }
        if (!loading) {
            loading = true;
            atlas.onload = () => { ready = true; sync(); };
            atlas.onerror = finish;
            atlas.src = canvas.dataset.atlas;
        }
        if (ready && !raf) {
            measure();
            if (height > 0) raf = requestAnimationFrame(draw);
        }
    }

    function finish() {
        done = true;
        cancelAnimationFrame(raf);
        canvas.hidden = true;
        canvas.width = canvas.height = 0;
        canvas.dispatchEvent(new Event("scene:done"));
        observer.disconnect();
        window.removeEventListener("resize", measure);
        motion.removeEventListener("change", sync);
        document.removeEventListener("visibilitychange", sync);
    }

    const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; sync(); });
    observer.observe(heading);
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("resize", measure);
})();
