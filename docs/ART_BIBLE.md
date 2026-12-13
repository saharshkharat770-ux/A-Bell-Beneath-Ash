# A BELL BENEATH ASH — Visual Art Bible

> **Internal Resolution**: `640 × 360` (16:9 exact integer scaling: 2× = 1280×720, 3× = 1920×1080, 4× = 2560×1440)  
> **Tile Grid**: `16 × 16` px base architectural tile  
> **Rendering Pipeline**: Phaser 4.3.0 WebGL (`pixelArt: true`, `roundPixels: true`, `antialias: false`, `image-rendering: pixelated`) with per-pixel 2D normal-map lighting (`setLighting(true)`), additive PointLight glows, and subtle Vignette/Bloom grading.

---

## 1. Visual Identity & Core Aesthetic Pillars

**Lorn Vale** is a forgotten coastal kingdom drenched in salt-fog, weathered ash, oxidized bronze, and solemn liturgy. The aesthetic balances **monumental gothic desolation** with **piercing luminescent focal points** (warm lantern amber and cold Echo-Salt teal) so gameplay remains razor-readable even in dark atmospheric chambers.

1. **Tactile Material Contrast**: Every stone surface shows chipped bevels, mortar seams, damp moss/salt crusts, or ash accumulation. Metal surfaces show verdigris patina or soot scorch. Never use flat solid-color fills.
2. **Silhouette & Outline Discipline**:
   - Foreground actors (Mara, Enemies, Bosses, NPCs) use a crisp **`1px` dark indigo-obsidian outline (`#090a0f`)** and high-contrast value separation from background layers.
   - Midground and background architecture strictly step down in contrast and saturation (aerial perspective haze) so interactive platforms, walls, hazards, and actors read immediately within 100 ms.
3. **Directional Lighting & Normal Maps**:
   - Primary global directional mood comes from top-left moonlight / overcast skylight (`315°` ambient rim highlight on top and left edges of stone bevels and character shoulders).
   - Paired height-derived normal maps (`*_n.png`) allow Mara's swinging glass lantern, Lantern Shrines, foundry furnaces, and Echo-Salt crystals to dynamically sculpt stone reliefs, pillars, and enemy armor in real time.
4. **Environmental Storytelling**:
   - Every region features bespoke architectural motifs and story vignettes baked cleanly into modular sprite/prop atlases (ruined coastal skiff, scratched ledger, broken family portrait, bell rope tied to dead tree, procession of empty ceremonial chairs, abandoned bellwright workshop, faceless colossal statue, glowing lantern inside an empty house).

---

## 2. Master Color Palette & Regional Sub-Palettes

### Universal Structural & Ink Tones
| Role | Hex | Usage |
|---|---|---|
| Void Ink | `#090a0f` | Exterior outlines, deepest crevices, vignette core |
| Shadow Slate | `#13161f` | Interior shadow folds, recessed brickwork |
| Ash Charcoal | `#1f2430` | Dark backing walls, foreground silhouettes |
| Parchment Ivory | `#e8dfd1` | Bone reliefs, dialogue text, highlights |
| Blood Crimson | `#9c2432` | Hit sparks, briar sap, danger telegraphs |
| Telegraph Amber | `#ffbe4f` | Parry flash glint, heavy attack windups |
| Echo-Salt Teal | `#5ce6d0` | Resonance energy, Wakeshard edge, Echo Sight |
| Echo-Salt Core | `#c8fff4` | Peak spectral highlights, shrine spirit flames |

### Protagonist — Mara Venn
- **Ash-Blue Travelling Coat**: `#1c2b38` (shadow) → `#2e4456` (mid) → `#486880` (lit) → `#7298b0` (rim)
- **Leather & Metal Harness**: `#2a1d19` → `#4c342b` → `#7a5948` (buckles `#8d99a6`)
- **Skin & Silver-Ash Hair**: `#b9a89d` / `#d9cec4` skin; `#7d8794` → `#b6c0cc` → `#dfe6ed` hair
- **Wakeshard Bell-Blade**: `#4d5a66` → `#8a9ba8` → `#d7e3eb` steel + `#5ce6d0` resonance crack edge
- **Glass Lantern**: `#222933` brass cage, `#ffaa3b` → `#ffe48a` warm flame core (shifts toward `#5ce6d0` during Echo Sight / charged Resonance)

