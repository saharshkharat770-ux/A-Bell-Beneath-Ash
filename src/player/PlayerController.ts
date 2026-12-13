import Phaser from 'phaser';
import {
  ATTACK_SPECS,
  COMBAT_TIMING,
  computeDamage,
  getAttackHitbox,
  type AttackId,
} from '../combat/CombatData';
import { PHYSICS_CONFIG } from '../core/GameConfig';
import { gameState } from '../core/GameState';
import { soundEngine } from '../audio/SoundEngine';
import { createKinematicState, stepPlayerKinematics, type KinematicState } from './PlayerPhysics';
import {
  canTransitionLifecycle,
  recordDiagLog,
  resolveFreeLifecycleState,
  type PlayerLifecycleState,
} from './PlayerStateMachine';

export type PlayerActionState =
  | 'free'
  | 'attack'
  | 'dodge'
  | 'cinderstep'
  | 'tidegrip'
  | 'bellfall'
  | 'parry'
  | 'heal'
  | 'hurt'
  | 'dead';

export interface PlayerInputSnapshot {
  moveX: number;
  downHeld: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  jumpJustReleased: boolean;
  lightJustPressed: boolean;
  heavyHeld: boolean;
  heavyJustPressed: boolean;
  heavyJustReleased: boolean;
  dodgeJustPressed: boolean;
  parryJustPressed: boolean;
  healJustPressed: boolean;
  cinderJustPressed: boolean;
  tidegripJustPressed: boolean;
  echoSightJustPressed: boolean;
}

export class PlayerController {
  public readonly sprite: Phaser.Physics.Arcade.Sprite;
  public readonly body: Phaser.Physics.Arcade.Body;
  public readonly lanternGlow?: Phaser.GameObjects.PointLight;
  public readonly lanternLight?: Phaser.GameObjects.Light;

  public facing: 1 | -1 = 1;
  public state: PlayerActionState = 'free';
  public lifecycleState: PlayerLifecycleState = 'Idle';
  public passiveMode: 'AtShrine' | 'InDialogue' | 'Interacting' | 'Paused' | 'Respawning' | null = null;
  public kinematics: KinematicState = createKinematicState();
  public inWater = false;
  public echoSightTimerMs = 0;
  public dropThroughMs = 0;

  private currentAnim = '';
  private invulnMs = 0;
  private parryCooldownMs = 0;
  private parryActiveMs = 0;
  private counterWindowMs = 0;
  private perfectDodgeWindowMs = 0;
  private actionTimerMs = 0;
  private attackElapsedMs = 0;
  private activeAttack: AttackId | null = null;
  private comboStep = 0;
  private comboResetMs = 0;
  private queuedLight = false;
  private queuedDodge = false;
  private heavyHoldMs = 0;
  private heavyChargeCued = false;
  private tidegripTimerMs = 0;
  private tidegripBlockedMs = 0;
  private idleLookTimerMs = 4200;
  private stepSoundTimerMs = 0;
  private lowHpWarned = false;
  private hitTargetsThisSwing = new Set<object>();
  private airCinderUsed = false;
  private tidegripTarget: { x: number; y: number } | null = null;
  private wasOnFloor = false;
  private landAnimMs = 0;

  public onAttackHit?: (
    attackId: AttackId,
    rect: Phaser.Geom.Rectangle,
    damage: number,
    breaksShield: boolean,
    hitSet: Set<object>
  ) => void;
  public onChargedWave?: (x: number, y: number, facing: 1 | -1, damage: number) => void;
  public onBellfallImpact?: (x: number, y: number, damage: number) => void;
  public onEchoSightPulse?: (active: boolean) => void;
  public onCombatVocalEvent?: (event: 'hurt' | 'low_hp' | 'parry') => void;
  public onDeathFinished?: () => void;
  public findNearestAnchor?: (x: number, y: number) => { x: number; y: number } | null;

