"""Environmental storytelling props, Lantern Shrines, interactive mechanisms,
collectibles, and articulated NPCs (Iven, Orla, Nym, The Ash Child) for
A Bell Beneath Ash (Refined v2 — shelf-packed atlases + articulated NPC anatomy).
"""

from __future__ import annotations
import math
import os
from typing import List, Tuple
from pixel_core import PixelSprite, RGB, RGBA, hex_rgba, pack_atlas, pack_variable_atlas

STONE_RAMP: List[RGB] = [(24, 28, 36), (44, 51, 63), (72, 82, 96), (112, 124, 138)]
WOOD_RAMP: List[RGB] = [(36, 25, 20), (62, 43, 33), (94, 67, 50), (128, 94, 68)]
BRONZE_RAMP: List[RGB] = [(64, 49, 28), (110, 82, 44), (166, 128, 68), (222, 182, 108)]
IRON_RAMP: List[RGB] = [(28, 32, 38), (52, 58, 68), (86, 94, 108), (128, 138, 152)]
VERDIGRIS_RAMP: List[RGB] = [(28, 56, 52), (48, 92, 84), (76, 136, 122), (118, 178, 158)]
PARCHMENT_RAMP: List[RGB] = [(126, 114, 96), (176, 160, 134), (222, 208, 182)]
PALE_STONE: List[RGB] = [(72, 71, 78), (112, 110, 118), (160, 158, 166), (206, 204, 212)]
SKIN_RAMP: List[RGB] = [(134, 112, 104), (178, 156, 144), (214, 198, 188)]

ECHO_CORE: RGBA = hex_rgba("#d2fff6")
ECHO_MID: RGBA = hex_rgba("#5ce6d0")
WARM_CORE: RGBA = hex_rgba("#ffefab")
WARM_MID: RGBA = hex_rgba("#ffaa3b")
CRIMSON: List[RGB] = [(56, 20, 28), (98, 32, 42), (146, 52, 62)]


def _make_shrine(frame: int) -> PixelSprite:
    spr = PixelSprite(48, 64)
    spr.draw_poly([(10, 62), (38, 62), (35, 55), (13, 55)], STONE_RAMP, 2.0)
    spr.draw_poly([(14, 55), (34, 55), (32, 46), (16, 46)], STONE_RAMP, 2.2)
    spr.draw_capsule(14, 46, 14, 14, 1.5, IRON_RAMP, 2.5)
    spr.draw_capsule(34, 46, 34, 14, 1.5, IRON_RAMP, 2.5)
    spr.draw_capsule(14, 14, 24, 5, 1.8, IRON_RAMP, 2.6)
    spr.draw_capsule(34, 14, 24, 5, 1.8, IRON_RAMP, 2.6)
    spr.draw_disc(24, 5, 2.5, 2.5, BRONZE_RAMP, 3.0)
    spr.draw_line(24, 7, 24, 22, (92, 102, 114, 255), 2.4)
    spr.draw_poly([(17, 36), (31, 36), (29, 41), (19, 41)], BRONZE_RAMP, 3.2)
    spr.draw_capsule(16, 22, 32, 22, 1.4, BRONZE_RAMP, 3.2)
    bob = math.sin(frame / 6.0 * math.tau) * 1.4
    spr.draw_disc(24, 30 + bob * 0.4, 4.5, 5.2, [(36, 136, 124), (92, 230, 208), (210, 255, 246)], 4.0, emissive=True)
    spr.set_px(24, int(round(29 + bob)), WARM_CORE, 4.5, emissive=True)
    spr.set_px(23, int(round(30 + bob)), WARM_MID, 4.4, emissive=True)
    spr.set_px(25, int(round(30 + bob)), WARM_MID, 4.4, emissive=True)
    spr.add_outline()
    return spr


