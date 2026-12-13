import Phaser from 'phaser';
import { soundEngine } from '../audio/SoundEngine';
import { voiceManager } from '../audio/VoiceManager';
import { GAME_HEIGHT, GAME_WIDTH } from '../core/GameConfig';
import { gameState } from '../core/GameState';
import type { BossEntity } from '../bosses/BossEntity';
import { recordDiagLog } from '../player/PlayerStateMachine';
import type { PlayerController } from '../player/PlayerController';
import { SaveSystem } from '../save/SaveSystem';
import type { UIManager } from '../ui/UIManager';
import { CINEMATIC_SCENES, TUTORIAL_HINT_TEXT } from './CinematicData';
import type { CinematicFoleyKind, CinematicSceneDef, CinematicShot, CinematicVisualFx } from './CinematicTypes';

export interface CinematicHostContext {
  scene: Phaser.Scene;
  ui: UIManager;
  getPlayer: () => PlayerController | undefined;
  getBoss: () => BossEntity | null;
  getNpcSprite: (npcId: string) => Phaser.GameObjects.Sprite | undefined;
  getPropSprite: (kindOrFrame: string) => Phaser.GameObjects.Sprite | undefined;
  getMapDimensions: () => { width: number; height: number };
  enterCinematicOverlay: () => void;
  exitCinematicOverlay: () => void;
  restoreRoomAudio: () => void;
  onEndingSequenceComplete?: (endingId: NonNullable<CinematicSceneDef['endingId']>, skipped: boolean) => void;
  onReplayReturn?: () => void;
}

export class CinematicDirector {
  private activeScene: CinematicSceneDef | null = null;
  private activeReplayMode = false;
  private elapsedSec = 0;
  private paused = false;
  private firedShotIds = new Set<string>();
  private firedCueKeys = new Set<string>();
  private tempObjects: Phaser.GameObjects.GameObject[] = [];
  private tempLights: Phaser.GameObjects.Light[] = [];
  private activeTweens: Phaser.Tweens.Tween[] = [];
  private baseCamZoom = 1;

  constructor(private readonly host: CinematicHostContext) {}

  public isPlaying(): boolean {
    return this.activeScene !== null;
  }

  public getActiveScene(): CinematicSceneDef | null {
    return this.activeScene;
  }

  public isReplay(): boolean {
    return this.activeReplayMode;
  }

  public getElapsedSec(): number {
    return this.elapsedSec;
  }

  public setPaused(p: boolean): void {
    this.paused = p;
  }

  public hasViewed(sceneId: string): boolean {
    const def = CINEMATIC_SCENES[sceneId];
    if (!def) return false;
    return gameState.save.storyFlags.includes(def.storyFlag);
  }

  public markViewed(sceneId: string): void {
    const def = CINEMATIC_SCENES[sceneId];
    if (!def) return;
    if (!gameState.save.storyFlags.includes(def.storyFlag)) {
      gameState.save.storyFlags.push(def.storyFlag);
    }
  }

  public play(sceneId: string, opts?: { replay?: boolean; force?: boolean }): boolean {
    const def = CINEMATIC_SCENES[sceneId];
    if (!def) return false;
    if (!opts?.force && !opts?.replay && this.hasViewed(sceneId)) {
      return false;
    }
    if (this.activeScene) {
      this.cleanupVisualsAndState(true);
    }

    this.activeScene = def;
    this.activeReplayMode = Boolean(opts?.replay);
    this.elapsedSec = 0;
    this.paused = false;
    this.firedShotIds.clear();
    this.firedCueKeys.clear();

    const cam = this.host.scene.cameras.main;
    this.baseCamZoom = cam.zoom || 1;
    cam.stopFollow();

    this.host.enterCinematicOverlay();
    this.host.getBoss()?.setCinematicPaused(true);

    recordDiagLog('CINEMATIC', `Started ${def.id} (${def.title}) replay=${this.activeReplayMode}`);
    this.host.ui.showCinematicOverlay({
      sceneId: def.id,
      title: def.title,
      skippable: def.skippable,
      shotLabel: def.shots[0]?.label ?? def.title,
      heading: def.shots[0]?.titleOverlay?.heading,
      subheading: def.shots[0]?.titleOverlay?.subheading,
    });

    // Trigger t=0 cues immediately on launch frame so first frame already has composition & audio mood
    this.tickShots(0);
    return true;
  }

