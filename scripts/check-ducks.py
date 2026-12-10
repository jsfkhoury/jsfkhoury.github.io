"""Verify the duck: it walks in from the left, turns to face us, somersaults, stays, and shares news.

With Hugo serving locally, run: python scripts/check-ducks.py
Set SITE_URL or CHROME_PATH to use another preview or a local browser binary.
"""
import asyncio
import os
import re

from playwright.async_api import async_playwright

BASE = os.getenv("SITE_URL", "http://localhost:1313").rstrip("/")
SKIP_PLANES = "**/flyover/**"  # Without its artwork the flyover ends at once and the duck follows.

# Record the walk, every flip, and each bubble as it appears.
PROBE = """(() => {
    window.said = []; window.walk = []; window.flips = []; window.arrived = 0; window.entries = []; window.moves = []; window.seq = [];
    const attach = stage => {
        const bot = stage.querySelector('.duck-bot');
        new MutationObserver(() => entries.push(stage.dataset.entry || null))
            .observe(stage, {attributes: true, attributeFilter: ['data-entry']});
        const active = new Set();
        new MutationObserver(() => {
            // The order of bubbles and moves, and whether a move began while a bubble was on show.
            for (const name of ['is-hopping', 'is-skipping', 'is-flipping']) {
                const on = bot.classList.contains(name);
                if (on && !active.has(name)) seq.push({kind: 'move', name, during: !!bubble.dataset.state, arrival: !!stage.dataset.entry || !arrived});
                on ? active.add(name) : active.delete(name);
            }
            for (const name of ['is-looking-left', 'is-looking-right', 'is-skipping'])
                if (bot.classList.contains(name)) moves.push({name, mirrored: bot.classList.contains('is-mirrored'),
                    sprite: stage.querySelector('.duck-strip').getAnimations().map(a => a.animationName)[0]});
        }).observe(bot, {attributes: true, attributeFilter: ['class']});
        new MutationObserver(records => {
            for (const r of records) {
                const bubble = r.target;
                if (bubble.dataset.state !== 'in') continue;
                const entry = {label: bubble.querySelector('.duck-say-label').textContent,
                    text: bubble.querySelector('.duck-say-text').textContent, side: bubble.dataset.side,
                    turned: bot.classList.contains('is-looking-' + bubble.dataset.side)};
                said.push(entry);
                seq.push({kind: 'bubble'});
                setTimeout(() => {
                    const box = bubble.getBoundingClientRect(), s = stage.getBoundingClientRect(),
                        h = document.getElementById('topics-heading').getBoundingClientRect(),
                        sub = document.querySelector('.profile_inner > span').getBoundingClientRect(),
                        lab = bubble.querySelector('.duck-say-label').getBoundingClientRect(),
                        txt = bubble.querySelector('.duck-say-text').getBoundingClientRect(),
                        rel = r => [r.left, r.top, r.right, r.bottom];
                    entry.box = rel(box);
                    entry.viewport = document.documentElement.clientWidth;
                    entry.heading = rel(h);
                    entry.lane = [sub.bottom, h.top];
                    entry.stacked = lab.bottom <= txt.top + 1;
                    const lead = el => parseFloat(getComputedStyle(el).lineHeight);
                    entry.lines = [lab.height / lead(bubble.querySelector('.duck-say-label')), txt.height / lead(bubble.querySelector('.duck-say-text'))];
                    entry.flipping = bot.classList.contains('is-flipping');
                    entry.holding = bot.classList.contains('is-looking-' + bubble.dataset.side)
                        && bot.classList.contains('is-holding')
                        && stage.querySelector('.duck-strip').getAnimations().some(a => a.animationName === 'duck-look-hold' && a.playState === 'running');
                    entry.bot = rel(bot.getBoundingClientRect());
                }, 1000);
            }
        }).observe(bubble = stage.querySelector('.duck-say'), {attributes: true, attributeFilter: ['data-state']});
        new MutationObserver(() => {
            if (bot.classList.contains('is-flipping')) {
                const flip = {at: performance.now(), arrived: !stage.dataset.entry, spun: false};
                flips.push(flip);
                setTimeout(() => {
                    flip.spun = stage.querySelector('.duck-flip-strip').getAnimations().some(a => a.animationName === 'duck-somersault')
                        && getComputedStyle(stage.querySelector('.duck-flip')).display === 'block';
                }, 80);
            }
        }).observe(bot, {attributes: true, attributeFilter: ['class']});
        (function sample() {
            const r = bot.getBoundingClientRect();
            if (stage.dataset.entry === 'walking') walk.push([r.left, r.right]);
            else if (walk.length && !arrived) arrived = (r.left + r.right) / 2;
            requestAnimationFrame(sample);
        })();
    };
    let bubble;
    // The duck joins the page after the flyover, so wait for it.
    addEventListener('DOMContentLoaded', () => {
        const find = () => document.querySelector('.duck-duel');
        if (find()) return attach(find());
        new MutationObserver((_, observer) => {
            if (find()) { observer.disconnect(); attach(find()); }
        }).observe(document.querySelector('.topics-heading-row'), {childList: true});
    });
})();"""