  constructor(private readonly scene: Phaser.Scene, x: number, y: number) {
    this.registerAnimations(scene);
    this.sprite = scene.physics.add.sprite(x, y, 'mara', 'mara_idle_0');
    this.sprite.setOrigin(0.5, 61 / 72);
    this.sprite.setDepth(6);
    if (scene.renderer.type === Phaser.WEBGL) {
      this.sprite.setLighting(true);
      if (scene.lights.active) {
        this.lanternLight = scene.lights.addLight(x, y - 22, 165, 0xffc66e, 1.45);
      }
      this.lanternGlow = scene.add.pointlight(x, y - 22, 0xffaa3b, 38, 0.24, 0.08).setDepth(8);
    }

    this.body = this.sprite.body as Phaser.Physics.Arcade.Body;
    this.body.setAllowGravity(false); // Custom fixed-timestep kinematics controls gravity cleanly
    this.body.setCollideWorldBounds(true);
    this.body.setSize(16, 36);
    this.body.setOffset(28, 25);
    this.body.setMaxVelocity(600, 600);
    this.playAnim('mara_idle', true);
  }

  private registerAnimations(scene: Phaser.Scene): void {
    const specs: Array<[string, string, number, number, number]> = [
      ['mara_idle', 'mara_idle_', 0, 5, 8],
      ['mara_run', 'mara_run_', 0, 7, 13],
      ['mara_jump', 'mara_jump_', 0, 2, 10],
      ['mara_fall', 'mara_fall_', 0, 2, 10],
      ['mara_land', 'mara_land_', 0, 2, 14],
      ['mara_wall', 'mara_wall_', 0, 1, 8],
      ['mara_dodge', 'mara_dodge_', 0, 4, 20],
      ['mara_cinderstep', 'mara_cinderstep_', 0, 4, 22],
      ['mara_tidegrip', 'mara_tidegrip_', 0, 2, 14],
      ['mara_bellfall', 'mara_bellfall_', 0, 3, 14],
      ['mara_light1', 'mara_light1_', 0, 4, 18],
      ['mara_light2', 'mara_light2_', 0, 4, 18],
      ['mara_light3', 'mara_light3_', 0, 5, 16],
      ['mara_heavy', 'mara_heavy_', 0, 6, 15],
      ['mara_charged', 'mara_charged_', 0, 5, 14],
      ['mara_air', 'mara_air_', 0, 3, 16],
      ['mara_down', 'mara_down_', 0, 3, 16],
      ['mara_parry', 'mara_parry_', 0, 2, 14],
      ['mara_counter', 'mara_counter_', 0, 4, 18],
      ['mara_heal', 'mara_heal_', 0, 5, 12],
      ['mara_hurt', 'mara_hurt_', 0, 2, 14],
      ['mara_death', 'mara_death_', 0, 7, 9],
      ['mara_shrine', 'mara_shrine_', 0, 3, 6],
      ['mara_look', 'mara_look_', 0, 3, 6],
    ];
    for (const [key, prefix, start, end, frameRate] of specs) {
      if (scene.anims.exists(key)) continue;
      scene.anims.create({
        key,
        frames: scene.anims.generateFrameNames('mara', { prefix, start, end }),
        frameRate,
        repeat: key === 'mara_idle' || key === 'mara_run' || key === 'mara_fall' || key === 'mara_wall' || key === 'mara_shrine' ? -1 : 0,
      });
    }
  }

  private playAnim(key: string, ignoreIfPlaying = true): void {
    if (ignoreIfPlaying && this.currentAnim === key && this.sprite.anims.isPlaying) return;
    this.currentAnim = key;
    this.sprite.play(key, ignoreIfPlaying);
  }

  public isInvulnerable(): boolean {
    return this.invulnMs > 0 || this.state === 'dead' || this.passiveMode !== null;
  }

  public isParrying(): boolean {
    return this.state === 'parry' && this.parryActiveMs > 0;
  }

  private setLifecycleState(next: PlayerLifecycleState): void {
    if (this.lifecycleState === next) return;
    if (!canTransitionLifecycle(this.lifecycleState, next)) return;
    const prev = this.lifecycleState;
    this.lifecycleState = next;
    recordDiagLog('PLAYER', `${prev} -> ${next}`);
  }

  public getCurrentAnim(): string {
    return this.currentAnim;
  }

  public triggerParrySuccess(attackerX: number): void {
    this.facing = attackerX >= this.sprite.x ? 1 : -1;
    this.sprite.setFlipX(this.facing < 0);
    this.state = 'free';
    this.parryActiveMs = 0;
    this.invulnMs = 420;
    this.counterWindowMs = COMBAT_TIMING.counterWindowMs;
    const derived = gameState.getDerived();
    gameState.save.resonance = Math.min(
      derived.maxResonance,
      gameState.save.resonance + Math.round(COMBAT_TIMING.parryResonanceGain * derived.resonanceGainMult)
    );
    soundEngine.playSfx('parry');
    this.flashTint(0xc8fff4, 110);
    this.onCombatVocalEvent?.('parry');
  }