def _make_ruined_boat() -> PixelSprite:
    spr = PixelSprite(96, 48)
    hull = [(8, 28), (22, 44), (72, 44), (88, 26), (76, 22), (20, 25)]
    spr.draw_poly(hull, WOOD_RAMP, 2.5, fold_freq=0.35, dither=True)
    for x in range(22, 76, 12):
        spr.draw_line(x, 25, x - 2, 42, (22, 16, 12, 255), 2.6)
    spr.draw_capsule(44, 28, 52, 6, 1.8, WOOD_RAMP, 3.0)
    spr.draw_line(52, 8, 66, 24, (108, 92, 72, 255), 2.7)
    spr.draw_capsule(9, 27, 87, 25, 1.4, VERDIGRIS_RAMP, 3.2)
    spr.add_outline()
    return spr


def _make_scratched_ledger() -> PixelSprite:
    spr = PixelSprite(32, 32)
    spr.draw_capsule(16, 30, 16, 14, 2.0, STONE_RAMP, 2.2)
    spr.draw_poly([(7, 13), (25, 13), (23, 18), (9, 18)], STONE_RAMP[1:], 2.6)
    spr.draw_poly([(9, 10), (23, 10), (24, 15), (8, 15)], PARCHMENT_RAMP, 3.2)
    spr.draw_line(11, 12, 15, 12, (84, 26, 32, 255), 3.4)
    spr.draw_line(17, 12, 21, 12, (24, 28, 36, 255), 3.4)
    spr.set_px(13, 11, ECHO_MID, 3.6, emissive=True)
    spr.add_outline()
    return spr


def _make_empty_house_lantern() -> PixelSprite:
    spr = PixelSprite(88, 80)
    # Stone chimney rising on left roof
    spr.draw_poly([(18, 28), (27, 28), (27, 8), (17, 8)], STONE_RAMP, 1.4)
    spr.draw_capsule(15, 8, 29, 8, 1.3, STONE_RAMP[1:], 1.7)
    # Stone lower wall & weathered timber upper gable
    spr.draw_poly([(12, 78), (76, 78), (76, 52), (12, 52)], STONE_RAMP[:3], 1.8, dither=True)
    spr.draw_poly([(14, 52), (74, 52), (74, 32), (44, 10), (14, 32)], WOOD_RAMP[:3], 1.7, fold_freq=0.35)
    # Shingle slate roof with overhanging eaves
    spr.draw_poly([(6, 34), (44, 6), (82, 34), (76, 36), (44, 12), (12, 36)], STONE_RAMP[1:], 2.6)
    # Timber framing beams
    spr.draw_capsule(13, 52, 75, 52, 1.5, WOOD_RAMP, 2.5)
    spr.draw_capsule(15, 32, 15, 77, 1.4, WOOD_RAMP, 2.5)
    spr.draw_capsule(73, 32, 73, 77, 1.4, WOOD_RAMP, 2.5)
    # Recessed weathered wooden door
    spr.draw_poly([(21, 78), (21, 46), (36, 46), (36, 78)], WOOD_RAMP[:3], 2.1)
    spr.set_px(33, 62, (218, 180, 106, 255), 2.5)
    # Glowing window showing an interior dangling lantern inside the abandoned house!
    spr.draw_rect(46, 38, 18, 20, (16, 13, 15, 255), 1.9)
    spr.draw_disc(55, 48, 6.2, 6.8, [(146, 76, 22), (244, 156, 48), (255, 236, 166)], 2.9, emissive=True)
    spr.draw_line(55, 38, 55, 58, (26, 20, 18, 255), 3.2)
    spr.draw_line(46, 48, 64, 48, (26, 20, 18, 255), 3.2)
    spr.draw_capsule(44, 58, 66, 58, 1.3, STONE_RAMP[1:], 3.3)
    spr.add_outline()
    return spr


def _make_broken_portrait() -> PixelSprite:
    spr = PixelSprite(32, 36)
    spr.draw_poly([(5, 4), (27, 5), (26, 32), (4, 31)], BRONZE_RAMP, 2.5)
    spr.draw_poly([(8, 7), (24, 8), (23, 29), (7, 28)], [(26, 24, 30), (42, 38, 46)], 2.0)
    spr.draw_disc(13, 15, 2.5, 3.0, SKIN_RAMP[:2], 2.2)
    spr.draw_disc(19, 17, 2.2, 2.6, SKIN_RAMP[:2], 2.2)
    spr.draw_line(11, 10, 21, 24, (14, 10, 12, 255), 3.0)
    spr.add_outline()
    return spr


