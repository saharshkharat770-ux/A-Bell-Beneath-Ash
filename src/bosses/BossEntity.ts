import Phaser from 'phaser';
import type { BossId } from '../core/Types';
import { soundEngine } from '../audio/SoundEngine';
import { BOSS_SPECS, type BossSpec } from './BossData';

export type BossState = 'idle' | 'approach' | 'telegraph' | 'attack' | 'recover' | 'phase_shift' | 'dead';
export type BossAttackPattern = 'sweep' | 'slam' | 'barrage' | 'dash';

export class BossEntity {
  public readonly sprite: Phaser.Physics.Arcade.Sprite;
  public readonly body: Phaser.Physics.Arcade.Body;
  public readonly spec: BossSpec;
  public hp: number;
  public phase = 1;
  public state: BossState = 'idle';
  public facing: 1 | -1 = -1;

  private stateTimerMs = 800;
  private pattern: BossAttackPattern = 'sweep';
  private attackHitDone = false;
  private currentAnim = '';
  private arenaMinX = 48;
  private arenaMaxX = 960;

  public onDealDamageToPlayer?: (dmg: number, knockbackX: number, parriable: boolean, sourceX: number) => void;
  public onSpawnProjectile?: (x: number, y: number, vx: number, vy: number, dmg: number, frame: string) => void;
  public onShockwave?: (x: number, y: number, dmg: number) => void;
  public onPhaseChanged?: (phase: number) => void;
  public onDefeated?: (boss: BossEntity) => void;

  constructor(
    private readonly scene: Phaser.Scene,
    public readonly id: BossId,
    x: number,
    y: number,
    deferIntroAudio = false
  ) {
    this.spec = BOSS_SPECS[id];
    this.hp = this.spec.maxHp;

    this.registerAnimations(scene, id);
    const texKey = `boss_${id}`;
    this.sprite = scene.physics.add.sprite(x, y, texKey, `${id}_idle_0`);
    this.sprite.setOrigin(0.5, 128 / 140);
    this.sprite.setDepth(6);
    if (scene.renderer.type === Phaser.WEBGL) {
      this.sprite.setLighting(true);
    }

    this.body = this.sprite.body as Phaser.Physics.Arcade.Body;
    this.body.setCollideWorldBounds(true);
    this.body.setSize(this.spec.bodyW, this.spec.bodyH);
    this.body.setOffset((160 - this.spec.bodyW) / 2, 128 - this.spec.bodyH);
    this.playAnim('idle');
    if (!deferIntroAudio) {
      soundEngine.playSfx('boss_roar');
      soundEngine.playBossVocal(id, 'intro');
    }
  }

  public setArenaBounds(minX: number, maxX: number): void {
    this.arenaMinX = minX;
    this.arenaMaxX = maxX;
  }

  private cinematicPaused = false;

  public setCinematicPaused(paused: boolean): void {
    this.cinematicPaused = paused;
    if (paused && this.body) {
      this.body.setVelocityX(0);
    } else if (!paused && this.state !== 'dead') {
      // Fair post-cutscene grace window so boss never hits on frame 1 after control returns
      this.state = 'recover';
      this.stateTimerMs = 520;
    }
  }

  public triggerCinematicAnim(st: 'idle' | 'telegraph' | 'attack' | 'phase2' | 'hurt' | 'death'): void {
    this.playAnim(st, true);
  }

  private registerAnimations(scene: Phaser.Scene, id: BossId): void {
    const tex = `boss_${id}`;
    const sets: Array<[string, number, number, boolean]> = [
      ['idle', 0, 3, true],
      ['telegraph', 0, 2, false],
      ['attack', 0, 3, false],
      ['phase2', 0, 2, true],
      ['hurt', 0, 1, false],
      ['death', 0, 3, false],
    ];
    for (const [st, s, e, rep] of sets) {
      const key = `b_${id}_${st}`;
      if (scene.anims.exists(key)) continue;
      scene.anims.create({
        key,
        frames: scene.anims.generateFrameNames(tex, { prefix: `${id}_${st}_`, start: s, end: e }),
        frameRate: st === 'attack' || st === 'telegraph' ? 11 : 7,
        repeat: rep ? -1 : 0,
      });
    }
  }

