import { computeDerivedStats, ITEMS_CATALOG } from '../combat/CombatData';
import type {
  AbilityId,
  EndingId,
  EquipmentSlot,
  GameSettings,
  SaveDataV2,
  UpgradeLevels,
} from './Types';
import { createDefaultSettings } from './GameConfig';

export const SAVE_VERSION = 2;

export function createNewSaveData(): SaveDataV2 {
  return {
    version: SAVE_VERSION,
    timestamp: Date.now(),
    currentRoom: 'quay_01_washed_shore',
    lastShrineId: 'shrine_lantern_house',
    lastShrineRoom: 'quay_03_lantern_house',
    hp: 100,
    resonance: 40,
    flasks: 3,
    echoSalt: 0,
    abilities: [],
    unlockedShrines: [],
    visitedRooms: ['quay_01_washed_shore'],
    revealedSecretRooms: false,
    defeatedBosses: [],
    openedGates: [],
    brokenSeals: [],
    collectedItems: [],
    equipped: {},
    upgrades: {
      blade: 0,
      coat: 0,
      vessel: 0,
      chime: 0,
      flask: 0,
    },
    questProgress: {
      iven: 0,
      orla: 0,
      nym: 0,
      ash_child: 0,
    },
    storyFlags: [],
    tutorialCompleted: false,
    endingsReached: [],
    deathHusk: null,
    playTimeSeconds: 0,
  };
}

export function validateAndMigrateSave(raw: unknown): { save: SaveDataV2; recovered: boolean } {
  const fresh = createNewSaveData();
  if (!raw || typeof raw !== 'object') {
    return { save: fresh, recovered: true };
  }
  const obj = raw as Record<string, unknown>;
  let recovered = false;

  // Migrate v1 or missing fields safely without throwing
  const version = typeof obj.version === 'number' ? obj.version : 1;
  if (version < SAVE_VERSION) {
    recovered = true;
  }

  const str = (key: string, fallback: string): string =>
    typeof obj[key] === 'string' && (obj[key] as string).length > 0 ? (obj[key] as string) : fallback;
  const num = (key: string, fallback: number, min = 0, max = 999_999): number => {
    const val = obj[key];
    return typeof val === 'number' && Number.isFinite(val) ? Math.max(min, Math.min(max, val)) : fallback;
  };
  const strArr = (key: string, fallback: string[]): string[] =>
    Array.isArray(obj[key])
      ? Array.from(new Set((obj[key] as unknown[]).filter((x): x is string => typeof x === 'string')))
      : fallback;

  const rawUpgrades = (obj.upgrades && typeof obj.upgrades === 'object' ? obj.upgrades : {}) as Record<string, unknown>;
  const upgrades: UpgradeLevels = {
    blade: typeof rawUpgrades.blade === 'number' ? Math.max(0, Math.min(5, rawUpgrades.blade)) : 0,
    coat: typeof rawUpgrades.coat === 'number' ? Math.max(0, Math.min(5, rawUpgrades.coat)) : 0,
    vessel: typeof rawUpgrades.vessel === 'number' ? Math.max(0, Math.min(5, rawUpgrades.vessel)) : 0,
    chime: typeof rawUpgrades.chime === 'number' ? Math.max(0, Math.min(5, rawUpgrades.chime)) : 0,
    flask: typeof rawUpgrades.flask === 'number' ? Math.max(0, Math.min(4, rawUpgrades.flask)) : 0,
  };

  const validSlots: EquipmentSlot[] = ['seal', 'lantern', 'engraving', 'charm', 'relic'];
  const equipped: Partial<Record<EquipmentSlot, string>> = {};
  const rawEq = (obj.equipped && typeof obj.equipped === 'object' ? obj.equipped : {}) as Record<string, unknown>;
  const collected = strArr('collectedItems', []);
  for (const sl of validSlots) {
    const id = rawEq[sl];
    if (typeof id === 'string' && ITEMS_CATALOG[id] && collected.includes(id)) {
      equipped[sl] = id;
    }
  }

  const derived = computeDerivedStats(upgrades, equipped);
  const validAbilities: AbilityId[] = ['cinderstep', 'tidegrip', 'echo_sight', 'bellfall'];
  const abilities = strArr('abilities', []).filter((a): a is AbilityId => validAbilities.includes(a as AbilityId));

  const validEndings: EndingId[] = ['severance', 'refrain', 'unstruck_hour'];
  const endings = strArr('endingsReached', []).filter((e): e is EndingId => validEndings.includes(e as EndingId));

  let deathHusk: SaveDataV2['deathHusk'] = null;
  if (obj.deathHusk && typeof obj.deathHusk === 'object') {
    const dh = obj.deathHusk as Record<string, unknown>;
    if (typeof dh.roomId === 'string' && typeof dh.x === 'number' && typeof dh.y === 'number' && typeof dh.echoSalt === 'number') {
      deathHusk = { roomId: dh.roomId, x: dh.x, y: dh.y, echoSalt: Math.max(0, Math.floor(dh.echoSalt)) };
    }
  }

  const questProgress: Record<string, number> = { iven: 0, orla: 0, nym: 0, ash_child: 0 };
  if (obj.questProgress && typeof obj.questProgress === 'object') {
    for (const k of Object.keys(questProgress)) {
      const qv = (obj.questProgress as Record<string, unknown>)[k];
      if (typeof qv === 'number' && Number.isFinite(qv)) {
        questProgress[k] = Math.max(0, Math.floor(qv));
      }
    }
  }

  const save: SaveDataV2 = {
    version: SAVE_VERSION,
    timestamp: num('timestamp', Date.now(), 0, Number.MAX_SAFE_INTEGER),
    currentRoom: str('currentRoom', fresh.currentRoom),
    lastShrineId: str('lastShrineId', fresh.lastShrineId),
    lastShrineRoom: str('lastShrineRoom', fresh.lastShrineRoom),
    hp: Math.max(1, num('hp', derived.maxHp, 1, derived.maxHp)),
    resonance: num('resonance', 40, 0, derived.maxResonance),
    flasks: num('flasks', derived.maxFlasks, 0, derived.maxFlasks),
    echoSalt: Math.floor(num('echoSalt', 0)),
    abilities,
    unlockedShrines: strArr('unlockedShrines', []),
    visitedRooms: Array.from(new Set(['quay_01_washed_shore', ...strArr('visitedRooms', ['quay_01_washed_shore'])])),
    revealedSecretRooms: Boolean(obj.revealedSecretRooms),
    defeatedBosses: strArr('defeatedBosses', []),
    openedGates: strArr('openedGates', []),
    brokenSeals: strArr('brokenSeals', []),
    collectedItems: collected,
    equipped,
    upgrades,
    questProgress,
    storyFlags: strArr('storyFlags', []),
    tutorialCompleted: Boolean(obj.tutorialCompleted),
    endingsReached: endings,
    deathHusk,
    playTimeSeconds: num('playTimeSeconds', 0),
  };

  return { save, recovered };
}

