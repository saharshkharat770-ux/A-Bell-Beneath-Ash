import { ITEMS_CATALOG } from '../combat/CombatData';
import { getStoryGalleryScenes } from '../cinematics/CinematicData';
import { getPresetBindings } from '../core/GameConfig';
import { gameState } from '../core/GameState';
import type { ActionKey, EndingId, EquipmentSlot, RoomManifestEntry, UpgradeLevels } from '../core/Types';
import { ENDING_TEXTS, OPENING_CUTSCENE_LINES, TUTORIAL_PROMPTS } from '../dialogue/NarrativeData';
import { soundEngine } from '../audio/SoundEngine';
import { voiceManager, type ActiveSubtitleState } from '../audio/VoiceManager';
import { SaveSystem } from '../save/SaveSystem';
import { worldRegistry } from '../world/WorldRegistry';

export type ActiveModal =
  | 'none'
  | 'title'
  | 'opening'
  | 'cinematic'
  | 'gallery'
  | 'pause'
  | 'settings'
  | 'controls'
  | 'credits'
  | 'inventory'
  | 'map'
  | 'shrine'
  | 'dialogue'
  | 'gameover'
  | 'ending'
  | 'ending_choice'
  | 'confirm_new_game';

export interface CinematicOverlayState {
  sceneId: string;
  title: string;
  skippable: boolean;
  shotLabel?: string;
  heading?: string;
  subheading?: string;
  subtitleSpeaker?: string;
  subtitleText?: string;
  subtitleEmotion?: string;
}

export interface DialogueDisplayState {
  speaker: string;
  title: string;
  lines: string[];
  lineIndex: number;
  voiceLineIds?: string[];
  choices?: Array<{ label: string; onPick: () => void }>;
  onComplete: () => void;
}

export interface VirtualInputState {
  left: boolean;
  right: boolean;
  jump: boolean;
  light: boolean;
  heavy: boolean;
  dodge: boolean;
  parry: boolean;
  interact: boolean;
  heal: boolean;
}

export class UIManager {
  private root: HTMLElement;
  public activeModal: ActiveModal = 'title';
  private returnModal: ActiveModal = 'title';
  private hasExistingSave = false;
  private activeBoss: { name: string; hp: number; maxHp: number; phase: number } | null = null;
  private regionBanner: { name: string; subtitle: string; key: number } | null = null;
  private bannerKey = 0;
  private tutorialStage: string | null = null;
  private interactLabel: string | null = null;
  private noticeToast: string | null = null;
  private noticeTimer: number | null = null;
  private dialogueState: DialogueDisplayState | null = null;
  private openingStep = 0;
  private activeEnding: EndingId = 'severance';
  private currentShrine: { id: string; roomId: string } | null = null;
  private rebindingKey: ActionKey | null = null;
  private touchActive = false;
  private lastHudStructureKey = '';
  private activeSubtitle: ActiveSubtitleState | null = null;
  private cinematicState: CinematicOverlayState | null = null;
  private creditsFromEnding: EndingId | null = null;

  public virtualInput: VirtualInputState = {
    left: false,
    right: false,
    jump: false,
    light: false,
    heavy: false,
    dodge: false,
    parry: false,
    interact: false,
    heal: false,
  };

  public onStartNewGame?: () => void;
  public onContinueGame?: () => void;
  public onResumePlay?: () => void;
  public onPauseGameplay?: () => void;
  public onReturnToTitle?: () => void;
  public onFastTravel?: (roomId: string) => void;
  public onRespawnAfterDeath?: () => void;
  public onTriggerEnding?: (ending: EndingId) => void;
  public onSkipTutorial?: () => void;
  public onSettingsChanged?: () => void;
  public onSkipCinematic?: () => void;
  public onReplayCinematic?: (sceneId: string) => void;

  constructor() {
    const el = document.getElementById('ui-overlay');
    if (!el) throw new Error('Missing #ui-overlay element');
    this.root = el;
    this.touchActive = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    voiceManager.onSubtitleChange = (sub) => {
      this.activeSubtitle = sub;
      if (this.activeModal === 'none' || this.activeModal === 'cinematic') {
        this.render();
      }
    };
    this.applySettingsToDOM();
  }

  public clearVirtualInputs(): void {
    this.virtualInput.left = false;
    this.virtualInput.right = false;
    this.virtualInput.jump = false;
    this.virtualInput.light = false;
    this.virtualInput.heavy = false;
    this.virtualInput.dodge = false;
    this.virtualInput.parry = false;
    this.virtualInput.interact = false;
    this.virtualInput.heal = false;
  }

  public applySettingsToDOM(): void {
    const scale = gameState.settings.textScale === 'small' ? '0.88' : gameState.settings.textScale === 'large' ? '1.16' : '1';
    document.documentElement.style.setProperty('--ui-font-scale', scale);
  }

  public setHasExistingSave(val: boolean): void {
    this.hasExistingSave = val;
    if (this.activeModal === 'title') this.render();
  }

  public showTitle(): void {
    this.activeBoss = null;
    this.dialogueState = null;
    this.activeModal = 'title';
    this.render();
  }

  public showCinematicOverlay(info: CinematicOverlayState): void {
    this.cinematicState = info;
    this.creditsFromEnding = null;
    this.activeModal = 'cinematic';
    this.render();
  }

  public updateCinematicOverlay(patch: Partial<CinematicOverlayState>): void {
    if (!this.cinematicState) return;
    this.cinematicState = {
      ...this.cinematicState,
      ...patch,
      heading: patch.heading,
      subheading: patch.subheading,
      subtitleSpeaker: patch.subtitleSpeaker,
      subtitleText: patch.subtitleText,
      subtitleEmotion: patch.subtitleEmotion,
    };
    if (this.activeModal === 'cinematic') {
      this.render();
    }
  }

  public hideCinematicOverlay(): void {
    this.cinematicState = null;
    if (this.activeModal === 'cinematic') {
      this.activeModal = 'none';
      this.render();
    }
  }

  public showOpeningCutscene(): void {
    this.openingStep = 0;
    this.activeModal = 'opening';
    const first = OPENING_CUTSCENE_LINES[0];
    if (first?.voiceId) {
      voiceManager.playLine(first.voiceId, { forceInterrupt: true, showSubtitle: false });
    }
    this.render();
  }

  public hideModals(): void {
    this.activeModal = 'none';
    this.rebindingKey = null;
    this.dialogueState = null;
    this.currentShrine = null;
    this.creditsFromEnding = null;
    this.render();
  }

  public openModal(modal: ActiveModal): void {
    if (modal !== 'settings' && modal !== 'controls' && modal !== 'credits' && modal !== 'gallery') {
      this.returnModal = this.activeModal === 'none' ? 'pause' : this.activeModal;
    } else if (
      this.activeModal === 'title' ||
      this.activeModal === 'pause' ||
      this.activeModal === 'ending'
    ) {
      this.returnModal = this.activeModal;
    }
    this.activeModal = modal;
    this.render();
  }

  public showShrineMenu(shrineId: string, roomId: string): void {
    this.currentShrine = { id: shrineId, roomId };
    this.activeModal = 'shrine';
    this.render();
  }

  public showDialogue(state: DialogueDisplayState): void {
    this.dialogueState = state;
    this.activeModal = 'dialogue';
    const vid = state.voiceLineIds?.[state.lineIndex];
    if (vid) {
      voiceManager.playLine(vid, { forceInterrupt: true, showSubtitle: false });
    }
    this.render();
  }

  public showEndingChoice(): void {
    voiceManager.stopCurrent();
    this.activeModal = 'ending_choice';
    this.render();
  }

