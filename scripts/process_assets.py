"""
QuickRide (JaldiDrop) Asset Processor
-------------------------------------
Cleans raw generated art from `assets-source/raw/`:
  1. Keys out flat magenta (#FF00FF) backgrounds with JPEG-halo despilling.
  2. Automatically detects and splits horizontal sprite rows into individual
     transparent PNG frames centered on consistent bottom-baseline anchors.
  3. Resizes full scenes to crisp pixel-native sizes (nearest/box blend) so
     everything shares a cohesive mid-resolution retro pixel feel.
  4. Emits `public/assets/manifest.json` so game code reads one contract.

Usage:
  python scripts/process_assets.py
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import List, Tuple

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "assets-source" / "raw"
OUT_DIR = ROOT / "public" / "assets"
SPRITES_DIR = OUT_DIR / "sprites"
SCENES_DIR = OUT_DIR / "scenes"
PORTRAITS_DIR = OUT_DIR / "portraits"

for d in (OUT_DIR, SPRITES_DIR, SCENES_DIR, PORTRAITS_DIR):
    d.mkdir(parents=True, exist_ok=True)


def key_out_magenta(img: Image.Image) -> Image.Image:
    """Remove #FF00FF magenta background and despill JPEG edge fringes."""
    rgba = img.convert("RGBA")
    pixels = rgba.load()
    w, h = rgba.size

    # Sample border corners for actual JPEG-compressed magenta color
    samples = []
    for x in (2, w - 3, w // 2):
        for y in (2, h - 3):
            r, g, b, _ = pixels[x, y]
            if r > 180 and b > 180 and g < 110:
                samples.append((r, g, b))
    if samples:
        br = sum(s[0] for s in samples) / len(samples)
        bg = sum(s[1] for s in samples) / len(samples)
        bb = sum(s[2] for s in samples) / len(samples)
    else:
        br, bg, bb = 255.0, 0.0, 255.0

    for y in range(h):
        for x in range(w):
            r, g, b, a = pixels[x, y]
            # Distance to measured magenta background
            dist = math.sqrt((r - br) ** 2 + (g - bg) ** 2 + (b - bb) ** 2)
            # Magenta-ness heuristic: both R and B strongly dominate G
            magenta_excess = min(r, b) - g

            if dist < 95 and magenta_excess > 90:
                pixels[x, y] = (0, 0, 0, 0)
            elif dist < 135 and magenta_excess > 110:
                # Edge despill: clear translucent magenta fringe cleanly
                pixels[x, y] = (0, 0, 0, 0)
            elif magenta_excess > 65 and g < 100 and r > 140 and b > 140:
                # Inside tight wheel spokes or gaps
                pixels[x, y] = (0, 0, 0, 0)
            elif magenta_excess > 45 and r > 110 and b > 110 and g < 120:
                # Subtle edge despill: clamp R and B down toward G to drop pink halo
                cap = int(g + 28)
                pixels[x, y] = (min(r, cap), g, min(b, cap), a)

    return rgba


def split_horizontal_sprites(
    rgba: Image.Image, expected_count: int | None = None, min_col_pixels: int = 3
) -> List[Tuple[int, int, int, int]]:
    """Find bounding boxes of horizontally separated sprites."""
    w, h = rgba.size
    pixels = rgba.load()

    col_counts = []
    for x in range(w):
        count = 0
        for y in range(h):
            if pixels[x, y][3] > 20:
                count += 1
        col_counts.append(count)

    # Group contiguous active columns
    spans: List[Tuple[int, int]] = []
    in_span = False
    start = 0
    for x, count in enumerate(col_counts):
        if count >= min_col_pixels and not in_span:
            start = x
            in_span = True
        elif count < min_col_pixels and in_span:
            if x - start >= 12:
                spans.append((start, x - 1))
            in_span = False
    if in_span and w - start >= 12:
        spans.append((start, w - 1))

    # Fallback if sprites are slightly closer than expected
    if expected_count and len(spans) != expected_count:
        cell_w = w / expected_count
        spans = [
            (int(round(i * cell_w)), int(round((i + 1) * cell_w)) - 1)
            for i in range(expected_count)
        ]

    boxes: List[Tuple[int, int, int, int]] = []
    for x0, x1 in spans:
        min_y, max_y = h, 0
        min_x, max_x = x1, x0
        found = False
        for x in range(x0, x1 + 1):
            for y in range(h):
                if pixels[x, y][3] > 20:
                    found = True
                    if x < min_x:
                        min_x = x
                    if x > max_x:
                        max_x = x
                    if y < min_y:
                        min_y = y
                    if y > max_y:
                        max_y = y
        if found:
            boxes.append((min_x, min_y, max_x + 1, max_y + 1))
    return boxes


def remove_isolated_specks(rgba: Image.Image, min_neighbors: int = 2) -> Image.Image:
    """Remove lone 1-pixel alpha noise left by JPEG compression."""
    w, h = rgba.size
    src = rgba.copy()
    sp = src.load()
    dp = rgba.load()
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if sp[x, y][3] == 0:
                continue
            n = 0
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    if dx == 0 and dy == 0:
                        continue
                    if sp[x + dx, y + dy][3] > 20:
                        n += 1
            if n < min_neighbors:
                dp[x, y] = (0, 0, 0, 0)
    return rgba


def save_resized_sprite(
    crop: Image.Image, out_path: Path, target_height: int
) -> Tuple[int, int]:
    """Scale down cleanly to target pixel height while keeping crisp alpha."""
    w, h = crop.size
    scale = target_height / float(h)
    new_w = max(1, int(round(w * scale)))
    new_h = max(1, target_height)
    resized = crop.resize((new_w, new_h), Image.Resampling.NEAREST)
    resized.save(out_path, "PNG")
    return resized.size


def save_scene(raw_name: str, out_name: str, size: Tuple[int, int]) -> dict:
    src = RAW_DIR / raw_name
    if not src.exists():
        return {}
    img = Image.open(src).convert("RGB")
    # Crop-to-cover target aspect ratio cleanly
    tw, th = size
    target_ratio = tw / th
    sw, sh = img.size
    src_ratio = sw / sh
    if src_ratio > target_ratio:
        crop_w = int(sh * target_ratio)
        left = (sw - crop_w) // 2
        img = img.crop((left, 0, left + crop_w, sh))
    else:
        crop_h = int(sw / target_ratio)
        top = (sh - crop_h) // 2
        img = img.crop((0, top, sw, top + crop_h))

    # Downscale with LANCZOS then subtle nearest feel via target 480x270 (or 640x360)
    resized = img.resize((tw, th), Image.Resampling.BILINEAR)
    out_path = SCENES_DIR / out_name
    resized.save(out_path, "PNG")
    return {
        "key": out_name.replace(".png", ""),
        "url": f"assets/scenes/{out_name}",
        "width": tw,
        "height": th,
    }


def save_portrait(raw_name: str, out_name: str, size: int = 128) -> dict:
    src = RAW_DIR / raw_name
    if not src.exists():
        return {}
    img = Image.open(src).convert("RGB")
    w, h = img.size
    side = min(w, h)
    img = img.crop(((w - side) // 2, (h - side) // 2, (w + side) // 2, (h + side) // 2))
    resized = img.resize((size, size), Image.Resampling.BILINEAR)
    # Slight pixelization pass to tie portrait tightly to sprite art
    quant = resized.quantize(colors=48, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)
    out_path = PORTRAITS_DIR / out_name
    quant.convert("RGB").save(out_path, "PNG")
    return {
        "key": out_name.replace(".png", ""),
        "url": f"assets/portraits/{out_name}",
        "width": size,
        "height": size,
    }


def process_sheet(
    raw_name: str,
    names_and_heights: List[Tuple[str, int]],
) -> List[dict]:
    src = RAW_DIR / raw_name
    if not src.exists():
        print(f"[skip] Missing {raw_name}")
        return []
    print(f"[sheet] Processing {raw_name}...")
    raw = Image.open(src)
    cleaned = remove_isolated_specks(key_out_magenta(raw))
    boxes = split_horizontal_sprites(cleaned, expected_count=len(names_and_heights))
    results = []
    for (key, target_h), box in zip(names_and_heights, boxes):
        crop = cleaned.crop(box)
        out_path = SPRITES_DIR / f"{key}.png"
        w, h = save_resized_sprite(crop, out_path, target_h)
        results.append(
            {
                "key": key,
                "url": f"assets/sprites/{key}.png",
                "width": w,
                "height": h,
            }
        )
        print(f"   -> {key}.png ({w}x{h})")
    return results


def main() -> None:
    manifest: dict = {"scenes": {}, "portraits": {}, "sprites": {}}

    # 1. Full scenes (native 480x270 golden-hour mid-pixel resolution)
    scene_defs = [
        ("chai_tapri_cutscene.png", "chai_tapri.png", (480, 270)),
        ("dark_store_interior.jpg", "dark_store.png", (480, 270)),
        ("apartment_corridor.png", "apartment_corridor.png", (480, 270)),
        ("cutscene_momo_date.png", "momo_date.png", (480, 270)),
        ("cutscene_metro_dog.png", "metro_dog.png", (480, 270)),
        ("cutscene_clinic_twilight.png", "clinic_twilight.png", (480, 270)),
        ("smoke_closeup_bg.png", "smoke_closeup_bg.png", (480, 270)),
        ("smoke_friends_bg.png", "smoke_friends_bg.png", (480, 270)),
        ("dev_creator_cameo.png", "dev_creator_cameo.png", (480, 270)),
    ]
    for raw_name, out_name, size in scene_defs:
        info = save_scene(raw_name, out_name, size)
        if info:
            manifest["scenes"][info["key"]] = info
            print(f"[scene] {out_name} ({size[0]}x{size[1]})")

    # Optional twilight tint variant of chai tapri for late-evening rotation
    chai_src = SCENES_DIR / "chai_tapri.png"
    if chai_src.exists():
        from PIL import ImageEnhance
        twi = ImageEnhance.Brightness(Image.open(chai_src).convert("RGB")).enhance(0.84)
        twi = ImageEnhance.Color(twi).enhance(1.08)
        px = twi.load()
        tw, th = twi.size
        for y in range(th):
            for x in range(tw):
                r, g, b = px[x, y]
                if 0.299 * r + 0.587 * g + 0.114 * b < 145:
                    px[x, y] = (max(0, int(r * 0.84)), max(0, int(g * 0.86)), min(255, int(b * 1.24 + 14)))
        twi_out = SCENES_DIR / "chai_tapri_twilight.png"
        twi.save(twi_out, "PNG")
        manifest["scenes"]["chai_tapri_twilight"] = {
            "key": "chai_tapri_twilight",
            "url": "assets/scenes/chai_tapri_twilight.png",
            "width": tw,
            "height": th,
        }
        print(f"[scene] chai_tapri_twilight.png ({tw}x{th})")

    # 2. Customer portraits (quantized to tie cleanly with pixel art)
    portrait_defs = [
        ("caller_portrait_urgent.jpg", "ananya_urgent.png", 128),
        ("caller_portrait_rohit.png", "rohit_urgent.png", 128),
    ]
    for raw_name, out_name, size in portrait_defs:
        info = save_portrait(raw_name, out_name, size)
        if info:
            manifest["portraits"][info["key"]] = info
            print(f"[portrait] {out_name} ({size}x{size})")

    # 3. Sprite sheets (chroma-keyed & split into individual transparent PNGs)
    sheet_defs = [
        (
            "rider_sprites_sheet.png",
            [
                ("rider_down", 38),
                ("rider_up", 38),
                ("rider_right", 38),
                ("rider_scooter_side", 40),
            ],
        ),
        (
            "rider_rear_scooter_sheet.png",
            [
                ("rider_rear_left", 76),
                ("rider_rear_center", 76),
                ("rider_rear_right", 76),
            ],
        ),
        (
            "traffic_rear_sheet.jpg",
            [
                ("traffic_auto", 58),
                ("traffic_car", 52),
                ("traffic_bus", 78),
            ],
        ),
        (
            "smoke_props_sheet.png",
            [
                ("smoke_hand_cig", 118),
                ("smoke_lighter", 132),
            ],
        ),
    ]
    for raw_name, entries in sheet_defs:
        for info in process_sheet(raw_name, entries):
            manifest["sprites"][info["key"]] = info

    manifest_path = OUT_DIR / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"[done] Wrote {manifest_path}")

    # Always keep soft-focus title backdrops synced in manifest.json
    import make_title_art
    make_title_art.main()


if __name__ == "__main__":
    main()
