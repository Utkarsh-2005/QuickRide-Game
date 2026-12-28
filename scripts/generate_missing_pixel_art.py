"""
Generates crisp, palette-locked pixel-art assets to fill gaps while
image-generation quota is paused:
  1. rider_rear_center.png / rider_rear_left.png / rider_rear_right.png
     (composites the REAL AI-generated `rider_up.png` upper body onto a
      hand-pixelled marigold & charcoal-teal scooter rear with taillight!)
  2. apartment_corridor.png (480x270 golden-hour Indian apartment hallway)
  3. flyover_sunset.png (480x270 second cutscene backdrop: golden-hour
     flyover / skyline rest stop for cutscene variety!)
  4. street_vendor_night.png (480x270 third cutscene mood: twilight blue-violet
     chai tapri with warm glowing tungsten bulbs!)

All outputs register automatically in `public/assets/manifest.json`.
"""

from __future__ import annotations

import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "assets"
SPRITES_DIR = OUT_DIR / "sprites"
SCENES_DIR = OUT_DIR / "scenes"
PORTRAITS_DIR = OUT_DIR / "portraits"

INK = (35, 23, 28, 255)          # #23171C espresso outline
YELLOW = (244, 180, 26, 255)     # #F4B41A marigold
YELLOW_HI = (255, 222, 115, 255)
YELLOW_SH = (200, 130, 18, 255)  # #C88212 mustard shadow
TEAL = (31, 54, 61, 255)         # #1F363D charcoal-teal
TEAL_HI = (51, 92, 103, 255)     # #335C67
DARK = (38, 36, 44, 255)
TIRE = (42, 37, 42, 255)
TIRE_HI = (78, 70, 76, 255)
RED = (232, 68, 56, 255)
RED_HI = (255, 130, 96, 255)
AMBER = (245, 158, 66, 255)
SILVER = (190, 184, 178, 255)
SILVER_SH = (120, 112, 114, 255)


