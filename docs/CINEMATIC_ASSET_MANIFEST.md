# CINEMATIC ASSET MANIFEST — A BELL BENEATH ASH

## 1. Visual Assets (In-Engine Original Pixel Art — Zero External Video Overhead)

| Scene Group | Phaser Textures & Atlases Used | Dynamic Effects (`CinematicDirector`) | Load Timing |
|---|---|---|---|
| `opening_last_toll` | `bg_quay_*`, `tiles_quay`, `mara` (`mara_hurt_1`, `mara_shrine`, `mara_look`, `mara_idle`), `npcs` (`ash_child_idle_0` warm memory cameo), `props` (`ruined_boat`, `first_bell_monument`, `scratched_ledger`), `vfx` (`rain_drop`, `ash_flake`) | Acoustic shockwave rings, harbor water ripples, cottage window flickers, flying bird silhouettes, `ELIAN` parchment callout | Priority 0/1 (`PreloaderScene` immediate load) |
| Quiet Quay Story (`story_*`, `char_orla_locket`, `char_iven_confession`) | `bg_quay_*`, `mara`, `npcs` (`iven_*`, `orla_*`), `props` (`empty_house_lantern`, `shrine_*`), `vfx` | Doorway shadows, shutter snap, lantern snuff/pulse, spirit wisps | Priority 1 (pre-cached with Quiet Quay) |
| Cinderworks (`story_furnace_door`, `story_old_mechanism`, `boss_*_brass_widow`) | `bg_cinder_*`, `tiles_cinder`, `boss_brass_widow`, `vfx` | Rising ember flakes, crucible silhouette contrast tint | Lazy-loaded on room adjacency / transition |
| Pale Orchard (`story_white_trees`, `story_names_beneath`, `char_ash_orchard`, `boss_*_thorn_shepherd`, `boss_*_hollow_penitent`) | `bg_orchard_*`, `tiles_orchard`, `npcs` (`ash_child_*`), `boss_thorn_shepherd`, `boss_hollow_penitent`, `vfx` | Mist scatter, grave spirit motes, crypt candle rim tint | Lazy-loaded on room adjacency / transition |
| Sunken Archive (`story_beneath_water`, `story_memory_chambers`, `char_nym_chart`, `char_elians_reflection`, `boss_*_pale_archivist`, `boss_*_unnamed_chorister`) | `bg_archive_*`, `tiles_archive`, `npcs` (`nym_*`, `ash_child_*`), `props` (`memory_prism`), `boss_pale_archivist`, `boss_unnamed_chorister`, `vfx` | Warm glass memory vignette, golden map ink pulse | Lazy-loaded on room adjacency / transition |
| Hollow Belfry & Endings (`story_*`, `boss_*_registrar`, `boss_*_first_listener`, `ending_*`) | `bg_belfry_*`, `tiles_belfry`, `boss_registrar`, `boss_first_listener`, `props` (`first_bell_monument`, `scratched_ledger`), `vfx` | Sunrise polygon rays (`dawn_rays`), bell fracture flash (`shatter_wave`), ascending salt-moths (`moth_spirits`) | Lazy-loaded per Belfry chamber |

---

## 2. Audio & Voice Assets

| Asset Category | Implementation Path | Runtime State | Production Note |
|---|---|---|---|
| Colossal First Bell Synthesis | `SoundEngine.playFirstBellToll('ominous' \| 'gentle' \| 'shatter')` | **Ready (Live Web Audio DSP)** | 6-partial inharmonic bronze spectrum + sub-octave transient |
| Cinematic Foley Suite | `SoundEngine.playCinematicFoley(...)` (`wind_gust`, `waves`, `mech_hum`, `shutter_snap`, `lantern_snuff`, `footsteps_wet`, `paper_rustle`, `sunrise_chime`) | **Ready (Live Web Audio DSP)** | Filtered brown-noise surf/wind & mechanical drones |
| Music Modes | `SoundEngine.setMusicTheme('silence' \| 'cinematic_tension' \| 'ending' \| ...)` | **Ready (Live Web Audio DSP)** | Respects CrazyGames mute & ad-pause events |
| Spoken Voice Stems | `public/assets/audio/voices/<characterId>/<id>.ogg` (86 lines indexed in `voice_manifest.json`) | `pending_voice_recording` (`audioReady: false`) | External studio/licensed `.ogg` stems plug in cleanly without code changes; subtitles + per-character formant acoustic signatures play cleanly meanwhile |
