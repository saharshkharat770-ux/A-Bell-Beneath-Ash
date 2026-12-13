# AUDIO & VOICE ACTING GUIDE — A Bell Beneath Ash

## 1. Architecture Overview
**A Bell Beneath Ash** pairs an original real-time Web Audio DSP synthesis engine ([SoundEngine.ts](file:///d:/Files/a-bell-beneath-ash/src/audio/SoundEngine.ts)) with a structured, progressively loaded dialogue voice playback manager ([VoiceManager.ts](file:///d:/Files/a-bell-beneath-ash/src/audio/VoiceManager.ts)) and a machine-readable acting script manifest ([VoiceData.ts](file:///d:/Files/a-bell-beneath-ash/src/audio/VoiceData.ts) → `public/assets/audio/voice_manifest.json`).

### Audio Mixing Buses
- **Master Bus** (`masterGain`): Scaled by `settings.masterVolume`, immediately forced to `0` on `settings.muted`, CrazyGames `platformMute` (`SDK.game.settings.muteAudio`), ad breaks (`externalPaused`), or hidden browser tabs (`visibilitychange`).
- **Music Bus** (`musicGain`): Regional dark-fantasy bell/string synthesis + ambient harbor rain loop, automatically ducked to ~58% whenever dialogue voice audio is playing (`setMusicDuck(true)`).
- **SFX Bus** (`sfxGain`): Crisp combat slashes, Wakeshard parries, landings, and **animation-synchronized creature & boss vocalizations**, using a reusable shared noise `AudioBuffer` to eliminate per-footstep garbage collection spikes.
- **Voice Bus** (`voiceGain`): Independent dialogue volume slider (`settings.voiceVolume`), completely decoupled from **Subtitles & Captions** (`settings.subtitlesEnabled`) so captions stay visible even at `0%` voice volume.

---

## 2. Production Status & Licensing Honesty Policy
- **Procedural Soundtrack, SFX, Enemy & Boss Vocalizations, and Character Formant Signature Cues**: **100% original and active** in Web Audio DSP right now (zero third-party recordings, zero browser TTS).
- **Pre-Recorded / Commercial AI Human Voice Files (`public/assets/audio/voices/**/*.ogg`)**: **Pending Production (`assetStatus: "pending_voice_recording"`, `audioReady: false`)**. Because this workspace has no voice recording booth or commercial generative-TTS API key configured, zero fake silent `.ogg` files or robotic `window.speechSynthesis` fallbacks are shipped in production builds.
- When licensed `.ogg` recordings matching `public/assets/audio/voice_manifest.json` are placed into `public/assets/audio/voices/<characterId>/<lineId>.ogg` and flipped to `audioReady: true`, `VoiceManager` automatically fetches, decodes, progressively caches (max `24` buffers via LRU eviction on region transitions), and plays them through `voiceGain` in sync with subtitles and NPC/protagonist animations. Until then, `VoiceManager` gracefully suppresses 404 fetches and plays each character’s bespoke non-TTS Web Audio acoustic formant motif alongside synchronized subtitles.

---

## 3. Character Voice Direction & Profiles

| Character | Register & Texture | Pacing | Emotional Arc & Direction | Acoustic Signature |
|---|---|---|---|---|
| **Mara Venn** (`mara`) | Mature feminine Alto / Low Mezzo (~175–215 Hz), slight husky edge | 122 WPM | Guarded determination hiding grief; softens near Elian echoes; restrained combat barks with long cooldowns | Dry close studio mic; steel-triangle bell motif |
| **Iven** (`iven`) | Weathered elder Baritone (~95–135 Hz), chest gravel | 105 WPM | Regretful, dryly ironic mentor carrying foundry secrets; pauses before naming the First Bell | Warm bronze workshop room |
| **Orla** (`orla`) | Adult feminine Contralto / Mezzo (~160–205 Hz) | 128 WPM | Practical, salt-weathered fatigue; believable unmelodramatic break when remembering Maren | Timber harbor shelter |
| **Nym** (`nym`) | Calm composed Mezzo (~180–230 Hz), crisp consonants | 112 WPM | Serene, analytical stillness with unusual listening rhythm | Close intimate dry reflection |
| **The Ash Child** (`ash_child`) | Youthful Boy-Soprano (~245–305 Hz), delicate | 108 WPM | Quiet curiosity punctuated by unnatural pauses; links subtley to Elian | Soft translucent glass tail |
| **Elian Venn** (`elian`) | Warm Lyric Mezzo (~195–245 Hz) | 116 WPM | Intimate, tender, loving clarity; 100% intelligible even in reverberant Echo scenes | 18% bright hall wash |
| **The Registrar** (`registrar`) | Deep Ceremonial Bass-Baritone (~78–112 Hz) | 98 WPM | Unhurried liturgical conviction; chillingly polite paternal certainty | Sanctum reverb + subtle sub-octave |
| **The First Listener** (`first_listener`) | Composite Layered Chorale (Soprano + Sub-Baritone + Bell) | 94 WPM | Collective sorrow of a thousand preserved voices; lead vocal stays central and clear | Tri-take aligned harmony |

### Pronunciation Guide
- **Lorn Vale**: *LORN VAYL*
- **Mara Venn**: *MAH-rah VEN*
- **Elian**: *ELL-ee-un* (emphasis on first syllable)
- **Iven**: *EYE-ven*
- **Orla**: *OR-lah*
- **Nym**: *NIM*
- **Wakeshard**: *WAYK-shard*
- **Echo-Salt**: *EK-oh SAWLT*
- **Bellwright**: *BELL-ryte*
- **Cinderstep / Tidegrip / Bellfall**: *SIN-der-step* / *TYDE-grip* / *BELL-fawl*

---

## 4. Enemy & Boss Animation-Synced Vocalizations
- **Enemies ([`EnemyEntity`](file:///d:/Files/a-bell-beneath-ash/src/enemies/EnemyEntity.ts))**: Trigger `soundEngine.playEnemyVocal(kind, event)` directly on state/animation transitions:
  - `idle`: Soft periodic ambient murmur/breathing within `280px` of Mara (`2.4s` throttle).
  - `aggro`: One-shot alert vocalization when switching `patrol → chase`.
  - `telegraph`: Rising amber windup screech/rasp synced to the telegraph frame.
  - `attack`, `hurt`, `death`: Direct formant-filtered attack, stagger, and collapse sounds.
- **Bosses ([`BossEntity`](file:///d:/Files/a-bell-beneath-ash/src/bosses/BossEntity.ts))**: Distinct tonal bases (`82 Hz` for The Registrar up to `247 Hz` bell dyad for The Unnamed Chorister) synchronized to `intro`, `telegraph`, `attack`, `hurt` (`220ms` throttle), `phase2` harmonic surge, and `death`.

---

## 5. Voice Script & Asset Production Manifest (`70` Lines)
The complete production manifest with dialogue ID, character ID, region, exact text, emotion, acting direction, duration estimate, priority, and target `.ogg` path lives in:
- `public/assets/audio/voice_manifest.json` (generated cleanly from `src/audio/VoiceData.ts`).

### Lines Pending External Recording Production
All `70` entries currently carry `"assetStatus": "pending_voice_recording"`:
- Opening Prologue (`4` lines: `open_01_lantern` .. `open_04_mara`)
- Mara Venn Regional, Shrine Variations, Abilities, Memories, Secrets & Cooldown Combat Barks (`23` lines: `mara_reg_*`, `mara_shrine_*`, `mara_ab_*`, `mara_mem_*`, `mara_cbt_*`)
- Iven (`9` lines: `iven_intro_*`, `iven_revisit_01`, `iven_after_ferryman`, `iven_mold_*`, `iven_ledger_*`, `iven_done_01`)
- Orla (`7` lines: `orla_intro_*`, `orla_revisit_01`, `orla_after_widow`, `orla_locket_*`, `orla_done_01`)
- Nym (`6` lines: `nym_intro_*`, `nym_revisit_01`, `nym_complete_*`, `nym_done_01`)
- The Ash Child & Elian (`6` lines: `ash_orchard_*`, `ash_archive_*`, `elian_resonance_01`)
- Boss Encounters (`11` lines covering all 8 bosses plus Registrar/Listener Phase 2 & defeat)
- Story Endings (`3` lines: `end_severance`, `end_refrain`, `end_unstruck`)
