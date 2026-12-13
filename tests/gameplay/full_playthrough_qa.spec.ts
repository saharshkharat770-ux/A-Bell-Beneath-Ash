import { test, expect, type Page } from '@playwright/test';

interface FullDebugBridge {
  getState(): {
    room: string;
    region: string;
    fps: number;
    playerX: number;
    playerY: number;
    hp: number;
    maxHp: number;
    resonance: number;
    echoSalt: number;
    abilities: string[];
    visitedCount: number;
    boss: { id: string; hp: number; phase: number; x?: number } | null;
  };
  warpRoom(roomId: string): void;
  grantAllAbilities(): void;
  prepareTrueEnding(): void;
}

async function getState(page: Page) {
  return page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: FullDebugBridge }).__ABBA_DEBUG__.getState());
}

async function moveToX(page: Page, targetX: number, tolerance = 16, maxMs = 9000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    const st = await getState(page);
    const diff = targetX - st.playerX;
    if (Math.abs(diff) <= tolerance) return;
    const key = diff > 0 ? 'KeyD' : 'KeyA';
    const stepMs = Math.min(350, Math.max(55, Math.round((Math.abs(diff) / 162) * 1000)));
    await page.keyboard.down(key);
    await page.waitForTimeout(stepMs);
    const after = await getState(page);
    if (Math.abs(after.playerX - st.playerX) < 3) {
      await page.keyboard.down('Space');
      await page.waitForTimeout(260);
      await page.keyboard.up('Space');
      await page.waitForTimeout(160);
    }
    await page.keyboard.up(key);
  }
}

async function skipActiveCinematic(page: Page): Promise<void> {
  if (await page.getByTestId('cinematic-overlay').isVisible().catch(() => false)) {
    await page.getByTestId('btn-cinematic-skip').click();
    await expect(page.getByTestId('hud')).toBeVisible();
    await page.waitForTimeout(180);
  }
}

async function walkRightToRoom(page: Page, targetRoom: string, maxSteps = 45): Promise<void> {
  await page.keyboard.down('KeyD');
  let prevX = (await getState(page)).playerX;
  for (let i = 0; i < maxSteps; i++) {
    await page.waitForTimeout(220);
    const st = await getState(page);
    if (st.room === targetRoom) break;
    if (Math.abs(st.playerX - prevX) < 3) {
      await page.keyboard.down('Space');
      await page.waitForTimeout(260);
      await page.keyboard.up('Space');
    }
    prevX = st.playerX;
  }
  await page.keyboard.up('KeyD');
  await page.waitForTimeout(450);
  await skipActiveCinematic(page);
  expect((await getState(page)).room).toBe(targetRoom);
}