def make_rear_scooter_sprite(shift_x: int = 0) -> Image.Image:
    """Build a crisp 56x76 pixel-art rear rider-on-scooter sprite."""
    rider_up_path = SPRITES_DIR / "rider_up.png"
    canvas = Image.new("RGBA", (56, 76), (0, 0, 0, 0))
    d = ImageDraw.Draw(canvas)

    cx = 28

    # Rear tire (bottom center)
    d.rounded_rectangle([cx - 5, 56, cx + 5, 73], radius=3, fill=INK)
    d.rounded_rectangle([cx - 4, 57, cx + 4, 72], radius=2, fill=TIRE)
    # Tread stripes
    for ty in (60, 64, 68):
        d.line([cx - 3, ty, cx + 3, ty], fill=TIRE_HI)

    # Mudguard & rear license plate
    d.polygon(
        [(cx - 9, 53), (cx + 9, 53), (cx + 7, 63), (cx - 7, 63)],
        fill=INK,
    )
    d.polygon(
        [(cx - 8, 54), (cx + 8, 54), (cx + 6, 62), (cx - 6, 62)],
        fill=TEAL,
    )
    # License plate (blank cream rectangle, no text)
    d.rectangle([cx - 6, 56, cx + 6, 61], fill=INK)
    d.rectangle([cx - 5, 57, cx + 5, 60], fill=(246, 232, 198, 255))

    # Scooter exhaust pipe (right side) & side stand hint
    d.rounded_rectangle([cx + 10, 56, cx + 15, 65], radius=2, fill=INK)
    d.rounded_rectangle([cx + 11, 57, cx + 14, 64], radius=1, fill=SILVER_SH)
    d.line([cx + 12, 57, cx + 12, 62], fill=SILVER)

    # Scooter rounded body panels (marigold-yellow Activa-style rear!)
    d.rounded_rectangle([cx - 16, 40, cx + 16, 57], radius=6, fill=INK)
    d.rounded_rectangle([cx - 15, 41, cx + 15, 56], radius=5, fill=YELLOW_SH)
    d.rounded_rectangle([cx - 14, 41, cx + 14, 53], radius=4, fill=YELLOW)
    # Golden-hour top highlight
    d.line([cx - 10, 42, cx + 10, 42], fill=YELLOW_HI)
    # Center charcoal trim panel
    d.rectangle([cx - 9, 44, cx + 9, 53], fill=TEAL)
    d.rectangle([cx - 8, 45, cx + 8, 51], fill=TEAL_HI)

    # Taillight + turn indicators
    d.rectangle([cx - 7, 46, cx + 7, 50], fill=INK)
    d.rectangle([cx - 6, 47, cx + 6, 49], fill=RED)
    d.line([cx - 4, 47, cx + 4, 47], fill=RED_HI)
    # Amber blinkers
    d.rectangle([cx - 12, 47, cx - 9, 50], fill=AMBER, outline=INK)
    d.rectangle([cx + 9, 47, cx + 12, 50], fill=AMBER, outline=INK)

    # Rider boots peeking out left & right on footboard
    for side in (-1, 1):
        bx = cx + side * 14
        d.rounded_rectangle([bx - 3, 50, bx + 3, 58], radius=1, fill=INK)
        d.rectangle([bx - 2, 51, bx + 2, 56], fill=(64, 58, 66, 255))
        d.line([bx - 2, 56, bx + 2, 56], fill=SILVER_SH)

    # Silver rear grab rail framing the delivery box
    d.line([cx - 14, 41, cx - 16, 36], fill=INK, width=3)
    d.line([cx + 14, 41, cx + 16, 36], fill=INK, width=3)
    d.line([cx - 14, 41, cx - 16, 36], fill=SILVER, width=1)
    d.line([cx + 14, 41, cx + 16, 36], fill=SILVER, width=1)

    # Composite REAL AI-generated rider_up.png upper body + box + helmet!
    if rider_up_path.exists():
        rider = Image.open(rider_up_path).convert("RGBA")
        # Crop upper torso + helmet + bag (keep legs tucked inside scooter body!)
        rw, rh = rider.size
        upper = rider.crop((0, 0, rw, int(rh * 0.78)))
        # Scale slightly bigger so it dominates the rear scooter nicely
        target_h = 44
        target_w = max(1, int(round(upper.size[0] * (target_h / upper.size[1]))))
        upper = upper.resize((target_w, target_h), Image.Resampling.NEAREST)
        paste_x = cx - target_w // 2
        paste_y = 2
        canvas.alpha_composite(upper, (paste_x, paste_y))

        # Re-add connected handlebars & mirrors lower at shoulder/hand height!
        d.line([cx - 10, 32, cx - 22, 30], fill=INK, width=3)
        d.line([cx + 10, 32, cx + 22, 30], fill=INK, width=3)
        d.line([cx - 10, 32, cx - 22, 30], fill=DARK, width=1)
        d.line([cx + 10, 32, cx + 22, 30], fill=DARK, width=1)
        # Grips
        d.rectangle([cx - 24, 28, cx - 19, 32], fill=INK)
        d.rectangle([cx + 19, 28, cx + 24, 32], fill=INK)
        # Side mirrors anchored directly onto handlebar stalks
        d.line([cx - 17, 29, cx - 20, 22], fill=INK, width=2)
        d.line([cx + 17, 29, cx + 20, 22], fill=INK, width=2)
        d.ellipse([cx - 25, 19, cx - 18, 24], fill=TEAL, outline=INK)
        d.ellipse([cx + 18, 19, cx + 25, 24], fill=TEAL, outline=INK)

    # Gentle banking tilt for leaning left / right
    if shift_x != 0:
        angle = 9.0 if shift_x < 0 else -9.0
        tilted = canvas.rotate(angle, resample=Image.Resampling.NEAREST, expand=False)
        # Re-anchor bottom tire firmly
        return tilted
    return canvas