  public showEndingSequence(ending: EndingId): void {
    this.activeEnding = ending;
    this.activeModal = 'ending';
    const info = ENDING_TEXTS[ending];
    if (info?.voiceId) {
      voiceManager.playLine(info.voiceId, { forceInterrupt: true, showSubtitle: false });
    }
    this.render();
  }

  public showGameOver(): void {
    this.activeModal = 'gameover';
    this.render();
  }

  public showRegionBanner(name: string, subtitle: string): void {
    this.bannerKey += 1;
    this.regionBanner = { name, subtitle, key: this.bannerKey };
    this.render();
    window.setTimeout(() => {
      if (this.regionBanner?.key === this.bannerKey) {
        this.regionBanner = null;
        this.render();
      }
    }, 3500);
  }

  public setTutorialPrompt(stage: string | null): void {
    if (this.tutorialStage === stage) return;
    this.tutorialStage = stage;
    this.render();
  }

  public setInteractPrompt(label: string | null): void {
    if (this.interactLabel === label) return;
    this.interactLabel = label;
    if (this.activeModal === 'none') this.render();
  }

  public setActiveBoss(boss: { name: string; hp: number; maxHp: number; phase: number } | null): void {
    this.activeBoss = boss;
    if (this.activeModal === 'none') this.render();
  }

