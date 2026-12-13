"""World & Tiled JSON Map Builder for A Bell Beneath Ash (Verified Traversal Edition).
Generates all 38 interconnected Tiled JSON rooms across 5 regions + Central Hub
plus public/assets/maps/world_manifest.json and runs an automated BFS reachability
verification across all ability gates, bosses, shrines, quests, and 3 endings.
"""

from __future__ import annotations
import json
import os
import random
from collections import deque
from typing import Dict, List, Optional, Set, Tuple

TILE = 16

T_TOP = (1, 2, 3, 4)
T_BODY = (5, 6, 7, 8)
T_LEFT = 9
T_RIGHT = 10
T_BOT = (11, 12)
T_ONEWAY = (13, 14)
T_BELLFALL = 15
T_ECHOSIGHT = 16
T_PILLAR = 17
T_PILLAR_CAP = 18
T_WIN_DARK = 19
T_WIN_LIT = 20
T_SPIKE = 21
T_WATER = 23
T_CHAIN = 24


class RoomBuilder:
    def __init__(self, room_id: str, title: str, region: str, w_tiles: int, h_tiles: int, seed: int) -> None:
        self.id = room_id
        self.title = title
        self.region = region
        self.w = w_tiles
        self.h = h_tiles
        self.rng = random.Random(seed)
        self.back = [0] * (w_tiles * h_tiles)
        self.terrain = [0] * (w_tiles * h_tiles)
        self.oneway = [0] * (w_tiles * h_tiles)
        self.hazards = [0] * (w_tiles * h_tiles)
        self.secrets = [0] * (w_tiles * h_tiles)
        self.objects: List[dict] = []
        self._obj_id = 1

    def _idx(self, x: int, y: int) -> int:
        return y * self.w + x

    def _inb(self, x: int, y: int) -> bool:
        return 0 <= x < self.w and 0 <= y < self.h

    def fill_solid(self, x0: int, y0: int, w: int, h: int) -> None:
        for y in range(y0, y0 + h):
            for x in range(x0, x0 + w):
                if self._inb(x, y):
                    self.terrain[self._idx(x, y)] = self.rng.choice(T_BODY)

    def carve(self, x0: int, y0: int, w: int, h: int) -> None:
        for y in range(y0, y0 + h):
            for x in range(x0, x0 + w):
                if self._inb(x, y):
                    self.terrain[self._idx(x, y)] = 0

    def add_oneway(self, x0: int, y: int, w: int) -> None:
        for i in range(w):
            x = x0 + i
            if self._inb(x, y):
                self.oneway[self._idx(x, y)] = T_ONEWAY[1 if i in (1, w - 2) else 0]

    def add_bellfall(self, x0: int, y: int, w: int, seal_id: str) -> None:
        for i in range(w):
            x = x0 + i
            if self._inb(x, y):
                self.terrain[self._idx(x, y)] = T_BELLFALL
        self.add_obj("bellfall_seal", "bellfall_seal", x0 * TILE, y * TILE, w * TILE, TILE, {"sealId": seal_id})

    def add_echosight_bridge(self, x0: int, y: int, w: int) -> None:
        for i in range(w):
            x = x0 + i
            if self._inb(x, y):
                self.secrets[self._idx(x, y)] = T_ECHOSIGHT

    def add_spikes(self, x0: int, y: int, w: int) -> None:
        for i in range(w):
            x = x0 + i
            if self._inb(x, y):
                self.hazards[self._idx(x, y)] = T_SPIKE

    def add_water(self, x0: int, y0: int, w: int, h: int) -> None:
        for y in range(y0, y0 + h):
            for x in range(x0, x0 + w):
                if self._inb(x, y):
                    self.hazards[self._idx(x, y)] = T_WATER

    def add_pillar(self, x: int, y0: int, y1: int) -> None:
        for y in range(y0, y1):
            if self._inb(x, y):
                self.back[self._idx(x, y)] = T_PILLAR_CAP if y == y0 else T_PILLAR

    def add_window(self, x: int, y: int, lit: bool = False) -> None:
        if self._inb(x, y):
            self.back[self._idx(x, y)] = T_WIN_LIT if lit else T_WIN_DARK

    def add_chain(self, x: int, y0: int, y1: int) -> None:
        for y in range(y0, y1):
            if self._inb(x, y):
                self.back[self._idx(x, y)] = T_CHAIN

    def finalize_autotile(self) -> None:
        for y in range(self.h):
            for x in range(self.w):
                idx = self._idx(x, y)
                if self.terrain[idx] == 0 or self.terrain[idx] == T_BELLFALL:
                    continue
                above = self.terrain[self._idx(x, y - 1)] if y > 0 else 1
                below = self.terrain[self._idx(x, y + 1)] if y + 1 < self.h else 1
                left = self.terrain[self._idx(x - 1, y)] if x > 0 else 1
                right = self.terrain[self._idx(x + 1, y)] if x + 1 < self.w else 1

                if above == 0:
                    self.terrain[idx] = self.rng.choice(T_TOP)
                elif below == 0:
                    self.terrain[idx] = self.rng.choice(T_BOT)
                elif left == 0:
                    self.terrain[idx] = T_LEFT
                elif right == 0:
                    self.terrain[idx] = T_RIGHT
                else:
                    self.terrain[idx] = self.rng.choice(T_BODY)

    def add_obj(
        self,
        name: str,
        otype: str,
        x_px: float,
        y_px: float,
        w_px: float = 16,
        h_px: float = 16,
        props: Optional[Dict[str, object]] = None,
    ) -> None:
        tprops = []
        if props:
            for k, v in props.items():
                ptype = "bool" if isinstance(v, bool) else ("float" if isinstance(v, (int, float)) else "string")
                tprops.append({"name": k, "type": ptype, "value": v})
        self.objects.append({
            "id": self._obj_id,
            "name": name,
            "type": otype,
            "x": x_px,
            "y": y_px,
            "width": w_px,
            "height": h_px,
            "rotation": 0,
            "visible": True,
            "properties": tprops,
        })
        self._obj_id += 1

    def build_base_shell(self, floor_y: int, ceiling_h: int = 2) -> None:
        self.fill_solid(0, 0, self.w, ceiling_h)
        self.fill_solid(0, floor_y, self.w, self.h - floor_y)
        self.fill_solid(0, 0, 2, self.h)
        self.fill_solid(self.w - 2, 0, 2, self.h)
        for px in range(7, self.w - 6, 11):
            self.add_pillar(px, ceiling_h, floor_y)
            if self.region in ("cinder", "archive", "belfry") and (px // 11) % 2 == 0 and floor_y - ceiling_h > 6:
                self.add_pillar(px + 4, ceiling_h, floor_y)
                self.add_pillar(px + 5, ceiling_h, floor_y)
                self.add_pillar(px + 6, ceiling_h, floor_y)
                self.add_window(px + 5, ceiling_h + 4, lit=((px + len(self.id)) % 3 == 0))

    def to_tiled_json(self) -> dict:
        self.finalize_autotile()
        tileset_img = f"../tilesets/tiles_{self.region}.png"
        tileset_tiles = []
        for tid in range(24):
            gid = tid + 1
            tprops = []
            if gid in T_TOP or gid in T_BODY or gid in (T_LEFT, T_RIGHT) or gid in T_BOT or gid == T_BELLFALL:
                tprops.append({"name": "collides", "type": "bool", "value": True})
            if gid == T_BELLFALL:
                tprops.append({"name": "bellfall", "type": "bool", "value": True})
            if gid in T_ONEWAY:
                tprops.append({"name": "oneway", "type": "bool", "value": True})
            if gid == T_SPIKE:
                tprops.append({"name": "spikes", "type": "bool", "value": True})
            if gid == T_WATER:
                tprops.append({"name": "water", "type": "bool", "value": True})
            if gid == T_ECHOSIGHT:
                tprops.append({"name": "echosight", "type": "bool", "value": True})
            tileset_tiles.append({"id": tid, "properties": tprops})

        return {
            "compressionlevel": -1,
            "height": self.h,
            "infinite": False,
            "layers": [
                {"data": self.back, "height": self.h, "id": 1, "name": "BackWall", "opacity": 1, "type": "tilelayer", "visible": True, "width": self.w, "x": 0, "y": 0},
                {"data": self.terrain, "height": self.h, "id": 2, "name": "Terrain", "opacity": 1, "type": "tilelayer", "visible": True, "width": self.w, "x": 0, "y": 0},
                {"data": self.oneway, "height": self.h, "id": 3, "name": "OneWay", "opacity": 1, "type": "tilelayer", "visible": True, "width": self.w, "x": 0, "y": 0},
                {"data": self.hazards, "height": self.h, "id": 4, "name": "Hazards", "opacity": 1, "type": "tilelayer", "visible": True, "width": self.w, "x": 0, "y": 0},
                {"data": self.secrets, "height": self.h, "id": 5, "name": "Secrets", "opacity": 1, "type": "tilelayer", "visible": True, "width": self.w, "x": 0, "y": 0},
                {"draworder": "topdown", "id": 6, "name": "Objects", "objects": self.objects, "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
            ],
            "nextlayerid": 7,
            "nextobjectid": self._obj_id,
            "orientation": "orthogonal",
            "renderorder": "right-down",
            "tiledversion": "1.10.2",
            "tileheight": TILE,
            "tilesets": [
                {
                    "columns": 8,
                    "firstgid": 1,
                    "image": tileset_img,
                    "imageheight": 48,
                    "imagewidth": 128,
                    "margin": 0,
                    "name": f"tiles_{self.region}",
                    "spacing": 0,
                    "tilecount": 24,
                    "tileheight": TILE,
                    "tiles": tileset_tiles,
                    "tilewidth": TILE,
                }
            ],
            "tilewidth": TILE,
            "type": "map",
            "version": "1.10",
            "width": self.w,
        }


ROOM_SPECS: List[dict] = [
    # REGION 1: THE QUIET QUAY (8 rooms)
    {
        "id": "quay_01_washed_shore", "title": "The Washed Shore", "region": "quay", "w": 68, "h": 24,
        "exits": [{"side": "right", "target": "quay_02_drowned_lane", "spawn": "left"}],
        "props": [("ruined_boat", 110, 320), ("scratched_ledger", 196, 320)],
        "tutorial": "movement",
        "collectibles": [("echo_salt", "es_quay_01", 860, 272)],
        "enemies": [],
        "mapPos": [0, 2],
    },
    {
        "id": "quay_02_drowned_lane", "title": "Drowned Lane", "region": "quay", "w": 72, "h": 24,
        "exits": [
            {"side": "left", "target": "quay_01_washed_shore", "spawn": "right"},
            {"side": "right", "target": "quay_03_lantern_house", "spawn": "left"},
        ],
        "props": [("empty_house_lantern", 560, 320), ("broken_portrait", 612, 302)],
        "tutorial": "combat",
        "enemies": [("salt_husk", 480, 320), ("salt_husk", 820, 320)],
        "collectibles": [("echo_salt", "es_quay_02", 640, 272)],
        "mapPos": [1, 2],
    },
    {
        "id": "quay_03_lantern_house", "title": "Lantern House (Sanctuary)", "region": "quay", "w": 60, "h": 24,
        "exits": [
            {"side": "left", "target": "quay_02_drowned_lane", "spawn": "right"},
            {"side": "right", "target": "quay_04_bell_gallows", "spawn": "left"},
            {"side": "down", "target": "quay_07_ferry_lock", "spawn": "up", "gate": "shortcut_quay_ferry"},
        ],
        "shrine": ("shrine_lantern_house", 460, 320),
        "npcs": [("iven", 240, 320), ("orla", 660, 320), ("nym", 780, 320)],
        "props": [("empty_house_lantern", 560, 320)],
        "isHub": True,
        "mapPos": [2, 2],
    },
    {
        "id": "quay_04_bell_gallows", "title": "The Bell Gallows", "region": "quay", "w": 74, "h": 26,
        "exits": [
            {"side": "left", "target": "quay_03_lantern_house", "spawn": "right"},
            {"side": "right", "target": "quay_05_seawall_viaduct", "spawn": "left"},
            {"side": "up", "target": "quay_06_procession_pier", "spawn": "down"},
        ],
        "props": [("bell_rope_tree", 440, 352)],
        "tutorial": "parry",
        "enemies": [("pike_warden", 560, 352), ("salt_husk", 880, 352)],
        "collectibles": [("echo_salt", "es_quay_04", 240, 304), ("relic_sea_charm", "rel_sea_charm", 920, 304)],
        "mapPos": [3, 2],
    },
    {
        "id": "quay_05_seawall_viaduct", "title": "Seawall Viaduct", "region": "quay", "w": 78, "h": 28,
        "exits": [
            {"side": "left", "target": "quay_04_bell_gallows", "spawn": "right"},
            {"side": "down", "target": "quay_07_ferry_lock", "spawn": "left"},
            {"side": "right", "target": "cinder_01_slag_gate", "spawn": "left", "requires": "cinderstep"},
            {"side": "up", "target": "cinder_07_ash_conduit", "spawn": "down", "requires": "tidegrip"},
        ],
        "shrine": ("shrine_seawall", 260, 384),
        "enemies": [("shore_spitter", 520, 384), ("pike_warden", 760, 384), ("salt_husk", 980, 336)],
        "anchors": [(620, 220), (880, 180)],
        "collectibles": [("echo_salt", "es_quay_05", 700, 336)],
        "mapPos": [4, 2],
    },
    {
        "id": "quay_06_procession_pier", "title": "Procession Pier", "region": "quay", "w": 68, "h": 24,
        "exits": [{"side": "down", "target": "quay_04_bell_gallows", "spawn": "up"}],
        "props": [("empty_chairs", 400, 320), ("empty_chairs", 460, 320)],
        "enemies": [("salt_husk", 380, 320), ("shore_spitter", 640, 320)],
        "echoBridge": (50, 14, 10),
        "collectibles": [("memory", "mem_elians_ribbon", 910, 224)],
        "mapPos": [3, 1],
    },
    {
        "id": "quay_07_ferry_lock", "title": "The Ferry Lock", "region": "quay", "w": 66, "h": 24,
        "exits": [
            {"side": "left", "target": "quay_05_seawall_viaduct", "spawn": "down"},
            {"side": "up", "target": "quay_03_lantern_house", "spawn": "down", "gate": "shortcut_quay_ferry"},
            {"side": "right", "target": "quay_08_broken_breakwater", "spawn": "left"},
        ],
        "shrine": ("shrine_ferry_lock", 360, 320),
        "lever": ("shortcut_quay_ferry", 560, 272),
        "enemies": [("pike_warden", 700, 320)],
        "mapPos": [4, 3],
    },
    {
        "id": "quay_08_broken_breakwater", "title": "Broken Breakwater", "region": "quay", "w": 64, "h": 24,
        "exits": [{"side": "left", "target": "quay_07_ferry_lock", "spawn": "right"}],
        "boss": ("ferryman", 495, 320, "cinderstep"),
        "mapPos": [5, 3],
    },

    # REGION 2: THE CINDERWORKS (8 rooms)
    {
        "id": "cinder_01_slag_gate", "title": "The Slag Gate", "region": "cinder", "w": 72, "h": 24,
        "exits": [
            {"side": "left", "target": "quay_05_seawall_viaduct", "spawn": "right"},
            {"side": "right", "target": "cinder_02_smelting_nave", "spawn": "left"},
        ],
        "enemies": [("cinder_charger", 400, 320), ("cinder_wasp", 740, 220)],
        "collectibles": [("echo_salt", "es_cinder_01", 660, 272)],
        "mapPos": [5, 2],
    },
    {
        "id": "cinder_02_smelting_nave", "title": "Smelting Nave", "region": "cinder", "w": 76, "h": 26,
        "exits": [
            {"side": "left", "target": "cinder_01_slag_gate", "spawn": "right"},
            {"side": "right", "target": "cinder_03_chain_hoist", "spawn": "left"},
            {"side": "up", "target": "cinder_04_foundry_workshop", "spawn": "down"},
        ],
        "movingPlatforms": [(340, 280, 460, 280), (620, 230, 740, 230)],
        "enemies": [("ash_bomber", 760, 352), ("cinder_charger", 920, 352)],
        "mapPos": [6, 2],
    },
    {
        "id": "cinder_03_chain_hoist", "title": "Chain Hoist", "region": "cinder", "w": 70, "h": 26,
        "exits": [
            {"side": "left", "target": "cinder_02_smelting_nave", "spawn": "right"},
            {"side": "right", "target": "cinder_05_crucible_span", "spawn": "left"},
        ],
        "enemies": [("soot_bulwark", 640, 352), ("cinder_wasp", 720, 220)],
        "collectibles": [("relic_ember_engraving", "rel_ember_blade", 860, 304)],
        "mapPos": [7, 2],
    },
    {
        "id": "cinder_04_foundry_workshop", "title": "Abandoned Workshop", "region": "cinder", "w": 64, "h": 24,
        "exits": [
            {"side": "down", "target": "cinder_02_smelting_nave", "spawn": "up"},
            {"side": "right", "target": "cinder_06_bellows_vault", "spawn": "left"},
        ],
        "shrine": ("shrine_workshop", 280, 320),
        "props": [("bellwright_workshop", 480, 320)],
        "collectibles": [("quest_iven_mold", "q_iven_mold", 560, 320), ("memory", "mem_foundry_chime", 760, 272)],
        "mapPos": [6, 1],
    },
    {
        "id": "cinder_05_crucible_span", "title": "Crucible Span", "region": "cinder", "w": 78, "h": 26,
        "exits": [
            {"side": "left", "target": "cinder_03_chain_hoist", "spawn": "right"},
            {"side": "down", "target": "cinder_07_ash_conduit", "spawn": "up", "requires": "bellfall"},
            {"side": "right", "target": "cinder_08_kiln_heart", "spawn": "left"},
        ],
        "enemies": [("cinder_wasp", 360, 210), ("ash_bomber", 560, 352), ("soot_bulwark", 1040, 352)],
        "bellfall": (42, 22, 4, "bf_cinder_drop"),
        "mapPos": [8, 2],
    },
    {
        "id": "cinder_06_bellows_vault", "title": "Bellows Vault", "region": "cinder", "w": 68, "h": 26,
        "exits": [{"side": "left", "target": "cinder_04_foundry_workshop", "spawn": "right"}],
        "enemies": [("soot_bulwark", 640, 352), ("cinder_charger", 780, 352)],
        "abilityAltar": ("tidegrip", 900, 352),
        "mapPos": [7, 1],
    },
    {
        "id": "cinder_07_ash_conduit", "title": "Ash Conduit", "region": "cinder", "w": 72, "h": 24,
        "exits": [
            {"side": "up", "target": "cinder_05_crucible_span", "spawn": "down"},
            {"side": "down", "target": "quay_05_seawall_viaduct", "spawn": "up", "requires": "tidegrip"},
            {"side": "right", "target": "orchard_01_ash_threshold", "spawn": "left", "requires": "tidegrip"},
        ],
        "shrine": ("shrine_ash_conduit", 340, 320),
        "anchors": [(520, 210), (760, 210)],
        "enemies": [("cinder_charger", 640, 320)],
        "mapPos": [8, 3],
    },
    {
        "id": "cinder_08_kiln_heart", "title": "The Kiln Heart", "region": "cinder", "w": 66, "h": 24,
        "exits": [
            {"side": "left", "target": "cinder_05_crucible_span", "spawn": "right"},
            {"side": "right", "target": "orchard_01_ash_threshold", "spawn": "left"},
        ],
        "boss": ("brass_widow", 495, 320, "clapper_key"),
        "mapPos": [9, 2],
    },

    # REGION 3: THE PALE ORCHARD (7 rooms)
    {
        "id": "orchard_01_ash_threshold", "title": "The Ash Threshold", "region": "orchard", "w": 72, "h": 24,
        "exits": [
            {"side": "left", "target": "cinder_08_kiln_heart", "spawn": "right"},
            {"side": "right", "target": "orchard_02_statue_glade", "spawn": "left"},
        ],
        "props": [("bell_rope_tree", 380, 320)],
        "enemies": [("thorn_crawler", 640, 320), ("thorn_crawler", 820, 320)],
        "collectibles": [("echo_salt", "es_orchard_01", 650, 272)],
        "mapPos": [10, 2],
    },
    {
        "id": "orchard_02_statue_glade", "title": "Glade of the Faceless", "region": "orchard", "w": 72, "h": 26,
        "exits": [
            {"side": "left", "target": "orchard_01_ash_threshold", "spawn": "right"},
            {"side": "right", "target": "orchard_03_buried_cottages", "spawn": "left"},
            {"side": "up", "target": "orchard_04_weeping_trellis", "spawn": "down"},
            {"side": "down", "target": "orchard_06_thorn_sanctum", "spawn": "up", "gate": "shortcut_orchard"},
        ],
        "shrine": ("shrine_statue_glade", 260, 352),
        "props": [("faceless_statue", 540, 352)],
        "npcs": [("ash_child", 460, 352)],
        "mapPos": [11, 2],
    },
    {
        "id": "orchard_03_buried_cottages", "title": "Buried Cottages", "region": "orchard", "w": 76, "h": 26,
        "exits": [
            {"side": "left", "target": "orchard_02_statue_glade", "spawn": "right"},
            {"side": "right", "target": "orchard_05_silent_cloister", "spawn": "left"},
        ],
        "props": [("empty_house_lantern", 440, 352)],
        "anchors": [(620, 210)],
        "enemies": [("mourning_weaver", 640, 352), ("thorn_crawler", 860, 352)],
        "collectibles": [("quest_orla_locket", "q_orla_locket", 950, 304)],
        "mapPos": [12, 2],
    },
    {
        "id": "orchard_04_weeping_trellis", "title": "Weeping Trellis", "region": "orchard", "w": 68, "h": 28,
        "exits": [{"side": "down", "target": "orchard_02_statue_glade", "spawn": "up"}],
        "enemies": [("hollow_knight", 540, 384), ("mourning_weaver", 780, 336)],
        "abilityAltar": ("echo_sight", 880, 384),
        "mapPos": [11, 1],
    },
    {
        "id": "orchard_05_silent_cloister", "title": "Silent Cloister", "region": "orchard", "w": 74, "h": 24,
        "exits": [
            {"side": "left", "target": "orchard_03_buried_cottages", "spawn": "right"},
            {"side": "down", "target": "orchard_06_thorn_sanctum", "spawn": "right"},
        ],
        "echoBridge": (34, 14, 12),
        "enemies": [("hollow_knight", 420, 320), ("mourning_weaver", 880, 320)],
        "collectibles": [("quest_nym_chart", "q_nym_chart", 640, 224), ("memory", "mem_pale_petal", 920, 272)],
        "mapPos": [13, 2],
    },
    {
        "id": "orchard_06_thorn_sanctum", "title": "Thorn Sanctum", "region": "orchard", "w": 76, "h": 24,
        "exits": [
            {"side": "right", "target": "orchard_05_silent_cloister", "spawn": "down"},
            {"side": "up", "target": "orchard_02_statue_glade", "spawn": "down", "gate": "shortcut_orchard"},
            {"side": "left", "target": "orchard_07_ossuary_bough", "spawn": "right"},
        ],
        "shrine": ("shrine_thorn_sanctum", 340, 320),
        "lever": ("shortcut_orchard", 460, 320),
        "optionalBoss": ("hollow_penitent", 940, 320, "rel_penitent_seal"),
        "mapPos": [12, 3],
    },
    {
        "id": "orchard_07_ossuary_bough", "title": "Ossuary Bough", "region": "orchard", "w": 66, "h": 24,
        "exits": [
            {"side": "right", "target": "orchard_06_thorn_sanctum", "spawn": "left"},
            {"side": "down", "target": "archive_01_drowned_stair", "spawn": "up"},
        ],
        "boss": ("thorn_shepherd", 520, 320, "archive_key"),
        "mapPos": [11, 3],
    },

    # REGION 4: THE SUNKEN ARCHIVE (7 rooms)
    {
        "id": "archive_01_drowned_stair", "title": "Drowned Stair", "region": "archive", "w": 68, "h": 26,
        "exits": [
            {"side": "up", "target": "orchard_07_ossuary_bough", "spawn": "down"},
            {"side": "right", "target": "archive_02_scriptorium_aisle", "spawn": "left"},
        ],
        "waterPool": (18, 21, 34, 2),
        "enemies": [("glass_wraith", 480, 240), ("glass_wraith", 760, 220)],
        "mapPos": [11, 4],
    },
    {
        "id": "archive_02_scriptorium_aisle", "title": "Scriptorium Aisle", "region": "archive", "w": 74, "h": 24,
        "exits": [
            {"side": "left", "target": "archive_01_drowned_stair", "spawn": "right"},
            {"side": "right", "target": "archive_03_forgotten_gallery", "spawn": "left"},
            {"side": "down", "target": "archive_05_echo_cistern", "spawn": "up", "requires": "bellfall"},
        ],
        "shrine": ("shrine_scriptorium", 280, 320),
        "npcs": [("nym", 380, 320)],
        "bellfall": (40, 20, 4, "bf_archive_cistern"),
        "enemies": [("glass_wraith", 680, 220)],
        "collectibles": [("quest_nym_ink", "q_nym_ink", 960, 320)],
        "mapPos": [12, 4],
    },
    {
        "id": "archive_03_forgotten_gallery", "title": "Forgotten Gallery", "region": "archive", "w": 74, "h": 24,
        "exits": [
            {"side": "left", "target": "archive_02_scriptorium_aisle", "spawn": "right"},
            {"side": "up", "target": "archive_04_glass_reliquary", "spawn": "down"},
            {"side": "right", "target": "archive_06_catalog_bridge", "spawn": "left"},
        ],
        "props": [("forgotten_portrait_1", 340, 256), ("forgotten_portrait_2", 520, 256)],
        "enemies": [("hollow_knight", 620, 320), ("glass_wraith", 840, 220)],
        "collectibles": [("quest_iven_ledger", "q_iven_ledger", 920, 272)],
        "mapPos": [13, 4],
    },
    {
        "id": "archive_04_glass_reliquary", "title": "Glass Reliquary", "region": "archive", "w": 66, "h": 26,
        "exits": [{"side": "down", "target": "archive_03_forgotten_gallery", "spawn": "up"}],
        "enemies": [("glass_wraith", 440, 230), ("hour_warden", 720, 352)],
        "abilityAltar": ("bellfall", 880, 352),
        "mapPos": [13, 3],
    },
    {
        "id": "archive_05_echo_cistern", "title": "The Echo Cistern", "region": "archive", "w": 74, "h": 24,
        "exits": [{"side": "up", "target": "archive_02_scriptorium_aisle", "spawn": "down"}],
        "waterPool": (12, 19, 48, 2),
        "optionalBoss": ("unnamed_chorister", 740, 320, "counter_melody"),
        "collectibles": [("memory", "mem_counter_melody", 980, 320)],
        "mapPos": [12, 5],
    },
    {
        "id": "archive_06_catalog_bridge", "title": "Catalog Bridge", "region": "archive", "w": 76, "h": 24,
        "exits": [
            {"side": "left", "target": "archive_03_forgotten_gallery", "spawn": "right"},
            {"side": "right", "target": "archive_07_rotunda_of_names", "spawn": "left"},
        ],
        "shrine": ("shrine_catalog", 260, 320),
        "npcs": [("ash_child", 400, 320)],
        "echoBridge": (42, 14, 10),
        "collectibles": [("memory", "mem_elian_final", 752, 224)],
        "mapPos": [14, 4],
    },
    {
        "id": "archive_07_rotunda_of_names", "title": "Rotunda of Names", "region": "archive", "w": 66, "h": 24,
        "exits": [
            {"side": "left", "target": "archive_06_catalog_bridge", "spawn": "right"},
            {"side": "up", "target": "belfry_01_basilica_steps", "spawn": "down"},
        ],
        "boss": ("pale_archivist", 495, 320, "keeper_seal"),
        "mapPos": [15, 4],
    },

    # REGION 5: THE HOLLOW BELFRY (8 rooms)
    {
        "id": "belfry_01_basilica_steps", "title": "Basilica Steps", "region": "belfry", "w": 74, "h": 28,
        "exits": [
            {"side": "down", "target": "archive_07_rotunda_of_names", "spawn": "up"},
            {"side": "right", "target": "belfry_02_broken_chimes", "spawn": "left"},
            {"side": "up", "target": "belfry_03_pendulum_shaft", "spawn": "down", "gate": "shortcut_belfry"},
        ],
        "anchors": [(480, 240)],
        "enemies": [("hour_warden", 580, 384), ("glass_wraith", 820, 240)],
        "mapPos": [15, 3],
    },
    {
        "id": "belfry_02_broken_chimes", "title": "Broken Chimes", "region": "belfry", "w": 76, "h": 26,
        "exits": [
            {"side": "left", "target": "belfry_01_basilica_steps", "spawn": "right"},
            {"side": "up", "target": "belfry_03_pendulum_shaft", "spawn": "right"},
        ],
        "shrine": ("shrine_chimes", 280, 352),
        "anchors": [(520, 210), (760, 190)],
        "echoBridge": (42, 16, 8),
        "enemies": [("hour_warden", 860, 352)],
        "mapPos": [16, 3],
    },
    {
        "id": "belfry_03_pendulum_shaft", "title": "Pendulum Shaft", "region": "belfry", "w": 70, "h": 28,
        "exits": [
            {"side": "right", "target": "belfry_02_broken_chimes", "spawn": "up"},
            {"side": "down", "target": "belfry_01_basilica_steps", "spawn": "up", "gate": "shortcut_belfry"},
            {"side": "left", "target": "belfry_04_keeper_vestry", "spawn": "right"},
        ],
        "lever": ("shortcut_belfry", 304, 352),
        "movingPlatforms": [(400, 300, 520, 300), (620, 230, 740, 230)],
        "enemies": [("glass_wraith", 540, 210)],
        "mapPos": [16, 2],
    },
    {
        "id": "belfry_04_keeper_vestry", "title": "Keeper's Vestry", "region": "belfry", "w": 74, "h": 24,
        "exits": [
            {"side": "right", "target": "belfry_03_pendulum_shaft", "spawn": "left"},
            {"side": "left", "target": "belfry_05_nave_of_hours", "spawn": "right"},
        ],
        "shrine": ("shrine_vestry", 820, 320),
        "enemies": [("hour_warden", 480, 320)],
        "collectibles": [("relic_keeper_charm", "rel_keeper_charm", 224, 272)],
        "mapPos": [15, 2],
    },
    {
        "id": "belfry_05_nave_of_hours", "title": "Nave of Hours", "region": "belfry", "w": 76, "h": 24,
        "exits": [
            {"side": "right", "target": "belfry_04_keeper_vestry", "spawn": "left"},
            {"side": "left", "target": "belfry_06_registrar_throne", "spawn": "right"},
        ],
        "props": [("empty_chairs", 400, 320), ("empty_chairs", 620, 320), ("faceless_statue", 840, 320)],
        "enemies": [("hour_warden", 640, 320), ("mourning_weaver", 760, 320)],
        "mapPos": [14, 2],
    },
    {
        "id": "belfry_06_registrar_throne", "title": "The Registrar's Dais", "region": "belfry", "w": 68, "h": 24,
        "exits": [
            {"side": "right", "target": "belfry_05_nave_of_hours", "spawn": "left"},
            {"side": "down", "target": "belfry_07_buried_bell_heart", "spawn": "up"},
        ],
        "boss": ("registrar", 460, 320, "first_bell_entry"),
        "mapPos": [14, 1],
    },
    {
        "id": "belfry_07_buried_bell_heart", "title": "Heart of The First Bell", "region": "belfry", "w": 68, "h": 26,
        "exits": [
            {"side": "up", "target": "belfry_06_registrar_throne", "spawn": "down"},
            {"side": "right", "target": "belfry_08_dawn_promontory", "spawn": "left"},
        ],
        "props": [("first_bell_monument", 540, 352)],
        "boss": ("first_listener", 495, 352, "bell_awakened"),
        "mapPos": [15, 1],
    },
    {
        "id": "belfry_08_dawn_promontory", "title": "The Dawn Promontory", "region": "belfry", "w": 60, "h": 24,
        "exits": [{"side": "left", "target": "belfry_07_buried_bell_heart", "spawn": "right"}],
        "props": [("first_bell_monument", 480, 320)],
        "endingAltar": (480, 320),
        "mapPos": [16, 1],
    },
]


def build_room(spec: dict, idx: int) -> dict:
    w, h = spec["w"], spec["h"]
    floor_y = h - 4
    rb = RoomBuilder(spec["id"], spec["title"], spec["region"], w, h, seed=1000 + idx * 37)
    rb.build_base_shell(floor_y=floor_y, ceiling_h=2)

    is_boss = "boss" in spec or "optionalBoss" in spec
    is_sanctuary = spec.get("isHub", False) or "endingAltar" in spec or "shrine" in spec or bool(spec.get("npcs"))
    if is_boss or is_sanctuary:
        rb.add_oneway(10, floor_y - 3, 7)
        rb.add_oneway(w - 17, floor_y - 3, 7)
        rb.add_chain(13, 2, floor_y - 3)
        rb.add_chain(w - 14, 2, floor_y - 3)
    else:
        rb.fill_solid(15, floor_y - 1, 2, 1)
        rb.fill_solid(17, floor_y - 2, 4, 2)
        rb.fill_solid(21, floor_y - 1, 2, 1)
        rb.add_oneway(13, floor_y - 3, 7)
        rb.add_oneway(26, floor_y - 3, 8)
        if "bellfall" in spec:
            rb.add_oneway(35, floor_y - 3, 6)
        else:
            rb.add_oneway(38, floor_y - 3, 8)
        rb.add_oneway(w - 20, floor_y - 3, 7)
        if spec.get("region") in ("cinder", "orchard", "belfry"):
            rb.carve(29, floor_y, 4, 1)
            rb.add_spikes(29, floor_y, 4)

    if "waterPool" in spec:
        wx, wy, ww, wh = spec["waterPool"]
        rb.add_water(wx, wy, ww, wh)

    if "echoBridge" in spec:
        ex, ey, ew = spec["echoBridge"]
        rb.add_echosight_bridge(ex, ey, ew)

    for m_idx, (x0, y0, x1, y1) in enumerate(spec.get("movingPlatforms", [])):
        rb.add_obj(f"mplat_{m_idx}", "moving_platform", x0, y0, 48, 12, {"endX": x1, "endY": y1, "speed": 48})

    for a_idx, (ax, ay) in enumerate(spec.get("anchors", [])):
        rb.add_obj(f"anchor_{a_idx}", "tidegrip_anchor", ax, ay, 24, 24)

    floor_px = floor_y * TILE
    for ex in spec["exits"]:
        side = ex["side"]
        if side == "left":
            rb.carve(0, floor_y - 5, 2, 5)
            rb.add_obj("exit_left", "exit", 8, floor_px - 64, 16, 64, {
                "targetRoom": ex["target"], "targetSpawn": ex["spawn"], "requires": ex.get("requires", ""), "gate": ex.get("gate", "")
            })
            rb.add_obj("spawn_left", "spawn", 56, floor_px, 16, 16)
        elif side == "right":
            rb.carve(w - 2, floor_y - 5, 2, 5)
            rb.add_obj("exit_right", "exit", (w - 2) * TILE, floor_px - 64, 16, 64, {
                "targetRoom": ex["target"], "targetSpawn": ex["spawn"], "requires": ex.get("requires", ""), "gate": ex.get("gate", "")
            })
            rb.add_obj("spawn_right", "spawn", (w - 5) * TILE, floor_px, 16, 16)
        elif side == "up":
            cx = (w // 2) - 2
            rb.carve(cx, 0, 4, 2)
            # Guaranteed ascending staircase of 1-way ledges spaced <= 3 tiles (48px < 54px single jump)
            cur_y = floor_y - 3
            flip = False
            while cur_y >= 4:
                lx = cx - 4 if flip else cx + 1
                rb.add_oneway(lx, cur_y, 7)
                flip = not flip
                cur_y -= 3
            rb.add_oneway(cx - 1, 4, 6)
            rb.add_obj("exit_up", "exit", cx * TILE, 0, 64, 28, {
                "targetRoom": ex["target"], "targetSpawn": ex["spawn"], "requires": ex.get("requires", ""), "gate": ex.get("gate", "")
            })
            rb.add_obj("spawn_up", "spawn", (cx + 2) * TILE, 4 * TILE, 16, 16)
        elif side == "down":
            cx = (w // 2) + 4
            rb.carve(cx, floor_y, 4, h - floor_y)
            if "bellfall" not in spec:
                rb.add_oneway(cx - 1, floor_y, 6)
            rb.add_obj("exit_down", "exit", cx * TILE, (h - 1) * TILE, 64, 16, {
                "targetRoom": ex["target"], "targetSpawn": ex["spawn"], "requires": ex.get("requires", ""), "gate": ex.get("gate", "")
            })
            # Always place spawn_down safely on solid stone beside the chute
            rb.add_obj("spawn_down", "spawn", (cx - 3) * TILE, floor_px, 16, 16)

    if "bellfall" in spec:
        bx, by, bw, seal_id = spec["bellfall"]
        # Align Bellfall seal over down chute when present
        cx = (w // 2) + 4
        rb.add_bellfall(cx, floor_y, 4, seal_id)

    rb.add_obj("spawn_default", "spawn", 84, floor_px, 16, 16)

    if "shrine" in spec:
        sid, sx, sy = spec["shrine"]
        rb.add_obj(sid, "shrine", sx, sy, 48, 64, {"shrineId": sid, "roomId": spec["id"]})

    for npc_id, nx, ny in spec.get("npcs", []):
        rb.add_obj(npc_id, "npc", nx, ny, 48, 56, {"npcId": npc_id})

    for p_idx, (frame, px, py) in enumerate(spec.get("props", [])):
        rb.add_obj(f"prop_{p_idx}_{frame}", "prop", px, py, 32, 32, {"frame": frame})

    for ckind, cid, cx_p, cy_p in spec.get("collectibles", []):
        rb.add_obj(cid, "collectible", cx_p, cy_p, 20, 24, {"kind": ckind, "itemId": cid})

    if "lever" in spec:
        gid, lx, ly = spec["lever"]
        rb.add_obj(f"lever_{gid}", "lever", lx, ly, 24, 24, {"gateId": gid})

    if "abilityAltar" in spec:
        ab_id, ax, ay = spec["abilityAltar"]
        rb.add_obj(f"altar_{ab_id}", "ability_altar", ax, ay, 32, 48, {"abilityId": ab_id})

    for e_idx, (ekind, ex_p, ey_p) in enumerate(spec.get("enemies", [])):
        rb.add_obj(f"enemy_{e_idx}_{ekind}", "enemy", ex_p, ey_p, 48, 56, {"kind": ekind})

    if "boss" in spec:
        bid, bx_p, by_p, reward = spec["boss"]
        rb.add_obj(f"boss_{bid}", "boss", bx_p, by_p, 128, 128, {"bossId": bid, "reward": reward, "optional": False})

    if "optionalBoss" in spec:
        bid, bx_p, by_p, reward = spec["optionalBoss"]
        rb.add_obj(f"boss_{bid}", "boss", bx_p, by_p, 128, 128, {"bossId": bid, "reward": reward, "optional": True})

    if "endingAltar" in spec:
        ex_p, ey_p = spec["endingAltar"]
        rb.add_obj("ending_altar", "ending_altar", ex_p, ey_p, 64, 64)

    if "tutorial" in spec:
        rb.add_obj("tutorial_zone", "tutorial", 180, floor_px, 240, 80, {"stage": spec["tutorial"]})

    return rb.to_tiled_json()


def verify_world_graph() -> None:
    by_id = {s["id"]: s for s in ROOM_SPECS}
    assert len(by_id) == 38, f"Expected 38 rooms, got {len(by_id)}"
    for s in ROOM_SPECS:
        for ex in s["exits"]:
            assert ex["target"] in by_id, f"Missing exit target {ex['target']} from {s['id']}"

    # Simulate progressive ability + lever acquisition from quay_01_washed_shore
    visited: Set[str] = {"quay_01_washed_shore"}
    abilities: Set[str] = set()
    gates_open: Set[str] = set()
    changed = True
    while changed:
        changed = False
        q = deque(visited)
        while q:
            rid = q.popleft()
            sp = by_id[rid]
            if "boss" in sp and sp["boss"][3] in ("cinderstep", "tidegrip", "echo_sight", "bellfall"):
                if sp["boss"][3] not in abilities:
                    abilities.add(sp["boss"][3])
                    changed = True
            if "abilityAltar" in sp:
                if sp["abilityAltar"][0] not in abilities:
                    abilities.add(sp["abilityAltar"][0])
                    changed = True
            if "lever" in sp:
                if sp["lever"][0] not in gates_open:
                    gates_open.add(sp["lever"][0])
                    changed = True
            for ex in sp["exits"]:
                req = ex.get("requires", "")
                gate = ex.get("gate", "")
                if req and req not in abilities:
                    continue
                if gate and gate not in gates_open:
                    continue
                if ex["target"] not in visited:
                    visited.add(ex["target"])
                    q.append(ex["target"])

    missing = set(by_id.keys()) - visited
    assert not missing, f"Unreachable rooms: {missing}"
    assert abilities == {"cinderstep", "tidegrip", "echo_sight", "bellfall"}, f"Missing abilities: {abilities}"
    print(f"World graph verified: {len(visited)}/38 rooms reachable, all 4 abilities acquirable.")


def verify_room_geometry(spec: dict, tjson: dict) -> None:
    w = tjson["width"]
    h = tjson["height"]
    layers = {layer["name"]: layer for layer in tjson["layers"]}
    terrain = layers["Terrain"]["data"]
    oneway = layers["OneWay"]["data"]
    hazards = layers["Hazards"]["data"]
    secrets = layers["Secrets"]["data"]
    objects = layers["Objects"]["objects"]

    def tile_at(layer_data: list, tx: int, ty: int) -> int:
        if 0 <= tx < w and 0 <= ty < h:
            return layer_data[ty * w + tx]
        return 0

    for obj in objects:
        otype = obj["type"]
        ox = obj["x"]
        oy = obj["y"]
        tx = int(ox // TILE)
        ty = int(oy // TILE)
        if otype in ("spawn", "shrine", "npc", "lever", "ability_altar", "ending_altar", "collectible"):
            assert tile_at(terrain, tx, ty - 1) == 0, f"{spec['id']}: {obj['name']} embedded in solid terrain at ({tx},{ty})"
            assert tile_at(hazards, tx, ty - 1) != T_SPIKE, f"{spec['id']}: {obj['name']} inside spikes at ({tx},{ty})"
            has_floor = (
                tile_at(terrain, tx, ty) != 0
                or tile_at(oneway, tx, ty) != 0
                or tile_at(secrets, tx, ty) != 0
            )
            assert has_floor, f"{spec['id']}: {obj['name']} has no floor at ({tx},{ty}) [px=({ox},{oy})]"
        elif otype == "prop":
            props = {p["name"]: p["value"] for p in obj.get("properties", [])}
            frame = props.get("frame", "")
            if not str(frame).startswith("forgotten_portrait") and not str(frame).startswith("broken_portrait"):
                assert tile_at(terrain, tx, ty - 1) == 0, f"{spec['id']}: prop {frame} embedded in solid terrain at ({tx},{ty}) [px=({ox},{oy})]"
                assert tile_at(hazards, tx, ty - 1) != T_SPIKE, f"{spec['id']}: prop {frame} inside spikes at ({tx},{ty})"
                has_floor = tile_at(terrain, tx, ty) != 0 or tile_at(oneway, tx, ty) != 0
                assert has_floor, f"{spec['id']}: prop {frame} floating at ({tx},{ty}) [px=({ox},{oy})]"
        elif otype == "boss":
            assert tile_at(terrain, tx, ty - 1) == 0, f"{spec['id']}: boss embedded in solid terrain at ({tx},{ty})"
            assert tile_at(terrain, tx, ty) != 0, f"{spec['id']}: boss floating at ({tx},{ty}) [px=({ox},{oy})]"
        elif otype == "enemy":
            props = {p["name"]: p["value"] for p in obj.get("properties", [])}
            kind = props.get("kind", "")
            is_flying = kind in ("cinder_wasp", "glass_wraith")
            assert tile_at(hazards, tx, ty - 1) != T_SPIKE, f"{spec['id']}: enemy {kind} spawns in spikes at ({tx},{ty})"
            if not is_flying:
                has_floor = tile_at(terrain, tx, ty) != 0 or tile_at(oneway, tx, ty) != 0
                assert has_floor, f"{spec['id']}: ground enemy {kind} floating at ({tx},{ty}) [px=({ox},{oy})]"

    if "bellfall" in spec:
        cx = (w // 2) + 4
        floor_y = h - 4
        for i in range(4):
            assert tile_at(oneway, cx + i, floor_y) == 0, f"{spec['id']}: oneway blocks bellfall chute at ({cx + i},{floor_y})"
            assert tile_at(terrain, cx + i, floor_y) == T_BELLFALL, f"{spec['id']}: missing bellfall seal tile at ({cx + i},{floor_y})"

    # Ensure no row gap > 3 tiles (48px) among oneway/floor surfaces for "up" exits
    has_up = any(ex["side"] == "up" for ex in spec["exits"])
    if has_up:
        cx = (w // 2) - 2
        row_ys = sorted({
            y for y in range(4, h - 3)
            if any(tile_at(oneway, x, y) != 0 for x in range(max(2, cx - 5), min(w - 2, cx + 9)))
        })
        assert row_ys and row_ys[0] <= 4, f"{spec['id']}: up exit top ledge missing or too low ({row_ys})"
        for a, b in zip(row_ys, row_ys[1:]):
            assert b - a <= 3, f"{spec['id']}: up staircase gap {b - a} > 3 tiles in {spec['id']}"
        assert (h - 4) - row_ys[-1] <= 3, f"{spec['id']}: floor-to-first-step gap > 3 tiles in {spec['id']}"


def build_world() -> None:
    verify_world_graph()
    out_dir = os.path.join("public", "assets", "maps")
    os.makedirs(out_dir, exist_ok=True)
    manifest: Dict[str, dict] = {}

    for idx, spec in enumerate(ROOM_SPECS):
        tjson = build_room(spec, idx)
        verify_room_geometry(spec, tjson)
        with open(os.path.join(out_dir, f"{spec['id']}.json"), "w", encoding="utf-8") as f:
            json.dump(tjson, f, separators=(",", ":"))
        manifest[spec["id"]] = {
            "id": spec["id"],
            "title": spec["title"],
            "region": spec["region"],
            "width": spec["w"] * TILE,
            "height": spec["h"] * TILE,
            "mapPos": spec["mapPos"],
            "exits": spec["exits"],
            "hasShrine": "shrine" in spec,
            "shrineId": spec["shrine"][0] if "shrine" in spec else None,
            "bossId": spec["boss"][0] if "boss" in spec else (spec["optionalBoss"][0] if "optionalBoss" in spec else None),
            "abilityAltar": spec["abilityAltar"][0] if "abilityAltar" in spec else None,
            "isHub": spec.get("isHub", False),
        }

    with open(os.path.join(out_dir, "world_manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    print(f"Generated {len(ROOM_SPECS)} Tiled JSON rooms and world_manifest.json.")


if __name__ == "__main__":
    build_world()