  public triggerPerfectDodge(): void {
    if (this.perfectDodgeWindowMs <= 0) return;
    this.perfectDodgeWindowMs = 0;
    this.counterWindowMs = COMBAT_TIMING.counterWindowMs;
    const derived = gameState.getDerived();
    gameState.save.resonance = Math.min(derived.maxResonance, gameState.save.resonance + 18);
    soundEngine.playSfx('collect');
    this.flashTint(0x5ce6d0, 120);
  }

  public takeDamage(rawAmount: number, knockbackX: number): boolean {
    if (this.isInvulnerable() || this.passiveMode !== null) {
      if (this.state === 'dodge' || this.state === 'cinderstep') {
        this.triggerPerfectDodge();
      }
      return false;
    }

    const derived = gameState.getDerived();
    const dmg = Math.max(1, Math.round(rawAmount * derived.defenseMult));
    gameState.save.hp = Math.max(0, gameState.save.hp - dmg);
    this.invulnMs = COMBAT_TIMING.invulnOnHurtMs;
    soundEngine.playSfx('hurt');
    this.flashTint(0xff6b7a, 140);

    if (gameState.save.hp <= 0) {
      this.enterDeath();
      return true;
    }

    this.state = 'hurt';
    this.setLifecycleState('TakingDamage');
    this.actionTimerMs = 220;
    this.activeAttack = null;
    this.kinematics.vx = knockbackX;
    this.kinematics.vy = -140;
    this.playAnim('mara_hurt', false);
    if (gameState.save.hp <= derived.maxHp * 0.25 && !this.lowHpWarned) {
      this.lowHpWarned = true;
      this.onCombatVocalEvent?.('low_hp');
    } else {
      this.onCombatVocalEvent?.('hurt');
    }
    return true;
  }

  public applyPogoBounce(): void {
    this.kinematics.vy = -265;
    this.kinematics.usedDoubleJump = false;
    this.airCinderUsed = false;
  }

  private enterDeath(): void {
    this.state = 'dead';
    this.setLifecycleState('Dead');
    this.activeAttack = null;
    this.stopMotion();
    soundEngine.playSfx('death');
    this.playAnim('mara_death', false);
    this.scene.time.delayedCall(1250, () => {
      if (!this.sprite.active) return;
      this.onDeathFinished?.();
    });
  }

  private flashTint(color: number, ms: number): void {
    this.sprite.setTint(color).setTintMode(Phaser.TintModes.FILL);
    this.scene.time.delayedCall(ms, () => {
      if (!this.sprite.active) return;
      this.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    });
  }

  public stopMotion(): void {
    this.kinematics.vx = 0;
    this.kinematics.vy = 0;
    this.kinematics.coyoteTimerMs = 0;
    this.kinematics.jumpBufferMs = 0;
    this.activeAttack = null;
    this.queuedLight = false;
    this.queuedDodge = false;
    this.heavyHoldMs = 0;
    this.heavyChargeCued = false;
    this.tidegripTarget = null;
    this.tidegripBlockedMs = 0;
    this.body.setVelocity(0, 0);
  }

  public enterPassiveState(mode: 'AtShrine' | 'InDialogue' | 'Interacting' | 'Paused' | 'Respawning'): void {
    if (this.state === 'dead') return;
    this.passiveMode = mode;
    this.state = 'free';
    this.stopMotion();
    recordDiagLog('PLAYER', `Entered ${mode}; velocity reset & inputs cleared`);
    this.setLifecycleState(mode);
    const anim = mode === 'AtShrine' ? 'mara_shrine' : 'mara_idle';
    const prev = this.currentAnim;
    this.playAnim(anim, true);
    if (prev !== anim) {
      recordDiagLog('ANIMATION', `${prev || 'none'} -> ${anim}`);
    }
  }

  public playCinematicPose(animKey: string, facing?: 1 | -1): void {
    if (!this.sprite.active) return;
    if (facing !== undefined) {
      this.facing = facing;
      this.sprite.setFlipX(facing < 0);
    }
    if (this.scene.anims.exists(animKey)) {
      this.playAnim(animKey, false);
    } else if (this.scene.textures.get('mara').has(animKey)) {
      this.currentAnim = animKey;
      this.sprite.stop();
      this.sprite.setFrame(animKey);
    }
  }

