# CINEMATIC DESIGN — A BELL BENEATH ASH

## 1. Visual Language & Direction Philosophy

- **Original Pixel-Art Unity**: Every cutscene renders in real time inside **Phaser 4.3.0** using the exact sprites (`mara`, `npcs`, `props`, `boss_*`), tilesets, parallax layers (`bg_*`), WebGL normal maps, point lights, and particle systems (`vfx`) used during active gameplay. No static slideshows or mismatched video overlays are introduced.
- **No Title Screen Barrier on First Launch**: Per CrazyGames first-frame retention guidelines and cinematic direction requirements, fresh launches (`!SaveSystem.hasExistingSave()`) skip static menus and launch directly into **THE LAST TOLL (`opening_last_toll`)** in `quay_01_washed_shore`. Returning players with saved progress resume from `TitleScene` (`Continue`, `New Game`, `Story Gallery`, `Controls`, `Settings`, `Credits`).
- **Subtle Framing Without Obstruction**:
  - Gentle `clamp(20px, 7.2vh, 42px)` top and bottom letterboxing frames cinematics without hiding foreground characters or clipping gameplay geometry across `800×450`, `907×510`, `1216×684`, `1366×768`, `1920×1080`, and `2560×1440`.
  - Subtitles always render cleanly above the lower letterbox bar with high-contrast charcoal backing and speaker/emotion attribution.
  - Non-intrusive `SPACE — SKIP` pill (`[data-testid="btn-cinematic-skip"]`) allows instant skip on `Space` press or mouse/touch click.

---

## 2. Cinematic Engine Architecture (`src/cinematics/`)

- **[`CinematicTypes.ts`](../src/cinematics/CinematicTypes.ts)**: Strongly typed schema defining `CinematicSceneDef`, `CinematicShot`, `CameraComposition` (`wide`, `establishing`, `medium`, `closeup`, `extreme_closeup`, `low_angle`, `high_angle`, `tracking`, `over_shoulder`, `silhouette`, `gameplay_settle`), `CinematicFoleyKind`, and `CinematicVisualFx`.
- **[`CinematicData.ts`](../src/cinematics/CinematicData.ts)**: Catalog of all **37 directed scenes** across 5 regions, 5 character spotlights, 8 unique boss introductions, 8 boss defeats, and 3 endings, plus `getStoryGalleryScenes()`.
- **[`CinematicDirector.ts`](../src/cinematics/CinematicDirector.ts)**:
  - **Time-synchronized director loop** driven by Phaser's frame `deltaMs` (pauses smoothly if the player opens Pause `[P]` or switches browser tabs).
  - **Atomic state lock**: On `play()`, invokes `enterCinematicOverlay()` (`InDialogue` passive mode, zero residual velocity, input queue cleared, `physics.world.pause()`, `crazyGames.gameplayStop()`, `boss.setCinematicPaused(true)`).
  - **Atomic exit/skip restoration**: On natural finish or immediate `skip()`, cancels all active tweens, destroys temporary FX/lights, resets camera zoom (`1.0`), rebinds `cameras.main.startFollow(player.sprite, true, 0.14, 0.12)` with `(0, -18)` offset, releases boss with a **520 ms post-cutscene grace window**, records persistent `storyFlags`, calls `crazyGames.gameplayStart()`, and restores player input cleanly.

---

## 3. Complete Scene Directory & Storyboards (37 Scenes)

### Opening Film — `opening_last_toll` (**THE LAST TOLL**, 27.5s, Quiet Quay)

