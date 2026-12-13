import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';
import type { RoomManifestEntry } from '../../src/core/Types';

const MAPS_DIR = resolve(process.cwd(), 'public', 'assets', 'maps');

describe('World Graph & Tiled Map Integrity', () => {
  it('loads all 38 Tiled JSON maps and verifies reachability & required objects', () => {
    const manifestPath = resolve(MAPS_DIR, 'world_manifest.json');
    expect(existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8')) as Record<string, RoomManifestEntry>;
    const roomIds = Object.keys(manifest);
    expect(roomIds.length).toBe(38);

    const regions = new Set<string>();
    const bosses = new Set<string>();
    const shrines = new Set<string>();

    for (const id of roomIds) {
      const entry = manifest[id];
      regions.add(entry.region);
      if (entry.bossId) bosses.add(entry.bossId);
      if (entry.shrineId) shrines.add(entry.shrineId);

      const mapFile = resolve(MAPS_DIR, `${id}.json`);
      expect(existsSync(mapFile)).toBe(true);
      const tjson = JSON.parse(readFileSync(mapFile, 'utf-8')) as {
        width: number;
        height: number;
        layers: Array<{ name: string; type: string; objects?: Array<{ type: string; name: string }> }>;
      };
      expect(tjson.width).toBeGreaterThan(20);
      expect(tjson.height).toBeGreaterThan(15);
      const objLayer = tjson.layers.find((l) => l.name === 'Objects');
      expect(objLayer).toBeDefined();
      const hasDefaultSpawn = objLayer?.objects?.some((o) => o.type === 'spawn' && o.name === 'spawn_default');
      expect(hasDefaultSpawn).toBe(true);

      for (const ex of entry.exits) {
        expect(manifest[ex.target]).toBeDefined();
      }
    }

    expect(regions).toEqual(new Set(['quay', 'cinder', 'orchard', 'archive', 'belfry']));
    expect(bosses.size).toBe(8);
    expect(shrines.size).toBeGreaterThanOrEqual(8);
  });
});