  public setCinematicLantern(colorHex: number, intensity = 1.8, glowAlpha = 0.42): void {
    if (this.lanternLight) {
      this.lanternLight.setColor(colorHex).setIntensity(intensity);
    }
    if (this.lanternGlow) {
      this.lanternGlow.color.setFromRGB(Phaser.Display.Color.IntegerToRGB(colorHex));
      this.lanternGlow.alpha = glowAlpha;
    }
  }

  public exitPassiveState(): void {
    if (this.state === 'dead') return;
    const prevMode = this.passiveMode;
    this.passiveMode = null;
    this.state = 'free';
    this.stopMotion();
    this.setLifecycleState('Idle');
    this.playAnim('mara_idle', true);
    if (prevMode) {
      recordDiagLog('PLAYER', `Exited ${prevMode} -> Idle`);
    }
  }

  public fixedUpdate(dtSec: number, input: PlayerInputSnapshot): void {
    const dtMs = dtSec * 1000;
    this.invulnMs = Math.max(0, this.invulnMs - dtMs);
    this.parryCooldownMs = Math.max(0, this.parryCooldownMs - dtMs);
    this.counterWindowMs = Math.max(0, this.counterWindowMs - dtMs);
    this.perfectDodgeWindowMs = Math.max(0, this.perfectDodgeWindowMs - dtMs);
    this.comboResetMs = Math.max(0, this.comboResetMs - dtMs);
    this.dropThroughMs = Math.max(0, this.dropThroughMs - dtMs);
    this.landAnimMs = Math.max(0, this.landAnimMs - dtMs);

    if (this.echoSightTimerMs > 0) {
      this.echoSightTimerMs = Math.max(0, this.echoSightTimerMs - dtMs);
      if (this.echoSightTimerMs === 0) {
        this.onEchoSightPulse?.(false);
      }
    }

    const onFloor = this.body.blocked.down || this.body.touching.down;
    if (onFloor) {
      this.airCinderUsed = false;
      if (!this.wasOnFloor && this.state !== 'bellfall' && this.state !== 'dead') {
        soundEngine.playSfx('land');
        this.landAnimMs = 150;
      }
    }
    this.wasOnFloor = onFloor;

    if (this.state === 'dead' || this.passiveMode !== null) {
      this.kinematics.vx = 0;
      this.kinematics.vy = 0;
      this.body.setVelocity(0, 0);
      this.updateLanternLights(dtSec);
      return;
    }

    const derivedHp = gameState.getDerived();
    if (gameState.save.hp > derivedHp.maxHp * 0.45) {
      this.lowHpWarned = false;
    }

    // Track heavy charge hold; preserve held duration across the release frame
    const releasedHoldMs = !input.heavyHeld ? this.heavyHoldMs : 0;
    if (input.heavyHeld && (this.state === 'free' || this.state === 'attack')) {
      this.heavyHoldMs += dtMs;
      if (
        !this.heavyChargeCued &&
        this.heavyHoldMs >= COMBAT_TIMING.chargeHoldThresholdMs &&
        gameState.save.resonance >= COMBAT_TIMING.chargedResonanceCost
      ) {
        this.heavyChargeCued = true;
        soundEngine.playSfx('collect');
        this.flashTint(0x5ce6d0, 120);
      }
    } else if (!input.heavyHeld) {
      this.heavyHoldMs = 0;
      this.heavyChargeCued = false;
    }

    // One-way platform drop-through: Down + Jump
    if (onFloor && input.downHeld && input.jumpJustPressed) {
      this.dropThroughMs = 200;
      this.sprite.y += 2;
      input.jumpJustPressed = false;
    }

    // Echo Sight toggle (instant resonance activation)
    if (input.echoSightJustPressed && gameState.hasAbility('echo_sight')) {
      if (this.echoSightTimerMs > 0) {
        this.echoSightTimerMs = 0;
        this.onEchoSightPulse?.(false);
      } else if (gameState.save.resonance >= COMBAT_TIMING.echoSightResonanceCost) {
        gameState.save.resonance -= COMBAT_TIMING.echoSightResonanceCost;
        this.echoSightTimerMs = 6500;
        soundEngine.playSfx('bell');
        this.onEchoSightPulse?.(true);
      }
    }

    // State-specific handling
    if (this.state === 'hurt') {
      this.actionTimerMs -= dtMs;
      stepPlayerKinematics(
        this.kinematics,
        {
          moveX: 0,
          jumpHeld: false,
          jumpJustPressed: false,
          jumpJustReleased: false,
          touchingFloor: onFloor,
          touchingWallLeft: this.body.blocked.left,
          touchingWallRight: this.body.blocked.right,
          inWater: this.inWater,
          canDoubleJump: false,
          isDead: false,
          isDashing: false,
        },
        dtSec
      );
      if (this.actionTimerMs <= 0) this.state = 'free';
    } else if (this.state === 'dodge' || this.state === 'cinderstep') {
      this.actionTimerMs -= dtMs;
      if (input.lightJustPressed) this.queuedLight = true;
      if (this.actionTimerMs <= 0) {
        this.state = 'free';
        this.kinematics.vx *= 0.45;
      }
    } else if (this.state === 'tidegrip') {
      this.stepTidegrip(dtSec);
    } else if (this.state === 'bellfall') {
      this.kinematics.vx = 0;
      this.kinematics.vy = PHYSICS_CONFIG.bellfallSpeed;
      this.emitActiveHitbox();
      if (onFloor) {
        soundEngine.playSfx('heavy');
        const dmg = computeDamage('bellfall', gameState.getDerived());
        this.onBellfallImpact?.(this.sprite.x, this.sprite.y, dmg);
        this.state = 'free';
        this.activeAttack = null;
        this.actionTimerMs = 0;
        this.landAnimMs = 200;
      }
    } else if (this.state === 'parry') {
      this.parryActiveMs = Math.max(0, this.parryActiveMs - dtMs);
      this.actionTimerMs -= dtMs;
      this.kinematics.vx *= 0.72;
      if (this.actionTimerMs <= 0) this.state = 'free';
    } else if (this.state === 'heal') {
      this.actionTimerMs -= dtMs;
      this.kinematics.vx *= 0.65;
      if (this.actionTimerMs <= 0) this.state = 'free';
    } else if (this.state === 'attack') {
      this.stepAttackState(dtSec, input, onFloor, releasedHoldMs);
    } else {
      this.stepFreeState(dtSec, input, onFloor, releasedHoldMs);
    }

    this.body.setVelocity(this.kinematics.vx, this.kinematics.vy);
    this.sprite.setFlipX(this.facing < 0);
    if (this.state === 'dodge') this.setLifecycleState('Dodging');
    else if (this.state === 'cinderstep') this.setLifecycleState('Cinderstep');
    else if (this.state === 'tidegrip') this.setLifecycleState('Tidegrip');
    else if (this.state === 'bellfall') this.setLifecycleState('Bellfall');
    else if (this.state === 'attack') this.setLifecycleState('Attacking');
    else if (this.state === 'parry') this.setLifecycleState('Parrying');
    else if (this.state === 'heal') this.setLifecycleState('Healing');
    else if (this.state === 'hurt') this.setLifecycleState('TakingDamage');
    else this.setLifecycleState(resolveFreeLifecycleState(onFloor, this.kinematics.vx, this.kinematics.vy));
    this.updateLanternLights(dtSec);
  }