  public skip(): void {
    if (!this.activeScene) return;
    const def = this.activeScene;
    recordDiagLog('CINEMATIC', `Skipped ${def.id} at ${this.elapsedSec.toFixed(2)}s`);
    this.finish(true);
  }

  public update(deltaMs: number): void {
    if (!this.activeScene || this.paused) return;
    this.elapsedSec += Math.min(0.05, deltaMs / 1000);
    this.tickShots(this.elapsedSec);
    if (this.activeScene && this.elapsedSec >= this.activeScene.durationSec) {
      this.finish(false);
    }
  }

  private tickShots(nowSec: number): void {
    const def = this.activeScene;
    if (!def) return;

    for (const shot of def.shots) {
      if (nowSec < shot.startSec) continue;

      if (!this.firedShotIds.has(shot.id)) {
        this.firedShotIds.add(shot.id);
        this.activateShot(def, shot);
      }

      if (shot.dialogueId && nowSec >= shot.startSec + (shot.dialogueDelaySec ?? 0)) {
        const dKey = `${shot.id}:dlg`;
        if (!this.firedCueKeys.has(dKey)) {
          this.firedCueKeys.add(dKey);
          const durMs = Math.max(1800, (shot.durationSec - (shot.dialogueDelaySec ?? 0)) * 1000);
          voiceManager.playLine(shot.dialogueId, {
            forceInterrupt: true,
            subtitleDurationMs: durMs,
            showSubtitle: true,
          });
        }
      }

      if (shot.bellToll && nowSec >= shot.startSec + (shot.bellTollDelaySec ?? 0)) {
        const bKey = `${shot.id}:bell`;
        if (!this.firedCueKeys.has(bKey)) {
          this.firedCueKeys.add(bKey);
          soundEngine.playFirstBellToll(shot.bellToll);
        }
      }

      if (shot.foley) {
        for (let i = 0; i < shot.foley.length; i++) {
          const f = shot.foley[i];
          const fKey = `${shot.id}:fol:${i}`;
          if (!this.firedCueKeys.has(fKey) && nowSec >= shot.startSec + f.delaySec) {
            this.firedCueKeys.add(fKey);
            soundEngine.playCinematicFoley(f.sfx as CinematicFoleyKind);
          }
        }
      }
    }
  }

