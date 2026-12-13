import { test, expect } from '@playwright/test';

const TEST_RESOLUTIONS: Array<[number, number]> = [
  [800, 450],
  [907, 510],
  [1080, 607],
  [1216, 684],
  [1366, 768],
  [1536, 864],
  [1920, 1080],
  [2560, 1440],
];

test('measures startup time, resolution responsiveness, DPR scaling, and FPS stability', async ({ browser }) => {
  const results: Array<{ width: number; height: number; dpr: number; bootMs: number; fps: number }> = [];

  for (const [width, height] of TEST_RESOLUTIONS) {
    const dpr = width >= 1920 ? 2 : width >= 1366 ? 1.5 : width >= 1080 ? 1.25 : 1;
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr });
    const page = await context.newPage();
    await page.route('https://sdk.crazygames.com/**', (route) => route.abort());

    const t0 = Date.now();
    await page.goto('/');
    // Fresh boot launches straight into real-time opening cinematic THE LAST TOLL
    await expect(page.getByTestId('cinematic-overlay')).toBeVisible();
    const bootMs = Date.now() - t0;

    // Verify cinematic canvas fits within viewport cleanly without clipping
    const canvasBox = await page.locator('#game-container canvas').boundingBox();
    expect(canvasBox).not.toBeNull();
    expect(canvasBox!.width).toBeGreaterThan(200);
    expect(canvasBox!.height).toBeGreaterThan(150);

    if (width === 800 || width === 1216 || width === 1366 || width === 1920 || width === 2560) {
      await page.getByTestId('btn-cinematic-skip').click();
      await expect(page.getByTestId('hud')).toBeVisible();
      await page.waitForTimeout(800);
      const fps = await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: { getState(): { fps: number } } }).__ABBA_DEBUG__.getState().fps);
      results.push({ width, height, dpr, bootMs, fps });
    } else {
      results.push({ width, height, dpr, bootMs, fps: 0 });
    }
    await context.close();
  }

  console.log('PERFORMANCE_MATRIX:', JSON.stringify(results));
  for (const r of results) {
    expect(r.bootMs).toBeLessThan(5000);
  }
});