  private tryTriggerChargedStrike(input: PlayerInputSnapshot, onFloor: boolean, releasedHoldMs: number): boolean {
    if (
      onFloor &&
      input.heavyJustReleased &&
      releasedHoldMs >= COMBAT_TIMING.chargeHoldThresholdMs &&
      gameState.save.resonance >= COMBAT_TIMING.chargedResonanceCost
    ) {
      gameState.save.resonance -= COMBAT_TIMING.chargedResonanceCost;
      this.startAttack('charged');
      const d = computeDamage('charged', gameState.getDerived());
      this.onChargedWave?.(this.sprite.x + this.facing * 20, this.sprite.y - 20, this.facing, Math.round(d * 0.75));
      return true;
    }
    return false;
  }

  private stepFreeState(dtSec: number, input: PlayerInputSnapshot, onFloor: boolean, releasedHoldMs: number): void {
    if (input.moveX !== 0) {
      this.facing = input.moveX > 0 ? 1 : -1;
    }

    // Priority abilities & actions from free state
    if (input.tidegripJustPressed && gameState.hasAbility('tidegrip') && this.findNearestAnchor) {
      const anchor = this.findNearestAnchor(this.sprite.x, this.sprite.y);
      if (anchor) {
        this.state = 'tidegrip';
        this.tidegripTarget = anchor;
        this.tidegripTimerMs = 0;
        this.facing = anchor.x >= this.sprite.x ? 1 : -1;
        this.invulnMs = Math.max(this.invulnMs, 240);
        soundEngine.playSfx('dodge');
        this.playAnim('mara_tidegrip', false);
        return;
      }
    }

    // Bellfall: Down + Heavy while airborne
    if (!onFloor && input.downHeld && input.heavyJustPressed && gameState.hasAbility('bellfall')) {
      this.startBellfall();
      return;
    }

    // Cinderstep air dash (Shift in air OR dedicated ability1 key)
    if (
      gameState.hasAbility('cinderstep') &&
      !this.airCinderUsed &&
      ((!onFloor && input.dodgeJustPressed) || input.cinderJustPressed)
    ) {
      this.startCinderstep(input.moveX);
      return;
    }

    if (input.dodgeJustPressed && onFloor) {
      this.startDodge(input.moveX);
      return;
    }

    if (input.parryJustPressed && this.parryCooldownMs <= 0) {
      this.state = 'parry';
      this.parryActiveMs = COMBAT_TIMING.parryWindowMs;
      this.parryCooldownMs = COMBAT_TIMING.parryCooldownMs;
      this.actionTimerMs = 240;
      this.playAnim('mara_parry', false);
      return;
    }

    if (input.healJustPressed && onFloor && gameState.save.flasks > 0) {
      const derived = gameState.getDerived();
      if (gameState.save.hp < derived.maxHp) {
        gameState.save.flasks -= 1;
        gameState.save.hp = Math.min(derived.maxHp, gameState.save.hp + derived.healAmount);
        this.state = 'heal';
        this.actionTimerMs = 360;
        soundEngine.playSfx('heal');
        this.playAnim('mara_heal', false);
        return;
      }
    }

    if (input.lightJustPressed) {
      if (this.counterWindowMs > 0) {
        this.counterWindowMs = 0;
        this.startAttack('counter');
      } else if (!onFloor && input.downHeld) {
        this.startAttack('down_pogo');
      } else if (!onFloor) {
        this.startAttack('air');
      } else {
        const nextCombo = this.comboResetMs > 0 ? (this.comboStep % 3) + 1 : 1;
        this.comboStep = nextCombo;
        this.startAttack(nextCombo === 1 ? 'light_1' : nextCombo === 2 ? 'light_2' : 'light_3');
      }
      return;
    }

    if (this.tryTriggerChargedStrike(input, onFloor, releasedHoldMs)) {
      return;
    }

    if (input.heavyJustPressed) {
      this.startAttack('heavy');
      return;
    }

    const kRes = stepPlayerKinematics(
      this.kinematics,
      {
        moveX: input.moveX,
        jumpHeld: input.jumpHeld,
        jumpJustPressed: input.jumpJustPressed,
        jumpJustReleased: input.jumpJustReleased,
        touchingFloor: onFloor,
        touchingWallLeft: this.body.blocked.left,
        touchingWallRight: this.body.blocked.right,
        inWater: this.inWater,
        canDoubleJump: gameState.hasAbility('cinderstep') || gameState.hasAbility('tidegrip'),
        isDead: false,
        isDashing: false,
      },
      dtSec
    );

    if (kRes.jumped || kRes.doubleJumped || kRes.wallJumped) {
      soundEngine.playSfx('jump');
    }

    // Choose locomotion animation & natural calm idle look behavior
    if (this.kinematics.wallSliding !== 0) {
      this.idleLookTimerMs = 4200;
      this.playAnim('mara_wall');
    } else if (!onFloor) {
      this.idleLookTimerMs = 4200;
      this.playAnim(this.kinematics.vy < 0 ? 'mara_jump' : 'mara_fall');
    } else if (this.landAnimMs > 0 && Math.abs(this.kinematics.vx) < 25) {
      this.idleLookTimerMs = 4200;
      this.playAnim('mara_land');
    } else if (Math.abs(this.kinematics.vx) > 22) {
      this.idleLookTimerMs = 4200;
      this.playAnim('mara_run');
      this.stepSoundTimerMs -= dtSec * 1000;
      if (this.stepSoundTimerMs <= 0) {
        soundEngine.playSfx('step');
        this.stepSoundTimerMs = 240;
      }
    } else {
      this.idleLookTimerMs -= dtSec * 1000;
      if (this.idleLookTimerMs <= 0) {
        this.idleLookTimerMs = 4800 + Math.random() * 3200;
        this.playAnim('mara_look', false);
      } else if (this.currentAnim !== 'mara_look' || !this.sprite.anims.isPlaying) {
        this.playAnim('mara_idle');
      }
    }
  }

