# Asset Credits & Original Licensing

All artwork, sprites, normal maps, tilesets, multi-layer backgrounds, UI graphics, level layouts, sound effects, and synthesized soundtrack compositions in **A Bell Beneath Ash** are **100% original assets** created specifically for this project.

## Third-Party Runtime Dependencies
- **Phaser 4.3.0 ("Arrakis")** — MIT License (Photon Storm / Phaser Studio)
- **CrazyGames HTML5 SDK v3** — Official CrazyGames platform integration (`https://sdk.crazygames.com/crazygames-sdk-v3.js`)

## Visual & Audio Production Provenance
- **Sprites, Atlases, Normal Maps, Tilesets, Multi-layer Environments, Boss Sheets & UI Artwork**: Generated deterministically via bespoke original Python/Pillow pixel-art pipelines (`tools/art_gen/`) adhering to `docs/ART_BIBLE.md`. Zero copyrighted reference images, hotlinked URLs, or third-party sprites are embedded or traced.
- **Music, Sound Effects, Enemy/Boss Vocalizations & Character Signature Cues**: Synthesized cleanly using original Web Audio API procedural synthesis and DSP formant graphs (`src/audio/SoundEngine.ts`), producing regional motifs, boss themes, combat impacts, bell resonance, rain/wind ambience, creature/boss vocalizations synced to animation events, and non-TTS character acoustic cues.
- **Spoken Dialogue Script & Manifest**: Original voice-acting script, character directions, pronunciation guide, and `DialogueLine` manifest (`src/audio/VoiceData.ts` & `public/assets/audio/voice_manifest.json`) prepared for commercially licensed human or AI voice recordings; generic browser TTS (`window.speechSynthesis`) and unauthorized celebrity clones are strictly excluded.
- **Tiled JSON Level Maps**: Original interconnected 38-room campaign (`public/assets/maps/*.json`) constructed via `tools/world_gen/`.
