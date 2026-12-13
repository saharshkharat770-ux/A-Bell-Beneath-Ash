# CrazyGames Publishing Guide — A Bell Beneath Ash

Official Documentation: https://docs.crazygames.com/

## Verified Technical Compliance
- **CrazyGames SDK v3**: Loaded in `index.html` (`https://sdk.crazygames.com/crazygames-sdk-v3.js`) and initialized asynchronously via `await window.CrazyGames.SDK.init()` inside `src/crazygames/CrazyGamesAdapter.ts`.
- **Relative Paths**: `vite.config.ts` sets `base: './'`, and all Phaser loader URLs are strictly relative (`assets/...`).
- **Lifecycle Hooks**:
  - `loadingStart()` / `loadingStop()` bracket initial Priority 0/1 preload.
  - `gameplayStart()` fires only upon entering live gameplay (after Title / Prologue / Pause / Shrine / Dialogue).
  - `gameplayStop()` fires on Pause, Shrine, Dialogue, Game Over, Endings, and Return to Title.
- **Platform Mute Priority**: Listens to `SDK.game.settings.muteAudio` and `addSettingsChangeListener`, plus `?muteAudio=true` testing parameter, overriding local unmute toggles.
- **Restricted Controls & Fullscreen**: No custom competing fullscreen button is included; `Escape` is never prevented from exiting browser fullscreen.
- **Monetization & Ads**: Safe `requestAd('midgame' | 'rewarded', ...)` wrapper pauses audio on `adStarted` and resumes on `adFinished`/`adError`, granting rewards strictly on `adFinished`. No external ad networks or external login gates exist.

## Package Generation
Run:
```bash
npm run package:crazygames
```
This builds `dist/` and archives its contents cleanly into `release/a-bell-beneath-ash-crazygames.zip` with `index.html` at the archive root.

*Disclaimer: Review acceptance, Basic Launch evaluation, Full Launch promotion, and ad monetization eligibility are determined solely by CrazyGames during their review process.*
