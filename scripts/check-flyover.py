"""Verify the painted flyover on desktop and mobile. Run with Hugo serving locally."""
import asyncio
import os

from playwright.async_api import async_playwright

BASE = os.getenv("SITE_URL", "http://localhost:1313").rstrip("/")
# Observe actual sprite frames (not a second copy of the flight math).
PROBE = """(() => {
    window.jets = {};
    window.ink = () => {
        const c = document.querySelector('.f16-flyover');
        if (!c.width || !c.height) return 0;
        const rgba=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        let sum=0; for(let i=3;i<rgba.length;i+=4)sum+=rgba[i]; return sum;
    };
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function(img,sx,sy,sw,sh,x,y,w,h) {
        if (this.canvas.matches('.f16-flyover') && arguments.length === 9) {
            const n = Math.round(sx/sw + sy/sh * img.naturalWidth/sw);
            (jets[w] ||= []).push([x+w/2, y+h/2, n]);
            window.lastSprite = performance.now();
        }
        return draw.apply(this, arguments);
    };
})();"""


async def check(browser, width):
    p = await browser.new_page(viewport={"width": width, "height": 850})
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    await p.route("https://**", lambda r: r.abort())
    await p.add_init_script(PROBE)
    await p.goto(BASE, wait_until="domcontentloaded")
    await p.wait_for_function("Object.keys(jets).length===3")
    stage = p.locator(".f16-flyover")
    bounds = await stage.bounding_box()
    label = await p.locator("#topics-heading").bounding_box()
    subtitle = await p.locator(".profile_inner > span").bounding_box()
    assert abs(bounds["x"]) <= 1 and abs(bounds["width"] - width) <= 1
    assert bounds["y"] >= subtitle["y"] + subtitle["height"]
    assert bounds["y"] + bounds["height"] < label["y"]
    assert await p.evaluate("document.documentElement.scrollWidth === document.documentElement.clientWidth")
    assert await stage.evaluate("c => getComputedStyle(c).pointerEvents === 'none'")
    # Once the last sprite exits, the remaining pixels must be smoke; watch it dissipate.
    await p.wait_for_function("""w => Object.values(jets).every(j => j.at(-1)[0] > w)
                                && performance.now() - lastSprite > 70""", arg=width)
    first = await p.evaluate("ink()")
    await p.wait_for_function("""first => {
        const sum = ink();
        return sum > 0 && sum < first * .35;
    }""", arg=first)
    await stage.wait_for(state="hidden", timeout=7000)
    assert await p.locator("#topics-heading").bounding_box() == label
    flights = await p.evaluate("Object.values(jets)")
    for flight in flights:
        assert flight[0][0] < 0 and flight[-1][0] > width
        assert all(a[0] <= b[0] for a, b in zip(flight, flight[1:]))
        assert flight[0][2] == flight[-1][2]
        # A complete axial revolution, inverted directly above the real label.
        assert sum((b[2] - a[2]) % 72 for a, b in zip(flight, flight[1:])) == 72
        mid = min(flight, key=lambda a: abs(a[0] - label["x"] - label["width"]/2))
        assert abs(mid[2] - (flight[0][2] + 36)) <= 5
    assert not errors, errors
    await p.close()
    print(f"{width}px: three complete centered rolls, edge-to-edge flight, residual smoke fades")


def at_hour(hour):
    return f"Date.prototype.getHours = function() {{ return {hour}; }}"