def make_apartment_corridor() -> Image.Image:
    """Create a cozy 480x270 top-down golden-hour Indian apartment corridor."""
    w, h = 480, 270
    img = Image.new("RGBA", (w, h), (35, 23, 28, 255))
    d = ImageDraw.Draw(img)

    # Floor terrazzo base (warm cream & soft peach)
    floor_top = 86
    floor_bot = 216
    d.rectangle([0, floor_top, w, floor_bot], fill=(230, 213, 190, 255))

    # Floor tile grid (24x24) with subtle warm speckle
    for tx in range(0, w, 24):
        for ty in range(floor_top, floor_bot, 24):
            alt = ((tx // 24) + (ty // 24)) % 2 == 0
            col = (232, 214, 189, 255) if alt else (222, 202, 177, 255)
            d.rectangle([tx, ty, tx + 23, ty + 23], fill=col)
            # Subtle terrazzo chips
            d.point((tx + 5, ty + 7), fill=(195, 160, 134, 255))
            d.point((tx + 14, ty + 16), fill=(176, 146, 128, 255))
            d.point((tx + 19, ty + 6), fill=(246, 233, 210, 255))
            # Tile grout
            d.line([tx, ty + 23, tx + 23, ty + 23], fill=(196, 174, 150, 255))
            d.line([tx + 23, ty, tx + 23, ty + 23], fill=(196, 174, 150, 255))

    # Runner rug down the center (muted maroon & gold)
    d.rectangle([0, 134, w, 170], fill=(116, 48, 60, 255))
    d.rectangle([0, 137, w, 167], fill=(142, 62, 74, 255))
    d.line([0, 140, w, 140], fill=(232, 182, 86, 255))
    d.line([0, 164, w, 164], fill=(232, 182, 86, 255))
    for rx in range(12, w, 28):
        d.polygon(
            [(rx, 152), (rx + 6, 146), (rx + 12, 152), (rx + 6, 158)],
            fill=(196, 118, 86, 255),
        )

    # Top wall (warm pastel ochre/cream Indian hallway)
    d.rectangle([0, 18, w, floor_top], fill=(216, 182, 146, 255))
    # Lower painted dado (sage/teal classic Indian apartment wall trim)
    d.rectangle([0, 58, w, floor_top - 4], fill=(88, 122, 118, 255))
    d.rectangle([0, 55, w, 58], fill=(64, 92, 90, 255))
    d.rectangle([0, floor_top - 4, w, floor_top], fill=(120, 88, 64, 255))

    # Ceiling beam / shadow
    d.rectangle([0, 0, w, 18], fill=(48, 34, 42, 255))
    d.rectangle([0, 18, w, 24], fill=(168, 132, 108, 255))

    # Bottom parapet wall & open balcony railing strip
    d.rectangle([0, floor_bot, w, 248], fill=(138, 102, 82, 255))
    d.rectangle([0, floor_bot, w, floor_bot + 6], fill=(208, 174, 138, 255))
    d.rectangle([0, 248, w, h], fill=(48, 34, 42, 255))
    # Balcony iron bars
    for bx in range(18, w, 26):
        d.rectangle([bx, floor_bot + 6, bx + 4, 248], fill=(74, 52, 52, 255))

    # Warm stairwell entrance on far left
    d.rectangle([6, floor_top - 44, 58, floor_top + 10], fill=(42, 30, 36, 255), outline=INK)
    for step in range(5):
        sy = floor_top - 36 + step * 9
        col = (186 - step * 14, 164 - step * 12, 146 - step * 10, 255)
        d.rectangle([10, sy, 54, sy + 7], fill=col)
    # Green EXIT/Stair wall plaque (no text, just icon bar)
    d.rectangle([20, 30, 44, 40], fill=(56, 138, 86, 255), outline=INK)
    d.polygon([(26, 35), (34, 32), (34, 38)], fill=(235, 248, 232, 255))

    # Glowing golden-hour window at the far right end!
    d.rectangle([w - 30, 30, w - 4, 78], fill=INK)
    d.rectangle([w - 27, 33, w - 7, 75], fill=(255, 214, 132, 255))
    d.rectangle([w - 27, 33, w - 7, 50], fill=(255, 238, 186, 255))
    d.line([w - 17, 33, w - 17, 75], fill=(116, 76, 54, 255), width=2)
    d.line([w - 27, 54, w - 7, 54], fill=(116, 76, 54, 255), width=2)

    # Diagonal golden sunset sunbeams across the terrazzo floor
    beam = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    bd = ImageDraw.Draw(beam)
    bd.polygon(
        [(w - 28, 76), (w, 76), (w - 40, floor_bot), (w - 165, floor_bot)],
        fill=(255, 200, 108, 52),
    )
    for door_x in (116, 214, 312, 404):
        bd.polygon(
            [(door_x - 10, floor_top), (door_x + 42, floor_top), (door_x + 18, floor_top + 48), (door_x - 24, floor_top + 48)],
            fill=(255, 210, 130, 20),
        )
    img.alpha_composite(beam)

    # 4 iconic wooden Indian flat doors (301, 302, 303, 304) with mats, slippers, plants
    door_xs = [98, 194, 290, 386]
    mat_colors = [
        (166, 72, 62, 255),
        (56, 118, 96, 255),
        (186, 130, 48, 255),
        (98, 76, 128, 255),
    ]
    for i, dx in enumerate(door_xs):
        # Door frame & teak door
        d.rectangle([dx - 3, 30, dx + 47, floor_top + 2], fill=(78, 46, 32, 255), outline=INK)
        d.rectangle([dx, 33, dx + 44, floor_top], fill=(138, 82, 48, 255))
        # Carved inner wood panels
        d.rectangle([dx + 6, 39, dx + 38, 58], fill=(116, 66, 38, 255), outline=(88, 48, 28, 255))
        d.rectangle([dx + 6, 63, dx + 38, 82], fill=(116, 66, 38, 255), outline=(88, 48, 28, 255))
        # Brass peephole & handle
        d.ellipse([dx + 20, 45, dx + 24, 49], fill=(244, 198, 92, 255), outline=INK)
        d.rectangle([dx + 34, 62, dx + 37, 69], fill=(244, 198, 92, 255), outline=INK)
        # Brass nameplate above door
        d.rectangle([dx + 10, 21, dx + 34, 29], fill=(224, 178, 72, 255), outline=INK)
        # Small doorbell button beside door
        d.rectangle([dx + 50, 56, dx + 55, 62], fill=(238, 224, 196, 255), outline=INK)
        d.point((dx + 52, 59), fill=(224, 68, 58, 255))

        # Hanging warm sconce bulb between doors
        if i < len(door_xs) - 1:
            lx = dx + 68
            d.rectangle([lx - 4, 34, lx + 4, 42], fill=(255, 232, 168, 255), outline=INK)
            glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
            gd = ImageDraw.Draw(glow)
            gd.ellipse([lx - 22, 20, lx + 22, 58], fill=(255, 206, 118, 34))
            img.alpha_composite(glow)

        # Doormat
        d.rectangle([dx + 5, floor_top + 4, dx + 39, floor_top + 18], fill=mat_colors[i], outline=INK)
        d.line([dx + 8, floor_top + 7, dx + 36, floor_top + 7], fill=(246, 226, 192, 255))
        d.line([dx + 8, floor_top + 15, dx + 36, floor_top + 15], fill=(246, 226, 192, 255))

        # Tiny pixel slippers next to alternating mats
        if i % 2 == 0:
            sx = dx + 44
            d.rectangle([sx, floor_top + 8, sx + 5, floor_top + 15], fill=(56, 112, 168, 255), outline=INK)
            d.rectangle([sx + 6, floor_top + 9, sx + 11, floor_top + 16], fill=(56, 112, 168, 255), outline=INK)
        else:
            sx = dx - 14
            d.rectangle([sx, floor_top + 9, sx + 5, floor_top + 16], fill=(214, 96, 82, 255), outline=INK)
            d.rectangle([sx + 6, floor_top + 8, sx + 11, floor_top + 15], fill=(214, 96, 82, 255), outline=INK)

        # Potted plant beside doors 1 & 3
        if i in (0, 2):
            px = dx - 14 if i == 0 else dx + 56
            py = floor_top + 6
            d.ellipse([px, py, px + 14, py + 12], fill=(168, 86, 54, 255), outline=INK)
            d.ellipse([px + 2, py + 1, px + 12, py + 8], fill=(92, 62, 44, 255))
            # Green leaves
            for lx, ly in ((px + 1, py - 4), (px + 6, py - 7), (px + 10, py - 3), (px + 4, py - 1)):
                d.ellipse([lx, ly, lx + 7, ly + 6], fill=(78, 152, 82, 255), outline=INK)
                d.point((lx + 3, ly + 2), fill=(138, 206, 116, 255))

    return img.convert("RGB")


def make_flyover_sunset_cutscene() -> Image.Image:
    """Create a second golden-hour pixel cutscene: resting on a flyover parapet."""
    w, h = 480, 270
    img = Image.new("RGB", (w, h), (61, 41, 68))
    d = ImageDraw.Draw(img)

    # Rich golden-hour sunset gradient sky bands with Bayer-style dither feel
    bands = [
        (0, 32, (61, 41, 68)),
        (32, 66, (108, 56, 82)),
        (66, 98, (164, 78, 76)),
        (98, 130, (217, 107, 67)),
        (130, 158, (245, 158, 66)),
        (158, 186, (251, 211, 141)),
        (186, 210, (255, 243, 214)),
    ]
    for y0, y1, col in bands:
        d.rectangle([0, y0, w, y1], fill=col)
        # Checker dither stripe at band transition
        if y0 > 0:
            prev = [b[2] for b in bands if b[1] == y0][0]
            for x in range(0, w, 2):
                d.point((x + ((y0 // 2) % 2), y0 - 1), fill=col)
                d.point((x + 1 - ((y0 // 2) % 2), y0 + 1), fill=prev)

    # Giant warm sunset sun hovering over the city horizon
    d.ellipse([212, 112, 272, 172], fill=(255, 236, 176))
    d.ellipse([222, 122, 262, 162], fill=(255, 248, 224))

    # Distant city silhouette (flats, water tanks, minarets, metro pillar)
    bldg_colors = [(112, 64, 82), (82, 48, 68)]
    bx = 0
    heights = [148, 132, 156, 118, 142, 162, 128, 150, 112, 140, 164, 124, 148, 134, 154, 120, 146]
    for idx, bh in enumerate(heights):
        bw = 26 + (idx % 3) * 8
        col = bldg_colors[idx % 2]
        d.rectangle([bx, bh, bx + bw, 215], fill=col)
        # Tiny rooftop water tank
        if idx % 3 == 1:
            d.rectangle([bx + 6, bh - 8, bx + 14, bh], fill=col)
        # Warm glowing apartment windows
        for wy in range(bh + 8, 192, 10):
            for wx in range(bx + 4, bx + bw - 6, 7):
                if (wx * 7 + wy * 3 + idx) % 5 == 0:
                    d.rectangle([wx, wy, wx + 3, wy + 4], fill=(255, 212, 124))
        bx += bw - 2

    # Power lines sweeping across sunset
    d.line([0, 74, w, 98], fill=(48, 30, 44), width=1)
    d.line([0, 86, w, 108], fill=(48, 30, 44), width=1)

    # Metro overpass silhouette cutting gracefully in mid-ground
    d.rectangle([0, 168, w, 178], fill=(56, 38, 52))
    for px in range(44, w, 128):
        d.rectangle([px, 178, px + 14, 216], fill=(48, 32, 46))

    # Foreground concrete parapet & warm flyover shoulder
    d.rectangle([0, 200, w, 270], fill=(78, 66, 68))
    d.rectangle([0, 200, w, 208], fill=(186, 154, 128))
    d.rectangle([0, 208, w, 212], fill=(116, 94, 86))
    # Yellow/black Indian curb stripes
    for cx in range(0, w, 32):
        col = (244, 180, 26) if (cx // 32) % 2 == 0 else (44, 34, 40)
        d.rectangle([cx, 232, cx + 32, 240], fill=col)

    # Parked side-view delivery scooter + seated rider silhouettes using real sprite!
    scooter_path = SPRITES_DIR / "rider_scooter_side.png"
    rider_side_path = SPRITES_DIR / "rider_right.png"
    if scooter_path.exists():
        sc = Image.open(scooter_path).convert("RGBA")
        # Scale up to cozy cutscene size
        sc_big = sc.resize((int(sc.size[0] * 1.9), int(sc.size[1] * 1.9)), Image.Resampling.NEAREST)
        rgba = img.convert("RGBA")
        # Soft translucent shadow layer
        sh_layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        sd = ImageDraw.Draw(sh_layer)
        sd.ellipse([274, 226, 360, 238], fill=(32, 22, 30, 120))
        # Soft shadow under cute sitting street dog
        dx, dy = 148, 206
        sd.ellipse([dx - 4, dy + 18, dx + 26, dy + 26], fill=(32, 22, 30, 105))
        rgba.alpha_composite(sh_layer)
        rgba.alpha_composite(sc_big, (272, 158))
        dd = ImageDraw.Draw(rgba)
        # Curled tail
        dd.arc([dx - 7, dy + 4, dx + 7, dy + 19], 110, 290, fill=(196, 134, 78), width=3)
        # Body
        dd.ellipse([dx, dy + 6, dx + 17, dy + 20], fill=(196, 134, 78), outline=INK)
        # Front legs & tiny paws
        dd.rectangle([dx + 11, dy + 14, dx + 14, dy + 22], fill=(214, 150, 88), outline=INK)
        dd.rectangle([dx + 15, dy + 14, dx + 18, dy + 22], fill=(184, 120, 68), outline=INK)
        # Head & snout
        dd.ellipse([dx + 10, dy - 5, dx + 24, dy + 9], fill=(214, 150, 88), outline=INK)
        dd.ellipse([dx + 20, dy + 1, dx + 28, dy + 8], fill=(224, 170, 112), outline=INK)
        dd.ellipse([dx + 26, dy + 1, dx + 29, dy + 4], fill=INK)
        # Floppy ear + pointed ear
        dd.polygon([(dx + 11, dy - 3), (dx + 13, dy - 11), (dx + 17, dy - 3)], fill=(168, 104, 54), outline=INK)
        dd.point((dx + 20, dy), fill=INK)
        dd.point((dx + 20, dy - 1), fill=INK)
        img = rgba.convert("RGB")
    elif rider_side_path.exists():
        pass

    return img


def make_twilight_chai_variant() -> Image.Image:
    """Create a rich twilight-blue-and-amber version of the chai tapri scene."""
    src = SCENES_DIR / "chai_tapri.png"
    if not src.exists():
        return Image.new("RGB", (480, 270), (35, 23, 44))
    img = Image.open(src).convert("RGB")
    # Gently shift cooler/deeper while keeping warm bulb glow pop
    img = ImageEnhance.Brightness(img).enhance(0.84)
    img = ImageEnhance.Color(img).enhance(1.08)
    px = img.load()
    w, h = img.size
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            # Preserve warm highlights (bulb, sky glow, yellow jacket)
            lum = 0.299 * r + 0.587 * g + 0.114 * b
            if lum < 145:
                px[x, y] = (
                    max(0, int(r * 0.84)),
                    max(0, int(g * 0.86)),
                    min(255, int(b * 1.24 + 14)),
                )
    return img


def main() -> None:
    manifest_path = OUT_DIR / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {"scenes": {}, "portraits": {}, "sprites": {}}

    # 1. Rear-view rider-on-scooter sprites (left / center / right)
    for key, shift in (("rider_rear_left", -1), ("rider_rear_center", 0), ("rider_rear_right", 1)):
        sp = make_rear_scooter_sprite(shift)
        out = SPRITES_DIR / f"{key}.png"
        sp.save(out, "PNG")
        manifest["sprites"][key] = {
            "key": key,
            "url": f"assets/sprites/{key}.png",
            "width": sp.size[0],
            "height": sp.size[1],
        }
        print(f"[sprite] {key}.png ({sp.size[0]}x{sp.size[1]})")

    # 2. Apartment corridor scene
    apt = make_apartment_corridor()
    apt_out = SCENES_DIR / "apartment_corridor.png"
    apt.save(apt_out, "PNG")
    manifest["scenes"]["apartment_corridor"] = {
        "key": "apartment_corridor",
        "url": "assets/scenes/apartment_corridor.png",
        "width": apt.size[0],
        "height": apt.size[1],
    }
    print(f"[scene] apartment_corridor.png ({apt.size[0]}x{apt.size[1]})")

    # 3. Flyover sunset cutscene (second unique cutscene backdrop!)
    fly = make_flyover_sunset_cutscene()
    fly_out = SCENES_DIR / "flyover_sunset.png"
    fly.save(fly_out, "PNG")
    manifest["scenes"]["flyover_sunset"] = {
        "key": "flyover_sunset",
        "url": "assets/scenes/flyover_sunset.png",
        "width": fly.size[0],
        "height": fly.size[1],
    }
    print(f"[scene] flyover_sunset.png ({fly.size[0]}x{fly.size[1]})")

    # 4. Twilight chai tapri cutscene mood (third cutscene mood!)
    twi = make_twilight_chai_variant()
    twi_out = SCENES_DIR / "chai_tapri_twilight.png"
    twi.save(twi_out, "PNG")
    manifest["scenes"]["chai_tapri_twilight"] = {
        "key": "chai_tapri_twilight",
        "url": "assets/scenes/chai_tapri_twilight.png",
        "width": twi.size[0],
        "height": twi.size[1],
    }
    print(f"[scene] chai_tapri_twilight.png ({twi.size[0]}x{twi.size[1]})")

    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"[done] Updated {manifest_path}")


if __name__ == "__main__":
    main()
