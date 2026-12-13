import { test, expect } from '@playwright/test';

interface DebugBridge {
  getState(): {
    room: string;
    playerX: number;
    playerY: number;
    hp: number;
    maxHp: number;
    abilities: string[];
    visitedCount: number;
  };
  warpRoom(roomId: string): void;
  grantAllAbilities(): void;
}

test('gameplay traversal, input, shrine save, and browser refresh persistence work in Chrome/Edge', async ({ page }) => {
  await page.route('https://sdk.crazygames.com/**', (route) => route.abort());
  await page.goto('/');

  // Fresh launch starts THE LAST TOLL opening cutscene directly without a static menu
  await expect(page.getByTestId('cinematic-overlay')).toBeVisible();
  await page.getByTestId('btn-cinematic-skip').click();
  await expect(page.getByTestId('hud')).toBeVisible();
  await page.waitForTimeout(400);

  const startState = await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.getState());
  expect(startState.room).toBe('quay_01_washed_shore');

  // Real keyboard movement & jump
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(700);
  await page.keyboard.press('Space');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyD');

  const movedState = await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.getState());
  expect(movedState.playerX).toBeGreaterThan(startState.playerX + 40);

  // Warp to Lantern House hub, skip Empty House intro beat, activate Shrine, save, then hard refresh
  await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.warpRoom('quay_03_lantern_house'));
  await page.waitForTimeout(600);
  if (await page.getByTestId('cinematic-overlay').isVisible().catch(() => false)) {
    await page.getByTestId('btn-cinematic-skip').click();
  }

  // Move to shrine at x=460
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(2350);
  await page.keyboard.up('KeyD');
  await page.keyboard.press('KeyE');
  await expect(page.getByTestId('shrine-modal')).toBeVisible();
  await page.getByRole('button', { name: 'Leave Shrine' }).click();

  // Hard reload browser & verify Continue restores saved room
  await page.reload();
  await expect(page.getByTestId('btn-continue')).toBeVisible();
  await page.getByTestId('btn-continue').click();
  await expect(page.getByTestId('hud')).toBeVisible();
  await page.waitForTimeout(500);

  const reloaded = await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.getState());
  expect(reloaded.room).toBe('quay_03_lantern_house');
});
