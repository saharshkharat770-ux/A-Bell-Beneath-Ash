import type { RegionId } from '../core/Types';
import { gameState } from '../core/GameState';
import { recordDiagLog } from '../player/PlayerStateMachine';
import { soundEngine } from './SoundEngine';
import { VOICE_LINES, VOICE_LINES_BY_ID, type DialogueLine, type VoiceCategory } from './VoiceData';

export interface ActiveSubtitleState {
  lineId: string;
  characterId: string;
  speaker: string;
  text: string;
  emotion: string;
  isRecordedAudio: boolean;
}

const MAX_BUFFER_CACHE = 24;

export class VoiceManager {
  private bufferCache = new Map<string, AudioBuffer>();
  private inFlight = new Map<string, Promise<AudioBuffer | null>>();
  private activeLine: DialogueLine | null = null;
  private activeSource: { stop: (fadeSec?: number) => void } | null = null;
  private subtitleTimer: number | null = null;
  private lastCategoryPlayedAt = new Map<VoiceCategory | string, number>();
  private lastLinePlayedAt = new Map<string, number>();
  private globalBarkPlayedAt = 0;
  private paused = false;

  public onSubtitleChange?: (sub: ActiveSubtitleState | null) => void;
  public onAnimationCue?: (characterId: string, animation: string) => void;

  public getCachedBufferCount(): number {
    return this.bufferCache.size;
  }

  public getLine(lineId: string): DialogueLine | undefined {
    return VOICE_LINES_BY_ID.get(lineId);
  }

  public preloadOpening(): void {
    void this.preloadFiltered((l) => l.category === 'opening' || (l.region === 'quay' && l.priority >= 8));
  }

  public preloadRegion(region: RegionId): void {
    this.unloadOffRegionBuffers(region);
    void this.preloadFiltered((l) => l.region === region);
  }

  public unloadOffRegionBuffers(keepRegion: RegionId): void {
    for (const [id] of Array.from(this.bufferCache.entries())) {
      const line = VOICE_LINES_BY_ID.get(id);
      if (line && line.region !== 'global' && line.region !== keepRegion && line.priority < 9) {
        this.bufferCache.delete(id);
      }
    }
  }

  private async preloadFiltered(pred: (line: DialogueLine) => boolean): Promise<void> {
    const candidates = VOICE_LINES.filter((l) => l.audioReady && pred(l)).slice(0, 12);
    for (const line of candidates) {
      if (!this.bufferCache.has(line.id)) {
        await this.loadAudioBuffer(line);
      }
    }
  }