  private startDodge(moveX: number): void {
    if (moveX !== 0) this.facing = moveX > 0 ? 1 : -1;
    this.state = 'dodge';
    this.actionTimerMs = PHYSICS_CONFIG.dodgeDurationMs;
    this.invulnMs = Math.max(this.invulnMs, PHYSICS_CONFIG.dodgeIframesMs);
    this.perfectDodgeWindowMs = PHYSICS_CONFIG.perfectDodgeWindowMs;
    this.kinematics.vx = this.facing * PHYSICS_CONFIG.dodgeSpeed;
    this.kinematics.vy = 0;
    soundEngine.playSfx('dodge');
    this.playAnim('mara_dodge', false);
  }

  private startCinderstep(moveX: number): void {
    if (moveX !== 0) this.facing = moveX > 0 ? 1 : -1;
    this.airCinderUsed = true;
    this.state = 'cinderstep';
    this.actionTimerMs = PHYSICS_CONFIG.cinderstepDurationMs;
    this.invulnMs = Math.max(this.invulnMs, PHYSICS_CONFIG.cinderstepDurationMs);
    this.perfectDodgeWindowMs = PHYSICS_CONFIG.perfectDodgeWindowMs;
    this.kinematics.vx = this.facing * PHYSICS_CONFIG.cinderstepSpeed;
    this.kinematics.vy = 0;
    soundEngine.playSfx('dodge');
    this.playAnim('mara_cinderstep', false);
  }

