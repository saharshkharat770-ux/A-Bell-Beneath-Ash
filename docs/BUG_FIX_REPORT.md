# BUG FIX REPORT & AUDIT REGISTER — A Bell Beneath Ash

## 1. Executive Summary
A systematic audit of player kinematics, Arcade Physics room geometry, camera following, input handling, UI modal overlays, boss arena boundaries, NPC animations, and SDK lifecycle uncovered critical root causes behind the three reported issues plus additional hidden defects across movement, physics, and audio allocation.

---

## 2. Critical Bug Root-Cause Analyses & Fixes

### BUG-01 — Boss Arena Entrance Trapping, Off-Map Escape & Camera Delay
- **Reproduced Symptom**: On entering a boss arena (`quay_08_broken_breakwater`) and holding left (`KeyA`) while the encounter was active, Mara walked past the exit threshold (`x = 8..24`) all the way off the world boundary to **`playerX = -20`**, disappearing in dark stone doorway margins behind the left screen edge. Additionally, entering boss arenas from `right`, `up`, or `down` spawns left the camera lerping slowly from `(0, 0)` across up to `1008px`, leaving Mara off-screen on arrival. Boss arenas with `down` exits (`orchard_07_ossuary_bough`, `belfry_06_registrar_throne`) also had an unsealed floor pit during active fights.
- **Root Causes Found**:
  1. `PlayerController`, `EnemyEntity`, and `BossEntity` never enabled `body.setCollideWorldBounds(true)`. Since left/right exits carved holes (`carve(0..2)` / `carve(w-2..w)`) in the perimeter stone tiles, blocked exits let physics walk outside `[0..mapWidth]`.
  2. `GameScene.spawnBoss()` set a logical boolean (`bossArenaLocked = true`) checked only inside `checkExits()`, without placing a visible barrier or physical collider along the inner threshold.
  3. `GameScene.buildCurrentRoom()` called `cameras.main.startFollow(...)` with lerp `0.14` without snapping `cameras.main.centerOn(spawnCoords.x, spawnCoords.y - 18)` first.
  4. `BossEntity` did not clamp X inside safe arena margins (`[48, mapWidthPx - 48]`).