| Time | Shot Label | Composition | Camera / Motion | Action & Visual FX | Audio / Voice |
|---|---|---|---|---|---|
| 0.0–5.2s | Shot 1 — The Kingdom | `wide` | Pan `+170px, -12px`, zoom `0.96 -> 1.04` | Sweeps rain-drenched Quiet Quay toward distant tower silhouette (`LORN VALE` card) | Silence + waves + wind gust + low mechanical hum (`mech_hum`) |
| 5.2–9.4s | Shot 2 — The Bell | `low_angle` | Focus `bell_crest`, zoom `1.08 -> 1.24`, shake `0.011` | `first_bell_monument` swings slightly; acoustic shockwave rings, birds scatter (`silent_birds`), ash falls, water ripples, cottage windows flash briefly | Multi-partial bronze `playFirstBellToll('ominous')` |
| 9.4–14.4s | Shot 3 — The Memory | `medium` | Pan `+16px` on `player`, zoom `1.08 -> 1.28` | Mara slumped beside ruined boat (`mara_hurt_1`); teal lantern pulses; warm golden doorway memory reflection fades inside glass (`memory_warm_room`) | `open_toll_hear_me`: *"Can you still hear me?"* + surf |
| 14.4–17.6s | Shot 4 — The Awakening | `extreme_closeup` | Zoom `1.38 -> 1.56` | Mara wakes and kneels beside lantern (`mara_shrine`) gazing toward tower (`lantern_pulse`) | `open_01_lantern`: *"The bell has forgotten its master."* |
| 17.6–20.2s | Shot 4b — Recognition | `closeup` | Zoom `1.48 -> 1.42` | Mara raises chin (`mara_look`) toward distant spire | `open_toll_elian_q`: *"Elian?"* followed by stillness |
| 20.2–24.7s | Shot 5 — The Name | `closeup` | Focus `ledger`, zoom `1.44 -> 1.62` | Rain strikes mud-stained ledger; un-scraped `ELIAN` entry illuminates (`ledger_glow_name`) | `paper_rustle` + `open_toll_remember`: *"I remember you."* |
| 24.7–27.5s | Shot 6 — The Journey Begins | `gameplay_settle` | Zoom `1.32 -> 1.0` back to Mara | Mara stands with Wakeshard & lantern steady (`mara_idle`); transitions seamlessly into control with **`A — MOVE LEFT   D — MOVE RIGHT`** | `quay` theme fades in smoothly; `crazyGames.gameplayStart()` |

### Campaign Regional, Character & Boss Scenes

- **Quiet Quay**: `story_first_whisper` (4.6s, `quay_02_drowned_lane`), `story_empty_house` (5.2s, `quay_03_lantern_house`), `story_drowned_procession` (5.4s, `quay_06_procession_pier`), plus 4 non-blocking ambient environmental micro-events (shutter snap, exterior oil lantern snuff, silent bell rope sway, doorway silhouette fade).
- **Cinderworks**: `story_furnace_door` (5.0s, `cinder_01_slag_gate`), `story_old_mechanism` (5.2s, `cinder_02_smelting_nave`).
- **Pale Orchard**: `story_white_trees` (5.0s, `orchard_01_ash_threshold`), `story_names_beneath` (5.0s, `orchard_03_buried_cottages`).
- **Sunken Archive**: `story_beneath_water` (5.0s, `archive_01_drowned_stair`), `story_memory_chambers` (5.2s, `archive_03_forgotten_gallery`).
- **Hollow Belfry**: `story_silent_kingdom` (5.4s, `belfry_01_basilica_steps`), `story_keepers_record` (5.2s, `belfry_04_keeper_vestry`), `story_first_bell_opens` (5.0s, `belfry_05_nave_of_hours`).
- **Character Cinematics**: `char_iven_confession` (5.6s), `char_orla_locket` (5.2s), `char_ash_orchard` (5.2s), `char_nym_chart` (5.2s), `char_elians_reflection` (6.4s).
- **All 8 Unique Boss Introductions & 8 Unique Defeats**:
  - `boss_intro_ferryman` / `boss_defeat_ferryman` (`quay_08_broken_breakwater`)
  - `boss_intro_brass_widow` / `boss_defeat_brass_widow` (`cinder_08_kiln_heart`)
  - `boss_intro_thorn_shepherd` / `boss_defeat_thorn_shepherd` (`orchard_07_ossuary_bough`)
  - `boss_intro_hollow_penitent` / `boss_defeat_hollow_penitent` (`orchard_06_thorn_sanctum`)
  - `boss_intro_pale_archivist` / `boss_defeat_pale_archivist` (`archive_07_rotunda_of_names`)
  - `boss_intro_unnamed_chorister` / `boss_defeat_unnamed_chorister` (`archive_05_echo_cistern`)
  - `boss_intro_registrar` / `boss_defeat_registrar` (`belfry_06_registrar_throne`)
  - `boss_intro_first_listener` / `boss_defeat_first_listener` (`belfry_07_buried_bell_heart`)
- **Three Distinct Ending Cinematics + Animated Scrolling Credits**:
  - `ending_severance` (11.5s — bell shatter shockwave, `end_severance_elian` farewell, storm-breaking sunrise rays, Severance post-script).
  - `ending_refrain` (11.0s — bell mechanism gently bound, Mara's name fading on ledger margin, serene toll, Refrain post-script).
  - `ending_unstruck` (12.0s — Counter-Melody triple resonance, luminous salt-moths ascending skyward, warm golden Elian farewell, dawn shoreline horizon, Unstruck Hour post-script).
