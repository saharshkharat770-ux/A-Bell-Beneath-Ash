import { createDefaultSettings } from '../core/GameConfig';
import { createNewSaveData, validateAndMigrateSave } from '../core/GameState';
import type { GameSettings, SaveDataV2 } from '../core/Types';
import { crazyGames } from '../crazygames/CrazyGamesAdapter';

const DB_NAME = 'a-bell-beneath-ash-db';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const SAVE_KEY = 'campaign_slot_1';
const SETTINGS_KEY = 'abba_settings_v1';
const LS_FALLBACK_KEY = 'abba_campaign_save_v2';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const fail = (err: Error) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    };
    const timer = typeof setTimeout !== 'undefined' ? setTimeout(() => fail(new Error('IndexedDB timeout')), 350) : null;
    try {
      if (typeof indexedDB === 'undefined') {
        if (timer) clearTimeout(timer);
        fail(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => {
        if (timer) clearTimeout(timer);
        if (settled) {
          try {
            req.result.close();
          } catch {
            // Ignore late open close errors
          }
          return;
        }
        settled = true;
        resolve(req.result);
      };
      req.onerror = () => {
        if (timer) clearTimeout(timer);
        fail(req.error ?? new Error('IDB open error'));
      };
      req.onblocked = () => {
        if (timer) clearTimeout(timer);
        fail(new Error('IDB blocked'));
      };
    } catch (err) {
      if (timer) clearTimeout(timer);
      fail(err instanceof Error ? err : new Error('IDB exception'));
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(key);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as T | undefined) ?? null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('IDB read error'));
    };
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(value, key);
    req.onsuccess = () => {
      db.close();
      resolve();
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('IDB write error'));
    };
  });
}

async function idbDelete(key: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(key);
    req.onsuccess = () => {
      db.close();
      resolve();
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('IDB delete error'));
    };
  });
}

export class SaveSystem {
  public static async hasExistingSave(): Promise<boolean> {
    const loaded = await this.loadRaw();
    return loaded !== null;
  }

  private static async loadRaw(): Promise<unknown | null> {
    try {
      const idbVal = await idbGet<unknown>(SAVE_KEY);
      if (idbVal) return idbVal;
    } catch {
      // Fall through cleanly to localStorage / CrazyGames data
    }
    try {
      const cgVal = crazyGames.getData(SAVE_KEY);
      if (cgVal) return JSON.parse(cgVal);
    } catch {
      // Ignore corrupt remote mirror
    }
    try {
      if (typeof localStorage !== 'undefined') {
        const ls = localStorage.getItem(LS_FALLBACK_KEY);
        if (ls) return JSON.parse(ls);
      }
    } catch {
      // Corrupt JSON in localStorage
    }
    return null;
  }

  public static async loadSave(): Promise<{ save: SaveDataV2; found: boolean; recovered: boolean }> {
    const raw = await this.loadRaw();
    if (!raw) {
      return { save: createNewSaveData(), found: false, recovered: false };
    }
    const { save, recovered } = validateAndMigrateSave(raw);
    return { save, found: true, recovered };
  }

  public static async writeSave(save: SaveDataV2): Promise<boolean> {
    save.timestamp = Date.now();
    const { save: validated } = validateAndMigrateSave(save);
    let ok = false;

    try {
      await idbSet(SAVE_KEY, validated);
      ok = true;
    } catch {
      // Fallback handled below
    }

    const serialized = JSON.stringify(validated);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(LS_FALLBACK_KEY, serialized);
        ok = true;
      }
    } catch {
      // Storage quota or restricted mode
    }

    try {
      crazyGames.setData(SAVE_KEY, serialized);
    } catch {
      // Optional cloud sync
    }

    return ok;
  }

  public static async clearSave(): Promise<void> {
    try {
      await idbDelete(SAVE_KEY);
    } catch {
      // Ignore
    }
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(LS_FALLBACK_KEY);
      }
    } catch {
      // Ignore
    }
    try {
      crazyGames.removeData(SAVE_KEY);
    } catch {
      // Ignore
    }
  }

  public static loadSettings(): GameSettings {
    const defaults = createDefaultSettings();
    try {
      if (typeof localStorage === 'undefined') return defaults;
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      const clamp01 = (val: unknown, fb: number) =>
        typeof val === 'number' && Number.isFinite(val) ? Math.min(1, Math.max(0, val)) : fb;
      return {
        ...defaults,
        ...parsed,
        masterVolume: clamp01(parsed.masterVolume, defaults.masterVolume),
        musicVolume: clamp01(parsed.musicVolume, defaults.musicVolume),
        sfxVolume: clamp01(parsed.sfxVolume, defaults.sfxVolume),
        voiceVolume: clamp01(parsed.voiceVolume, defaults.voiceVolume),
        subtitlesEnabled: parsed.subtitlesEnabled !== undefined ? Boolean(parsed.subtitlesEnabled) : defaults.subtitlesEnabled,
        bindings: {
          ...defaults.bindings,
          ...(parsed.bindings ?? {}),
        },
      };
    } catch {
      return defaults;
    }
  }

  public static saveSettings(settings: GameSettings): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      }
    } catch {
      // Storage restricted mode
    }
  }
}