  private startBellfall(): void {
    this.state = 'bellfall';
    this.activeAttack = 'bellfall';
    this.hitTargetsThisSwing.clear();
    this.invulnMs = Math.max(this.invulnMs, 260);
    soundEngine.playSfx('heavy');
    this.playAnim('mara_bellfall', false);
  }

  private stepTidegrip(dtSec: number): void {
    this.tidegripTimerMs += dtSec * 1000;
    const blockedAny =
      this.body.blocked.up || this.body.blocked.left || this.body.blocked.right || this.body.blocked.down;
    this.tidegripBlockedMs = blockedAny ? this.tidegripBlockedMs + dtSec * 1000 : 0;

    if (!this.tidegripTarget || this.tidegripTimerMs > 900 || this.tidegripBlockedMs > 135) {
      this.tidegripTarget = null;
      this.tidegripBlockedMs = 0;
      this.kinematics.vx *= 0.35;
      this.kinematics.vy = 0;
      this.state = 'free';
      return;
    }
    const dx = this.tidegripTarget.x - this.sprite.x;
    const dy = this.tidegripTarget.y - (this.sprite.y - 20);
    const dist = Math.hypot(dx, dy);
    if (dist < 16) {
      this.kinematics.vx = this.facing * 95;
      this.kinematics.vy = -195; // Launch smoothly over the anchor ledge
      this.kinematics.usedDoubleJump = false;
      this.airCinderUsed = false;
      this.tidegripTarget = null;
      this.tidegripBlockedMs = 0;
      this.state = 'free';
      return;
    }
    const spd = PHYSICS_CONFIG.tidegripSpeed;
    this.kinematics.vx = (dx / dist) * spd;
    this.kinematics.vy = (dy / dist) * spd;
  }

  private startAttack(id: AttackId): void {
    const spec = ATTACK_SPECS[id];
    this.state = 'attack';
    this.activeAttack = id;
    this.attackElapsedMs = 0;
    this.actionTimerMs = spec.durationMs;
    this.queuedLight = false;
    this.queuedDodge = false;
    this.hitTargetsThisSwing.clear();
    this.comboResetMs = 520;

    if (id === 'heavy' || id === 'charged') {
      soundEngine.playSfx('heavy');
    } else {
      soundEngine.playSfx('slash');
    }

    const animMap: Record<AttackId, string> = {
      light_1: 'mara_light1',
      light_2: 'mara_light2',
      light_3: 'mara_light3',
      heavy: 'mara_heavy',
      charged: 'mara_charged',
      air: 'mara_air',
      down_pogo: 'mara_down',
      counter: 'mara_counter',
      bellfall: 'mara_bellfall',
    };
    this.playAnim(animMap[id], false);
  }

