"""With Hugo running, test the real flip loops. Requires Python Playwright/Chromium.

Set SITE_URL or CHROME_PATH to use another preview or a local browser binary.
"""
import asyncio
import os

from playwright.async_api import async_playwright

BASE = os.getenv("SITE_URL", "http://localhost:1313").rstrip("/")
# The visible topic, without the random letter shown mid-flip.
FRONT = """el => [...el.querySelectorAll('.flip-word')].map(word =>
    [...word.querySelectorAll('.turn-drum > span')].map(letter => letter.textContent).join('')
).join(' ')"""


async def check_page(browser, slug, heading):
    p = await browser.new_page(viewport={"width": 390, "height": 780})
    errors = []
    p.on("pageerror", lambda error: errors.append(str(error)))
    await p.route("https://**", lambda route: route.abort())
    release = asyncio.Event()

    async def hold_art(route):
        await release.wait()
        await route.continue_()

    if not slug:
        await p.route("**/flyover/**", lambda route: route.abort())  # ducks follow at once
        await p.route("**/ducks/*.webp", hold_art)
    try:
        # A canceled animation has no animationend. Every drum must still participate
        # in the next cycle, even the one that did not finish in the first cycle.
        await p.add_init_script("""window.turnStarts=0; window.interrupted=false;
            document.addEventListener('animationstart', e=>{
                if(e.animationName!=='title-turn')return;
                turnStarts++;
                if(!interrupted) {
                    e.target.getAnimations().find(a=>a.animationName==='title-turn').cancel();
                    interrupted=true;
                }
            });""")
        await p.goto(f"{BASE}/{slug}", wait_until="domcontentloaded")
        display = p.locator(".topics-display" if not slug else "main .flip-title [data-flip-display]").first
        await p.wait_for_function("window.interrupted")
        if slug:
            assert await display.evaluate(FRONT) == heading
            n = len(heading.replace(" ", ""))
            await p.wait_for_function("n=>window.turnStarts>=2*n", arg=n, timeout=8000)
        else:
            await p.wait_for_function(
                f"() => {{ const el = document.querySelector('.topics-display'); return !!el && ({FRONT})(el) === 'Cybersecurity'; }}",
                timeout=6500)
            duck = p.locator(".duck-duel")
            await duck.wait_for(state="attached")
            if await duck.count():
                assert await duck.get_attribute("data-entry") == "waiting"
                release.set()
                await p.wait_for_selector(".duck-say[data-state=in]", state="attached", timeout=25000)
            await p.wait_for_function(
                f"() => ({FRONT})(document.querySelector('.topics-display')).includes('Artificial Intelligence')")
        await p.emulate_media(reduced_motion="reduce")
        await display.wait_for(state="hidden")
        await p.emulate_media(reduced_motion="no-preference")
        await display.wait_for(state="visible")
        await p.wait_for_function("""[...document.querySelectorAll('.turn-drum.turning')].some(e=>{
            const m=new DOMMatrix(getComputedStyle(e).transform);return m.m22<-.5;
        })""")
        assert not errors, errors
        print(f"/{slug}: cycles recover, reduced motion respected, reverse face verified")
    finally:
        release.set()
        await p.close()


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"))
        try:
            await asyncio.gather(*(check_page(browser, path, title) for path, title in (
                ("", ""), ("education/", "Education"), ("publications/", "Publications"),
                ("teaching/", "Teaching"), ("service/", "Professional Services"))))
        finally:
            await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
