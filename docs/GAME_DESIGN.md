# A BELL BENEATH ASH — Game Design Document

## 1. High Concept
**A Bell Beneath Ash** is a single-player 2D dark-fantasy action Metroidvania built in TypeScript and Phaser 4.3.0 for HTML5 browsers (Chrome, Edge, CrazyGames). You play as **Mara Venn**, a former royal bell-foundry apprentice wielding the cracked ceremonial bell-blade **Wakeshard** and a memory-bearing glass lantern, descending across the ruined coastal kingdom of **Lorn Vale** to confront **The Registrar** and decide the fate of **The First Bell** and her lost sister **Elian**.

---

## 2. World Graph & Campaign Structure (5 Regions, 38 Rooms)

### Region 1: The Quiet Quay (Opening Village & Central Hub)
- `quay_01_washed_shore`: Opening wake beside ruined boat; scratched ledger ("ELIAN"); movement & jump tutorial.
- `quay_02_drowned_lane`: Empty house with glowing lantern, broken family portrait; Salt-Drowned Husk enemy; attack & dodge tutorial.
- `quay_03_lantern_house`: **Central Hub** — Primary Lantern Shrine, Iven, Orla, Nym, Memory Ledger altar.
- `quay_04_bell_gallows`: Bell rope tied to dead tree; Harbor Pike-Warden enemy; parry tutorial; Bellfall shortcut hatch.
- `quay_05_seawall_viaduct`: Vertical coastal arches; Shore-Spitter enemy; Lantern Shrine; lift east to Cinderworks; upper Tidegrip bridge.
- `quay_06_procession_pier`: Empty ceremonial chairs facing the sea; Echo Sight bridge to Memory Fragment (*Elian's Ribbon*).
- `quay_07_ferry_lock`: Shortcut gate back to `quay_03_lantern_house`; Lantern Shrine before breakwater.
- `quay_08_broken_breakwater`: **Boss 1 — THE DROWNED FERRYMAN** (2 phases; unlocks **CINDERSTEP** aerial dash).

### Region 2: The Cinderworks (Foundry & Molten Verticality)
- `cinder_01_slag_gate`: Cinderstep chasm entry; Cinder-Charger enemy.
- `cinder_02_smelting_nave`: Molten channels, moving ore lifts, Ash-Spark Bomber.
- `cinder_03_chain_hoist`: Suspended chains, Soot-Shield Bulwark, shortcut lever.
- `cinder_04_foundry_workshop`: Abandoned Bellwright Workshop; Iven's Mold Fragment; Lantern Shrine; hidden Echo-Salt wall.
- `cinder_05_crucible_span`: Multi-tier catwalks, one-way grates, Cinder-Wasp Drone, Bellfall drop shortcut.
- `cinder_06_bellows_vault`: Furnace timing vents, Foundry Overseer (Elite Guard); unlocks **TIDEGRIP** anchor grapple.
- `cinder_07_ash_conduit`: Tidegrip return shortcut to `quay_05` & east conduit to Pale Orchard; Lantern Shrine.
- `cinder_08_kiln_heart`: **Boss 2 — THE BRASS WIDOW** (3 phases; unlocks Master Bell Clapper & gate to Pale Orchard).

### Region 3: The Pale Orchard (Petrified Ash Garden)
- `orchard_01_ash_threshold`: Bone-white trees, Thorn-Crawler ambushers.
- `orchard_02_statue_glade`: Faceless Colossal Statue centerpiece; The Ash Child #1; Lantern Shrine.
- `orchard_03_buried_cottages`: Sunken roofs, Mourning Weaver teleporter; Orla's Lost Locket (Tidegrip + Cinderstep).
- `orchard_04_weeping_trellis`: Vertical boughs, Hollow Knight-Errant; unlocks **ECHO SIGHT** resonance lens.
- `orchard_05_silent_cloister`: Invisible Echo-Sight walkways; Nym's Chart Fragment.
- `orchard_06_thorn_sanctum`: Lantern Shrine, shortcut gate to `orchard_02`, hidden Echo-Sight crypt housing **Optional Boss 1 — THE HOLLOW PENITENT**.
- `orchard_07_ossuary_bough`: **Boss 3 — THE THORN SHEPHERD** (2 phases + root frenzy; opens descent to Sunken Archive).

### Region 4: The Sunken Archive (Submerged Memory Library)
- `archive_01_drowned_stair`: Flooded marble descent, wading physics, Glass-Wraith.
- `archive_02_scriptorium_aisle`: Submerged bookshelves, Lantern Shrine, Nym #2.
- `archive_03_forgotten_gallery`: Forgotten Portraits (Mara & Elian), Bell-Scythe Sentinel, Iven's True Ledger.
- `archive_04_glass_reliquary`: Unlocks **BELLFALL** downward resonance slam (shatters marked floors).
- `archive_05_echo_cistern`: Underwater Bellfall drop puzzle; **Optional Boss 2 — THE UNNAMED CHORISTER** (rewards **The Bellwright's Counter-Melody**).
- `archive_06_catalog_bridge`: Lantern Shrine, The Ash Child revelation, Echo-Sight bridge to *Elian's Final Memory*.
- `archive_07_rotunda_of_names`: **Boss 4 — THE PALE ARCHIVIST** (3 phases; rewards **The Keeper's Seal**).

### Region 5: The Hollow Belfry (Ascent & The First Bell)
- `belfry_01_basilica_steps`: Full-kit vertical traversal (Cinderstep + Tidegrip + Echo Sight + Bellfall), Belfry Choir-Guard.
- `belfry_02_broken_chimes`: Swinging giant bells, Lantern Shrine.
- `belfry_03_pendulum_shaft`: Clockwork gear lifts & pendulum hazards, shortcut back to `belfry_01`.
- `belfry_04_keeper_vestry`: Optional Challenge Enemy (**The Hour-Warden**), final Lantern Shrine & NPC quest culminations.
- `belfry_05_nave_of_hours`: Processional story hall leading to the throne.
- `belfry_06_registrar_throne`: **Boss 5 — THE REGISTRAR** (3 phases).
- `belfry_07_buried_bell_heart`: **Final Encounter — THE FIRST LISTENER** inside the buried First Bell.
- `belfry_08_dawn_promontory`: Ending Altar deciding **The Severance**, **The Refrain**, or **The Unstruck Hour**.

---

## 3. Player Physics, Combat & Resonance Systems

- **Fixed Timestep Simulation** (`60 Hz` internal accumulator `dt = 1/60s` clamped against tab-switch spikes) guaranteeing identical jump arcs and combat frames at `30`, `60`, `120`, `144`, and `165 Hz`.
- **Movement**: Walk (`128 px/s`), Run/Sprint (`165 px/s`), Variable Jump (`-315 px/s` initial, cut on early release), Coyote Time (`115 ms`), Jump Buffer (`130 ms`), Input Buffer (`140 ms`), Wall Slide & Wall Jump, One-Way Platform Drop-Through (`Down + Jump`), Moving Platform velocity inheritance, Slopes.
- **Combat & Resonance**:
  - **Light Attack (`J`)**: 3-hit combo (`18 / 22 / 30` base damage, crisp frame-locked arc hitboxes, `+8` Resonance per hit).
  - **Heavy / Charged Attack (`K` tap / hold)**: Shield-breaking cleave (`42` / `68` charged Resonance wave damage).
  - **Aerial & Downward Pogo (`J` in air / `S + J`)**: Downward strike bounces Mara off enemies & spiked bells.
  - **Dodge Roll (`Shift`)**: `260 ms` burst with `180 ms` i-frames; **Perfect Dodge** within `110 ms` of an incoming attack grants `+18` Resonance & brief slow-pulse counter window.
  - **Parry (`F`)**: `170 ms` active window; deflecting an enemy strike negates damage, triggers `90 ms` hitstop + bell clang, staggers the attacker, grants `+25` Resonance, and enables a high-damage **Counterattack**!
  - **Healing (`Q`)**: Consumes 1 Lantern Flask (refilled at Shrines) to restore `45` HP (`+` charm upgrades).
  - **Abilities (`1–3` / dedicated keys)**:
    1. **Cinderstep** (Air Dash — Shift in air or `1`): horizontal ash burst across gaps + brief i-frames.
    2. **Tidegrip** (`2` or `E` near anchor): grapple-zip to brass bell anchors.
    3. **Echo Sight** (`3`): consumes gentle Resonance pulse to unveil invisible platforms, hidden walls, and memory inscriptions.
    4. **Bellfall** (`S + K` in air): downward meteor resonance strike shattering cracked Bell-Seal floors and dealing heavy AoE shockwave damage.

---

## 4. Progression, Inventory, NPCs & Endings

- **Currency**: **Echo-Salt** (dropped by enemies, clusters, bosses; half left as an Echo Husk at death location to recover).
- **Upgrades at Shrines**: Temper Wakeshard (+Attack), Anneal Coat (+Defense), Widen Vessel (+Max HP), Deepen Chime (+Max Resonance), Distill Flask (+Heal potency & flask count).
- **Equippable Relics (5 Slots)**: Memory Seals, Lantern Fragments, Blade Engravings, Protective Charms, Passive Relics.
- **4 NPC Questlines**:
  1. **Iven (Retired Bellwright)**: Recover his Foundry Mold (`cinder_04`) and True Ledger (`archive_03`) → unlocks Counter-Melody clue & Wakeshard engraving.
  2. **Orla (Boatwright)**: Find her sister's lost locket (`orchard_03`) → restores her memory of her family & grants Tidegrip Seal.
  3. **Nym (Blind Cartographer)**: Deliver Archive Chart (`orchard_05`) & Scriptorium ink (`archive_02`) → reveals all secret rooms on World Map.
  4. **The Ash Child**: Encounters in `orchard_02` and `archive_06` → reveals Mara's role in sealing Elian inside the First Bell.
- **3 Endings**:
  1. **The Severance**: Destroy the First Bell directly after defeating The First Listener.
  2. **The Refrain**: Bind Mara's own memory to restore the First Bell's toll.
  3. **The Unstruck Hour (True Ending)**: Requires obtaining **The Bellwright's Counter-Melody** (`archive_05`), recovering at least **4 Memory Fragments**, and completing **Iven's & The Ash Child's quests** before interacting with the First Bell altar.
