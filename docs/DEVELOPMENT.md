# DEVELOPMENT ARCHITECTURE — A Bell Beneath Ash

## Technology Stack
- **Engine**: Phaser `4.3.0` (“Arrakis”) pinned in `package.json`
- **Language**: TypeScript `7.0.2` (strict mode enabled)
- **Bundler**: Vite `8.4.2` (`base: './'` relative asset resolution)
- **Rendering**: WebGL primary (`pixelArt: true`, `roundPixels: true`, `640×360` logical resolution with `Scale.FIT` integer/crisp scaling + 2D tangent-space normal maps `*_n.png` + `LightsManager` + Vignette filter) with automatic Canvas fallback
- **Audio**: Web Audio API procedural synthesis (`src/audio/SoundEngine.ts`) + progressive `VoiceManager` (`src/audio/VoiceManager.ts`) & `voice_manifest.json` (`src/audio/VoiceData.ts`)
- **State Machine & Dev Diagnostics**: Explicit `PlayerLifecycleState` FSM (`src/player/PlayerStateMachine.ts`) + dev-only F3 wireframe/telemetry overlay (`src/debug/DebugOverlay.ts`, compiled out of active display in production builds)
- **Persistence**: IndexedDB primary (`a-bell-beneath-ash-db`) + `localStorage` + CrazyGames `SDK.data` fallback (`SaveDataV2`)
- **Level Format**: Tiled JSON v1.10 orthogonal maps (`public/assets/maps/*.json`)
- **Testing**: Vitest (unit/integration) + Playwright (Chrome & Edge E2E, 50x boss/shrine stress regression, visual QA, performance)

## Directory Layout
- `tools/art_gen/` — Deterministic Python/Pillow pixel-art & normal-map generators (`pixel_core.py`, `mara_sprites.py`, `env_and_tiles.py`, `props_and_npcs.py`, `enemies_and_bosses.py`, `build_all.py`)
- `tools/world_gen/` — Tiled JSON generator + BFS Metroidvania reachability verifier (`build_world.py`)
- `public/assets/` — Compiled atlases, normal maps, parallax backgrounds, tilesets, `audio/voice_manifest.json`, and 38 Tiled maps
- `src/core/` — Types, config constants, fixed-timestep parameters, state store & save migration
- `src/audio/` — Web Audio DSP synthesizer, enemy/boss animation-synced vocalizations, progressive voice loader & acting script data
- `src/player/` — Pure kinematic solver (`PlayerPhysics.ts`), explicit lifecycle FSM (`PlayerStateMachine.ts`) + Phaser controller (`PlayerController.ts`)
- `src/debug/` — Development-only debug collider/state overlay (`DebugOverlay.ts`, toggled via `F3` in dev builds)
- `src/combat/` — Centralized attack frames, damage formulas, hitbox rectangles, item/stat computation
- `src/enemies/` & `src/bosses/` — 12 enemy archetypes & 8 multi-phase boss FSMs with synced vocalizations
- `src/scenes/` — `BootScene`, `PreloaderScene` (progressive Priority 0/1 loading), `TitleScene`, `GameScene`
- `src/ui/` — High-DPI dark-fantasy CSS3/HTML5 HUD, non-overlapping synced Subtitles, Map, Inventory, Shrine, Settings (Master/Voice/Music/SFX sliders, Subtitles toggle, QWERTY/AZERTY + remapping), Dialogue, Endings
- `src/crazygames/` — Official CrazyGames SDK v3 adapter with mute, ad-pause, & local fallback

## Phaser 4.3.0 API Notes
- **Filters**: Phaser 4 replaced `preFX`/`postFX` with `filters.internal` / `filters.external`. Camera vignettes are applied via `this.cameras.main.filters.external.addVignette(...)`, strictly guarded by `this.renderer.type === Phaser.WEBGL`.
- **Lighting**: Replaced `setPipeline('Light2D')` with `setLighting(true)` and `this.lights.enable().setAmbientColor(...)`.
- **Tint Fill**: Replaced removed `setTintFill(color)` with `setTint(color).setTintMode(Phaser.TintModes.FILL)`.
- **Camera `roundPixels`**: `startFollow(target, true, ...)` explicitly passes `true` as the second argument so Phaser 4.3 does not reset `camera.roundPixels`.
- **Tilemaps**: `map.createLayer(...)` returns `TilemapLayer | TilemapGPULayer | null` under Phaser 4.3 strict types.

## Rebuilding Assets or Maps
```bash
npm run art:build
npm run world:build
```