PATTERNS = {"Publication": r"^[^,]+ {year}$"}


async def check(browser, width, bubbles):
    p = await browser.new_page(viewport={"width": width, "height": 850})
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    await p.route("https://**", lambda r: r.abort())
    await p.route(SKIP_PLANES, lambda r: r.abort())
    await p.add_init_script(PROBE)
    await p.goto(BASE, wait_until="domcontentloaded")
    year = await p.evaluate("new Date().getFullYear()")
    await p.wait_for_selector(".duck-duel", state="attached", timeout=20000)
    # One duck only, and nothing in its hands.
    assert await p.locator(".duck-bot").count() == 1
    assert await p.locator("[data-prop], [data-kit], .duck-rival, .duck-defender").count() == 0
    long_run = str(bubbles >= 8).lower()
    await p.wait_for_function(f"""said.length >= {bubbles} && flips.length >= 2 && moves.length >= 2
        && (!{long_run} || (moves.some(m => m.name === 'is-skipping') && seq.some(e => e.name === 'is-hopping')
            && ['is-looking-left', 'is-looking-right'].every(n => moves.some(m => m.name === n))))""",
                              timeout=120000)
    await p.wait_for_timeout(1100)  # each bubble is measured 1 s after it appears, once the cloud has settled
    walk, flips, arrived = await p.evaluate("[walk, flips, arrived]")
    # It comes in from the left edge, walking right, and ends up in the middle.
    assert walk[0][1] <= 1 and walk[-1][0] > walk[0][0], walk[:2]
    assert all(a[0] <= b[0] + .01 for a, b in zip(walk, walk[1:]))
    assert abs(arrived - width / 2) <= 3, (arrived, width)
    # At the middle it turns to face us, then stands on the front-facing row of the sheet.
    entries = await p.evaluate("entries")
    assert entries[-3:] == ["walking", "turning", None], entries
    row = await p.evaluate("""(() => {
        const strip = document.querySelector('.duck-strip');
        const move = new DOMMatrix(getComputedStyle(strip).transform);
        return Math.round(-move.m42 / strip.getBoundingClientRect().height * 9);
    })()""")
    assert row >= 2, ("standing, hopping, looking and skipping use the front-facing rows", row)
    # It somersaults as it arrives, then again at random.
    assert all(f["arrived"] and f["spun"] for f in flips), flips
    said = [s for s in await p.evaluate("said") if "stacked" in s]  # skip one that has just appeared
    assert {s["label"] for s in said} <= set(PATTERNS)
    for s in said:
        assert re.match(PATTERNS[s["label"]].format(year=year), s["text"]), s
        assert s["stacked"], ("the label sits on its own line above the detail", s)
        assert all(abs(n - 1) < .1 for n in s["lines"]), ("two lines in all: one for each", s)
        assert s["box"][3] - s["box"][1] < 50, ("the bubble stays small", s)
        x0, y0, x1, y1 = s["box"]
        lane_top, lane_bottom = s["lane"]
        hx0, hy0, hx1, hy1 = s["heading"]
        assert x0 >= 0 and x1 <= s["viewport"] and y0 >= lane_top - 1, ("bubble leaves the screen or lane", s)
        assert y1 <= hy0 + 1 or x1 <= hx0 or x0 >= hx1, ("bubble covers Research", s)
        bx0, by0, bx1, by1 = s["bot"]
        centre = (bx0 + bx1) / 2
        assert (x0 >= centre) if s["side"] == "right" else (x1 <= centre), ("bubble opens beside the duck", s)
        if not s["flipping"]:
            assert by0 >= lane_top - 1 and by1 <= lane_bottom + 1, ("duck outside its lane", s)
            assert by1 <= hy0 + 1 or bx1 <= hx0 or bx0 >= hx1, ("duck covers Research", s)
    # Before each bubble the duck has turned toward the side it opens on.
    assert all(s["turned"] for s in said), [s for s in said if not s["turned"]]
    # It keeps looking that way, moving a little (not frozen), for as long as the bubble is up.
    assert all(s["holding"] for s in said), [s for s in said if not s["holding"]]
    # Nothing jumps while a bubble is on show, and exactly one move fills the time between bubbles.
    seq = await p.evaluate("seq")
    assert not [e for e in seq if e["kind"] == "move" and e["during"]], seq
    moves_after = [e for e in seq if not (e["kind"] == "move" and e["arrival"])]
    run = 0
    started = False
    for e in moves_after:
        if e["kind"] == "bubble":
            assert not started or run == 1, ("one move between bubbles", run, seq)
            started, run = True, 0
        else:
            run += 1
    assert run <= 1, seq
    # News repeats on a loop, and bubbles appear on both sides (on a long run).
    if bubbles >= 8:
        assert {s["side"] for s in said} == {"left", "right"}, [s["side"] for s in said]
        assert len({(s["label"], s["text"]) for s in said}) > 2
    # Standing and facing us, it turns toward each bubble, and skips on one foot at random.
    moves = await p.evaluate("moves")
    assert moves and all(m["sprite"] in ("duck-look-in", "duck-look-hold", "duck-look-out", "duck-skip") for m in moves), moves
    # Looking turns the whole body, left or right. Skipping on one foot may be mirrored.
    assert all(m["mirrored"] is False for m in moves if m["name"] != "is-skipping"), moves
    assert await p.evaluate("document.documentElement.scrollWidth === document.documentElement.clientWidth")
    # The duck stays on the page.
    assert await p.locator(".duck-bot").first.is_visible()
    assert not await p.evaluate("document.querySelector('.duck-duel').dataset.entry")
    assert not errors, errors
    await p.close()
    print(f"{width}px: walks in from the left, turns to face us, somersaults, stays, and shares {len(said)} items of {year} news")


async def reduced(browser):
    p = await browser.new_page(reduced_motion="reduce")
    await p.route("https://**", lambda r: r.abort())
    await p.goto(BASE)
    await p.wait_for_selector(".duck-bot img", state="attached")
    await p.wait_for_timeout(1500)
    assert await p.locator(".duck-say[data-state]").count() == 0
    assert await p.locator(".duck-bot.is-flipping").count() == 0
    assert await p.locator(".duck-bot").first.is_visible()
    assert not await p.evaluate("document.querySelector('.duck-duel').dataset.entry")
    await p.close()
    print("Reduced motion: the duck stands still, with no bubble")


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"))
        try:
            await asyncio.gather(check(browser, 390, 3), check(browser, 320, 3), check(browser, 600, 3),
                                 check(browser, 1200, 8), reduced(browser))
        finally:
            await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
