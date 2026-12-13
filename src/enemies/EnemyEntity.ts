import Phaser from 'phaser';
import type { EnemyKind } from '../core/Types';
import { soundEngine } from '../audio/SoundEngine';
import { ENEMY_ARCHETYPES, type EnemyArchetype } from './EnemyData';

export type EnemyState = 'patrol' | 'chase' | 'telegraph' | 'attack' | 'recover' | 'stagger' | 'dead';

export class EnemyEntity {
  public readonly sprite: Phaser.Physics.Arcade.Sprite;
  public readonly body: Phaser.Physics.Arcade.Body;
  public readonly arch: EnemyArchetype;
  public hp: number;
  public state: EnemyState = 'patrol';
  public facing: 1 | -1 = -1;

  private stateTimerMs = 0;
  private patrolDir: 1 | -1 = 1;
  private patrolTimerMs = 1500;
  private idleVocalTimerMs = 2400 + Math.random() * 2800;
  private wasChasing = false;
  private spawnX: number;
  private spawnY: number;
  private currentAnim = '';
  private attackDidDamage = false;
  private revealed = true;

  public onDealDamageToPlayer?: (dmg: number, knockbackX: number, parriable: boolean, sourceX: number) => void;
  public onSpawnProjectile?: (x: number, y: number, vx: number, vy: number, dmg: number, frame: string) => void;
  public onDied?: (enemy: EnemyEntity) => void;
  public canStepTo?: (nextX: number, y: number) => boolean;

  constructor(private readonly scene: Phaser.Scene, public readonly kind: EnemyKind, x: number, y: number) {
    this.arch = ENEMY_ARCHETYPES[kind];
    this.hp = this.arch.maxHp;
    this.spawnX = x;
    this.spawnY = y;

    this.registerAnimations(scene, kind);
    this.sprite = scene.physics.add.sprite(x, y, 'enemies_world', `${kind}_idle_0`);
    this.sprite.setOrigin(0.5, 1);
    this.sprite.setDepth(6);
    if (scene.renderer.type === Phaser.WEBGL) {
      this.sprite.setLighting(true);
    }

    this.body = this.sprite.body as Phaser.Physics.Arcade.Body;
    this.body.setCollideWorldBounds(true);
    this.body.setSize(this.arch.bodyW, this.arch.bodyH);
    this.body.setOffset((this.sprite.width - this.arch.bodyW) / 2, this.sprite.height - this.arch.bodyH - 4);
    if (this.arch.flying) {
      this.body.setAllowGravity(false);
    }
    if (this.arch.ambusher) {
      this.revealed = false;
      this.sprite.setAlpha(0.35);
    }
    this.playAnim('idle');
  }

  private registerAnimations(scene: Phaser.Scene, kind: EnemyKind): void {
    const sets: Array<[string, number, number, boolean]> = [
      ['idle', 0, 2, true],
      ['move', 0, 3, true],
      ['telegraph', 0, 1, false],
      ['attack', 0, 2, false],
      ['hurt', 0, 1, false],
      ['death', 0, 2, false],
    ];
    for (const [st, s, e, rep] of sets) {
      const key = `${kind}_${st}`;
      if (scene.anims.exists(key)) continue;
      scene.anims.create({
        key,
        frames: scene.anims.generateFrameNames('enemies_world', { prefix: `${kind}_${st}_`, start: s, end: e }),
        frameRate: st === 'attack' || st === 'telegraph' ? 12 : 8,
        repeat: rep ? -1 : 0,
      });
    }
  }

  private playAnim(st: string, force = false): void {
    const key = `${this.kind}_${st}`;
    if (!force && this.currentAnim === key) return;
    this.currentAnim = key;
    this.sprite.play(key, !force);
  }

  public isAlive(): boolean {
    return this.state !== 'dead';
  }

