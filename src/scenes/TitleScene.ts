import Phaser from 'phaser';
import { CINEMATIC_SCENES } from '../cinematics/CinematicData';
import { GAME_HEIGHT, GAME_WIDTH } from '../core/GameConfig';
import { createNewSaveData, gameState } from '../core/GameState';
import { crazyGames } from '../crazygames/CrazyGamesAdapter';
import { soundEngine } from '../audio/SoundEngine';
import { SaveSystem } from '../save/SaveSystem';
import type { UIManager } from '../ui/UIManager';

export class TitleScene extends Phaser.Scene {
  private sky!: Phaser.GameObjects.TileSprite;
  private arch!: Phaser.GameObjects.TileSprite;
  private mid!: Phaser.GameObjects.TileSprite;
  private maraPreview?: Phaser.GameObjects.Sprite;

  constructor() {
    super({ key: 'TitleScene' });
  }

  public create(): void {
    crazyGames.gameplayStop();
    soundEngine.setMusicTheme('menu');

    this.sky = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, 'bg_quay_sky').setOrigin(0).setDepth(0);
    this.arch = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, 'bg_quay_arch').setOrigin(0).setDepth(1);
    this.mid = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, 'bg_quay_mid').setOrigin(0).setDepth(2);

    // Animated Mara silhouette standing on the dark shore below title crest
    if (!this.anims.exists('title_mara_idle')) {
      this.anims.create({
        key: 'title_mara_idle',
        frames: this.anims.generateFrameNames('mara', { prefix: 'mara_idle_', start: 0, end: 5 }),
        frameRate: 8,
        repeat: -1,
      });
    }
    this.maraPreview = this.add.sprite(116, 294, 'mara', 'mara_idle_0').setDepth(4);
    this.maraPreview.play('title_mara_idle');

    // Atmospheric rain overlay
    if (this.textures.exists('vfx')) {
      this.add.particles(0, 0, 'vfx', {
        frame: 'rain_drop',
        x: { min: 0, max: GAME_WIDTH + 80 },
        y: -10,
        lifespan: 1200,
        speedY: { min: 220, max: 310 },
        speedX: { min: -45, max: -25 },
        alpha: { start: 0.45, end: 0.05 },
        quantity: 2,
        frequency: 45,
      }).setDepth(5);
    }

    if (this.renderer.type === Phaser.WEBGL) {
      this.cameras.main.filters.external.addVignette(0.5, 0.5, 0.7, 0.4);
    }

    const ui = this.registry.get('ui') as UIManager;
    ui.onStartNewGame = async () => {
      await SaveSystem.clearSave();
      gameState.save = createNewSaveData();
      gameState.currentSpawn = 'default';
      await SaveSystem.writeSave(gameState.save);
      ui.setHasExistingSave(true);
      this.scene.start('GameScene', {
        showOpening: true,
        autoStartCinematic: 'opening_last_toll',
        roomId: 'quay_01_washed_shore',
      });
    };
    ui.onContinueGame = async () => {
      const { save, recovered } = await SaveSystem.loadSave();
      gameState.save = save;
      gameState.currentSpawn = 'default';
      if (recovered) {
        ui.toast('Recovered campaign progress safely.');
      }
      this.scene.start('GameScene', { showOpening: false });
    };
    ui.onReplayCinematic = async (sceneId: string) => {
      const { save } = await SaveSystem.loadSave();
      gameState.save = save;
      const def = CINEMATIC_SCENES[sceneId];
      this.scene.start('GameScene', {
        roomId: def?.roomId ?? gameState.save.currentRoom,
        replayCinematicId: sceneId,
        returnToTitleOnReplayEnd: true,
      });
    };

    void SaveSystem.hasExistingSave().then((has) => ui.setHasExistingSave(has));
    ui.showTitle();

    const onTitleKeyDown = (e: KeyboardEvent) => {
      if (ui.handleGlobalKeyDown(e)) return;
      if (e.code === 'Escape' && ui.activeModal !== 'title' && ui.activeModal !== 'none') {
        soundEngine.playSfx('ui');
        ui.showTitle();
      }
    };
    window.addEventListener('keydown', onTitleKeyDown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('keydown', onTitleKeyDown);
    });
  }

  public update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.sky.tilePositionX += 6 * dt;
    this.arch.tilePositionX += 11 * dt;
    this.mid.tilePositionX += 18 * dt;
  }
}