  private stepAttackState(dtSec: number, input: PlayerInputSnapshot, onFloor: boolean, releasedHoldMs: number): void {
    const dtMs = dtSec * 1000;
    this.attackElapsedMs += dtMs;
    this.actionTimerMs -= dtMs;

    if (this.activeAttack !== 'charged' && this.tryTriggerChargedStrike(input, onFloor, releasedHoldMs)) {
      return;
    }

    if (input.lightJustPressed) this.queuedLight = true;
    if (input.dodgeJustPressed) this.queuedDodge = true;

    // Gentle forward lunge during ground swings; preserve air control in air attacks
    if (onFloor) {
      this.kinematics.vx *= 0.82;
      this.kinematics.vy = 0;
    } else {
      stepPlayerKinematics(
        this.kinematics,
        {
          moveX: input.moveX * 0.75,
          jumpHeld: input.jumpHeld,
          jumpJustPressed: false,
          jumpJustReleased: input.jumpJustReleased,
          touchingFloor: onFloor,
          touchingWallLeft: this.body.blocked.left,
          touchingWallRight: this.body.blocked.right,
          inWater: this.inWater,
          canDoubleJump: false,
          isDead: false,
          isDashing: false,
        },
        dtSec
      );
    }

    this.emitActiveHitbox();

    // Allow dodge-cancel, parry-cancel, or heal-cancel slightly before full recovery ends
    if (this.actionTimerMs < 130) {
      if (this.queuedDodge && onFloor) {
        this.activeAttack = null;
        this.startDodge(input.moveX);
        return;
      }
      if (input.parryJustPressed && this.parryCooldownMs <= 0) {
        this.activeAttack = null;
        this.state = 'parry';
        this.parryActiveMs = COMBAT_TIMING.parryWindowMs;
        this.parryCooldownMs = COMBAT_TIMING.parryCooldownMs;
        this.actionTimerMs = 240;
        this.playAnim('mara_parry', false);
        return;
      }
    }

    if (this.actionTimerMs <= 0) {
      const finished = this.activeAttack;
      this.activeAttack = null;
      this.state = 'free';
      if (this.queuedLight && onFloor && (finished === 'light_1' || finished === 'light_2')) {
        this.comboStep = finished === 'light_1' ? 2 : 3;
        this.startAttack(this.comboStep === 2 ? 'light_2' : 'light_3');
      }
    }
  }

  private emitActiveHitbox(): void {
    if (!this.activeAttack) return;
    const spec = ATTACK_SPECS[this.activeAttack];
    if (this.attackElapsedMs >= spec.activeStartMs && this.attackElapsedMs <= spec.activeEndMs) {
      const rectData = getAttackHitbox(this.sprite.x, this.sprite.y, this.facing, this.activeAttack);
      const rect = new Phaser.Geom.Rectangle(rectData.x, rectData.y, rectData.width, rectData.height);
      const dmg = computeDamage(this.activeAttack, gameState.getDerived(), this.activeAttack === 'counter');
      this.onAttackHit?.(this.activeAttack, rect, dmg, spec.breaksShield, this.hitTargetsThisSwing);
    }
  }

  private updateLanternLights(dtSec: number): void {
    const lx = this.sprite.x - this.facing * 7;
    const ly = this.sprite.y - 20 + Math.sin(this.scene.time.now * 0.005) * 1.4;
    const echoOn = this.echoSightTimerMs > 0;
    const targetCol = echoOn ? 0x5ce6d0 : 0xffbe66;
    if (this.lanternLight) {
      this.lanternLight.setPosition(lx, ly);
      this.lanternLight.setColor(targetCol);
      this.lanternLight.setIntensity(echoOn ? 1.85 : 1.45 + Math.sin(this.scene.time.now * 0.011) * 0.08);
    }
    if (this.lanternGlow) {
      this.lanternGlow.setPosition(lx, ly);
      this.lanternGlow.color.setFromRGB(
        Phaser.Display.Color.IntegerToRGB(targetCol)
      );
      this.lanternGlow.alpha = echoOn ? 0.42 : 0.25 + dtSec * 0;
    }
  }

  public destroy(): void {
    this.lanternGlow?.destroy();
    if (this.lanternLight && this.scene.lights.active) {
      this.scene.lights.removeLight(this.lanternLight);
    }
    this.sprite.destroy();
  }
}
