import { describe, expect, it } from 'vitest';
import { CINEMATIC_SCENES, getStoryGalleryScenes } from '../../src/cinematics/CinematicData';
import { BOSS_SPECS } from '../../src/bosses/BossData';
import { VOICE_LINES_BY_ID } from '../../src/audio/VoiceData';
import type { BossId } from '../../src/core/Types';

describe('Cinematic System, Storyboards, Boss Intros, Defeats & Endings', () => {
  it('defines the opening cutscene THE LAST TOLL with all 6 shots and valid dialogue refs', () => {
    const toll = CINEMATIC_SCENES.opening_last_toll;
    expect(toll).toBeDefined();
    expect(toll.category).toBe('opening');
    expect(toll.skippable).toBe(true);
    expect(toll.immediateSkip).toBe(true);
    expect(toll.durationSec).toBeGreaterThanOrEqual(20);
    expect(toll.durationSec).toBeLessThanOrEqual(32);
    expect(toll.shots.length).toBeGreaterThanOrEqual(6);
    expect(toll.postTutorialStage).toBe('movement');

    for (const sh of toll.shots) {
      if (sh.dialogueId) {
        expect(VOICE_LINES_BY_ID.has(sh.dialogueId)).toBe(true);
      }
    }
  });

  it('includes distinct intro and defeat cinematics for every single boss', () => {
    const bossIds = Object.keys(BOSS_SPECS) as BossId[];
    for (const id of bossIds) {
      const intro = CINEMATIC_SCENES[`boss_intro_${id}`];
      const defeat = CINEMATIC_SCENES[`boss_defeat_${id}`];
      expect(intro, `missing boss_intro_${id}`).toBeDefined();
      expect(defeat, `missing boss_defeat_${id}`).toBeDefined();
      expect(intro.shots.length).toBeGreaterThanOrEqual(2);
      expect(defeat.shots.length).toBeGreaterThanOrEqual(2);
      expect(intro.pauseGameplay).toBe(true);
      expect(intro.skippable).toBe(true);
    }
  });

  it('includes regional narrative cinematics across all 5 regions plus character arcs and 3 endings', () => {
    const requiredIds = [
      'story_first_whisper',
      'story_empty_house',
      'story_drowned_procession',
      'story_furnace_door',
      'story_old_mechanism',
      'char_iven_confession',
      'char_orla_locket',
      'story_white_trees',
      'story_names_beneath',
      'char_ash_orchard',
      'story_beneath_water',
      'story_memory_chambers',
      'char_elians_reflection',
      'char_nym_chart',
      'story_silent_kingdom',
      'story_keepers_record',
      'story_first_bell_opens',
      'ending_severance',
      'ending_refrain',
      'ending_unstruck',
    ];
    for (const id of requiredIds) {
      expect(CINEMATIC_SCENES[id], `missing required cinematic ${id}`).toBeDefined();
      expect(CINEMATIC_SCENES[id].shots.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('assigns unique storyFlags and sorted galleryOrder entries across all scenes', () => {
    const all = getStoryGalleryScenes();
    const flags = new Set(all.map((s) => s.storyFlag));
    expect(flags.size).toBe(all.length);
    for (let i = 1; i < all.length; i++) {
      expect(all[i].galleryOrder).toBeGreaterThan(all[i - 1].galleryOrder);
    }
  });
});
