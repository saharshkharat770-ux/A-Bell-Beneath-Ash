import { describe, it, expect } from 'vitest';
import { BOSS_SPECS } from '../../src/bosses/BossData';
import { ENEMY_ARCHETYPES } from '../../src/enemies/EnemyData';
import { buildNpcDialogue, ENDING_TEXTS } from '../../src/dialogue/NarrativeData';
import { createNewSaveData, GameStateStore } from '../../src/core/GameState';
import { getPresetBindings } from '../../src/core/GameConfig';

describe('Campaign Progression, Enemies, Bosses, Quests & Endings', () => {
  it('defines all 12 enemy archetypes with positive stats and hitboxes', () => {
    const entries = Object.values(ENEMY_ARCHETYPES);
    expect(entries.length).toBe(12);
    for (const e of entries) {
      expect(e.maxHp).toBeGreaterThan(0);
      expect(e.damage).toBeGreaterThan(0);
      expect(e.bodyW).toBeGreaterThan(10);
      expect(e.bodyH).toBeGreaterThan(10);
    }
  });

  it('defines all 8 bosses with at least two 3-phase encounters', () => {
    const bosses = Object.values(BOSS_SPECS);
    expect(bosses.length).toBe(8);
    const threePhase = bosses.filter((b) => b.phases === 3);
    expect(threePhase.length).toBeGreaterThanOrEqual(4);
  });

  it('advances all 4 NPC questlines and updates save flags', () => {
    const save = createNewSaveData();
    save.collectedItems.push('q_iven_mold', 'q_iven_ledger', 'q_orla_locket', 'q_nym_chart', 'q_nym_ink');

    const iven1 = buildNpcDialogue('iven', save)[0];
    iven1.choices?.[0].effect?.(save);
    expect(save.questProgress.iven).toBe(1);

    const iven2 = buildNpcDialogue('iven', save)[0];
    iven2.choices?.[0].effect?.(save);
    expect(save.questProgress.iven).toBe(2);

    const orla1 = buildNpcDialogue('orla', save)[0];
    orla1.choices?.[0].effect?.(save);
    expect(save.questProgress.orla).toBe(1);

    const nym1 = buildNpcDialogue('nym', save)[0];
    nym1.choices?.[0].effect?.(save);
    expect(save.revealedSecretRooms).toBe(true);

    save.currentRoom = 'orchard_02_statue_glade';
    const ash1 = buildNpcDialogue('ash_child', save)[0];
    ash1.choices?.[0].effect?.(save);
    save.currentRoom = 'archive_06_catalog_bridge';
    const ash2 = buildNpcDialogue('ash_child', save)[0];
    ash2.choices?.[0].effect?.(save);
    expect(save.questProgress.ash_child).toBe(2);
  });

  it('provides unique non-conflicting QWERTY and AZERTY keybindings and all 3 endings', () => {
    for (const preset of ['qwerty', 'azerty'] as const) {
      const bindings = getPresetBindings(preset);
      const values = Object.values(bindings);
      expect(new Set(values).size).toBe(values.length);
    }
    expect(Object.keys(ENDING_TEXTS)).toEqual(['severance', 'refrain', 'unstruck_hour']);

    const store = new GameStateStore();
    expect(store.canUnlockTrueEnding()).toBe(false);
  });
});
