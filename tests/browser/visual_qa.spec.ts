import { test, expect } from '@playwright/test';
import { mkdirSync } from 'fs';
import { resolve } from 'path';

const SHOT_DIR = resolve(process.cwd(), 'test-results', 'screenshots');
mkdirSync(SHOT_DIR, { recursive: true });

interface DebugBridge {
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
    boss: { id: string; hp: number; phase: number } | null;
  };
  warpRoom(roomId: string): void;
  grantAllAbilities(): void;
  prepareTrueEnding(): void;
}

test('captures all visual QA screenshots across regions, combat, bosses, UI, and endings without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().includes('crazygames-sdk-v3.js')) {
      errors.push(`CONSOLE_ERR: ${msg.text()}`);
    }
  });

  // Fulfill external CrazyGames SDK cleanly during offline deterministic QA
  await page.route('https://sdk.crazygames.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* offline QA stub */' })
  );

  await page.goto('/?menu=1');
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await page.waitForTimeout(450);
  await page.screenshot({ path: resolve(SHOT_DIR, '01_title.png') });

  // Start New Game -> Directed Opening Cutscene (THE LAST TOLL)
  await page.getByTestId('btn-new-game').click();
  await expect(page.getByTestId('cinematic-overlay')).toBeVisible();
  await page.waitForTimeout(6000); // capture First Bell toll moment in Shot 2!
  await page.screenshot({ path: resolve(SHOT_DIR, '02_opening.png') });

  await page.getByTestId('btn-cinematic-skip').click();
  await expect(page.getByTestId('hud')).toBeVisible();
  await page.waitForTimeout(550);
  await page.screenshot({ path: resolve(SHOT_DIR, '03_quiet_quay.png') });

  // Combat, Dodge, Parry in Quiet Quay Drowned Lane
  await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.warpRoom('quay_02_drowned_lane'));
  await page.waitForTimeout(700);
  if (await page.getByTestId('cinematic-overlay').isVisible().catch(() => false)) {
    await page.getByTestId('btn-cinematic-skip').click();
    await page.waitForTimeout(250);
  }
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(750);
  await page.keyboard.press('Space');
  await page.waitForTimeout(550);
  await page.keyboard.press('KeyJ');
  await page.waitForTimeout(90);
  await page.screenshot({ path: resolve(SHOT_DIR, '04_combat.png') });
  await page.keyboard.up('KeyD');

  await page.keyboard.press('KeyF');
  await page.waitForTimeout(75);
  await page.screenshot({ path: resolve(SHOT_DIR, '05_parry.png') });

  await page.keyboard.press('ShiftLeft');
  await page.waitForTimeout(80);
  await page.screenshot({ path: resolve(SHOT_DIR, '06_dodge.png') });

  // Lantern House Hub: NPC Dialogue, Inventory, Map
  await page.evaluate(() => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.warpRoom('quay_03_lantern_house'));
  await page.waitForTimeout(700);
  if (await page.getByTestId('cinematic-overlay').isVisible().catch(() => false)) {
    await page.getByTestId('btn-cinematic-skip').click();
    await page.waitForTimeout(220);
  }
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(950);
  await page.keyboard.up('KeyD');
  await page.keyboard.press('KeyE');
  await expect(page.getByTestId('dialogue-box')).toBeVisible();
  await page.screenshot({ path: resolve(SHOT_DIR, '07_npc_dialogue.png') });
  await page.keyboard.press('Space');

  await page.getByTestId('btn-hud-inv').click();
  await expect(page.getByTestId('inventory-modal')).toBeVisible();
  await page.screenshot({ path: resolve(SHOT_DIR, '08_inventory.png') });
  await page.keyboard.press('Escape');

  await page.getByTestId('btn-hud-map').click();
  await expect(page.getByTestId('map-modal')).toBeVisible();
  await page.screenshot({ path: resolve(SHOT_DIR, '09_map.png') });
  await page.keyboard.press('Escape');

  // Regional & Boss tour across all 5 regions (including real boss intro compositions!)
  const tour: Array<[string, string]> = [
    ['quay_08_broken_breakwater', '10_boss_ferryman.png'],
    ['cinder_02_smelting_nave', '11_cinderworks.png'],
    ['cinder_08_kiln_heart', '12_boss_brass_widow.png'],
    ['orchard_02_statue_glade', '13_pale_orchard.png'],
    ['orchard_07_ossuary_bough', '14_boss_thorn_shepherd.png'],
    ['archive_03_forgotten_gallery', '15_sunken_archive.png'],
    ['archive_07_rotunda_of_names', '16_boss_archivist.png'],
    ['belfry_05_nave_of_hours', '17_hollow_belfry.png'],
    ['belfry_06_registrar_throne', '18_boss_registrar.png'],
    ['belfry_07_buried_bell_heart', '19_first_listener.png'],
  ];

  for (const [roomId, shot] of tour) {
    await page.evaluate((rid) => (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__.warpRoom(rid), roomId);
    await page.waitForTimeout(850);
    await page.screenshot({ path: resolve(SHOT_DIR, shot) });
    if (await page.getByTestId('cinematic-overlay').isVisible().catch(() => false)) {
      await page.getByTestId('btn-cinematic-skip').click();
      await page.waitForTimeout(150);
    }
  }

  // Test all 3 Directed Ending Cinematics + Ending Screens at Dawn Promontory
  await page.evaluate(() => {
    const dbg = (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__;
    dbg.prepareTrueEnding();
    dbg.warpRoom('belfry_08_dawn_promontory');
  });
  await page.waitForTimeout(700);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(2400);
  await page.keyboard.up('KeyD');
  await page.keyboard.press('KeyE');
  await expect(page.getByTestId('ending-choice-modal')).toBeVisible();

  await page.locator('[data-ending="severance"]').click();
  await expect(page.getByTestId('cinematic-overlay')).toBeVisible();
  await page.getByTestId('btn-cinematic-skip').click();
  await expect(page.getByTestId('ending-modal')).toBeVisible();
  await page.screenshot({ path: resolve(SHOT_DIR, '20_ending_severance.png') });

  // Return to altar & inspect Refrain + Unstruck Hour
  await page.evaluate(() => {
    const dbg = (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__;
    dbg.prepareTrueEnding();
    dbg.warpRoom('belfry_08_dawn_promontory');
  });
  await page.waitForTimeout(650);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(2400);
  await page.keyboard.up('KeyD');
  await page.keyboard.press('KeyE');
  await expect(page.getByTestId('ending-choice-modal')).toBeVisible();
  await page.locator('[data-ending="refrain"]').click();
  await expect(page.getByTestId('cinematic-overlay')).toBeVisible();
  await page.getByTestId('btn-cinematic-skip').click();
  await expect(page.getByTestId('ending-modal')).toBeVisible();
  await page.screenshot({ path: resolve(SHOT_DIR, '21_ending_refrain.png') });

  await page.evaluate(() => {
    const dbg = (window as unknown as { __ABBA_DEBUG__: DebugBridge }).__ABBA_DEBUG__;
    dbg.prepareTrueEnding();
    dbg.warpRoom('belfry_08_dawn_promontory');
  });
  await page.waitForTimeout(650);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(2400);
  await page.keyboard.up('KeyD');
  await page.keyboard.press('KeyE');
  await expect(page.getByTestId('ending-choice-modal')).toBeVisible();
  await page.locator('[data-ending="unstruck_hour"]').click();
  await expect(page.getByTestId('cinematic-overlay')).toBeVisible();
  await page.waitForTimeout(1200);
  await page.getByTestId('btn-cinematic-skip').click();
  await expect(page.getByTestId('ending-modal')).toBeVisible();
  await page.screenshot({ path: resolve(SHOT_DIR, '22_ending_unstruck.png') });

  await page.getByRole('button', { name: 'View Credits' }).click();
  await expect(page.getByTestId('animated-credits')).toBeVisible();
  await page.screenshot({ path: resolve(SHOT_DIR, '23_animated_credits.png') });

  expect(errors).toEqual([]);
});
