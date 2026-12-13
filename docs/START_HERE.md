# START HERE — Complete Developer & Setup Guide

Welcome! This guide walks you step-by-step from a fresh Windows/macOS/Linux computer to running, modifying, testing, uploading to GitHub, and packaging **A Bell Beneath Ash** for CrazyGames—even if you have never built an HTML5 game before.

---

## Step 1 — Install Required Software

Install the following free tools:

1. **Node.js LTS** (includes `npm`): https://nodejs.org/
2. **Visual Studio Code**: https://code.visualstudio.com/
3. **Git**: https://git-scm.com/downloads
4. **Google Chrome** (primary target browser): https://www.google.com/chrome/

Open a terminal (PowerShell on Windows, Terminal on macOS/Linux) and verify your tools:

```bash
node -v
npm -v
git --version
```

*(Optional, only needed if you regenerate art or Tiled JSON maps from `tools/`)*: Python 3.10+ with `pillow`.

---

## Step 2 — Open the Project

1. If you downloaded a ZIP of the repository, extract it to a clean folder (for example `D:\Projects\a-bell-beneath-ash`).
2. Open **Visual Studio Code**, click **File → Open Folder...**, and select the `a-bell-beneath-ash` folder.
3. Verify `package.json`, `index.html`, `src/`, and `public/` appear at the root of the Explorer sidebar.

---

## Step 3 — Install Project Dependencies

Open VS Code's integrated terminal (**Terminal → New Terminal**) and run:

```bash
npm install
```

This installs Phaser 4.3.0, TypeScript, Vite, Vitest, and Playwright locally inside `node_modules/`.

---

## Step 4 — Play Immediately on Your PC (1-Click or CLI)

### Option A — 1-Click PC Playtest Launcher (Windows Explorer)

Double-click **`Play_A_Bell_Beneath_Ash.bat`** in the project root (`d:\Files\a-bell-beneath-ash\`). It automatically verifies/builds `dist/`, starts a clean local HTTP server on `127.0.0.1` (default port `4173`, with automatic fallback if busy), and opens the full playable game straight in your browser.

Or run from a terminal:

```bash
npm run play
```

*(Pass `-- --rebuild` to force a fresh TypeScript check + production build before opening the browser.)*

### Option B — Live Development Server (Hot Reload)

If you are editing code and want instant live reload:

```bash
npm run dev
```

Vite will print a local URL: **`http://127.0.0.1:5173`** (or `http://localhost:5173`). Open that address in Google Chrome to play immediately.

---

## Step 5 — Learn the Controls

| Key (QWERTY) | Key (AZERTY) | Action |
|---|---|---|
| `A` / `D` or `←` / `→` | `Q` / `D` or `←` / `→` | Move Left / Right |
| `W` / `S` or `↑` / `↓` | `Z` / `S` or `↑` / `↓` | Aim / Drop Through Platforms (`S` + `Space`) |
| `Space` | `Space` | Jump / Double Jump (hold for higher leap) |
| `J` | `J` | Light Attack (3-hit combo, aerial slash, `S` + `J` downward pogo) |
| `K` | `K` | Heavy Attack (hold briefly for Charged Resonance Wave; `S` + `K` in air for Bellfall) |
| `Shift` | `Shift` | Dodge Roll (ground) / Cinderstep Air Dash (air) |
| `F` | `F` | Parry Stance (deflect strikes & unlock Counter-Strike) |
| `E` | `E` | Interact (Shrines, NPCs, Ledger, Items, Tidegrip Anchors) |
| `Q` | `A` | Drink Lantern Flask (Heal) |
| `1` / `2` / `3` | `1` / `2` / `3` | Direct Cinderstep / Tidegrip / Echo Sight |
| `M` / `I` / `P` | `M` / `I` / `P` | World Map / Inventory & Relics / Pause |

Controls are remappable in **Controls**, and Xbox/standard gamepads are automatically supported.

---

## Step 6 — Build for Production

Compile TypeScript and generate the optimized production bundle:

```bash
npm run build
```

This checks all TypeScript types (`tsc --noEmit`) and outputs the deployable HTML5 build inside the **`dist/`** folder.

---

## Step 7 — Test the Production Build Locally

Preview the exact `dist/` production bundle locally:

```bash
npm run preview
```

Open **`http://127.0.0.1:4173`** in Google Chrome and Microsoft Edge to confirm audio, saving, lighting, and gameplay work cleanly.

---

## Step 8 — Upload to GitHub

1. Create a new empty repository on https://github.com (e.g. `a-bell-beneath-ash`).
2. Verify `.gitignore` excludes `node_modules/`, `dist/`, `release/`, and `test-results/`.
3. Initialize, commit, and push:

```bash
git init
git add .
git commit -m "Initial release of A Bell Beneath Ash"
git branch -M main
git remote add origin https://github.com/<your-username>/a-bell-beneath-ash.git
git push -u origin main
```

---

## Step 9 — Deploy to GitHub Pages

`vite.config.ts` already sets `base: './'` so every asset uses relative paths!
1. Run `npm run build` to build `dist/`.
2. Publish the contents of `dist/` to a `gh-pages` branch (or configure GitHub Actions using `actions/upload-pages-artifact` pointing at `dist/`).
3. Test all asset paths by loading your `https://<username>.github.io/a-bell-beneath-ash/` URL in Chrome.

---

## Step 10 — CrazyGames Publishing Checklist

1. Create a developer account at https://developer.crazygames.com/.
2. Open the **CrazyGames Developer Portal** and click **Create New Game**.
3. Run our packaging script to generate the compliant production ZIP:
   ```bash
   npm run package:crazygames
   ```
   This outputs **`release/a-bell-beneath-ash-crazygames.zip`** with `index.html` right at the ZIP root, relative paths, and all assets included.
4. Provide game title, description, control list, and custom cover art (`16:9` landscape & `3:4` portrait) in the Developer Portal.
5. Test inside **CrazyGames Preview / QA Inspector** to confirm SDK `loadingStart`/`loadingStop`, `gameplayStart`/`gameplayStop`, `muteAudio` synchronization, and iframe responsiveness.
6. Submit for CrazyGames review. Note that **Basic Launch** disables ads while validating live retention/playability before **Full Launch** and monetization review; acceptance and monetization eligibility are controlled solely by CrazyGames.
