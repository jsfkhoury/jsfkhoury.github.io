"""Shows the home page's letter flip in WebKit (iPhone Safari's engine) and Chrome, side by side.

With Hugo serving locally: python scripts/check-letter-flip-engines.py
Needs `python -m playwright install webkit`. Writes contact sheets to /tmp/flip-<engine>.png
and reports whether the reverse (random) letters ever become visible while a letter turns.
"""
import asyncio
import os

from PIL import Image
from playwright.async_api import async_playwright

BASE = os.getenv("SITE_URL", "http://localhost:1313").rstrip("/")


async def probe(pw, name):
    kw = {"executable_path": os.getenv("CHROME_PATH")} if name == "chromium" else {}
    browser = await getattr(pw, name).launch(**kw)
    ctx = await browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=3,
                                    has_touch=True, is_mobile=True)
    page = await ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    await page.route("https://**", lambda r: r.abort())
    await page.route("**/flyover/**", lambda r: r.abort())
    await page.goto(BASE, wait_until="domcontentloaded", timeout=20000)
    await page.wait_for_selector(".topics-display .turn-drum.turning", state="attached", timeout=40000)
    box = await page.locator(".topics-display").bounding_box()
    clip = {"x": box["x"] - 4, "y": box["y"] - 4, "width": box["width"] + 8, "height": box["height"] + 8}
    paths = []
    for i in range(10):
        path = f"/tmp/flip-{name}-{i}.png"
        await page.screenshot(path=path, clip=clip)
        paths.append(path)
        await page.wait_for_timeout(60)
    images = [Image.open(p) for p in paths]
    sheet = Image.new("RGB", (images[0].width, images[0].height * len(images)), "white")
    for i, image in enumerate(images):
        sheet.paste(image, (0, i * image.height))
    sheet.save(f"/tmp/flip-{name}.png")
    await browser.close()
    print(name, "page errors:", errors, flush=True)


async def main():
    async with async_playwright() as pw:
        for name in ("webkit", "chromium"):
            await asyncio.wait_for(probe(pw, name), 120)


if __name__ == "__main__":
    asyncio.run(main())
