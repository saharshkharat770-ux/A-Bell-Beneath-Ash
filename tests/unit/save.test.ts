import { describe, it, expect, beforeEach } from 'vitest';
import {
  createNewSaveData,
  GameStateStore,
  validateAndMigrateSave,
} from '../../src/core/GameState';
import { SaveSystem } from '../../src/save/SaveSystem';

describe('SaveSystem & GameState', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('recovers gracefully from corrupted or legacy save objects', () => {
    const corrupt = validateAndMigrateSave(null);
    expect(corrupt.recovered).toBe(true);
    expect(corrupt.save.currentRoom).toBe('quay_01_washed_shore');

    const v1 = validateAndMigrateSave({
      version: 1,
      currentRoom: 'cinder_04_foundry_workshop',
      echoSalt: 450,
      abilities: ['cinderstep', 'bogus_ability'],
      collectedItems: ['rel_sea_charm'],
      equipped: { seal: 'rel_sea_charm', charm: 'unowned_item' },
    });
    expect(v1.recovered).toBe(true);
    expect(v1.save.version).toBe(2);
    expect(v1.save.abilities).toEqual(['cinderstep']);
    expect(v1.save.equipped.seal).toBe('rel_sea_charm');
    expect(v1.save.equipped.charm).toBeUndefined();
  });

  it('prevents item duplication and applies death husk recovery accurately', () => {
    const store = new GameStateStore();
    expect(store.addItemOnce('rel_sea_charm')).toBe(true);
    expect(store.addItemOnce('rel_sea_charm')).toBe(false);
    expect(store.save.collectedItems.filter((x) => x === 'rel_sea_charm')).toHaveLength(1);

    store.save.echoSalt = 200;
    store.restAtShrine('shrine_lantern_house', 'quay_03_lantern_house');
    store.applyDeath('quay_04_bell_gallows', 400, 320);

    expect(store.save.echoSalt).toBe(100);
    expect(store.save.deathHusk?.echoSalt).toBe(100);
    expect(store.save.currentRoom).toBe('quay_03_lantern_house');

    const reclaimed = store.recoverDeathHusk();
    expect(reclaimed).toBe(100);
    expect(store.save.echoSalt).toBe(200);
    expect(store.save.deathHusk).toBeNull();
  });

  it('writes and reloads save data cleanly from storage fallback', async () => {
    const save = createNewSaveData();
    save.currentRoom = 'orchard_02_statue_glade';
    save.defeatedBosses.push('ferryman', 'brass_widow');
    save.abilities.push('cinderstep', 'tidegrip');
    save.echoSalt = 777;

    const ok = await SaveSystem.writeSave(save);
    expect(ok).toBe(true);
    const loaded = await SaveSystem.loadSave();
    expect(loaded.found).toBe(true);
    expect(loaded.save.currentRoom).toBe('orchard_02_statue_glade');
    expect(loaded.save.defeatedBosses).toEqual(['ferryman', 'brass_widow']);
    expect(loaded.save.echoSalt).toBe(777);
  });

  it('evaluates True Ending prerequisites accurately', () => {
    const store = new GameStateStore();
    expect(store.canUnlockTrueEnding()).toBe(false);
    store.addItemOnce('counter_melody');
    store.addItemOnce('mem_elians_ribbon');
    store.addItemOnce('mem_foundry_chime');
    store.addItemOnce('mem_pale_petal');
    store.addItemOnce('mem_elian_final');
    store.save.questProgress.iven = 2;
    store.save.questProgress.ash_child = 2;
    expect(store.canUnlockTrueEnding()).toBe(true);
  });
});
