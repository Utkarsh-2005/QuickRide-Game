# QuickRide Game — Style Guide (Milestone 0: Style Lock)

## 1. Core Identity
- **Working Title:** *QuickRide* (fictional quick-commerce brand: **JaldiDrop** — inspired by Indian 10-minute delivery apps, completely original name & logo)
- **Brand Colors:** Marigold-yellow (`#F4B41A`), Deep Charcoal-Teal (`#1F363D`), Warm Cream (`#FFF3D6`)
- **Perspective:**
  - **Cutscenes (Rotating Story Breaks):** Cozy side-angle layered pixel scenes (inspired by *Coffee Talk*, slightly more pixelated/retro) with **comic-book pixel speech bubbles** and rotating dialogue pools
  - **Dark Store & Apartment Gameplay:** Crisp top-down 2D / slight 3/4 perspective (inspired by classic 16-bit / modern indie pixel games)
  - **Travel Phase (Road Dash):** High-energy **2.5D behind-the-rider *Traffic Rider* / *OutRun* pseudo-3D road** at golden-hour sunset (weaving through auto-rickshaws, cars, and buses with near-miss bonuses and mid-ride customer calls)
- **Mood / Lighting:** Warm golden-hour sunset — amber & apricot sky, terracotta shadows, dusty plum twilight accents, tungsten chai-stall bulbs, long soft shadows.

## 2. Pixel Resolution & Feel ("Mid-Pixel")
- **Sweet Spot:** Slightly more pixelated than *Coffee Talk*, more detailed than chunky 8-bit.
- **Native Game Canvas:** `480 × 270` (16:9), integer-scaled with nearest-neighbor (`pixelArt: true`, `image-rendering: pixelated`).
- **Grid Sizes:**
  - World tiles: `16 × 16` or `24 × 24` px (building props `24–48` px)
  - Hero rider (on foot): `32 × 40` px (or `36 × 44` px) frame box, bottom-center anchored
  - Hero rider on scooter: `48 × 48` px (or `56 × 56` px) frame box, center anchored
  - Customer call portraits: `96 × 96` px bust inside phone UI
- **Outlines:** Warm dark sepia / espresso (`#23171C`) or deep plum-charcoal (`#1D2230`) — avoid harsh pure `#000000` everywhere.
- **Shading:** Clean pixel clusters, subtle Bayer dithering only on sky/warm light gradients, zero blurry anti-aliasing.

## 3. Master Palette (Starter — Warm Golden Hour Sunset)
- **Sky & Glow:** `#FFF3D6` (highlight), `#FBD38D` (warm cream), `#F59E42` (sunset amber), `#D96B43` (burnt coral), `#8C4256` (dusky rose), `#3D2944` (twilight plum)
- **Brand & Hero:** `#F4B41A` (marigold yellow), `#C88212` (deep mustard shadow), `#1F363D` (charcoal teal), `#335C67` (mid teal)
- **Streets & Interiors:** `#6E625D` (warm asphalt), `#4B4143` (shadow road), `#B89F8D` (concrete/sidewalk), `#E6D5BE` (dark store tile), `#8F5B3C` (wood/chai bench)
- **Accents:** `#E05252` (urgent timer/alert), `#57A773` (on-time/veggies), `#5C9CE6` (cool glass/phone screen), `#23171C` (outline ink)

## 4. Folder Layout
```text
assets-source/
  raw/          # Raw generated images before slicing/pixel-snapping
  approved/     # Approved master style references
scripts/
  process_assets.py   # Bg removal, nearest-neighbor downscale, palette lock, manifest output
public/assets/        # ONLY game-ready PNGs & manifest.json
```

## 5. Game Loop (Confirmed Vision)
1. **Rotating Cutscene Break (comic speech bubbles):** Multiple cozy side-view scenes (chai tapri, sunset street-dog break, samosa cart, metro pillar rest, rider chat) with rotating comic-style dialogue lines. Phone rings with a new order!
2. **Dark Store Pickup (timer running):** Top-down dash inside the store to grab ordered items from glowing shelves and pack them at the counter.
3. **Traffic Rider Sunset Dash (timer running):** 2.5D behind-the-rider pseudo-3D road weaving through auto-rickshaws, cars, and buses — honk, boost, brake, score near-misses, and take urgent mid-ride phone calls from the customer!
4. **Apartment Delivery:** Walk the top-down Indian apartment corridor past doors, slippers, and potted plants to find the right flat number, hand off the order, and unlock the customer's mini-story reaction.