  public receiveHit(
    rawDmg: number,
    attackerX: number,
    knockbackX: number,
    breaksShield: boolean
  ): { applied: boolean; damage: number; blocked: boolean } {
    if (this.state === 'dead') return { applied: false, damage: 0, blocked: false };

    // Shielded frontal block unless broken by heavy/charged/counter/stagger or flanking behind
    const attackFromFront = (attackerX > this.sprite.x && this.facing > 0) || (attackerX < this.sprite.x && this.facing < 0);
    if (this.arch.shielded && attackFromFront && !breaksShield && this.state !== 'stagger' && this.state !== 'recover') {
      soundEngine.playSfx('parry');
      this.flashTint(0x9fb2c7, 80);
      this.body.setVelocityX((attackerX < this.sprite.x ? 1 : -1) * 45);
      return { applied: true, damage: 0, blocked: true };
    }

    const armor = this.state === 'stagger' ? 0 : (this.arch.armor ?? 0);
    const dmg = Math.max(1, Math.round(rawDmg * (1 - armor)));
    this.hp = Math.max(0, this.hp - dmg);
    this.revealed = true;
    this.sprite.setAlpha(1);
    soundEngine.playSfx('hit');
    soundEngine.playEnemyVocal(this.kind, 'hurt');
    this.flashTint(0xffffff, 90);

    if (this.hp <= 0) {
      this.die();
      return { applied: true, damage: dmg, blocked: false };
    }

    this.body.setVelocityX(knockbackX * (this.arch.armor ? 0.45 : 0.9));
    if (this.state !== 'telegraph' && this.state !== 'attack') {
      this.state = 'stagger';
      this.stateTimerMs = 220;
      this.playAnim('hurt', true);
    }
    return { applied: true, damage: dmg, blocked: false };
  }

  public onParried(): void {
    this.state = 'stagger';
    this.stateTimerMs = 1100;
    this.attackDidDamage = true;
    this.body.setVelocityX(-this.facing * 120);
    this.flashTint(0x5ce6d0, 140);
    this.playAnim('hurt', true);
  }

