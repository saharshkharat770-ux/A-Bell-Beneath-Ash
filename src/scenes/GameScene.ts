import Phaser from 'phaser';
import { ATTACK_SPECS, ITEMS_CATALOG, type AttackId } from '../combat/CombatData';
import { FIXED_DT, GAME_HEIGHT, GAME_WIDTH, MAX_FRAME_DT, REGION_INFO } from '../core/GameConfig';
import { gameState } from '../core/GameState';
import type { AbilityId, BossId, EndingId, EnemyKind, RegionId } from '../core/Types';
import { ABILITY_DISCOVERY_TEXT, buildNpcDialogue } from '../dialogue/NarrativeData';
import { soundEngine } from '../audio/SoundEngine';
import { voiceManager } from '../audio/VoiceManager';
import { BOSS_INTRO_VOICE_ID } from '../audio/VoiceData';
import { CINEMATIC_SCENES } from '../cinematics/CinematicData';
import { CinematicDirector } from '../cinematics/CinematicDirector';
import { crazyGames } from '../crazygames/CrazyGamesAdapter';
import { SaveSystem } from '../save/SaveSystem';
import { PlayerController, type PlayerInputSnapshot } from '../player/PlayerController';
import { recordDiagLog } from '../player/PlayerStateMachine';
import { DebugOverlay } from '../debug/DebugOverlay';
import { EnemyEntity } from '../enemies/EnemyEntity';
import { BossEntity } from '../bosses/BossEntity';
import type { UIManager } from '../ui/UIManager';
import { worldRegistry } from '../world/WorldRegistry';

interface RoomPropEntity {
  kind: string;
  id: string;
  sprite: Phaser.GameObjects.Sprite;
  label: string;
  data?: Record<string, unknown>;
}

interface NpcActor {
  id: string;
  sprite: Phaser.GameObjects.Sprite;
  idleTimerMs: number;
  animState: 'idle' | 'react' | 'talk';
}

interface RoomExit {
  side: 'left' | 'right' | 'up' | 'down';
  rect: Phaser.Geom.Rectangle;
  targetRoom: string;
  targetSpawn: string;
  requires: string;
  gate: string;
}

interface ActiveProjectile {
  sprite: Phaser.Physics.Arcade.Sprite;
  fromPlayer: boolean;
  damage: number;
  ttlMs: number;
}

interface MovingPlatformWrap {
  sprite: Phaser.Physics.Arcade.Image;
  body: Phaser.Physics.Arcade.Body;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  speed: number;
  t: number;
  dir: 1 | -1;
  prevX: number;
  prevY: number;
}

export class GameScene extends Phaser.Scene {
  private ui!: UIManager;
  private roomId = 'quay_01_washed_shore';
  private region: RegionId = 'quay';
  private player!: PlayerController;
  private terrainLayer!: Phaser.Tilemaps.TilemapLayer;
  private onewayLayer!: Phaser.Tilemaps.TilemapLayer;
  private secretLayer!: Phaser.Tilemaps.TilemapLayer;
  private hazardLayer!: Phaser.Tilemaps.TilemapLayer;
  private bgSky!: Phaser.GameObjects.TileSprite;
  private bgArch!: Phaser.GameObjects.TileSprite;
  private bgMid!: Phaser.GameObjects.TileSprite;

  private enemies: EnemyEntity[] = [];
  private activeBoss: BossEntity | null = null;
  private interactables: RoomPropEntity[] = [];
  private npcActors: NpcActor[] = [];
  private exits: RoomExit[] = [];
  private anchors: Array<{ x: number; y: number; sprite: Phaser.GameObjects.Image }> = [];
  private movingPlatforms: MovingPlatformWrap[] = [];
  private projectiles: ActiveProjectile[] = [];
  private bellfallSeals: Array<{ sealId: string; rect: Phaser.Geom.Rectangle; tileX: number; tileY: number; widthTiles: number }> = [];
  private bellfallVisuals = new Map<string, Phaser.GameObjects.Graphics>();
  private gateOverlays = new Map<string, Phaser.GameObjects.Graphics>();
  private gateColliders = new Map<string, Phaser.GameObjects.Zone>();
  private bossSealColliders: Phaser.GameObjects.Zone[] = [];
  private bossSealVisuals: Phaser.GameObjects.Graphics[] = [];
  private bossSealRects: Phaser.Geom.Rectangle[] = [];
  private tutorialZones: Array<{ stage: string; rect: Phaser.Geom.Rectangle }> = [];
  private weatherEmitter?: Phaser.GameObjects.Particles.ParticleEmitter;
  private weatherAmbientLights: Phaser.GameObjects.Light[] = [];
  private weatherPointLights: Phaser.GameObjects.PointLight[] = [];
  private shrinePos: { x: number; y: number } | null = null;
  private lastSafeGroundedPos: { x: number; y: number } = { x: 96, y: 300 };
  private mapWidthPx = 1024;
  private mapHeightPx = 384;
  private mapFloorY = 20;

  private physicsAccum = 0;
  private hitstopMs = 0;
  private roomReady = false;
  private transitioning = false;
  private pausedForOverlay = false;
  private keyDownState = new Set<string>();
  private keyJustPressed = new Set<string>();
  private keyJustReleased = new Set<string>();
  private prevVirtualJump = false;
  private prevVirtualLight = false;
  private prevVirtualHeavy = false;
  private prevVirtualDodge = false;
  private prevVirtualParry = false;
  private prevVirtualHeal = false;
  private prevVirtualInteract = false;
  private prevGp = { jump: false, light: false, heavy: false, dodge: false, parry: false };
  private lastBannerRegion: RegionId | null = null;
  private playTimeAccum = 0;
  private bossArenaLocked = false;
  private blockedExitCooldownMs = 0;
  private lastBlockedExitMsg = '';
  private stuckCheckMs = 0;
  private recoveryCount = 0;
  private shrineVisitCount = 0;
  private seenRegionVoices = new Set<RegionId>();
  private roomGenSeq = 0;
  private debugOverlay: DebugOverlay | null = null;
  private unsubAdPause?: () => void;
  private autoStartCinematic: string | null = null;
  private replayCinematicId: string | null = null;
  private returnToTitleOnReplayEnd = false;
  private cinematicDirector!: CinematicDirector;
  private roomProps: RoomPropEntity[] = [];
  private envMicroTriggered = new Set<string>();
  private suspendedCinematicForPause = false;

  constructor() {
    super({ key: 'GameScene' });
  }

  public init(data?: {
    showOpening?: boolean;
    autoStartCinematic?: string;
    replayCinematicId?: string;
    returnToTitleOnReplayEnd?: boolean;
    roomId?: string;
    spawn?: string;
  }): void {
    this.roomId = data?.roomId ?? gameState.save.currentRoom ?? 'quay_01_washed_shore';
    gameState.save.currentRoom = this.roomId;
    if (data?.spawn) gameState.currentSpawn = data.spawn;
    this.roomReady = false;
    this.transitioning = false;
    this.autoStartCinematic = data?.autoStartCinematic ?? (data?.showOpening ? 'opening_last_toll' : null);
    this.replayCinematicId = data?.replayCinematicId ?? null;
    this.returnToTitleOnReplayEnd = Boolean(data?.returnToTitleOnReplayEnd);
    this.pausedForOverlay = Boolean(data?.showOpening || this.autoStartCinematic || this.replayCinematicId);
    this.suspendedCinematicForPause = false;
    this.bossArenaLocked = false;
    this.roomGenSeq += 1;
    if (this.physics?.world && this.physics.world.isPaused && !this.pausedForOverlay) {
      this.physics.world.resume();
    }
    this.player = undefined!;
    this.terrainLayer = undefined!;
    this.onewayLayer = undefined!;
    this.secretLayer = undefined!;
    this.hazardLayer = undefined!;
    this.enemies = [];
    this.activeBoss = null;
    this.interactables = [];
    this.roomProps = [];
    this.envMicroTriggered.clear();
    this.npcActors = [];
    this.exits = [];
    this.anchors = [];
    this.movingPlatforms = [];
    this.projectiles = [];
    this.bellfallSeals = [];
    this.bellfallVisuals.clear();
    this.gateOverlays.clear();
    this.gateColliders.clear();
    this.bossSealColliders = [];
    this.bossSealVisuals = [];
    this.bossSealRects = [];
    this.shrinePos = null;
    this.stuckCheckMs = 0;
    this.blockedExitCooldownMs = 0;
    this.lastBlockedExitMsg = '';
    this.prevVirtualInteract = false;
    this.tutorialZones = [];
    this.weatherAmbientLights = [];
    this.weatherPointLights = [];
  }

  public create(): void {
    this.ui = this.registry.get('ui') as UIManager;
    this.bindUiCallbacks();
    this.setupKeyboardListeners();
    if (import.meta.env.DEV) {
      this.debugOverlay = new DebugOverlay(this);
    }

    voiceManager.onAnimationCue = (charId, anim) => {
      if (charId === 'mara') return;
      const actor = this.npcActors.find((n) => n.id === charId);
      if (actor && actor.sprite.active && this.anims.exists(anim)) {
        actor.animState = 'talk';
        actor.idleTimerMs = 2400;
        actor.sprite.play(anim, true);
      }
    };

    this.unsubAdPause = crazyGames.onAdPauseChange((paused) => {
      soundEngine.setExternalPaused(paused);
      if (paused) {
        this.enterOverlayState('Paused', true);
        crazyGames.gameplayStop();
      } else if (this.ui.activeModal === 'none') {
        this.exitOverlayState();
        crazyGames.gameplayStart();
      }
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.cinematicDirector?.destroy();
      this.unsubAdPause?.();
      this.unsubAdPause = undefined;
      this.debugOverlay?.destroy();
      this.debugOverlay = null;
    });

    this.cinematicDirector = new CinematicDirector({
      scene: this,
      ui: this.ui,
      getPlayer: () => this.player,
      getBoss: () => this.activeBoss,
      getNpcSprite: (npcId) => this.npcActors.find((n) => n.id === npcId)?.sprite,
      getPropSprite: (key) =>
        this.roomProps.find((p) => p.kind === key || p.id === key)?.sprite ??
        this.interactables.find((p) => p.kind === key || p.id === key)?.sprite,
      getMapDimensions: () => ({ width: this.mapWidthPx, height: this.mapHeightPx }),
      enterCinematicOverlay: () => {
        this.enterOverlayState('InDialogue', false);
        crazyGames.gameplayStop();
      },
      exitCinematicOverlay: () => {
        this.exitOverlayState();
        crazyGames.gameplayStart();
        this.ui.refreshHud();
      },
      restoreRoomAudio: () => this.updateMusicForRoom(),
      onEndingSequenceComplete: (endingId) => {
        soundEngine.setMusicTheme('ending');
        this.enterOverlayState('Paused', false);
        this.ui.showEndingSequence(endingId);
      },
      onReplayReturn: () => {
        if (this.returnToTitleOnReplayEnd) {
          this.enterOverlayState('Paused', true);
          this.scene.start('TitleScene');
        } else {
          this.openOverlayModal('pause');
        }
      },
    });
    this.ui.onSkipCinematic = () => this.cinematicDirector.skip();
    this.ui.onReplayCinematic = (sceneId: string) => {
      const def = CINEMATIC_SCENES[sceneId];
      if (!def) return;
      this.ui.hideModals();
      if (!def.roomId || def.roomId === this.roomId) {
        this.cinematicDirector.play(sceneId, { replay: true, force: true });
      } else {
        this.exitOverlayState();
        this.transitioning = false;
        this.scene.restart({
          roomId: def.roomId,
          replayCinematicId: sceneId,
          returnToTitleOnReplayEnd: false,
        });
      }
    };

    const seq = this.roomGenSeq;
    void this.ensureRoomAssetsLoaded(this.roomId).then(() => {
      if (seq !== this.roomGenSeq || !this.scene.isActive('GameScene')) return;
      this.buildCurrentRoom();
      this.preloadAdjacentRooms();

      if (this.replayCinematicId) {
        const rep = this.replayCinematicId;
        this.replayCinematicId = null;
        this.cinematicDirector.play(rep, { replay: true, force: true });
      } else if (this.autoStartCinematic) {
        const autoId = this.autoStartCinematic;
        this.autoStartCinematic = null;
        if (!this.cinematicDirector.play(autoId, { force: true })) {
          this.exitOverlayState();
          crazyGames.gameplayStart();
        }
      } else {
        this.ui.hideModals();
        if (this.physics?.world?.isPaused) {
          this.physics.world.resume();
        }
        crazyGames.gameplayStart();
        this.maybeTriggerContextualCinematic();
      }
      this.exposeDebugBridge();
    });
  }