  private activateShot(def: CinematicSceneDef, shot: CinematicShot): void {
    const cam = this.host.scene.cameras.main;
    const player = this.host.getPlayer();
    const boss = this.host.getBoss();
    const dims = this.host.getMapDimensions();

    // Update UI overlay caption/heading if specified
    this.host.ui.updateCinematicOverlay({
      shotLabel: shot.label,
      heading: shot.titleOverlay?.heading,
      subheading: shot.titleOverlay?.subheading,
      subtitleSpeaker: shot.subtitleSpeaker,
      subtitleText: shot.subtitleText,
      subtitleEmotion: shot.subtitleEmotion,
    });

    if (shot.musicTheme) {
      soundEngine.setMusicTheme(shot.musicTheme);
    }

    if (player && shot.playerPose) {
      player.playCinematicPose(shot.playerPose, shot.playerFacing);
    }
    if (boss && shot.bossAnim) {
      boss.triggerCinematicAnim(shot.bossAnim);
    }
    if (def.npcId && shot.npcAnim) {
      const npc = this.host.getNpcSprite(def.npcId);
      const animKey = shot.npcAnim === 'idle' ? `npc_${def.npcId}` : `npc_${def.npcId}_${shot.npcAnim}`;
      if (npc?.active && this.host.scene.anims.exists(animKey)) {
        npc.play(animKey, true);
      }
    }

    // Compute camera focus target
    let targetX = player?.sprite.x ?? dims.width * 0.35;
    let targetY = (player?.sprite.y ?? dims.height * 0.75) - 24;

    if (shot.cameraFocus === 'tower_vista') {
      targetX = Math.min(dims.width * 0.42, 260);
      targetY = Math.max(96, dims.height * 0.38);
    } else if (shot.cameraFocus === 'bell_crest') {
      targetX = player ? player.sprite.x + 150 : dims.width * 0.52;
      targetY = Math.max(88, dims.height * 0.34);
    } else if (shot.cameraFocus === 'sky_dawn') {
      targetX = Math.max(240, dims.width * 0.56);
      targetY = Math.max(95, dims.height * 0.36);
    } else if (shot.cameraFocus === 'boss' && boss?.sprite.active) {
      targetX = boss.sprite.x;
      targetY = boss.sprite.y - 44;
    } else if (shot.cameraFocus === 'npc' && def.npcId) {
      const npc = this.host.getNpcSprite(def.npcId);
      if (npc?.active) {
        targetX = npc.x;
        targetY = npc.y - 26;
      }
    } else if (shot.cameraFocus === 'ledger') {
      const ledger = this.host.getPropSprite('ledger');
      if (ledger?.active) {
        targetX = ledger.x;
        targetY = ledger.y - 16;
      } else if (player) {
        targetX = player.sprite.x + 70;
        targetY = player.sprite.y - 12;
      }
    } else if (shot.cameraFocus === 'landmark') {
      const prop =
        this.host.getPropSprite('empty_house_lantern') ??
        this.host.getPropSprite('first_bell_monument') ??
        this.host.getPropSprite('shrine');
      if (prop?.active) {
        targetX = prop.x;
        targetY = prop.y - 28;
      }
    } else if (typeof shot.cameraFocus === 'object') {
      targetX += shot.cameraFocus.offsetX;
      targetY += shot.cameraFocus.offsetY;
    }

    const durMs = Math.max(280, Math.round(shot.durationSec * 1000));
    if (shot.zoomFrom !== undefined) {
      cam.setZoom(shot.zoomFrom);
    }
    const endX = Phaser.Math.Clamp(targetX + (shot.panDeltaX ?? 0), 160, Math.max(160, dims.width - 160));
    const endY = Phaser.Math.Clamp(targetY + (shot.panDeltaY ?? 0), 80, Math.max(80, dims.height - 60));
    cam.pan(endX, endY, Math.min(durMs, 2600), 'Sine.easeInOut', true);

    if (shot.zoomTo !== undefined) {
      cam.zoomTo(shot.zoomTo, Math.min(durMs, 2400), 'Sine.easeInOut', true);
    }

    if (shot.cameraShakeIntensity && !gameState.settings.reducedShake) {
      cam.shake(shot.cameraShakeDurationMs ?? 300, shot.cameraShakeIntensity);
    }

    if (shot.fx) {
      for (const fx of shot.fx) {
        this.spawnVisualFx(fx, endX, endY);
      }
    }
  }

