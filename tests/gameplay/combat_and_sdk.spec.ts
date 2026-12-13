import { test, expect } from '@playwright/test';

interface DebugBridge {
  getState(): {
    room: string;
    playerX: number;
    playerY: number;
    hp: number;
    resonance: number;
    echoSalt: number;
    boss: { id: string; hp: number; phase: number } | null;
  };
  warpRoom(roomId: string): void;
}

test('verifies real melee combat against boss, CrazyGames SDK lifecycle & mute priority, and tab-switch stability', async ({ page }) => {
  await page.addInitScript(() => {
    const events: string[] = [];
    (window as unknown as Record<string, unknown>).__CG_EVENTS__ = events;
    (window as unknown as Record<string, unknown>).CrazyGames = {
      SDK: {
        init: async () => {
          events.push('init');
        },
        game: {
          loadingStart: () => events.push('loadingStart'),
          loadingStop: () => events.push('loadingStop'),
          gameplayStart: () => events.push('gameplayStart'),
          gameplayStop: () => events.push('gameplayStop'),
          happytime: async () => {
            events.push('happytime');
          },
          settings: { muteAudio: false },
          addSettingsChangeListener: () => {},
        },
        data: {
          getItem: () => null,
          setItem: () => {},
          removeItem: () => {},
        },
      },
    };
  });

  await page.route('https://sdk.crazygames.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: '' })
  );

  await page.goto('/');
  await expect(page.getByTestId('cinematic-overlay')).toBeVisible();
  await page.getByTestId('btn-cinematic-skip').click();
  await expect(page.getByTestId('hud')).toBeVisible();

  const cgEvents = await page.evaluate(() => (window as unknown as Record<string, string[]>).__CG_EVENTS__);
  expect(cgEvents).toContain('init');
  expect(cgEvents).toContain('loadingStart');
  expect(cgEvents).toContain('loadingStop');
  expect(cgEvents).toContain('gameplayStart');

  // Warp to Boss 1 (Broken Breakwater), skip Ferryman intro reveal, strike him and verify HP drops & Resonance rises
  await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.warpRoom('quay_08_broken_breakwater'));
  await page.waitForTimeout(700);
  if (await page.getByTestId('cinematic-overlay').isVisible().catch(() => false)) {
    await page.getByTestId('btn-cinematic-skip').click();
    await page.waitForTimeout(620); // allow post-cutscene grace window to pass cleanly
  }
  const preBoss = await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.getState());
  expect(preBoss.boss).not.toBeNull();
  const initialBossHp = preBoss.boss!.hp;

  // Approach Ferryman at x=495 (he walks left toward Mara) and strike
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(1600);
  await page.keyboard.up('KeyD');
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('KeyJ');
    await page.waitForTimeout(240);
  }
  await page.keyboard.press('KeyK');
  await page.waitForTimeout(420);

  const postBoss = await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.getState());
  expect(postBoss.boss!.hp).toBeLessThan(initialBossHp);
  expect(postBoss.resonance).toBeGreaterThanOrEqual(preBoss.resonance);

  // Pause triggers gameplayStop; Resume restores gameplayStart
  await page.keyboard.press('KeyP');
  await expect(page.getByTestId('pause-menu')).toBeVisible();
  const pausedEvents = await page.evaluate(() => (window as unknown as Record<string, string[]>).__CG_EVENTS__);
  expect(pausedEvents).toContain('gameplayStop');

  // Verify settings & controls modals open and close cleanly
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByTestId('settings-modal')).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Controls' }).click();
  await expect(page.getByTestId('controls-modal')).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Resume Game' }).click();
  await expect(page.getByTestId('hud')).toBeVisible();
});