- **Fixes Implemented**:
  - Enabled `setCollideWorldBounds(true)` across `PlayerController`, `EnemyEntity`, and `BossEntity`, and added explicit arena horizontal bounds in [`BossEntity.setArenaBounds`](file:///d:/Files/a-bell-beneath-ash/src/bosses/BossEntity.ts#L50-L53).
  - Implemented [`GameScene.createBossArenaSeals`](file:///d:/Files/a-bell-beneath-ash/src/scenes/GameScene.ts#L868-L910) and `releaseBossArenaSeals()` constructing both visible glowing Resonance Seal barriers and physical static `Phaser.GameObjects.Zone` colliders across `left`, `right`, `down` (sealing chute pits during fights), and `up` exits while `bossArenaLocked` holds, cleanly shattering them upon boss defeat.
  - Snapped camera position immediately with `this.cameras.main.centerOn(spawnCoords.x, spawnCoords.y - 18)` before `fadeIn` in [`GameScene.buildCurrentRoom`](file:///d:/Files/a-bell-beneath-ash/src/scenes/GameScene.ts#L540-L545).

### BUG-02 — Player Keeps Running & Physics Keeps Stepping During Lantern Shrines & Overlays
- **Reproduced Symptom**: Holding `KeyD` while pressing `KeyE` to open a Lantern Shrine stopped `GameScene.update()` from sampling new input, yet Mara physically drifted **`+108 px`** across the room over `650ms` inside `shrine-modal` while continuing `mara_run`. The same motion/enemy leak occurred in NPC dialogue and when clicking HUD Pause/Map/Inventory buttons with the mouse.
- **Root Causes Found**:
  1. `GameScene.triggerInteraction()` and `openOverlayModal()` never called `player.stopMotion()` or reset `kinematics.vx/vy`, leaving the Arcade Physics body moving at `+162` to `+365 px/s`.
  2. `this.physics.world.pause()` was never invoked when opening overlays, so Arcade Physics kept advancing Mara, enemies, bosses, and projectiles during modals.
  3. Clicking HUD buttons (`#btn-hud-map`, `#btn-hud-inv`, `#btn-hud-pause`) directly mutated `UIManager.activeModal` without notifying `GameScene`.
  4. Closing an overlay without clearing keyboard/virtual/gamepad snapshots allowed pre-held movement keys to leak post-exit.
- **Fixes Implemented**:
  - Added [`PlayerStateMachine.ts`](file:///d:/Files/a-bell-beneath-ash/src/player/PlayerStateMachine.ts) with explicit lifecycle states (`Idle`, `Walking`, `Running`, `Jumping`, `Falling`, `Dodging`, `Cinderstep`, `Tidegrip`, `Bellfall`, `Attacking`, `Parrying`, `Healing`, `TakingDamage`, `Interacting`, `InDialogue`, `AtShrine`, `Dead`, `Respawning`, `Paused`).
  - Added `enterPassiveState()` / `exitPassiveState()` in [`PlayerController.ts`](file:///d:/Files/a-bell-beneath-ash/src/player/PlayerController.ts#L298-L320), playing the new bespoke `mara_shrine` kneeling animation during Shrines, zeroing all kinematics/velocity/queued attacks, and forcing clean exit to `Idle`.
  - Centralized `enterOverlayState()` / `exitOverlayState()` in [`GameScene.ts`](file:///d:/Files/a-bell-beneath-ash/src/scenes/GameScene.ts#L229-L250) pausing `physics.world`, clearing all transient keyboard/gamepad/virtual inputs on both entry and exit, and wiring `ui.onPauseGameplay`.

### BUG-03 — Confinement Hazards, Physics Edge Bugs & Focus Leaks
- **Additional Root Causes Audited & Resolved**:
  1. **Grounded Gravity Velocity Accumulation (`PlayerPhysics.ts`)**: `state.vy` previously incremented by `960 * dtSec` on every grounded tick up to `540 px/s`, causing an unnatural max-speed drop the instant Mara walked off a ledge or crossed 1-way edges. Now clamped cleanly to a light `24 px/s` grounded contact bias in [`stepPlayerKinematics`](file:///d:/Files/a-bell-beneath-ash/src/player/PlayerPhysics.ts#L127-L140).
  2. **`Tidegrip` Ceiling/Wall Wedging (`PlayerController.ts`)**: Added `tidegripBlockedMs` check in `stepTidegrip()` aborting cleanly back to `free` if obstructed > `135ms`.
  3. **Moving Platform Crush/Carry (`GameScene.ts`)**: Added `canPlayerOccupy()` collision verification before applying `(dx, dy)` platform carry so ledges never push Mara into solid blocks.
  4. **Locked Shortcut Iron Gates**: Added physical `gateColliders` zones alongside visual grates (`gateOverlays`) so locked chutes (`quay_03`) cannot be dropped into before unlocking.
  5. **Genuine Stuck-Player Detector (`trackStuckPlayerAndSafeSpot`)**: Monitors `body.embedded`, solid terrain tile overlap, and out-of-bounds states, nudging safely to adjacent non-overlapping walkable space or restoring `lastSafeGroundedPos` without resetting progress.
  6. **Focus Loss / Tab Switching / Key Repeat / Ad Pause**: Added `visibilitychange` + `blur` sanitization clearing held inputs & stopping velocity, `e.repeat` guard on action keys, `preventDefault()` on gameplay arrows/Space, and `crazyGames.onAdPauseChange` hooks pausing both audio & simulation during ads.
  7. **Respawn Accuracy**: Respawning after death at an unlocked Shrine now places Mara cleanly beside the Shrine (`shrine.x - 28, shrine.y`) and anchors Echo Husks at verified safe grounded coordinates rather than spikes/mid-air pits.
  8. **Audio Buffer Allocation Leak (`SoundEngine.ts`)**: Replaced per-SFX `createBuffer()` noise allocation with one cached `sharedNoiseBuf`, eliminating GC churn on footsteps/combat.

---

## 3. Development-Only Diagnostic Tools
- Added [`DebugOverlay.ts`](file:///d:/Files/a-bell-beneath-ash/src/debug/DebugOverlay.ts) strictly gated behind `import.meta.env.DEV` (automatically excluded/inactive in production builds), toggled with `F3` during development to inspect player/enemy/boss colliders, exits, boss seals, camera frame, velocity, state, and structured transition logs.

---

## 4. Modified & Added Source Modules
- **Added**: `src/player/PlayerStateMachine.ts`, `src/audio/VoiceData.ts`, `src/audio/VoiceManager.ts`, `src/debug/DebugOverlay.ts`, `src/vite-env.d.ts`, `public/assets/audio/voice_manifest.json`, `tests/unit/state_and_voice.test.ts`, `tests/gameplay/regression_audit.spec.ts`, `docs/AUDIO_GUIDE.md`, `docs/BUG_FIX_REPORT.md`
- **Modified**: `src/core/Types.ts`, `src/core/GameConfig.ts`, `src/save/SaveSystem.ts`, `src/player/PlayerPhysics.ts`, `src/player/PlayerController.ts`, `src/enemies/EnemyEntity.ts`, `src/bosses/BossEntity.ts`, `src/dialogue/NarrativeData.ts`, `src/audio/SoundEngine.ts`, `src/crazygames/CrazyGamesAdapter.ts`, `src/ui/UIManager.ts`, `src/ui/styles.css`, `src/scenes/GameScene.ts`, `tools/art_gen/mara_sprites.py`, `tools/art_gen/props_and_npcs.py`, `tools/play_local.mjs`, `public/assets/characters/mara.*`, `public/assets/characters/npcs.*`, `tests/performance/metrics.spec.ts`, `tests/gameplay/full_playthrough_qa.spec.ts`, `README.md`, `docs/DEVELOPMENT.md`, `docs/PLAYER_GUIDE.md`, `docs/ASSET_CREDITS.md`, `docs/TEST_REPORT.md`
