"""
Generates soft depth-of-field backdrop variants for the POV phone title screen:
  - `chai_tapri_bokeh.png`
  - `metro_dog_bokeh.png`
Clean gentle blur at full 480x270 with no harsh pixel blocks or artificial circles.
"""

from __future__ import annotations

import json
from pathlib import Path
from PIL import Image, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SCENES_DIR = ROOT / "public" / "assets" / "scenes"
OUT_DIR = ROOT / "public" / "assets"


def make_soft_backdrop(src_name: str, out_name: str) -> dict | None:
    src = SCENES_DIR / src_name
    if not src.exists():
        print(f"[skip] Missing {src_name}")
        return None

    w, h = 480, 270
    base = Image.open(src).convert("RGB")
    soft = base.filter(ImageFilter.GaussianBlur(radius=1.6))
    soft = ImageEnhance.Brightness(soft).enhance(0.86)
    soft = ImageEnhance.Color(soft).enhance(1.06)

    out_path = SCENES_DIR / out_name
    soft.save(out_path, "PNG")
    key = out_name.replace(".png", "")
    print(f"[scene] {out_name} ({w}x{h})")
    return {
        "key": key,
        "url": f"assets/scenes/{out_name}",
        "width": w,
        "height": h,
    }


def main() -> None:
    manifest_path = OUT_DIR / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

    for src_name, out_name in (
        ("chai_tapri.png", "chai_tapri_bokeh.png"),
        ("metro_dog.png", "metro_dog_bokeh.png"),
    ):
        info = make_soft_backdrop(src_name, out_name)
        if info:
            manifest["scenes"][info["key"]] = info

    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
