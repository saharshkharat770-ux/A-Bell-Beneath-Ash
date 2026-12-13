import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  canTransitionLifecycle,
  clearDiagLogs,
  getDiagLogs,
  isPassiveLifecycleState,
  recordDiagLog,
  resolveFreeLifecycleState,
} from '../../src/player/PlayerStateMachine';
import { PRONUNCIATION_GUIDE, VOICE_LINES, VOICE_LINES_BY_ID, VOICE_PROFILES } from '../../src/audio/VoiceData';
import { buildNpcDialogue } from '../../src/dialogue/NarrativeData';
import { createNewSaveData } from '../../src/core/GameState';
import { createDefaultSettings } from '../../src/core/GameConfig';

describe('PlayerStateMachine & Voice System Integrity', () => {
  it('enforces valid passive overlay exit transitions without leaking active combat/run state', () => {
    expect(isPassiveLifecycleState('AtShrine')).toBe(true);
    expect(isPassiveLifecycleState('InDialogue')).toBe(true);
    expect(isPassiveLifecycleState('Paused')).toBe(true);
    expect(isPassiveLifecycleState('Running')).toBe(false);

    expect(canTransitionLifecycle('Running', 'AtShrine')).toBe(true);
    expect(canTransitionLifecycle('AtShrine', 'Idle')).toBe(true);
    expect(canTransitionLifecycle('AtShrine', 'Running')).toBe(false);
    expect(canTransitionLifecycle('InDialogue', 'Attacking')).toBe(false);
    expect(canTransitionLifecycle('Dead', 'Idle')).toBe(true);
    expect(canTransitionLifecycle('Dead', 'Running')).toBe(false);

    expect(resolveFreeLifecycleState(true, 0, 0)).toBe('Idle');
    expect(resolveFreeLifecycleState(true, 95, 0)).toBe('Walking');
    expect(resolveFreeLifecycleState(true, 160, 0)).toBe('Running');
    expect(resolveFreeLifecycleState(false, 0, -120)).toBe('Jumping');
    expect(resolveFreeLifecycleState(false, 0, 120)).toBe('Falling');

    clearDiagLogs();
    recordDiagLog('PLAYER', 'Running -> AtShrine');
    expect(getDiagLogs()).toEqual(['[PLAYER] Running -> AtShrine']);
  });

  it('provides unique voice profiles, non-empty scripts, pronunciation guide, and synced manifest JSON', () => {
    const requiredCharacters = [
      'mara',
      'iven',
      'orla',
      'nym',
      'ash_child',
      'elian',
      'registrar',
      'first_listener',
    ] as const;
    for (const cid of requiredCharacters) {
      expect(VOICE_PROFILES[cid]).toBeDefined();
      expect(VOICE_PROFILES[cid].register.length).toBeGreaterThan(4);
      expect(VOICE_PROFILES[cid].motif.baseHz).toBeGreaterThan(50);
    }

    expect(Object.keys(PRONUNCIATION_GUIDE).length).toBeGreaterThanOrEqual(8);
    expect(VOICE_LINES.length).toBeGreaterThanOrEqual(60);
    expect(VOICE_LINES_BY_ID.size).toBe(VOICE_LINES.length);

    const seenPaths = new Set<string>();
    for (const line of VOICE_LINES) {
      expect(line.text.trim().length).toBeGreaterThan(0);
      expect(line.audioPath.endsWith('.ogg')).toBe(true);
      expect(seenPaths.has(line.audioPath)).toBe(false);
      seenPaths.add(line.audioPath);
    }

    const manifestRaw = readFileSync(resolve(process.cwd(), 'public/assets/audio/voice_manifest.json'), 'utf8');
    const manifest = JSON.parse(manifestRaw) as { totalLines: number; lines: Array<{ id: string }> };
    expect(manifest.totalLines).toBe(VOICE_LINES.length);
    expect(manifest.lines.length).toBe(VOICE_LINES.length);
  });

  it('evolves NPC dialogue dynamically on revisits and quest/boss milestones', () => {
    const save = createNewSaveData();
    const firstIven = buildNpcDialogue('iven', save);
    expect(firstIven[0].id).toBe('iven_intro');

    const secondIven = buildNpcDialogue('iven', save);
    expect(secondIven[0].id).toBe('iven_revisit');

    save.defeatedBosses.push('ferryman');
    const postFerry = buildNpcDialogue('iven', save);
    expect(postFerry[0].id).toBe('iven_after_ferryman');

    save.collectedItems.push('q_iven_mold');
    const turnIn = buildNpcDialogue('iven', save);
    expect(turnIn[0].id).toBe('iven_mold_turnin');
  });

  it('exposes voice volume & independent subtitles in default settings', () => {
    const settings = createDefaultSettings();
    expect(settings.voiceVolume).toBeGreaterThan(0.5);
    expect(settings.subtitlesEnabled).toBe(true);
  });
});
