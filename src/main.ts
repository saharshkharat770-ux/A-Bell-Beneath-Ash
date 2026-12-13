import './ui/styles.css';
import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './core/GameConfig';
import { BootScene } from './scenes/BootScene';
import { PreloaderScene } from './scenes/PreloaderScene';
import { TitleScene } from './scenes/TitleScene';
import { GameScene } from './scenes/GameScene';
import { UIManager } from './ui/UIManager';

(window as unknown as { __ABBA_BOOTED__?: boolean }).__ABBA_BOOTED__ = true;

const showBootError = (msg: string) => {
  const el = document.getElementById('ui-overlay');
  if (el) {
    el.innerHTML = `<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#07080d;color:#eae1d3;font-family:Georgia,serif;padding:24px;text-align:center;"><div style="max-width:520px;border:1px solid #9c7a42;padding:20px;background:#0f131d;"><h2 style="color:#d4b168;margin-top:0;">A BELL BENEATH ASH</h2><p>${msg}</p></div></div>`;
  }
};

if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
  showBootError('Browser security blocks local <code>file://</code> asset loading. Double-click <strong>Play_A_Bell_Beneath_Ash.bat</strong> for PC testing, or upload <strong>release/a-bell-beneath-ash-crazygames.zip</strong> to CrazyGames.');
} else {
  const ui = new UIManager();

  const makeConfig = (renderType: number): Phaser.Types.Core.GameConfig => ({
    type: renderType,
    parent: 'game-container',
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#07080d',
    render: {
      pixelArt: true,
      roundPixels: true,
      antialias: false,
      antialiasGL: false,
      maxLights: 20,
    },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: GAME_WIDTH,
      height: GAME_HEIGHT,
    },
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { x: 0, y: 960 },
        debug: false,
      },
    },
    input: {
      gamepad: true,
    },
    scene: [BootScene, PreloaderScene, TitleScene, GameScene],
  });

  let game: Phaser.Game;
  try {
    game = new Phaser.Game(makeConfig(Phaser.AUTO));
  } catch {
    game = new Phaser.Game(makeConfig(Phaser.CANVAS));
  }
  game.registry.set('ui', ui);
}
