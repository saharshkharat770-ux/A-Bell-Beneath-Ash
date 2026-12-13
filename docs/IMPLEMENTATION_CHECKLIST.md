# Implementation Checklist — A Bell Beneath Ash

Updated honestly as phases complete.

## Phase 1–3: Foundation, Movement & Combat
- [x] Project scaffold (`package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`)
- [x] Phaser 4.3.0 boot, `640×360` pixel-art WebGL/Canvas setup, `Scale.FIT` centering
- [x] Fixed-timestep player controller (walk, run, variable jump, coyote time, jump buffer, double jump, wall slide/jump, one-way platforms, moving platforms)
- [x] Combat engine (3-hit light combo, heavy, charged wave, aerial/down pogo, dodge roll + perfect dodge, parry + riposte, Resonance, hitboxes, hitstop)

## Phase 4–6: Original Artwork & Vertical Slice (Quiet Quay) — Visual Gate
- [x] Art generation pipeline (`tools/art_gen/`) producing crisp PNG atlases + normal maps (`*_n.png`)
- [x] Mara Venn full animated sprite atlas
- [x] Quiet Quay tileset + 5-layer parallax + storytelling vignettes
- [x] 3 Quiet Quay enemies + Boss 1: The Drowned Ferryman (animated phases)
- [x] 8 Quiet Quay rooms (Tiled JSON), Lantern House hub, Iven/Orla/Nym dialogue, interactive tutorial
- [x] Web Audio SFX + Quiet Quay & Boss 1 original music + IndexedDB save + Gothic HUD/Menus
- [x] **VISUAL PRODUCTION GATE**: Chrome screenshot capture + visual inspection + defect fixes applied

## Phase 7–10: Full Campaign, Progression, Audio & Polish
- [x] Remaining 4 regions (30 additional Tiled JSON rooms = 38 total)
- [x] Remaining enemy archetypes (12 total) + 5 regional bosses + 2 optional bosses + Final Listener
- [x] All 4 abilities (Cinderstep, Tidegrip, Echo Sight, Bellfall) + automated world reachability tests
- [x] Full inventory, equipment slots, skill upgrades, NPC questlines (Iven, Orla, Nym, Ash Child), 3 endings
- [x] Full regional & boss Web Audio soundtrack + full UI screens (Map, Inventory, Shrine Upgrades/Fast Travel, Settings w/ remapping & AZERTY/QWERTY, Credits, Endings)

## Phase 11–12: CrazyGames, Optimization, QA & Packaging
- [x] CrazyGames SDK v3 adapter (`init`, `loadingStart`/`Stop`, `gameplayStart`/`Stop`, `muteAudio`, `data`, `ad`)
- [x] Progressive loading (Priority 0–1 upfront, regional/boss lazy preload), bundle & initial download optimization (`3.86 MB`, `108` files)
- [x] Vitest unit & integration test suite executed (18/18 passed)
- [x] Playwright real browser QA (Chrome + Edge, 8 resolutions, 4 DPRs, saves, combat, SDK mock, all 3 endings, 22 screenshots)
- [x] Production build + CrazyGames ZIP + complete documentation (`START_HERE.md`, `PLAYER_GUIDE.md`, `DEVELOPMENT.md`, `CRAZYGAMES_PUBLISHING.md`, `TEST_REPORT.md`, `README.md`)
