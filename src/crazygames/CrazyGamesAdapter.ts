interface CrazyGamesSettings {
  muteAudio?: boolean;
  disableChat?: boolean;
}

interface CrazyGamesAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error: unknown) => void;
}

interface CrazyGamesSDK {
  init(): Promise<void>;
  game: {
    loadingStart(): void;
    loadingStop(): void;
    gameplayStart(): void;
    gameplayStop(): void;
    happytime(): Promise<void>;
    settings?: CrazyGamesSettings;
    addSettingsChangeListener?(listener: (settings: CrazyGamesSettings) => void): void;
    removeSettingsChangeListener?(listener: (settings: CrazyGamesSettings) => void): void;
  };
  data?: {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
  };
  ad?: {
    requestAd(type: 'midgame' | 'rewarded', callbacks: CrazyGamesAdCallbacks): void;
  };
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: CrazyGamesSDK;
    };
  }
}

export class CrazyGamesAdapter {
  private initialized = false;
  private available = false;
  private isGameplayActive = false;
  private platformMute = false;
  private loadingEverStarted = false;
  private pendingLoading: 'start' | 'stop' | null = null;
  private pendingGameplay: 'start' | 'stop' | null = null;
  private muteListeners: Array<(muted: boolean) => void> = [];
  private adPauseListeners: Array<(paused: boolean) => void> = [];

  public onAdPauseChange(cb: (paused: boolean) => void): () => void {
    this.adPauseListeners.push(cb);
    return () => {
      this.adPauseListeners = this.adPauseListeners.filter((x) => x !== cb);
    };
  }

  private notifyAdPause(paused: boolean): void {
    for (const cb of this.adPauseListeners) {
      cb(paused);
    }
  }

  public async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    if (params?.get('muteAudio') === 'true') {
      this.platformMute = true;
    }

    let sdk = typeof window !== 'undefined' ? window.CrazyGames?.SDK : undefined;
    if (!sdk && typeof document !== 'undefined') {
      const scriptEl = document.querySelector<HTMLScriptElement>('script[src*="crazygames-sdk"]');
      if (scriptEl) {
        await new Promise<void>((resolve) => {
          let settled = false;
          const finish = () => {
            if (!settled) {
              settled = true;
              resolve();
            }
          };
          scriptEl.addEventListener('load', finish, { once: true });
          scriptEl.addEventListener('error', finish, { once: true });
          setTimeout(finish, 900);
        });
        sdk = window.CrazyGames?.SDK;
      }
    }
    if (!sdk) {
      this.available = false;
      this.notifyMute();
      return;
    }

    try {
      await Promise.race([
        sdk.init(),
        new Promise<void>((_, reject) => setTimeout(() => reject(new Error('CG SDK init timeout')), 2500)),
      ]);
      this.available = true;
      if (sdk.game.settings?.muteAudio !== undefined) {
        this.platformMute = Boolean(sdk.game.settings.muteAudio);
      }
      sdk.game.addSettingsChangeListener?.((next) => {
        if (next.muteAudio !== undefined) {
          this.platformMute = Boolean(next.muteAudio);
          this.notifyMute();
        }
      });

      // Flush lifecycle calls fired before async SDK initialization completed
      if (this.pendingLoading === 'start') {
        this.loadingEverStarted = true;
        sdk.game.loadingStart();
      } else if (this.pendingLoading === 'stop') {
        if (!this.loadingEverStarted) {
          this.loadingEverStarted = true;
          sdk.game.loadingStart();
        }
        sdk.game.loadingStop();
      }
      this.pendingLoading = null;

      if (this.pendingGameplay === 'start') {
        this.isGameplayActive = true;
        sdk.game.gameplayStart();
      } else if (this.pendingGameplay === 'stop') {
        this.isGameplayActive = false;
        sdk.game.gameplayStop();
      }
      this.pendingGameplay = null;
    } catch {
      this.available = false;
    }
    this.notifyMute();
  }

  public isAvailable(): boolean {
    return this.available;
  }

  public isPlatformMuted(): boolean {
    return this.platformMute;
  }

  public onPlatformMuteChange(cb: (muted: boolean) => void): void {
    this.muteListeners.push(cb);
    cb(this.platformMute);
  }

  private notifyMute(): void {
    for (const cb of this.muteListeners) {
      cb(this.platformMute);
    }
  }

  public loadingStart(): void {
    if (!this.available) {
      this.pendingLoading = 'start';
      return;
    }
    try {
      this.loadingEverStarted = true;
      window.CrazyGames?.SDK?.game.loadingStart();
    } catch {
      // Safe local fallback
    }
  }

  public loadingStop(): void {
    if (!this.available) {
      this.pendingLoading = 'stop';
      return;
    }
    try {
      if (!this.loadingEverStarted) {
        this.loadingEverStarted = true;
        window.CrazyGames?.SDK?.game.loadingStart();
      }
      window.CrazyGames?.SDK?.game.loadingStop();
    } catch {
      // Safe local fallback
    }
  }

  public gameplayStart(): void {
    if (!this.available) {
      this.pendingGameplay = 'start';
      return;
    }
    if (this.isGameplayActive) return;
    this.isGameplayActive = true;
    try {
      window.CrazyGames?.SDK?.game.gameplayStart();
    } catch {
      // Safe local fallback
    }
  }

  public gameplayStop(): void {
    if (!this.available) {
      this.pendingGameplay = 'stop';
      return;
    }
    if (!this.isGameplayActive) return;
    this.isGameplayActive = false;
    try {
      window.CrazyGames?.SDK?.game.gameplayStop();
    } catch {
      // Safe local fallback
    }
  }

  public happytime(): void {
    if (!this.available) return;
    try {
      void window.CrazyGames?.SDK?.game.happytime();
    } catch {
      // Safe local fallback
    }
  }

  public getData(key: string): string | null {
    if (!this.available) return null;
    try {
      return window.CrazyGames?.SDK?.data?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  public setData(key: string, value: string): void {
    if (!this.available) return;
    try {
      window.CrazyGames?.SDK?.data?.setItem(key, value);
    } catch {
      // Ignore quota errors
    }
  }

  public removeData(key: string): void {
    if (!this.available) return;
    try {
      window.CrazyGames?.SDK?.data?.removeItem(key);
    } catch {
      // Ignore
    }
  }

  /**
   * Request a midgame or rewarded ad ONLY at natural breaks.
   * Never grants rewarded bonuses if ad errors or is unavailable.
   */
  public requestAd(
    type: 'midgame' | 'rewarded',
    handlers: {
      onPauseAudio: () => void;
      onResumeAudio: () => void;
      onReward?: () => void;
      onDone: (success: boolean) => void;
    }
  ): void {
    const adApi = this.available ? window.CrazyGames?.SDK?.ad : undefined;
    if (!adApi) {
      handlers.onDone(false);
      return;
    }

    try {
      adApi.requestAd(type, {
        adStarted: () => {
          this.notifyAdPause(true);
          handlers.onPauseAudio();
        },
        adFinished: () => {
          this.notifyAdPause(false);
          handlers.onResumeAudio();
          if (type === 'rewarded') {
            handlers.onReward?.();
          }
          handlers.onDone(true);
        },
        adError: () => {
          this.notifyAdPause(false);
          handlers.onResumeAudio();
          handlers.onDone(false);
        },
      });
    } catch {
      this.notifyAdPause(false);
      handlers.onResumeAudio();
      handlers.onDone(false);
    }
  }
}

export const crazyGames = new CrazyGamesAdapter();
