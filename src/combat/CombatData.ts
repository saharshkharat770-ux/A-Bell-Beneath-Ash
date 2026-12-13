import type { EquipmentSlot, ItemDef, UpgradeLevels } from '../core/Types';

export type AttackId =
  | 'light_1'
  | 'light_2'
  | 'light_3'
  | 'heavy'
  | 'charged'
  | 'air'
  | 'down_pogo'
  | 'counter'
  | 'bellfall';

export interface AttackSpec {
  id: AttackId;
  baseDamage: number;
  critMultiplier: number;
  hitstunMs: number;
  knockbackX: number;
  knockbackY: number;
  durationMs: number;
  activeStartMs: number;
  activeEndMs: number;
  recoveryMs: number;
  resonanceGain: number;
  breaksShield: boolean;
  hitbox: { offsetX: number; offsetY: number; width: number; height: number };
}

export const ATTACK_SPECS: Record<AttackId, AttackSpec> = {
  light_1: {
    id: 'light_1',
    baseDamage: 18,
    critMultiplier: 1.5,
    hitstunMs: 200,
    knockbackX: 85,
    knockbackY: -30,
    durationMs: 280,
    activeStartMs: 70,
    activeEndMs: 170,
    recoveryMs: 110,
    resonanceGain: 8,
    breaksShield: false,
    hitbox: { offsetX: 20, offsetY: -22, width: 32, height: 28 },
  },
  light_2: {
    id: 'light_2',
    baseDamage: 22,
    critMultiplier: 1.5,
    hitstunMs: 220,
    knockbackX: 95,
    knockbackY: -45,
    durationMs: 300,
    activeStartMs: 75,
    activeEndMs: 185,
    recoveryMs: 115,
    resonanceGain: 10,
    breaksShield: false,
    hitbox: { offsetX: 22, offsetY: -24, width: 34, height: 32 },
  },
  light_3: {
    id: 'light_3',
    baseDamage: 32,
    critMultiplier: 1.75,
    hitstunMs: 320,
    knockbackX: 165,
    knockbackY: -80,
    durationMs: 390,
    activeStartMs: 110,
    activeEndMs: 250,
    recoveryMs: 140,
    resonanceGain: 14,
    breaksShield: true,
    hitbox: { offsetX: 24, offsetY: -24, width: 38, height: 34 },
  },
  heavy: {
    id: 'heavy',
    baseDamage: 42,
    critMultiplier: 1.65,
    hitstunMs: 360,
    knockbackX: 185,
    knockbackY: -70,
    durationMs: 470,
    activeStartMs: 190,
    activeEndMs: 320,
    recoveryMs: 150,
    resonanceGain: 16,
    breaksShield: true,
    hitbox: { offsetX: 24, offsetY: -26, width: 40, height: 38 },
  },
  charged: {
    id: 'charged',
    baseDamage: 66,
    critMultiplier: 1.85,
    hitstunMs: 440,
    knockbackX: 230,
    knockbackY: -105,
    durationMs: 520,
    activeStartMs: 170,
    activeEndMs: 330,
    recoveryMs: 190,
    resonanceGain: 0,
    breaksShield: true,
    hitbox: { offsetX: 26, offsetY: -26, width: 44, height: 40 },
  },
  air: {
    id: 'air',
    baseDamage: 20,
    critMultiplier: 1.5,
    hitstunMs: 200,
    knockbackX: 90,
    knockbackY: -40,
    durationMs: 290,
    activeStartMs: 70,
    activeEndMs: 190,
    recoveryMs: 100,
    resonanceGain: 9,
    breaksShield: false,
    hitbox: { offsetX: 20, offsetY: -22, width: 34, height: 30 },
  },
  down_pogo: {
    id: 'down_pogo',
    baseDamage: 24,
    critMultiplier: 1.5,
    hitstunMs: 240,
    knockbackX: 50,
    knockbackY: 40,
    durationMs: 300,
    activeStartMs: 70,
    activeEndMs: 200,
    recoveryMs: 100,
    resonanceGain: 11,
    breaksShield: false,
    hitbox: { offsetX: 0, offsetY: 6, width: 32, height: 26 },
  },
  counter: {
    id: 'counter',
    baseDamage: 56,
    critMultiplier: 2.0,
    hitstunMs: 420,
    knockbackX: 210,
    knockbackY: -75,
    durationMs: 350,
    activeStartMs: 55,
    activeEndMs: 210,
    recoveryMs: 140,
    resonanceGain: 22,
    breaksShield: true,
    hitbox: { offsetX: 26, offsetY: -22, width: 42, height: 30 },
  },
  bellfall: {
    id: 'bellfall',
    baseDamage: 58,
    critMultiplier: 1.75,
    hitstunMs: 420,
    knockbackX: 160,
    knockbackY: -120,
    durationMs: 420,
    activeStartMs: 0,
    activeEndMs: 360,
    recoveryMs: 160,
    resonanceGain: 15,
    breaksShield: true,
    hitbox: { offsetX: 0, offsetY: -10, width: 54, height: 34 },
  },
};

