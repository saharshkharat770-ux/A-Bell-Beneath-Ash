import type { BossId, EnemyKind, GameSettings, RegionId } from '../core/Types';
import { VOICE_PROFILES, type VoiceCharacterId } from './VoiceData';

export type MusicThemeId =
  | 'menu'
  | 'silence'
  | 'cinematic_tension'
  | RegionId
  | 'boss'
  | 'final_boss'
  | 'ending';

interface ThemeSpec {
  tempoMs: number;
  scale: number[]; // MIDI notes
  bass: number[];
  waveform: OscillatorType;
  bellShimmer: boolean;
  silent?: boolean;
}

const THEME_SPECS: Record<MusicThemeId, ThemeSpec> = {
  menu: { tempoMs: 780, scale: [50, 53, 57, 58, 62, 65, 69], bass: [38, 38, 34, 36], waveform: 'triangle', bellShimmer: true },
  silence: { tempoMs: 1200, scale: [50], bass: [38], waveform: 'sine', bellShimmer: false, silent: true },
  cinematic_tension: { tempoMs: 920, scale: [48, 51, 55, 56, 60], bass: [36, 36, 35, 36], waveform: 'sine', bellShimmer: true },
  quay: { tempoMs: 680, scale: [52, 55, 59, 60, 64, 67, 71], bass: [40, 40, 36, 38], waveform: 'sine', bellShimmer: true },
  cinder: { tempoMs: 520, scale: [49, 52, 55, 56, 61, 64, 67], bass: [37, 37, 35, 36], waveform: 'sawtooth', bellShimmer: false },
  orchard: { tempoMs: 740, scale: [53, 56, 60, 61, 65, 68, 72], bass: [41, 41, 39, 37], waveform: 'triangle', bellShimmer: true },
  archive: { tempoMs: 700, scale: [54, 57, 61, 62, 66, 69, 73], bass: [42, 42, 38, 40], waveform: 'sine', bellShimmer: true },
  belfry: { tempoMs: 600, scale: [48, 51, 55, 56, 60, 63, 67], bass: [36, 36, 34, 35], waveform: 'triangle', bellShimmer: true },
  boss: { tempoMs: 320, scale: [48, 51, 54, 55, 60, 63, 66], bass: [36, 36, 39, 35], waveform: 'sawtooth', bellShimmer: false },
  final_boss: { tempoMs: 280, scale: [50, 53, 56, 57, 62, 65, 68], bass: [38, 38, 41, 37], waveform: 'sawtooth', bellShimmer: true },
  ending: { tempoMs: 840, scale: [55, 59, 62, 66, 67, 71, 74], bass: [43, 40, 38, 43], waveform: 'sine', bellShimmer: true },
};

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private sharedNoiseBuf: AudioBuffer | null = null;
  private platformMuted = false;
  private externalPaused = false;
  private musicDucked = false;
  private settings: GameSettings | null = null;
  private currentTheme: MusicThemeId | null = null;
  private musicTimer: number | null = null;
  private stepIdx = 0;
  private rainNode: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private vocalCooldowns = new Map<string, number>();

  public bindSettings(settings: GameSettings): void {
    this.settings = settings;
    this.applyVolumes();
  }

  public setPlatformMuted(muted: boolean): void {
    this.platformMuted = muted;
    this.applyVolumes();
  }

  public setExternalPaused(paused: boolean): void {
    this.externalPaused = paused;
    this.applyVolumes();
    if (this.ctx) {
      if (paused && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      } else if (!paused && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    }
  }

  public setMusicDuck(ducked: boolean): void {
    if (this.musicDucked === ducked) return;
    this.musicDucked = ducked;
    this.applyVolumes();
  }

  public canPlayAudio(): boolean {
    return Boolean(
      this.ctx &&
      this.ctx.state === 'running' &&
      !this.platformMuted &&
      !this.externalPaused &&
      !this.settings?.muted
    );
  }

  public getAudioContext(): AudioContext | null {
    return this.ctx;
  }

  public getVoiceOutputNode(): GainNode | null {
    return this.voiceGain;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      try {
        this.ctx = new AudioCtor();
        this.masterGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.voiceGain = this.ctx.createGain();
        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.voiceGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.applyVolumes();
        if (this.currentTheme && this.musicTimer === null) {
          this.startThemeLoop(this.currentTheme);
        }
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended' && !this.externalPaused) {
      void this.ctx.resume().catch(() => {});
    }
  }

  public applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain || !this.voiceGain) return;
    const effectiveMute = this.platformMuted || this.externalPaused || Boolean(this.settings?.muted);
    const master = effectiveMute ? 0 : (this.settings?.masterVolume ?? 0.78);
    const musicBase = this.settings?.musicVolume ?? 0.65;
    const music = musicBase * (this.musicDucked ? 0.58 : 1.0);
    const sfx = this.settings?.sfxVolume ?? 0.85;
    const voice = this.settings?.voiceVolume ?? 0.9;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(master, now, 0.03);
    this.musicGain.gain.setTargetAtTime(music * 0.42, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(sfx * 0.75, now, 0.02);
    this.voiceGain.gain.setTargetAtTime(voice * 0.92, now, 0.02);
  }

  public setMusicTheme(theme: MusicThemeId): void {
    if (this.currentTheme === theme && this.musicTimer !== null) return;
    this.currentTheme = theme;
    this.stepIdx = 0;
    if (this.ctx) {
      this.startThemeLoop(theme);
    }
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private startThemeLoop(theme: MusicThemeId): void {
    this.stopMusic();
    const spec = THEME_SPECS[theme];
    if (!spec.silent) {
      this.musicTimer = window.setInterval(() => {
        if (!this.ctx || this.ctx.state !== 'running' || !this.musicGain) return;
        if (this.platformMuted || this.externalPaused || this.settings?.muted) return;
        this.playMusicBeat(spec);
      }, spec.tempoMs);
    }
    this.updateAmbience(theme === 'quay' || theme === 'silence' || theme === 'cinematic_tension');
  }

  private playMusicBeat(spec: ThemeSpec): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const pattern = [0, 2, 4, 3, 5, 2, 1, 4];
    const step = this.stepIdx++;

    // Bass drone every 2 beats
    if (step % 2 === 0) {
      const bassNote = spec.bass[Math.floor(step / 2) % spec.bass.length];
      this.playTone(midiToHz(bassNote), 'triangle', now, spec.tempoMs / 1000 * 1.85, 0.14, this.musicGain, 320);
    }

    // Melodic motif note
    if (step % 2 === 0 || spec.tempoMs < 450) {
      const nIdx = pattern[step % pattern.length];
      const midi = spec.scale[nIdx % spec.scale.length];
      this.playTone(midiToHz(midi), spec.waveform, now, spec.tempoMs / 1000 * 1.1, 0.09, this.musicGain, 1100);
    }

    // Ethereal bell overtone shimmer
    if (spec.bellShimmer && step % 4 === 0) {
      const bellMidi = spec.scale[(step * 3) % spec.scale.length] + 12;
      this.playBellHarmonic(midiToHz(bellMidi), now, 1.4, 0.055, this.musicGain);
    }
  }

  private updateAmbience(rainEnabled: boolean): void {
    if (!this.ctx || !this.musicGain) return;
    if (!rainEnabled) {
      if (this.rainGain) {
        this.rainGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
      }
      return;
    }
    if (!this.rainNode) {
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 2, sr);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.04 * white) / 1.04;
        data[i] = last * 1.8;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1150;
      filter.Q.value = 0.6;
      const g = this.ctx.createGain();
      g.gain.value = 0.06;
      src.connect(filter);
      filter.connect(g);
      g.connect(this.musicGain);
      src.start();
      this.rainNode = src;
      this.rainGain = g;
    } else if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(0.06, this.ctx.currentTime, 0.25);
    }
  }

  public playSfx(
    kind:
      | 'step'
      | 'jump'
      | 'land'
      | 'slash'
      | 'heavy'
      | 'hit'
      | 'parry'
      | 'dodge'
      | 'hurt'
      | 'heal'
      | 'bell'
      | 'collect'
      | 'ui'
      | 'death'
      | 'boss_roar'
  ): void {
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain) return;
    if (this.platformMuted || this.externalPaused || this.settings?.muted) return;
    const now = this.ctx.currentTime;

    switch (kind) {
      case 'step':
        this.playNoiseBurst(now, 0.045, 700, 0.06);
        break;
      case 'jump':
        this.playSweep(now, 190, 390, 0.12, 'triangle', 0.14);
        break;
      case 'land':
        this.playSweep(now, 120, 58, 0.09, 'sine', 0.16);
        this.playNoiseBurst(now, 0.06, 480, 0.08);
        break;
      case 'slash':
        this.playNoiseBurst(now, 0.11, 2100, 0.18);
        this.playSweep(now, 520, 210, 0.1, 'triangle', 0.12);
        break;
      case 'heavy':
        this.playNoiseBurst(now, 0.19, 1300, 0.24);
        this.playSweep(now, 260, 82, 0.2, 'sawtooth', 0.18);
        break;
      case 'hit':
        this.playSweep(now, 180, 62, 0.12, 'square', 0.2);
        this.playNoiseBurst(now, 0.08, 1600, 0.16);
        break;
      case 'parry':
        // Resonant Wakeshard bell clang!
        this.playBellHarmonic(920, now, 0.55, 0.26, this.sfxGain);
        this.playBellHarmonic(1480, now, 0.45, 0.18, this.sfxGain);
        break;
      case 'dodge':
        this.playNoiseBurst(now, 0.14, 950, 0.14);
        break;
      case 'hurt':
        this.playSweep(now, 240, 74, 0.18, 'sawtooth', 0.22);
        break;
      case 'heal':
        this.playBellHarmonic(523.25, now, 0.4, 0.14, this.sfxGain);
        this.playBellHarmonic(659.25, now + 0.08, 0.5, 0.14, this.sfxGain);
        break;
      case 'bell':
        this.playBellHarmonic(293.66, now, 1.9, 0.28, this.sfxGain);
        this.playBellHarmonic(587.33, now, 1.4, 0.16, this.sfxGain);
        break;
      case 'collect':
        this.playBellHarmonic(784, now, 0.35, 0.14, this.sfxGain);
        this.playBellHarmonic(1046.5, now + 0.06, 0.4, 0.14, this.sfxGain);
        break;
      case 'ui':
        this.playTone(640, 'triangle', now, 0.06, 0.1, this.sfxGain, 2000);
        break;
      case 'death':
        this.playBellHarmonic(196, now, 2.1, 0.24, this.sfxGain);
        this.playSweep(now, 210, 48, 0.85, 'sine', 0.2);
        break;
      case 'boss_roar':
        this.playSweep(now, 145, 42, 0.65, 'sawtooth', 0.24);
        this.playBellHarmonic(220, now, 1.4, 0.2, this.sfxGain);
        break;
    }
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    startTime: number,
    duration: number,
    peakGain: number,
    dest: AudioNode,
    cutoffHz: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    filter.type = 'lowpass';
    filter.frequency.value = cutoffHz;
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playBellHarmonic(
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number,
    dest: AudioNode
  ): void {
    if (!this.ctx) return;
    for (const [ratio, mult] of [[1, 1.0], [2.01, 0.45], [2.76, 0.22]]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * ratio, startTime);
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peakGain * mult, startTime + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration / ratio);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    }
  }

  private playSweep(
    startTime: number,
    f0: number,
    f1: number,
    duration: number,
    type: OscillatorType,
    peakGain: number
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), startTime + duration);
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playNoiseBurst(startTime: number, duration: number, freq: number, peakGain: number): void {
    if (!this.ctx || !this.sfxGain) return;
    if (!this.sharedNoiseBuf) {
      const len = Math.max(4096, Math.floor(this.ctx.sampleRate * 0.6));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = Math.random() * 2 - 1;
      }
      this.sharedNoiseBuf = buf;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = this.sharedNoiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(startTime, Math.random() * 0.25, duration + 0.01);
  }

  private checkVocalThrottle(key: string, minIntervalMs: number): boolean {
    const now = performance.now();
    const prev = this.vocalCooldowns.get(key) ?? 0;
    if (now - prev < minIntervalMs) return false;
    this.vocalCooldowns.set(key, now);
    return true;
  }

  private playFormantVoice(
    freqStart: number,
    freqEnd: number,
    formantHz: number,
    duration: number,
    wave: OscillatorType,
    peakGain: number,
    dest: AudioNode,
    q = 3.2
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const formant = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freqStart * 1.98, now);
    osc2.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd * 1.98), now + duration);

    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(formantHz, now);
    formant.frequency.exponentialRampToValueAtTime(Math.max(120, formantHz * 0.78), now + duration);
    formant.Q.value = q;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + Math.min(0.035, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(formant);
    osc2.connect(formant);
    formant.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + duration + 0.02);
    osc2.stop(now + duration + 0.02);
  }

  /** Plays a non-TTS dark-fantasy acoustic formant motif shaped uniquely for each speaking character. */
  public playCharacterVoiceCue(
    characterId: VoiceCharacterId,
    emotion: string
  ): { stop: (fadeSec?: number) => void } | null {
    this.unlock();
    if (!this.canPlayAudio() || !this.ctx || !this.voiceGain) return null;
    const profile = VOICE_PROFILES[characterId] ?? VOICE_PROFILES.narrator;
    const m = profile.motif;
    const cueGain = this.ctx.createGain();
    cueGain.gain.value = 1.0;
    cueGain.connect(this.voiceGain);

    const now = this.ctx.currentTime;
    const darkEmotion = emotion.includes('grief') || emotion.includes('shaken') || emotion.includes('menace');
    const pitchMult = darkEmotion ? 0.94 : emotion.includes('delight') || emotion.includes('awakening') ? 1.06 : 1.0;

    m.intervals.forEach((ratio, idx) => {
      const start = now + idx * (m.cadenceMs / 1000);
      const hz = m.baseHz * ratio * pitchMult;
      const dur = characterId === 'first_listener' || characterId === 'registrar' ? 0.42 : 0.26;
      const osc = this.ctx!.createOscillator();
      const flt = this.ctx!.createBiquadFilter();
      const g = this.ctx!.createGain();
      osc.type = m.waveform;
      osc.frequency.setValueAtTime(hz, start);
      flt.type = 'lowpass';
      flt.frequency.value = m.formantHz;
      const peak = 0.085 * (idx === 0 ? 1.0 : 0.72);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(peak, start + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(flt);
      flt.connect(g);
      g.connect(cueGain);
      osc.start(start);
      osc.stop(start + dur + 0.03);

      if (m.harmonicMix > 0.3 && this.ctx) {
        const over = this.ctx.createOscillator();
        const og = this.ctx.createGain();
        over.type = 'sine';
        over.frequency.setValueAtTime(hz * (characterId === 'first_listener' ? 1.498 : 2.01), start);
        og.gain.setValueAtTime(0.0001, start);
        og.gain.linearRampToValueAtTime(peak * m.harmonicMix * 0.45, start + 0.02);
        og.gain.exponentialRampToValueAtTime(0.0001, start + dur * 0.9);
        over.connect(og);
        og.connect(cueGain);
        over.start(start);
        over.stop(start + dur + 0.03);
      }
    });

    const ctx = this.ctx;
    return {
      stop: (fadeSec = 0.08) => {
        try {
          const t = ctx.currentTime;
          cueGain.gain.cancelScheduledValues(t);
          cueGain.gain.setValueAtTime(cueGain.gain.value, t);
          cueGain.gain.linearRampToValueAtTime(0.0001, t + Math.max(0.02, fadeSec));
        } catch {
          // Safe cleanup on shutdown
        }
      },
    };
  }

  /** Animation-synced enemy vocalizations by creature archetype & state. */
  public playEnemyVocal(
    kind: EnemyKind,
    event: 'idle' | 'aggro' | 'telegraph' | 'attack' | 'hurt' | 'death' | 'step'
  ): void {
    this.unlock();
    if (!this.canPlayAudio() || !this.ctx || !this.sfxGain) return;
    if (!this.checkVocalThrottle(`enemy_${kind}_${event}`, event === 'idle' ? 2400 : 120)) return;

    const isHeavy = kind === 'pike_warden' || kind === 'soot_bulwark' || kind === 'hollow_knight' || kind === 'hour_warden';
    const isSpectral = kind === 'glass_wraith' || kind === 'mourning_weaver';
    const isChitin = kind === 'cinder_wasp' || kind === 'thorn_crawler';
    const base = isSpectral ? 320 : isChitin ? 260 : isHeavy ? 95 : 145;
    const wave: OscillatorType = isHeavy ? 'sawtooth' : isSpectral ? 'sine' : 'triangle';

    switch (event) {
      case 'idle':
        this.playFormantVoice(base, base * 0.86, base * 2.6, 0.18, wave, 0.045, this.sfxGain, 2.2);
        break;
      case 'aggro':
        this.playFormantVoice(base * 0.9, base * 1.35, base * 3.2, 0.24, wave, 0.095, this.sfxGain, 3.0);
        break;
      case 'telegraph':
        this.playFormantVoice(base * 1.05, base * 1.48, base * 3.6, 0.22, wave, 0.11, this.sfxGain, 4.0);
        break;
      case 'attack':
        this.playFormantVoice(base * 1.45, base * 0.72, base * 2.9, 0.2, wave, 0.13, this.sfxGain, 3.4);
        break;
      case 'hurt':
        this.playFormantVoice(base * 1.28, base * 0.65, base * 2.4, 0.16, 'sawtooth', 0.12, this.sfxGain, 2.5);
        break;
      case 'death':
        this.playFormantVoice(base * 1.15, Math.max(36, base * 0.35), base * 1.9, 0.48, wave, 0.15, this.sfxGain, 2.0);
        if (isSpectral) this.playBellHarmonic(base * 2.1, this.ctx.currentTime, 0.65, 0.08, this.sfxGain);
        break;
      case 'step':
        this.playNoiseBurst(this.ctx.currentTime, 0.04, isHeavy ? 380 : 620, 0.04);
        break;
    }
  }

  /** Animation-synced boss vocalizations matched cleanly to intro, windup, strike, phase shift & collapse. */
  public playBossVocal(
    bossId: BossId,
    event: 'intro' | 'telegraph' | 'attack' | 'hurt' | 'phase2' | 'death'
  ): void {
    this.unlock();
    if (!this.canPlayAudio() || !this.ctx || !this.sfxGain) return;
    if (!this.checkVocalThrottle(`boss_${bossId}_${event}`, event === 'hurt' ? 220 : 140)) return;

    const now = this.ctx.currentTime;
    const baseMap: Record<BossId, number> = {
      ferryman: 88,
      brass_widow: 138,
      thorn_shepherd: 102,
      pale_archivist: 210,
      registrar: 82,
      hollow_penitent: 94,
      unnamed_chorister: 246.94,
      first_listener: 110,
    };
    const base = baseMap[bossId] ?? 100;
    const tonalBell = bossId === 'unnamed_chorister' || bossId === 'first_listener' || bossId === 'registrar';

    switch (event) {
      case 'intro':
        this.playFormantVoice(base * 0.9, base * 1.18, base * 3.1, 0.62, 'sawtooth', 0.15, this.sfxGain, 3.2);
        this.playBellHarmonic(base * 2, now + 0.08, 1.35, 0.14, this.sfxGain);
        break;
      case 'telegraph':
        this.playFormantVoice(base * 1.0, base * 1.52, base * 4.0, 0.28, tonalBell ? 'triangle' : 'sawtooth', 0.13, this.sfxGain, 4.2);
        break;
      case 'attack':
        this.playFormantVoice(base * 1.6, base * 0.62, base * 3.0, 0.3, 'sawtooth', 0.17, this.sfxGain, 3.0);
        if (tonalBell) this.playBellHarmonic(base * 3.01, now, 0.5, 0.1, this.sfxGain);
        break;
      case 'hurt':
        this.playFormantVoice(base * 1.25, base * 0.7, base * 2.5, 0.2, 'sawtooth', 0.12, this.sfxGain, 2.4);
        break;
      case 'phase2':
        this.playFormantVoice(base * 0.85, base * 1.85, base * 4.5, 0.72, 'sawtooth', 0.2, this.sfxGain, 3.6);
        this.playBellHarmonic(base * 2, now, 1.6, 0.18, this.sfxGain);
        this.playBellHarmonic(base * 3.0, now + 0.1, 1.4, 0.14, this.sfxGain);
        break;
      case 'death':
        this.playFormantVoice(base * 1.2, 34, base * 1.8, 0.95, 'sawtooth', 0.19, this.sfxGain, 2.1);
        this.playBellHarmonic(base * 2, now, 2.1, 0.2, this.sfxGain);
        break;
    }
  }

  /**
   * Colossal metallic bronze synthesis for the First Bell — intentionally non-church-bell:
   * combines deep sub-octave thud, inharmonic foundry bronze partials, and slow shuddering decay.
   */
  public playFirstBellToll(mood: 'ominous' | 'gentle' | 'shatter' = 'ominous'): void {
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain) return;
    if (this.platformMuted || this.externalPaused || this.settings?.muted) return;
    const now = this.ctx.currentTime;

    if (mood === 'shatter') {
      this.playNoiseBurst(now, 0.55, 2400, 0.24);
      this.playSweep(now, 148, 34, 2.4, 'sawtooth', 0.24);
      [98, 164, 277, 466].forEach((hz, i) => {
        this.playBellHarmonic(hz, now + i * 0.04, 2.8 - i * 0.35, 0.17, this.sfxGain!);
      });
      return;
    }

    const fundamental = mood === 'gentle' ? 110 : 73.42;
    const partials = mood === 'gentle'
      ? [1, 1.5, 2.0, 2.5, 3.0]
      : [0.75, 1, 1.414, 2.09, 2.76, 3.58];
    const decay = mood === 'gentle' ? 3.8 : 4.8;

    // Hammer strike transient & air pressure sub-thud
    this.playSweep(now, fundamental * 1.8, fundamental * 0.5, 0.42, 'sine', 0.26);
    this.playNoiseBurst(now, 0.08, 620, 0.11);

    partials.forEach((ratio, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'sine' : idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(fundamental * ratio, now);
      // Slight pitch detune beat on ominous cast
      if (mood === 'ominous') {
        osc.frequency.linearRampToValueAtTime(fundamental * ratio * 0.992, now + decay);
      }
      const peak = (mood === 'gentle' ? 0.14 : 0.18) / (1 + idx * 0.45);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.014 + idx * 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(1.2, decay - idx * 0.45));
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + decay + 0.05);
    });
  }

  /** Cinematic atmospheric Foley effects (wind gusts, surf, foundry hum, shutters, footstep mud). */
  public playCinematicFoley(
    kind: 'wind_gust' | 'waves' | 'mech_hum' | 'shutter_snap' | 'lantern_snuff' | 'footsteps_wet' | 'paper_rustle' | 'sunrise_chime'
  ): void {
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain) return;
    if (this.platformMuted || this.externalPaused || this.settings?.muted) return;
    const now = this.ctx.currentTime;

    switch (kind) {
      case 'wind_gust':
        this.playNoiseBurst(now, 1.4, 520, 0.075);
        break;
      case 'waves':
        this.playNoiseBurst(now, 1.8, 340, 0.065);
        break;
      case 'mech_hum':
        this.playTone(58, 'sawtooth', now, 2.2, 0.06, this.sfxGain, 160);
        this.playTone(87, 'triangle', now + 0.05, 2.1, 0.04, this.sfxGain, 210);
        break;
      case 'shutter_snap':
        this.playNoiseBurst(now, 0.07, 420, 0.11);
        this.playSweep(now, 165, 62, 0.09, 'triangle', 0.12);
        break;
      case 'lantern_snuff':
        this.playNoiseBurst(now, 0.14, 1500, 0.08);
        break;
      case 'footsteps_wet':
        this.playNoiseBurst(now, 0.06, 650, 0.07);
        this.playNoiseBurst(now + 0.34, 0.06, 610, 0.065);
        break;
      case 'paper_rustle':
        this.playNoiseBurst(now, 0.16, 2600, 0.06);
        break;
      case 'sunrise_chime':
        [392, 493.88, 587.33, 783.99].forEach((hz, i) => {
          this.playBellHarmonic(hz, now + i * 0.22, 2.4, 0.1, this.sfxGain!);
        });
        break;
    }
  }
}

export const soundEngine = new SoundEngine();
