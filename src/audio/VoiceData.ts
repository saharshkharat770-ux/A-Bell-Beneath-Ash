import type { BossId, RegionId } from '../core/Types';

export type VoiceCharacterId =
  | 'mara'
  | 'iven'
  | 'orla'
  | 'nym'
  | 'ash_child'
  | 'elian'
  | 'registrar'
  | 'first_listener'
  | 'narrator';

export type VoiceCategory =
  | 'opening'
  | 'story'
  | 'npc'
  | 'memory'
  | 'region'
  | 'shrine'
  | 'combat'
  | 'boss'
  | 'ability'
  | 'secret'
  | 'ending';

export interface CharacterVoiceProfile {
  characterId: VoiceCharacterId;
  displayName: string;
  archetype: string;
  register: string;
  pacingWpm: number;
  timbre: string;
  emotionalBaseline: string;
  acousticProcessing: string;
  avoidNotes: string;
  /** Non-TTS Web Audio acoustic motif signature used gracefully while external recordings are pending. */
  motif: {
    baseHz: number;
    intervals: number[];
    waveform: OscillatorType;
    formantHz: number;
    harmonicMix: number;
    cadenceMs: number;
  };
}

export interface DialogueLine {
  id: string;
  characterId: VoiceCharacterId;
  speaker: string;
  region: RegionId | 'global';
  category: VoiceCategory;
  text: string;
  audioPath: string;
  emotion: string;
  actingDirection: string;
  animation?: string;
  duration: number;
  priority: number;
  subtitleEnabled: boolean;
  assetStatus: 'pending_voice_recording' | 'ready';
  audioReady: boolean;
}

export const PRONUNCIATION_GUIDE: Record<string, string> = {
  'Lorn Vale': 'LORN VAYL — mournful fall on Lorn, clear long A on Vale',
  'Mara Venn': 'MAH-rah VEN — calm trochee, crisp V',
  'Elian': 'ELL-ee-un — soft three syllables, emphasis on first syllable',
  'Iven': 'EYE-ven — gravelled long I, relaxed second syllable',
  'Orla': 'OR-lah — warm open vowel, grounded',
  'Nym': 'NIM — short clipped nasal, quiet stillness',
  'Wakeshard': 'WAYK-shard — crisp compound word, no slur between syllables',
  'Echo-Salt': 'EK-oh SAWLT — slight pause on hyphen, brittle inflection',
  'Bellwright': 'BELL-ryte — craftsperson weight, silent gh',
  'Cinderstep': 'SIN-der-step — crisp consonants, swift delivery',
  'Tidegrip': 'TYDE-grip — steady anchor weight',
  'Bellfall': 'BELL-fawl — heavy downward inflection',
};