  private clearAllTransientInput(): void {
    this.keyDownState.clear();
    this.keyJustPressed.clear();
    this.keyJustReleased.clear();
    this.ui?.clearVirtualInputs();
    this.prevVirtualJump = false;
    this.prevVirtualLight = false;
    this.prevVirtualHeavy = false;
    this.prevVirtualDodge = false;
    this.prevVirtualParry = false;
    this.prevVirtualHeal = false;
    this.prevVirtualInteract = false;
    this.prevGp = { jump: false, light: false, heavy: false, dodge: false, parry: false };
  }

  private enterOverlayState(
    mode: 'AtShrine' | 'InDialogue' | 'Interacting' | 'Paused' | 'Respawning',
    pauseVoice = false
  ): void {
    this.pausedForOverlay = true;
    this.clearAllTransientInput();
    recordDiagLog('INPUT', `Movement input cleared (${mode})`);
    this.player?.enterPassiveState(mode);
    if (this.physics?.world && !this.physics.world.isPaused) {
      this.physics.world.pause();
    }
    if (pauseVoice) {
      voiceManager.pause();
    }
  }

  private exitOverlayState(): void {
    this.clearAllTransientInput();
    this.player?.exitPassiveState();
    if (this.physics?.world?.isPaused) {
      this.physics.world.resume();
    }
    voiceManager.resume();
    this.pausedForOverlay = false;
    recordDiagLog('INPUT', 'Overlay exited; controls restored cleanly');
  }

  private bindUiCallbacks(): void {
    this.ui.onPauseGameplay = () => {
      this.enterOverlayState('Paused', true);
      crazyGames.gameplayStop();
    };
    this.ui.onResumePlay = () => {
      if (this.suspendedCinematicForPause && this.cinematicDirector?.isPlaying()) {
        this.suspendedCinematicForPause = false;
        this.cinematicDirector.setPaused(false);
        voiceManager.resume();
        const sc = this.cinematicDirector.getActiveScene();
        if (sc) {
          this.ui.showCinematicOverlay({
            sceneId: sc.id,
            title: sc.title,
            skippable: sc.skippable,
          });
        }
        return;
      }
      this.exitOverlayState();
      crazyGames.gameplayStart();
      this.ui.refreshHud();
    };
    this.ui.onReturnToTitle = () => {
      this.enterOverlayState('Paused', true);
      voiceManager.stopCurrent();
      crazyGames.gameplayStop();
      this.scene.start('TitleScene');
    };
    this.ui.onFastTravel = (targetRoom: string) => {
      this.exitOverlayState();
      voiceManager.stopCurrent();
      this.transitionToRoom(targetRoom, 'shrine_respawn');
    };
    this.ui.onRespawnAfterDeath = () => {
      this.enterOverlayState('Respawning', true);
      const respawnSpot = this.lastSafeGroundedPos ?? { x: this.player.sprite.x, y: this.player.sprite.y };
      gameState.applyDeath(this.roomId, respawnSpot.x, respawnSpot.y);
      void SaveSystem.writeSave(gameState.save);
      const targetSpawn = gameState.save.unlockedShrines.length > 0 ? 'shrine_respawn' : 'default';
      this.transitionToRoom(gameState.save.currentRoom, targetSpawn);
    };
    this.ui.onTriggerEnding = (ending: EndingId) => {
      if (!gameState.save.endingsReached.includes(ending)) {
        gameState.save.endingsReached.push(ending);
      }
      void SaveSystem.writeSave(gameState.save);
      crazyGames.gameplayStop();
      crazyGames.happytime();
      const cinMap: Record<EndingId, string> = {
        severance: 'ending_severance',
        refrain: 'ending_refrain',
        unstruck_hour: 'ending_unstruck',
      };
      this.ui.hideModals();
      if (!this.cinematicDirector.play(cinMap[ending], { force: true })) {
        soundEngine.setMusicTheme('ending');
        this.ui.showEndingSequence(ending);
      }
    };
    this.ui.onSkipTutorial = () => {
      gameState.save.tutorialCompleted = true;
      void SaveSystem.writeSave(gameState.save);
    };
    this.ui.onSettingsChanged = () => {
      soundEngine.applyVolumes();
    };
  }

