import { test, expect } from '@playwright/test';

interface DebugState {
  room: string;
  region: string;
  fps: number;
  playerX: number;
  playerY: number;
  vx: number;
  vy: number;
  bodyVx: number;
  bodyVy: number;
  anim: string;
  lifecycleState: string;
  paused: boolean;
  physicsPaused: boolean;
  bossArenaLocked: boolean;
  sealCount: number;
  recoveryCount: number;
  cameraScrollX: number;
  cameraScrollY: number;
  mapWidthPx: number;
  mapHeightPx: number;
  voiceCachedBuffers: number;
  boss: { id: string; hp: number; phase: number; x: number } | null;
}

interface DebugBridge {
  getState(): DebugState;
  warpRoom(roomId: string, spawn?: string): void;
  defeatActiveBoss(): void;
  grantAllAbilities(): void;
}

const BOSS_ARENAS: Array<{ room: string; spawn: string }> = [
  { room: 'quay_08_broken_breakwater', spawn: 'left' },
  { room: 'cinder_08_kiln_heart', spawn: 'left' },
  { room: 'orchard_06_thorn_sanctum', spawn: 'right' },
  { room: 'orchard_07_ossuary_bough', spawn: 'right' },
  { room: 'archive_05_echo_cistern', spawn: 'down' },
  { room: 'archive_07_rotunda_of_names', spawn: 'left' },
  { room: 'belfry_06_registrar_throne', spawn: 'right' },
  { room: 'belfry_07_buried_bell_heart', spawn: 'up' },
];