async def greeting(browser):
    wording = {3: "evening", 4: "evening", 5: "morning", 11: "morning", 12: "afternoon", 17: "afternoon",
               18: "evening", 23: "evening"}
    for hour, part in wording.items():
        p = await browser.new_page(viewport={"width": 600, "height": 800})
        await p.route("https://**", lambda r: r.abort())
        await p.add_init_script(at_hour(hour))
        await p.goto(BASE)
        await p.wait_for_selector(".f16-flyover[data-greeting]", state="attached")
        assert await p.locator(".f16-flyover").get_attribute("data-greeting") == f"Good {part}!", hour
        await p.close()
    # The message is written in smoke at the centre, behind the formation, then fades away.
    p = await browser.new_page(viewport={"width": 600, "height": 800})
    await p.route("https://**", lambda r: r.abort())
    await p.add_init_script(at_hour(9))
    await p.add_init_script(PROBE)
    await p.goto(BASE)
    label = await p.locator("#topics-heading").bounding_box()
    cx = label["x"] + label["width"] / 2
    await p.wait_for_function("""cx => {
        const c = document.querySelector('.f16-flyover');
        if (!c || !c.width || !Object.keys(jets).length) return false;
        const clear = Object.entries(jets).every(([w, j]) => j.length && j.at(-1)[0] - w / 2 > cx + 60);
        if (!clear) return false;
        const dpr = c.width / c.getBoundingClientRect().width;
        const data = c.getContext('2d').getImageData(Math.round((cx - 60) * dpr), 0, Math.round(120 * dpr), c.height).data;
        let strong = 0; for (let i = 3; i < data.length; i += 4) if (data[i] > 130) strong++;
        return strong > 150 * dpr * dpr;
    }""", arg=cx, timeout=15000)
    await p.locator(".f16-flyover").wait_for(state="hidden", timeout=15000)
    await p.close()
    print("Greeting: morning, afternoon, and evening boundaries; skywritten at the centre, then gone")


async def reduced(browser):
    p = await browser.new_page(reduced_motion="reduce")
    requests = []
    p.on("request", lambda r: requests.append(r.url))
    await p.route("https://**", lambda r: r.abort())
    await p.goto(BASE)
    await p.locator(".duck-duel").wait_for(state="attached")
    assert await p.locator(".f16-flyover").count() == 0
    await p.locator(".topics-list").wait_for(state="visible")
    assert not any("/flyover/" in u for u in requests)
    await p.close()
    print("Reduced motion: no flyover or aircraft image request, the still ducks stand in")


async def check_switch(browser):
    """Every load, refreshes included, opens with the planes and then hands the space to the ducks."""
    p = await browser.new_page(viewport={"width": 390, "height": 780})
    requests = []
    p.on("request", lambda r: requests.append(r.url))
    await p.route("https://**", lambda r: r.abort())
    await p.add_init_script("""window.together = false;
        setInterval(() => {
            if (document.querySelector('.f16-flyover:not([hidden])') && document.querySelector('.duck-duel'))
                window.together = true;
        }, 16);""")
    probe = """['#topics-heading','.topics-display','.profile-sections']
        .map(s => document.querySelector(s).getBoundingClientRect().top)"""
    layouts = []
    for visit in range(3):
        requests.clear()
        await (p.reload() if visit else p.goto(BASE))
        await p.wait_for_function("document.querySelector('.f16-flyover:not([hidden])')")
        assert await p.locator("[data-scene]").count() == 1
        assert await p.locator("[data-scene]").get_attribute("data-scene") == "planes"
        assert not any(part in url for url in requests for part in ("/ducks/", "/js/duck-duel."))
        layouts.append(await p.evaluate(probe))
        await p.wait_for_selector(".duck-duel", state="attached", timeout=20000)
        assert await p.locator("[data-scene]").count() == 1
        assert await p.locator(".f16-flyover").count() == 0
        assert not await p.evaluate("window.together"), "planes and ducks must never share the space"
        layouts.append(await p.evaluate(probe))
    assert all(layout == layouts[0] for layout in layouts), layouts
    await p.close()
    print("Every load: planes first, then the ducks, never together, and the layout stays put")


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"))
        try:
            await asyncio.gather(check(browser, 320), check(browser, 1200), reduced(browser),
                                 check_switch(browser), greeting(browser))
        finally:
            await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