  private spawnVisualFx(fx: CinematicVisualFx, cx: number, cy: number): void {
    const s = this.host.scene;
    const player = this.host.getPlayer();
    const px = player?.sprite.x ?? cx;
    const py = (player?.sprite.y ?? cy) - 18;

    if (fx === 'bell_tolls_environment') {
      // Colossal silhouettes: distant First Bell monument pulsing + scattering birds + water ripples + window glints
      if (s.textures.get('props').has('first_bell_monument')) {
        const bell = s.add.sprite(cx + 42, cy - 8, 'props', 'first_bell_monument')
          .setDepth(6.8)
          .setAlpha(0.92)
          .setScale(1.45);
        this.tempObjects.push(bell);
        this.activeTweens.push(
          s.tweens.add({ targets: bell, angle: { from: -4, to: 4 }, yoyo: true, repeat: 2, duration: 550, ease: 'Sine.easeInOut' })
        );
      }
      // Expanding acoustic shockwave rings
      for (let i = 0; i < 3; i++) {
        const g = s.add.graphics().setDepth(7.4);
        g.lineStyle(2, 0x5ce6d0, 0.72);
        g.strokeCircle(cx + 42, cy - 16, 18);
        this.tempObjects.push(g);
        this.activeTweens.push(
          s.tweens.add({
            targets: g,
            scale: 4.5 + i * 1.4,
            alpha: 0,
            delay: i * 180,
            duration: 1400,
            ease: 'Cubic.easeOut',
          })
        );
      }
      // Harbor water ripples at shoreline
      const rip = s.add.graphics().setDepth(5.8);
      rip.lineStyle(1.5, 0xc8fff4, 0.65);
      rip.strokeEllipse(px + 20, py + 24, 52, 8);
      this.tempObjects.push(rip);
      this.activeTweens.push(
        s.tweens.add({ targets: rip, scaleX: 2.2, alpha: 0, duration: 1500, repeat: 1 })
      );
      // Distant cottage window illumination flash
      const win = s.add.graphics().setDepth(3.6);
      win.fillStyle(0xffc96b, 0.8);
      win.fillRect(cx - 88, cy + 28, 7, 10);
      win.fillRect(cx - 46, cy + 16, 6, 9);
      this.tempObjects.push(win);
      this.activeTweens.push(
        s.tweens.add({ targets: win, alpha: { from: 0.9, to: 0.08 }, yoyo: true, duration: 600, repeat: 1 })
      );
    } else if (fx === 'silent_birds') {
      for (let i = 0; i < 6; i++) {
        const bird = s.add.graphics().setDepth(7.1);
        bird.fillStyle(0x161922, 0.95);
        bird.fillTriangle(0, 0, -6, 3, -2, -2);
        bird.fillTriangle(0, 0, 6, 2, 2, -2);
        bird.setPosition(cx - 30 + i * 14, cy + 6 + (i % 3) * 8);
        this.tempObjects.push(bird);
        this.activeTweens.push(
          s.tweens.add({
            targets: bird,
            x: cx + 190 + i * 22,
            y: cy - 85 - i * 11,
            alpha: 0,
            duration: 1850 + i * 90,
            ease: 'Quad.easeOut',
          })
        );
      }
    } else if (fx === 'ash_scatter' && s.textures.exists('vfx')) {
      for (let i = 0; i < 14; i++) {
        const sp = s.add.sprite(cx + (Math.random() - 0.5) * 260, cy + (Math.random() - 0.5) * 110, 'vfx', 'ash_flake')
          .setDepth(7.5)
          .setAlpha(0.85);
        this.tempObjects.push(sp);
        this.activeTweens.push(
          s.tweens.add({
            targets: sp,
            x: sp.x + 70 + Math.random() * 60,
            y: sp.y + 38 + Math.random() * 28,
            alpha: 0,
            duration: 1600 + Math.random() * 900,
          })
        );
      }
    } else if (fx === 'lantern_pulse') {
      player?.setCinematicLantern(0x74ffe6, 2.25, 0.56);
      const pulse = s.add.graphics().setDepth(7.2);
      pulse.lineStyle(2, 0x74ffe6, 0.78);
      pulse.strokeCircle(px, py, 14);
      this.tempObjects.push(pulse);
      this.activeTweens.push(
        s.tweens.add({ targets: pulse, scale: 3.1, alpha: 0, duration: 950, ease: 'Sine.easeOut' })
      );
    } else if (fx === 'memory_warm_room') {
      // Warm golden memory halo & translucent doorway silhouette representing Elian's warmth
      const warmBg = s.add.graphics().setDepth(7.1);
      warmBg.fillStyle(0xffcb78, 0.24);
      warmBg.fillCircle(px + 26, py - 14, 34);
      warmBg.lineStyle(1.5, 0xffdf9e, 0.75);
      warmBg.strokeCircle(px + 26, py - 14, 34);
      this.tempObjects.push(warmBg);
      this.activeTweens.push(
        s.tweens.add({ targets: warmBg, alpha: 0, duration: 2400, delay: 900 })
      );
      if (s.textures.get('npcs').has('ash_child_idle_0')) {
        const vis = s.add.sprite(px + 26, py + 4, 'npcs', 'ash_child_idle_0')
          .setDepth(7.2)
          .setTint(0xffdf9a)
          .setAlpha(0.74);
        this.tempObjects.push(vis);
        this.activeTweens.push(
          s.tweens.add({ targets: vis, y: py - 2, alpha: 0, duration: 2300, delay: 800, ease: 'Sine.easeInOut' })
        );
      }
    } else if (fx === 'ledger_glow_name') {
      const ledger = this.host.getPropSprite('ledger');
      const lx = ledger?.x ?? px + 68;
      const ly = (ledger?.y ?? py + 18) - 18;
      const halo = s.add.graphics().setDepth(7.5);
      halo.fillStyle(0x5ce6d0, 0.22);
      halo.fillRoundedRect(lx - 30, ly - 24, 60, 22, 4);
      halo.lineStyle(1.5, 0xd4b168, 0.9);
      halo.strokeRoundedRect(lx - 30, ly - 24, 60, 22, 4);
      const txt = s.add.text(lx, ly - 13, 'E L I A N', {
        fontFamily: 'Georgia, serif',
        fontSize: '10px',
        color: '#c8fff4',
      }).setOrigin(0.5).setDepth(7.6);
      this.tempObjects.push(halo, txt);
      this.activeTweens.push(
        s.tweens.add({ targets: [halo, txt], alpha: { from: 0, to: 1 }, yoyo: false, duration: 600 })
      );
    } else if (fx === 'boss_silhouette') {
      const boss = this.host.getBoss();
      if (boss?.sprite.active) {
        boss.sprite.setTint(0x090b10).setTintMode(Phaser.TintModes.FILL);
        this.host.scene.time.delayedCall(1850, () => {
          if (boss.sprite.active) {
            boss.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
          }
        });
      }
    } else if (fx === 'dawn_rays') {
      const rays = s.add.graphics().setScrollFactor(0).setDepth(6.9);
      rays.fillStyle(0xffe19b, 0.14);
      rays.fillTriangle(GAME_WIDTH * 0.65, 0, GAME_WIDTH * 0.25, GAME_HEIGHT, GAME_WIDTH * 0.55, GAME_HEIGHT);
      rays.fillTriangle(GAME_WIDTH * 0.78, 0, GAME_WIDTH * 0.62, GAME_HEIGHT, GAME_WIDTH * 0.95, GAME_HEIGHT);
      this.tempObjects.push(rays);
      this.activeTweens.push(
        s.tweens.add({ targets: rays, alpha: { from: 0.15, to: 0.9 }, duration: 2400, ease: 'Sine.easeInOut' })
      );
    } else if (fx === 'moth_spirits' && s.textures.exists('vfx')) {
      for (let i = 0; i < 12; i++) {
        const moth = s.add.sprite(px + (Math.random() - 0.5) * 180, py + 24, 'vfx', 'echo_spark')
          .setDepth(7.4)
          .setTint(i % 2 === 0 ? 0x9bf7e6 : 0xffdf9a);
        this.tempObjects.push(moth);
        this.activeTweens.push(
          s.tweens.add({
            targets: moth,
            y: moth.y - 120 - Math.random() * 80,
            x: moth.x + (Math.random() - 0.5) * 44,
            alpha: { from: 0.9, to: 0 },
            duration: 2100 + Math.random() * 900,
            ease: 'Sine.easeOut',
          })
        );
      }
    } else if (fx === 'shatter_wave') {
      const flash = s.add.graphics().setScrollFactor(0).setDepth(8.0);
      flash.fillStyle(0xfff4d6, 0.65);
      flash.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
      this.tempObjects.push(flash);
      this.activeTweens.push(
        s.tweens.add({ targets: flash, alpha: 0, duration: 900, ease: 'Expo.easeOut' })
      );
    } else if (fx === 'map_gold_ink' || fx === 'locket_gleam' || fx === 'portal_shimmer') {
      const gleam = s.add.graphics().setDepth(7.4);
      const col = fx === 'portal_shimmer' ? 0x5ce6d0 : 0xd4b168;
      gleam.lineStyle(2, col, 0.85);
      gleam.strokeCircle(cx, cy, 16);
      this.tempObjects.push(gleam);
      this.activeTweens.push(
        s.tweens.add({ targets: gleam, scale: 2.8, alpha: 0, duration: 1200 })
      );
    }
  }