def _make_bell_rope_tree() -> PixelSprite:
    spr = PixelSprite(64, 68)
    spr.draw_capsule(26, 66, 22, 38, 4.2, WOOD_RAMP, 2.2)
    spr.draw_capsule(22, 38, 12, 16, 2.6, WOOD_RAMP, 2.3)
    spr.draw_capsule(22, 38, 48, 22, 2.5, WOOD_RAMP, 2.3)
    spr.draw_capsule(48, 22, 56, 14, 1.4, WOOD_RAMP, 2.3)
    spr.draw_line(44, 24, 44, 42, (134, 114, 86, 255), 2.8)
    spr.draw_poly([(38, 41), (50, 41), (53, 52), (35, 52)], VERDIGRIS_RAMP, 3.2)
    spr.draw_disc(44, 52, 2.0, 2.0, BRONZE_RAMP, 3.3)
    spr.add_outline()
    return spr


def _make_empty_chairs() -> PixelSprite:
    spr = PixelSprite(56, 28)
    for ox in (6, 22, 38):
        spr.draw_capsule(ox, 26, ox, 8, 1.3, WOOD_RAMP, 2.2)
        spr.draw_capsule(ox + 8, 26, ox + 8, 18, 1.2, WOOD_RAMP, 2.2)
        spr.draw_capsule(ox, 18, ox + 9, 18, 1.3, WOOD_RAMP[1:], 2.5)
    spr.add_outline()
    return spr


def _make_bellwright_workshop() -> PixelSprite:
    spr = PixelSprite(80, 56)
    spr.draw_poly([(8, 54), (72, 54), (70, 36), (10, 36)], WOOD_RAMP, 2.0, fold_freq=0.3)
    spr.draw_poly([(18, 36), (34, 36), (38, 26), (14, 26)], IRON_RAMP, 2.8)
    spr.draw_poly([(48, 36), (62, 36), (64, 20), (46, 20)], VERDIGRIS_RAMP, 2.8)
    spr.draw_line(52, 24, 58, 33, (14, 16, 20, 255), 3.1)
    spr.draw_disc(41, 35, 4.2, 2.2, [(148, 36, 18), (235, 98, 28), (255, 198, 72)], 3.2, emissive=True)
    spr.draw_capsule(24, 10, 24, 20, 1.2, IRON_RAMP, 2.4)
    spr.draw_capsule(30, 12, 30, 22, 1.2, BRONZE_RAMP, 2.4)
    spr.add_outline()
    return spr


def _make_faceless_statue() -> PixelSprite:
    spr = PixelSprite(64, 96)
    spr.draw_poly([(10, 94), (54, 94), (49, 78), (15, 78)], PALE_STONE, 2.0)
    # Stone wings / carved stole behind shoulders
    spr.draw_poly([(18, 34), (6, 48), (14, 68), (22, 56)], PALE_STONE[:3], 1.8)
    spr.draw_poly([(46, 34), (58, 48), (50, 68), (42, 56)], PALE_STONE[:3], 1.8)
    spr.draw_poly([(16, 78), (48, 78), (44, 33), (20, 33)], PALE_STONE, 2.4, fold_freq=0.65, dither=True)
    spr.draw_capsule(20, 38, 28, 56, 3.8, PALE_STONE[1:], 3.0)
    spr.draw_capsule(44, 38, 36, 56, 3.8, PALE_STONE[1:], 3.0)
    spr.draw_poly([(26, 48), (38, 48), (40, 62), (24, 62)], BRONZE_RAMP[:3], 3.3)
    spr.draw_disc(32, 21, 9.0, 11.0, PALE_STONE, 3.2)
    spr.draw_poly([(27, 15), (37, 15), (36, 28), (28, 28)], [(26, 26, 32), (42, 42, 50)], 3.6)
    spr.add_outline()
    return spr


