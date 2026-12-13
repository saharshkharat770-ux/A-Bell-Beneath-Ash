import type { BossId, EndingId, RegionId } from '../core/Types';
import type { MusicThemeId } from '../audio/SoundEngine';

export type CinematicCategory =
  | 'opening'
  | 'story'
  | 'character'
  | 'boss_intro'
  | 'boss_defeat'
  | 'ending';

export type CameraComposition =
  | 'wide'
  | 'establishing'
  | 'medium'
  | 'closeup'
  | 'extreme_closeup'
  | 'low_angle'
  | 'high_angle'
  | 'tracking'
  | 'over_shoulder'
  | 'silhouette'
  | 'gameplay_settle';

export type CinematicFoleyKind =
  | 'wind_gust'
  | 'waves'
  | 'mech_hum'
  | 'shutter_snap'
  | 'lantern_snuff'
  | 'footsteps_wet'
  | 'paper_rustle'
  | 'sunrise_chime';

export type CinematicVisualFx =
  | 'bell_tolls_environment'
  | 'memory_warm_room'
  | 'lantern_pulse'
  | 'ledger_glow_name'
  | 'ash_scatter'
  | 'dawn_rays'
  | 'moth_spirits'
  | 'shatter_wave'
  | 'boss_silhouette'
  | 'boss_title_card'
  | 'portal_shimmer'
  | 'silent_birds'
  | 'map_gold_ink'
  | 'locket_gleam';

export interface CinematicShot {
  id: string;
  label: string;
  startSec: number;
  durationSec: number;
  composition: CameraComposition;
  cameraFocus:
    | 'player'
    | 'boss'
    | 'landmark'
    | 'ledger'
    | 'npc'
    | 'tower_vista'
    | 'bell_crest'
    | 'sky_dawn'
    | { offsetX: number; offsetY: number };
  panDeltaX?: number;
  panDeltaY?: number;
  zoomFrom?: number;
  zoomTo?: number;
  playerPose?: string;
  playerFacing?: 1 | -1;
  playerWalkToOffset?: number;
  bossAnim?: 'idle' | 'telegraph' | 'attack' | 'phase2' | 'hurt' | 'death';
  npcAnim?: 'idle' | 'react' | 'talk';
  dialogueId?: string;
  dialogueDelaySec?: number;
  subtitleSpeaker?: string;
  subtitleText?: string;
  subtitleEmotion?: string;
  musicTheme?: MusicThemeId;
  bellToll?: 'ominous' | 'gentle' | 'shatter';
  bellTollDelaySec?: number;
  cameraShakeIntensity?: number;
  cameraShakeDurationMs?: number;
  foley?: Array<{ delaySec: number; sfx: CinematicFoleyKind }>;
  fx?: CinematicVisualFx[];
  titleOverlay?: { heading: string; subheading?: string };
}

export interface CinematicSceneDef {
  id: string;
  title: string;
  region: RegionId;
  category: CinematicCategory;
  purpose: string;
  durationSec: number;
  skippable: boolean;
  immediateSkip: boolean;
  pauseGameplay: boolean;
  storyFlag: string;
  galleryOrder: number;
  roomId?: string;
  bossId?: BossId;
  npcId?: string;
  endingId?: EndingId;
  postTutorialStage?: string;
  shots: CinematicShot[];
}