  private finish(skipped: boolean): void {
    const def = this.activeScene;
    if (!def) return;
    this.cleanupVisualsAndState(false);

    if (!this.activeReplayMode) {
      this.markViewed(def.id);
      if (def.id === 'opening_last_toll') {
        // Also ensure tutorial stage hint appears immediately on arrival
        this.host.ui.toast(TUTORIAL_HINT_TEXT);
      }
      void SaveSystem.writeSave(gameState.save);
    }

    if (this.activeReplayMode) {
      this.activeReplayMode = false;
      this.host.ui.hideCinematicOverlay();
      this.host.exitCinematicOverlay();
      this.host.restoreRoomAudio();
      this.host.onReplayReturn?.();
      return;
    }

    if (def.category === 'ending' && def.endingId) {
      this.host.ui.hideCinematicOverlay();
      this.host.onEndingSequenceComplete?.(def.endingId, skipped);
      return;
    }

    this.host.ui.hideCinematicOverlay();
    this.host.exitCinematicOverlay();
    this.host.restoreRoomAudio();

    if (def.postTutorialStage && !gameState.save.tutorialCompleted) {
      this.host.ui.setTutorialPrompt(def.postTutorialStage);
    }
  }

  private cleanupVisualsAndState(abortOnly: boolean): void {
    for (const t of this.activeTweens) {
      if (t && t.isPlaying()) t.stop();
    }
    this.activeTweens = [];

    for (const obj of this.tempObjects) {
      if (obj && obj.active) obj.destroy();
    }
    this.tempObjects = [];

    if (this.host.scene.lights?.active) {
      for (const l of this.tempLights) {
        this.host.scene.lights.removeLight(l);
      }
    }
    this.tempLights = [];

    voiceManager.stopCurrent(0.06);

    const cam = this.host.scene.cameras.main;
    const player = this.host.getPlayer();
    const boss = this.host.getBoss();
    if (boss?.sprite.active) {
      boss.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      boss.setCinematicPaused(false);
    }
    if (cam) {
      cam.setZoom(this.baseCamZoom || 1);
      if (player?.sprite.active) {
        player.playCinematicPose('mara_idle');
        player.setCinematicLantern(0xffbe66, 1.45, 0.25);
        cam.startFollow(player.sprite, true, 0.14, 0.12);
        cam.setFollowOffset(0, -18);
        cam.setDeadzone(48, 28);
      }
    }

    if (!abortOnly) {
      this.activeScene = null;
      this.paused = false;
    }
  }

  public destroy(): void {
    if (this.activeScene) {
      this.cleanupVisualsAndState(true);
      this.activeScene = null;
    }
  }
}