export const VOICE_PROFILES: Record<VoiceCharacterId, CharacterVoiceProfile> = {
  mara: {
    characterId: 'mara',
    displayName: 'Mara Venn',
    archetype: 'Protagonist — Former Foundry Apprentice',
    register: 'Alto / Low Mezzo (Feminine, ~175–215 Hz)',
    pacingWpm: 122,
    timbre: 'Natural, slightly husked, restrained edge, grounded breath',
    emotionalBaseline: 'Guarded determination masking grief; softens around Elian echoes',
    acousticProcessing: 'Dry close mic, subtle body resonance, zero heavy cavern reverb',
    avoidNotes: 'Avoid theatrical fantasy melodrama or excessive combat shouting.',
    motif: { baseHz: 233.08, intervals: [1, 1.189, 1.498], waveform: 'triangle', formantHz: 780, harmonicMix: 0.35, cadenceMs: 95 },
  },
  iven: {
    characterId: 'iven',
    displayName: 'Iven, Retired Bellwright',
    archetype: 'Burdened Elder Craftsman',
    register: 'Weathered Baritone (Masculine, ~95–135 Hz)',
    pacingWpm: 105,
    timbre: 'Dry gravelled chest resonance, deliberate pauses, tired warmth',
    emotionalBaseline: 'Regretful, patient, dry irony; trembles faintly discussing the First Bell',
    acousticProcessing: 'Warm room presence + gentle brass workshop decay',
    avoidNotes: 'Avoid cartoon wizard croaking; keep weight human and penitent.',
    motif: { baseHz: 130.81, intervals: [1, 1.122, 1.498], waveform: 'triangle', formantHz: 460, harmonicMix: 0.55, cadenceMs: 130 },
  },
  orla: {
    characterId: 'orla',
    displayName: 'Orla, The Boatwright',
    archetype: 'Harbor Tender Mourning Maren',
    register: 'Warm Contralto / Mezzo (Feminine, ~160–205 Hz)',
    pacingWpm: 128,
    timbre: 'Practical, clear salt-wind roughness, controlled cracks during grief',
    emotionalBaseline: 'Exhausted practicality giving way to tender shock when Maren returns to memory',
    acousticProcessing: 'Natural timber shelter acoustics',
    avoidNotes: 'Never over-sob; keep sorrow stubborn and believable.',
    motif: { baseHz: 196.0, intervals: [1, 1.189, 1.335], waveform: 'sine', formantHz: 620, harmonicMix: 0.42, cadenceMs: 110 },
  },
  nym: {
    characterId: 'nym',
    displayName: 'Nym, Blind Cartographer',
    archetype: 'Perceptive Listener of Hidden Architecture',
    register: 'Composed Mezzo (Androgynous/Feminine, ~180–230 Hz)',
    pacingWpm: 112,
    timbre: 'Silken, quiet, razor-precise consonants, uncanny rhythmic poise',
    emotionalBaseline: 'Serene, analytical, faintly unsettling stillness',
    acousticProcessing: 'Close intimate clarity with crisp stone flutter',
    avoidNotes: 'No breathless spookiness; sound intensely observant.',
    motif: { baseHz: 329.63, intervals: [1, 1.059, 1.498, 1.782], waveform: 'sine', formantHz: 1180, harmonicMix: 0.25, cadenceMs: 85 },
  },
  ash_child: {
    characterId: 'ash_child',
    displayName: 'The Ash Child',
    archetype: 'Liminal Youth Tied to Elian’s Echo',
    register: 'Delicate Youth / Boy-Soprano (Unstrained ~245–305 Hz)',
    pacingWpm: 108,
    timbre: 'Soft, fragile clarity, earnest cadence punctuated by unexpected silences',
    emotionalBaseline: 'Quietly curious and faintly ancient beneath youthful poise',
    acousticProcessing: 'Gentle translucent shimmer at tail of phrases',
    avoidNotes: 'Never shrill or cartoony; maintain stillness.',
    motif: { baseHz: 392.0, intervals: [1, 1.26, 1.5], waveform: 'sine', formantHz: 1320, harmonicMix: 0.28, cadenceMs: 115 },
  },
  elian: {
    characterId: 'elian',
    displayName: 'Elian Venn',
    archetype: 'Mara’s Lost Sister Within the Archive & Lantern',
    register: 'Gentle Lyric Mezzo (Feminine, ~195–245 Hz)',
    pacingWpm: 116,
    timbre: 'Intimate, warm, tender clarity even through subtle Echo-Salt fragmentation',
    emotionalBaseline: 'Loving reassurance and quiet sorrow; clear in final realizations',
    acousticProcessing: '18% high-pass wet glass hall reverb — always 100% intelligible',
    avoidNotes: 'Never drown words in harsh ghost flange.',
    motif: { baseHz: 293.66, intervals: [1, 1.189, 1.5, 2.0], waveform: 'sine', formantHz: 960, harmonicMix: 0.45, cadenceMs: 120 },
  },
  registrar: {
    characterId: 'registrar',
    displayName: 'The Registrar',
    archetype: 'Head Keeper of the Bell-Vaults',
    register: 'Deep Ceremonial Bass-Baritone (Masculine, ~78–112 Hz)',
    pacingWpm: 98,
    timbre: 'Impeccable articulation, liturgical calm, cold bronze under-resonance',
    emotionalBaseline: 'Serene paternal certainty — terrifying because he believes cruelty is mercy',
    acousticProcessing: 'Sanctum stone tail + faint harmonic sub-octave below 110 Hz',
    avoidNotes: 'Avoid cartoonish screaming villain; whisper-level authority commands the room.',
    motif: { baseHz: 98.0, intervals: [1, 1.059, 1.414, 1.498], waveform: 'sawtooth', formantHz: 340, harmonicMix: 0.65, cadenceMs: 150 },
  },
  first_listener: {
    characterId: 'first_listener',
    displayName: 'The First Listener',
    archetype: 'Composite Core of a Thousand Stored Voices',
    register: 'Layered Choral Dyad (Unison Soprano + Sub-Baritone + Bell Overtone)',
    pacingWpm: 94,
    timbre: 'Harmonic unison voices phased ~12ms apart around a pure bronze bell center',
    emotionalBaseline: 'Vast, mournful, overwhelmed by too many unforgotten lives',
    acousticProcessing: 'Three aligned takes (calm dry lead + whisper octave + deep chordal swell)',
    avoidNotes: 'Keep primary lead dry and central so subtitles & speech stay 100% clear.',
    motif: { baseHz: 146.83, intervals: [1, 1.189, 1.498, 1.888, 2.0], waveform: 'triangle', formantHz: 680, harmonicMix: 0.8, cadenceMs: 140 },
  },
  narrator: {
    characterId: 'narrator',
    displayName: 'Inscribed Record',
    archetype: 'Diegetic Text & Stone Plates',
    register: 'Neutral Whispered Chime / Close Stone Read',
    pacingWpm: 118,
    timbre: 'Crisp documentary stillness',
    emotionalBaseline: 'Observational',
    acousticProcessing: 'Clean dry room',
    avoidNotes: 'Do not dramatize.',
    motif: { baseHz: 220.0, intervals: [1, 1.498], waveform: 'sine', formantHz: 800, harmonicMix: 0.2, cadenceMs: 90 },
  },
};

