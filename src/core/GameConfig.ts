import type { GameSettings, KeyBindings, KeyboardPreset, RegionId } from './Types';

export const GAME_WIDTH = 640;
export const GAME_HEIGHT = 360;
export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05;

export const PHYSICS_CONFIG = {
  gravity: 960,
  maxFallSpeed: 540,
  waterGravityMult: 0.48,
  waterSpeedMult: 0.68,
  walkSpeed: 122,
  runSpeed: 162,
  groundAccel: 1450,
  groundDecel: 1650,
  airAccel: 1050,
  airDecel: 420,
  jumpVelocity: -358,
  doubleJumpVelocity: -310,
  jumpCutMultiplier: 0.46,
  coyoteTimeMs: 115,
  jumpBufferMs: 135,
  actionBufferMs: 140,
  wallSlideMaxFall: 92,
  wallJumpVx: 185,
  wallJumpVy: -332,
  dodgeSpeed: 295,
  dodgeDurationMs: 250,
  dodgeIframesMs: 195,
  perfectDodgeWindowMs: 115,
  cinderstepSpeed: 365,
  cinderstepDurationMs: 210,
  tidegripSpeed: 430,
  bellfallSpeed: 520,
} as const;

export const QWERTY_BINDINGS: KeyBindings = {
  left: 'KeyA',
  right: 'KeyD',
  up: 'KeyW',
  down: 'KeyS',
  jump: 'Space',
  lightAttack: 'KeyJ',
  heavyAttack: 'KeyK',
  dodge: 'ShiftLeft',
  parry: 'KeyF',
  interact: 'KeyE',
  heal: 'KeyQ',
  map: 'KeyM',
  inventory: 'KeyI',
  pause: 'KeyP',
  ability1: 'Digit1',
  ability2: 'Digit2',
  ability3: 'Digit3',
};

export const AZERTY_BINDINGS: KeyBindings = {
  ...QWERTY_BINDINGS,
  left: 'KeyQ',
  right: 'KeyD',
  up: 'KeyZ',
  down: 'KeyS',
  heal: 'KeyA',
};

export function getPresetBindings(preset: KeyboardPreset): KeyBindings {
  return preset === 'azerty' ? { ...AZERTY_BINDINGS } : { ...QWERTY_BINDINGS };
}

export function detectKeyboardPreset(): KeyboardPreset {
  if (typeof navigator !== 'undefined') {
    const lang = navigator.language?.toLowerCase() ?? '';
    if (lang.startsWith('fr') || lang === 'nl-be') {
      return 'azerty';
    }
  }
  return 'qwerty';
}

export function createDefaultSettings(): GameSettings {
  const preset = detectKeyboardPreset();
  return {
    masterVolume: 0.78,
    musicVolume: 0.65,
    sfxVolume: 0.85,
    voiceVolume: 0.9,
    muted: false,
    subtitlesEnabled: true,
    reducedShake: false,
    reducedFlash: false,
    textScale: 'normal',
    keyboardPreset: preset,
    touchControls: 'auto',
    bindings: getPresetBindings(preset),
  };
}

export const REGION_INFO: Record<RegionId, { name: string; subtitle: string; ambientColor: number }> = {
  quay: { name: 'The Quiet Quay', subtitle: 'Drowned Harbor of Lorn Vale', ambientColor: 0x6c829c },
  cinder: { name: 'The Cinderworks', subtitle: 'Soot-Choked Bell Foundry', ambientColor: 0x825a4e },
  orchard: { name: 'The Pale Orchard', subtitle: 'Petrified Garden of Ash', ambientColor: 0x888b9c },
  archive: { name: 'The Sunken Archive', subtitle: 'Flooded Vaults of Memory', ambientColor: 0x56889c },
  belfry: { name: 'The Hollow Belfry', subtitle: 'Sanctum of the First Bell', ambientColor: 0x765c85 },
};