export const COMBAT_TIMING = {
  parryWindowMs: 175,
  parryCooldownMs: 320,
  parryResonanceGain: 26,
  counterWindowMs: 650,
  chargeHoldThresholdMs: 450,
  chargedResonanceCost: 28,
  echoSightResonanceCost: 18,
  invulnOnHurtMs: 700,
} as const;

export const ITEMS_CATALOG: Record<string, ItemDef> = {
  rel_sea_charm: {
    id: 'rel_sea_charm',
    name: 'Brine-Tarnished Seal',
    slot: 'seal',
    kind: 'equipment',
    description: 'Increases Resonance gained from Wakeshard strikes by 25%.',
    lore: 'An apprentice foundry seal fished from the Quiet Quay.',
    bonuses: { resonanceGainMult: 0.25 },
  },
  rel_ember_blade: {
    id: 'rel_ember_blade',
    name: 'Slag-Etched Engraving',
    slot: 'engraving',
    kind: 'equipment',
    description: 'Boosts all Wakeshard attack damage by 18%.',
    lore: 'Forged in Cinderworks crucibles before the bell went silent.',
    bonuses: { attackMult: 0.18 },
  },
  rel_penitent_seal: {
    id: 'rel_penitent_seal',
    name: 'Ash-Bough Lantern Shard',
    slot: 'lantern',
    kind: 'equipment',
    description: '+25 Max Health and +15 Max Resonance.',
    lore: 'Taken from the Hollow Penitent beneath the Pale Orchard.',
    bonuses: { maxHp: 25, maxResonance: 15 },
  },
  rel_keeper_charm: {
    id: 'rel_keeper_charm',
    name: 'Hour-Keeper’s Ward',
    slot: 'charm',
    kind: 'equipment',
    description: 'Reduces incoming damage by 18% and boosts flask healing by +15 HP.',
    lore: 'Worn by the wardens guarding the Registrar’s upper nave.',
    bonuses: { defenseMult: 0.18, healBonus: 15 },
  },
  counter_melody: {
    id: 'counter_melody',
    name: 'Bellwright’s Counter-Melody',
    slot: 'relic',
    kind: 'equipment',
    description: 'The true harmonic tuning needed to unbind the First Bell without shattering its souls.',
    lore: 'Guarded by the Unnamed Chorister in the Echo Cistern.',
    bonuses: { maxResonance: 20, resonanceGainMult: 0.2 },
  },
  q_iven_mold: {
    id: 'q_iven_mold',
    name: 'Cracked Bellwright Mold',
    kind: 'quest',
    description: 'An apprentice casting mold inscribed with Iven’s mark.',
    lore: 'Evidence of how the First Bell’s acoustic bronze was originally cast.',
  },
  q_iven_ledger: {
    id: 'q_iven_ledger',
    name: 'Iven’s True Ledger',
    kind: 'quest',
    description: 'Unaltered foundry records showing the names erased by the Keepers.',
    lore: 'Recovered from the Forgotten Gallery.',
  },
  q_orla_locket: {
    id: 'q_orla_locket',
    name: 'Salt-Stained Locket',
    kind: 'quest',
    description: 'Contains a braided lock of hair belonging to Orla’s forgotten sister.',
    lore: 'Found among the buried cottages of the Pale Orchard.',
  },
  q_nym_chart: {
    id: 'q_nym_chart',
    name: 'Chart of Unmarked Steps',
    kind: 'quest',
    description: 'Relief map tracing hidden arches beneath Lorn Vale.',
    lore: 'Revealed only by Echo Sight in the Silent Cloister.',
  },
  q_nym_ink: {
    id: 'q_nym_ink',
    name: 'Resonant Ink Vial',
    kind: 'quest',
    description: 'Phosphorescent Echo-Salt ink used by Archive cartographers.',
    lore: 'Allows Nym to trace hidden sanctums onto Mara’s map.',
  },
  clapper_key: {
    id: 'clapper_key',
    name: 'Molten Clapper Key',
    kind: 'quest',
    description: 'Recovered from the Brass Widow; unbars the furnace ash-gate to the Pale Orchard.',
    lore: 'Heavy bronze stamped with the foundry’s third-tier seal.',
  },
  archive_key: {
    id: 'archive_key',
    name: 'Root-Twined Archive Key',
    kind: 'quest',
    description: 'Claimed from the Thorn Shepherd to descend into the Sunken Archive.',
    lore: 'Cold petrified iron woven with white orchard tendrils.',
  },
  keeper_seal: {
    id: 'keeper_seal',
    name: 'Pale Keeper’s Seal',
    kind: 'quest',
    description: 'Recovered from the Pale Archivist, opening the way up the Hollow Belfry.',
    lore: 'An etched prism housing a mute sliver of the First Bell’s chord.',
  },
  first_bell_entry: {
    id: 'first_bell_entry',
    name: 'Astrolabe Keystone',
    kind: 'quest',
    description: 'Yielded by the Registrar, unsealing the cradle beneath the Belfry dais.',
    lore: 'Its brass rings align only at the unstruck hour.',
  },
  bell_awakened: {
    id: 'bell_awakened',
    name: 'Unbound Crown Echo',
    kind: 'quest',
    description: 'Silence restored to the Heart of the First Bell; the Dawn Promontory stands open.',
    lore: 'Elian’s lantern flame burns steady within the salt-clear air.',
  },
  mem_elians_ribbon: {
    id: 'mem_elians_ribbon',
    name: 'Memory: Elian’s Ribbon',
    kind: 'memory',
    description: 'Echo Fragment I — “Wait by the seawall, Mara. The evening bell always sounds gentler near water.”',
    lore: 'Recovered from Procession Pier.',
  },
  mem_foundry_chime: {
    id: 'mem_foundry_chime',
    name: 'Memory: Apprentice Oath',
    kind: 'memory',
    description: 'Echo Fragment II — “We cast bronze to keep voices alive—not to hollow out the living.”',
    lore: 'Recovered in the Abandoned Foundry Workshop.',
  },
  mem_pale_petal: {
    id: 'mem_pale_petal',
    name: 'Memory: The Unspoken Fever',
    kind: 'memory',
    description: 'Echo Fragment III — “Elian grew cold by winter; the Keepers promised the First Bell could hold her breath.”',
    lore: 'Recovered in the Silent Cloister.',
  },
  mem_counter_melody: {
    id: 'mem_counter_melody',
    name: 'Memory: First Bellwright’s Note',
    kind: 'memory',
    description: 'Echo Fragment IV — “To release trapped salt without breaking stone, strike the third harmonic at dawn.”',
    lore: 'Recovered in the Echo Cistern.',
  },
  mem_elian_final: {
    id: 'mem_elian_final',
    name: 'Memory: Elian’s Final Voice',
    kind: 'memory',
    description: 'Echo Fragment V — “You stayed behind to remember for both of us, Mara. Let the bell rest.”',
    lore: 'Recovered on the Catalog Bridge.',
  },
};

