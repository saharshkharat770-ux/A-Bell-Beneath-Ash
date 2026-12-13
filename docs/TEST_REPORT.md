# TEST & QUALITY ASSURANCE REPORT — A Bell Beneath Ash

## 1. Automated Unit & Integration Suite (`npm test` / Vitest 5.1.2)
Executed after final gameplay, audio, and build edits (`6` files, **`23/23` PASS**):
- [tests/unit/combat.test.ts](file:///d:/Files/a-bell-beneath-ash/tests/unit/combat.test.ts) (`4` tests PASS): 3-hit combo progression, heavy shield-break, parry/counter window scaling, item/upgrade modifier aggregation.
- [tests/unit/physics.test.ts](file:///d:/Files/a-bell-beneath-ash/tests/unit/physics.test.ts) (`6` tests PASS): Coyote time, jump input buffering, variable jump height, double jump & wall jump, zero-velocity death lock, fixed-timestep `60Hz` / `120Hz` / `144Hz` deterministic simulation distance equivalence.
- [tests/unit/state_and_voice.test.ts](file:///d:/Files/a-bell-beneath-ash/tests/unit/state_and_voice.test.ts) (`4` tests PASS): `PlayerStateMachine` transition integrity (`AtShrine`/`InDialogue`/`Paused` → `Idle` only, blocked run/combat leaks), unique profiles for all 8 named characters + narrator, pronunciation guide completeness, `VOICE_LINES` ↔ `public/assets/audio/voice_manifest.json` parity (`70` lines), dynamic NPC dialogue progression across revisits/boss kills/quest turn-ins, `voiceVolume` + `subtitlesEnabled` default settings.
- [tests/unit/save.test.ts](file:///d:/Files/a-bell-beneath-ash/tests/unit/save.test.ts) (`4` tests PASS): Save schema v2 validation, corruption clamped recovery, settings merge preservation.
- [tests/unit/progression.test.ts](file:///d:/Files/a-bell-beneath-ash/tests/unit/progression.test.ts) (`4` tests PASS): Ability gate checks, shrine rest/fast-travel state, death husk drop/reclaim, True Ending prerequisites.
- [tests/integration/world_graph.test.ts](file:///d:/Files/a-bell-beneath-ash/tests/integration/world_graph.test.ts) (`1` test PASS): Full BFS traversal verification of all `38` rooms, bidirectional exits, ability gates, shrine distribution, and endgame reachability.

---

## 2. Automated Browser E2E, Stress & Visual QA (`npx playwright test --reporter=list`)
Executed across **Google Chrome** and **Microsoft Edge** against production build `dist/` served via Vite Preview (`20/20` PASS in `10.0m`, zero console errors, zero uncaught page errors, zero 404 network failures):

### Chrome (`10/10` PASS) & Edge (`10/10` PASS)
1. [visual_qa.spec.ts](file:///d:/Files/a-bell-beneath-ash/tests/browser/visual_qa.spec.ts) (`Chrome 31.7s` / `Edge 31.0s` PASS): Captures `22` QA screenshots across Title, Prologue, all 5 regions, Combat, Parry, Dodge, Dialogue, Inventory, Map, all major Boss encounters, and all 3 Endings with zero errors.
2. [campaign.spec.ts](file:///d:/Files/a-bell-beneath-ash/tests/gameplay/campaign.spec.ts) (`Chrome 7.5s` / `Edge 7.6s` PASS): Traversal, input, Shrine save & hard browser refresh persistence.
3. [combat_and_sdk.spec.ts](file:///d:/Files/a-bell-beneath-ash/tests/gameplay/combat_and_sdk.spec.ts) (`Chrome 6.0s` / `Edge 6.8s` PASS): Boss melee hit registration, Resonance gain, CrazyGames SDK lifecycle (`init`, `loadingStart`, `loadingStop`, `gameplayStart`, `gameplayStop`), Settings & Controls UI flows.
4. [full_playthrough_qa.spec.ts](file:///d:/Files/a-bell-beneath-ash/tests/gameplay/full_playthrough_qa.spec.ts) (`Chrome 48.2s + 1.2m + 55.7s` / `Edge 46.0s + 1.3m + 54.9s` PASS):
   - Live key rebinding & AZERTY/QWERTY presets
   - Real tilemap traversal, vertical single-jump climbs, charged Resonance waves
   - Defeating Boss 1 (*The Drowned Ferryman*) cleanly in live combat -> Cinderstep unlock & Tidegrip anchor zip
   - Death -> Shrine respawn -> Echo Husk recovery -> Echo Sight spectral bridge -> Bellfall floor shatter & plunge from `cinder_05` into `cinder_07` -> Belfry lever & True Ending unlock
5. [regression_audit.spec.ts](file:///d:/Files/a-bell-beneath-ash/tests/gameplay/regression_audit.spec.ts) (`Chrome 20.4s + 31.3s + 7.0s` / `Edge 21.0s + 30.1s + 7.2s` PASS):
   - **All 8 Boss Arenas Verified**: Entrance Resonance Seals active (`sealCount > 0`), Mara framed inside camera viewport on frame 1 (`cameraScrollX <= playerX <= cameraScrollX + 640`), doorway push resistance (`34 <= playerX <= mapWidthPx - 38`)
   - **50 Repeated Boss Arena Entry/Exit Crossings** (`quay_07` ↔ `quay_08`) with walk, jump, attack, and dodge inputs (`0` unexpected stuck recoveries)
   - **50 Repeated Lantern Shrine Enter/Exit Cycles** while sprinting & dashing (`paused === true`, `physicsPaused === true`, `vx === 0`, `bodyVx === 0`, `lifecycleState === 'AtShrine'`, `anim === 'mara_shrine'`, `0 px` position drift while key held; zero motion leak upon leaving Shrine)
   - Focus-loss (`blur`) velocity/input wipe, Voice Volume slider + Subtitles toggle persistence, 5-region & moving-platform confinement sweeps (`voiceCachedBuffers <= 24`, `recoveryCount === 0`)
6. [metrics.spec.ts](file:///d:/Files/a-bell-beneath-ash/tests/performance/metrics.spec.ts) (`Chrome 12.8s` / `Edge 13.8s` PASS):
   - Measured in Chrome/Edge WebGL (`--use-gl=angle --use-angle=swiftshader-webgl`):
     - **800×450 (DPR 1)**: Chrome `387ms` boot / `57 FPS`; Edge `370ms` boot / `57 FPS`
     - **907×510 (DPR 1)**: Chrome `359ms` boot; Edge `323ms` boot (canvas responsive bounds checked)
     - **1080×607 (DPR 1.25)**: Chrome `325ms` boot; Edge `376ms` boot (canvas responsive bounds checked)
     - **1216×684 (DPR 1.25)**: Chrome `325ms` boot / `57 FPS`; Edge `371ms` boot / `57 FPS`
     - **1366×768 (DPR 1.5)**: Chrome `337ms` boot / `57 FPS`; Edge `385ms` boot / `57 FPS`
     - **1536×864 (DPR 1.5)**: Chrome `395ms` boot; Edge `348ms` boot (canvas responsive bounds checked)
     - **1920×1080 (DPR 2)**: Chrome `347ms` boot / `57 FPS`; Edge `402ms` boot / `57 FPS`
     - **2560×1440 (DPR 2)**: Chrome `332ms` boot / `55 FPS`; Edge `364ms` boot / `54 FPS`

---

## 3. Final Acceptance Checklist

| Feature | Status | Notes & Evidence |
|---|---|---|
| Mara's voice (system & script) | PARTIAL | Profile, script, cooldown barks, non-TTS acoustic motif & progressive `.ogg` playback **PASS**; external studio/AI `.ogg` voice recordings pending (`audioReady: false`, documented in `AUDIO_GUIDE.md`) |
| Iven's voice (system & script) | PARTIAL | Profile, script, animation talk/react states & cue playback **PASS**; `.ogg` recordings pending external production |
| Orla's voice (system & script) | PARTIAL | Profile, script, animation talk/react states & cue playback **PASS**; `.ogg` recordings pending external production |
| Nym's voice (system & script) | PARTIAL | Profile, script, animation talk/react states & cue playback **PASS**; `.ogg` recordings pending external production |
| Ash Child's voice (system & script) | PARTIAL | Profile, script, animation talk/react states & cue playback **PASS**; `.ogg` recordings pending external production |
| Elian's voice (system & script) | PARTIAL | Profile, script, reverberant echo direction & cue playback **PASS**; `.ogg` recordings pending external production |
| Registrar's voice (system & script) | PARTIAL | Profile, script, boss intro/phase2/defeat dialogue & cue playback **PASS**; `.ogg` recordings pending external production |
| First Listener's voice (system & script) | PARTIAL | Profile, layered chordal cue & script **PASS**; `.ogg` recordings pending external production |
| Boss vocalizations | PASS | Original Web Audio formant & bell-chord vocalizations synchronized to `intro`, `telegraph`, `attack`, `hurt`, `phase2`, `death` |
| Enemy sounds | PASS | Archetype-specific formant & step vocalizations synchronized to `idle`, `aggro`, `telegraph`, `attack`, `hurt`, `death` |
| Subtitles | PASS | Synchronized speaker/tone/text overlay with independent Settings toggle & scaling, zero overlap (`19_first_listener.png`, `regression_audit.spec.ts`) |
| Shrine interaction | PASS | Zeroes kinematics/velocity, pauses `physics.world`, enters `AtShrine` + `mara_shrine` animation; `50/50` Chrome & Edge stress cycles at `0px` drift |
| Boss arena | PASS | Visible + physical Resonance Seals lock doorways/chutes; frame-1 camera centering; `50/50` entry/exit cycles & all 8 arenas verified |
| Room transitions | PASS | Instant camera center snap, fixed `spawn_up` / `exit_down` body hitboxes (`Bellfall` plunge `cinder_05 → cinder_07`), async load generation sequence guard |
| Collision system | PASS | World-bound clamping enabled, `Tidegrip` wall-abort guard, `MovingPlatform` collision-checked carry, locked shortcut gate colliders, genuine stuck recovery |
| Input system | PASS | `e.repeat` guard, `visibilitychange` + `blur` cleanup, transient input reset on every overlay open/close |
| Camera | PASS | Instant spawn framing (`centerOn`) prevents right/vertical room entry off-screen drift |
| Animations | PASS | Explicit FSM alignment + bespoke `mara_shrine`, `mara_look`, and NPC `react`/`talk` atlas frames verified |
| Combat | PASS | Combo/heavy/charge/parry/counter/pogo/Bellfall verified in live Playwright Boss 1 defeat & `combat.test.ts` |
| Boss phases | PASS | Phase 2 transitions, HUD sync, vocal surges, and defeat unlock verified |
| Save system | PASS | IndexedDB + localStorage + CrazyGames mirror migration & hard-reload persistence verified |
| Audio mute & ad pause | PASS | Master/Voice/Music/SFX sliders, CrazyGames `muteAudio` listener, and `adStarted`/`adFinished` pause hooks verified |
| Extended gameplay (30 min human soak) | NOT TESTED | Covered via automated ~10-minute Chrome+Edge stress tests & bounded LRU/shared noise buffer checks; continuous 30-min manual PC soak left for human playtest via `Play_A_Bell_Beneath_Ash.bat` |
| Performance & DPR matrix | PASS | Measured across `800×450`..`2560×1440` (`DPR 1..2`); high-refresh physics invariance (`60/120/144Hz`) verified in Vitest (`165Hz` browser monitor hardware NOT TESTED) |
| CrazyGames compatibility | PASS | SDK v3 init, loading, gameplayStart/Stop, happytime, mute priority, ad pause, & `1.83 MB` ZIP package (`109` files) verified |