test.describe('Full Playthrough & Real Input Bug Verification', () => {
  test('verifies title keybinding, real room exits, single-jump vertical climbs, charged strikes, and inventory toggle', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.route('https://sdk.crazygames.com/**', (route) => route.abort());
    await page.goto('/?menu=1');
    await expect(page.getByTestId('title-screen')).toBeVisible();

    // Verify Controls modal key rebinding works on Title Screen & Escape returns cleanly
    await page.getByTestId('btn-controls').click();
    await expect(page.getByTestId('controls-modal')).toBeVisible();
    await page.locator('.btn-rebind[data-key="left"]').click();
    await expect(page.locator('.btn-rebind[data-key="left"]')).toContainText('Press Key');
    await page.keyboard.press('KeyZ');
    await expect(page.locator('.btn-rebind[data-key="left"]')).toContainText('KeyZ');
    await page.getByRole('button', { name: 'QWERTY Preset' }).click();
    await expect(page.locator('.btn-rebind[data-key="left"]')).toContainText('KeyA');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('title-screen')).toBeVisible();

    // Start New Game -> skip directed opening THE LAST TOLL -> Quay 01
    await page.getByTestId('btn-new-game').click();
    await expect(page.getByTestId('cinematic-overlay')).toBeVisible();
    await page.getByTestId('btn-cinematic-skip').click();
    await expect(page.getByTestId('hud')).toBeVisible();
    await page.waitForTimeout(350);

    // Move to Scratched Foundry Ledger (x=196) and read via [E]
    await moveToX(page, 196, 22);
    await expect(page.getByTestId('interact-prompt')).toContainText('Ledger');
    await page.keyboard.press('KeyE');
    await expect(page.getByTestId('dialogue-box')).toBeVisible();
    await page.keyboard.press('Space');
    await page.keyboard.press('Space');
    await expect(page.getByTestId('hud')).toBeVisible();

    // Jump onto raised 3-tile ledge (y=272) at x=860 and collect Echo-Salt with ONLY single jump
    await moveToX(page, 845, 24);
    await page.keyboard.down('Space');
    await page.waitForTimeout(500);
    await page.keyboard.up('Space');
    await page.waitForTimeout(220);
    await moveToX(page, 860, 22);
    expect((await getState(page)).playerY).toBeLessThan(290);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(150);
    expect((await getState(page)).echoSalt).toBe(60);

    // Physically walk through the RIGHT archway exit into quay_02_drowned_lane (no warpRoom!)
    await walkRightToRoom(page, 'quay_02_drowned_lane', 25);

    // Verify Charged Strike hold (>=450ms) + release works and spends 28 resonance
    const resBefore = (await getState(page)).resonance;
    expect(resBefore).toBeGreaterThanOrEqual(28);
    await page.keyboard.down('KeyK');
    await page.waitForTimeout(540);
    await page.keyboard.up('KeyK');
    await page.waitForTimeout(200);
    expect((await getState(page)).resonance).toBe(resBefore - 28);

    // Continue walking right into quay_03_lantern_house (hub sanctuary)
    await walkRightToRoom(page, 'quay_03_lantern_house', 48);

    // Talk to Iven (x=240), rest at Shrine (x=460), then walk right to quay_04_bell_gallows
    await moveToX(page, 240, 22);
    await page.keyboard.press('KeyE');
    await expect(page.getByTestId('dialogue-box')).toBeVisible();
    await page.keyboard.press('Space');
    await page.keyboard.press('Space');

    await moveToX(page, 460, 22);
    await page.keyboard.press('KeyE');
    await expect(page.getByTestId('shrine-modal')).toBeVisible();
    await page.getByRole('button', { name: 'Leave Shrine' }).click();

    await walkRightToRoom(page, 'quay_04_bell_gallows', 40);

    // Clear enemies on the approach & jump onto w-20 ledge (y=304, x=864..976) cleanly
    await moveToX(page, 540, 28, 8000);
    await page.keyboard.press('KeyK');
    await page.waitForTimeout(350);
    await moveToX(page, 945, 22, 12000);
    // Jump onto the right end of the w-20 ledge (920..960), retrying once if knocked mid-jump
    for (let jumpTry = 0; jumpTry < 2; jumpTry++) {
      await moveToX(page, 945, 18, 4000);
      await page.keyboard.down('Space');
      await page.waitForTimeout(500);
      await page.keyboard.up('Space');
      await page.waitForTimeout(240);
      await moveToX(page, 920, 18, 3000);
      if ((await getState(page)).playerY < 312) break;
    }
    expect((await getState(page)).playerY).toBeLessThan(312);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(150);

    // Open Inventory and verify equipping / unequipping toggles cleanly
    await page.keyboard.press('KeyI');
    await expect(page.getByTestId('inventory-modal')).toBeVisible();
    const charmBtn = page.locator('.btn-equip[data-item="rel_sea_charm"]');
    await expect(charmBtn).toBeVisible();
    await expect(charmBtn).toHaveClass(/primary/);
    await charmBtn.click(); // Unequip
    await expect(page.locator('.btn-equip[data-item="rel_sea_charm"]')).not.toHaveClass(/primary/);
    await page.locator('.btn-equip[data-item="rel_sea_charm"]').click(); // Re-equip
    await expect(page.locator('.btn-equip[data-item="rel_sea_charm"]')).toHaveClass(/primary/);
    await page.keyboard.press('Escape');

    // Physically climb quay_04 UP staircase (x=592) using ONLY single jumps (NO Cinderstep/Tidegrip!)
    expect((await getState(page)).abilities).toEqual([]);
    await page.keyboard.down('KeyS');
    await page.keyboard.press('Space'); // drop from upper ledge if needed
    await page.keyboard.up('KeyS');
    await page.waitForTimeout(450);
    await moveToX(page, 592, 12);
    for (let rung = 0; rung < 8; rung++) {
      const cur = await getState(page);
      if (cur.room === 'quay_06_procession_pier') break;
      if (Math.abs(cur.playerX - 592) > 16) {
        await moveToX(page, 592, 10);
      }
      await page.keyboard.down('Space');
      await page.waitForTimeout(420);
      await page.keyboard.up('Space');
      await page.waitForTimeout(380);
    }
    await page.waitForTimeout(450);
    expect((await getState(page)).room).toBe('quay_06_procession_pier');
    expect(pageErrors).toEqual([]);
  });

  test('verifies Boss 1 combat unlock & Tidegrip anchor zip', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.route('https://sdk.crazygames.com/**', (route) => route.abort());
    await page.goto('/');
    await page.getByTestId('btn-cinematic-skip').click();
    await expect(page.getByTestId('hud')).toBeVisible();
    await page.waitForTimeout(350);

    // 1. Defeat Boss 1 (The Drowned Ferryman) in real combat to earn Cinderstep
    await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: FullDebugBridge }).__ABBA_DEBUG__.warpRoom('quay_08_broken_breakwater'));
    await page.waitForTimeout(550);
    await skipActiveCinematic(page);
    for (let step = 0; step < 38; step++) {
      const st = await getState(page);
      if (!st.boss || st.hp <= 0) break;
      if (st.hp <= 75) {
        await page.keyboard.press('KeyQ'); // Drink Flask to heal cleanly
        await page.waitForTimeout(400);
      }
      const cur0 = await getState(page);
      if (!cur0.boss) break;
      const bx = cur0.boss.x ?? 495;
      // Use Charged Resonance Wave when >= 28 Resonance to burst Boss HP cleanly!
      if (cur0.resonance >= 28 && Math.abs(bx - cur0.playerX) <= 220) {
        const faceKey = bx >= cur0.playerX ? 'KeyD' : 'KeyA';
        await page.keyboard.down(faceKey);
        await page.waitForTimeout(40);
        await page.keyboard.up(faceKey);
        await page.keyboard.down('KeyK');
        await page.waitForTimeout(540);
        await page.keyboard.up('KeyK');
        await page.waitForTimeout(260);
      } else {
        const offset = bx >= cur0.playerX ? -32 : 32;
        await moveToX(page, Math.max(80, Math.min(920, bx + offset)), 20, 2200);
        const cur = await getState(page);
        if (!cur.boss) break;
        const faceKey = (cur.boss.x ?? bx) >= cur.playerX ? 'KeyD' : 'KeyA';
        await page.keyboard.down(faceKey);
        await page.waitForTimeout(35);
        await page.keyboard.up(faceKey);
        await page.keyboard.press('KeyF'); // Quick Parry attempt; wait past 240ms brace before swinging
        await page.waitForTimeout(260);
        await page.keyboard.press('KeyJ');
        await page.waitForTimeout(220);
        await page.keyboard.press('KeyJ');
        await page.waitForTimeout(220);
        await page.keyboard.press('KeyJ');
        await page.waitForTimeout(260);
        await page.keyboard.down(faceKey);
        await page.keyboard.press('ShiftLeft');
        await page.waitForTimeout(260);
        await page.keyboard.up(faceKey);
      }
    }
    expect((await getState(page)).abilities).toContain('cinderstep');

    // 2. Tidegrip anchor pull in quay_05_seawall_viaduct
    await page.evaluate(() => {
      const dbg = (window as unknown as { __ABBA_DEBUG__: FullDebugBridge }).__ABBA_DEBUG__;
      dbg.grantAllAbilities();
      dbg.warpRoom('quay_05_seawall_viaduct');
    });
    await page.waitForTimeout(550);
    await moveToX(page, 620, 20);
    await page.waitForTimeout(260); // Clear any knockback stun from shore_spitter on arrival
    let postZipY = (await getState(page)).playerY;
    for (let z = 0; z < 2; z++) {
      await moveToX(page, 620, 20, 2000);
      await page.keyboard.press('Digit2');
      await page.waitForTimeout(350);
      postZipY = (await getState(page)).playerY;
      if (postZipY < 320) break;
    }
    expect(postZipY).toBeLessThan(320);
    expect(pageErrors).toEqual([]);
  });

  test('verifies Death Husk recovery, Echo Sight bridge, Bellfall shatter/drop, Belfry lever & True Ending', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.route('https://sdk.crazygames.com/**', (route) => route.abort());
    await page.goto('/');
    await page.getByTestId('btn-cinematic-skip').click();
    await expect(page.getByTestId('hud')).toBeVisible();
    await page.waitForTimeout(350);

    // Collect Salt in quay_01 and rest at quay_03 Shrine
    await page.evaluate(() => {
      const dbg = (window as unknown as { __ABBA_DEBUG__: FullDebugBridge }).__ABBA_DEBUG__;
      dbg.grantAllAbilities();
      dbg.warpRoom('quay_03_lantern_house');
    });
    await page.waitForTimeout(450);
    await skipActiveCinematic(page);
    await moveToX(page, 460, 22);
    await page.keyboard.press('KeyE');
    await expect(page.getByTestId('shrine-modal')).toBeVisible();
    await page.getByRole('button', { name: 'Leave Shrine' }).click();

    // Pick up Echo-Salt in quay_01 so death drops a real Death Husk
    await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: FullDebugBridge }).__ABBA_DEBUG__.warpRoom('quay_01_washed_shore'));
    await page.waitForTimeout(450);
    await moveToX(page, 845, 22, 9000);
    await page.keyboard.down('Space');
    await page.waitForTimeout(500);
    await page.keyboard.up('Space');
    await page.waitForTimeout(220);
    await moveToX(page, 860, 20, 3000);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(150);

    // Death -> Game Over -> Respawn at Lantern Shrine -> Reclaim Death Husk

    await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: FullDebugBridge }).__ABBA_DEBUG__.warpRoom('orchard_01_ash_threshold'));
    await page.waitForTimeout(450);
    await skipActiveCinematic(page);
    const saltBeforeDeath = (await getState(page)).echoSalt;
    expect(saltBeforeDeath).toBeGreaterThanOrEqual(60);
    // Stand in the spike trench at x=496 (tiles 29..33 => 464..528) until Vitality hits 0
    await moveToX(page, 496, 14, 5000);
    for (let t = 0; t < 24; t++) {
      if (await page.getByTestId('gameover-modal').isVisible()) break;
      await page.waitForTimeout(450);
    }
    await expect(page.getByTestId('gameover-modal')).toBeVisible();
    const deathX = (await getState(page)).playerX;
    await page.getByRole('button', { name: 'Awaken at Lantern Shrine' }).click();
    await page.waitForTimeout(550);
    const respawned = await getState(page);
    expect(respawned.room).toBe('quay_03_lantern_house');
    expect(respawned.hp).toBe(respawned.maxHp);
    expect(respawned.echoSalt).toBeLessThan(saltBeforeDeath);

    // Return to Orchard Threshold and reclaim the dropped Death Husk
    await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: FullDebugBridge }).__ABBA_DEBUG__.warpRoom('orchard_01_ash_threshold'));
    await page.waitForTimeout(450);
    await skipActiveCinematic(page);
    await moveToX(page, deathX, 26, 7000);
    await expect(page.getByTestId('interact-prompt')).toContainText('Reclaim');
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(150);
    expect((await getState(page)).echoSalt).toBe(saltBeforeDeath);

    // 4. Echo Sight bridge traversal in orchard_05_silent_cloister -> q_nym_chart
    await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: FullDebugBridge }).__ABBA_DEBUG__.warpRoom('orchard_05_silent_cloister'));
    await page.waitForTimeout(550);
    // Leap/dash over Hollow Knight at x=420 toward platform x=625
    await moveToX(page, 370, 22, 4000);
    await page.keyboard.down('KeyD');
    await page.keyboard.down('Space');
    await page.waitForTimeout(320);
    await page.keyboard.press('ShiftLeft'); // Cinderstep dash high over Hollow Knight
    await page.waitForTimeout(260);
    await page.keyboard.up('Space');
    await page.keyboard.up('KeyD');
    await page.waitForTimeout(250);
    await moveToX(page, 625, 22, 5000);
    await page.keyboard.press('Digit3'); // Activate Echo Sight (-18 resonance)
    await page.waitForTimeout(120);
    // Jump onto y=272 platform, then y=224 echoBridge at x=625..640
    await page.keyboard.down('Space');
    await page.waitForTimeout(480);
    await page.keyboard.up('Space');
    await page.waitForTimeout(240);
    await page.keyboard.down('Space');
    await page.waitForTimeout(480);
    await page.keyboard.up('Space');
    await page.waitForTimeout(240);
    await moveToX(page, 640, 20);
    const onBridge = await getState(page);
    expect(onBridge.playerY).toBeLessThan(260);
    await page.keyboard.press('KeyE');

    // Heal via cinder_04 Shrine so Bellfall attempt starts cleanly at full Vitality & Flasks
    await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: FullDebugBridge }).__ABBA_DEBUG__.warpRoom('cinder_04_foundry_workshop'));
    await page.waitForTimeout(450);
    await moveToX(page, 280, 22);
    await page.keyboard.press('KeyE');
    await expect(page.getByTestId('shrine-modal')).toBeVisible();
    await page.getByRole('button', { name: 'Leave Shrine' }).click();

    // 5. Bellfall seal shatter & plunge directly down into cinder_07_ash_conduit
    await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: FullDebugBridge }).__ABBA_DEBUG__.warpRoom('cinder_05_crucible_span'));
    await page.waitForTimeout(550);
    // Air-dash right across spikes & ash_bomber straight toward seal (688..752)
    await moveToX(page, 430, 20, 4000);
    await page.keyboard.down('KeyD');
    await page.keyboard.down('Space');
    await page.waitForTimeout(260);
    await page.keyboard.press('ShiftLeft');
    await page.waitForTimeout(280);
    await page.keyboard.up('Space');
    await page.keyboard.up('KeyD');
    await page.waitForTimeout(220);
    for (let attempt = 0; attempt < 3; attempt++) {
      const cur = await getState(page);
      if (cur.room === 'cinder_07_ash_conduit') break;
      if (cur.hp <= 75) {
        await page.keyboard.press('KeyQ');
        await page.waitForTimeout(380);
      }
      await moveToX(page, 720, 10, 4000);
      await page.keyboard.down('Space');
      await page.waitForTimeout(150);
      await page.keyboard.down('KeyS');
      await page.keyboard.press('KeyK');
      await page.keyboard.up('KeyS');
      await page.keyboard.up('Space');
      for (let w = 0; w < 14; w++) {
        await page.waitForTimeout(100);
        if ((await getState(page)).room === 'cinder_07_ash_conduit') break;
      }
    }
    expect((await getState(page)).room).toBe('cinder_07_ash_conduit');

    // Restore full HP at Belfry Chimes Shrine before testing Belfry Lever
    await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: FullDebugBridge }).__ABBA_DEBUG__.warpRoom('belfry_02_broken_chimes'));
    await page.waitForFunction(() => (window as unknown as { __ABBA_DEBUG__: FullDebugBridge }).__ABBA_DEBUG__?.getState().room === 'belfry_02_broken_chimes');
    await page.waitForTimeout(350);
    await moveToX(page, 280, 22);
    await page.keyboard.press('KeyE');
    await expect(page.getByTestId('shrine-modal')).toBeVisible();
    await page.getByRole('button', { name: 'Leave Shrine' }).click();

    // 5. Belfry lever unburied & interactable in belfry_03_pendulum_shaft
    await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: FullDebugBridge }).__ABBA_DEBUG__.warpRoom('belfry_03_pendulum_shaft'));
    await page.waitForTimeout(550);
    await moveToX(page, 304, 18);
    await expect(page.getByTestId('interact-prompt')).toContainText('Lever');
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(200);

    // 6. Ending Altar & True Ending verification
    await page.evaluate(() => {
      const dbg = (window as unknown as { __ABBA_DEBUG__: FullDebugBridge }).__ABBA_DEBUG__;
      dbg.prepareTrueEnding();
      dbg.warpRoom('belfry_08_dawn_promontory');
    });
    await page.waitForTimeout(550);
    await moveToX(page, 480, 22);
    await page.keyboard.press('KeyE');
    await expect(page.getByTestId('ending-choice-modal')).toBeVisible();
    const trueBtn = page.locator('[data-ending="unstruck_hour"]');
    await expect(trueBtn).toBeEnabled();
    await trueBtn.click();
    await expect(page.getByTestId('cinematic-overlay')).toBeVisible();
    await page.getByTestId('btn-cinematic-skip').click();
    await expect(page.getByTestId('ending-modal')).toBeVisible();
    await expect(page.getByTestId('ending-modal')).toContainText('THE UNSTRUCK HOUR');
    expect(pageErrors).toEqual([]);
  });
});