def _make_first_bell_monument() -> PixelSprite:
    spr = PixelSprite(144, 144)
    for cx in (46, 98):
        for y in range(0, 34, 6):
            spr.draw_capsule(cx, y, cx, y + 4, 2.4, IRON_RAMP, 2.5)
    spr.draw_poly([(32, 26), (112, 26), (108, 40), (36, 40)], IRON_RAMP, 3.0)
    bell_poly = [(48, 40), (96, 40), (106, 86), (124, 122), (20, 122), (38, 86)]
    spr.draw_poly(bell_poly, BRONZE_RAMP, 3.4, fold_freq=0.22, dither=True)
    spr.draw_capsule(42, 68, 102, 68, 2.2, VERDIGRIS_RAMP, 3.8)
    spr.draw_capsule(26, 116, 118, 116, 2.8, BRONZE_RAMP[1:], 3.8)
    spr.draw_disc(72, 126, 9.0, 9.0, IRON_RAMP, 3.1)
    crack = [(68, 44), (74, 58), (66, 74), (76, 92), (70, 110)]
    for i in range(len(crack) - 1):
        spr.draw_line(crack[i][0], crack[i][1], crack[i + 1][0], crack[i + 1][1], ECHO_CORE, 4.2, emissive=True)
        spr.draw_line(crack[i][0] + 1, crack[i][1], crack[i + 1][0] + 1, crack[i + 1][1], ECHO_MID, 4.1, emissive=True)
    spr.add_outline()
    return spr


def _make_mechanism_props() -> List[Tuple[str, PixelSprite]]:
    items: List[Tuple[str, PixelSprite]] = []

    anc = PixelSprite(24, 24)
    anc.draw_disc(12, 8, 4.5, 4.5, BRONZE_RAMP, 2.5)
    anc.draw_disc(12, 16, 5.5, 5.5, BRONZE_RAMP, 2.8)
    anc.draw_disc(12, 16, 2.4, 2.4, [(12, 14, 20)], 1.0)
    anc.set_px(12, 8, ECHO_CORE, 3.5, emissive=True)
    anc.add_outline()
    items.append(("tidegrip_anchor", anc))

    es = PixelSprite(20, 24)
    es.draw_poly([(8, 22), (4, 12), (9, 4), (12, 12), (11, 22)], [(36, 136, 124), (92, 230, 208), (210, 255, 246)], 2.8, emissive=True)
    es.draw_poly([(11, 22), (12, 11), (16, 8), (17, 17), (14, 22)], [(36, 136, 124), (92, 230, 208), (210, 255, 246)], 2.6, emissive=True)
    es.add_outline()
    items.append(("echo_salt_node", es))

    mp = PixelSprite(24, 28)
    mp.draw_poly([(12, 3), (19, 13), (12, 24), (5, 13)], [(168, 128, 68), (255, 220, 128), (255, 252, 224)], 3.2, emissive=True)
    mp.draw_poly([(12, 7), (15, 13), (12, 20), (9, 13)], [(92, 230, 208), (210, 255, 246)], 3.8, emissive=True)
    mp.add_outline()
    items.append(("memory_prism", mp))

    for state in ("closed", "open"):
        gt = PixelSprite(24, 48)
        h = 46 if state == "closed" else 10
        for bx in (5, 12, 19):
            gt.draw_capsule(bx, 2, bx, h, 1.3, IRON_RAMP, 2.5)
        gt.draw_capsule(3, min(h, 14), 21, min(h, 14), 1.4, BRONZE_RAMP, 2.8)
        if state == "closed":
            gt.draw_capsule(3, 34, 21, 34, 1.4, BRONZE_RAMP, 2.8)
        gt.add_outline()
        items.append((f"shortcut_gate_{state}", gt))

    for state, ang in (("off", -35), ("on", 35)):
        lv = PixelSprite(24, 24)
        lv.draw_poly([(5, 22), (19, 22), (17, 17), (7, 17)], IRON_RAMP, 2.4)
        r = math.radians(-90 + ang)
        lx = 12 + math.cos(r) * 11
        ly = 17 + math.sin(r) * 11
        lv.draw_capsule(12, 17, lx, ly, 1.2, BRONZE_RAMP, 2.8)
        lv.set_px(int(round(lx)), int(round(ly)), ECHO_CORE if state == "on" else WARM_MID, 3.2, emissive=True)
        lv.add_outline()
        items.append((f"lever_{state}", lv))

    for idx in (1, 2):
        fp = PixelSprite(32, 36)
        fp.draw_poly([(5, 4), (27, 4), (27, 32), (5, 32)], BRONZE_RAMP, 2.5)
        fp.draw_rect(8, 7, 16, 22, (28, 36, 48, 255), 2.0)
        fp.draw_disc(16, 15, 3.2, 3.8, SKIN_RAMP if idx == 1 else PALE_STONE, 2.4)
        fp.draw_poly([(11, 28), (21, 28), (19, 19), (13, 19)], CRIMSON if idx == 1 else IRON_RAMP, 2.3)
        fp.add_outline()
        items.append((f"forgotten_portrait_{idx}", fp))

    # Moving iron/bronze platform ledge
    ml = PixelSprite(48, 14)
    ml.draw_poly([(2, 2), (46, 2), (44, 11), (4, 11)], IRON_RAMP, 2.8)
    ml.draw_capsule(3, 3, 45, 3, 1.4, BRONZE_RAMP, 3.3)
    for rx in (10, 24, 38):
        ml.set_px(rx, 7, ECHO_CORE, 3.5, emissive=True)
    ml.add_outline()
    items.append(("moving_ledge", ml))

    return items


