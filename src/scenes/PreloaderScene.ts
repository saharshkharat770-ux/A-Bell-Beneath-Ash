import Phaser from 'phaser';
import { createNewSaveData, gameState } from '../core/GameState';
import { crazyGames } from '../crazygames/CrazyGamesAdapter';
import type { RoomManifestEntry } from '../core/Types';
import { SaveSystem } from '../save/SaveSystem';
import { worldRegistry } from '../world/WorldRegistry';

export class PreloaderScene extends Phaser.Scene {
  constructor() {
    super({ key: 'PreloaderScene' });
  }

  public preload(): void {
    crazyGames.loadingStart();

    const w = this.scale.width;
    const h = this.scale.height;
    this.add.text(w / 2, h / 2 - 22, 'A BELL BENEATH ASH', {
      fontFamily: 'Georgia, serif',
      fontSize: '18px',
      color: '#d4b168',
    }).setOrigin(0.5);
    const barBg = this.add.rectangle(w / 2, h / 2 + 8, 240, 8, 0x181c26).setStrokeStyle(1, 0x9c7a42);
    const barFill = this.add.rectangle(barBg.x - 118, barBg.y, 4, 4, 0x5ce6d0).setOrigin(0, 0.5);
    this.load.on(Phaser.Loader.Events.PROGRESS, (p: number) => {
      barFill.width = Math.max(4, Math.round(236 * p));
    });
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (fileObj: { key?: string; url?: string }) => {
      const uiEl = document.getElementById('ui-overlay');
      if (uiEl) {
        uiEl.innerHTML = `<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#07080d;color:#eae1d3;font-family:Georgia,serif;padding:24px;text-align:center;"><div style="max-width:520px;border:1px solid #9c7a42;padding:20px;background:#0f131d;"><h2 style="color:#d4b168;margin-top:0;">ASSET LOAD FAILED</h2><p>Could not load <code>${String(fileObj?.url ?? fileObj?.key ?? 'resource')}</code>. Verify all files inside <code>dist/assets/</code> were uploaded alongside <code>index.html</code>.</p></div></div>`;
      }
    });

    // Priority 0 & 1: Core gameplay, Mara Venn, Quiet Quay vertical slice, UI/VFX & World Manifest
    this.load.json('world_manifest', 'assets/maps/world_manifest.json');
    this.load.atlas('mara', ['assets/characters/mara.png', 'assets/characters/mara_n.png'], 'assets/characters/mara.json');
    this.load.atlas('npcs', ['assets/characters/npcs.png', 'assets/characters/npcs_n.png'], 'assets/characters/npcs.json');
    this.load.atlas('props', ['assets/environments/props.png', 'assets/environments/props_n.png'], 'assets/environments/props.json');
    this.load.atlas('enemies_world', ['assets/enemies/enemies_world.png', 'assets/enemies/enemies_world_n.png'], 'assets/enemies/enemies_world.json');
    this.load.atlas('vfx', 'assets/effects/vfx.png', 'assets/effects/vfx.json');

    // Opening region (Quiet Quay) — Priority 1 immediate assets
    this.load.image('tiles_quay', ['assets/tilesets/tiles_quay.png', 'assets/tilesets/tiles_quay_n.png']);
    this.load.image('bg_quay_sky', 'assets/backgrounds/bg_quay_sky.png');
    this.load.image('bg_quay_arch', 'assets/backgrounds/bg_quay_arch.png');
    this.load.image('bg_quay_mid', 'assets/backgrounds/bg_quay_mid.png');
    this.load.atlas('boss_ferryman', ['assets/bosses/boss_ferryman.png', 'assets/bosses/boss_ferryman_n.png'], 'assets/bosses/boss_ferryman.json');

    this.load.tilemapTiledJSON('quay_01_washed_shore', 'assets/maps/quay_01_washed_shore.json');
    this.load.tilemapTiledJSON('quay_02_drowned_lane', 'assets/maps/quay_02_drowned_lane.json');
    this.load.tilemapTiledJSON('quay_03_lantern_house', 'assets/maps/quay_03_lantern_house.json');
  }

  public create(): void {
    const manifest = this.cache.json.get('world_manifest') as Record<string, RoomManifestEntry>;
    if (manifest) {
      worldRegistry.setManifest(manifest);
    }

    const forceMenu = typeof window !== 'undefined' && window.location.search.includes('menu=1');
    void SaveSystem.hasExistingSave().then((hasSave) => {
      crazyGames.loadingStop();
      if (!hasSave && !forceMenu) {
        // Fresh launch opens straight into the directed opening film ("THE LAST TOLL") with no static menu
        gameState.save = createNewSaveData();
        gameState.currentSpawn = 'default';
        this.scene.start('GameScene', {
          showOpening: true,
          autoStartCinematic: 'opening_last_toll',
          roomId: 'quay_01_washed_shore',
        });
      } else {
        if (hasSave) {
          void SaveSystem.loadSave().then(({ save }) => {
            gameState.save = save;
            this.scene.start('TitleScene');
          });
        } else {
          this.scene.start('TitleScene');
        }
      }
    });
  }
}