function makeLine(
  id: string,
  characterId: VoiceCharacterId,
  speaker: string,
  region: RegionId | 'global',
  category: VoiceCategory,
  text: string,
  emotion: string,
  actingDirection: string,
  opts?: { animation?: string; duration?: number; priority?: number }
): DialogueLine {
  const words = Math.max(3, text.trim().split(/\s+/).length);
  const wpm = VOICE_PROFILES[characterId].pacingWpm;
  const estDuration = Math.max(1.6, Math.min(9.5, Number(((words / wpm) * 60 + 0.65).toFixed(2))));
  return {
    id,
    characterId,
    speaker,
    region,
    category,
    text,
    audioPath: `assets/audio/voices/${characterId}/${id}.ogg`,
    emotion,
    actingDirection,
    animation: opts?.animation,
    duration: opts?.duration ?? estDuration,
    priority: opts?.priority ?? (category === 'combat' ? 2 : category === 'shrine' || category === 'region' ? 4 : 8),
    subtitleEnabled: true,
    assetStatus: 'pending_voice_recording',
    audioReady: false,
  };
}

export const VOICE_LINES: DialogueLine[] = [
  // ================= OPENING PROLOGUE — THE LAST TOLL =================
  makeLine('open_toll_hear_me', 'elian', 'THE LANTERN', 'quay', 'opening', '“Can you still hear me?”', 'faint_plea', 'Soft distant feminine murmur emerging from rain-streaked glass.', { duration: 2.2, priority: 10 }),
  makeLine('open_01_lantern', 'narrator', 'THE LANTERN', 'quay', 'opening', '“The bell has forgotten its master.”', 'ominous', 'Quiet cold whisper inside resonant glass.', { duration: 2.6, priority: 10 }),
  makeLine('open_toll_elian_q', 'mara', 'MARA VENN', 'quay', 'opening', '“Elian?”', 'disbelief_whisper', 'Barely voiced exhale, throat tightening against cold rain.', { duration: 1.8, priority: 10 }),
  makeLine('open_03_ledger', 'narrator', 'THE LEDGER', 'quay', 'opening', 'One half-erased name remains legible in the mud: ELIAN.', 'somber', 'Clear, unhurried, cold parchment stillness.', { duration: 2.8, priority: 10 }),
  makeLine('open_toll_remember', 'mara', 'MARA VENN', 'quay', 'opening', '“I remember you.”', 'hushed_vow', 'Restrained, steady whisper anchoring her resolve.', { duration: 2.2, priority: 10 }),
  makeLine('open_02_mara', 'mara', 'MARA VENN', 'quay', 'opening', 'Rain drums against the drowned quay. Beneath my coat, Wakeshard hums beside an old foundry ledger.', 'guarded_resolve', 'Measured, husky exhale; observant stillness.', { priority: 10 }),
  makeLine('open_04_mara', 'mara', 'MARA VENN', 'quay', 'opening', 'Nobody in Lorn Vale remembers my sister. I will carry her echo back to the Hollow Belfry.', 'quiet_vow', 'Softly lowered chin; unshakeable resolve.', { priority: 10 }),

  // ================= REGIONAL & STORY CINEMATICS =================
  makeLine('cin_first_whisper_01', 'mara', 'MARA VENN', 'quay', 'memory', 'Salt eats the iron posts clean... yet my lantern remembers a voice I nearly lost.', 'haunted_resolve', 'Quiet aside looking toward wet harbor timber.', { duration: 3.1, priority: 9 }),
  makeLine('cin_empty_house_01', 'mara', 'MARA VENN', 'quay', 'story', 'Plates laid for four on an unlit table. Someone kept setting them long after the names vanished.', 'sorrowful', 'Low, steady observation without melodrama.', { duration: 3.4, priority: 9 }),
  makeLine('cin_drowned_proc_01', 'mara', 'MARA VENN', 'quay', 'memory', 'Shades walking toward the lock in single file... Marching to a toll only glass can hold.', 'eerie_awe', 'Softly hushed breath against breakwater mist.', { duration: 3.4, priority: 9 }),
  makeLine('cin_furnace_door_01', 'mara', 'MARA VENN', 'cinder', 'memory', 'Twelve blast arches—still breathing embers beneath cold slag. That foundry never retired.', 'tense', 'Dry steel tone.', { duration: 3.1, priority: 9 }),
  makeLine('cin_old_mechanism_01', 'iven', 'IVEN (ECHO)', 'cinder', 'memory', 'We cast bronze to hold winter warmth... before the Keepers inverted the clapper for harvest.', 'regretful', 'Distant foundry hammer rhythm under low confession.', { duration: 3.5, priority: 9 }),
  makeLine('cin_white_trees_01', 'mara', 'MARA VENN', 'orchard', 'memory', 'Orchard blossoms turned to kiln salt... Nothing decays when no one remembers how to mourn.', 'quiet_dread', 'Slow measured breath.', { duration: 3.3, priority: 9 }),
  makeLine('cin_names_beneath_01', 'ash_child', 'THE ASH CHILD', 'orchard', 'memory', 'Every stone in this glade once held a surname. Listen carefully—their roots still hum.', 'delicate_uncanny', 'Light still whisper over dry leaves.', { duration: 3.2, priority: 9 }),
  makeLine('cin_beneath_water_01', 'mara', 'MARA VENN', 'archive', 'memory', 'Beneath the tide-wall... libraries of brine and glass instead of gravestones.', 'bitter_awe', 'Tight quiet anger kept under control.', { duration: 3.2, priority: 9 }),
  makeLine('cin_memory_chambers_01', 'mara', 'MARA VENN', 'archive', 'memory', 'Whole neighborhoods bottled row by row... They called erasure mercy.', 'shaken_resolve', 'Low clarity, suppressed tremor.', { duration: 3.2, priority: 9 }),
  makeLine('cin_silent_kingdom_01', 'mara', 'MARA VENN', 'belfry', 'memory', 'All Lorn Vale lies silent beneath the rain. Only the First Bell keeps breathing up here.', 'awe_resolve', 'Soft steady inhale before final ascent.', { duration: 3.3, priority: 9 }),
  makeLine('cin_keepers_record_01', 'registrar', 'THE REGISTRAR', 'belfry', 'memory', 'Every ledger ends with a debt, Mara Venn. Yours was signed the night you carried Elian up these stairs.', 'ceremonial_chill', 'Calm, unhurried baritone floating from upper archive stone.', { duration: 3.8, priority: 10 }),
  makeLine('cin_first_bell_opens_01', 'elian', 'ELIAN VENN', 'belfry', 'memory', 'The crown clasps are loosening, Mara! Hear how many voices answer beneath the bronze!', 'urgent_warmth', 'Clear glowing resonance.', { duration: 3.2, priority: 10 }),
  makeLine('end_severance_elian', 'elian', 'ELIAN VENN', 'belfry', 'ending', '“You don’t have to keep me here anymore.”', 'tender_goodbye', 'Warm gentle smile heard through sunlight and settling ash.', { duration: 3.1, priority: 10 }),

  // ================= MARA: REGION ENTRIES & CONTEXT =================
  makeLine('mara_reg_quay', 'mara', 'MARA VENN', 'quay', 'region', 'Salt rot and blank doorframes. They scrubbed their own dead off the harbor posts.', 'observant', 'Quiet disgust veiled behind calm breathing.'),
  makeLine('mara_reg_cinder', 'mara', 'MARA VENN', 'cinder', 'region', 'Ash still settles from the old chimneys... The kilns never truly cooled.', 'tense', 'Low breath, foundry familiarity tinged with dread.'),
  makeLine('mara_reg_orchard', 'mara', 'MARA VENN', 'orchard', 'region', 'Petals carved in stone ash. Silence sits heavier here than the surf.', 'haunted', 'Hushed awe, slowed cadence.'),
  makeLine('mara_reg_archive', 'mara', 'MARA VENN', 'archive', 'region', 'Glass cases below the tide-line... Someone catalogued an entire kingdom’s grief.', 'bitter_wonder', 'Soft edge, sharp inhale on catalogued.'),
  makeLine('mara_reg_belfry', 'mara', 'MARA VENN', 'belfry', 'region', 'The First Bell hangs above us. Hold fast, Elian—just a little farther.', 'vulnerable_resolve', 'Intimate, nearly a murmur to the lantern.'),
  makeLine('mara_reg_revisit', 'mara', 'MARA VENN', 'quay', 'region', 'Familiar stones, quieter now than before.', 'reflective', 'Brief understated exhale.'),

  // ================= MARA: SHRINE VARIATIONS =================
  makeLine('mara_shrine_01', 'mara', 'MARA VENN', 'global', 'shrine', 'Amber oil stills the tremble in my wrist. Rest a breath.', 'weary_calm', 'Grounded, knees bent beside bronze flame.', { animation: 'mara_shrine' }),
  makeLine('mara_shrine_02', 'mara', 'MARA VENN', 'global', 'shrine', 'Even the drowned dark leaves these lanterns unbroken.', 'quiet_gratitude', 'Softened tone, brief pause on unbroken.', { animation: 'mara_shrine' }),
  makeLine('mara_shrine_03', 'mara', 'MARA VENN', 'global', 'shrine', 'Wakeshard cools against the hearth. Still intact.', 'steady', 'Focused check of weapon and flame.', { animation: 'mara_shrine' }),

  // ================= MARA: ABILITIES & MEMORIES =================
  makeLine('mara_ab_cinderstep', 'mara', 'MARA VENN', 'quay', 'ability', 'Ember sparks answer the stride now. No chasm on this coast can bar the foundry road.', 'awakening', 'Controlled confidence.', { priority: 7 }),
  makeLine('mara_ab_tidegrip', 'mara', 'MARA VENN', 'cinder', 'ability', 'A rigger’s hook balanced for vertical shafts. I remember how the smelters climbed.', 'recollection', 'Crisp, practical recognition.', { priority: 7 }),
  makeLine('mara_ab_echosight', 'mara', 'MARA VENN', 'orchard', 'ability', 'What the Bell erased still leaves weight in the air... Now I can see the scaffolding.', 'awed', 'Quiet intensity.', { priority: 7 }),
  makeLine('mara_ab_bellfall', 'mara', 'MARA VENN', 'archive', 'ability', 'Full anvil weight behind a downward strike. Sealed floors won’t hold me out.', 'determined', 'Low and decisive.', { priority: 7 }),
  makeLine('mara_mem_ribbon', 'mara', 'MARA VENN', 'quay', 'memory', 'Elian’s wool ribbon... She tied it around my wrist so the fog wouldn’t lose me.', 'vulnerable', 'Voice softens; subtle catch before sister’s memory.', { priority: 7 }),
  makeLine('mara_mem_chime', 'mara', 'MARA VENN', 'cinder', 'memory', 'Two tuning forks struck in unison. That was us before the Keepers touched the casting.', 'bittersweet', 'Quiet warmth held under restraint.', { priority: 7 }),
  makeLine('mara_mem_petal', 'mara', 'MARA VENN', 'orchard', 'memory', 'White orchard dust in her hair... Wait—this wasn’t just Elian’s grave.', 'disturbed', 'Sharp intake of breath, realizing partial truth.', { priority: 7 }),
  makeLine('mara_mem_final', 'mara', 'MARA VENN', 'archive', 'memory', 'My own seal on the bell-crown ledger... I was the one who placed her inside.', 'shaken', 'Trembling whisper held barely together.', { priority: 9 }),
  makeLine('mara_secret_reveal', 'mara', 'MARA VENN', 'global', 'secret', 'A false seam beneath the mortar. Someone built this chamber to hide from the toll.', 'sharp_observant', 'Controlled, quiet discovery.', { priority: 6 }),

  // ================= MARA: COMBAT BARKS (LOW FREQUENCY / COOLDOWN) =================
  makeLine('mara_cbt_hurt_01', 'mara', 'MARA VENN', 'global', 'combat', 'Tch—stand your ground.', 'grit', 'Sharp suppressed hiss through clenched teeth.', { duration: 1.5, priority: 2 }),
  makeLine('mara_cbt_hurt_02', 'mara', 'MARA VENN', 'global', 'combat', 'Not enough to break the cast.', 'defiant', 'Low clipped breath.', { duration: 1.7, priority: 2 }),
  makeLine('mara_cbt_low_hp', 'mara', 'MARA VENN', 'global', 'combat', 'Lantern’s guttering... steady now, don’t falter.', 'strained_calm', 'Ragged breath forced back to rhythm.', { duration: 2.3, priority: 5 }),
  makeLine('mara_cbt_parry_01', 'mara', 'MARA VENN', 'global', 'combat', 'Caught on the chime.', 'precise', 'Cool, razor-sharp focus.', { duration: 1.5, priority: 3 }),
  makeLine('mara_cbt_parry_02', 'mara', 'MARA VENN', 'global', 'combat', 'Bronze meets bronze!', 'fierce_controlled', 'Short incisive accent.', { duration: 1.5, priority: 3 }),
  makeLine('mara_cbt_victory', 'mara', 'MARA VENN', 'global', 'combat', 'Silent at last. Rest your weight.', 'exhale', 'Slow release after boss battle.', { duration: 2.2, priority: 6 }),

  // ================= IVEN — RETIRED BELLWRIGHT =================
  makeLine('iven_intro_01', 'iven', 'IVEN, RETIRED BELLWRIGHT', 'quay', 'npc', 'That broken blade in your hand... Wakeshard! I hammered its bronze thirty winters ago.', 'stunned_gruff', 'Rough elder rumble softening into haunted recognition.', { animation: 'iven_talk', priority: 9 }),
  makeLine('iven_intro_02', 'iven', 'IVEN, RETIRED BELLWRIGHT', 'quay', 'npc', 'Everyone else on this quay stares at blank ledger pages, yet you still speak Elian’s name. Search the Cinderworks workshop if you seek how the First Bell was cast.', 'secretive_warning', 'Lowers voice conspiratorially, pausing on First Bell.', { animation: 'iven_talk', priority: 9 }),
  makeLine('iven_revisit_01', 'iven', 'IVEN, RETIRED BELLWRIGHT', 'quay', 'npc', 'Hmph. Still breathing, and still carrying cold bronze toward the kilns. Try not to crack yourself in two before the Foundry.', 'dry_irony', 'Short sardonic sigh masked as gruff concern.', { animation: 'iven_react', priority: 8 }),
  makeLine('iven_after_ferryman', 'iven', 'IVEN, RETIRED BELLWRIGHT', 'quay', 'npc', 'So the Drowned Ferryman has crossed his own lock at last. He guarded the Cinderworks stairs lest another apprentice ask what burned inside the mold.', 'solemn', 'Measured weight; guilt hangs under words.', { animation: 'iven_talk', priority: 9 }),
  makeLine('iven_mold_01', 'iven', 'IVEN, RETIRED BELLWRIGHT', 'quay', 'npc', 'By the cold kiln... you found my apprentice mold in the Cinderworks! Those grooves were tuned for memory, not harvest.', 'reawakened_grief', 'Hands tremble slightly on staff; genuine awe.', { animation: 'iven_talk', priority: 9 }),
  makeLine('iven_mold_02', 'iven', 'IVEN, RETIRED BELLWRIGHT', 'quay', 'npc', 'Listen carefully, Mara: the Keepers inverted the First Bell’s clapper. My true ledger was locked inside the Sunken Archive—bring it back, and I will teach you the Counter-Melody.', 'urgent_confession', 'Steady, grave conviction.', { animation: 'iven_talk', priority: 9 }),
  makeLine('iven_ledger_01', 'iven', 'IVEN, RETIRED BELLWRIGHT', 'quay', 'npc', 'My handwriting... and Elian’s name, written beside your own on the night of the final cast.', 'broken_whisper', 'Deep sigh; old sorrow surfaces clearly.', { animation: 'iven_talk', priority: 9 }),
  makeLine('iven_ledger_02', 'iven', 'IVEN, RETIRED BELLWRIGHT', 'quay', 'npc', 'Remember this when you reach the First Bell: in the Echo Cistern lies our original harmonic score—the Counter-Melody. Play it with Elian’s memories whole, and the dead need neither burn nor be forgotten.', 'passionate_resolve', 'Quiet authority ringing beneath aged texture.', { animation: 'iven_talk', priority: 9 }),
  makeLine('iven_done_01', 'iven', 'IVEN, RETIRED BELLWRIGHT', 'quay', 'npc', 'The First Bell was cast for mourning, never hoarding. Take my Counter-Melody truth to the Hollow Belfry.', 'blessing', 'Steady, warm elder farewell.', { animation: 'iven_talk', priority: 8 }),

  // ================= ORLA — THE BOATWRIGHT =================
  makeLine('orla_intro_01', 'orla', 'ORLA, THE BOATWRIGHT', 'quay', 'npc', 'Every morning I build a second bunk in my cabin and cannot remember who sleeps in it.', 'tired_ache', 'Matter-of-fact yet hollow beneath.', { animation: 'orla_talk', priority: 9 }),
  makeLine('orla_intro_02', 'orla', 'ORLA, THE BOATWRIGHT', 'quay', 'npc', 'Folks whispered some drowned cottages beyond the Pale Orchard held keepsakes spared from the toll. If you brave those trees, bring word of who I lost.', 'quiet_plea', 'Strained hope hidden inside harbor pragmatism.', { animation: 'orla_talk', priority: 9 }),
  makeLine('orla_revisit_01', 'orla', 'ORLA, THE BOATWRIGHT', 'quay', 'npc', 'I re-tarred the skiff seams twice today just to keep my hands busy. The fog doesn’t seem so thick when the lantern shrines burn near.', 'weary_warmth', 'Natural conversational breath.', { animation: 'orla_react', priority: 8 }),
  makeLine('orla_after_widow', 'orla', 'ORLA, THE BOATWRIGHT', 'quay', 'npc', 'The Brass Widow’s smoke finally cleared from the ridge. Strange... I almost heard a child laughing near the Breakwater when the ash settled.', 'wondering', 'Head tilts slightly toward harbor horizon.', { animation: 'orla_talk', priority: 8 }),
  makeLine('orla_locket_01', 'orla', 'ORLA, THE BOATWRIGHT', 'quay', 'npc', 'A braided lock... Wait—my chest aches when I look at this brass clasp. Maren. Her name was Maren!', 'shocked_recognition', 'Sharp intake of air; honest emotional crack on Maren.', { animation: 'orla_talk', priority: 10 }),
  makeLine('orla_locket_02', 'orla', 'ORLA, THE BOATWRIGHT', 'quay', 'npc', 'The bell took her face from my sleep, yet this locket kept a grain of Echo-Salt intact. Take my blessing and this harbor purse, Mara.', 'grateful_tears', 'Warm, unsteady yet composed gratitude.', { animation: 'orla_talk', priority: 9 }),
  makeLine('orla_done_01', 'orla', 'ORLA, THE BOATWRIGHT', 'quay', 'npc', 'Maren loved watching the harbor tide go out at dusk. Thank you for giving me back my grief—it hurts, yet it means I lived.', 'peaceful_sorrow', 'Clear gentle resolution.', { animation: 'orla_talk', priority: 8 }),

  // ================= NYM — THE BLIND CARTOGRAPHER =================
  makeLine('nym_intro_01', 'nym', 'NYM, BLIND CARTOGRAPHER', 'quay', 'npc', 'Sight is the first thing the Keepers’ fog deceives. Feel the stone—every bell-arch hides a sister passage.', 'poised_mystery', 'Smooth, precise, calm stillness.', { animation: 'nym_talk', priority: 9 }),
  makeLine('nym_intro_02', 'nym', 'NYM, BLIND CARTOGRAPHER', 'quay', 'npc', 'Bring me the Silent Cloister’s relief chart and the Archive’s resonant ink, and I will chart every secret chamber on your map.', 'measured', 'Even emphasis across both objects.', { animation: 'nym_talk', priority: 9 }),
  makeLine('nym_revisit_01', 'nym', 'NYM, BLIND CARTOGRAPHER', 'quay', 'npc', 'Your footsteps carry dry ash now. Every bell you quiet changes how Lorn Vale hums beneath our boots.', 'perceptive', 'Head slightly tilted, listening rhythm.', { animation: 'nym_react', priority: 8 }),
  makeLine('nym_complete_01', 'nym', 'NYM, BLIND CARTOGRAPHER', 'archive', 'npc', 'The raised parchment grooves and resonant Archive ink—both in my hands at last!', 'quiet_delight', 'Subtle crystalline brightness in controlled tone.', { animation: 'nym_talk', priority: 9 }),
  makeLine('nym_complete_02', 'nym', 'NYM, BLIND CARTOGRAPHER', 'archive', 'npc', 'Look at your map, Mara. Every sealed crypt, cistern, and memory passage beneath Lorn Vale now burns clear.', 'revelatory', 'Deliberate cadence.', { animation: 'nym_talk', priority: 9 }),
  makeLine('nym_done_01', 'nym', 'NYM, BLIND CARTOGRAPHER', 'archive', 'npc', 'All blind paths are yours now. Walk carefully beneath the Archive cistern—an unnamed singer guards the oldest bell-score there.', 'prophetic_calm', 'Cool hushed warning.', { animation: 'nym_talk', priority: 8 }),

  // ================= THE ASH CHILD & ELIAN ECHO =================
  makeLine('ash_orchard_01', 'ash_child', 'THE ASH CHILD', 'orchard', 'npc', 'Your lantern sounds like rain on bronze. Inside that glass burns the sliver of a voice that refused to fade.', 'delicate_curious', 'Quiet light breath, small pause before sliver.', { animation: 'ash_child_talk', priority: 9 }),
  makeLine('ash_orchard_02', 'ash_child', 'THE ASH CHILD', 'orchard', 'npc', 'Climb down beneath the Sunken Archive, Mara Venn. Look at the forgotten portraits before you judge the Registrar.', 'unsettling_calm', 'Intimate, unhurried warning.', { animation: 'ash_child_talk', priority: 9 }),
  makeLine('ash_orchard_revisit', 'ash_child', 'THE ASH CHILD', 'orchard', 'npc', 'Stone fruit does not rot, Mara. That is the only promise the First Bell knew how to keep.', 'ambiguous', 'Small contemplative stillness.', { animation: 'ash_child_react', priority: 8 }),
  makeLine('ash_archive_01', 'ash_child', 'THE ASH CHILD', 'archive', 'npc', 'You remember now, don’t you, sister? You did not merely survive the final ringing.', 'knowing_gentle', 'Youthful mask thins into Elian’s tender cadence.', { animation: 'ash_child_talk', priority: 10 }),
  makeLine('ash_archive_02', 'elian', 'ELIAN (THROUGH THE ECHO)', 'archive', 'npc', 'When I grew cold, you placed my breath inside the First Bell’s crown so death could not take me. The Registrar sealed the door behind you—and named grief a sickness to cure.', 'loving_revelation', 'Warm, intimate, delicately resonant clarity.', { animation: 'ash_child_talk', priority: 10 }),
  makeLine('elian_resonance_01', 'elian', 'ELIAN VENN', 'belfry', 'memory', 'Mara... don’t carry my winter on your shoulders anymore. Strike true.', 'tender_release', 'Soft close murmur, pure warmth.', { priority: 9 }),

  // ================= BOSSES & ANTAGONISTS =================
  makeLine('boss_ferryman_intro', 'narrator', 'THE DROWNED FERRYMAN', 'quay', 'boss', 'No fare escapes the breakwater bell.', 'hollow_dread', 'Resonant low metallic murmur.', { priority: 8 }),
  makeLine('boss_widow_intro', 'narrator', 'THE BRASS WIDOW', 'cinder', 'boss', 'Forged in ash, wedded to silent slag.', 'smoldering_weight', 'Harsh furnace hiss under bronze strike.', { priority: 8 }),
  makeLine('boss_shepherd_intro', 'narrator', 'THE THORN SHEPHERD', 'orchard', 'boss', 'All wild grief shall kneel beneath pale bark.', 'austere', 'Dry creaking cadence.', { priority: 8 }),
  makeLine('boss_penitent_intro', 'narrator', 'THE HOLLOW PENITENT', 'orchard', 'boss', 'Seven bells cracked; one vow left standing.', 'penitent', 'Flat heavy resonance.', { priority: 8 }),
  makeLine('boss_archivist_intro', 'narrator', 'THE PALE ARCHIVIST', 'archive', 'boss', 'Every stolen whisper remains neatly indexed.', 'cold_order', 'Whispered parchment rustle beneath glass note.', { priority: 8 }),
  makeLine('boss_chorister_intro', 'elian', 'THE UNNAMED CHORISTER', 'archive', 'boss', 'Listen closely... the Counter-Melody refuses the cage.', 'spectral_lyric', 'Distant harmonic hum echoing across cistern stone.', { priority: 8 }),
  makeLine('boss_registrar_intro', 'registrar', 'THE REGISTRAR', 'belfry', 'boss', 'I spared Lorn Vale from its own mourning, Mara Venn. Lay down Wakeshard, and spare yourself.', 'ceremonial_menace', 'Deep calm baritone, measured authority, slight sub-resonance.', { priority: 10 }),
  makeLine('boss_registrar_phase2', 'registrar', 'THE REGISTRAR', 'belfry', 'boss', 'Grief is corrosion. Let silence catalog what love could not keep!', 'cold_conviction', 'Stronger projection, unshaken composure.', { priority: 10 }),
  makeLine('boss_registrar_defeat', 'registrar', 'THE REGISTRAR', 'belfry', 'boss', 'Then judge the toll yourself beneath the crown... apprentice.', 'failing_dignity', 'Exhaled resignation; brass poise cracks faintly.', { priority: 10 }),
  makeLine('boss_listener_intro', 'first_listener', 'THE FIRST LISTENER', 'belfry', 'boss', 'A thousand forgotten prayers hammer at one bronze wall... Strike us, and awaken Lorn Vale.', 'chorale_anguish', 'Harmonized layered chordal whisper and deep bell tone.', { priority: 10 }),
  makeLine('boss_listener_phase2', 'first_listener', 'THE FIRST LISTENER', 'belfry', 'boss', 'Wait—we remember our names! Do not silence the choir—unbind it!', 'multitude_surge', 'Urgent swelling harmony still crystal clear.', { priority: 10 }),

  // ================= ENDINGS =================
  makeLine('end_severance', 'mara', 'MARA VENN', 'belfry', 'ending', 'Rest now, Elian. Let dawn burn clean across the quay—sorrow belongs to the living.', 'bittersweet_strength', 'Clear, trembling warmth giving way to dawn calm.', { priority: 10 }),
  makeLine('end_refrain', 'elian', 'ELIAN VENN', 'belfry', 'ending', 'The bell rings softly over Lorn Vale... Wait—Mara? Whose footsteps are walking up the pier without a name?', 'loving_loss', 'Warm questioning echo drifting over gentle surf.', { priority: 10 }),
  makeLine('end_unstruck', 'elian', 'ELIAN & MARA', 'belfry', 'ending', 'Neither broken in anger, nor chained by grief. The hour is free—and the tide carries us home.', 'serene_redemption', 'Warm natural duet fading cleanly with dawn bell overtones.', { priority: 10 }),
];

export const VOICE_LINES_BY_ID: ReadonlyMap<string, DialogueLine> = new Map(VOICE_LINES.map((l) => [l.id, l]));

export const BOSS_INTRO_VOICE_ID: Partial<Record<BossId, string>> = {
  ferryman: 'boss_ferryman_intro',
  brass_widow: 'boss_widow_intro',
  thorn_shepherd: 'boss_shepherd_intro',
  hollow_penitent: 'boss_penitent_intro',
  pale_archivist: 'boss_archivist_intro',
  unnamed_chorister: 'boss_chorister_intro',
  registrar: 'boss_registrar_intro',
  first_listener: 'boss_listener_intro',
};