  private playAnim(st: string, force = false): void {
    const key = `b_${this.id}_${st}`;
    if (!force && this.currentAnim === key) return;
    this.currentAnim = key;
    this.sprite.play(key, !force);
  }

  public isAlive(): boolean {
    return this.state !== 'dead';
  }

  public receiveHit(rawDmg: number): number {
    if (this.state === 'dead') return 0;
    const dmg = Math.max(1, Math.round(rawDmg));
    this.hp = Math.max(0, this.hp - dmg);
    soundEngine.playSfx('hit');
    this.flashTint(0xffffff, 80);

    const ratio = this.hp / this.spec.maxHp;
    const targetPhase = this.spec.phases === 3
      ? (ratio <= 0.35 ? 3 : ratio <= 0.7 ? 2 : 1)
      : (ratio <= 0.5 ? 2 : 1);

    if (this.hp <= 0) {
      this.die();
      return dmg;
    }

    if (targetPhase > this.phase) {
      this.phase = targetPhase;
      this.state = 'phase_shift';
      this.stateTimerMs = 650;
      this.body.setVelocityX(0);
      soundEngine.playSfx('boss_roar');
      soundEngine.playBossVocal(this.id, 'phase2');
      this.playAnim('phase2', true);
      this.onPhaseChanged?.(this.phase);
    } else {
      soundEngine.playBossVocal(this.id, 'hurt');
    }
    return dmg;
  }

  public onParried(): void {
    this.state = 'recover';
    this.stateTimerMs = 1150; // Meaningful counterattack recovery window
    this.attackHitDone = true;
    this.body.setVelocityX(-this.facing * 90);
    this.flashTint(0x5ce6d0, 150);
    this.playAnim('hurt', true);
  }

  private die(): void {
    this.state = 'dead';
    this.body.setVelocity(0, 0);
    this.body.enable = false;
    soundEngine.playSfx('bell');
    soundEngine.playBossVocal(this.id, 'death');
    this.playAnim('death', true);
    this.onDefeated?.(this);
    this.scene.tweens.add({
      targets: this.sprite,
      alpha: 0,
      duration: 950,
      delay: 650,
      onComplete: () => this.sprite.destroy(),
    });
  }

  private flashTint(color: number, ms: number): void {
    this.sprite.setTint(color).setTintMode(Phaser.TintModes.FILL);
    this.scene.time.delayedCall(ms, () => {
      if (!this.sprite.active) return;
      this.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    });
  }

