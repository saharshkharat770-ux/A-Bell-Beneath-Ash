export type RegionId = 'quay' | 'cinder' | 'orchard' | 'archive' | 'belfry';

export type AbilityId = 'cinderstep' | 'tidegrip' | 'echo_sight' | 'bellfall';

export type EndingId = 'severance' | 'refrain' | 'unstruck_hour';

export type KeyboardPreset = 'qwerty' | 'azerty';

export type ActionKey =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'jump'
  | 'lightAttack'
  | 'heavyAttack'
  | 'dodge'
  | 'parry'
  | 'interact'
  | 'heal'
  | 'map'
  | 'inventory'
  | 'pause'
  | 'ability1'
  | 'ability2'
  | 'ability3';

export type KeyBindings = Record<ActionKey, string>;

export interface GameSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  voiceVolume: number;
  muted: boolean;
  subtitlesEnabled: boolean;
  reducedShake: boolean;
  reducedFlash: boolean;
  textScale: 'small' | 'normal' | 'large';
  keyboardPreset: KeyboardPreset;
  touchControls: 'auto' | 'on' | 'off';
  bindings: KeyBindings;
}

export type EquipmentSlot = 'seal' | 'lantern' | 'engraving' | 'charm' | 'relic';

export interface ItemDef {
  id: string;
  name: string;
  slot?: EquipmentSlot;
  kind: 'equipment' | 'quest' | 'memory' | 'consumable';
  description: string;
  lore: string;
  bonuses?: {
    maxHp?: number;
    maxResonance?: number;
    attackMult?: number;
    defenseMult?: number;
    healBonus?: number;
    resonanceGainMult?: number;
  };
}

export interface UpgradeLevels {
  blade: number;     // Wakeshard +Attack
  coat: number;      // Annealed Coat +Defense
  vessel: number;    // Max HP
  chime: number;     // Max Resonance
  flask: number;     // Flask Count & Heal
}

export interface DeathHusk {
  roomId: string;
  x: number;
  y: number;
  echoSalt: number;
}

export interface SaveDataV2 {
  version: 2;
  timestamp: number;
  currentRoom: string;
  lastShrineId: string;
  lastShrineRoom: string;
  hp: number;
  resonance: number;
  flasks: number;
  echoSalt: number;
  abilities: AbilityId[];
  unlockedShrines: string[];
  visitedRooms: string[];
  revealedSecretRooms: boolean;
  defeatedBosses: string[];
  openedGates: string[];
  brokenSeals: string[];
  collectedItems: string[];
  equipped: Partial<Record<EquipmentSlot, string>>;
  upgrades: UpgradeLevels;
  questProgress: Record<string, number>;
  storyFlags: string[];
  tutorialCompleted: boolean;
  endingsReached: EndingId[];
  deathHusk: DeathHusk | null;
  playTimeSeconds: number;
}

export interface RoomManifestEntry {
  id: string;
  title: string;
  region: RegionId;
  width: number;
  height: number;
  mapPos: [number, number];
  exits: Array<{
    side: 'left' | 'right' | 'up' | 'down';
    target: string;
    spawn: 'left' | 'right' | 'up' | 'down';
    requires?: AbilityId | '';
    gate?: string;
  }>;
  hasShrine: boolean;
  shrineId: string | null;
  bossId: string | null;
  abilityAltar: AbilityId | null;
  isHub: boolean;
}

export type EnemyKind =
  | 'salt_husk'
  | 'pike_warden'
  | 'shore_spitter'
  | 'cinder_charger'
  | 'soot_bulwark'
  | 'ash_bomber'
  | 'cinder_wasp'
  | 'thorn_crawler'
  | 'mourning_weaver'
  | 'hollow_knight'
  | 'glass_wraith'
  | 'hour_warden';

export type BossId =
  | 'ferryman'
  | 'brass_widow'
  | 'thorn_shepherd'
  | 'pale_archivist'
  | 'registrar'
  | 'hollow_penitent'
  | 'unnamed_chorister'
  | 'first_listener';
