import Phaser from 'phaser';
import { getDiagLogs } from '../player/PlayerStateMachine';

export interface DebugSnapshot {
  roomId: string;
  playerX: number;
  playerY: number;
  vx: number;
  vy: number;
  lifecycleState: string;
  anim: string;
  blocked: string;
  activeKeys: string[];
  interaction: string;
  bossInfo: string;
  playerRect: Phaser.Geom.Rectangle;
  enemyRects: Phaser.Geom.Rectangle[];
  bossRect: Phaser.Geom.Rectangle | null;
  sealRects: Phaser.Geom.Rectangle[];
  exitRects: Phaser.Geom.Rectangle[];
  interactRects: Phaser.Geom.Rectangle[];
  terrainTiles: Array<{ x: number; y: number; w: number; h: number }>;
  cameraRect: Phaser.Geom.Rectangle;
}

export class DebugOverlay {
  private enabled = false;
  private gfx: Phaser.GameObjects.Graphics | null = null;
  private text: Phaser.GameObjects.Text | null = null;

  constructor(private readonly scene: Phaser.Scene) {
    if (!import.meta.env.DEV) return;
    this.gfx = scene.add.graphics().setDepth(900).setVisible(false);
    this.text = scene.add
      .text(8, 8, '', {
        fontFamily: 'Consolas, monospace',
        fontSize: '9px',
        color: '#d2fff6',
        backgroundColor: 'rgba(6, 9, 14, 0.84)',
        padding: { x: 6, y: 4 },
      })
      .setScrollFactor(0)
      .setDepth(901)
      .setVisible(false);
  }

  public isEnabled(): boolean {
    return import.meta.env.DEV && this.enabled;
  }

  public toggle(): boolean {
    if (!import.meta.env.DEV) return false;
    this.enabled = !this.enabled;
    this.gfx?.setVisible(this.enabled);
    this.text?.setVisible(this.enabled);
    if (!this.enabled) {
      this.gfx?.clear();
    }
    return this.enabled;
  }

  public render(snap: DebugSnapshot): void {
    if (!import.meta.env.DEV || !this.enabled || !this.gfx || !this.text) return;
    const g = this.gfx;
    g.clear();

    // Solid terrain tiles near Mara
    g.lineStyle(1, 0x3b82f6, 0.55);
    for (const t of snap.terrainTiles) {
      g.strokeRect(t.x, t.y, t.w, t.h);
    }

    // Interactables (Shrines / NPCs)
    g.lineStyle(1, 0x34d399, 0.8);
    for (const r of snap.interactRects) {
      g.strokeRect(r.x, r.y, r.width, r.height);
    }

    // Exits & Boss Seals
    g.lineStyle(1, 0xfbbf24, 0.85);
    for (const r of snap.exitRects) {
      g.strokeRect(r.x, r.y, r.width, r.height);
    }
    g.lineStyle(2, 0xf43f5e, 0.95);
    for (const r of snap.sealRects) {
      g.strokeRect(r.x, r.y, r.width, r.height);
    }

    // Enemies & Boss
    g.lineStyle(1, 0xf59e0b, 0.9);
    for (const r of snap.enemyRects) {
      g.strokeRect(r.x, r.y, r.width, r.height);
    }
    if (snap.bossRect) {
      g.lineStyle(2, 0xef4444, 0.95);
      g.strokeRect(snap.bossRect.x, snap.bossRect.y, snap.bossRect.width, snap.bossRect.height);
    }

    // Camera viewport frame
    g.lineStyle(1, 0xc084fc, 0.5);
    g.strokeRect(snap.cameraRect.x + 1, snap.cameraRect.y + 1, snap.cameraRect.width - 2, snap.cameraRect.height - 2);

    // Player physics box
    g.lineStyle(1.5, 0x5ce6d0, 1);
    g.strokeRect(snap.playerRect.x, snap.playerRect.y, snap.playerRect.width, snap.playerRect.height);

    const logs = getDiagLogs().slice(-5);
    this.text.setText([
      `DEBUG [F3] ${snap.roomId} | (${snap.playerX.toFixed(0)}, ${snap.playerY.toFixed(0)}) v=(${snap.vx.toFixed(0)}, ${snap.vy.toFixed(0)})`,
      `State=${snap.lifecycleState} | Anim=${snap.anim} | Blocked=${snap.blocked || 'none'}`,
      `Keys=[${snap.activeKeys.join(',')}] | Interact=${snap.interaction || 'none'} | Boss=${snap.bossInfo || 'none'}`,
      `FPS=${Math.round(this.scene.game.loop.actualFps)}`,
      ...logs,
    ]);
  }

  public destroy(): void {
    this.gfx?.destroy();
    this.text?.destroy();
    this.gfx = null;
    this.text = null;
  }
}