  private die(): void {
    this.state = 'dead';
    this.body.setVelocity(0, 0);
    this.body.enable = false;
    soundEngine.playEnemyVocal(this.kind, 'death');
    this.playAnim('death', true);
    this.onDied?.(this);
    this.scene.tweens.add({
      targets: this.sprite,
      alpha: 0,
      duration: 500,
      delay: 200,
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
    if (this.state === 'dead' || !this.sprite.active) return;
    this.stateTimerMs -= dtMs;

    const dx = playerX - this.sprite.x;
    const dy = playerY - this.sprite.y;
    const dist = Math.hypot(dx, dy);

    if (this.state === 'stagger') {
      this.body.setVelocityX(this.body.velocity.x * 0.85);
      if (this.stateTimerMs <= 0) {
        this.state = 'chase';
      }
      return;
    }

    if (this.state === 'telegraph') {
      this.body.setVelocityX(0);
      if (this.arch.flying) this.body.setVelocityY(0);
      if (this.stateTimerMs <= 0) {
        this.enterAttack(dx, dy);
      }
      return;
    }

    if (this.state === 'attack') {
      if (!this.attackDidDamage) {
        if (this.arch.ranged) {
          this.attackDidDamage = true;
          const speed = 195;
          const len = Math.max(1, Math.hypot(dx, dy - 16));
          this.onSpawnProjectile?.(
            this.sprite.x + this.facing * 12,
            this.sprite.y - 18,
            (dx / len) * speed,
            ((dy - 16) / len) * speed,
            this.arch.damage,
            this.kind === 'shore_spitter' ? 'proj_echo' : 'proj_ember'
          );
        } else if (this.arch.exploder) {
          this.attackDidDamage = true;
          if (dist < 48) {
            this.onDealDamageToPlayer?.(this.arch.damage, Math.sign(dx || 1) * 180, false, this.sprite.x);
          }
          this.die();
          return;
        } else if (dist <= this.arch.attackRange + 14 && Math.abs(dy) < 42) {
          this.attackDidDamage = true;
          this.onDealDamageToPlayer?.(
            this.arch.damage,
            this.facing * 145,
            true,
            this.sprite.x
          );
        }
      }
      if (this.stateTimerMs <= 0) {
        this.state = 'recover';
        this.stateTimerMs = this.arch.recoverMs;
        this.body.setVelocityX(0);
        this.playAnim('idle');
      }
      return;
    }

    if (this.state === 'recover') {
      this.body.setVelocityX(this.body.velocity.x * 0.8);
      if (this.stateTimerMs <= 0) {
        this.state = dist <= this.arch.aggroRange ? 'chase' : 'patrol';
      }
      return;
    }

    // Patrol vs Chase
    if (dist <= this.arch.aggroRange) {
      if (!this.revealed) {
        this.revealed = true;
        this.sprite.setAlpha(1);
      }
      if (!this.wasChasing) {
        this.wasChasing = true;
        soundEngine.playEnemyVocal(this.kind, 'aggro');
      }
      this.state = 'chase';
      this.facing = dx >= 0 ? 1 : -1;
      this.sprite.setFlipX(this.facing < 0);

      // Teleport behind player for Mourning Weaver (clamped safely away from exit carves)
      if (this.arch.teleporter && dist > 110 && Math.random() < 0.015) {
        const tx = Phaser.Math.Clamp(playerX - Math.sign(dx || 1) * 52, 52, Math.max(120, this.scene.physics.world.bounds.width - 52));
        if (!this.canStepTo || this.canStepTo(tx, playerY)) {
          this.sprite.setPosition(tx, playerY);
          this.facing = playerX >= this.sprite.x ? 1 : -1;
          this.sprite.setFlipX(this.facing < 0);
        }
      }

      if (dist <= this.arch.attackRange && Math.abs(dy) < 58) {
        this.state = 'telegraph';
        this.stateTimerMs = this.arch.telegraphMs;
        this.flashTint(0xffcf5e, 100); // Readable amber attack telegraph
        soundEngine.playEnemyVocal(this.kind, 'telegraph');
        this.playAnim('telegraph', true);
      } else {
        const probeX = this.sprite.x + this.facing * 14;
        if (!this.arch.flying && this.canStepTo && !this.canStepTo(probeX, this.sprite.y)) {
          this.body.setVelocityX(0);
          this.playAnim('idle');
        } else {
          this.body.setVelocityX(this.facing * this.arch.speed);
          if (this.arch.flying) {
            const targetY = playerY - 26;
            this.body.setVelocityY(Phaser.Math.Clamp((targetY - this.sprite.y) * 2.2, -70, 70));
          }
          this.playAnim('move');
        }
      }
    } else {
      this.wasChasing = false;
      this.state = 'patrol';
      this.patrolTimerMs -= dtMs;
      this.idleVocalTimerMs -= dtMs;
      if (this.idleVocalTimerMs <= 0) {
        this.idleVocalTimerMs = 2800 + Math.random() * 3200;
        if (dist < 280) {
          soundEngine.playEnemyVocal(this.kind, 'idle');
        }
      }
      const aheadUnsafe = !this.arch.flying && this.canStepTo && !this.canStepTo(this.sprite.x + this.patrolDir * 14, this.sprite.y);
      if (aheadUnsafe || this.patrolTimerMs <= 0 || this.body.blocked.left || this.body.blocked.right) {
        this.patrolDir = this.patrolDir > 0 ? -1 : 1;
        this.patrolTimerMs = 1600;
      }
      if (Math.abs(this.sprite.x - this.spawnX) > 90) {
        this.patrolDir = this.sprite.x > this.spawnX ? -1 : 1;
      }
      this.facing = this.patrolDir;
      this.sprite.setFlipX(this.facing < 0);
      if (!this.arch.flying && this.canStepTo && !this.canStepTo(this.sprite.x + this.patrolDir * 14, this.sprite.y)) {
        this.body.setVelocityX(0);
      } else {
        this.body.setVelocityX(this.patrolDir * this.arch.speed * 0.55);
      }
      if (this.arch.flying) {
        this.body.setVelocityY(Math.sin(this.scene.time.now * 0.004) * 18 + (this.spawnY - this.sprite.y) * 0.8);
      }
      this.playAnim('move');
    }
  }

  private enterAttack(dx: number, dy: number): void {
    this.state = 'attack';
    this.stateTimerMs = this.arch.attackMs;
    this.attackDidDamage = false;
    this.facing = dx >= 0 ? 1 : -1;
    this.sprite.setFlipX(this.facing < 0);

    if (this.arch.charger) {
      this.body.setVelocityX(this.facing * this.arch.speed * 1.9);
    } else if (this.arch.flying && !this.arch.ranged) {
      const len = Math.max(1, Math.hypot(dx, dy));
      this.body.setVelocity((dx / len) * 200, (dy / len) * 160);
    } else {
      this.body.setVelocityX(this.facing * 55);
    }
    soundEngine.playEnemyVocal(this.kind, 'attack');
    this.playAnim('attack', true);
  }
}
