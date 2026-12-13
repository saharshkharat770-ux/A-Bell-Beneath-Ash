import { describe, it, expect } from 'vitest';
import {
  ATTACK_SPECS,
  ITEMS_CATALOG,
  computeDamage,
  computeDerivedStats,
  getAttackHitbox,
} from '../../src/combat/CombatData';

describe('CombatData', () => {
  it('computes derived stats from upgrades and equipped relics', () => {
    const stats = computeDerivedStats(
      { blade: 2, coat: 2, vessel: 1, chime: 1, flask: 1 },
      { seal: 'rel_sea_charm', engraving: 'rel_ember_blade', charm: 'rel_keeper_charm' }
    );
    expect(stats.maxHp).toBe(120);
    expect(stats.maxResonance).toBe(115);
    expect(stats.maxFlasks).toBe(4);
    expect(stats.healAmount).toBe(42 + 12 + 15);
    expect(stats.attackMult).toBeCloseTo(1 + 0.32 + 0.18, 2);
    expect(stats.defenseMult).toBeCloseTo(1 - 0.16 - 0.18, 2);
  });

  it('scales attack damage with upgrades, crits, and target armor', () => {
    const baseStats = computeDerivedStats({ blade: 0, coat: 0, vessel: 0, chime: 0, flask: 0 }, {});
    const baseLight = computeDamage('light_1', baseStats, false, 0);
    const critCounter = computeDamage('counter', baseStats, true, 0);
    const armoredLight = computeDamage('light_1', baseStats, false, 0.25);

    expect(baseLight).toBe(ATTACK_SPECS.light_1.baseDamage);
    expect(critCounter).toBe(ATTACK_SPECS.counter.baseDamage * 2);
    expect(armoredLight).toBeLessThan(baseLight);
  });

  it('places hitboxes strictly in front of Mara according to facing', () => {
    const rightBox = getAttackHitbox(100, 300, 1, 'light_1');
    const leftBox = getAttackHitbox(100, 300, -1, 'light_1');
    expect(rightBox.x + rightBox.width / 2).toBeGreaterThan(100);
    expect(leftBox.x + leftBox.width / 2).toBeLessThan(100);

    const downBox = getAttackHitbox(100, 300, 1, 'down_pogo');
    expect(downBox.y + downBox.height).toBeGreaterThan(300);
  });

  it('registers all boss key keepsakes and counter-melody in ITEMS_CATALOG', () => {
    for (const id of ['clapper_key', 'archive_key', 'keeper_seal', 'first_bell_entry', 'bell_awakened', 'counter_melody']) {
      expect(ITEMS_CATALOG[id]).toBeDefined();
      expect(ITEMS_CATALOG[id].name.length).toBeGreaterThan(3);
    }
  });
});
