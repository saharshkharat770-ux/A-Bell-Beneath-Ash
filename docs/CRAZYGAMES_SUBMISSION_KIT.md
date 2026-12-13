# CrazyGames Developer Portal Submission Kit — A Bell Beneath Ash

> **Important Account Notice**: CrazyGames does **not** offer a public CLI or unauthenticated upload API. You must sign in directly at **[developer.crazygames.com](https://developer.crazygames.com/)** using your developer account (`saharshkharat770@gmail.com`) and upload the prepared files below.

---

## 1. Ready-to-Upload Files

- **Game Build Archive (`index.html` at ZIP root, `1.85 MB`, `106` files, classic non-CORS single bundle):**
  `d:\Files\a-bell-beneath-ash\release\a-bell-beneath-ash-crazygames.zip`
- **Landscape Cover (`1920 × 1080`, 16:9 sRGB PNG, title-only):**
  `d:\Files\a-bell-beneath-ash\release\store-assets\cover_landscape_1920x1080.png`
- **Portrait Cover (`800 × 1200`, 2:3 sRGB PNG, title-only):**
  `d:\Files\a-bell-beneath-ash\release\store-assets\cover_portrait_800x1200.png`
- **Square Cover (`800 × 800`, 1:1 sRGB PNG, title-only):**
  `d:\Files\a-bell-beneath-ash\release\store-assets\cover_square_800x800.png`
- **In-Game QA Screenshots Available for Store Gallery (if optional slots appear):**
  `d:\Files\a-bell-beneath-ash\test-results\screenshots\*.png` (23 screenshots verified at zero console errors).

---

## 2. Store Listing Metadata (Copy-Paste Ready)

- **Game Title:** `A Bell Beneath Ash`
- **Developer Contact Email:** `saharshkharat770@gmail.com`
- **Primary Category:** `Action`
- **Recommended Tags:** `Metroidvania`, `Platformer`, `Dark Fantasy`, `Pixel Art`, `Sword`, `Boss Fight`, `Story Driven`, `Single Player`, `2D`
- **Short Description (under 150 chars):**
  `Explore a drowned dark-fantasy kingdom, master parries and traversal abilities, duel towering guardians, and uncover Lorn Vale's lost bell secret.`
- **Full Description:**
  > Awaken beside a ruined boat in rain-swept **Lorn Vale** as **Mara Venn**, a former apprentice bellwright carrying the cracked ceremonial blade **Wakeshard** and a memory-lit lantern.
  >
  > Journey seamlessly from the opening cinematic (*The Last Toll*) across **5 interconnected regions** and **38 hand-crafted chambers**:
  > - **Precision 2D Action Combat**: 3-hit light combos, directional strikes, charged resonance waves, responsive dash invulnerability, and timed bell-clang parries with riposte windows.
  > - **4 Metroidvania Traversal Abilities**: Unlock *Cinderstep* (air-dash), *Tidegrip* (grapple hook), *Echo Sight* (hidden pathways), and *Bellfall* (seismic downward dive).
  > - **Directed Cinematics & Living World**: 37 real-time in-engine story cutscenes, character voice acting profiles with synchronized subtitles, 8 boss guardians, 4 multi-stage NPC questlines, and **3 distinct story endings**.
  > - **Local & Cloud Save Safe**: Automatic IndexedDB / CrazyGames Data saving with Lantern Shrine checkpoints and fast travel.

- **Controls Summary (Portal "How to Play / Controls" Box):**
  - `A / D` or `Left / Right Arrow`: Move
  - `Space`: Jump / Double Jump (also skips cutscenes)
  - `J`: Light Combo Attack
  - `K`: Heavy Attack / Hold to Charge / `S + K` mid-air for Bellfall
  - `Shift`: Dodge Roll / Cinderstep
  - `F`: Timed Parry
  - `E`: Interact / Examine / Rest at Lantern Shrine / Tidegrip Grapple
  - `Q`: Drink Lantern Flask
  - `1 / 2 / 3`: Direct Ability Keys (`Cinderstep`, `Tidegrip`, `Echo Sight`)
  - `M` / `I` / `P`: World Map / Inventory & Relics / Pause Menu
  - *Gamepad supported automatically; optional touch controls included for mobile viewports.*

---

## 3. Verified CrazyGames SDK v3 & Technical Compliance Checklist

- [x] Loads `https://sdk.crazygames.com/crazygames-sdk-v3.js` cleanly with offline/sandbox graceful fallback (`src/crazygames/CrazyGamesAdapter.ts`).
- [x] Fires `SDK.game.loadingStart()` / `loadingStop()`, and activates `gameplayStart()` only after gameplay control begins (`gameplayStop()` during opening/boss/ending cutscenes, pause menus, shrines, and dialogues).
- [x] Honors `SDK.game.settings.muteAudio`, `addSettingsChangeListener`, and `?muteAudio=true` over internal unmute settings.
- [x] Pauses Web Audio context and gameplay cleanly during ad callbacks (`adStarted` -> pause, `adFinished` / `adError` -> resume).
- [x] Relative asset base (`vite.config.ts` `base: './'`), classic non-`crossorigin` IIFE bundle (`format: 'iife'`) for iframe compatibility, no external logins, `1.85 MB` archive (`106` files, root `index.html` with POSIX `/` entries).

---

## 4. Exact Portal Submission Steps

1. Open **[https://developer.crazygames.com/](https://developer.crazygames.com/)** and sign in as **`saharshkharat770@gmail.com`**.
2. Click **Add a game** -> enter **Title**: `A Bell Beneath Ash`.
3. Under **Game Files / Upload**: drag and drop `d:\Files\a-bell-beneath-ash\release\a-bell-beneath-ash-crazygames.zip`.
4. Test inside CrazyGames **QA Tool / Preview Mode** right in the portal (verifying `loadingStop` -> `gameplayStart` -> mute toggle!).
5. Under **Appearance / Store Assets**: upload the 3 PNGs from `d:\Files\a-bell-beneath-ash\release\store-assets\` (`cover_landscape_1920x1080.png`, `cover_portrait_800x1200.png`, `cover_square_800x800.png`). *(Optional: if you record a silent <20s 1080p MP4 gameplay clip via OBS/Xbox Game Bar, attach it under Preview Video).*
6. Paste the metadata & controls from Section 2, complete the brief age-rating & feature checkboxes (Fantasy Violence / No external login / Single-player), and click **Submit for Review**.