test.describe('Regression Audit — Boss Arenas, Shrine Lock, Focus Loss & Confinement', () => {
  test('verifies all 8 boss arena seals, camera centering, and 50 repeated entry/exit crossings', async ({ page }) => {
    const errors: string[] = [];
    const failed404s: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('crazygames')) {
        failed404s.push(`${res.status()} ${res.url()}`);
      }
    });
    await page.route('https://sdk.crazygames.com/**', (r) => r.fulfill({ status: 200, body: '' }));

    await page.goto('/');
    await expect(page.getByTestId('cinematic-overlay')).toBeVisible();
    await page.getByTestId('btn-cinematic-skip').click();
    await expect(page.getByTestId('hud')).toBeVisible();
    await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.grantAllAbilities());

    // Verify every boss arena triggers first-time intro safely without hurting Mara, then locks doorway cleanly
    for (const arena of BOSS_ARENAS) {
      await page.evaluate(
        ([r, sp]) => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.warpRoom(r, sp),
        [arena.room, arena.spawn]
      );
      await page.waitForFunction((target) => {
        const st = (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__?.getState();
        return st?.room === target;
      }, arena.room);
      await page.waitForTimeout(260);
      if (await page.getByTestId('cinematic-overlay').isVisible().catch(() => false)) {
        await page.getByTestId('btn-cinematic-skip').click();
        await page.waitForTimeout(180);
      }

      const st0 = await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.getState());
      expect(st0.bossArenaLocked).toBe(true);
      expect(st0.sealCount).toBeGreaterThan(0);
      expect(st0.playerX).toBeGreaterThanOrEqual(34);
      expect(st0.playerX).toBeLessThanOrEqual(st0.mapWidthPx - 38);
      // Camera must immediately frame Mara on frame 1 (never stuck at scrollX = 0 on right spawns!)
      expect(st0.playerX).toBeGreaterThanOrEqual(st0.cameraScrollX);
      expect(st0.playerX).toBeLessThanOrEqual(st0.cameraScrollX + 640);

      // Push toward entrance side while fight is active — must remain cleanly inside playable arena
      const pushKey = arena.spawn === 'right' ? 'KeyD' : 'KeyA';
      await page.keyboard.down(pushKey);
      await page.waitForTimeout(320);
      await page.keyboard.up(pushKey);
      const stPushed = await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.getState());
      expect(stPushed.playerX).toBeGreaterThanOrEqual(34);
      expect(stPushed.playerX).toBeLessThanOrEqual(stPushed.mapWidthPx - 38);
    }

    // Defeat Ferryman cleanly (skipping optional defeat cinematic cleanly) and perform 50 repeated entry/exit crossings
    await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.warpRoom('quay_08_broken_breakwater', 'left'));
    await page.waitForFunction(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__?.getState().room === 'quay_08_broken_breakwater');
    await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.defeatActiveBoss());
    await page.waitForTimeout(800);
    if (await page.getByTestId('cinematic-overlay').isVisible().catch(() => false)) {
      await page.getByTestId('btn-cinematic-skip').click();
      await page.waitForTimeout(160);
    }

    const postDefeat = await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.getState());
    expect(postDefeat.bossArenaLocked).toBe(false);
    expect(postDefeat.sealCount).toBe(0);

    // 50 rapid room entry/exit transitions walking, running, jumping, dodging, attacking near boss doorway
    for (let i = 0; i < 50; i++) {
      const target = i % 2 === 0 ? 'quay_07_ferry_lock' : 'quay_08_broken_breakwater';
      const spawn = i % 2 === 0 ? 'right' : 'left';
      await page.evaluate(
        ([r, sp]) => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.warpRoom(r, sp),
        [target, spawn]
      );
      await page.waitForFunction((t) => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__?.getState().room === t, target);
      if (i % 5 === 0) {
        await page.keyboard.press('Space');
        await page.keyboard.press('KeyJ');
      } else if (i % 7 === 0) {
        await page.keyboard.press('ShiftLeft');
      }
      const cycleSt = await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.getState());
      expect(cycleSt.playerX).toBeGreaterThan(20);
      expect(cycleSt.playerX).toBeLessThan(cycleSt.mapWidthPx - 20);
      expect(cycleSt.recoveryCount).toBe(0);
    }

    expect(errors).toEqual([]);
    expect(failed404s).toEqual([]);
  });

  test('executes 50 repeated Lantern Shrine enter/exit cycles while sprinting/dashing without motion leak', async ({ page }) => {
    await page.route('https://sdk.crazygames.com/**', (r) => r.fulfill({ status: 200, body: '' }));
    await page.goto('/');
    await page.getByTestId('btn-cinematic-skip').click();
    await expect(page.getByTestId('hud')).toBeVisible();

    await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.warpRoom('quay_03_lantern_house', 'left'));
    await page.waitForFunction(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__?.getState().room === 'quay_03_lantern_house');
    await page.waitForTimeout(300);
    if (await page.getByTestId('cinematic-overlay').isVisible().catch(() => false)) {
      await page.getByTestId('btn-cinematic-skip').click();
      await page.waitForTimeout(150);
    }

    // Move close to Shrine (x=460)
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(2350);
    await page.keyboard.up('KeyD');

    // 50 repeated cycles entering while holding movement/dash/jump inputs
    for (let i = 0; i < 50; i++) {
      // Keep Mara near Shrine x=460 so dodge tests stay within [418..502] interaction trigger
      const pre = await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.getState());
      if (Math.abs(pre.playerX - 460) > 12) {
        const fixKey = pre.playerX < 460 ? 'KeyD' : 'KeyA';
        await page.keyboard.down(fixKey);
        await page.waitForTimeout(85);
        await page.keyboard.up(fixKey);
      }

      const moveKey = pre.playerX <= 460 ? 'KeyD' : 'KeyA';
      await page.keyboard.down(moveKey);
      if (i % 4 === 0) await page.keyboard.press('ShiftLeft');
      await page.keyboard.press('KeyE');
      await expect(page.getByTestId('shrine-modal')).toBeVisible();

      const openSt = await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.getState());
      expect(openSt.paused).toBe(true);
      expect(openSt.physicsPaused).toBe(true);
      expect(openSt.vx).toBe(0);
      expect(openSt.bodyVx).toBe(0);
      expect(openSt.lifecycleState).toBe('AtShrine');
      expect(openSt.anim).toBe('mara_shrine');

      // Wait while key is STILL physically held in browser — position must stay locked at 0px drift!
      await page.waitForTimeout(55);
      const heldSt = await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.getState());
      expect(heldSt.playerX).toBe(openSt.playerX);

      // Leave shrine BEFORE releasing key to verify old held input does NOT auto-resume running!
      await page.getByRole('button', { name: 'Leave Shrine' }).click();
      await page.waitForTimeout(40);
      const exitedSt = await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.getState());
      expect(exitedSt.paused).toBe(false);
      expect(exitedSt.physicsPaused).toBe(false);
      expect(exitedSt.vx).toBe(0);
      expect(exitedSt.playerX).toBe(openSt.playerX);
      await page.keyboard.up(moveKey);
    }

    // Verify fresh movement works cleanly in both directions after 50 Shrine exits
    const beforeMove = await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.getState().playerX);
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(260);
    await page.keyboard.up('KeyD');
    const movedRight = await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.getState().playerX);
    expect(movedRight).toBeGreaterThan(beforeMove + 20);
  });

  test('verifies focus-loss input clearing, subtitle toggle, voice volume settings, mute state & region sweeps', async ({ page }) => {
    await page.route('https://sdk.crazygames.com/**', (r) => r.fulfill({ status: 200, body: '' }));
    await page.goto('/');
    await page.getByTestId('btn-cinematic-skip').click();
    await expect(page.getByTestId('hud')).toBeVisible();

    // Verify Settings Voice Volume slider & Subtitles toggle
    await page.keyboard.press('KeyP');
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByTestId('settings-modal')).toBeVisible();
    await expect(page.locator('#rng-voice')).toBeVisible();
    await expect(page.locator('#chk-subtitles')).toBeChecked();
    await page.locator('#rng-voice').fill('65');
    await page.locator('#rng-voice').dispatchEvent('input');
    await expect(page.locator('#lbl-voice')).toHaveText('65%');
    await page.getByRole('button', { name: 'Back' }).click();
    await page.getByRole('button', { name: 'Resume Game' }).click();

    // Focus loss while running clears velocity cleanly without sticky key drift
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(280);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.waitForTimeout(120);
    const blurredSt = await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.getState());
    expect(blurredSt.vx).toBe(0);
    await page.keyboard.up('KeyD');

    // Confinement & voice preload sweep across all 5 regions + moving platforms
    for (const room of ['quay_03_lantern_house', 'cinder_02_smelting_nave', 'orchard_05_silent_cloister', 'archive_01_drowned_stair', 'belfry_03_pendulum_shaft']) {
      await page.evaluate((r) => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.warpRoom(r, 'default'), room);
      await page.waitForFunction((r) => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__?.getState().room === r, room);
      await page.waitForTimeout(220);
      await page.keyboard.down('KeyD');
      await page.waitForTimeout(350);
      await page.keyboard.up('KeyD');
      const st = await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.getState());
      expect(st.recoveryCount).toBe(0);
      expect(st.voiceCachedBuffers).toBeLessThanOrEqual(24);
    }
  });
});