export class GameStateStore {
  public save: SaveDataV2 = createNewSaveData();
  public settings: GameSettings = createDefaultSettings();
  public currentSpawn = 'default';

  public getDerived() {
    return computeDerivedStats(this.save.upgrades, this.save.equipped);
  }

  public grantAbility(id: AbilityId): boolean {
    if (this.save.abilities.includes(id)) return false;
    this.save.abilities.push(id);
    return true;
  }

  public hasAbility(id: AbilityId): boolean {
    return this.save.abilities.includes(id);
  }

  public addItemOnce(itemId: string): boolean {
    if (this.save.collectedItems.includes(itemId)) return false;
    this.save.collectedItems.push(itemId);
    const def = ITEMS_CATALOG[itemId];
    if (def?.kind === 'equipment' && def.slot && !this.save.equipped[def.slot]) {
      this.save.equipped[def.slot] = itemId;
    }
    return true;
  }

  public equipItem(slot: EquipmentSlot, itemId: string | undefined): void {
    if (!itemId) {
      delete this.save.equipped[slot];
      return;
    }
    if (!this.save.collectedItems.includes(itemId)) return;
    const def = ITEMS_CATALOG[itemId];
    if (!def || def.slot !== slot) return;
    this.save.equipped[slot] = itemId;
    const derived = this.getDerived();
    this.save.hp = Math.min(this.save.hp, derived.maxHp);
    this.save.resonance = Math.min(this.save.resonance, derived.maxResonance);
  }

  public getUpgradeCost(key: keyof UpgradeLevels): number {
    const lvl = this.save.upgrades[key];
    return 80 + lvl * 95;
  }

  public canUpgrade(key: keyof UpgradeLevels): boolean {
    const cap = key === 'flask' ? 4 : 5;
    return this.save.upgrades[key] < cap && this.save.echoSalt >= this.getUpgradeCost(key);
  }

  public applyUpgrade(key: keyof UpgradeLevels): boolean {
    if (!this.canUpgrade(key)) return false;
    this.save.echoSalt -= this.getUpgradeCost(key);
    this.save.upgrades[key] += 1;
    const derived = this.getDerived();
    this.save.hp = derived.maxHp;
    this.save.flasks = derived.maxFlasks;
    return true;
  }

  public restAtShrine(shrineId: string, roomId: string): void {
    this.save.lastShrineId = shrineId;
    this.save.lastShrineRoom = roomId;
    if (!this.save.unlockedShrines.includes(shrineId)) {
      this.save.unlockedShrines.push(shrineId);
    }
    const d = this.getDerived();
    this.save.hp = d.maxHp;
    this.save.flasks = d.maxFlasks;
    this.save.resonance = Math.max(this.save.resonance, Math.round(d.maxResonance * 0.45));
  }

  public applyDeath(roomId: string, x: number, y: number): void {
    const dropped = Math.floor(this.save.echoSalt * 0.5);
    if (dropped > 0) {
      this.save.echoSalt -= dropped;
      this.save.deathHusk = { roomId, x, y, echoSalt: dropped };
    }
    const d = this.getDerived();
    this.save.hp = d.maxHp;
    this.save.flasks = d.maxFlasks;
    this.save.resonance = Math.round(d.maxResonance * 0.35);
    this.save.currentRoom = this.save.unlockedShrines.length > 0 ? this.save.lastShrineRoom : 'quay_01_washed_shore';
    this.currentSpawn = 'default';
  }

  public recoverDeathHusk(): number {
    if (!this.save.deathHusk) return 0;
    const recovered = this.save.deathHusk.echoSalt;
    this.save.echoSalt += recovered;
    this.save.deathHusk = null;
    return recovered;
  }

  public canUnlockTrueEnding(): boolean {
    const memories = this.save.collectedItems.filter((id) => id.startsWith('mem_')).length;
    const hasMelody = this.save.collectedItems.includes('counter_melody');
    const ivenDone = (this.save.questProgress.iven ?? 0) >= 2;
    const ashChildMet = (this.save.questProgress.ash_child ?? 0) >= 2;
    return hasMelody && memories >= 4 && ivenDone && ashChildMet;
  }
}

export const gameState = new GameStateStore();
