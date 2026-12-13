import type { BossId } from '../core/Types';

export interface BossSpec {
  id: BossId;
  name: string;
  title: string;
  maxHp: number;
  phases: 2 | 3;
  echoSalt: number;
  baseDamage: number;
  moveSpeed: number;
  bodyW: number;
  bodyH: number;
  arenaIntroLine: string;
  defeatLine: string;
}

export const BOSS_SPECS: Record<BossId, BossSpec> = {
  ferryman: {
    id: 'ferryman',
    name: 'THE DROWNED FERRYMAN',
    title: 'Toll-Keeper of the Quiet Quay',
    maxHp: 380,
    phases: 2,
    echoSalt: 300,
    baseDamage: 20,
    moveSpeed: 76,
    bodyW: 44,
    bodyH: 92,
    arenaIntroLine: '“Pay the salt-toll, apprentice, or sink beneath the quay.”',
    defeatLine: 'His diving helm cracks; a silver spark settles within Mara’s coat — CINDERSTEP unlocked.',
  },
  brass_widow: {
    id: 'brass_widow',
    name: 'THE BRASS WIDOW',
    title: 'Matriarch of the Molten Mold',
    maxHp: 640,
    phases: 3,
    echoSalt: 450,
    baseDamage: 28,
    moveSpeed: 92,
    bodyW: 58,
    bodyH: 88,
    arenaIntroLine: '“Fresh bronze awaits the crucible!”',
    defeatLine: 'Her suspension chains snap, opening the iron gate toward the Pale Orchard.',
  },
  thorn_shepherd: {
    id: 'thorn_shepherd',
    name: 'THE THORN SHEPHERD',
    title: 'Warden of Petrified Boughs',
    maxHp: 780,
    phases: 3,
    echoSalt: 580,
    baseDamage: 30,
    moveSpeed: 80,
    bodyW: 48,
    bodyH: 96,
    arenaIntroLine: '“None walk beneath white leaves unshorn.”',
    defeatLine: 'Roots part beneath the ossuary stone, revealing the stair into the Sunken Archive.',
  },
  pale_archivist: {
    id: 'pale_archivist',
    name: 'THE PALE ARCHIVIST',
    title: 'Custodian of Erased Names',
    maxHp: 880,
    phases: 3,
    echoSalt: 720,
    baseDamage: 32,
    moveSpeed: 96,
    bodyW: 46,
    bodyH: 94,
    arenaIntroLine: '“Names belong in glass, never in living mouths.”',
    defeatLine: 'From shattered prisms falls the Keeper’s Seal, unbarring the Hollow Belfry.',
  },
  registrar: {
    id: 'registrar',
    name: 'THE REGISTRAR',
    title: 'First Keeper of the Hour',
    maxHp: 1120,
    phases: 3,
    echoSalt: 1000,
    baseDamage: 36,
    moveSpeed: 108,
    bodyW: 48,
    bodyH: 98,
    arenaIntroLine: '“I saved Lorn Vale from sorrow, Mara Venn. Why wake a dying world?”',
    defeatLine: 'He lowers his astrolabe crown and gestures downward toward the buried First Bell.',
  },
  hollow_penitent: {
    id: 'hollow_penitent',
    name: 'THE HOLLOW PENITENT',
    title: 'Optional Guardian of the Sealed Crypt',
    maxHp: 560,
    phases: 2,
    echoSalt: 500,
    baseDamage: 34,
    moveSpeed: 66,
    bodyW: 46,
    bodyH: 92,
    arenaIntroLine: '“Unmarked stones do not forgive trespass.”',
    defeatLine: 'An Ash-Bough Lantern Shard glimmers amid the broken ossuary pillar.',
  },
  unnamed_chorister: {
    id: 'unnamed_chorister',
    name: 'THE UNNAMED CHORISTER',
    title: 'Optional Siren of the Echo Cistern',
    maxHp: 620,
    phases: 2,
    echoSalt: 550,
    baseDamage: 30,
    moveSpeed: 88,
    bodyW: 44,
    bodyH: 90,
    arenaIntroLine: '“Hear the third harmonic the Keepers drowned!”',
    defeatLine: 'The submerged bells fall still, leaving the Bellwright’s Counter-Melody.',
  },
  first_listener: {
    id: 'first_listener',
    name: 'THE FIRST LISTENER',
    title: 'Heart of the Unstruck Bell',
    maxHp: 1320,
    phases: 3,
    echoSalt: 0,
    baseDamage: 38,
    moveSpeed: 112,
    bodyW: 54,
    bodyH: 100,
    arenaIntroLine: 'A million stolen voices resonate as one inside the buried bronze crown.',
    defeatLine: 'The resonance hushes. Beyond the bell-frame lies the Dawn Promontory.',
  },
};