  private setupKeyboardListeners(): void {
    this.clearAllTransientInput();

    const onDown = (e: KeyboardEvent) => {
      soundEngine.unlock();
      if (e.code === 'F3' && import.meta.env.DEV) {
        e.preventDefault();
        this.debugOverlay?.toggle();
        return;
      }
      if (this.ui.handleGlobalKeyDown(e)) return;

      const b = gameState.settings.bindings;
      if (e.code === b.pause || (e.code === 'Escape' && this.ui.activeModal !== 'none')) {
        if (this.ui.activeModal === 'cinematic') {
          this.suspendedCinematicForPause = true;
          this.cinematicDirector?.setPaused(true);
          this.openOverlayModal('pause');
        } else if (this.ui.activeModal === 'none') {
          this.openOverlayModal('pause');
        } else if (this.ui.activeModal !== 'gameover' && this.ui.activeModal !== 'ending' && this.ui.activeModal !== 'ending_choice' && this.ui.activeModal !== 'opening') {
          this.closeOverlayModal();
        }
        return;
      }
      if (e.code === b.map && (this.ui.activeModal === 'none' || this.ui.activeModal === 'map')) {
        if (this.ui.activeModal === 'none') {
          this.openOverlayModal('map');
        } else {
          this.closeOverlayModal();
        }
        return;
      }
      if (e.code === b.inventory && (this.ui.activeModal === 'none' || this.ui.activeModal === 'inventory')) {
        if (this.ui.activeModal === 'none') {
          this.openOverlayModal('inventory');
        } else {
          this.closeOverlayModal();
        }
        return;
      }

      if (this.ui.activeModal === 'none' && (e.code === 'Space' || e.code.startsWith('Arrow'))) {
        e.preventDefault();
      }
      if (e.repeat) return;

      if (!this.keyDownState.has(e.code)) {
        this.keyJustPressed.add(e.code);
      }
      this.keyDownState.add(e.code);
    };

    const onUp = (e: KeyboardEvent) => {
      this.keyDownState.delete(e.code);
      this.keyJustReleased.add(e.code);
    };

    const onFocusLost = () => {
      this.clearAllTransientInput();
      this.player?.stopMotion();
      recordDiagLog('INPUT', 'Window focus lost — cleared held inputs & residual motion');
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        this.clearAllTransientInput();
        this.player?.stopMotion();
        soundEngine.setExternalPaused(true);
        voiceManager.pause();
      } else {
        soundEngine.setExternalPaused(false);
        if (this.ui.activeModal === 'none') {
          voiceManager.resume();
        }
      }
    };

    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onFocusLost);
    document.addEventListener('visibilitychange', onVisibilityChange);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onFocusLost);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    });
  }

  private async ensureRoomAssetsLoaded(roomId: string): Promise<void> {
    const manifestEntry = worldRegistry.getRoom(roomId);
    const region: RegionId = manifestEntry?.region ?? 'quay';
    let needsLoad = false;

    if (!this.cache.tilemap.exists(roomId)) {
      this.load.tilemapTiledJSON(roomId, `assets/maps/${roomId}.json`);
      needsLoad = true;
    }
    if (!this.textures.exists(`tiles_${region}`)) {
      this.load.image(`tiles_${region}`, [`assets/tilesets/tiles_${region}.png`, `assets/tilesets/tiles_${region}_n.png`]);
      this.load.image(`bg_${region}_sky`, `assets/backgrounds/bg_${region}_sky.png`);
      this.load.image(`bg_${region}_arch`, `assets/backgrounds/bg_${region}_arch.png`);
      this.load.image(`bg_${region}_mid`, `assets/backgrounds/bg_${region}_mid.png`);
      needsLoad = true;
    }
    const bossId = manifestEntry?.bossId;
    if (bossId && !this.textures.exists(`boss_${bossId}`)) {
      this.load.atlas(`boss_${bossId}`, [`assets/bosses/boss_${bossId}.png`, `assets/bosses/boss_${bossId}_n.png`], `assets/bosses/boss_${bossId}.json`);
      needsLoad = true;
    }

    if (needsLoad) {
      await new Promise<void>((resolve) => {
        this.load.once(Phaser.Loader.Events.COMPLETE, () => resolve());
        if (!this.load.isLoading()) {
          this.load.start();
        }
      });
    }
  }

  private preloadAdjacentRooms(): void {
    const entry = worldRegistry.getRoom(this.roomId);
    if (!entry) return;
    let queued = false;
    for (const ex of entry.exits) {
      const target = worldRegistry.getRoom(ex.target);
      if (!target) continue;
      if (!this.cache.tilemap.exists(target.id)) {
        this.load.tilemapTiledJSON(target.id, `assets/maps/${target.id}.json`);
        queued = true;
      }
      const reg = target.region;
      if (!this.textures.exists(`tiles_${reg}`)) {
        this.load.image(`tiles_${reg}`, [`assets/tilesets/tiles_${reg}.png`, `assets/tilesets/tiles_${reg}_n.png`]);
        this.load.image(`bg_${reg}_sky`, `assets/backgrounds/bg_${reg}_sky.png`);
        this.load.image(`bg_${reg}_arch`, `assets/backgrounds/bg_${reg}_arch.png`);
        this.load.image(`bg_${reg}_mid`, `assets/backgrounds/bg_${reg}_mid.png`);
        queued = true;
      }
      if (target.bossId && !this.textures.exists(`boss_${target.bossId}`)) {
        this.load.atlas(`boss_${target.bossId}`, [`assets/bosses/boss_${target.bossId}.png`, `assets/bosses/boss_${target.bossId}_n.png`], `assets/bosses/boss_${target.bossId}.json`);
        queued = true;
      }
    }
    if (queued && !this.load.isLoading()) {
      this.load.start();
    }
  }

  private buildCurrentRoom(): void {
    const entry = worldRegistry.getRoom(this.roomId);
    this.region = entry?.region ?? 'quay';
    const rInfo = REGION_INFO[this.region];
    this.ui.setActiveBoss(null);

    if (this.roomId === 'quay_01_washed_shore') {
      voiceManager.preloadOpening();
    }
    voiceManager.preloadRegion(this.region);

    if (!gameState.save.visitedRooms.includes(this.roomId)) {
      gameState.save.visitedRooms.push(this.roomId);
    }

    if (this.lastBannerRegion !== this.region) {
      const firstTimeInRegion = !this.seenRegionVoices.has(this.region);
      this.lastBannerRegion = this.region;
      this.ui.showRegionBanner(rInfo.name, rInfo.subtitle);
      if (!this.pausedForOverlay && !entry?.bossId) {
        if (firstTimeInRegion) {
          this.seenRegionVoices.add(this.region);
          voiceManager.playLine(`mara_reg_${this.region}`, { forceInterrupt: false });
        } else if (voiceManager.canTriggerBark('region', 60000)) {
          voiceManager.playLine('mara_reg_revisit', { forceInterrupt: false });
        }
      }
    }

    // Lighting & WebGL filter setup
    if (this.renderer.type === Phaser.WEBGL) {
      this.lights.enable().setAmbientColor(rInfo.ambientColor);
      this.cameras.main.filters.external.clear();
      this.cameras.main.filters.external.addVignette(0.5, 0.5, 0.72, 0.3);
    }

    // Multi-layer parallax backdrops
    this.bgSky = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, `bg_${this.region}_sky`).setOrigin(0).setScrollFactor(0).setDepth(0);
    this.bgArch = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, `bg_${this.region}_arch`).setOrigin(0).setScrollFactor(0).setDepth(1);
    this.bgMid = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, `bg_${this.region}_mid`).setOrigin(0).setScrollFactor(0).setDepth(2);

    // Build Tiled tilemap
    const map = this.make.tilemap({ key: this.roomId });
    const tileset = map.addTilesetImage(`tiles_${this.region}`, `tiles_${this.region}`)!;

    const backLayer = map.createLayer('BackWall', tileset, 0, 0) as Phaser.Tilemaps.TilemapLayer;
    backLayer.setDepth(3);
    this.terrainLayer = map.createLayer('Terrain', tileset, 0, 0) as Phaser.Tilemaps.TilemapLayer;
    this.terrainLayer.setDepth(4);
    this.terrainLayer.setCollisionByProperty({ collides: true });

    this.onewayLayer = map.createLayer('OneWay', tileset, 0, 0) as Phaser.Tilemaps.TilemapLayer;
    this.onewayLayer.setDepth(4.5);
    this.onewayLayer.forEachTile((tile) => {
      if (tile.index > 0) tile.setCollision(false, false, true, false);
    });

    this.hazardLayer = map.createLayer('Hazards', tileset, 0, 0) as Phaser.Tilemaps.TilemapLayer;
    this.hazardLayer.setDepth(5);

    this.secretLayer = map.createLayer('Secrets', tileset, 0, 0) as Phaser.Tilemaps.TilemapLayer;
    this.secretLayer.setDepth(4.7).setAlpha(0.08);
    this.secretLayer.forEachTile((tile) => {
      if (tile.index > 0) tile.setCollision(false, false, false, false);
    });

    if (this.renderer.type === Phaser.WEBGL) {
      backLayer.setLighting(true);
      this.terrainLayer.setLighting(true);
      this.onewayLayer.setLighting(true);
    }

    this.mapWidthPx = map.widthInPixels;
    this.mapHeightPx = map.heightInPixels;
    this.mapFloorY = map.height - 4;
    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    this.cameras.main.setBounds(0, 0, map.widthInPixels, map.heightInPixels);

    // Parse Object Layer
    const objs = map.getObjectLayer('Objects')?.objects ?? [];
    const shrineObj = objs.find((o) => o.type === 'shrine');
    if (shrineObj && typeof shrineObj.x === 'number' && typeof shrineObj.y === 'number') {
      this.shrinePos = { x: shrineObj.x, y: shrineObj.y };
    }
    let spawnCoords = this.findSpawnCoords(objs, gameState.currentSpawn);
    if (gameState.currentSpawn === 'shrine_respawn' && this.shrinePos) {
      spawnCoords = {
        x: Phaser.Math.Clamp(this.shrinePos.x - 28, 48, Math.max(80, map.widthInPixels - 48)),
        y: this.shrinePos.y,
      };
    }
    this.lastSafeGroundedPos = { ...spawnCoords };

    this.player = new PlayerController(this, spawnCoords.x, spawnCoords.y);
    // CRITICAL CAMERA FIX: Snap viewport to spawn immediately so Mara is NEVER off-screen on right/up/down transitions!
    this.cameras.main.centerOn(spawnCoords.x, spawnCoords.y - 18);
    this.cameras.main.startFollow(this.player.sprite, true, 0.14, 0.12);
    this.cameras.main.setFollowOffset(0, -18);
    this.cameras.main.setDeadzone(48, 28);
    recordDiagLog('CAMERA', `Centered at (${spawnCoords.x}, ${spawnCoords.y - 18}) in ${this.roomId}`);

    // Hook Player Combat, Abilities & Contextual Voice Barks
    this.player.onAttackHit = (aid, rect, dmg, breaksShield, hitSet) =>
      this.resolvePlayerAttackHit(aid, rect, dmg, breaksShield, hitSet);
    this.player.onChargedWave = (x, y, facing, dmg) => this.spawnProjectile(x, y, facing * 280, 0, dmg, 'res_wave', true);
    this.player.onBellfallImpact = (x, y, dmg) => this.resolveBellfallImpact(x, y, dmg);
    this.player.onEchoSightPulse = (active) => this.toggleEchoSightLayer(active);
    this.player.onCombatVocalEvent = (event) => {
      if (event === 'low_hp') {
        if (voiceManager.canTriggerBark('combat', 22000, 5000)) {
          voiceManager.playLine('mara_cbt_low_hp');
        }
      } else if (event === 'parry') {
        if (voiceManager.canTriggerBark('combat', 12000)) {
          voiceManager.playLine(Math.random() < 0.5 ? 'mara_cbt_parry_01' : 'mara_cbt_parry_02');
        }
      } else if (event === 'hurt') {
        if (voiceManager.canTriggerBark('combat', 16000)) {
          voiceManager.playLine(Math.random() < 0.5 ? 'mara_cbt_hurt_01' : 'mara_cbt_hurt_02');
        }
      }
    };
    this.player.findNearestAnchor = (px, py) => this.findClosestTidegripAnchor(px, py);
    this.player.onDeathFinished = () => {
      this.enterOverlayState('Respawning', true);
      crazyGames.gameplayStop();
      this.ui.showGameOver();
    };

    // Colliders for Player
    this.physics.add.collider(this.player.sprite, this.terrainLayer);
    this.physics.add.collider(this.player.sprite, this.onewayLayer, undefined, () => {
      return this.player.state !== 'bellfall' && this.player.dropThroughMs <= 0 && this.player.kinematics.vy >= 0;
    });
    this.physics.add.collider(this.player.sprite, this.secretLayer, undefined, () => {
      return this.player.echoSightTimerMs > 0 && this.player.state !== 'bellfall' && this.player.dropThroughMs <= 0;
    });

    this.populateObjects(objs);
    this.spawnDeathHuskIfPresent();
    this.setupWeatherParticles();
    this.updateMusicForRoom();

    // Architectural sconce fill lights along gothic pillars so stone masonry always reads crisply
    if (this.renderer.type === Phaser.WEBGL && this.lights.active) {
      const sconceCol = this.region === 'cinder' ? 0xff9442 : this.region === 'archive' ? 0x5ce6d0 : this.region === 'belfry' ? 0xd992ff : 0xffe09e;
      for (let lx = 180; lx < map.widthInPixels - 120; lx += 280) {
        if (this.lights.lights.length < 16) {
          this.weatherAmbientLights.push(this.lights.addLight(lx, map.heightInPixels - 145, 210, sconceCol, 0.72));
        }
      }
    }

    this.cameras.main.resetFX();
    this.cameras.main.fadeIn(220, 0, 0, 0);
    this.roomReady = true;
    this.ui.refreshHud();
  }

  private openOverlayModal(modal: 'pause' | 'map' | 'inventory'): void {
    this.enterOverlayState('Paused', true);
    crazyGames.gameplayStop();
    this.ui.openModal(modal);
  }

  private closeOverlayModal(): void {
    this.ui.hideModals();
    if (this.suspendedCinematicForPause && this.cinematicDirector?.isPlaying()) {
      this.suspendedCinematicForPause = false;
      this.cinematicDirector.setPaused(false);
      voiceManager.resume();
      const sc = this.cinematicDirector.getActiveScene();
      if (sc) {
        this.ui.showCinematicOverlay({
          sceneId: sc.id,
          title: sc.title,
          skippable: sc.skippable,
        });
      }
      return;
    }
    this.exitOverlayState();
    crazyGames.gameplayStart();
  }

  private updateBossHud(): void {
    if (!this.activeBoss || !this.activeBoss.isAlive()) {
      this.ui.setActiveBoss(null);
      return;
    }
    this.ui.setActiveBoss({
      name: this.activeBoss.spec.name,
      hp: this.activeBoss.hp,
      maxHp: this.activeBoss.spec.maxHp,
      phase: this.activeBoss.phase,
    });
  }

  private isWalkableFloor(wx: number, wy: number): boolean {
    const wall = this.terrainLayer.getTileAtWorldXY(wx, wy - 8);
    if (wall?.properties?.collides) return false;
    const spike = this.hazardLayer.getTileAtWorldXY(wx, wy - 4);
    if (spike?.properties?.spikes) return false;
    const floor = this.terrainLayer.getTileAtWorldXY(wx, wy + 6);
    const oneway = this.onewayLayer.getTileAtWorldXY(wx, wy + 6);
    return Boolean(floor?.properties?.collides || oneway?.properties?.oneway);
  }

  private getProp<T>(obj: Phaser.Types.Tilemaps.TiledObject, key: string, fallback: T): T {
    const arr = obj.properties as Array<{ name: string; value: unknown }> | undefined;
    if (!arr) return fallback;
    const hit = arr.find((p) => p.name === key);
    return hit ? (hit.value as T) : fallback;
  }

  private findSpawnCoords(objs: Phaser.Types.Tilemaps.TiledObject[], spawnName: string): { x: number; y: number } {
    const wanted = `spawn_${spawnName}`;
    const exact = objs.find((o) => o.type === 'spawn' && o.name === wanted);
    const def = objs.find((o) => o.type === 'spawn' && o.name === 'spawn_default');
    const chosen = exact ?? def;
    return { x: chosen?.x ?? 96, y: chosen?.y ?? 300 };
  }

  private populateObjects(objs: Phaser.Types.Tilemaps.TiledObject[]): void {
    if (!this.anims.exists('shrine_flame')) {
      this.anims.create({
        key: 'shrine_flame',
        frames: this.anims.generateFrameNames('props', { prefix: 'shrine_', start: 0, end: 5 }),
        frameRate: 8,
        repeat: -1,
      });
    }

    for (const obj of objs) {
      const ox = obj.x ?? 0;
      const oy = obj.y ?? 0;

      if (obj.type === 'exit') {
        const rect = new Phaser.Geom.Rectangle(ox, oy, obj.width ?? 16, obj.height ?? 64);
        const gate = this.getProp(obj, 'gate', '');
        const requires = this.getProp(obj, 'requires', '');
        const side: RoomExit['side'] =
          obj.name === 'exit_left' ? 'left'
          : obj.name === 'exit_right' ? 'right'
          : obj.name === 'exit_up' ? 'up'
          : 'down';
        this.exits.push({
          side,
          rect,
          targetRoom: this.getProp(obj, 'targetRoom', ''),
          targetSpawn: this.getProp(obj, 'targetSpawn', 'default'),
          requires,
          gate,
        });
        if (gate && !gameState.save.openedGates.includes(gate)) {
          const g = this.add.graphics().setDepth(5.4);
          const gateRect =
            side === 'down'
              ? new Phaser.Geom.Rectangle(rect.x, this.mapFloorY * 16, rect.width, 14)
              : rect;
          g.lineStyle(2, 0x9c7a42, 0.9);
          g.strokeRect(gateRect.x + 2, gateRect.y + 1, gateRect.width - 4, Math.max(10, gateRect.height - 2));
          for (let bx = gateRect.x + 8; bx < gateRect.right - 4; bx += 10) {
            g.lineBetween(bx, gateRect.y + 2, bx, gateRect.bottom - 2);
          }
          g.lineBetween(gateRect.x + 2, gateRect.centerY, gateRect.right - 2, gateRect.centerY);
          this.gateOverlays.set(gate, g);

          const barrier = this.add.zone(gateRect.centerX, gateRect.centerY, gateRect.width, gateRect.height);
          this.physics.add.existing(barrier, true);
          this.physics.add.collider(this.player.sprite, barrier, () => {
            this.notifyBlockedExit('Locked from the other side.');
          });
          this.gateColliders.set(gate, barrier);
        }
      } else if (obj.type === 'prop') {
        const frame = this.getProp<string>(obj, 'frame', 'ruined_boat');
        const spr = this.add.sprite(ox, oy, 'props', frame).setOrigin(0.5, 1).setDepth(5);
        if (this.renderer.type === Phaser.WEBGL) spr.setLighting(true);
        this.roomProps.push({ kind: frame, id: frame, sprite: spr, label: '' });
        if (frame === 'scratched_ledger') {
          this.interactables.push({ kind: 'ledger', id: 'ledger', sprite: spr, label: '[E] Read Foundry Ledger' });
        } else if (frame === 'empty_house_lantern' && this.renderer.type === Phaser.WEBGL) {
          this.weatherAmbientLights.push(this.lights.addLight(ox + 12, oy - 34, 120, 0xffaa3b, 1.1));
        }
      } else if (obj.type === 'shrine') {
        const shrineId = this.getProp<string>(obj, 'shrineId', obj.name ?? 'shrine');
        const spr = this.add.sprite(ox, oy, 'props', 'shrine_0').setOrigin(0.5, 1).setDepth(5);
        spr.play('shrine_flame');
        if (this.renderer.type === Phaser.WEBGL) {
          spr.setLighting(true);
          this.weatherAmbientLights.push(this.lights.addLight(ox, oy - 30, 175, 0x5ce6d0, 1.4));
          this.weatherPointLights.push(this.add.pointlight(ox, oy - 32, 0x5ce6d0, 44, 0.3, 0.08).setDepth(7));
        }
        this.roomProps.push({ kind: 'shrine', id: shrineId, sprite: spr, label: '' });
        this.interactables.push({ kind: 'shrine', id: shrineId, sprite: spr, label: '[E] Rest at Lantern Shrine' });
      } else if (obj.type === 'npc') {
        const npcId = this.getProp<string>(obj, 'npcId', 'iven');
        if (!this.anims.exists(`npc_${npcId}`)) {
          this.anims.create({
            key: `npc_${npcId}`,
            frames: this.anims.generateFrameNames('npcs', { prefix: `${npcId}_idle_`, start: 0, end: 3 }),
            frameRate: 6,
            repeat: -1,
          });
        }
        if (!this.anims.exists(`npc_${npcId}_react`)) {
          this.anims.create({
            key: `npc_${npcId}_react`,
            frames: this.anims.generateFrameNames('npcs', { prefix: `${npcId}_react_`, start: 0, end: 3 }),
            frameRate: 5,
            repeat: 0,
          });
        }
        if (!this.anims.exists(`npc_${npcId}_talk`)) {
          this.anims.create({
            key: `npc_${npcId}_talk`,
            frames: this.anims.generateFrameNames('npcs', { prefix: `${npcId}_talk_`, start: 0, end: 3 }),
            frameRate: 7,
            repeat: -1,
          });
        }
        const spr = this.add.sprite(ox, oy, 'npcs', `${npcId}_idle_0`).setOrigin(0.5, 1).setDepth(5.5);
        spr.play(`npc_${npcId}`);
        if (this.renderer.type === Phaser.WEBGL) spr.setLighting(true);
        const titles: Record<string, string> = {
          iven: '[E] Speak with Iven',
          orla: '[E] Speak with Orla',
          nym: '[E] Speak with Nym',
          ash_child: '[E] Listen to the Ash Child',
        };
        this.npcActors.push({
          id: npcId,
          sprite: spr,
          idleTimerMs: 2200 + Math.random() * 2600,
          animState: 'idle',
        });
        this.interactables.push({ kind: 'npc', id: npcId, sprite: spr, label: titles[npcId] ?? '[E] Speak' });
      } else if (obj.type === 'collectible') {
        const itemId = this.getProp<string>(obj, 'itemId', '');
        const ckind = this.getProp<string>(obj, 'kind', 'echo_salt');
        if (gameState.save.collectedItems.includes(itemId)) continue;
        const frame = ckind === 'memory' || ckind.startsWith('quest') || ckind.startsWith('relic') ? 'memory_prism' : 'echo_salt_node';
        const spr = this.add.sprite(ox, oy, 'props', frame).setOrigin(0.5, 1).setDepth(5.5);
        this.tweens.add({ targets: spr, y: oy - 5, yoyo: true, repeat: -1, duration: 950, ease: 'Sine.easeInOut' });
        if (this.renderer.type === Phaser.WEBGL) {
          this.weatherPointLights.push(this.add.pointlight(ox, oy - 12, frame === 'memory_prism' ? 0xffe48c : 0x5ce6d0, 26, 0.28, 0.1).setDepth(7));
        }
        this.interactables.push({
          kind: 'collectible',
          id: itemId,
          sprite: spr,
          label: '[E] Collect',
          data: { ckind },
        });
      } else if (obj.type === 'ability_altar') {
        const abilityId = this.getProp(obj, 'abilityId', 'tidegrip') as AbilityId;
        if (gameState.hasAbility(abilityId)) continue;
        const spr = this.add.sprite(ox, oy, 'props', 'memory_prism').setOrigin(0.5, 1).setScale(1.3).setDepth(5.5);
        this.tweens.add({ targets: spr, y: oy - 6, yoyo: true, repeat: -1, duration: 1000, ease: 'Sine.easeInOut' });
        if (this.renderer.type === Phaser.WEBGL) {
          this.weatherAmbientLights.push(this.lights.addLight(ox, oy - 24, 130, 0x5ce6d0, 1.5));
        }
        this.interactables.push({
          kind: 'ability_altar',
          id: abilityId,
          sprite: spr,
          label: `[E] Claim ${ABILITY_DISCOVERY_TEXT[abilityId].name}`,
        });
      } else if (obj.type === 'lever') {
        const gateId = this.getProp(obj, 'gateId', '');
        const opened = gameState.save.openedGates.includes(gateId);
        const spr = this.add.sprite(ox, oy, 'props', opened ? 'lever_on' : 'lever_off').setOrigin(0.5, 1).setDepth(5);
        this.interactables.push({ kind: 'lever', id: gateId, sprite: spr, label: opened ? 'Gate Unlocked' : '[E] Pull Gate Lever' });
      } else if (obj.type === 'tidegrip_anchor') {
        const img = this.add.image(ox, oy, 'props', 'tidegrip_anchor').setDepth(5.2);
        if (this.renderer.type === Phaser.WEBGL) {
          this.weatherPointLights.push(this.add.pointlight(ox, oy, 0x5ce6d0, 24, 0.25, 0.1).setDepth(7));
        }
        this.anchors.push({ x: ox, y: oy, sprite: img });
      } else if (obj.type === 'moving_platform') {
        const endX = this.getProp(obj, 'endX', ox + 96);
        const endY = this.getProp(obj, 'endY', oy);
        const speed = this.getProp(obj, 'speed', 48);
        const img = this.physics.add.image(ox, oy, 'props', 'moving_ledge').setOrigin(0.5, 0.5).setDepth(4.6);
        img.setDisplaySize(48, 14);
        const body = img.body as Phaser.Physics.Arcade.Body;
        body.setAllowGravity(false).setImmovable(true).setSize(48, 14);
        body.checkCollision.down = false;
        body.checkCollision.left = false;
        body.checkCollision.right = false;
        this.physics.add.collider(this.player.sprite, img, undefined, () => {
          return this.player.state !== 'bellfall' && this.player.dropThroughMs <= 0 && this.player.kinematics.vy >= 0;
        });
        this.movingPlatforms.push({ sprite: img, body, x0: ox, y0: oy, x1: endX, y1: endY, speed, t: 0, dir: 1, prevX: ox, prevY: oy });
      } else if (obj.type === 'bellfall_seal') {
        const sealId = this.getProp(obj, 'sealId', '');
        const tileX = Math.floor(ox / 16);
        const tileY = Math.floor(oy / 16);
        const widthTiles = Math.max(1, Math.round((obj.width ?? 64) / 16));
        if (gameState.save.brokenSeals.includes(sealId)) {
          for (let i = 0; i < widthTiles; i++) {
            this.terrainLayer.removeTileAt(tileX + i, tileY);
          }
        } else {
          const rect = new Phaser.Geom.Rectangle(ox, oy - 14, obj.width ?? 64, 30);
          const sealGfx = this.add.graphics().setDepth(5.3);
          sealGfx.lineStyle(2, 0xd4b168, 0.85);
          sealGfx.lineBetween(ox + 2, oy + 2, ox + (obj.width ?? 64) - 2, oy + 2);
          sealGfx.lineStyle(1, 0xffaa3b, 0.75);
          sealGfx.strokeRect(ox + 2, oy + 1, (obj.width ?? 64) - 4, 14);
          this.bellfallVisuals.set(sealId, sealGfx);
          this.bellfallSeals.push({
            sealId,
            rect,
            tileX,
            tileY,
            widthTiles,
          });
        }
      } else if (obj.type === 'enemy') {
        const kind = this.getProp(obj, 'kind', 'salt_husk') as EnemyKind;
        this.spawnEnemy(kind, ox, oy);
      } else if (obj.type === 'boss') {
        const bossId = this.getProp(obj, 'bossId', 'ferryman') as BossId;
        const reward = this.getProp(obj, 'reward', '');
        if (!gameState.save.defeatedBosses.includes(bossId)) {
          this.spawnBoss(bossId, ox, oy, reward);
        }
      } else if (obj.type === 'ending_altar') {
        const spr = this.add.sprite(ox, oy, 'props', 'scratched_ledger').setOrigin(0.5, 1).setDepth(5.5);
        this.interactables.push({ kind: 'ending_altar', id: 'first_bell', sprite: spr, label: '[E] Approach the First Bell' });
      } else if (obj.type === 'tutorial') {
        const stg = this.getProp(obj, 'stage', 'movement');
        const startX = stg === 'movement' && this.roomId === 'quay_01_washed_shore' ? 16 : ox;
        const w = stg === 'movement' && this.roomId === 'quay_01_washed_shore' ? Math.max(420, (obj.width ?? 220) + (ox - 16)) : (obj.width ?? 220);
        this.tutorialZones.push({
          stage: stg,
          rect: new Phaser.Geom.Rectangle(startX, oy - 72, w, obj.height ?? 80),
        });
      }
    }
  }

  private spawnEnemy(kind: EnemyKind, x: number, y: number): void {
    const enemy = new EnemyEntity(this, kind, x, y);
    if (!enemy.arch.flying) {
      this.physics.add.collider(enemy.sprite, this.terrainLayer);
      enemy.canStepTo = (nextX, wy) => this.isWalkableFloor(nextX, wy);
    }
    enemy.onDealDamageToPlayer = (dmg, kbX, parriable, srcX) => {
      if (parriable && this.player.isParrying()) {
        this.player.triggerParrySuccess(srcX);
        enemy.onParried();
        this.triggerHitstop(75);
        this.spawnParryBurst(this.player.sprite.x, this.player.sprite.y - 22);
        return;
      }
      if (this.player.takeDamage(dmg, kbX)) {
        this.shakeCamera(0.008, 120);
      }
    };
    enemy.onSpawnProjectile = (px, py, vx, vy, dmg, frame) => this.spawnProjectile(px, py, vx, vy, dmg, frame, false);
    enemy.onDied = (dead) => {
      gameState.save.echoSalt += dead.arch.echoSalt;
      this.spawnHitBurst(dead.sprite.x, dead.sprite.y - 18);
      this.ui.refreshHud();
    };
    this.enemies.push(enemy);
  }

  private createBossArenaSeals(): void {
    this.releaseBossArenaSeals();
    for (const ex of this.exits) {
      let sealRect: Phaser.Geom.Rectangle;
      if (ex.side === 'left') {
        sealRect = new Phaser.Geom.Rectangle(28, ex.rect.y - 16, 8, ex.rect.height + 24);
      } else if (ex.side === 'right') {
        sealRect = new Phaser.Geom.Rectangle(this.mapWidthPx - 36, ex.rect.y - 16, 8, ex.rect.height + 24);
      } else if (ex.side === 'down') {
        sealRect = new Phaser.Geom.Rectangle(ex.rect.x - 4, this.mapFloorY * 16, ex.rect.width + 8, 14);
      } else {
        sealRect = new Phaser.Geom.Rectangle(ex.rect.x - 4, 24, ex.rect.width + 8, 10);
      }

      const vis = this.add.graphics().setDepth(7.2);
      vis.fillStyle(0x5ce6d0, 0.16);
      vis.fillRect(sealRect.x, sealRect.y, sealRect.width, sealRect.height);
      vis.lineStyle(2, 0xd4b168, 0.92);
      vis.strokeRect(sealRect.x, sealRect.y, sealRect.width, sealRect.height);
      vis.lineStyle(1, 0x5ce6d0, 0.85);
      if (sealRect.width <= 12) {
        vis.lineBetween(sealRect.centerX, sealRect.y + 3, sealRect.centerX, sealRect.bottom - 3);
      } else {
        vis.lineBetween(sealRect.x + 3, sealRect.centerY, sealRect.right - 3, sealRect.centerY);
      }
      this.bossSealVisuals.push(vis);
      this.bossSealRects.push(sealRect);

      const zone = this.add.zone(sealRect.centerX, sealRect.centerY, sealRect.width, sealRect.height);
      this.physics.add.existing(zone, true);
      this.physics.add.collider(this.player.sprite, zone, () => {
        if (this.bossArenaLocked && this.activeBoss?.isAlive()) {
          this.notifyBlockedExit('Resonance seal holds — defeat the guardian first.');
        }
      });
      this.bossSealColliders.push(zone);
    }
    recordDiagLog('BOSS', `Sealed ${this.bossSealColliders.length} arena doorway(s) cleanly`);
  }

  private releaseBossArenaSeals(): void {
    for (const z of this.bossSealColliders) {
      if (z.active) z.destroy();
    }
    for (const g of this.bossSealVisuals) {
      g.destroy();
    }
    this.bossSealColliders = [];
    this.bossSealVisuals = [];
    this.bossSealRects = [];
  }

  private spawnBoss(id: BossId, x: number, y: number, reward: string): void {
    const hasSeenIntro = Boolean(this.cinematicDirector?.hasViewed(`boss_intro_${id}`));
    const boss = new BossEntity(this, id, x, y, !hasSeenIntro);
    boss.setArenaBounds(48, Math.max(160, this.mapWidthPx - 48));
    if (!hasSeenIntro) {
      boss.setCinematicPaused(true);
    }
    this.activeBoss = boss;
    this.bossArenaLocked = true;
    this.physics.add.collider(boss.sprite, this.terrainLayer);
    this.createBossArenaSeals();

    this.ui.setActiveBoss({ name: boss.spec.name, hp: boss.hp, maxHp: boss.spec.maxHp, phase: boss.phase });
    if (hasSeenIntro && !this.pausedForOverlay) {
      this.ui.toast(boss.spec.arenaIntroLine);
      const introVoiceId = BOSS_INTRO_VOICE_ID[id];
      if (introVoiceId) {
        voiceManager.playLine(introVoiceId, { forceInterrupt: true });
      }
    }

    boss.onDealDamageToPlayer = (dmg, kbX, parriable, srcX) => {
      if (parriable && this.player.isParrying()) {
        this.player.triggerParrySuccess(srcX);
        boss.onParried();
        this.triggerHitstop(90);
        this.spawnParryBurst(this.player.sprite.x, this.player.sprite.y - 22);
        return;
      }
      if (this.player.takeDamage(dmg, kbX)) {
        this.shakeCamera(0.012, 160);
      }
    };
    boss.onSpawnProjectile = (px, py, vx, vy, dmg, frame) => this.spawnProjectile(px, py, vx, vy, dmg, frame, false);
    boss.onShockwave = (sx, sy, dmg) => {
      this.shakeCamera(0.014, 180);
      this.spawnProjectile(sx - 12, sy - 16, -165, 0, Math.round(dmg * 0.75), 'proj_echo', false);
      this.spawnProjectile(sx + 12, sy - 16, 165, 0, Math.round(dmg * 0.75), 'proj_echo', false);
    };
    boss.onPhaseChanged = (phase) => {
      this.shakeCamera(0.012, 220);
      this.updateBossHud();
      if (id === 'registrar' && phase === 2) {
        voiceManager.playLine('boss_registrar_phase2', { forceInterrupt: true });
      } else if (id === 'first_listener' && phase === 2) {
        voiceManager.playLine('boss_listener_phase2', { forceInterrupt: true });
      }
    };
    boss.onDefeated = (b) => {
      this.bossArenaLocked = false;
      this.releaseBossArenaSeals();
      this.spawnParryBurst(b.sprite.x, b.sprite.y - 36);
      this.ui.setActiveBoss(null);
      if (!gameState.save.defeatedBosses.includes(b.id)) {
        gameState.save.defeatedBosses.push(b.id);
      }
      gameState.save.echoSalt += b.spec.echoSalt;

      if (b.id === 'registrar') {
        voiceManager.playLine('boss_registrar_defeat', { forceInterrupt: true });
      } else if (voiceManager.canTriggerBark('combat', 4000, 1000)) {
        voiceManager.playLine('mara_cbt_victory', { forceInterrupt: false });
      }

      if (reward === 'cinderstep' && gameState.grantAbility('cinderstep')) {
        this.ui.toast('CINDERSTEP UNLOCKED — Air Dash ready!');
      } else if (reward && ITEMS_CATALOG[reward]) {
        gameState.addItemOnce(reward);
        this.ui.toast(`Obtained: ${ITEMS_CATALOG[reward].name}`);
      } else {
        this.ui.toast(b.spec.defeatLine);
      }
      crazyGames.happytime();
      void SaveSystem.writeSave(gameState.save);
      this.updateMusicForRoom();

      const defeatCinId = `boss_defeat_${b.id}`;
      if (CINEMATIC_SCENES[defeatCinId] && !this.cinematicDirector.hasViewed(defeatCinId)) {
        this.time.delayedCall(650, () => {
          if (this.scene.isActive('GameScene') && !this.cinematicDirector.isPlaying() && !this.transitioning) {
            this.cinematicDirector.play(defeatCinId);
          }
        });
      }
    };
  }

  private spawnDeathHuskIfPresent(): void {
    const dh = gameState.save.deathHusk;
    if (!dh || dh.roomId !== this.roomId) return;
    const spr = this.add.sprite(dh.x, dh.y, 'props', 'memory_prism').setOrigin(0.5, 1).setTint(0x5ce6d0).setDepth(5.5);
    this.interactables.push({ kind: 'death_husk', id: 'husk', sprite: spr, label: `[E] Reclaim ${dh.echoSalt} Lost Echo-Salt` });
  }

  private spawnProjectile(
    x: number,
    y: number,
    vx: number,
    vy: number,
    damage: number,
    frame: string,
    fromPlayer: boolean
  ): void {
    const spr = this.physics.add.sprite(x, y, 'vfx', frame).setDepth(7);
    const body = spr.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setVelocity(vx, vy);
    if (vx < 0) spr.setFlipX(true);
    this.projectiles.push({ sprite: spr, fromPlayer, damage, ttlMs: 2400 });
  }

  private resolvePlayerAttackHit(
    attackId: AttackId,
    rect: Phaser.Geom.Rectangle,
    damage: number,
    breaksShield: boolean,
    hitSet: Set<object>
  ): void {
    const spec = ATTACK_SPECS[attackId];
    const derived = gameState.getDerived();

    for (const enemy of this.enemies) {
      if (!enemy.isAlive() || hitSet.has(enemy)) continue;
      const eb = enemy.body;
      const eRect = new Phaser.Geom.Rectangle(eb.x, eb.y, eb.width, eb.height);
      if (Phaser.Geom.Intersects.RectangleToRectangle(rect, eRect)) {
        hitSet.add(enemy);
        const kb = this.player.facing * spec.knockbackX;
        const res = enemy.receiveHit(damage, this.player.sprite.x, kb, breaksShield);
        if (res.applied && !res.blocked) {
          gameState.save.resonance = Math.min(
            derived.maxResonance,
            gameState.save.resonance + Math.round(spec.resonanceGain * derived.resonanceGainMult)
          );
          this.spawnHitBurst(enemy.sprite.x, enemy.sprite.y - 20);
          if (attackId === 'down_pogo') this.player.applyPogoBounce();
          if (attackId === 'heavy' || attackId === 'charged' || attackId === 'counter') {
            this.triggerHitstop(55);
            this.shakeCamera(0.006, 90);
          }
          this.ui.refreshHud();
        }
      }
    }

    if (this.activeBoss && this.activeBoss.isAlive() && !hitSet.has(this.activeBoss)) {
      const bb = this.activeBoss.body;
      const bRect = new Phaser.Geom.Rectangle(bb.x, bb.y, bb.width, bb.height);
      if (Phaser.Geom.Intersects.RectangleToRectangle(rect, bRect)) {
        hitSet.add(this.activeBoss);
        this.activeBoss.receiveHit(damage);
        gameState.save.resonance = Math.min(
          derived.maxResonance,
          gameState.save.resonance + Math.round(spec.resonanceGain * derived.resonanceGainMult)
        );
        this.spawnHitBurst(this.activeBoss.sprite.x, this.activeBoss.sprite.y - 42);
        if (attackId === 'down_pogo') this.player.applyPogoBounce();
        if (attackId === 'heavy' || attackId === 'charged' || attackId === 'counter') {
          this.triggerHitstop(55);
          this.shakeCamera(0.007, 100);
        }
        this.updateBossHud();
        this.ui.refreshHud();
      }
    }
  }

  private resolveBellfallImpact(px: number, py: number, dmg: number): void {
    this.shakeCamera(0.015, 190);
    this.spawnParryBurst(px, py - 8);
    const blast = new Phaser.Geom.Rectangle(px - 34, py - 24, 68, 42);
    let brokeSeal = false;

    for (let i = this.bellfallSeals.length - 1; i >= 0; i--) {
      const seal = this.bellfallSeals[i];
      if (Phaser.Geom.Intersects.RectangleToRectangle(blast, seal.rect)) {
        for (let tx = 0; tx < seal.widthTiles; tx++) {
          this.terrainLayer.removeTileAt(seal.tileX + tx, seal.tileY);
        }
        if (!gameState.save.brokenSeals.includes(seal.sealId)) {
          gameState.save.brokenSeals.push(seal.sealId);
        }
        this.bellfallVisuals.get(seal.sealId)?.destroy();
        this.bellfallVisuals.delete(seal.sealId);
        this.bellfallSeals.splice(i, 1);
        soundEngine.playSfx('bell');
        this.ui.toast('Bell-Seal shattered!');
        brokeSeal = true;
      }
    }

    if (brokeSeal) {
      this.player.sprite.y += 4;
      this.player.kinematics.vy = 200;
      this.player.dropThroughMs = 220;
    }

    const dummySet = new Set<object>();
    this.resolvePlayerAttackHit('bellfall', blast, dmg, true, dummySet);
  }

  private toggleEchoSightLayer(active: boolean): void {
    this.secretLayer.setAlpha(active ? 0.92 : 0.08);
    this.secretLayer.forEachTile((tile) => {
      if (tile.index > 0) tile.setCollision(false, false, active, false);
    });
    if (active) {
      this.ui.toast('Echo Sight reveals hidden paths...');
    }
  }

  private findClosestTidegripAnchor(px: number, py: number): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bestDist = 175;
    for (const a of this.anchors) {
      const d = Math.hypot(a.x - px, a.y - (py - 20));
      if (d < bestDist) {
        bestDist = d;
        best = { x: a.x, y: a.y };
      }
    }
    return best;
  }

  private setupWeatherParticles(): void {
    if (!this.textures.exists('vfx')) return;
    if (this.region === 'quay') {
      this.weatherEmitter = this.add.particles(0, 0, 'vfx', {
        frame: 'rain_drop',
        x: { min: -40, max: GAME_WIDTH + 60 },
        y: -12,
        lifespan: 1150,
        speedY: { min: 230, max: 300 },
        speedX: { min: -45, max: -25 },
        alpha: { start: 0.48, end: 0.08 },
        quantity: 2,
        frequency: 42,
      });
    } else if (this.region === 'cinder') {
      this.weatherEmitter = this.add.particles(0, 0, 'vfx', {
        frame: 'ember_spark',
        x: { min: 0, max: GAME_WIDTH },
        y: GAME_HEIGHT + 8,
        lifespan: 2400,
        speedY: { min: -42, max: -18 },
        speedX: { min: -12, max: 18 },
        alpha: { start: 0.75, end: 0 },
        quantity: 1,
        frequency: 75,
      });
    } else {
      this.weatherEmitter = this.add.particles(0, 0, 'vfx', {
        frame: this.region === 'orchard' ? 'ash_flake' : 'echo_spark',
        x: { min: 0, max: GAME_WIDTH },
        y: -8,
        lifespan: 3400,
        speedY: { min: 16, max: 34 },
        speedX: { min: -16, max: 16 },
        alpha: { start: 0.55, end: 0 },
        quantity: 1,
        frequency: 110,
      });
    }
    this.weatherEmitter.setScrollFactor(0).setDepth(8);
  }

  private updateMusicForRoom(): void {
    if (this.activeBoss && this.activeBoss.isAlive()) {
      soundEngine.setMusicTheme(this.activeBoss.id === 'first_listener' || this.activeBoss.id === 'registrar' ? 'final_boss' : 'boss');
    } else {
      soundEngine.setMusicTheme(this.region);
    }
  }

  private spawnHitBurst(x: number, y: number): void {
    if (!this.anims.exists('vfx_hit')) {
      this.anims.create({
        key: 'vfx_hit',
        frames: this.anims.generateFrameNames('vfx', { prefix: 'hit_burst_', start: 0, end: 2 }),
        frameRate: 22,
        repeat: 0,
      });
    }
    const spr = this.add.sprite(x, y, 'vfx', 'hit_burst_0').setDepth(8);
    spr.play('vfx_hit');
    spr.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => spr.destroy());
  }

  private spawnParryBurst(x: number, y: number): void {
    if (!this.anims.exists('vfx_parry')) {
      this.anims.create({
        key: 'vfx_parry',
        frames: this.anims.generateFrameNames('vfx', { prefix: 'parry_ring_', start: 0, end: 2 }),
        frameRate: 20,
        repeat: 0,
      });
    }
    const spr = this.add.sprite(x, y, 'vfx', 'parry_ring_0').setDepth(8);
    spr.play('vfx_parry');
    spr.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => spr.destroy());
  }

  private triggerHitstop(ms: number): void {
    this.hitstopMs = Math.max(this.hitstopMs, ms);
  }

  private shakeCamera(intensity: number, durationMs: number): void {
    if (gameState.settings.reducedShake) return;
    this.cameras.main.shake(durationMs, intensity);
  }

  private sampleInput(): PlayerInputSnapshot {
    const b = gameState.settings.bindings;
    const v = this.ui.virtualInput;

    // Optional Gamepad polling
    let gpLeft = false, gpRight = false, gpDown = false;
    let gpJump = false, gpLight = false, gpHeavy = false, gpDodge = false, gpParry = false;
    const pad = this.input.gamepad?.pad1;
    if (pad) {
      gpLeft = pad.left || pad.leftStick.x < -0.35;
      gpRight = pad.right || pad.leftStick.x > 0.35;
      gpDown = pad.down || pad.leftStick.y > 0.5;
      gpJump = Boolean(pad.A);
      gpLight = Boolean(pad.X);
      gpHeavy = Boolean(pad.Y);
      gpDodge = Boolean(pad.B);
      gpParry = pad.L1 > 0.5;
    }

    const gpJumpJust = gpJump && !this.prevGp.jump;
    const gpLightJust = gpLight && !this.prevGp.light;
    const gpHeavyJust = gpHeavy && !this.prevGp.heavy;
    const gpDodgeJust = gpDodge && !this.prevGp.dodge;
    const gpParryJust = gpParry && !this.prevGp.parry;
    const gpHeavyRel = !gpHeavy && this.prevGp.heavy;
    this.prevGp = { jump: gpJump, light: gpLight, heavy: gpHeavy, dodge: gpDodge, parry: gpParry };

    const leftHeld = this.keyDownState.has(b.left) || this.keyDownState.has('ArrowLeft') || v.left || gpLeft;
    const rightHeld = this.keyDownState.has(b.right) || this.keyDownState.has('ArrowRight') || v.right || gpRight;
    const moveX = (rightHeld ? 1 : 0) - (leftHeld ? 1 : 0);

    const vJumpJust = v.jump && !this.prevVirtualJump;
    const vLightJust = v.light && !this.prevVirtualLight;
    const vHeavyJust = v.heavy && !this.prevVirtualHeavy;
    const vDodgeJust = v.dodge && !this.prevVirtualDodge;
    const vParryJust = v.parry && !this.prevVirtualParry;
    const vHealJust = v.heal && !this.prevVirtualHeal;
    const vInteractJust = v.interact && !this.prevVirtualInteract;

    this.prevVirtualJump = v.jump;
    this.prevVirtualLight = v.light;
    this.prevVirtualHeavy = v.heavy;
    this.prevVirtualDodge = v.dodge;
    this.prevVirtualParry = v.parry;
    this.prevVirtualHeal = v.heal;
    this.prevVirtualInteract = v.interact;

    return {
      moveX,
      downHeld: this.keyDownState.has(b.down) || this.keyDownState.has('ArrowDown') || gpDown,
      jumpHeld: this.keyDownState.has(b.jump) || v.jump || gpJump,
      jumpJustPressed: this.keyJustPressed.has(b.jump) || vJumpJust || gpJumpJust,
      jumpJustReleased: this.keyJustReleased.has(b.jump),
      lightJustPressed: this.keyJustPressed.has(b.lightAttack) || vLightJust || gpLightJust,
      heavyHeld: this.keyDownState.has(b.heavyAttack) || v.heavy || gpHeavy,
      heavyJustPressed: this.keyJustPressed.has(b.heavyAttack) || vHeavyJust || gpHeavyJust,
      heavyJustReleased: this.keyJustReleased.has(b.heavyAttack) || gpHeavyRel,
      dodgeJustPressed: this.keyJustPressed.has(b.dodge) || this.keyJustPressed.has('ShiftRight') || vDodgeJust || gpDodgeJust,
      parryJustPressed: this.keyJustPressed.has(b.parry) || vParryJust || gpParryJust,
      healJustPressed: this.keyJustPressed.has(b.heal) || vHealJust,
      cinderJustPressed: this.keyJustPressed.has(b.ability1),
      tidegripJustPressed:
        this.keyJustPressed.has(b.ability2) ||
        ((this.keyJustPressed.has(b.interact) || vInteractJust) && this.findClosestInteractable() === null),
      echoSightJustPressed: this.keyJustPressed.has(b.ability3),
    };
  }

  private findClosestInteractable(): RoomPropEntity | null {
    const px = this.player.sprite.x;
    const py = this.player.sprite.y;
    let best: RoomPropEntity | null = null;
    let bestDist = 42;
    for (const item of this.interactables) {
      const d = Math.hypot(item.sprite.x - px, item.sprite.y - py);
      if (d < bestDist) {
        bestDist = d;
        best = item;
      }
    }
    return best;
  }

  private showDialogueNodes(nodes: ReturnType<typeof buildNpcDialogue>, index: number, npcId?: string): void {
    const node = nodes[index];
    if (!node) {
      if (npcId) {
        const actor = this.npcActors.find((n) => n.id === npcId);
        if (actor && actor.sprite.active) {
          actor.animState = 'idle';
          actor.sprite.play(`npc_${npcId}`, true);
        }
      }
      this.exitOverlayState();
      crazyGames.gameplayStart();
      this.ui.refreshHud();
      return;
    }
    if (npcId) {
      const actor = this.npcActors.find((n) => n.id === npcId);
      if (actor && actor.sprite.active && this.anims.exists(`npc_${npcId}_talk`)) {
        actor.animState = 'talk';
        actor.sprite.setFlipX(this.player.sprite.x < actor.sprite.x);
        actor.sprite.play(`npc_${npcId}_talk`, true);
      }
    }
    const isLastNode = index >= nodes.length - 1;
    this.ui.showDialogue({
      speaker: node.speaker,
      title: node.title,
      lines: node.lines,
      lineIndex: 0,
      voiceLineIds: node.voiceLineIds,
      choices: node.choices?.map((c) => ({
        label: c.label,
        onPick: () => {
          c.effect?.(gameState.save);
          void SaveSystem.writeSave(gameState.save);
        },
      })),
      onComplete: () => {
        if (!isLastNode) {
          this.showDialogueNodes(nodes, index + 1, npcId);
          return;
        }
        if (npcId) {
          const actor = this.npcActors.find((n) => n.id === npcId);
          if (actor && actor.sprite.active) {
            actor.animState = 'idle';
            actor.sprite.play(`npc_${npcId}`, true);
          }
        }
        this.exitOverlayState();
        crazyGames.gameplayStart();
        this.ui.refreshHud();

        // Launch character-specific dramatic beats upon milestone quest discoveries
        const questCinMap: Record<string, string> = {
          iven_mold_turnin: 'char_iven_confession',
          orla_locket: 'char_orla_locket',
          nym_complete: 'char_nym_chart',
        };
        const cinId = questCinMap[node.id];
        if (cinId && !this.cinematicDirector.hasViewed(cinId)) {
          this.cinematicDirector.play(cinId);
        }
      },
    });
  }

  private triggerInteraction(item: RoomPropEntity): void {
    soundEngine.playSfx('ui');
    if (item.kind === 'shrine') {
      this.enterOverlayState('AtShrine', false);
      gameState.restAtShrine(item.id, this.roomId);
      void SaveSystem.writeSave(gameState.save);
      const shrineLines = ['mara_shrine_01', 'mara_shrine_02', 'mara_shrine_03'];
      const chosenLine = shrineLines[this.shrineVisitCount % shrineLines.length];
      this.shrineVisitCount += 1;
      if (voiceManager.canTriggerBark('shrine', 9000, 1500)) {
        voiceManager.playLine(chosenLine, { forceInterrupt: false });
      }
      // Nearby NPCs acknowledge shrine lighting subtly
      for (const actor of this.npcActors) {
        if (actor.sprite.active && this.anims.exists(`npc_${actor.id}_react`)) {
          actor.animState = 'react';
          actor.idleTimerMs = 2000;
          actor.sprite.play(`npc_${actor.id}_react`, true);
        }
      }
      crazyGames.gameplayStop();
      this.ui.showShrineMenu(item.id, this.roomId);
    } else if (item.kind === 'ledger') {
      this.enterOverlayState('InDialogue', false);
      crazyGames.gameplayStop();
      this.ui.showDialogue({
        speaker: 'SCRATCHED FOUNDRY LEDGER',
        title: 'Found beside the ruined boat',
        lines: [
          'Dozens of Quiet Quay households have been scraped blank with iron nibs.',
          'At the bottom margin, one entry still clings to ink: “ELIAN VENN — Final Casting, Bell-Crown.”',
        ],
        lineIndex: 0,
        voiceLineIds: ['open_03_ledger'],
        onComplete: () => {
          this.exitOverlayState();
          crazyGames.gameplayStart();
        },
      });
    } else if (item.kind === 'npc') {
      const nodes = buildNpcDialogue(item.id, gameState.save);
      if (nodes.length === 0) return;
      this.enterOverlayState('InDialogue', false);
      crazyGames.gameplayStop();
      this.showDialogueNodes(nodes, 0, item.id);
    } else if (item.kind === 'collectible') {
      const ckind = String(item.data?.ckind ?? 'echo_salt');
      if (ckind === 'echo_salt') {
        gameState.addItemOnce(item.id);
        gameState.save.echoSalt += 60;
        this.ui.toast('+60 Echo-Salt');
      } else if (gameState.addItemOnce(item.id)) {
        const def = ITEMS_CATALOG[item.id];
        this.ui.toast(`Collected: ${def?.name ?? item.id}`);
        const memVoiceMap: Record<string, string> = {
          mem_elians_ribbon: 'mara_mem_ribbon',
          mem_foundry_chime: 'mara_mem_chime',
          mem_pale_petal: 'mara_mem_petal',
          mem_elian_final: 'mara_mem_final',
        };
        const memLine = memVoiceMap[item.id];
        if (memLine) {
          voiceManager.playLine(memLine, { forceInterrupt: true });
        }
      }
      soundEngine.playSfx('collect');
      item.sprite.destroy();
      this.interactables = this.interactables.filter((x) => x !== item);
      void SaveSystem.writeSave(gameState.save);
      this.ui.refreshHud();
    } else if (item.kind === 'ability_altar') {
      const ab = item.id as AbilityId;
      gameState.grantAbility(ab);
      soundEngine.playSfx('bell');
      item.sprite.destroy();
      this.interactables = this.interactables.filter((x) => x !== item);
      const info = ABILITY_DISCOVERY_TEXT[ab];
      void SaveSystem.writeSave(gameState.save);
      this.enterOverlayState('InDialogue', false);
      crazyGames.gameplayStop();
      this.ui.showDialogue({
        speaker: info.name,
        title: info.subtitle,
        lines: [info.desc],
        lineIndex: 0,
        voiceLineIds: [info.voiceId],
        onComplete: () => {
          this.exitOverlayState();
          crazyGames.gameplayStart();
          this.ui.refreshHud();
        },
      });
    } else if (item.kind === 'lever') {
      if (!gameState.save.openedGates.includes(item.id)) {
        gameState.save.openedGates.push(item.id);
        item.sprite.setFrame('lever_on');
        item.label = 'Gate Unlocked';
        this.gateOverlays.get(item.id)?.destroy();
        this.gateOverlays.delete(item.id);
        this.gateColliders.get(item.id)?.destroy();
        this.gateColliders.delete(item.id);
        soundEngine.playSfx('bell');
        this.ui.toast('Shortcut Iron Gate unbarred!');
        void SaveSystem.writeSave(gameState.save);
      }
    } else if (item.kind === 'death_husk') {
      const rec = gameState.recoverDeathHusk();
      soundEngine.playSfx('collect');
      item.sprite.destroy();
      this.interactables = this.interactables.filter((x) => x !== item);
      this.ui.toast(`Reclaimed ${rec} Echo-Salt`);
      void SaveSystem.writeSave(gameState.save);
      this.ui.refreshHud();
    } else if (item.kind === 'ending_altar') {
      this.enterOverlayState('InDialogue', true);
      crazyGames.gameplayStop();
      this.ui.showEndingChoice();
    }
  }

  public update(_time: number, deltaMs: number): void {
    if (!this.roomReady || !this.player || !this.hazardLayer || this.transitioning) return;

    // Parallax scroll follows camera smoothly
    const cam = this.cameras.main;
    this.bgSky.tilePositionX = cam.scrollX * 0.05 + this.time.now * 0.004;
    this.bgArch.tilePositionX = cam.scrollX * 0.22;
    this.bgMid.tilePositionX = cam.scrollX * 0.48;

    this.cinematicDirector?.update(deltaMs);

    if (this.pausedForOverlay || this.ui.activeModal !== 'none') {
      this.keyJustPressed.clear();
      this.keyJustReleased.clear();
      return;
    }

    this.checkEnvironmentalMicroEvents();

    if (this.hitstopMs > 0) {
      this.hitstopMs -= deltaMs;
      this.keyJustPressed.clear();
      this.keyJustReleased.clear();
      return;
    }

    const clampedDt = Math.min(MAX_FRAME_DT, deltaMs / 1000);
    this.physicsAccum += clampedDt;
    this.playTimeAccum += clampedDt;
    if (this.playTimeAccum >= 1) {
      gameState.save.playTimeSeconds += Math.floor(this.playTimeAccum);
      this.playTimeAccum %= 1;
    }

    // Interact trigger check
    const nearItem = this.findClosestInteractable();
    this.ui.setInteractPrompt(nearItem?.label ?? null);
    const virtualInteractJust = this.ui.virtualInput.interact && !this.prevVirtualInteract;
    if (nearItem && (this.keyJustPressed.has(gameState.settings.bindings.interact) || virtualInteractJust)) {
      this.prevVirtualInteract = this.ui.virtualInput.interact;
      this.triggerInteraction(nearItem);
      this.keyJustPressed.clear();
      this.keyJustReleased.clear();
      return;
    }

    // Fixed 60Hz simulation loop
    while (this.physicsAccum >= FIXED_DT) {
      this.physicsAccum -= FIXED_DT;
      this.blockedExitCooldownMs = Math.max(0, this.blockedExitCooldownMs - FIXED_DT * 1000);
      const input = this.sampleInput();

      // Multi-point water & hazard overlap across Mara's foot width
      const pb = this.player.body;
      const sampleXs = [pb.left + 2, this.player.sprite.x, pb.right - 2];
      let inWater = false;
      let onSpikes = false;
      for (const sx of sampleXs) {
        const t = this.hazardLayer.getTileAtWorldXY(sx, this.player.sprite.y - 6);
        if (t?.properties?.water) inWater = true;
        if (t?.properties?.spikes) onSpikes = true;
      }
      this.player.inWater = inWater;
      if (onSpikes) {
        if (this.player.takeDamage(16, -this.player.facing * 120)) {
          this.shakeCamera(0.008, 110);
        }
      }

      // Moving platform motion & safe collision-checked player carry
      for (const mp of this.movingPlatforms) {
        const dist = Math.max(1, Math.hypot(mp.x1 - mp.x0, mp.y1 - mp.y0));
        mp.prevX = mp.sprite.x;
        mp.prevY = mp.sprite.y;
        mp.t += (mp.speed * FIXED_DT / dist) * mp.dir;
        if (mp.t >= 1) { mp.t = 1; mp.dir = -1; }
        if (mp.t <= 0) { mp.t = 0; mp.dir = 1; }
        const nx = Phaser.Math.Linear(mp.x0, mp.x1, mp.t);
        const ny = Phaser.Math.Linear(mp.y0, mp.y1, mp.t);
        mp.sprite.setPosition(nx, ny);
        mp.body.updateFromGameObject();
        if (
          this.player.state !== 'bellfall' &&
          this.player.dropThroughMs <= 0 &&
          (this.player.body.touching.down || Math.abs(this.player.sprite.y - (mp.prevY - 7)) <= 6) &&
          Math.abs(this.player.sprite.x - mp.prevX) < 30 &&
          this.player.kinematics.vy >= 0
        ) {
          const carryX = this.player.sprite.x + (nx - mp.prevX);
          const carryY = this.player.sprite.y + (ny - mp.prevY);
          if (this.canPlayerOccupy(carryX, carryY)) {
            this.player.sprite.x = carryX;
            this.player.sprite.y = carryY;
          }
        }
      }

      this.player.fixedUpdate(FIXED_DT, input);
      this.trackStuckPlayerAndSafeSpot(FIXED_DT * 1000);
      this.updateNpcs(FIXED_DT * 1000);

      for (const e of this.enemies) {
        e.update(FIXED_DT * 1000, this.player.sprite.x, this.player.sprite.y);
      }
      if (this.activeBoss) {
        this.activeBoss.update(FIXED_DT * 1000, this.player.sprite.x, this.player.sprite.y);
      }
      this.updateProjectiles(FIXED_DT * 1000);
      this.checkTutorialZones();
      this.checkExits();

      // Clear edge triggers after consuming first fixed tick
      this.keyJustPressed.clear();
      this.keyJustReleased.clear();
    }

    if (import.meta.env.DEV && this.debugOverlay?.isEnabled()) {
      this.renderDebugOverlay();
    }
    this.ui.refreshHud();
  }

  private canPlayerOccupy(wx: number, wy: number): boolean {
    if (wx < 8 || wx > this.mapWidthPx - 8 || wy < 24 || wy > this.mapHeightPx) return false;
    for (const dx of [-7, 0, 7]) {
      for (const dy of [-4, -18, -32]) {
        const t = this.terrainLayer.getTileAtWorldXY(wx + dx, wy + dy);
        if (t?.properties?.collides) return false;
      }
    }
    return true;
  }

  private trackStuckPlayerAndSafeSpot(dtMs: number): void {
    const px = this.player.sprite.x;
    const py = this.player.sprite.y;
    const pb = this.player.body;
    const onFloor = pb.blocked.down || pb.touching.down;

    // Record safe grounded checkpoint when standing cleanly on solid floor outside hazards
    if (onFloor && this.canPlayerOccupy(px, py) && this.isWalkableFloor(px, py)) {
      this.lastSafeGroundedPos = { x: px, y: py };
    }

    const outOfWorldBounds = px < 2 || px > this.mapWidthPx - 2 || py < 8 || py > this.mapHeightPx + 6;
    const solidOverlap =
      Boolean(this.terrainLayer.getTileAtWorldXY(px, py - 18)?.properties?.collides) ||
      Boolean(this.terrainLayer.getTileAtWorldXY(px, py - 8)?.properties?.collides);

    if (!outOfWorldBounds && !solidOverlap) {
      this.stuckCheckMs = 0;
      return;
    }

    this.stuckCheckMs += dtMs;
    if (this.stuckCheckMs < 120 && !outOfWorldBounds) return;
    this.stuckCheckMs = 0;

    // Attempt safe local non-overlapping recovery first
    const offsets: Array<[number, number]> = [
      [0, -10], [8, -8], [-8, -8], [16, 0], [-16, 0],
      [0, -24], [18, -16], [-18, -16], [28, -8], [-28, -8],
    ];
    for (const [ox, oy] of offsets) {
      const tx = px + ox;
      const ty = py + oy;
      if (this.canPlayerOccupy(tx, ty)) {
        this.player.sprite.setPosition(tx, ty);
        this.player.stopMotion();
        this.recoveryCount += 1;
        recordDiagLog('STUCK', `Nudged from (${px.toFixed(0)},${py.toFixed(0)}) -> (${tx.toFixed(0)},${ty.toFixed(0)})`);
        return;
      }
    }

    // Fallback to last safe grounded spot in room (zero progress lost)
    this.player.sprite.setPosition(this.lastSafeGroundedPos.x, this.lastSafeGroundedPos.y);
    this.player.stopMotion();
    this.recoveryCount += 1;
    recordDiagLog(
      'STUCK',
      `Restored to safe pos (${this.lastSafeGroundedPos.x.toFixed(0)},${this.lastSafeGroundedPos.y.toFixed(0)})`
    );
  }

  private updateNpcs(dtMs: number): void {
    const px = this.player.sprite.x;
    for (const actor of this.npcActors) {
      if (!actor.sprite.active) continue;
      if (this.pausedForOverlay) continue;

      const distX = px - actor.sprite.x;
      if (Math.abs(distX) < 165 && actor.animState !== 'talk') {
        actor.sprite.setFlipX(distX < 0);
      }
      if (actor.animState === 'talk') continue;

      actor.idleTimerMs -= dtMs;
      if (actor.idleTimerMs <= 0) {
        if (actor.animState === 'idle' && this.anims.exists(`npc_${actor.id}_react`)) {
          actor.animState = 'react';
          actor.idleTimerMs = 1500 + Math.random() * 900;
          actor.sprite.play(`npc_${actor.id}_react`, true);
        } else {
          actor.animState = 'idle';
          actor.idleTimerMs = 3000 + Math.random() * 3400;
          actor.sprite.play(`npc_${actor.id}`, true);
        }
      }
    }
  }

  private renderDebugOverlay(): void {
    if (!this.debugOverlay) return;
    const pb = this.player.body;
    const tiles: Array<{ x: number; y: number; w: number; h: number }> = [];
    const tx0 = Math.max(0, Math.floor((pb.x - 96) / 16));
    const tx1 = Math.floor((pb.right + 96) / 16);
    const ty0 = Math.max(0, Math.floor((pb.y - 64) / 16));
    const ty1 = Math.floor((pb.bottom + 48) / 16);
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const t = this.terrainLayer.getTileAt(tx, ty);
        if (t?.properties?.collides) {
          tiles.push({ x: t.pixelX, y: t.pixelY, w: 16, h: 16 });
        }
      }
    }
    const blockedFlags = [
      pb.blocked.left ? 'L' : '',
      pb.blocked.right ? 'R' : '',
      pb.blocked.up ? 'U' : '',
      pb.blocked.down ? 'D' : '',
      pb.embedded ? 'EMB' : '',
    ].filter(Boolean).join('');

    this.debugOverlay.render({
      roomId: this.roomId,
      playerX: this.player.sprite.x,
      playerY: this.player.sprite.y,
      vx: this.player.kinematics.vx,
      vy: this.player.kinematics.vy,
      lifecycleState: this.player.lifecycleState,
      anim: this.player.getCurrentAnim(),
      blocked: blockedFlags,
      activeKeys: Array.from(this.keyDownState),
      interaction: this.findClosestInteractable()?.id ?? '',
      bossInfo: this.activeBoss ? `${this.activeBoss.id} P${this.activeBoss.phase} ${this.activeBoss.hp}hp` : '',
      playerRect: new Phaser.Geom.Rectangle(pb.x, pb.y, pb.width, pb.height),
      enemyRects: this.enemies.filter((e) => e.isAlive()).map((e) => new Phaser.Geom.Rectangle(e.body.x, e.body.y, e.body.width, e.body.height)),
      bossRect: this.activeBoss?.isAlive()
        ? new Phaser.Geom.Rectangle(this.activeBoss.body.x, this.activeBoss.body.y, this.activeBoss.body.width, this.activeBoss.body.height)
        : null,
      sealRects: this.bossSealRects,
      exitRects: this.exits.map((ex) => ex.rect),
      interactRects: this.interactables.map((it) => new Phaser.Geom.Rectangle(it.sprite.x - 24, it.sprite.y - 48, 48, 48)),
      terrainTiles: tiles,
      cameraRect: this.cameras.main.worldView,
    });
  }

  private updateProjectiles(dtMs: number): void {
    const pRect = new Phaser.Geom.Rectangle(
      this.player.body.x,
      this.player.body.y,
      this.player.body.width,
      this.player.body.height
    );
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.ttlMs -= dtMs;
      if (pr.ttlMs <= 0 || !pr.sprite.active) {
        pr.sprite.destroy();
        this.projectiles.splice(i, 1);
        continue;
      }
      const b = pr.sprite.body as Phaser.Physics.Arcade.Body;
      const projRect = new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height);
      const wallHit = this.terrainLayer.getTileAtWorldXY(pr.sprite.x, pr.sprite.y);
      if (wallHit?.properties?.collides) {
        pr.sprite.destroy();
        this.projectiles.splice(i, 1);
        continue;
      }
      if (pr.fromPlayer) {
        for (const enemy of this.enemies) {
          if (!enemy.isAlive()) continue;
          const eb = enemy.body;
          if (Phaser.Geom.Intersects.RectangleToRectangle(projRect, new Phaser.Geom.Rectangle(eb.x, eb.y, eb.width, eb.height))) {
            enemy.receiveHit(pr.damage, pr.sprite.x, Math.sign(b.velocity.x) * 140, true);
            this.spawnHitBurst(pr.sprite.x, pr.sprite.y);
            pr.sprite.destroy();
            this.projectiles.splice(i, 1);
            break;
          }
        }
        if (pr.sprite.active && this.activeBoss && this.activeBoss.isAlive()) {
          const bb = this.activeBoss.body;
          if (Phaser.Geom.Intersects.RectangleToRectangle(projRect, new Phaser.Geom.Rectangle(bb.x, bb.y, bb.width, bb.height))) {
            this.activeBoss.receiveHit(pr.damage);
            this.updateBossHud();
            this.ui.refreshHud();
            this.spawnHitBurst(pr.sprite.x, pr.sprite.y);
            pr.sprite.destroy();
            this.projectiles.splice(i, 1);
          }
        }
      } else if (Phaser.Geom.Intersects.RectangleToRectangle(projRect, pRect)) {
        if (this.player.isParrying()) {
          this.player.triggerParrySuccess(pr.sprite.x);
          b.setVelocity(-b.velocity.x * 1.4, -b.velocity.y);
          pr.fromPlayer = true;
          pr.damage = Math.round(pr.damage * 1.6);
        } else if (this.player.takeDamage(pr.damage, Math.sign(b.velocity.x || 1) * 130)) {
          this.shakeCamera(0.008, 120);
          pr.sprite.destroy();
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private maybeTriggerContextualCinematic(): void {
    if (this.activeBoss && this.activeBoss.isAlive()) {
      const bossCin = `boss_intro_${this.activeBoss.id}`;
      if (CINEMATIC_SCENES[bossCin] && !this.cinematicDirector.hasViewed(bossCin)) {
        this.cinematicDirector.play(bossCin);
        return;
      }
      this.activeBoss.setCinematicPaused(false);
    }

    const ROOM_STORY_CINEMATICS: Record<string, string> = {
      quay_02_drowned_lane: 'story_first_whisper',
      quay_03_lantern_house: 'story_empty_house',
      quay_06_procession_pier: 'story_drowned_procession',
      cinder_01_slag_gate: 'story_furnace_door',
      cinder_02_smelting_nave: 'story_old_mechanism',
      orchard_01_ash_threshold: 'story_white_trees',
      orchard_02_statue_glade: 'char_ash_orchard',
      orchard_03_buried_cottages: 'story_names_beneath',
      archive_01_drowned_stair: 'story_beneath_water',
      archive_03_forgotten_gallery: 'story_memory_chambers',
      archive_06_catalog_bridge: 'char_elians_reflection',
      belfry_01_basilica_steps: 'story_silent_kingdom',
      belfry_04_keeper_vestry: 'story_keepers_record',
      belfry_05_nave_of_hours: 'story_first_bell_opens',
    };
    const cid = ROOM_STORY_CINEMATICS[this.roomId];
    if (cid && CINEMATIC_SCENES[cid] && !this.cinematicDirector.hasViewed(cid)) {
      this.cinematicDirector.play(cid);
    }
  }

  private checkEnvironmentalMicroEvents(): void {
    const px = this.player.sprite.x;
    const py = this.player.sprite.y;

    // Quiet Quay ambient storytelling moments — never block player controls
    if (this.roomId === 'quay_02_drowned_lane' && px > 280 && !this.envMicroTriggered.has('shutter')) {
      this.envMicroTriggered.add('shutter');
      soundEngine.playCinematicFoley('shutter_snap');
      const shutter = this.add.graphics().setDepth(4.2);
      shutter.fillStyle(0x0c0e14, 0.9);
      shutter.fillRect(px + 96, py - 58, 12, 18);
      this.tweens.add({ targets: shutter, scaleX: 0.15, alpha: 0, duration: 500, onComplete: () => shutter.destroy() });
    }

    if (this.roomId === 'quay_03_lantern_house' && !this.envMicroTriggered.has('snuff')) {
      const lanternProp = this.roomProps.find((p) => p.kind === 'empty_house_lantern');
      if (lanternProp && Math.abs(px - lanternProp.sprite.x) < 110) {
        this.envMicroTriggered.add('snuff');
        soundEngine.playCinematicFoley('lantern_snuff');
        this.tweens.add({ targets: lanternProp.sprite, alpha: { from: 1, to: 0.45 }, yoyo: true, duration: 420 });
      }
    }

    if (this.roomId === 'quay_04_bell_gallows' && !this.envMicroTriggered.has('silent_bell')) {
      const bellProp = this.roomProps.find((p) => p.kind === 'bell_rope_tree' || p.kind === 'first_bell_monument');
      if (bellProp && Math.abs(px - bellProp.sprite.x) < 140) {
        this.envMicroTriggered.add('silent_bell');
        this.tweens.add({ targets: bellProp.sprite, angle: { from: -5, to: 5 }, yoyo: true, repeat: 2, duration: 480 });
      }
    }

    if (this.roomId === 'quay_05_seawall_viaduct' && px > 220 && !this.envMicroTriggered.has('door_shadow')) {
      this.envMicroTriggered.add('door_shadow');
      if (this.textures.get('npcs').has('ash_child_idle_0')) {
        const ghost = this.add.sprite(px + 135, py, 'npcs', 'ash_child_idle_0')
          .setOrigin(0.5, 1)
          .setDepth(4.3)
          .setTint(0x161b26)
          .setAlpha(0.65);
        this.tweens.add({
          targets: ghost,
          x: ghost.x + 28,
          alpha: 0,
          duration: 1400,
          onComplete: () => ghost.destroy(),
        });
      }
    }
  }

  private checkTutorialZones(): void {
    if (gameState.save.tutorialCompleted) {
      this.ui.setTutorialPrompt(null);
      return;
    }
    const px = this.player.sprite.x;
    const py = this.player.sprite.y - 16;
    let matched: string | null = null;
    for (const tz of this.tutorialZones) {
      if (tz.rect.contains(px, py)) {
        matched = tz.stage;
        break;
      }
    }
    this.ui.setTutorialPrompt(matched);
  }

  private notifyBlockedExit(msg: string): void {
    if (this.lastBlockedExitMsg !== msg || this.blockedExitCooldownMs <= 0) {
      this.lastBlockedExitMsg = msg;
      this.blockedExitCooldownMs = 2600;
      this.ui.toast(msg);
    }
  }

  private checkExits(): void {
    const pb = this.player.body;
    const bodyBox = new Phaser.Geom.Rectangle(pb.x, pb.y, pb.width, pb.height);
    const feetBox = new Phaser.Geom.Rectangle(pb.x, pb.bottom - 12, pb.width, 14);
    const headBox = new Phaser.Geom.Rectangle(pb.x, pb.y, pb.width, 10);
    for (const ex of this.exits) {
      let triggered = false;
      if (ex.side === 'down') {
        triggered = Phaser.Geom.Intersects.RectangleToRectangle(feetBox, ex.rect);
      } else if (ex.side === 'up') {
        const upZone = new Phaser.Geom.Rectangle(ex.rect.x, ex.rect.y, ex.rect.width, Math.min(22, ex.rect.height));
        triggered = Phaser.Geom.Intersects.RectangleToRectangle(headBox, upZone);
      } else {
        triggered = Phaser.Geom.Intersects.RectangleToRectangle(bodyBox, ex.rect);
      }
      if (!triggered) continue;
      if (this.bossArenaLocked && this.activeBoss?.isAlive()) {
        this.notifyBlockedExit('Resonance seal holds — defeat the guardian first.');
        return;
      }
      if (ex.requires && !gameState.hasAbility(ex.requires as AbilityId)) {
        this.notifyBlockedExit(`Requires ${ABILITY_DISCOVERY_TEXT[ex.requires as AbilityId]?.name ?? ex.requires}`);
        return;
      }
      if (ex.gate && !gameState.save.openedGates.includes(ex.gate)) {
        this.notifyBlockedExit('Locked from the other side.');
        return;
      }
      this.transitionToRoom(ex.targetRoom, ex.targetSpawn);
      return;
    }
    this.lastBlockedExitMsg = '';
  }

  public transitionToRoom(targetRoom: string, targetSpawn: string): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.clearAllTransientInput();
    this.player?.stopMotion();
    gameState.save.currentRoom = targetRoom;
    gameState.currentSpawn = targetSpawn;
    void SaveSystem.writeSave(gameState.save);
    // Reset any in-progress fadeIn/flash so fadeOut & FADE_OUT_COMPLETE are guaranteed never to drop
    this.cameras.main.resetFX();
    let restarted = false;
    const doRestart = () => {
      if (restarted || !this.scene.isActive('GameScene')) return;
      restarted = true;
      this.scene.restart({ roomId: targetRoom, spawn: targetSpawn, showOpening: false });
    };
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, doRestart);
    this.cameras.main.fadeOut(180, 0, 0, 0);
    window.setTimeout(doRestart, 260);
  }

  private exposeDebugBridge(): void {
    (window as unknown as Record<string, unknown>).__ABBA_DEBUG__ = {
      getState: () => ({
        room: this.roomId,
        region: this.region,
        fps: Math.round(this.game.loop.actualFps),
        playerX: Math.round(this.player?.sprite.x ?? 0),
        playerY: Math.round(this.player?.sprite.y ?? 0),
        vx: Math.round(this.player?.kinematics.vx ?? 0),
        vy: Math.round(this.player?.kinematics.vy ?? 0),
        bodyVx: Math.round(this.player?.body.velocity.x ?? 0),
        bodyVy: Math.round(this.player?.body.velocity.y ?? 0),
        anim: this.player?.getCurrentAnim() ?? '',
        lifecycleState: this.player?.lifecycleState ?? 'Idle',
        paused: this.pausedForOverlay,
        physicsPaused: Boolean(this.physics?.world?.isPaused),
        bossArenaLocked: this.bossArenaLocked,
        sealCount: this.bossSealColliders.length,
        recoveryCount: this.recoveryCount,
        cameraScrollX: Math.round(this.cameras.main.scrollX),
        cameraScrollY: Math.round(this.cameras.main.scrollY),
        mapWidthPx: this.mapWidthPx,
        mapHeightPx: this.mapHeightPx,
        hp: gameState.save.hp,
        maxHp: gameState.getDerived().maxHp,
        resonance: gameState.save.resonance,
        echoSalt: gameState.save.echoSalt,
        abilities: [...gameState.save.abilities],
        visitedCount: gameState.save.visitedRooms.length,
        voiceCachedBuffers: voiceManager.getCachedBufferCount(),
        cinematic: this.cinematicDirector?.getActiveScene()?.id ?? null,
        cinematicElapsed: Number((this.cinematicDirector?.getElapsedSec() ?? 0).toFixed(2)),
        storyFlags: [...gameState.save.storyFlags],
        boss: this.activeBoss ? { id: this.activeBoss.id, hp: this.activeBoss.hp, phase: this.activeBoss.phase, x: Math.round(this.activeBoss.sprite.x) } : null,
      }),
      skipCinematic: () => {
        this.cinematicDirector?.skip();
      },
      playCinematic: (sceneId: string) => {
        return this.cinematicDirector?.play(sceneId, { force: true }) ?? false;
      },
      warpRoom: (roomId: string, spawn = 'default') => {
        this.exitOverlayState();
        this.ui.hideModals();
        this.transitioning = false;
        this.transitionToRoom(roomId, spawn);
      },
      defeatActiveBoss: () => {
        if (this.activeBoss?.isAlive()) {
          this.activeBoss.receiveHit(99999);
          this.updateBossHud();
        }
      },
      grantAllAbilities: () => {
        gameState.grantAbility('cinderstep');
        gameState.grantAbility('tidegrip');
        gameState.grantAbility('echo_sight');
        gameState.grantAbility('bellfall');
        this.ui.refreshHud();
      },
      prepareTrueEnding: () => {
        gameState.addItemOnce('counter_melody');
        gameState.addItemOnce('mem_elians_ribbon');
        gameState.addItemOnce('mem_foundry_chime');
        gameState.addItemOnce('mem_pale_petal');
        gameState.addItemOnce('mem_elian_final');
        gameState.save.questProgress.iven = 2;
        gameState.save.questProgress.ash_child = 2;
        gameState.save.defeatedBosses.push('first_listener');
      },
    };
  }
}