  private async loadAudioBuffer(line: DialogueLine): Promise<AudioBuffer | null> {
    if (!line.audioReady) return null;
    if (this.bufferCache.has(line.id)) {
      const buf = this.bufferCache.get(line.id)!;
      this.bufferCache.delete(line.id);
      this.bufferCache.set(line.id, buf);
      return buf;
    }
    const existing = this.inFlight.get(line.id);
    if (existing) return existing;

    const task = (async () => {
      try {
        const res = await fetch(line.audioPath);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        const ctx = soundEngine.getAudioContext();
        if (!ctx) return null;
        const decoded = await ctx.decodeAudioData(arr);
        if (this.bufferCache.size >= MAX_BUFFER_CACHE) {
          const oldestKey = this.bufferCache.keys().next().value;
          if (oldestKey) this.bufferCache.delete(oldestKey);
        }
        this.bufferCache.set(line.id, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.inFlight.delete(line.id);
      }
    })();
    this.inFlight.set(line.id, task);
    return task;
  }

  public canTriggerBark(category: VoiceCategory, cooldownMs: number, minGlobalGapMs = 11000): boolean {
    const now = performance.now();
    if (now - this.globalBarkPlayedAt < minGlobalGapMs) return false;
    const prev = this.lastCategoryPlayedAt.get(category) ?? 0;
    return now - prev >= cooldownMs;
  }

  public playLine(
    lineId: string,
    options?: {
      forceInterrupt?: boolean;
      subtitleDurationMs?: number;
      showSubtitle?: boolean;
      cooldownMs?: number;
    }
  ): boolean {
    const line = VOICE_LINES_BY_ID.get(lineId);
    if (!line) return false;

    const now = performance.now();
    if (options?.cooldownMs) {
      const lastLine = this.lastLinePlayedAt.get(lineId) ?? 0;
      if (now - lastLine < options.cooldownMs) return false;
    }

    // Do not interrupt higher-priority active speech unless forced
    if (this.activeLine && !options?.forceInterrupt && line.priority < this.activeLine.priority) {
      return false;
    }

    this.stopCurrent(0.07);
    this.paused = false;
    this.activeLine = line;
    this.lastLinePlayedAt.set(lineId, now);
    this.lastCategoryPlayedAt.set(line.category, now);
    if (line.category === 'combat' || line.category === 'shrine' || line.category === 'region') {
      this.globalBarkPlayedAt = now;
    }

    if (line.animation) {
      this.onAnimationCue?.(line.characterId, line.animation);
    }

    recordDiagLog('VOICE', `${line.characterId}:${line.id} (${line.emotion})`);

    const subtitleAllowed =
      line.subtitleEnabled &&
      gameState.settings.subtitlesEnabled &&
      (options?.showSubtitle ?? true);

    if (subtitleAllowed) {
      this.onSubtitleChange?.({
        lineId: line.id,
        characterId: line.characterId,
        speaker: line.speaker,
        text: line.text,
        emotion: line.emotion,
        isRecordedAudio: line.audioReady,
      });
    } else {
      this.onSubtitleChange?.(null);
    }

    const durationMs = Math.max(1200, options?.subtitleDurationMs ?? Math.round(line.duration * 1000));

    // Attempt real compressed recording if marked ready; otherwise play character acoustic signature
    soundEngine.unlock();
    if (line.audioReady) {
      void this.playDecodedRecording(line, durationMs);
    } else if (soundEngine.canPlayAudio()) {
      soundEngine.setMusicDuck(true);
      this.activeSource = soundEngine.playCharacterVoiceCue(line.characterId, line.emotion);
    }

    this.scheduleFinish(durationMs);
    return true;
  }

  private async playDecodedRecording(line: DialogueLine, fallbackDurationMs: number): Promise<void> {
    const buf = await this.loadAudioBuffer(line);
    if (this.activeLine?.id !== line.id || this.paused) return;

    const ctx = soundEngine.getAudioContext();
    const bus = soundEngine.getVoiceOutputNode();
    if (buf && ctx && bus && soundEngine.canPlayAudio()) {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buf;
      gain.gain.value = 1.0;
      src.connect(gain);
      gain.connect(bus);
      soundEngine.setMusicDuck(true);
      src.start();
      this.activeSource = {
        stop: (fadeSec = 0.08) => {
          try {
            const t = ctx.currentTime;
            gain.gain.cancelScheduledValues(t);
            gain.gain.setValueAtTime(gain.gain.value, t);
            gain.gain.linearRampToValueAtTime(0.0001, t + Math.max(0.02, fadeSec));
            src.stop(t + Math.max(0.03, fadeSec) + 0.01);
          } catch {
            // Safe stop
          }
        },
      };
      this.scheduleFinish(Math.max(1200, Math.round(buf.duration * 1000) + 180));
    } else if (soundEngine.canPlayAudio()) {
      soundEngine.setMusicDuck(true);
      this.activeSource = soundEngine.playCharacterVoiceCue(line.characterId, line.emotion);
      this.scheduleFinish(fallbackDurationMs);
    }
  }

  private scheduleFinish(durationMs: number): void {
    if (this.subtitleTimer !== null) {
      window.clearTimeout(this.subtitleTimer);
    }
    this.subtitleTimer = window.setTimeout(() => {
      this.subtitleTimer = null;
      this.activeLine = null;
      this.activeSource = null;
      soundEngine.setMusicDuck(false);
      this.onSubtitleChange?.(null);
    }, durationMs);
  }

  public stopCurrent(fadeSec = 0.08): void {
    if (this.subtitleTimer !== null) {
      window.clearTimeout(this.subtitleTimer);
      this.subtitleTimer = null;
    }
    if (this.activeSource) {
      this.activeSource.stop(fadeSec);
      this.activeSource = null;
    }
    this.activeLine = null;
    soundEngine.setMusicDuck(false);
    this.onSubtitleChange?.(null);
  }

  public pause(): void {
    this.paused = true;
    this.stopCurrent(0.05);
  }

  public resume(): void {
    this.paused = false;
  }

  public resetCooldowns(): void {
    this.lastCategoryPlayedAt.clear();
    this.lastLinePlayedAt.clear();
    this.globalBarkPlayedAt = 0;
  }
}

export const voiceManager = new VoiceManager();