### Regional Palettes
1. **Region 1 — The Quiet Quay**: Stormy coastal slate (`#141b26`, `#222f40`, `#364659`, `#566b82`), salt-rotted driftwood (`#362822`, `#543d32`), verdigris harbor bronze (`#2b544c`, `#467d72`), rain mist (`#8aa0b5`).
2. **Region 2 — The Cinderworks**: Soot-stained iron (`#171317`, `#292125`, `#423539`), oxidized foundry brass (`#694722`, `#9c6d32`, `#cfa050`), molten slag (`#9e2314`, `#e65b19`, `#ffbf3f`), coal embers.
3. **Region 3 — The Pale Orchard**: Foggy alabaster sky (`#2b2e38`, `#4a4f5e`, `#767c8c`), petrified bone bark (`#5f5d66`, `#8c8991`, `#c4c0c7`), bone-white foliage (`#d9d7de`, `#f2f0f5`), blood-thorn briars (`#3b1c26`, `#6e2938`, `#ab3b4c`).
4. **Region 4 — The Sunken Archive**: Abyssal sea-glass (`#0b1824`, `#142c3d`, `#21485e`, `#39718c`), submerged limestone (`#2c4e5e`, `#497687`, `#73a1b0`), preserved gold leaf & ink jars (`#9c7a38`, `#d6b15c`), spectral wisps (`#40baa8`, `#9cf7e8`).
5. **Region 5 — The Hollow Belfry**: Liturgical obsidian (`#14101a`, `#261e2e`, `#3f334a`), tarnished bell-bronze (`#5c4829`, `#8c703c`, `#c9a65b`), resonance fissure violet-rose (`#5c1d3c`, `#9e335e`, `#f06e9b`).

---

## 3. Scale, Proportions & Pixel Density Standards

- **Base Tile**: `16 × 16` px. Standard corridor height: `7–10` tiles (`112–160` px). Standard platform thickness: `1–2` tiles (`16–32` px).
- **Mara Venn**: Drawn in `64 × 64` px animation cells (consistent pivot at bottom-center foot anchor `(32, 58)`), actual standing visual height **`42 px`** (`~2.6` tiles). Head-to-body ratio `~1:4.2` stylized gothic realism (never chibi or stick-figure).
- **Standard Enemies**: `48 × 48` to `80 × 80` px cells (`34–68 px` visual silhouette height).
- **Regional Bosses**: Monumental scale! `128 × 128` to `192 × 160` px cells (`104–152 px` visual height — 2.5× to 3.5× Mara's height!).
- **Strict Uniform Pixel Scale**: All in-world sprites and tiles render at `scale = 1.0` inside the `640 × 360` world space. No mixing 2× upscaled tiles with 1× sprites.

---

## 4. Layering & Depth Stack

| Z-Depth | Layer Name | Scroll Factor | Purpose |
|---|---|---|---|
| `0` | Distant Sky / Celestial Backdrop | `0.05` | Storm clouds, ruined belfry spire on horizon, mist gradient |
| `1` | Architectural Background | `0.22` | Distant cathedrals, coastal cliffs, smelting towers, aqueducts |
| `2` | Midground Silhouettes | `0.48` | Drowned roofs, swinging chains, petrified forest trunks, archive shelves |
| `3` | Back-Wall Tile Layer & Vignettes | `1.00` | Recessed arches, broken windows, murals, unlit interior walls |
| `4` | Gameplay Terrain Tilemap | `1.00` | Collidable stone/iron/wood tiles with top trims & normal maps |
| `5` | World Props, Shrines & NPCs | `1.00` | Lantern Shrines, doors, levers, NPCs, storytelling vignettes |
| `6` | Combat Actors | `1.00` | Bosses, Enemies, Mara Venn, Projectiles |
| `7` | Foreground Trim & Framing | `1.12` | Hanging ropes, foreground broken pillars, overhanging ash leaves |
| `8` | Atmospheric FX & Lights | `1.00` | Rain streaks, embers, mist wisps, PointLight halos, hit sparks |
| `9` | UI / HUD Overlay Layer | High-DPI DOM | Sharp gothic-framed HUD, dialogue boxes, inventory, map, menus |

---

## 5. Animation Standards

- **FPS**: `10–14 FPS` fluid keyframed cycles for actors, with smooth sub-frame anticipation, smear-arc slash frames, and crisp follow-through recovery.
- **Mara Venn Animation Matrix** (every state backed by distinct hand-crafted frames):
  - `idle` (6f breathing + lantern sway), `walk`/`run` (8f stride + coat trail), `jump_up` (3f), `fall` (3f), `land` (3f), `wall_slide` (2f), `dodge` (5f low roll + cloak blur), `cinderstep` (5f ash-spark aerial dash), `tidegrip` (3f anchor swing/zip), `bellfall` (4f inverted plunge + impact), `light_1` (5f horizontal cleave), `light_2` (5f upward return slash), `light_3` (6f spinning finisher), `heavy` (7f windup + overhead slam), `charged` (6f glowing Wakeshard wave), `air_attack` (4f), `down_attack` (4f pogo strike), `parry_stance` (3f braced blade glint), `parry_counter` (5f riposte thrust), `heal` (6f raising flask + chime glow), `hurt` (3f), `death` (8f collapsing lantern extinguishing).
- **UI Typography & Framing**:
  - High-DPI DOM overlay styled in dark oxidized slate (`rgba(12, 14, 20, 0.92)`), double bevelled bronze borders (`#5e4b2c` / `#9c7e48`), ornamental corner filigree via crisp SVG, serif display headings (`Cinzel` / `Georgia` fallback stack — zero external network font dependency so it loads offline instantly!), crisp sans/mono stats, high contrast (`>= 7:1` ivory on obsidian).
