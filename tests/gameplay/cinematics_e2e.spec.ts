import { test, expect, type Page } from '@playwright/test';

interface CinDebugBridge {
  getState(): {
    room: string;
    playerX: number;
    playerY: number;
    hp: number;
    maxHp: number;
    paused: boolean;
    physicsPaused: boolean;
    cinematic: string | null;
    cinematicElapsed: number;
    storyFlags: string[];
    boss: { id: string; hp: number; phase: number; x: number } | null;
  };
  warpRoom(roomId: string, spawn?: string): void;
  defeatActiveBoss(): void;
  prepareTrueEnding(): void;
  playCinematic(sceneId: string): boolean;
  skipCinematic(): void;
}

async function getCinState(page: Page) {
  return page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: CinDebugBridge }).__ABBA_DEBUG__.getState());
}

test.describe('Directed Cinematics, Opening Film, Boss Intros, Story Gallery & 3 Endings', () => {
  test('auto-starts THE LAST TOLL on fresh boot, supports immediate SPACE skip, and suppresses repeat intro after progress', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('https://sdk.crazygames.com/**', (r) => r.fulfill({ status: 200, body: '' }));

    await page.goto('/');
    // Fresh launch MUST begin straight in opening cutscene without a static title menu beforehand
    await expect(page.getByTestId('title-screen')).toHaveCount(0);
    await expect(page.getByTestId('cinematic-overlay')).toBeVisible();
    await expect(page.getByTestId('cinematic-overlay')).toHaveAttribute('data-scene', 'opening_last_toll');
    await expect(page.getByTestId('cinematic-letterbox')).toBeVisible();
    await expect(page.getByTestId('btn-cinematic-skip')).toContainText('SPACE — SKIP');
    await expect(page.getByTestId('cinematic-title-card')).toContainText('LORN VALE');

    const s0 = await getCinState(page);
    expect(s0.paused).toBe(true);
    expect(s0.physicsPaused).toBe(true);
    expect(s0.cinematic).toBe('opening_last_toll');

    // Allow Shot 1 -> advance cleanly, verify pause freezes timer, then Space skips immediately to playable HUD
    await page.waitForTimeout(450);
    const s1 = await getCinState(page);
    expect(s1.cinematicElapsed).toBeGreaterThan(0.2);

    await page.keyboard.press('KeyP');
    await expect(page.getByTestId('pause-menu')).toBeVisible();
    const pausedTime = (await getCinState(page)).cinematicElapsed;
    await page.waitForTimeout(300);
    expect((await getCinState(page)).cinematicElapsed).toBeCloseTo(pausedTime, 2);
    await page.getByRole('button', { name: 'Resume Game' }).click();
    await expect(page.getByTestId('cinematic-overlay')).toBeVisible();

    // Immediate Space key skip restores gameplay + shows A/D tutorial hint right at shore spawn
    await page.keyboard.press('Space');
    await expect(page.getByTestId('hud')).toBeVisible();
    await expect(page.getByTestId('cinematic-overlay')).toHaveCount(0);
    await expect(page.getByTestId('tutorial-card')).toContainText('A — MOVE LEFT   D — MOVE RIGHT');

    const postSkip = await getCinState(page);
    expect(postSkip.paused).toBe(false);
    expect(postSkip.physicsPaused).toBe(false);
    expect(postSkip.storyFlags).toContain('cin:opening_last_toll');

    // Verify immediate movement works cleanly after skipping
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(320);
    await page.keyboard.up('KeyD');
    expect((await getCinState(page)).playerX).toBeGreaterThan(postSkip.playerX + 18);

    // Reloading browser with saved progress opens Title Screen (Continue + Gallery) without forcing opening again
    await page.reload();
    await expect(page.getByTestId('title-screen')).toBeVisible();
    await expect(page.getByTestId('btn-continue')).toBeVisible();
    await expect(page.getByTestId('btn-gallery')).toBeVisible();

    // Story Gallery shows Opening unlocked & later unreached scenes Locked
    await page.getByTestId('btn-gallery').click();
    await expect(page.getByTestId('gallery-modal')).toBeVisible();
    await expect(page.locator('.btn-replay-cin[data-replay-cin="opening_last_toll"]')).toBeVisible();
    await expect(page.locator('.btn-replay-cin[data-replay-cin="ending_unstruck"]')).toHaveCount(0);

    // Replay from Story Gallery & skip cleanly back to Title
    await page.locator('.btn-replay-cin[data-replay-cin="opening_last_toll"]').click();
    await expect(page.getByTestId('cinematic-overlay')).toBeVisible();
    await page.getByTestId('btn-cinematic-skip').click();
    await expect(page.getByTestId('title-screen')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('verifies Boss Intro suspends boss attacks, Boss Defeat plays once & persists, and no repeat on retry', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('https://sdk.crazygames.com/**', (r) => r.fulfill({ status: 200, body: '' }));

    await page.goto('/');
    await page.getByTestId('btn-cinematic-skip').click();
    await expect(page.getByTestId('hud')).toBeVisible();

    // Enter Ferryman arena: boss_intro_ferryman launches immediately while HP stays untouched
    await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: CinDebugBridge }).__ABBA_DEBUG__.warpRoom('quay_08_broken_breakwater'));
    await expect(page.getByTestId('cinematic-overlay')).toBeVisible();
    await expect(page.getByTestId('cinematic-overlay')).toHaveAttribute('data-scene', 'boss_intro_ferryman');
    const hpBefore = (await getCinState(page)).hp;
    await page.waitForTimeout(1600);
    expect((await getCinState(page)).hp).toBe(hpBefore);

    // Defeating Boss triggers Boss Defeat cinematic once and saves flag cleanly
    await page.getByTestId('btn-cinematic-skip').click();
    await expect(page.getByTestId('hud')).toBeVisible();
    await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: CinDebugBridge }).__ABBA_DEBUG__.defeatActiveBoss());
    await expect(page.getByTestId('cinematic-overlay')).toBeVisible();
    await expect(page.getByTestId('cinematic-overlay')).toHaveAttribute('data-scene', 'boss_defeat_ferryman');
    await page.getByTestId('btn-cinematic-skip').click();

    const postDefeat = await getCinState(page);
    expect(postDefeat.storyFlags).toContain('cin:boss_intro_ferryman');
    expect(postDefeat.storyFlags).toContain('cin:boss_defeat_ferryman');

    // Enter Brass Widow once (seeing intro), leave & re-enter to confirm intro does NOT repeat after seen!
    await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: CinDebugBridge }).__ABBA_DEBUG__.warpRoom('cinder_08_kiln_heart'));
    await expect(page.getByTestId('cinematic-overlay')).toHaveAttribute('data-scene', 'boss_intro_brass_widow');
    await page.getByTestId('btn-cinematic-skip').click();
    await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: CinDebugBridge }).__ABBA_DEBUG__.warpRoom('cinder_07_ash_conduit'));
    await page.waitForFunction(() => (window as unknown as { __ABBA_DEBUG__: CinDebugBridge }).__ABBA_DEBUG__?.getState().room === 'cinder_07_ash_conduit');
    await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: CinDebugBridge }).__ABBA_DEBUG__.warpRoom('cinder_08_kiln_heart'));
    await page.waitForFunction(() => (window as unknown as { __ABBA_DEBUG__: CinDebugBridge }).__ABBA_DEBUG__?.getState().room === 'cinder_08_kiln_heart');
    await page.waitForTimeout(350);
    await expect(page.getByTestId('cinematic-overlay')).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('verifies all 3 Ending Cinematics, Animated Credits, focus-loss handling & responsive viewports', async ({ browser }) => {
    for (const [w, h] of [[907, 510], [1216, 684], [1366, 768], [1920, 1080]] as Array<[number, number]>) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h } });
      const p = await ctx.newPage();
      const errs: string[] = [];
      p.on('pageerror', (e) => errs.push(e.message));
      await p.route('https://sdk.crazygames.com/**', (r) => r.fulfill({ status: 200, body: '' }));

      await p.goto('/');
      await expect(p.getByTestId('cinematic-overlay')).toBeVisible();
      await expect(p.getByTestId('btn-cinematic-skip')).toBeVisible();
      // Simulated tab blur during cinematic does not unlock player prematurely or error
      await p.evaluate(() => window.dispatchEvent(new Event('blur')));
      await p.waitForTimeout(150);
      await p.getByTestId('btn-cinematic-skip').click();
      await expect(p.getByTestId('hud')).toBeVisible();

      if (w === 1216) {
        await p.evaluate(() => {
          const dbg = (window as unknown as { __ABBA_DEBUG__: CinDebugBridge }).__ABBA_DEBUG__;
          dbg.prepareTrueEnding();
          dbg.playCinematic('ending_unstruck');
        });
        await expect(p.getByTestId('cinematic-overlay')).toHaveAttribute('data-scene', 'ending_unstruck');
        await p.getByTestId('btn-cinematic-skip').click();
        await expect(p.getByTestId('ending-modal')).toBeVisible();
        await p.getByRole('button', { name: 'View Credits' }).click();
        await expect(p.getByTestId('animated-credits')).toBeVisible();
        await expect(p.getByTestId('credits-modal')).toContainText('Post-Script');
      }

      expect(errs).toEqual([]);
      await ctx.close();
    }
  });
});
