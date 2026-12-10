"""Rebuild the transparent WebP atlas of the duck; not needed by Hugo or visitors.

Install Pillow and playwright in a Python environment, then `playwright install chromium`
and `python scripts/duck-art/render.py`. CHROME_PATH can select a local Chrome binary.
"""
import base64
import io
from pathlib import Path
import sys

from PIL import Image
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from sprite_studio import studio

OUT = HERE.parents[1] / "assets" / "ducks"
TURN_FRAMES = 46  # 1.5 s at 30 fps
LOOK_FRAMES = 45  # turn to one side (23) and back (22), at 30 fps
HOLD_FRAMES = 61  # a seamless loop of small movements in the turned pose, 2 s
COLUMNS = 61
FLIP_FRAMES = 42
FRAMES = 43  # 42 intervals at 24 fps. First and last pose are identical.


def sheet_of(page, take, frames):
    poses = []
    for frame in range(frames):
        data = page.evaluate("args=>drawDuck(...args)", [frame / (frames - 1), take])
        poses.append(Image.open(io.BytesIO(base64.b64decode(data))).convert("RGBA"))
    return poses


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with studio(HERE / "studio.html") as page:
        page.wait_for_function("typeof drawDuck === 'function'")
        # Walk from the side, turn to the camera, then stand, hop, look to either side and skip facing it.
        takes = (("walk", FRAMES), ("turn", TURN_FRAMES), ("idle", FRAMES), ("hop", 22),
                 ("lookleft", LOOK_FRAMES), ("lookright", LOOK_FRAMES), ("skip", FRAMES),
                 ("holdleft", HOLD_FRAMES), ("holdright", HOLD_FRAMES))
        sheet = Image.new("RGBA", (168 * COLUMNS, 186 * len(takes)))
        for row, (take, frames) in enumerate(takes):
            for frame, pose in enumerate(sheet_of(page, take, frames)):
                sheet.paste(pose, (168 * frame, 186 * row))
        sheet.save(OUT / "duck.webp", quality=80, method=6)
        print(f"duck: {sheet.width} × {sheet.height}, {(OUT / 'duck.webp').stat().st_size:,} bytes")

        # The somersault needs room above the duck. Trim the tile to what the jump uses.
        poses = sheet_of(page, "flip", FLIP_FRAMES)
        top = min(pose.getchannel("A").getbbox()[1] for pose in poses)
        height = poses[0].height - top
        sheet = Image.new("RGBA", (168 * FLIP_FRAMES, height))
        for frame, pose in enumerate(poses):
            sheet.paste(pose.crop((0, top, 168, poses[0].height)), (168 * frame, 0))
        sheet.save(OUT / "duck-flip.webp", quality=86, method=6)
        print(f"duck-flip: {sheet.width} × {sheet.height} (tiles 168 × {height}), "
              f"{(OUT / 'duck-flip.webp').stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