export interface DerivedStats {
  maxHp: number;
  maxResonance: number;
  attackMult: number;
  defenseMult: number;
  healAmount: number;
  maxFlasks: number;
  resonanceGainMult: number;
}

export function computeDerivedStats(
  upgrades: UpgradeLevels,
  equipped: Partial<Record<EquipmentSlot, string>>
): DerivedStats {
  let maxHp = 100 + upgrades.vessel * 20;
  let maxResonance = 100 + upgrades.chime * 15;
  let attackMult = 1.0 + upgrades.blade * 0.16;
  let defenseMult = 1.0 - Math.min(0.45, upgrades.coat * 0.08);
  let healAmount = 42 + upgrades.flask * 12;
  const maxFlasks = 3 + upgrades.flask;
  let resonanceGainMult = 1.0;

  for (const itemId of Object.values(equipped)) {
    if (!itemId) continue;
    const item = ITEMS_CATALOG[itemId];
    if (!item?.bonuses) continue;
    if (item.bonuses.maxHp) maxHp += item.bonuses.maxHp;
    if (item.bonuses.maxResonance) maxResonance += item.bonuses.maxResonance;
    if (item.bonuses.attackMult) attackMult += item.bonuses.attackMult;
    if (item.bonuses.defenseMult) defenseMult = Math.max(0.35, defenseMult - item.bonuses.defenseMult);
    if (item.bonuses.healBonus) healAmount += item.bonuses.healBonus;
    if (item.bonuses.resonanceGainMult) resonanceGainMult += item.bonuses.resonanceGainMult;
  }

  return {
    maxHp,
    maxResonance,
    attackMult,
    defenseMult,
    healAmount,
    maxFlasks,
    resonanceGainMult,
  };
}

export function getAttackHitbox(
  playerX: number,
  playerY: number,
  facing: 1 | -1,
  attackId: AttackId
): { x: number; y: number; width: number; height: number } {
  const spec = ATTACK_SPECS[attackId];
  const centerX = playerX + spec.hitbox.offsetX * facing;
  const centerY = playerY + spec.hitbox.offsetY;
  return {
    x: centerX - spec.hitbox.width / 2,
    y: centerY - spec.hitbox.height / 2,
    width: spec.hitbox.width,
    height: spec.hitbox.height,
  };
}

export function computeDamage(
  attackId: AttackId,
  stats: DerivedStats,
  isCrit = false,
  targetDefense = 0
): number {
  const spec = ATTACK_SPECS[attackId];
  const raw = spec.baseDamage * stats.attackMult * (isCrit ? spec.critMultiplier : 1.0);
  return Math.max(1, Math.round(raw * (1 - Math.min(0.6, targetDefense))));
}
