"""Bake 72 illuminated bank angles into one transparent WebP (Pillow + Playwright)."""
import base64
import io
from pathlib import Path
import sys

from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from sprite_studio import studio


def main():
    cols, rows = 9, 8
    # Render at 600px first; 225px still exceeds the largest physical on-page
    # sprite at 2x DPR. Filtering here keeps fine panel lines stable in motion.
    width, height = 225, 147
    with studio(HERE / "studio.html", modules=[HERE / "finish.js"]) as page:
        page.wait_for_function("typeof renderBank === 'function'")
        sheet = Image.new("RGBA", (cols * width, rows * height))
        for i in range(cols * rows):
            data = page.evaluate("args=>renderBank(...args)", [i, cols * rows])
            tile = Image.open(io.BytesIO(base64.b64decode(data))).convert("RGBA")
            tile = tile.resize((width, height), Image.Resampling.LANCZOS)
            sheet.paste(tile, ((i % cols) * tile.width, (i // cols) * tile.height))
    out = HERE.parents[1] / "assets" / "flyover" / "f16-roll.webp"
    out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out, quality=88, method=6)
    print(f"{out.name}: {sheet.width} × {sheet.height}, {out.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
