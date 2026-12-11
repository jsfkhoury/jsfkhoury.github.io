function startGlyphLoop(root, items) {
    if (!items.length) return;
    const display = root.querySelector('[data-flip-display]');
    const caption = root.querySelector('[data-flip-caption]');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const glyphs = root.dataset.flipGlyphs || 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let index = 0, timer;

    function reveal(text) {
        display.replaceChildren();
        const letters = [];
        for (const word of text.split(' ')) {
            const group = document.createElement('span');
            group.className = 'flip-word';
            if (display.firstChild) display.append(' ');
            display.append(group);
            for (const char of word) {
                const el = document.createElement('span');
                el.textContent = char;
                group.append(el);
                if (!/[a-z0-9]/i.test(char)) continue;
                el.className = 'flipping';
                el.style.animationDelay = `${-Math.random() * 140}ms`;
                letters.push({el, turns: 2 + Math.floor(Math.random() * 6)});
            }
        }

        function tick() {
            let flipping = false;
            for (const letter of letters) {
                if (!letter.turns) continue;
                if (--letter.turns === 0) {
                    letter.el.classList.remove('flipping');
                    delete letter.el.dataset.glyph;
                } else {
                    letter.el.dataset.glyph = glyphs[Math.floor(Math.random() * glyphs.length)];
                    flipping = true;
                }
            }
            timer = flipping ? setTimeout(tick, 100) : setTimeout(() => {
                index = (index + 1) % items.length;
                sync();
            }, 2400);
        }
        tick();
    }

    function sync() {
        clearTimeout(timer);
        root.classList.toggle('is-cycling', !motion.matches);
        display.hidden = motion.matches;
        if (motion.matches) {
            if (caption) caption.textContent = items[0].dataset.caption;
            return;
        }
        const item = items[index];
        if (caption) caption.textContent = item.dataset.caption;
        if (document.hidden) display.textContent = item.textContent.trim();
        else reveal(item.textContent.trim());
    }

    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', sync);
    sync();
}

// Each letter carries its real glyph on the front and a second glyph on the
// reverse. The front stays in normal flow to size the drum in the current font.
function buildTurnDrums(display, text) {
    const drums = [];
    display.replaceChildren();
    for (const word of text.split(/\s+/)) {
        const group = document.createElement('span');
        group.className = 'flip-word';
        if (display.firstChild) display.append(' ');
        display.append(group);
        for (const char of word) {
            if (!/[a-z0-9()]/i.test(char)) { group.append(char); continue; }
            const cell = document.createElement('span');
            cell.className = 'turn-cell';
            const drum = document.createElement('span');
            drum.className = 'turn-drum';
            const front = document.createElement('span');
            front.textContent = char;
            const back = document.createElement('span');
            back.className = 'turn-back';
            drum.append(front);
            drums.push(drum);
            cell.append(drum, back);
            group.append(cell);
        }
    }
    return drums;
}

function startLetterTurns(root, display, texts) {
    if (!texts.length) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const rotatesText = texts.length > 1;
    const turnMs = 660, staggerMs = 35;
    root.style.setProperty('--letter-turn-time', `${turnMs}ms`);
    let index = 0, timer;

    function turn() {
        delete root.dataset.restingTopic;
        const drums = buildTurnDrums(display, texts[index]);
        // Shuffle timing slots, not the letters in the text.
        for (let i = drums.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [drums[i], drums[j]] = [drums[j], drums[i]];
        }
        drums.forEach((drum, slot) => {
            const front = drum.firstChild.textContent;
            const pool = /[ilIjtf1]/.test(front) ? 'il1|' : /[A-Z0-9]/.test(front) ? 'ABCDEFGHKNPRST023579' : 'abcdehknopqsuvxz';
            const choices = pool.replace(front, '');
            const delay = `${slot * staggerMs}ms`;
            drum.nextElementSibling.textContent = choices[Math.floor(Math.random() * choices.length)];
            drum.nextElementSibling.style.animationDelay = delay;
            drum.style.animationDelay = delay;
            drum.classList.add('turning');
        });
        // A canceled or skipped CSS animation need not emit animationend.
        // Use the known last landing time, then give readers the full hold.
        const landingMs = drums.length ? turnMs + (drums.length - 1) * staggerMs : 0;
        timer = setTimeout(() => {
            drums.forEach(drum => drum.classList.remove('turning'));
            if (rotatesText) {
                root.dataset.restingTopic = String(index);
                root.dispatchEvent(new CustomEvent('topic-settled', {detail: index}));
            }
            timer = setTimeout(() => {
                index = (index + 1) % texts.length;
                turn();
            }, rotatesText ? 2400 : Math.max(0, 4400 - landingMs));
        }, landingMs);
    }

    function sync() {
        clearTimeout(timer);
        root.classList.toggle('is-cycling', !motion.matches);
        display.hidden = motion.matches;
        if (motion.matches || document.hidden) {
            display.textContent = texts[index];
            delete root.dataset.restingTopic;
        } else {
            turn();
        }
    }
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', sync);
    sync();
}

document.querySelectorAll('[data-flip-loop]').forEach(root => {
    const items = Array.from(root.querySelector('[data-flip-source]').children);
    if (root.dataset.flipLoop === 'turn') {
        startLetterTurns(root, root.querySelector('[data-flip-display]'), items.map(item => item.textContent.trim()));
    } else {
        startGlyphLoop(root, items);
    }
});

// Keep heading IDs, nested markup, and accessible text intact. Only decorate
// the visible page title (Publications supplies its heading from Markdown).
const title = document.querySelector('main.publications-page #publications') || document.querySelector('main h1');
if (title && !title.hasAttribute('data-static-title')) {
    const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
        const node = walker.currentNode;
        if (node.textContent.trim() && !node.parentElement.closest('svg, .anchor, sup')) nodes.push(node);
    }
    for (const node of nodes) {
        const [, before, text, after] = node.textContent.match(/^(\s*)([\s\S]*?)(\s*)$/);
        const root = document.createElement('span');
        root.className = 'flip-title';
        const source = document.createElement('span');
        source.className = 'flip-title-source';
        source.textContent = text;
        const display = document.createElement('span');
        display.dataset.flipDisplay = '';
        display.setAttribute('aria-hidden', 'true');
        display.hidden = true;
        root.append(source, display);
        node.replaceWith(before, root, after);
        if (title.closest('.education-page, .publications-page, .teaching-page, .service-page')) {
            startLetterTurns(root, display, [text]);
        } else {
            startGlyphLoop(root, [source]);
        }
    }
}
