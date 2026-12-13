export type PlayerLifecycleState =
  | 'Idle'
  | 'Walking'
  | 'Running'
  | 'Jumping'
  | 'Falling'
  | 'Dodging'
  | 'Cinderstep'
  | 'Tidegrip'
  | 'Bellfall'
  | 'Attacking'
  | 'Parrying'
  | 'Healing'
  | 'TakingDamage'
  | 'Interacting'
  | 'InDialogue'
  | 'AtShrine'
  | 'Dead'
  | 'Respawning'
  | 'Paused';

export interface PlayerStateSpec {
  allowsMovement: boolean;
  allowsCombat: boolean;
  isPassiveOverlay: boolean;
  clearVelocityOnEnter: boolean;
  defaultAnim: string;
}

export const PLAYER_STATE_SPECS: Record<PlayerLifecycleState, PlayerStateSpec> = {
  Idle: { allowsMovement: true, allowsCombat: true, isPassiveOverlay: false, clearVelocityOnEnter: false, defaultAnim: 'mara_idle' },
  Walking: { allowsMovement: true, allowsCombat: true, isPassiveOverlay: false, clearVelocityOnEnter: false, defaultAnim: 'mara_run' },
  Running: { allowsMovement: true, allowsCombat: true, isPassiveOverlay: false, clearVelocityOnEnter: false, defaultAnim: 'mara_run' },
  Jumping: { allowsMovement: true, allowsCombat: true, isPassiveOverlay: false, clearVelocityOnEnter: false, defaultAnim: 'mara_jump' },
  Falling: { allowsMovement: true, allowsCombat: true, isPassiveOverlay: false, clearVelocityOnEnter: false, defaultAnim: 'mara_fall' },
  Dodging: { allowsMovement: false, allowsCombat: false, isPassiveOverlay: false, clearVelocityOnEnter: false, defaultAnim: 'mara_dodge' },
  Cinderstep: { allowsMovement: false, allowsCombat: false, isPassiveOverlay: false, clearVelocityOnEnter: false, defaultAnim: 'mara_cinderstep' },
  Tidegrip: { allowsMovement: false, allowsCombat: false, isPassiveOverlay: false, clearVelocityOnEnter: false, defaultAnim: 'mara_tidegrip' },
  Bellfall: { allowsMovement: false, allowsCombat: false, isPassiveOverlay: false, clearVelocityOnEnter: false, defaultAnim: 'mara_bellfall' },
  Attacking: { allowsMovement: false, allowsCombat: false, isPassiveOverlay: false, clearVelocityOnEnter: false, defaultAnim: 'mara_light1' },
  Parrying: { allowsMovement: false, allowsCombat: false, isPassiveOverlay: false, clearVelocityOnEnter: false, defaultAnim: 'mara_parry' },
  Healing: { allowsMovement: false, allowsCombat: false, isPassiveOverlay: false, clearVelocityOnEnter: false, defaultAnim: 'mara_heal' },
  TakingDamage: { allowsMovement: false, allowsCombat: false, isPassiveOverlay: false, clearVelocityOnEnter: false, defaultAnim: 'mara_hurt' },
  Interacting: { allowsMovement: false, allowsCombat: false, isPassiveOverlay: true, clearVelocityOnEnter: true, defaultAnim: 'mara_idle' },
  InDialogue: { allowsMovement: false, allowsCombat: false, isPassiveOverlay: true, clearVelocityOnEnter: true, defaultAnim: 'mara_idle' },
  AtShrine: { allowsMovement: false, allowsCombat: false, isPassiveOverlay: true, clearVelocityOnEnter: true, defaultAnim: 'mara_shrine' },
  Dead: { allowsMovement: false, allowsCombat: false, isPassiveOverlay: false, clearVelocityOnEnter: true, defaultAnim: 'mara_death' },
  Respawning: { allowsMovement: false, allowsCombat: false, isPassiveOverlay: true, clearVelocityOnEnter: true, defaultAnim: 'mara_idle' },
  Paused: { allowsMovement: false, allowsCombat: false, isPassiveOverlay: true, clearVelocityOnEnter: true, defaultAnim: 'mara_idle' },
};

const MAX_DIAG_LOG = 36;
const diagLogs: string[] = [];

export function recordDiagLog(
  category: 'PLAYER' | 'INPUT' | 'ANIMATION' | 'CAMERA' | 'INTERACTION' | 'BOSS' | 'STUCK' | 'VOICE' | 'CINEMATIC',
  message: string
): void {
  const entry = `[${category}] ${message}`;
  diagLogs.push(entry);
  if (diagLogs.length > MAX_DIAG_LOG) {
    diagLogs.shift();
  }
}

export function getDiagLogs(): readonly string[] {
  return diagLogs;
}

export function clearDiagLogs(): void {
  diagLogs.length = 0;
}

export function isPassiveLifecycleState(state: PlayerLifecycleState): boolean {
  return PLAYER_STATE_SPECS[state].isPassiveOverlay;
}

export function canTransitionLifecycle(from: PlayerLifecycleState, to: PlayerLifecycleState): boolean {
  if (from === to) return true;
  if (from === 'Dead') {
    return to === 'Respawning' || to === 'Idle';
  }
  if (to === 'Dead' || to === 'Paused' || to === 'Respawning') {
    return true;
  }
  if (from === 'AtShrine' || from === 'InDialogue' || from === 'Interacting') {
    // Passive interaction states exit back cleanly to Idle (never straight into leftover run/attack velocity)
    return to === 'Idle' || to === 'InDialogue';
  }
  if (from === 'Paused' || from === 'Respawning') {
    return to === 'Idle' || to === 'AtShrine' || to === 'InDialogue';
  }
  return true;
}

export function resolveFreeLifecycleState(onFloor: boolean, vx: number, vy: number): PlayerLifecycleState {
  if (!onFloor) {
    return vy < 0 ? 'Jumping' : 'Falling';
  }
  const absVx = Math.abs(vx);
  if (absVx > 132) return 'Running';
  if (absVx > 18) return 'Walking';
  return 'Idle';
}