def _make_npc(kind: str, frame: int, state: str = "idle") -> PixelSprite:
    """Articulated NPCs matching Mara Venn's proportions and expressive states."""
    spr = PixelSprite(56, 56)
    phase = frame / 4.0 * math.tau
    bob = math.sin(phase) * (1.0 if state == "talk" else 0.7)
    shift_x = math.sin(phase) * 0.6 if state == "react" else 0.0
    lift = 2.4 * abs(math.sin(phase * 0.5)) if state == "react" else (1.4 * abs(math.sin(phase)) if state == "talk" else 0.0)
    cx, by = 27.0 + shift_x, 51.0

    if kind == "iven":
        # Hunched elder bellwright: leather boots, heavy apron, shawl shoulders, articulated hands on tuning-fork staff
        spr.draw_capsule(cx - 3.0, by - 8, cx - 3.5, by, 1.8, WOOD_RAMP[:3], 1.8)
        spr.draw_capsule(cx + 3.0, by - 8, cx + 3.5, by, 1.8, WOOD_RAMP[:3], 1.8)
        spr.draw_poly([(cx - 7, by - 4), (cx + 6, by - 4), (cx + 5, by - 25 + bob), (cx - 6, by - 25 + bob)], WOOD_RAMP, 2.4, fold_freq=0.75)
        spr.draw_poly([(cx - 5, by - 6), (cx + 5, by - 6), (cx + 4, by - 22 + bob), (cx - 4, by - 22 + bob)], BRONZE_RAMP[:3], 2.8)
        spr.draw_poly([(cx - 8, by - 20 + bob), (cx + 7, by - 20 + bob), (cx + 5, by - 27 + bob), (cx - 7, by - 27 + bob)], IRON_RAMP[:3], 3.0)
        head_x = cx + (1.2 if state == "react" else 1.0)
        spr.draw_disc(head_x, by - 31 + bob * 0.8, 3.8, 4.2, SKIN_RAMP, 3.3)
        spr.draw_disc(head_x - 2, by - 33 + bob * 0.8, 4.0, 2.4, PALE_STONE[1:], 3.5)
        spr.draw_poly([(head_x - 3, by - 29 + bob * 0.8), (head_x + 4, by - 29 + bob * 0.8), (head_x + 1, by - 20 + bob * 0.8)], PALE_STONE[2:], 3.6)
        # Left gesture hand during talk or adjusting tools
        if state == "talk":
            spr.draw_capsule(cx - 4, by - 22 + bob, cx - 9, by - 23 - lift, 1.4, WOOD_RAMP[1:], 3.2)
        # Arm reaching to tuning-fork bell staff
        spr.draw_capsule(cx + 4, by - 23 + bob, cx + 10, by - 19 + bob - lift * 0.8, 1.6, WOOD_RAMP[1:], 3.2)
        staff_top = by - 36 - lift * 0.5
        spr.draw_capsule(cx + 11, by - lift * 0.4, cx + 11, staff_top, 1.3, BRONZE_RAMP, 3.4)
        spr.draw_capsule(cx + 8, staff_top, cx + 8, staff_top - 8, 1.1, BRONZE_RAMP[1:], 3.5)
        spr.draw_capsule(cx + 14, staff_top, cx + 14, staff_top - 8, 1.1, BRONZE_RAMP[1:], 3.5)
        spr.draw_capsule(cx + 8, staff_top, cx + 14, staff_top, 1.2, BRONZE_RAMP, 3.5)
        if state == "react" and frame in (1, 2):
            spr.set_px(int(round(cx + 11)), int(round(staff_top - 6)), ECHO_MID, 3.8, emissive=True)

    elif kind == "orla":
        # Boatwright: tall oilskin coat, boots, rope satchel, sou'wester hat & gaff hook
        spr.draw_capsule(cx - 2.5, by - 8, cx - 3.0, by, 1.8, WOOD_RAMP[:3], 1.8)
        spr.draw_capsule(cx + 2.5, by - 8, cx + 3.0, by, 1.8, WOOD_RAMP[:3], 1.8)
        spr.draw_poly([(cx - 7, by - 4), (cx + 7, by - 4), (cx + 5, by - 28 + bob), (cx - 6, by - 28 + bob)], VERDIGRIS_RAMP[:3], 2.5, fold_freq=0.8)
        spr.draw_capsule(cx - 5, by - 16 + bob, cx + 5, by - 16 + bob, 1.3, WOOD_RAMP, 2.9)
        head_y = by - 33 + bob + (0.6 if state == "react" else 0.0)
        spr.draw_disc(cx, head_y, 3.7, 4.0, SKIN_RAMP, 3.2)
        spr.draw_poly([(cx - 7, head_y - 1), (cx + 7, head_y - 1), (cx + 4, head_y - 7), (cx - 5, head_y - 7)], WOOD_RAMP, 3.5)
        # Coiled harbor rope slung across shoulder + expressive arm motion
        spr.draw_capsule(cx - 4, by - 26 + bob, cx - 6, by - 17 + bob, 2.2, PARCHMENT_RAMP[:2], 3.1)
        if state == "react":
            # Looking seaward / shading brow
            spr.draw_capsule(cx - 4, by - 25 + bob, cx - 9, head_y - 2, 1.4, VERDIGRIS_RAMP[1:], 3.6)
        elif state == "talk":
            spr.draw_capsule(cx - 4, by - 25 + bob, cx - 10, by - 22 - lift, 1.4, VERDIGRIS_RAMP[1:], 3.2)
        spr.draw_capsule(cx + 4, by - 25 + bob, cx + 9, by - 19 + bob - lift * 0.5, 1.5, VERDIGRIS_RAMP[1:], 3.2)
        spr.draw_capsule(cx + 9, by, cx + 9, by - 36 - lift * 0.5, 1.2, IRON_RAMP, 3.3)
        spr.draw_capsule(cx + 9, by - 36 - lift * 0.5, cx + 13, by - 33 - lift * 0.5, 1.0, IRON_RAMP[1:], 3.4)

    elif kind == "nym":
        # Blind Cartographer: layered parchment shawl, crimson blindfold, dangling scroll tube & glowing astrolabe
        spr.draw_poly([(cx - 8, by), (cx + 7, by), (cx + 5, by - 29 + bob), (cx - 6, by - 29 + bob)], PARCHMENT_RAMP, 2.5, fold_freq=0.9)
        spr.draw_poly([(cx - 7, by - 18 + bob), (cx + 6, by - 18 + bob), (cx + 4, by - 29 + bob), (cx - 5, by - 29 + bob)], CRIMSON[:2], 2.8)
        tilt = (1.5 if state == "react" and frame in (1, 2) else 0.0)
        spr.draw_disc(cx + tilt, by - 34 + bob, 3.8, 4.2, SKIN_RAMP, 3.2)
        spr.draw_capsule(cx - 4 + tilt, by - 35 + bob, cx + 4 + tilt, by - 35 + bob, 1.4, CRIMSON, 3.6)
        spr.draw_capsule(cx + 4, by - 25 + bob, cx + 10, by - 22 + bob - lift, 1.4, PARCHMENT_RAMP[1:], 3.1)
        astro_y = by - 23 - bob * 1.2 - lift
        spr.draw_disc(cx + 11, astro_y, 4.0, 4.0, BRONZE_RAMP, 3.4)
        spr.set_px(int(round(cx + 11)), int(round(astro_y)), ECHO_CORE, 3.8, emissive=True)
        if state in ("react", "talk"):
            spr.set_px(int(round(cx + 13)), int(round(astro_y - 2)), ECHO_MID, 3.8, emissive=True)

    elif kind == "ash_child":
        # The Ash Child: slight tattered pale cloak, silver locks, arms cradling miniature Echo bell
        spr.draw_capsule(cx - 2.0, by - 6, cx - 2.0, by, 1.3, PALE_STONE[:2], 1.8)
        spr.draw_capsule(cx + 2.0, by - 6, cx + 2.0, by, 1.3, PALE_STONE[:2], 1.8)
        spr.draw_poly([(cx - 6, by - 3), (cx + 6, by - 3), (cx + 4, by - 21 + bob), (cx - 4, by - 21 + bob)], PALE_STONE[:3], 2.5, fold_freq=0.8)
        spr.draw_disc(cx + (0.8 if state == "react" else 0.0), by - 25 + bob, 3.4, 3.8, PALE_STONE[1:], 3.2)
        bell_lift = lift * (1.2 if state == "react" else 0.8)
        spr.draw_capsule(cx + 3, by - 18 + bob, cx + 7, by - 16 + bob - bell_lift, 1.2, PALE_STONE[2:], 3.1)
        spr.draw_poly([(cx + 5, by - 18 + bob - bell_lift), (cx + 10, by - 18 + bob - bell_lift), (cx + 11, by - 12 + bob - bell_lift), (cx + 4, by - 12 + bob - bell_lift)], BRONZE_RAMP, 3.4)
        spr.set_px(int(round(cx + 7)), int(round(by - 12 + bob - bell_lift)), ECHO_CORE, 3.8, emissive=True)

    spr.add_outline()
    return spr


