import Phaser from 'phaser';
import { crazyGames } from '../crazygames/CrazyGamesAdapter';
import { gameState } from '../core/GameState';
import { SaveSystem } from '../save/SaveSystem';
import { soundEngine } from '../audio/SoundEngine';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  public create(): void {
    gameState.settings = SaveSystem.loadSettings();
    soundEngine.bindSettings(gameState.settings);
    crazyGames.onPlatformMuteChange((muted) => {
      soundEngine.setPlatformMuted(muted);
    });
    void crazyGames.init();
    this.scene.start('PreloaderScene');
  }
}
