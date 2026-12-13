# CINEMATIC TEST REPORT — A BELL BENEATH ASH

## 1. Execution Summary

All unit, integration, production build, and Chrome + Microsoft Edge browser E2E checks executed cleanly against the final codebase (`dist/` rebuilt cleanly in **558 ms** via `tsc --noEmit && vite build`):

- **Vitest Unit & Integration Suite (`npm test`)**: **7 / 7 suites passed (27 / 27 tests)** in **5.19 s**.
- **Playwright Full Browser QA (`npx playwright test`)**: **26 / 26 tests passed (13 Chrome + 13 Edge)** in **11.3 min**, with zero uncaught page errors or HTTP 404/asset failures.

---

## 2. Cinematic Checklist Verification Matrix

| Scenario Tested | Chrome | Edge | Notes & Evidence |
|---|---|---|---|
| **Fresh Boot -> Automatic `THE LAST TOLL`** (No static menu beforehand) | **PASS** | **PASS** | `cinematics_e2e.spec.ts`: `[data-testid="title-screen"]` count `0`; `cinematic-overlay` enters `opening_last_toll` automatically with subtle letterbox & `LORN VALE` card. |
| **Immediate `SPACE — SKIP` & UI Skip Button** | **PASS** | **PASS** | Pressing `Space` or clicking `[data-testid="btn-cinematic-skip"]` immediately restores gameplay HUD, `paused: false`, `physicsPaused: false`, and displays `A — MOVE LEFT   D — MOVE RIGHT` tutorial prompt. |
| **No Repeat Intro After Progress Saved** | **PASS** | **PASS** | Browser `page.reload()` after skipping/completing opens `TitleScene` (`Continue`, `Story Gallery`) cleanly without re-forcing `opening_last_toll`. |
| **Pause / Resume Mid-Cinematic** | **PASS** | **PASS** | Pressing `P` opens Pause menu while freezing `cinematicElapsed` precisely; clicking `Resume Game` resumes playback from the exact paused timestamp. |
| **Boss Intro Suspends Boss Attacks & Saves Flag** | **PASS** | **PASS** | Entering `quay_08_broken_breakwater` starts `boss_intro_ferryman`; HP stays untouched across intro duration; `BossEntity` receives a 520 ms post-cutscene recovery grace window on completion. |
| **Boss Defeat Sequence & No Repeat On Retry** | **PASS** | **PASS** | Defeating Ferryman triggers `boss_defeat_ferryman` once and saves `cin:boss_defeat_ferryman`; re-entering `cinder_08_kiln_heart` after seeing `boss_intro_brass_widow` does not replay the intro. |
| **All 3 Directed Endings & Animated Credits** | **PASS** | **PASS** | `ending_severance`, `ending_refrain`, and `ending_unstruck` play distinct directed in-engine sequences and lead into `[data-testid="ending-modal"]` and `[data-testid="animated-credits"]` with Post-Script epilogues. |
| **Story Gallery Unlock Gating & Live Replay** | **PASS** | **PASS** | Viewed scenes (`opening_last_toll`) enable `Replay Scene`; unreached late-game scenes stay `Locked`. |
| **Focus Loss & Responsive Viewports** (`907×510`, `1216×684`, `1366×768`, `1920×1080`) | **PASS** | **PASS** | Simulated `blur` mid-cinematic leaves controls locked cleanly until skip/completion; zero layout clipping or console errors across tested viewports. |

---

## 3. Root-Cause Room Transition Bugs Found & Fixed During Cinematic Testing

1. **Deadlock Risk on Rapid Room Re-entry During `fadeIn`**:
   - *Cause*: `GameScene.transitionToRoom()` called `cameras.main.fadeOut(180, ...)` without resetting an active `fadeIn(220, ...)` effect, causing Phaser's `fadeOut` call to be ignored silently (`fadeEffect.isRunning === true`) so `FADE_OUT_COMPLETE` never fired when warping rapidly back into a room.
   - *Fix*: Added `this.cameras.main.resetFX()` prior to `fadeOut` alongside an idempotent `260 ms` fallback restart guard in `src/scenes/GameScene.ts`.
2. **Deadlock Risk in `ensureRoomAssetsLoaded` When Background Preloads Are Active**:
   - *Cause*: `ensureRoomAssetsLoaded()` previously awaited `Phaser.Loader.Events.COMPLETE` even when `needsLoad === false` if background `preloadAdjacentRooms()` happened to be running or resetting during `scene.restart()`.
   - *Fix*: Return immediately when `needsLoad === false` because all required room maps, tilesets, backgrounds, and boss textures are already cached.
3. **Ending Credits Missing Ending Attribution Flag**:
   - *Cause*: Clicking `View Credits` from `ending-modal` called `openModal('credits')` instead of `showEndingCredits(this.activeEnding)`.
   - *Fix*: Updated `#btn-ending-credits` handler in `src/ui/UIManager.ts` to call `this.showEndingCredits(this.activeEnding)`.
4. **Spawn Movement Tutorial Prompt Clipped Right Before `tutorial_zone` X**:
   - *Cause*: `quay_01_washed_shore.json` spawns Mara at `x = 84` while `tutorial_zone` started at `x = 180`, clearing `'movement'` on frame 1 after skipping/finishing `THE LAST TOLL`.
   - *Fix*: Extended the `quay_01_washed_shore` `movement` tutorial rectangle in `GameScene.ts` (`x: 16..420`) and updated `TUTORIAL_PROMPTS.movement` to display `A — MOVE LEFT   D — MOVE RIGHT` right on spawn.

---

## 4. Measured Responsive Startup & Frame Rate Matrix (`metrics.spec.ts`)

| Resolution | DPR | Chrome Boot (ms) | Chrome FPS | Edge Boot (ms) | Edge FPS |
|---|---|---|---|---|---|
| `800×450` | `1.0` | 535 ms | 57 FPS | 417 ms | 57 FPS |
| `907×510` | `1.0` | 518 ms | — | 456 ms | — |
| `1080×607` | `1.25` | 433 ms | — | 423 ms | — |
| `1216×684` | `1.25` | 487 ms | 56 FPS | 470 ms | 57 FPS |
| `1366×768` | `1.5` | 484 ms | 57 FPS | 497 ms | 57 FPS |
| `1536×864` | `1.5` | 463 ms | — | 463 ms | — |
| `1920×1080` | `2.0` | 477 ms | 57 FPS | 479 ms | 58 FPS |
| `2560×1440` | `2.0` | 490 ms | 55 FPS | 509 ms | 55 FPS |