def build_props_and_npcs() -> None:
    prop_frames: List[Tuple[str, PixelSprite]] = []
    for i in range(6):
        prop_frames.append((f"shrine_{i}", _make_shrine(i)))
    prop_frames.extend([
        ("ruined_boat", _make_ruined_boat()),
        ("scratched_ledger", _make_scratched_ledger()),
        ("empty_house_lantern", _make_empty_house_lantern()),
        ("broken_portrait", _make_broken_portrait()),
        ("bell_rope_tree", _make_bell_rope_tree()),
        ("empty_chairs", _make_empty_chairs()),
        ("bellwright_workshop", _make_bellwright_workshop()),
        ("faceless_statue", _make_faceless_statue()),
        ("first_bell_monument", _make_first_bell_monument()),
    ])
    prop_frames.extend(_make_mechanism_props())
    pack_variable_atlas(prop_frames, os.path.join("public", "assets", "environments"), "props", max_width=512, padding=2, normal_strength=1.5)

    npc_frames: List[Tuple[str, PixelSprite]] = []
    for npc in ("iven", "orla", "nym", "ash_child"):
        for state in ("idle", "react", "talk"):
            for f in range(4):
                npc_frames.append((f"{npc}_{state}_{f}", _make_npc(npc, f, state)))
    pack_atlas(npc_frames, os.path.join("public", "assets", "characters"), "npcs", cols=12, padding=2, normal_strength=1.5)
    print("Regenerated v2 compact props and expressive NPCs atlases.")


if __name__ == "__main__":
    build_props_and_npcs()
