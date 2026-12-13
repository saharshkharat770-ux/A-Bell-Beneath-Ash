# CUTSCENE SCRIPT & VOICE PRODUCTION SHEET — A BELL BENEATH ASH

All spoken dialogue integrates directly with [`VoiceData.ts`](../src/audio/VoiceData.ts), [`VoiceManager.ts`](../src/audio/VoiceManager.ts), [`SoundEngine.ts`](../src/audio/SoundEngine.ts), and [`public/assets/audio/voice_manifest.json`](../public/assets/audio/voice_manifest.json) (86 total scripted dialogue lines across 9 voice profiles).

> **Audio Production Disclosure**: No synthetic TTS voice output (`window.speechSynthesis`) or counterfeit silent `.ogg` placeholder files are shipped. Until final studio/commercial voice recordings are dropped into `public/assets/audio/voices/<characterId>/<id>.ogg`, the engine gracefully pairs synchronized subtitles (`subtitleEnabled: true`) with per-character Web Audio formant acoustic motifs and original bronze bell synthesis.

---

## 1. Opening Scene — `opening_last_toll` (*THE LAST TOLL*)

1. **`open_toll_hear_me`** — **THE LANTERN (ELIAN ECHO)** `[09.4s]` (`faint_plea`):
   *"Can you still hear me?"*
   *Direction*: Soft distant feminine murmur emerging inside rain-streaked lantern glass.
2. **`open_01_lantern`** — **THE LANTERN** `[14.8s]` (`ominous`):
   *"The bell has forgotten its master."*
   *Direction*: Quiet cold whisper inside resonant glass; clear diction.
3. **`open_toll_elian_q`** — **MARA VENN** `[17.7s]` (`disbelief_whisper`):
   *"Elian?"*
   *Direction*: Barely voiced exhale, restrained intake against pouring coast rain.
4. **`open_toll_remember`** — **MARA VENN** `[21.6s]` (`hushed_vow`):
   *"I remember you."*
   *Direction*: Calm lowered chin; quiet conviction over mud-soaked foundry ledger showing `ELIAN`.

---

## 2. Regional Story Beats

- **`cin_first_whisper_01`** (`story_first_whisper`, Quiet Quay): *"Salt eats the iron posts clean... yet my lantern remembers a voice I nearly lost."*
- **`cin_empty_house_01`** (`story_empty_house`, Lantern House): *"Plates laid for four on an unlit table. Someone kept setting them long after the names vanished."*
- **`cin_drowned_proc_01`** (`story_drowned_procession`, Procession Pier): *"Shades walking toward the lock in single file... Marching to a toll only glass can hold."*
- **`cin_furnace_door_01`** (`story_furnace_door`, Cinderworks): *"Twelve blast arches—still breathing embers beneath cold slag. That foundry never retired."*
- **`cin_old_mechanism_01`** (`story_old_mechanism`, Iven Echo): *"We cast bronze to hold winter warmth... before the Keepers inverted the clapper for harvest."*
- **`cin_white_trees_01`** (`story_white_trees`, Pale Orchard): *"Orchard blossoms turned to kiln salt... Nothing decays when no one remembers how to mourn."*
- **`cin_names_beneath_01`** (`story_names_beneath`, Ash Child): *"Every stone in this glade once held a surname. Listen carefully—their roots still hum."*
- **`cin_beneath_water_01`** (`story_beneath_water`, Sunken Archive): *"Beneath the tide-wall... libraries of brine and glass instead of gravestones."*
- **`cin_memory_chambers_01`** (`story_memory_chambers`, Sunken Archive): *"Whole neighborhoods bottled row by row... They called erasure mercy."*
- **`cin_silent_kingdom_01`** (`story_silent_kingdom`, Hollow Belfry): *"All Lorn Vale lies silent beneath the rain. Only the First Bell keeps breathing up here."*
- **`cin_keepers_record_01`** (`story_keepers_record`, The Registrar): *"Every ledger ends with a debt, Mara Venn. Yours was signed the night you carried Elian up these stairs."*
- **`cin_first_bell_opens_01`** (`story_first_bell_opens`, Elian Venn): *"The crown clasps are loosening, Mara! Hear how many voices answer beneath the bronze!"*

---

## 3. Character & Quest Cinematics

- **`char_iven_confession`**: Uses `iven_mold_01` and `iven_mold_02` framing Iven's trembling confession about the Keepers inverting the First Bell's clapper.
- **`char_orla_locket`**: Uses `orla_locket_01` capturing Orla's sudden emotional intake when recognizing Maren's silver clasp.
- **`char_ash_orchard`**: Uses `ash_orchard_01` under pale ash trees.
- **`char_nym_chart`**: Uses `nym_complete_02` as secret golden rooms ignite on parchment.
- **`char_elians_reflection`**: Uses `ash_archive_01` & `ash_archive_02` inside a warm amber glass vignette contrasting with cold blue Archive depths.

---

## 4. Boss Introductions & Defeats

Each boss plays a 6.4s 3-shot intro (`boss_intro_<id>`) followed once by a 4.8s defeat aftermath (`boss_defeat_<id>`):
- **The Drowned Ferryman**: `"No fare escapes the breakwater bell."` -> `"The breakwater opens... Silver ember heat settles into Wakeshard."`
- **The Brass Widow**: `"Forged in ash, wedded to silent slag."` -> `"Her suspension chains give way. Above the cooling crucibles, white orchard ash drifts through the gate."`
- **The Thorn Shepherd**: `"All wild grief shall kneel beneath pale bark."` -> `"Stone boughs crack apart beneath the shrine—and from the roots rises the scent of drowned salt."`
- **The Hollow Penitent**: `"Seven bells cracked; one vow left standing."` -> `"Seven broken bells fall silent inside the crypt. Even hidden vows lose their edge here."`
- **The Pale Archivist**: `"Every stolen whisper remains neatly indexed."` -> `"Glass shutters open in the rotunda... Mara—I can feel the Hollow Belfry air above us now."`
- **The Unnamed Chorister**: `"Listen closely... the Counter-Melody refuses the cage."` -> `"Iven’s true harmonic notation... Clear in the cistern mist. Lorn Vale was never built to forget."`
- **The Registrar**: `"I spared Lorn Vale from its own mourning, Mara Venn. Lay down Wakeshard, and spare yourself."` -> `"Then judge the toll yourself beneath the crown... apprentice."`
- **The First Listener**: `"A thousand forgotten prayers hammer at one bronze wall... Strike us, and awaken Lorn Vale."` -> `"Mara... don’t carry my winter on your shoulders anymore. Strike true."`

---

## 5. Ending Scripts

- **Ending I (`ending_severance`)**: Elian whispers **`end_severance_elian`** (*"You don’t have to keep me here anymore."*) as light pierces storm clouds, followed by Mara's resolve **`end_severance`** (*"Rest now, Elian. Let dawn burn clean across the quay—sorrow belongs to the living."*).
- **Ending II (`ending_refrain`)**: Gentle toll rings as Elian calls **`end_refrain`** (*"The bell rings softly over Lorn Vale... Wait—Mara? Whose footsteps are walking up the pier without a name?"*).
- **True Ending (`ending_unstruck`)**: Elian & Mara duet **`end_unstruck`** (*"Neither broken in anger, nor chained by grief. The hour is free—and the tide carries us home."*).