  public update(dtMs: number, playerX: number, playerY: number): void {
    if (this.state === 'dead' || this.cinematicPaused || !this.sprite.active) return;
    if (this.sprite.x < this.arenaMinX) {
      this.sprite.setX(this.arenaMinX);
      if (this.body.velocity.x < 0) this.body.setVelocityX(0);
    } else if (this.sprite.x > this.arenaMaxX) {
      this.sprite.setX(this.arenaMaxX);
      if (this.body.velocity.x > 0) this.body.setVelocityX(0);
    }
    this.stateTimerMs -= dtMs;
    const dx = playerX - this.sprite.x;
    const dy = playerY - this.sprite.y;
    const dist = Math.hypot(dx, dy);

    if (this.state === 'phase_shift') {
      this.body.setVelocityX(0);
      if (this.stateTimerMs <= 0) {
        this.state = 'recover';
        this.stateTimerMs = 400;
      }
      return;
    }

    if (this.state === 'idle' || this.state === 'recover') {
      this.body.setVelocityX(this.body.velocity.x * 0.85);
      if (this.stateTimerMs <= 0) {
        this.state = 'approach';
        this.stateTimerMs = 1800;
      }
      return;
    }

    if (this.state === 'approach') {
      this.facing = dx >= 0 ? 1 : -1;
      this.sprite.setFlipX(this.facing < 0);
      const spd = this.spec.moveSpeed * (1 + (this.phase - 1) * 0.18);
      this.body.setVelocityX(this.facing * spd);
      this.playAnim(this.phase >= 2 ? 'phase2' : 'idle');

      if (dist <= 95 || this.stateTimerMs <= 0) {
        this.chooseTelegraph(dist);
      }
      return;
    }

    if (this.state === 'telegraph') {
      this.body.setVelocityX(0);
      if (this.stateTimerMs <= 0) {
        this.enterAttack(dx);
      }
      return;
    }

    if (this.state === 'attack') {
      if (!this.attackHitDone) {
        if (this.pattern === 'barrage') {
          this.attackHitDone = true;
          const count = 2 + this.phase;
          const frame = this.id === 'brass_widow' ? 'proj_ember' : 'proj_echo';
          for (let i = 0; i < count; i++) {
            const spread = (i - (count - 1) / 2) * 0.28;
            const baseAng = Math.atan2(dy - 24, dx);
            const ang = baseAng + spread;
            this.onSpawnProjectile?.(
              this.sprite.x + this.facing * 24,
              this.sprite.y - 46,
              Math.cos(ang) * 185,
              Math.sin(ang) * 185,
              Math.round(this.spec.baseDamage * 0.85),
              frame
            );
          }
        } else if (this.pattern === 'slam') {
          this.attackHitDone = true;
          soundEngine.playSfx('heavy');
          this.onShockwave?.(this.sprite.x + this.facing * 24, this.sprite.y, this.spec.baseDamage);
          if (dist < 102 && Math.abs(dy) < 70) {
            this.onDealDamageToPlayer?.(this.spec.baseDamage, this.facing * 190, true, this.sprite.x);
          }
        } else {
          // sweep or dash: rolling past behind the boss evades wide forward sweeps
          if (dist < 94 && Math.abs(dy) < 78 && (dist < 38 || Math.sign(dx || this.facing) === this.facing || this.pattern === 'dash')) {
            this.attackHitDone = true;
            this.onDealDamageToPlayer?.(this.spec.baseDamage, this.facing * 175, true, this.sprite.x);
          }
        }
      }
      if (this.stateTimerMs <= 0) {
        this.body.setVelocityX(0);
        this.state = 'recover';
        // Meaningful readable recovery punish window
        this.stateTimerMs = Math.max(540, 860 - (this.phase - 1) * 140);
        this.playAnim(this.phase >= 2 ? 'phase2' : 'idle');
      }
    }
  }

  private chooseTelegraph(dist: number): void {
    const roll = Math.random();
    if (dist > 135) {
      this.pattern = roll < 0.55 ? 'barrage' : 'dash';
    } else if (roll < 0.45) {
      this.pattern = 'sweep';
    } else if (roll < 0.78) {
      this.pattern = 'slam';
    } else {
      this.pattern = 'barrage';
    }

    this.state = 'telegraph';
    this.stateTimerMs = Math.max(360, 560 - (this.phase - 1) * 75);
    this.flashTint(0xffcf5e, 140);
    soundEngine.playBossVocal(this.id, 'telegraph');
    this.playAnim('telegraph', true);
  }

  private enterAttack(dx: number): void {
    this.state = 'attack';
    this.attackHitDone = false;
    this.facing = dx >= 0 ? 1 : -1;
    this.sprite.setFlipX(this.facing < 0);
    this.stateTimerMs = this.pattern === 'dash' ? 420 : 340;
    if (this.pattern === 'dash') {
      this.body.setVelocityX(this.facing * 265);
    } else if (this.pattern === 'sweep') {
      this.body.setVelocityX(this.facing * 85);
    }
    soundEngine.playSfx('slash');
    soundEngine.playBossVocal(this.id, 'attack');
    this.playAnim('attack', true);
  }
}
