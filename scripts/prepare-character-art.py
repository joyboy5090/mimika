"""Create lightweight browser sprites; keep user-supplied PNGs intact. Requires Pillow."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
output = root / "dist/assets/runtime"
output.mkdir(exist_ok=True)
for folder, prefix in [("jonli_avatar", "avatar-"), ("AR-filtr", "mask-")]:
    for source in (root / "dist/assets" / folder).glob("*.png"):
        with Image.open(source) as original:
            image = original.convert("RGBA")
            image.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
            image.save(output / (prefix + source.stem.lower() + ".webp"), "WEBP", quality=88, method=6)