  public toast(msg: string): void {
    this.noticeToast = msg;
    this.render();
    if (this.noticeTimer !== null) window.clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => {
      this.noticeToast = null;
      this.render();
    }, 3200);
  }

  public refreshHud(): void {
    if (this.activeModal !== 'none') return;
    const s = gameState.save;
    const d = gameState.getDerived();
    const structKey = [
      this.activeModal,
      this.regionBanner?.key ?? 0,
      this.noticeToast ?? '',
      this.tutorialStage && !s.tutorialCompleted ? this.tutorialStage : '',
      this.interactLabel ?? '',
      this.activeBoss ? this.activeBoss.name : '',
      this.activeSubtitle?.lineId ?? '',
      s.abilities.join(','),
    ].join('|');

    if (structKey !== this.lastHudStructureKey || !document.getElementById('hud-hp-fill')) {
      this.render();
      return;
    }

    const hpEl = document.getElementById('hud-hp-fill');
    const hpText = document.querySelector('[data-testid="hud-hp"]');
    const resEl = document.getElementById('hud-res-fill');
    const resText = document.querySelector('[data-testid="hud-res"]');
    const flasksEl = document.querySelector('[data-testid="hud-flasks"]');
    const saltEl = document.querySelector('[data-testid="hud-salt"]');
    if (hpEl) hpEl.style.width = `${Math.max(0, Math.min(100, (s.hp / d.maxHp) * 100))}%`;
    if (hpText) hpText.textContent = `${s.hp} / ${d.maxHp}`;
    if (resEl) resEl.style.width = `${Math.max(0, Math.min(100, (s.resonance / d.maxResonance) * 100))}%`;
    if (resText) resText.textContent = `${s.resonance} / ${d.maxResonance}`;
    if (flasksEl) flasksEl.innerHTML = `Flasks: <strong>${s.flasks}/${d.maxFlasks}</strong>`;
    if (saltEl) saltEl.innerHTML = `Echo-Salt: <strong>${s.echoSalt}</strong>`;

    if (this.activeBoss) {
      const bossFill = document.getElementById('hud-boss-fill');
      const bossName = document.getElementById('hud-boss-name');
      if (bossFill) bossFill.style.width = `${Math.max(0, (this.activeBoss.hp / this.activeBoss.maxHp) * 100)}%`;
      if (bossName) {
        bossName.textContent = `${this.activeBoss.name}${this.activeBoss.phase > 1 ? ` • PHASE ${this.activeBoss.phase}` : ''}`;
      }
    }
  }

  public handleGlobalKeyDown(e: KeyboardEvent): boolean {
    if (this.rebindingKey) {
      e.preventDefault();
      if (e.code !== 'Escape') {
        gameState.settings.bindings[this.rebindingKey] = e.code;
        SaveSystem.saveSettings(gameState.settings);
      }
      this.rebindingKey = null;
      this.render();
      return true;
    }

    if (this.activeModal === 'cinematic') {
      if (e.code === 'Space') {
        e.preventDefault();
        soundEngine.playSfx('ui');
        this.onSkipCinematic?.();
        return true;
      }
    }

    if (this.activeModal === 'opening') {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === gameState.settings.bindings.interact) {
        e.preventDefault();
        this.advanceOpening();
        return true;
      }
    }

    if (this.activeModal === 'dialogue' && this.dialogueState) {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === gameState.settings.bindings.interact) {
        e.preventDefault();
        this.advanceDialogue();
        return true;
      }
    }

    return false;
  }

  private advanceOpening(): void {
    soundEngine.playSfx('ui');
    voiceManager.stopCurrent();
    if (this.openingStep < OPENING_CUTSCENE_LINES.length - 1) {
      this.openingStep += 1;
      const nextLine = OPENING_CUTSCENE_LINES[this.openingStep];
      if (nextLine?.voiceId) {
        voiceManager.playLine(nextLine.voiceId, { forceInterrupt: true, showSubtitle: false });
      }
      this.render();
    } else {
      this.hideModals();
      this.onResumePlay?.();
    }
  }

  private advanceDialogue(): void {
    if (!this.dialogueState) return;
    soundEngine.playSfx('ui');
    voiceManager.stopCurrent();
    if (this.dialogueState.lineIndex < this.dialogueState.lines.length - 1) {
      this.dialogueState.lineIndex += 1;
      const vid = this.dialogueState.voiceLineIds?.[this.dialogueState.lineIndex];
      if (vid) {
        voiceManager.playLine(vid, { forceInterrupt: true, showSubtitle: false });
      }
      this.render();
    } else if (!this.dialogueState.choices || this.dialogueState.choices.length === 0) {
      const done = this.dialogueState.onComplete;
      this.dialogueState = null;
      this.hideModals();
      done();
    }
  }

  public render(): void {
    if (this.activeModal === 'title') {
      this.root.innerHTML = this.renderTitleHTML();
      this.bindTitleHandlers();
      return;
    }
    if (this.activeModal === 'cinematic' && this.cinematicState) {
      const c = this.cinematicState;
      const sub = this.activeSubtitle;
      const showSub =
        gameState.settings.subtitlesEnabled &&
        (sub
          ? { speaker: sub.speaker, text: sub.text, emotion: sub.emotion.replaceAll('_', ' ') }
          : c.subtitleText
            ? { speaker: c.subtitleSpeaker ?? '', text: c.subtitleText, emotion: c.subtitleEmotion ?? '' }
            : null);
      this.root.innerHTML = `
        <div class="cinematic-overlay" data-testid="cinematic-overlay" data-scene="${this.esc(c.sceneId)}">
          <div class="cinematic-letterbox-top" data-testid="cinematic-letterbox"></div>
          <div class="cinematic-letterbox-bottom"></div>
          ${c.skippable ? `<button class="cinematic-skip-btn" id="btn-cinematic-skip" data-testid="btn-cinematic-skip">SPACE — SKIP</button>` : ''}
          ${c.heading ? `<div class="cinematic-title-card" data-testid="cinematic-title-card"><div style="letter-spacing:0.2em;color:var(--bronze-lit);font-size:1.18em;">${this.esc(c.heading)}</div>${c.subheading ? `<div style="font-size:0.78em;letter-spacing:0.14em;color:var(--ivory-muted);margin-top:2px;">${this.esc(c.subheading)}</div>` : ''}</div>` : ''}
          ${showSub ? `<div class="subtitle-bar" style="bottom:clamp(32px,9vh,56px);" data-testid="subtitle-bar"><div>${showSub.speaker ? `<span class="subtitle-speaker">${this.esc(showSub.speaker)}</span>` : ''}${showSub.emotion ? `<span class="subtitle-tone">${this.esc(showSub.emotion)}</span>` : ''}</div><div class="subtitle-text">${this.esc(showSub.text)}</div></div>` : ''}
        </div>`;
      document.getElementById('btn-cinematic-skip')?.addEventListener('click', () => {
        soundEngine.playSfx('ui');
        this.onSkipCinematic?.();
      });
      return;
    }
    if (this.activeModal === 'opening') {
      const line = OPENING_CUTSCENE_LINES[this.openingStep];
      this.root.innerHTML = `
        <div class="title-screen" data-testid="opening-cutscene">
          <div class="gothic-panel modal-card" style="max-width:640px;text-align:center;">
            <div style="color:var(--echo);letter-spacing:0.18em;font-size:0.8em;margin-bottom:8px;">LORN VALE — PROLOGUE</div>
            <h2 style="margin:0 0 12px;color:var(--bronze-lit);letter-spacing:0.14em;">${this.esc(line.speaker)}</h2>
            <p style="font-size:1.12em;line-height:1.65;min-height:64px;margin:0 0 18px;">${this.esc(line.text)}</p>
            <div style="display:flex;justify-content:center;gap:12px;">
              <button class="gothic-btn primary" id="btn-opening-next">${this.openingStep < OPENING_CUTSCENE_LINES.length - 1 ? 'Continue' : 'Awaken on the Quay'}</button>
              <button class="gothic-btn" id="btn-opening-skip">Skip Prologue</button>
            </div>
          </div>
        </div>`;
      document.getElementById('btn-opening-next')?.addEventListener('click', () => this.advanceOpening());
      document.getElementById('btn-opening-skip')?.addEventListener('click', () => {
        soundEngine.playSfx('ui');
        voiceManager.stopCurrent();
        this.hideModals();
        this.onResumePlay?.();
      });
      return;
    }

    this.lastHudStructureKey = [
      this.activeModal,
      this.regionBanner?.key ?? 0,
      this.noticeToast ?? '',
      this.tutorialStage && !gameState.save.tutorialCompleted ? this.tutorialStage : '',
      this.interactLabel ?? '',
      this.activeBoss ? this.activeBoss.name : '',
      this.activeSubtitle?.lineId ?? '',
      gameState.save.abilities.join(','),
    ].join('|');

    const hudHtml = this.renderHudHTML();
    let modalHtml = '';
    switch (this.activeModal) {
      case 'confirm_new_game':
        modalHtml = this.renderConfirmNewGameHTML();
        break;
      case 'gallery':
        modalHtml = this.renderGalleryHTML();
        break;
      case 'pause':
        modalHtml = this.renderPauseHTML();
        break;
      case 'settings':
        modalHtml = this.renderSettingsHTML();
        break;
      case 'controls':
        modalHtml = this.renderControlsHTML();
        break;
      case 'credits':
        modalHtml = this.renderCreditsHTML();
        break;
      case 'inventory':
        modalHtml = this.renderInventoryHTML();
        break;
      case 'map':
        modalHtml = this.renderMapHTML();
        break;
      case 'shrine':
        modalHtml = this.renderShrineHTML();
        break;
      case 'dialogue':
        modalHtml = this.renderDialogueHTML();
        break;
      case 'gameover':
        modalHtml = this.renderGameOverHTML();
        break;
      case 'ending_choice':
        modalHtml = this.renderEndingChoiceHTML();
        break;
      case 'ending':
        modalHtml = this.renderEndingHTML();
        break;
      default:
        modalHtml = '';
    }

    const showTouch =
      this.activeModal === 'none' &&
      (gameState.settings.touchControls === 'on' || (gameState.settings.touchControls === 'auto' && this.touchActive));

    this.root.innerHTML = `${hudHtml}${showTouch ? this.renderTouchHTML() : ''}${modalHtml}`;
    this.bindDynamicHandlers();
  }

  private renderTitleHTML(): string {
    return `
      <div class="title-screen" data-testid="title-screen">
        <div class="title-crest">
          <svg width="56" height="56" viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <path d="M22 14H42L48 44H16L22 14Z" stroke="#d4b168" stroke-width="2.5" fill="rgba(92,230,208,0.1)"/>
            <path d="M32 8V14M30 18L35 28L29 38" stroke="#5ce6d0" stroke-width="2"/>
            <circle cx="32" cy="48" r="4" fill="#d4b168"/>
          </svg>
          <h1>A BELL BENEATH ASH</h1>
          <div class="subtitle">Chronicles of Lorn Vale</div>
        </div>
        <div class="menu-stack">
          ${this.hasExistingSave ? '<button class="gothic-btn primary" id="btn-continue" data-testid="btn-continue">Continue</button>' : ''}
          <button class="gothic-btn ${this.hasExistingSave ? '' : 'primary'}" id="btn-new-game" data-testid="btn-new-game">New Game</button>
          ${this.hasExistingSave ? '<button class="gothic-btn" id="btn-gallery" data-testid="btn-gallery">Story Gallery</button>' : ''}
          <button class="gothic-btn" id="btn-controls" data-testid="btn-controls">Controls</button>
          <button class="gothic-btn" id="btn-settings" data-testid="btn-settings">Settings</button>
          <button class="gothic-btn" id="btn-credits" data-testid="btn-credits">Credits</button>
        </div>
      </div>
    `;
  }

  private bindTitleHandlers(): void {
    document.getElementById('btn-continue')?.addEventListener('click', () => {
      soundEngine.unlock();
      soundEngine.playSfx('ui');
      this.onContinueGame?.();
    });
    document.getElementById('btn-new-game')?.addEventListener('click', () => {
      soundEngine.unlock();
      soundEngine.playSfx('ui');
      if (this.hasExistingSave) {
        this.openModal('confirm_new_game');
      } else {
        this.onStartNewGame?.();
      }
    });
    document.getElementById('btn-gallery')?.addEventListener('click', () => {
      soundEngine.unlock();
      soundEngine.playSfx('ui');
      this.openModal('gallery');
    });
    document.getElementById('btn-controls')?.addEventListener('click', () => {
      soundEngine.unlock();
      soundEngine.playSfx('ui');
      this.openModal('controls');
    });
    document.getElementById('btn-settings')?.addEventListener('click', () => {
      soundEngine.unlock();
      soundEngine.playSfx('ui');
      this.openModal('settings');
    });
    document.getElementById('btn-credits')?.addEventListener('click', () => {
      soundEngine.unlock();
      soundEngine.playSfx('ui');
      this.openModal('credits');
    });
  }

  private renderHudHTML(): string {
    const s = gameState.save;
    const d = gameState.getDerived();
    const hpPct = Math.max(0, Math.min(100, (s.hp / d.maxHp) * 100));
    const resPct = Math.max(0, Math.min(100, (s.resonance / d.maxResonance) * 100));
    const abBadge = (id: string, label: string) =>
      `<span class="hud-pill" style="border-color:${s.abilities.includes(id as never) ? 'var(--echo)' : 'rgba(94,72,38,0.4)'};opacity:${s.abilities.includes(id as never) ? 1 : 0.4}">${label}</span>`;

    const tut = this.tutorialStage && !s.tutorialCompleted ? TUTORIAL_PROMPTS[this.tutorialStage] : null;
    const bossHtml = this.activeBoss
      ? `<div class="boss-bar-wrap" data-testid="boss-hud">
           <div class="boss-name" id="hud-boss-name">${this.esc(this.activeBoss.name)} ${this.activeBoss.phase > 1 ? `• PHASE ${this.activeBoss.phase}` : ''}</div>
           <div class="bar-frame"><div class="bar-track" style="height:12px;"><div class="bar-fill-hp" id="hud-boss-fill" style="width:${Math.max(0, (this.activeBoss.hp / this.activeBoss.maxHp) * 100)}%"></div></div></div>
         </div>`
      : '';

    const subHtml =
      this.activeSubtitle && this.activeModal === 'none' && gameState.settings.subtitlesEnabled
        ? `<div class="subtitle-bar ${(this.activeBoss || this.interactLabel) ? 'raised' : ''}" data-testid="subtitle-bar">
             <div>
               <span class="subtitle-speaker">${this.esc(this.activeSubtitle.speaker)}</span>
               <span class="subtitle-tone">${this.esc(this.activeSubtitle.emotion.replaceAll('_', ' '))}</span>
             </div>
             <div class="subtitle-text">${this.esc(this.activeSubtitle.text)}</div>
           </div>`
        : '';

    return `
      <div class="hud-top-left" data-testid="hud">
        <div class="bar-frame">
          <div class="bar-track"><div class="bar-fill-hp" id="hud-hp-fill" style="width:${hpPct}%"></div></div>
          <div class="bar-label"><span>VITALITY</span><span data-testid="hud-hp">${s.hp} / ${d.maxHp}</span></div>
        </div>
        <div class="bar-frame">
          <div class="bar-track" style="height:7px;"><div class="bar-fill-res" id="hud-res-fill" style="width:${resPct}%"></div></div>
          <div class="bar-label"><span>RESONANCE</span><span data-testid="hud-res">${s.resonance} / ${d.maxResonance}</span></div>
        </div>
        <div class="hud-row">
          <span class="hud-pill" data-testid="hud-flasks">Flasks: <strong>${s.flasks}/${d.maxFlasks}</strong></span>
          <span class="hud-pill" data-testid="hud-salt" style="color:var(--echo-core);">Echo-Salt: <strong>${s.echoSalt}</strong></span>
        </div>
        <div class="hud-row">
          ${abBadge('cinderstep', 'Cinderstep')}
          ${abBadge('tidegrip', 'Tidegrip')}
          ${abBadge('echo_sight', 'Echo Sight')}
          ${abBadge('bellfall', 'Bellfall')}
        </div>
      </div>

      <div class="hud-top-right">
        <button class="hud-mini-btn" id="btn-hud-map" data-testid="btn-hud-map">Map [M]</button>
        <button class="hud-mini-btn" id="btn-hud-inv" data-testid="btn-hud-inv">Relics [I]</button>
        <button class="hud-mini-btn" id="btn-hud-pause" data-testid="btn-hud-pause">Pause [P]</button>
      </div>

      ${this.regionBanner ? `<div class="region-banner"><div style="letter-spacing:0.18em;color:var(--bronze-lit);font-size:1.15em;">${this.esc(this.regionBanner.name)}</div><div style="font-size:0.8em;color:var(--ivory-muted);margin-top:2px;">${this.esc(this.regionBanner.subtitle)}</div></div>` : ''}
      ${this.noticeToast ? `<div class="gothic-panel" style="position:absolute;top:52px;right:18px;max-width:min(360px,42vw);padding:7px 12px;border-color:var(--echo);color:var(--echo-core);font-size:0.86em;">${this.esc(this.noticeToast)}</div>` : ''}
      ${tut ? `<div class="gothic-panel tutorial-card ui-interactive" data-testid="tutorial-card"><div style="color:var(--bronze-lit);font-size:0.9em;letter-spacing:0.1em;margin-bottom:4px;">${this.esc(tut.title)}</div><div style="font-size:0.84em;line-height:1.4;margin-bottom:6px;">${this.esc(tut.body)}</div><button class="gothic-btn" style="padding:3px 10px;font-size:0.75em;" id="btn-skip-tut">Dismiss Tutorial</button></div>` : ''}
      ${this.interactLabel && this.activeModal === 'none' ? `<div class="interact-prompt" data-testid="interact-prompt">${this.esc(this.interactLabel)}</div>` : ''}
      ${subHtml}
      ${bossHtml}
    `;
  }

  private renderConfirmNewGameHTML(): string {
    return `
      <div class="modal-backdrop">
        <div class="gothic-panel modal-card" style="max-width:460px;text-align:center;">
          <div class="modal-header"><h2>Overwrite Existing Journey?</h2></div>
          <p style="line-height:1.6;">An existing save file was found in Lorn Vale. Starting a New Game will permanently replace it.</p>
          <div style="display:flex;justify-content:center;gap:12px;margin-top:18px;">
            <button class="gothic-btn primary" id="btn-confirm-ng">Begin Anew</button>
            <button class="gothic-btn" id="btn-cancel-ng">Keep Save</button>
          </div>
        </div>
      </div>`;
  }

  private renderPauseHTML(): string {
    return `
      <div class="modal-backdrop" data-testid="pause-menu">
        <div class="gothic-panel modal-card" style="max-width:340px;text-align:center;">
          <div class="modal-header"><h2>Paused</h2><button class="gothic-btn" id="btn-modal-close">Resume</button></div>
          <div class="menu-stack" style="width:100%;">
            <button class="gothic-btn primary" id="btn-resume">Resume Game</button>
            <button class="gothic-btn" id="btn-open-map">World Map</button>
            <button class="gothic-btn" id="btn-open-inv">Inventory & Relics</button>
            <button class="gothic-btn" id="btn-pause-gallery">Story Gallery</button>
            <button class="gothic-btn" id="btn-open-controls">Controls</button>
            <button class="gothic-btn" id="btn-open-settings">Settings</button>
            <button class="gothic-btn" id="btn-quit-title">Return to Title</button>
          </div>
        </div>
      </div>`;
  }

  private renderSettingsHTML(): string {
    const st = gameState.settings;
    return `
      <div class="modal-backdrop" data-testid="settings-modal">
        <div class="gothic-panel modal-card">
          <div class="modal-header"><h2>Settings</h2><button class="gothic-btn" id="btn-modal-back">Back</button></div>
          <div class="grid-2">
            <div>
              <label>Master Volume (<span id="lbl-master">${Math.round(st.masterVolume * 100)}%</span>)<br/>
                <input type="range" min="0" max="100" value="${Math.round(st.masterVolume * 100)}" id="rng-master" style="width:100%" />
              </label><br/><br/>
              <label>Voice Volume (<span id="lbl-voice">${Math.round(st.voiceVolume * 100)}%</span>)<br/>
                <input type="range" min="0" max="100" value="${Math.round(st.voiceVolume * 100)}" id="rng-voice" style="width:100%" />
              </label><br/><br/>
              <label>Music Volume (<span id="lbl-music">${Math.round(st.musicVolume * 100)}%</span>)<br/>
                <input type="range" min="0" max="100" value="${Math.round(st.musicVolume * 100)}" id="rng-music" style="width:100%" />
              </label><br/><br/>
              <label>Sound Effects (<span id="lbl-sfx">${Math.round(st.sfxVolume * 100)}%</span>)<br/>
                <input type="range" min="0" max="100" value="${Math.round(st.sfxVolume * 100)}" id="rng-sfx" style="width:100%" />
              </label><br/><br/>
              <label><input type="checkbox" id="chk-mute" ${st.muted ? 'checked' : ''}/> Mute All Game Audio</label><br/><br/>
              <label><input type="checkbox" id="chk-subtitles" ${st.subtitlesEnabled ? 'checked' : ''}/> Subtitles & Captions</label>
            </div>
            <div>
              <label><input type="checkbox" id="chk-shake" ${st.reducedShake ? 'checked' : ''}/> Reduced Camera Shake</label><br/><br/>
              <label><input type="checkbox" id="chk-flash" ${st.reducedFlash ? 'checked' : ''}/> Reduced Screen Flashing</label><br/><br/>
              <label>Interface Text Size<br/>
                <select id="sel-text-size" class="gothic-btn" style="width:100%;margin-top:4px;">
                  <option value="small" ${st.textScale === 'small' ? 'selected' : ''}>Compact</option>
                  <option value="normal" ${st.textScale === 'normal' ? 'selected' : ''}>Standard</option>
                  <option value="large" ${st.textScale === 'large' ? 'selected' : ''}>Large</option>
                </select>
              </label><br/><br/>
              <label>Touch Controls<br/>
                <select id="sel-touch" class="gothic-btn" style="width:100%;margin-top:4px;">
                  <option value="auto" ${st.touchControls === 'auto' ? 'selected' : ''}>Auto-Detect</option>
                  <option value="on" ${st.touchControls === 'on' ? 'selected' : ''}>Always Visible</option>
                  <option value="off" ${st.touchControls === 'off' ? 'selected' : ''}>Hidden</option>
                </select>
              </label>
            </div>
          </div>
        </div>
      </div>`;
  }

  private renderControlsHTML(): string {
    const b = gameState.settings.bindings;
    const labels: Array<[ActionKey, string]> = [
      ['left', 'Move Left'],
      ['right', 'Move Right'],
      ['up', 'Up / Aim'],
      ['down', 'Down / Drop'],
      ['jump', 'Jump / Double Jump'],
      ['lightAttack', 'Light Attack (Combo)'],
      ['heavyAttack', 'Heavy / Charge / Bellfall'],
      ['dodge', 'Dodge / Cinderstep'],
      ['parry', 'Parry'],
      ['interact', 'Interact / Tidegrip'],
      ['heal', 'Drink Lantern Flask'],
      ['ability1', 'Cinderstep Direct'],
      ['ability2', 'Tidegrip Direct'],
      ['ability3', 'Echo Sight Pulse'],
      ['map', 'World Map'],
      ['inventory', 'Inventory'],
      ['pause', 'Pause Menu'],
    ];
    const rows = labels
      .map(
        ([k, lbl]) => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px solid rgba(94,72,38,0.25);">
          <span>${lbl}</span>
          <button class="gothic-btn btn-rebind" data-key="${k}" style="padding:3px 10px;min-width:110px;">
            ${this.rebindingKey === k ? 'Press Key...' : this.esc(b[k])}
          </button>
        </div>`
      )
      .join('');
    return `
      <div class="modal-backdrop" data-testid="controls-modal">
        <div class="gothic-panel modal-card">
          <div class="modal-header"><h2>Controls & Keybindings</h2><button class="gothic-btn" id="btn-modal-back">Back</button></div>
          <div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap;">
            <button class="gothic-btn ${gameState.settings.keyboardPreset === 'qwerty' ? 'primary' : ''}" id="btn-preset-qwerty">QWERTY Preset</button>
            <button class="gothic-btn ${gameState.settings.keyboardPreset === 'azerty' ? 'primary' : ''}" id="btn-preset-azerty">AZERTY Preset</button>
            <span style="color:var(--ivory-muted);font-size:0.85em;align-self:center;">Gamepad supported automatically (D-Pad/Stick, A=Jump, X=Light, Y=Heavy, B=Dodge, LB=Parry).</span>
          </div>
          <div class="grid-2">${rows}</div>
        </div>
      </div>`;
  }

  public showEndingCredits(ending: EndingId): void {
    this.activeEnding = ending;
    this.creditsFromEnding = ending;
    this.activeModal = 'credits';
    this.render();
  }

  private renderGalleryHTML(): string {
    const viewed = gameState.save.storyFlags;
    const scenes = getStoryGalleryScenes();
    const cards = scenes
      .map((sc) => {
        const unlocked = viewed.includes(sc.storyFlag) || gameState.save.endingsReached.length > 0;
        return `
          <div style="border:1px solid ${unlocked ? 'var(--bronze-mid)' : 'rgba(94,72,38,0.3)'};padding:10px;background:rgba(12,15,22,0.85);">
            <div style="font-size:0.72em;color:var(--echo);letter-spacing:0.12em;text-transform:uppercase;">${this.esc(sc.region)} • ${this.esc(sc.category.replace('_', ' '))}</div>
            <div style="color:${unlocked ? 'var(--bronze-lit)' : 'var(--ivory-muted)'};font-weight:bold;margin:4px 0;">${unlocked ? this.esc(sc.title) : 'Sealed Memory'}</div>
            <div style="font-size:0.8em;color:var(--ivory-muted);min-height:36px;margin-bottom:8px;">${unlocked ? this.esc(sc.purpose) : 'Encounter this story moment in Lorn Vale to unlock replay.'}</div>
            ${unlocked ? `<button class="gothic-btn primary btn-replay-cin" data-replay-cin="${this.esc(sc.id)}" style="width:100%;padding:4px 8px;font-size:0.8em;">Replay Scene</button>` : `<button class="gothic-btn" disabled style="width:100%;padding:4px 8px;font-size:0.8em;opacity:0.45;">Locked</button>`}
          </div>`;
      })
      .join('');
    const unlockedCount = scenes.filter((sc) => viewed.includes(sc.storyFlag) || gameState.save.endingsReached.length > 0).length;
    return `
      <div class="modal-backdrop" data-testid="gallery-modal">
        <div class="gothic-panel modal-card" style="width:min(840px,94vw);">
          <div class="modal-header">
            <h2>Chronicles Gallery (${unlockedCount}/${scenes.length} Unlocked)</h2>
            <button class="gothic-btn" id="btn-modal-back">Back</button>
          </div>
          <div class="gallery-grid">${cards}</div>
        </div>
      </div>`;
  }

  private renderCreditsHTML(): string {
    const endingInfo = this.creditsFromEnding ? ENDING_TEXTS[this.creditsFromEnding] : null;
    const postCreditNote: Record<EndingId, string> = {
      severance: 'Post-Script: Beside the seawall breakwater, Orla strikes her chisel cleanly against new oak while storm clouds break gold.',
      refrain: 'Post-Script: A silver lantern flickers alone atop the Hollow Belfry while children down on the pier hum Elian’s tune.',
      unstruck_hour: 'Post-Script: Beside the still quay water sits an extinguished brass lantern—and twin footprints walking toward the town road.',
    };
    return `
      <div class="modal-backdrop" data-testid="credits-modal">
        <div class="gothic-panel modal-card" style="width:min(680px,92vw);text-align:center;">
          <div class="modal-header">
            <h2>${endingInfo ? this.esc(endingInfo.title) : 'Credits & Original Works'}</h2>
            ${this.creditsFromEnding ? '<button class="gothic-btn" id="btn-ending-title">Return to Title</button>' : '<button class="gothic-btn" id="btn-modal-back">Back</button>'}
          </div>
          <div class="credits-scroll-window" data-testid="animated-credits">
            <div class="credits-scroll-track">
              <div style="color:var(--bronze-lit);letter-spacing:0.2em;font-size:1.15em;">A BELL BENEATH ASH</div>
              <div style="color:var(--echo);font-size:0.85em;">${endingInfo ? this.esc(endingInfo.subtitle) : 'Chronicles of Lorn Vale'}</div>
              <div><strong>CAST & CHARACTER VOICE PROFILES</strong><br/>Mara Venn — Restrained Contralto<br/>Elian Venn — Warm Lyrical Echo<br/>Iven, Retired Bellwright — Weathered Baritone<br/>Orla, the Boatwright — Grounded Mezzo<br/>Nym, Blind Cartographer — Whispered Cadence<br/>The Ash Child — Delicate Youthful Contralto<br/>The Registrar — Ceremonial Bass-Baritone<br/>The First Listener — Layered Harmonic Chorus</div>
              <div><strong>ORIGINAL ENGINE & DIRECTION</strong><br/>Phaser 4.3.0 (“Arrakis”) • TypeScript • Web Audio Formant & Brass Synthesis • Original Pixel-Art Atlases & Normal Maps</div>
              ${this.creditsFromEnding ? `<div style="border-top:1px solid var(--bronze-dim);padding-top:12px;color:var(--echo-core);font-style:italic;">${this.esc(postCreditNote[this.creditsFromEnding])}</div>` : ''}
            </div>
          </div>
          <div style="display:flex;justify-content:center;gap:12px;">
            ${this.creditsFromEnding ? '<button class="gothic-btn primary" id="btn-ending-title-foot">Continue to Title & Gallery</button>' : ''}
          </div>
        </div>
      </div>`;
  }

  private renderInventoryHTML(): string {
    const s = gameState.save;
    const d = gameState.getDerived();
    const slots: Array<[EquipmentSlot, string]> = [
      ['seal', 'Memory Seal'],
      ['lantern', 'Lantern Shard'],
      ['engraving', 'Blade Engraving'],
      ['charm', 'Protective Charm'],
      ['relic', 'Passive Relic'],
    ];

    const equipHtml = slots
      .map(([slot, name]) => {
        const curId = s.equipped[slot];
        const curItem = curId ? ITEMS_CATALOG[curId] : null;
        const ownedForSlot = s.collectedItems.filter((id) => ITEMS_CATALOG[id]?.slot === slot);
        const btns = ownedForSlot
          .map(
            (id) =>
              `<button class="gothic-btn btn-equip ${curId === id ? 'primary' : ''}" data-slot="${slot}" data-item="${id}" style="margin:3px 4px 0 0;padding:3px 8px;font-size:0.78em;">${this.esc(ITEMS_CATALOG[id].name)}</button>`
          )
          .join('');
        return `<div style="border:1px solid var(--bronze-dim);padding:8px;margin-bottom:8px;">
          <div style="color:var(--bronze-lit);font-size:0.84em;">${name}: <strong>${curItem ? this.esc(curItem.name) : 'Empty'}</strong></div>
          <div style="font-size:0.8em;color:var(--ivory-muted);margin:3px 0;">${curItem ? this.esc(curItem.description) : 'Collect relics across Lorn Vale to equip.'}</div>
          <div>${btns}</div>
        </div>`;
      })
      .join('');

    const others = s.collectedItems
      .filter((id) => ITEMS_CATALOG[id] && ITEMS_CATALOG[id].kind !== 'equipment')
      .map(
        (id) => `<div style="border-bottom:1px solid rgba(94,72,38,0.3);padding:5px 0;">
          <strong style="color:${ITEMS_CATALOG[id].kind === 'memory' ? 'var(--echo)' : 'var(--bronze-lit)'}">${this.esc(ITEMS_CATALOG[id].name)}</strong>
          <div style="font-size:0.82em;color:var(--ivory-muted);">${this.esc(ITEMS_CATALOG[id].description)}</div>
        </div>`
      )
      .join('');

    return `
      <div class="modal-backdrop" data-testid="inventory-modal">
        <div class="gothic-panel modal-card">
          <div class="modal-header"><h2>Inventory & Relics</h2><button class="gothic-btn" id="btn-modal-close">Close</button></div>
          <div class="hud-row" style="margin-bottom:12px;">
            <span class="hud-pill">Max Vitality: ${d.maxHp}</span>
            <span class="hud-pill">Attack Power: ${Math.round(d.attackMult * 100)}%</span>
            <span class="hud-pill">Damage Taken: ${Math.round(d.defenseMult * 100)}%</span>
            <span class="hud-pill">Flask Heal: +${d.healAmount} HP</span>
          </div>
          <div class="grid-2">
            <div><h3 style="margin-top:0;color:var(--bronze-lit);">Equipped Relics</h3>${equipHtml}</div>
            <div><h3 style="margin-top:0;color:var(--bronze-lit);">Memories & Quest Keepsakes</h3>${others || '<p style="color:var(--ivory-muted);">No fragments recovered yet.</p>'}</div>
          </div>
        </div>
      </div>`;
  }

  private renderMapHTML(): string {
    const rooms = worldRegistry.getAllRooms();
    const s = gameState.save;
    const cells = rooms
      .map((r: RoomManifestEntry) => {
        const visited = s.visitedRooms.includes(r.id);
        const secret = s.revealedSecretRooms && (r.id === 'orchard_06_thorn_sanctum' || r.id === 'archive_05_echo_cistern');
        if (!visited && !secret) return '';
        const isCurrent = s.currentRoom === r.id;
        return `<div class="map-cell ${visited ? 'visited' : ''} ${isCurrent ? 'current' : ''} ${secret && !visited ? 'secret' : ''}"
          style="grid-column:${r.mapPos[0] + 1};grid-row:${r.mapPos[1] + 1};"
          title="${this.esc(r.title)}">
          ${r.hasShrine ? '✦' : r.bossId ? '☠' : r.abilityAltar ? '◈' : ''}
        </div>`;
      })
      .join('');
    const curRoom = worldRegistry.getRoom(s.currentRoom);
    return `
      <div class="modal-backdrop" data-testid="map-modal">
        <div class="gothic-panel modal-card" style="width:min(820px,94vw);">
          <div class="modal-header"><h2>Map of Lorn Vale</h2><button class="gothic-btn" id="btn-modal-close">Close</button></div>
          <div style="margin-bottom:8px;color:var(--echo-core);">Current Chamber: <strong>${this.esc(curRoom?.title ?? s.currentRoom)}</strong> (${s.visitedRooms.length}/38 Explored)</div>
          <div class="map-canvas-grid">${cells}</div>
          <div style="margin-top:10px;font-size:0.8em;color:var(--ivory-muted);">Legend: ✦ Lantern Shrine • ☠ Guardian Boss • ◈ Ability Altar • Teal Highlight = Current Location</div>
        </div>
      </div>`;
  }

  private renderShrineHTML(): string {
    const s = gameState.save;
    const upgKeys: Array<[keyof UpgradeLevels, string, string]> = [
      ['blade', 'Temper Wakeshard', '+16% Attack Damage'],
      ['coat', 'Anneal Ash Coat', '-8% Damage Taken'],
      ['vessel', 'Widen Vitality Vessel', '+20 Max Vitality'],
      ['chime', 'Deepen Resonance Chime', '+15 Max Resonance'],
      ['flask', 'Distill Lantern Flask', '+1 Flask & +12 Heal'],
    ];
    const upgHtml = upgKeys
      .map(([k, title, desc]) => {
        const cost = gameState.getUpgradeCost(k);
        const cap = k === 'flask' ? 4 : 5;
        const lvl = s.upgrades[k];
        const can = gameState.canUpgrade(k);
        return `<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(94,72,38,0.3);padding:6px 0;">
          <div><strong>${title}</strong> (Lv.${lvl}/${cap})<br/><span style="font-size:0.8em;color:var(--ivory-muted);">${desc}</span></div>
          <button class="gothic-btn btn-upg" data-upg="${k}" ${can ? '' : 'disabled'}>${lvl >= cap ? 'MAX' : `${cost} Salt`}</button>
        </div>`;
      })
      .join('');

    const fastTravelRooms = worldRegistry.getShrineRooms().filter((r) => r.shrineId && s.unlockedShrines.includes(r.shrineId));
    const travelHtml = fastTravelRooms
      .map(
        (r) => `<button class="gothic-btn btn-travel" data-room="${r.id}" ${r.id === this.currentShrine?.roomId ? 'disabled' : ''} style="margin:4px 4px 0 0;">
          ${this.esc(r.title)} ${r.id === this.currentShrine?.roomId ? '(Here)' : ''}
        </button>`
      )
      .join('');

    return `
      <div class="modal-backdrop" data-testid="shrine-modal">
        <div class="gothic-panel modal-card">
          <div class="modal-header"><h2>Lantern Shrine</h2><button class="gothic-btn" id="btn-modal-close">Leave Shrine</button></div>
          <div style="margin-bottom:12px;color:var(--echo-core);">Echo-Salt Held: <strong>${s.echoSalt}</strong> • Vitality & Flasks Restored • Progress Saved</div>
          <div class="grid-2">
            <div><h3 style="margin-top:0;color:var(--bronze-lit);">Temper & Upgrades</h3>${upgHtml}</div>
            <div>
              <h3 style="margin-top:0;color:var(--bronze-lit);">Fast Travel</h3>
              <div>${travelHtml || '<span style="color:var(--ivory-muted);">Discover other shrines to fast travel.</span>'}</div>
              <div style="margin-top:16px;"><button class="gothic-btn" id="btn-shrine-equip">Manage Relics</button></div>
            </div>
          </div>
        </div>
      </div>`;
  }

  private renderDialogueHTML(): string {
    if (!this.dialogueState) return '';
    const d = this.dialogueState;
    const text = d.lines[d.lineIndex] ?? '';
    const isLast = d.lineIndex >= d.lines.length - 1;
    const choicesHtml =
      isLast && d.choices && d.choices.length > 0
        ? d.choices.map((c, idx) => `<button class="gothic-btn primary btn-dlg-choice" data-idx="${idx}">${this.esc(c.label)}</button>`).join('')
        : `<button class="gothic-btn primary" id="btn-dlg-next">${isLast ? 'Close' : 'Next'}</button>`;

    return `
      <div class="gothic-panel dialogue-box" data-testid="dialogue-box">
        <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px;">
          <strong style="color:var(--bronze-lit);letter-spacing:0.12em;">${this.esc(d.speaker)}</strong>
          <span style="font-size:0.78em;color:var(--ivory-muted);">${this.esc(d.title)}</span>
        </div>
        <p style="margin:0 0 12px;line-height:1.55;">${this.esc(text)}</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;">${choicesHtml}</div>
      </div>`;
  }

  private renderGameOverHTML(): string {
    return `
      <div class="modal-backdrop" data-testid="gameover-modal">
        <div class="gothic-panel modal-card" style="max-width:440px;text-align:center;">
          <h2 style="color:var(--crimson-lit);letter-spacing:0.18em;margin-top:4px;">THE LANTERN FADES</h2>
          <p style="line-height:1.6;">Half of your carried Echo-Salt remains anchored where you fell. Return to recover it.</p>
          <button class="gothic-btn primary" id="btn-respawn">Awaken at Lantern Shrine</button>
        </div>
      </div>`;
  }

  private renderEndingChoiceHTML(): string {
    const canTrue = gameState.canUnlockTrueEnding();
    return `
      <div class="modal-backdrop" data-testid="ending-choice-modal">
        <div class="gothic-panel modal-card" style="max-width:600px;">
          <div class="modal-header"><h2>The First Bell Awaits</h2></div>
          <p style="line-height:1.6;">Before you hangs the cracked bronze First Bell of Lorn Vale. Inside it trembles the faint echo of your sister Elian, woven among a thousand stolen voices.</p>
          <div style="display:flex;flex-direction:column;gap:10px;margin-top:14px;">
            <button class="gothic-btn" data-ending="severance">
              <strong>The Severance</strong> — Shatter the First Bell, returning grief and dawn to Lorn Vale.
            </button>
            <button class="gothic-btn" data-ending="refrain">
              <strong>The Refrain</strong> — Give up Mara’s name to restore the Bell’s original mercy and bring Elian back.
            </button>
            <button class="gothic-btn primary" data-ending="unstruck_hour" ${canTrue ? '' : 'disabled'}>
              <strong>The Unstruck Hour (True Ending)</strong> — ${canTrue ? 'Sound the Counter-Melody to free both the dead and the living.' : 'Requires Counter-Melody, 4+ Memories, Iven & Ash Child quests.'}
            </button>
          </div>
        </div>
      </div>`;
  }

  private renderEndingHTML(): string {
    const info = ENDING_TEXTS[this.activeEnding];
    const body = info.paragraphs.map((p) => `<p style="line-height:1.65;">${this.esc(p)}</p>`).join('');
    return `
      <div class="modal-backdrop" data-testid="ending-modal">
        <div class="gothic-panel modal-card" style="max-width:660px;text-align:center;">
          <div style="color:var(--echo);letter-spacing:0.16em;font-size:0.82em;margin-bottom:6px;">${this.esc(info.subtitle)}</div>
          <h2 style="color:var(--bronze-lit);letter-spacing:0.14em;margin-top:0;">${this.esc(info.title)}</h2>
          <div style="text-align:left;margin:14px 0;">${body}</div>
          <div style="display:flex;justify-content:center;gap:12px;margin-top:18px;">
            <button class="gothic-btn primary" id="btn-ending-credits">View Credits</button>
            <button class="gothic-btn" id="btn-ending-title">Return to Title</button>
          </div>
        </div>
      </div>`;
  }

  private renderTouchHTML(): string {
    return `
      <div class="touch-controls">
        <div class="touch-cluster-left">
          <button class="touch-btn" data-v="left">◀</button>
          <button class="touch-btn" data-v="right">▶</button>
        </div>
        <div class="touch-cluster-right">
          <button class="touch-btn" data-v="interact">USE</button>
          <button class="touch-btn" data-v="parry">PRY</button>
          <button class="touch-btn" data-v="dodge">DSH</button>
          <button class="touch-btn" data-v="heal">HEL</button>
          <button class="touch-btn" data-v="light">ATK</button>
          <button class="touch-btn" data-v="heavy">HVY</button>
          <button class="touch-btn" data-v="jump">JMP</button>
        </div>
      </div>`;
  }

  private bindDynamicHandlers(): void {
    document.getElementById('btn-hud-map')?.addEventListener('click', () => {
      soundEngine.playSfx('ui');
      this.onPauseGameplay?.();
      this.openModal('map');
    });
    document.getElementById('btn-hud-inv')?.addEventListener('click', () => {
      soundEngine.playSfx('ui');
      this.onPauseGameplay?.();
      this.openModal('inventory');
    });
    document.getElementById('btn-hud-pause')?.addEventListener('click', () => {
      soundEngine.playSfx('ui');
      this.onPauseGameplay?.();
      this.openModal('pause');
    });
    document.getElementById('btn-skip-tut')?.addEventListener('click', () => {
      soundEngine.playSfx('ui');
      this.tutorialStage = null;
      this.onSkipTutorial?.();
      this.render();
    });

    document.getElementById('btn-modal-close')?.addEventListener('click', () => {
      soundEngine.playSfx('ui');
      this.hideModals();
      this.onResumePlay?.();
    });
    document.getElementById('btn-modal-back')?.addEventListener('click', () => {
      soundEngine.playSfx('ui');
      this.activeModal = this.returnModal;
      this.render();
    });

    document.getElementById('btn-confirm-ng')?.addEventListener('click', () => {
      soundEngine.playSfx('ui');
      this.onStartNewGame?.();
    });
    document.getElementById('btn-cancel-ng')?.addEventListener('click', () => {
      soundEngine.playSfx('ui');
      this.showTitle();
    });

    document.getElementById('btn-resume')?.addEventListener('click', () => {
      soundEngine.playSfx('ui');
      this.hideModals();
      this.onResumePlay?.();
    });
    document.getElementById('btn-open-map')?.addEventListener('click', () => this.openModal('map'));
    document.getElementById('btn-open-inv')?.addEventListener('click', () => this.openModal('inventory'));
    document.getElementById('btn-pause-gallery')?.addEventListener('click', () => this.openModal('gallery'));
    document.getElementById('btn-open-controls')?.addEventListener('click', () => this.openModal('controls'));
    document.getElementById('btn-open-settings')?.addEventListener('click', () => this.openModal('settings'));
    document.getElementById('btn-quit-title')?.addEventListener('click', () => {
      soundEngine.playSfx('ui');
      this.onReturnToTitle?.();
    });

    document.querySelectorAll('.btn-replay-cin').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sceneId = (btn as HTMLElement).dataset.replayCin;
        if (sceneId) {
          soundEngine.playSfx('ui');
          this.onReplayCinematic?.(sceneId);
        }
      });
    });

    // Settings controls
    const bindRange = (id: string, lblId: string, cb: (v: number) => void) => {
      document.getElementById(id)?.addEventListener('input', (ev) => {
        const raw = Number((ev.target as HTMLInputElement).value);
        cb(raw / 100);
        const lbl = document.getElementById(lblId);
        if (lbl) lbl.textContent = `${raw}%`;
        SaveSystem.saveSettings(gameState.settings);
        this.onSettingsChanged?.();
      });
    };
    bindRange('rng-master', 'lbl-master', (v) => (gameState.settings.masterVolume = v));
    bindRange('rng-voice', 'lbl-voice', (v) => (gameState.settings.voiceVolume = v));
    bindRange('rng-music', 'lbl-music', (v) => (gameState.settings.musicVolume = v));
    bindRange('rng-sfx', 'lbl-sfx', (v) => (gameState.settings.sfxVolume = v));

    document.getElementById('chk-mute')?.addEventListener('change', (ev) => {
      gameState.settings.muted = (ev.target as HTMLInputElement).checked;
      SaveSystem.saveSettings(gameState.settings);
      this.onSettingsChanged?.();
    });
    document.getElementById('chk-subtitles')?.addEventListener('change', (ev) => {
      gameState.settings.subtitlesEnabled = (ev.target as HTMLInputElement).checked;
      SaveSystem.saveSettings(gameState.settings);
      this.onSettingsChanged?.();
      this.render();
    });
    document.getElementById('chk-shake')?.addEventListener('change', (ev) => {
      gameState.settings.reducedShake = (ev.target as HTMLInputElement).checked;
      SaveSystem.saveSettings(gameState.settings);
    });
    document.getElementById('chk-flash')?.addEventListener('change', (ev) => {
      gameState.settings.reducedFlash = (ev.target as HTMLInputElement).checked;
      SaveSystem.saveSettings(gameState.settings);
    });
    document.getElementById('sel-text-size')?.addEventListener('change', (ev) => {
      gameState.settings.textScale = (ev.target as HTMLSelectElement).value as 'small' | 'normal' | 'large';
      SaveSystem.saveSettings(gameState.settings);
      this.applySettingsToDOM();
    });
    document.getElementById('sel-touch')?.addEventListener('change', (ev) => {
      gameState.settings.touchControls = (ev.target as HTMLSelectElement).value as 'auto' | 'on' | 'off';
      SaveSystem.saveSettings(gameState.settings);
    });

    // Rebinding
    document.querySelectorAll('.btn-rebind').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.rebindingKey = (btn as HTMLElement).dataset.key as ActionKey;
        this.render();
      });
    });
    document.getElementById('btn-preset-qwerty')?.addEventListener('click', () => {
      gameState.settings.keyboardPreset = 'qwerty';
      gameState.settings.bindings = getPresetBindings('qwerty');
      SaveSystem.saveSettings(gameState.settings);
      this.render();
    });
    document.getElementById('btn-preset-azerty')?.addEventListener('click', () => {
      gameState.settings.keyboardPreset = 'azerty';
      gameState.settings.bindings = getPresetBindings('azerty');
      SaveSystem.saveSettings(gameState.settings);
      this.render();
    });

    // Equipping & Upgrades
    document.querySelectorAll('.btn-equip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const el = btn as HTMLElement;
        const slot = el.dataset.slot as EquipmentSlot;
        const item = el.dataset.item;
        soundEngine.playSfx('ui');
        const nextItem = gameState.save.equipped[slot] === item ? undefined : item;
        gameState.equipItem(slot, nextItem);
        void SaveSystem.writeSave(gameState.save);
        this.render();
      });
    });
    document.querySelectorAll('.btn-upg').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = (btn as HTMLElement).dataset.upg as keyof UpgradeLevels;
        if (gameState.applyUpgrade(key)) {
          soundEngine.playSfx('collect');
          void SaveSystem.writeSave(gameState.save);
          this.render();
        }
      });
    });
    document.querySelectorAll('.btn-travel').forEach((btn) => {
      btn.addEventListener('click', () => {
        const room = (btn as HTMLElement).dataset.room;
        if (room) {
          soundEngine.playSfx('bell');
          this.hideModals();
          this.onFastTravel?.(room);
        }
      });
    });
    document.getElementById('btn-shrine-equip')?.addEventListener('click', () => this.openModal('inventory'));

    // Dialogue
    document.getElementById('btn-dlg-next')?.addEventListener('click', () => this.advanceDialogue());
    document.querySelectorAll('.btn-dlg-choice').forEach((btn) => {
      btn.addEventListener('click', () => {
        voiceManager.stopCurrent();
        const idx = Number((btn as HTMLElement).dataset.idx);
        const choice = this.dialogueState?.choices?.[idx];
        const done = this.dialogueState?.onComplete;
        this.dialogueState = null;
        this.hideModals();
        choice?.onPick();
        done?.();
      });
    });

    // Game Over & Endings
    document.getElementById('btn-respawn')?.addEventListener('click', () => {
      soundEngine.playSfx('ui');
      this.hideModals();
      this.onRespawnAfterDeath?.();
    });
    document.querySelectorAll('[data-ending]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ending = (btn as HTMLElement).dataset.ending as EndingId;
        soundEngine.playSfx('bell');
        this.onTriggerEnding?.(ending);
      });
    });
    document.getElementById('btn-ending-credits')?.addEventListener('click', () => {
      this.returnModal = 'ending';
      this.showEndingCredits(this.activeEnding);
    });
    document.getElementById('btn-ending-title')?.addEventListener('click', () => {
      this.onReturnToTitle?.();
    });
    document.getElementById('btn-ending-title-foot')?.addEventListener('click', () => {
      this.onReturnToTitle?.();
    });

    // Touch buttons
    document.querySelectorAll('.touch-btn').forEach((btn) => {
      const k = (btn as HTMLElement).dataset.v as keyof VirtualInputState;
      const setState = (val: boolean) => {
        this.virtualInput[k] = val;
      };
      btn.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        soundEngine.unlock();
        setState(true);
      });
      btn.addEventListener('pointerup', () => setState(false));
      btn.addEventListener('pointercancel', () => setState(false));
      btn.addEventListener('pointerleave', () => setState(false));
    });
  }

  private esc(str: string): string {
    return str
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  }
}
