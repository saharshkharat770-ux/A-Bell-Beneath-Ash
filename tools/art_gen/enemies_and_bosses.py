"""All 12 Enemy Archetypes + 8 Boss Sheets (Refined v2) for A Bell Beneath Ash.
Organic asymmetrical dark-fantasy silhouettes, tattered cloak hems, articulated limbs,
ornate gothic armor/halos, sweeping crescent weapon arcs, and genuine death collapses.
"""

from __future__ import annotations
import math
import os
from typing import List, Tuple
from pixel_core import PixelSprite, RGB, RGBA, hex_rgba, pack_atlas, pack_variable_atlas

INK_RAMP: List[RGB] = [(18, 22, 30), (32, 38, 48), (52, 60, 74), (82, 94, 112)]
BONE_RAMP: List[RGB] = [(82, 78, 84), (132, 128, 134), (184, 180, 184), (228, 224, 226)]
VERDIGRIS: List[RGB] = [(22, 48, 45), (40, 82, 74), (68, 126, 112), (114, 174, 152)]
BRONZE: List[RGB] = [(58, 42, 24), (108, 78, 40), (166, 126, 64), (224, 184, 108)]
CRIMSON: List[RGB] = [(48, 15, 22), (96, 28, 40), (148, 46, 62), (206, 78, 94)]
EMBER: List[RGB] = [(118, 26, 14), (204, 70, 20), (255, 148, 42), (255, 226, 122)]
VIOLET: List[RGB] = [(44, 16, 40), (88, 30, 74), (148, 54, 114), (218, 108, 168)]
SEA_GLASS: List[RGB] = [(16, 40, 54), (32, 78, 98), (56, 130, 150), (108, 208, 214)]

ECHO_CORE: RGBA = hex_rgba("#d2fff6")
ECHO_MID: RGBA = hex_rgba("#5ce6d0")
AMBER_EYE: RGBA = hex_rgba("#ffcf5e")
RED_EYE: RGBA = hex_rgba("#ff4d5e")
GOLD_LIGHT: RGBA = hex_rgba("#ffe48c")


def _tattered_cloak(
    spr: PixelSprite,
    top_x: float,
    top_y: float,
    bot_y: float,
    top_w: float,
    bot_w: float,
    ramp: List[RGB],
    sway: float = 0.0,
    z: float = 2.4,
    tatters: int = 5,
) -> None:
    """Draw an organic flared gothic cloak with jagged tattered lower points."""
    pts: List[Tuple[float, float]] = [
        (top_x - top_w * 0.5, top_y),
        (top_x + top_w * 0.5, top_y),
        (top_x + bot_w * 0.5 + sway, bot_y - 3),
    ]
    for i in range(tatters, -1, -1):
        u = i / tatters
        px = (top_x - bot_w * 0.5 + sway * 0.6) + u * bot_w
        drop = 4.5 if (i % 2 == 0) else -3.5
        pts.append((px, bot_y + drop))
    pts.append((top_x - bot_w * 0.5 + sway * 0.4, bot_y - 2))
    spr.draw_poly(pts, ramp, z, fold_freq=0.0, dither=True)


def _swing_arc(
    spr: PixelSprite,
    cx: float,
    cy: float,
    r: float,
    a0: float,
    a1: float,
    thick: float,
    core: RGBA,
    mid: RGBA,
) -> None:
    steps = 90
    for i in range(steps + 1):
        t = i / steps
        ang = math.radians(a0 + (a1 - a0) * t)
        w = max(0.8, thick * math.sin(math.pi * (0.1 + 0.9 * t)))
        rs = max(4, int(math.ceil(w * 2.5)))
        for j in range(rs + 1):
            rt = j / rs
            rad = r - w * 0.6 + rt * w * 1.2
            px = int(round(cx + math.cos(ang) * rad))
            py = int(round(cy + math.sin(ang) * rad))
            spr.set_px(px, py, core if rt > 0.55 and t > 0.25 else mid, 5.1, emissive=True)


def _draw_enemy_frame(kind: str, state: str, f: int, total: int) -> PixelSprite:
    t = f / max(1, total)
    ph = t * math.tau
    w, h = (72, 68) if kind in ("pike_warden", "soot_bulwark", "hollow_knight", "hour_warden") else (56, 56)
    spr = PixelSprite(w, h)
    cx, by = w * 0.48, h - 6.0

    bob = math.sin(ph) * 1.4 if state in ("idle", "move") else 0.0
    lunge = 7.0 if (state == "attack" and f in (1, 2)) else (-4.0 if state == "telegraph" else 0.0)
    recoil = -4.5 if state == "hurt" else 0.0
    dead = t if state == "death" else 0.0
    lean = 0.0
    if dead > 0:
        bob += dead * 13.0
        lean = -dead * 48.0
    ox = cx + lunge + recoil
    stride = math.sin(ph) * (4.5 if state == "move" else 0.8)

    if kind == "salt_husk":
        # Hunched barnacle-encrusted drowned villager with jagged rags & mooring cleaver
        sh = by - 23 + bob
        spr.draw_capsule(ox - 3, by - 9, ox - 4 - stride, by, 1.8, VERDIGRIS[:3], 1.8)
        spr.draw_capsule(ox + 2, by - 9, ox + 3 + stride, by, 1.8, VERDIGRIS[:3], 1.8)
        _tattered_cloak(spr, ox - 1, sh, by - 5, 11, 16, VERDIGRIS, sway=-2.0 + lean * 0.1, z=2.5, tatters=4)
        # Hunched bony shoulders & jutting ribs
        spr.draw_disc(ox + 1, sh + 2, 6.0, 4.5, VERDIGRIS[1:], 2.8)
        spr.draw_disc(ox + 4, sh - 3, 4.0, 4.2, BONE_RAMP[:3], 3.2)
        spr.set_px(int(ox + 6), int(sh - 3), ECHO_CORE, 3.8, emissive=True)
        # Rusted cleaver swing
        ang = -105 if state == "telegraph" else (18 if state == "attack" else 52)
        rad = math.radians(ang)
        hx, hy = ox + 5 + math.cos(rad) * 8, sh + 4 + math.sin(rad) * 8
        spr.draw_capsule(ox + 3, sh + 3, hx, hy, 1.5, VERDIGRIS[1:], 3.3)
        spr.draw_poly([(hx, hy), (hx + 10, hy - 3), (hx + 9, hy + 5), (hx - 1, hy + 2)], INK_RAMP, 3.6)
        if state == "attack" and f == 1:
            _swing_arc(spr, ox + 5, sh + 3, 17, -70, 35, 2.8, ECHO_CORE, ECHO_MID)

    elif kind == "pike_warden":
        # Broad coastal sentinel in morion helm, ragged cloak, bronze tower shield & halberd
        sh = by - 31 + bob
        spr.draw_capsule(ox - 4, by - 10, ox - 5 - stride, by, 2.1, INK_RAMP, 1.8)
        spr.draw_capsule(ox + 4, by - 10, ox + 5 + stride, by, 2.1, INK_RAMP, 1.8)
        _tattered_cloak(spr, ox - 1, sh, by - 4, 14, 21, VERDIGRIS, sway=-3.0, z=2.5, tatters=5)
        spr.draw_disc(ox, sh + 1, 7.5, 4.5, BRONZE[:3], 2.9)
        # Pointed morion crest helm
        spr.draw_disc(ox + 1, sh - 6, 4.5, 4.5, BRONZE, 3.3)
        spr.draw_poly([(ox - 5, sh - 6), (ox + 7, sh - 6), (ox + 1, sh - 13)], BRONZE[1:], 3.5)
        spr.set_px(int(ox + 4), int(sh - 6), AMBER_EYE, 3.9, emissive=True)
        # Halberd thrust
        px = ox + (20 if state == "attack" else 4)
        py = sh + (3 if state == "attack" else -10)
        spr.draw_capsule(ox - 5, sh + 6, px, py, 1.4, INK_RAMP[1:], 3.3)
        spr.draw_poly([(px, py - 4), (px + 10, py), (px, py + 5)], BONE_RAMP, 3.7)
        if state == "attack" and f == 1:
            _swing_arc(spr, ox + 6, sh + 2, 21, -35, 25, 2.6, GOLD_LIGHT, AMBER_EYE)
        # Embossed tower shield
        sx = ox + (8 if state != "attack" else 1)
        spr.draw_poly([(sx - 3, by - 4), (sx + 5, by - 6), (sx + 5, sh - 2), (sx - 3, sh - 4)], BRONZE, 4.1)
        spr.draw_disc(sx + 1, sh + 12, 2.5, 3.5, VERDIGRIS[1:], 4.3)

    elif kind == "shore_spitter":
        # Creeping coastal brine-leech perched on gnarled driftwood limbs with luminous venom bladder
        sh = by - 20 + bob
        for lx in (-7, -2, 3, 8):
            spr.draw_capsule(ox + lx * 0.4, sh + 6, ox + lx + math.sin(ph + lx) * 2, by, 1.5, VERDIGRIS[:3], 1.8)
        spr.draw_disc(ox - 1, sh + 2, 8.5 + (2.0 if state == "telegraph" else 0.0), 7.5, VERDIGRIS, 2.8)
        spr.draw_disc(ox + 1, sh, 4.5, 4.0, [(34, 128, 114), (92, 230, 208), (210, 255, 246)], 3.4, emissive=True)
        # Fanged maw neck stretching forward
        spr.draw_capsule(ox + 3, sh - 2, ox + 10, sh - 6, 3.0, VERDIGRIS[1:], 3.3)
        spr.set_px(int(ox + 10), int(sh - 8), RED_EYE, 3.9, emissive=True)
        spr.set_px(int(ox + 12), int(sh - 5), BONE_RAMP[3] + (255,), 3.8)

    elif kind == "cinder_charger":
        sh = by - 16 + bob
        spr.draw_capsule(ox - 9, sh + 3, ox + 9, sh + 2, 5.2, INK_RAMP, 2.4)
        for lx in (-8, -3, 5, 9):
            spr.draw_capsule(ox + lx, sh + 5, ox + lx + math.sin(ph + lx) * 4, by, 1.6, INK_RAMP[:3], 2.0)
        spr.draw_disc(ox + 10, sh - 1, 4.8, 4.2, EMBER[:3], 3.1)
        spr.draw_capsule(ox + 11, sh - 4, ox + 18, sh - 10, 1.5, BRONZE[1:], 3.4)
        spr.set_px(int(ox + 12), int(sh - 2), AMBER_EYE, 3.8, emissive=True)

    elif kind == "soot_bulwark":
        sh = by - 32 + bob
        spr.draw_capsule(ox - 4, by - 9, ox - 4 - stride, by, 2.3, INK_RAMP, 1.8)
        spr.draw_capsule(ox + 4, by - 9, ox + 4 + stride, by, 2.3, INK_RAMP, 1.8)
        _tattered_cloak(spr, ox, sh, by - 6, 16, 22, INK_RAMP, sway=-2.5, z=2.5, tatters=4)
        spr.draw_disc(ox, sh + 2, 8.5, 5.5, INK_RAMP[1:], 3.0)
        spr.draw_disc(ox + 1, sh - 6, 5.4, 5.2, BRONZE, 3.3)
        spr.set_px(int(ox + 4), int(sh - 6), EMBER[3] + (255,), 3.9, emissive=True)
        sx = ox + (9 if state != "attack" else 2)
        spr.draw_poly([(sx - 3, by - 4), (sx + 6, by - 4), (sx + 6, sh - 2), (sx - 3, sh - 2)], BRONZE, 4.0)
        spr.draw_rect(int(sx), int(sh + 8), 4, 6, EMBER[2] + (255,), 4.2, emissive=True)
        mx = ox + (20 if state == "attack" else -4)
        my = sh + (14 if state == "attack" else -6)
        spr.draw_capsule(ox + 1, sh + 5, mx, my, 1.5, INK_RAMP[1:], 3.5)
        spr.draw_disc(mx, my, 4.5, 4.5, EMBER, 3.7)

    elif kind == "ash_bomber":
        flare = state in ("telegraph", "attack")
        r = 8.5 + (3.0 if flare else math.sin(ph) * 0.9)
        for lx in (-8, -3, 3, 8):
            spr.draw_capsule(ox + lx * 0.5, by - 6, ox + lx, by, 1.5, INK_RAMP, 1.9)
        spr.draw_disc(ox, by - 12 + bob, r, r * 0.88, EMBER if flare else INK_RAMP, 3.0, emissive=flare)
        spr.draw_disc(ox, by - 12 + bob, r * 0.45, r * 0.45, EMBER[1:], 3.6, emissive=True)

    elif kind == "cinder_wasp":
        cy = h * 0.44 + math.sin(ph * 2) * 3.5
        flap = math.sin(ph * 4) * 6.0
        spr.draw_poly([(ox - 4, cy - 3), (ox - 16, cy - 12 + flap), (ox - 11, cy - 2)], BRONZE[1:], 2.1)
        spr.draw_poly([(ox + 2, cy - 3), (ox - 9, cy - 15 - flap), (ox - 4, cy - 4)], BRONZE[1:], 2.1)
        spr.draw_disc(ox, cy, 6.2, 4.2, BRONZE, 3.0)
        spr.draw_capsule(ox + 4, cy + 1, ox + 14, cy + 4, 1.3, EMBER[1:], 3.4)
        spr.set_px(int(ox + 4), int(cy - 1), EMBER[3] + (255,), 3.8, emissive=True)

    elif kind == "thorn_crawler":
        sh = by - 18 + bob
        _tattered_cloak(spr, ox, sh, by - 2, 13, 20, CRIMSON[:3], sway=-2.0, z=2.5, tatters=5)
        spr.draw_disc(ox + 2, sh - 2, 4.8, 4.2, BONE_RAMP, 3.2)
        spr.draw_capsule(ox + 4, sh, ox + 16, sh - (8 if state == "telegraph" else -2), 1.6, CRIMSON[1:], 3.5)
        spr.set_px(int(ox + 5), int(sh - 3), RED_EYE, 3.8, emissive=True)

    elif kind == "mourning_weaver":
        cy = by - 22 + math.sin(ph) * 2.5
        ramp = BONE_RAMP if state != "telegraph" else SEA_GLASS
        _tattered_cloak(spr, ox, cy - 10, by - 2, 9, 17, ramp, sway=-3.5 + math.sin(ph) * 2, z=2.6, tatters=5)
        spr.draw_disc(ox, cy - 14, 4.0, 4.5, BONE_RAMP, 3.2)
        spr.draw_poly([(ox - 5, cy - 15), (ox + 3, cy - 16), (ox - 8, cy - 7)], CRIMSON[:3], 3.4)  # Mourning veil
        spr.set_px(int(ox + 3), int(cy - 14), ECHO_CORE, 3.8, emissive=True)
        spr.draw_capsule(ox + 3, cy - 5, ox + 14, cy - 3, 1.4, CRIMSON[1:], 3.5)

    elif kind == "hollow_knight":
        sh = by - 35 + bob
        spr.draw_capsule(ox - 4, by - 10, ox - 4 - stride, by, 2.0, BONE_RAMP[:3], 1.8)
        spr.draw_capsule(ox + 4, by - 10, ox + 4 + stride, by, 2.0, BONE_RAMP[:3], 1.8)
        _tattered_cloak(spr, ox, sh, by - 7, 14, 20, CRIMSON[:3], sway=-3.0, z=2.4, tatters=4)
        spr.draw_poly([(ox - 7, by - 14), (ox + 7, by - 14), (ox + 6, sh), (ox - 7, sh)], BONE_RAMP, 2.8, dither=True)
        spr.draw_disc(ox - 4, sh + 2, 4.0, 3.0, BONE_RAMP[1:], 3.1)
        spr.draw_disc(ox + 5, sh + 2, 4.0, 3.0, BONE_RAMP[1:], 3.1)
        spr.draw_poly([(ox - 4, sh - 1), (ox + 4, sh - 1), (ox + 2, sh - 12), (ox - 3, sh - 12)], BONE_RAMP[1:], 3.3)
        spr.set_px(int(ox + 2), int(sh - 7), RED_EYE, 3.9, emissive=True)
        ang = -115 if state == "telegraph" else (12 if state == "attack" else 55)
        r = math.radians(ang)
        sx, sy = ox + 4 + math.cos(r) * 22, sh + 4 + math.sin(r) * 22
        spr.draw_capsule(ox + 3, sh + 4, sx, sy, 2.1, INK_RAMP[1:], 3.6)
        if state == "attack" and f == 1:
            _swing_arc(spr, ox + 5, sh + 3, 22, -85, 30, 3.2, RED_EYE, CRIMSON[2] + (255,))

    elif kind == "glass_wraith":
        cy = h * 0.48 + math.sin(ph) * 3.0
        _tattered_cloak(spr, ox, cy - 9, cy + 18, 10, 16, SEA_GLASS, sway=-2.5, z=2.6, tatters=5)
        spr.draw_disc(ox, cy - 13, 4.5, 4.8, [(58, 134, 154), (106, 206, 212), (210, 255, 246)], 3.3, emissive=True)
        spr.draw_capsule(ox + 5, cy - 2, ox + 14, cy - 2, 1.5, BRONZE, 3.5)

    elif kind == "hour_warden":
        sh = by - 37 + bob
        spr.draw_capsule(ox - 5, by - 11, ox - 5 - stride, by, 2.3, VIOLET[:3], 1.9)
        spr.draw_capsule(ox + 5, by - 11, ox + 5 + stride, by, 2.3, VIOLET[:3], 1.9)
        _tattered_cloak(spr, ox, sh, by - 7, 16, 24, VIOLET, sway=-3.5, z=2.5, tatters=5)
        spr.draw_poly([(ox - 8, by - 14), (ox + 8, by - 14), (ox + 9, sh), (ox - 9, sh)], BRONZE, 2.9, dither=True)
        spr.draw_disc(ox - 6, sh + 1, 4.8, 3.8, BRONZE[1:], 3.2)
        spr.draw_disc(ox + 6, sh + 1, 4.8, 3.8, BRONZE[1:], 3.2)
        spr.draw_poly([(ox - 5, sh - 1), (ox + 5, sh - 1), (ox + 3, sh - 12), (ox - 3, sh - 12)], BRONZE[1:], 3.4)
        spr.set_px(int(ox + 2), int(sh - 6), VIOLET[3] + (255,), 3.9, emissive=True)
        mx = ox + (21 if state == "attack" else 8)
        my = sh + (18 if state == "attack" else -5)
        spr.draw_capsule(ox + 5, sh + 4, mx, my, 1.5, INK_RAMP[1:], 3.6)
        spr.draw_poly([(mx - 4, my - 4), (mx + 4, my - 4), (mx + 6, my + 5), (mx - 6, my + 5)], BRONZE, 3.8)
        if state == "attack" and f == 1:
            _swing_arc(spr, ox + 6, sh + 2, 23, -75, 40, 3.2, GOLD_LIGHT, VIOLET[3] + (255,))

    if dead > 0.45:
        spr.set_px(int(ox), int(by - 8), ECHO_CORE, 5.0, emissive=True)
    spr.add_outline()
    return spr


def _draw_boss_frame(boss_id: str, state: str, f: int, total: int) -> PixelSprite:
    t = f / max(1, total)
    ph = t * math.tau
    W, H = 160, 140
    spr = PixelSprite(W, H)
    cx, by = 78.0, 128.0
    bob = math.sin(ph) * 2.2
    dead = t if state == "death" else 0.0
    windup = -1.0 if state == "telegraph" else (1.0 if state == "attack" else 0.0)
    ox = cx + windup * 6.0
    if dead > 0:
        bob += dead * 26.0
        ox -= dead * 10.0

    if boss_id == "ferryman":
        # THE DROWNED FERRYMAN: towering hunched toll-keeper, diving-bell helm, tattered kelp shroud, giant chained bell-oar
        sh_y = by - 68 + bob
        _tattered_cloak(spr, ox - 2, sh_y, by - 3 - dead * 8, 28, 48, VERDIGRIS, sway=-5.0 + windup * 3, z=2.3, tatters=7)
        _tattered_cloak(spr, ox, sh_y + 10, by - 8 - dead * 8, 20, 34, INK_RAMP[:3], sway=-2.5, z=2.6, tatters=5)
        # Massive hunched bronze pauldrons + draped chest chain
        spr.draw_disc(ox - 14, sh_y + 3, 10, 7.5, BRONZE, 3.3)
        spr.draw_disc(ox + 13, sh_y + 5, 10, 7.5, BRONZE, 3.3)
        spr.draw_capsule(ox - 12, sh_y + 12, ox + 12, sh_y + 20, 2.2, BRONZE[1:], 3.5)
        # Hanging harbor lantern on left waist
        spr.draw_disc(ox - 18, sh_y + 28, 4.0, 5.0, [(34, 128, 114), (92, 230, 208), (210, 255, 246)], 3.8, emissive=(dead < 0.7))
        # Corroded diving-bell helm with brass cage bars & triple glowing eye slits
        spr.draw_disc(ox + 1, sh_y - 12 + dead * 6, 12.5, 13.5, BRONZE, 3.6)
        spr.draw_rect(int(ox - 4), int(sh_y - 16 + dead * 6), 12, 7, (12, 14, 18, 255), 3.8)
        if dead < 0.7:
            for ex in (-1, 3, 6):
                spr.set_px(int(ox + ex), int(sh_y - 13), ECHO_CORE, 4.2, emissive=True)
        # Giant Bell-Oar sweeping cleanly
        ang = -125 if state == "telegraph" else (12 if state == "attack" else (48 if state == "phase2" else 72))
        r = math.radians(ang)
        hx, hy = ox + 13, sh_y + 15
        tip_x, tip_y = hx + math.cos(r) * 56, hy + math.sin(r) * 56
        spr.draw_capsule(hx - math.cos(r) * 18, hy - math.sin(r) * 18, tip_x, tip_y, 2.6, INK_RAMP[1:], 3.9)
        spr.draw_poly([(tip_x - 8, tip_y - 7), (tip_x + 10, tip_y - 7), (tip_x + 13, tip_y + 12), (tip_x - 11, tip_y + 12)], BRONZE, 4.2)
        spr.draw_disc(tip_x, tip_y + 12, 4, 4, [ECHO_MID[:3], ECHO_CORE[:3]], 4.4, emissive=True)
        if state == "attack" and f in (1, 2):
            _swing_arc(spr, hx, hy, 54, -95, 32, 5.2, ECHO_CORE, ECHO_MID)

    elif boss_id == "brass_widow":
        cy = by - 58 + bob * 1.4
        for sx in (ox - 26, ox + 26):
            spr.draw_capsule(sx, 0, sx, cy - 12, 2.0, INK_RAMP[1:], 2.0)
        spr.draw_disc(ox - 16, cy - 10, 22, 18, BRONZE, 2.8)
        spr.draw_disc(ox - 16, cy - 10, 11, 10, EMBER, 3.2, emissive=(dead < 0.7))
        for side in (-1, 1):
            for idx, span in enumerate((26, 40, 52)):
                kx = ox + side * (span * 0.7)
                ky = cy - 18 + idx * 10 + math.sin(ph + idx) * 4
                fx = ox + side * span
                fy = by - (8 if state == "attack" and idx == 2 else 0)
                spr.draw_capsule(ox + side * 6, cy, kx, ky, 2.5, BRONZE, 3.4)
                spr.draw_capsule(kx, ky, fx, fy, 2.0, INK_RAMP, 3.4)
        spr.draw_disc(ox + 14, cy + 4, 11, 10, BRONZE, 3.7)
        spr.set_px(int(ox + 18), int(cy + 2), EMBER[3] + (255,), 4.1, emissive=True)
        spr.draw_poly([(ox + 22, cy + 4), (ox + 54, cy - 6 + windup * 10), (ox + 34, cy + 12)], BRONZE[1:], 4.0)
        if state == "attack" and f in (1, 2):
            _swing_arc(spr, ox + 22, cy + 4, 34, -45, 45, 4.2, GOLD_LIGHT, EMBER[2] + (255,))

    elif boss_id == "thorn_shepherd":
        sh_y = by - 78 + bob
        _tattered_cloak(spr, ox, sh_y, by - 3 - dead * 8, 28, 48, BONE_RAMP[:3], sway=-4.0, z=2.4, tatters=7)
        _tattered_cloak(spr, ox, sh_y + 12, by - 14 - dead * 8, 22, 34, CRIMSON[:3], sway=-2.0, z=2.8, tatters=6)
        spr.draw_disc(ox, sh_y - 12, 10, 11, BONE_RAMP, 3.3)
        # Gnarled branching petrified stag antlers
        for s in (-1, 1):
            spr.draw_capsule(ox + s * 5, sh_y - 19, ox + s * 18, sh_y - 34, 2.3, BONE_RAMP[1:], 3.5)
            spr.draw_capsule(ox + s * 18, sh_y - 34, ox + s * 28, sh_y - 46, 1.8, BONE_RAMP[1:], 3.5)
            spr.draw_capsule(ox + s * 14, sh_y - 29, ox + s * 12, sh_y - 42, 1.4, BONE_RAMP[2:], 3.5)
            spr.draw_capsule(ox + s * 21, sh_y - 37, ox + s * 32, sh_y - 34, 1.3, BONE_RAMP[2:], 3.5)
        spr.set_px(int(ox + 4), int(sh_y - 12), RED_EYE, 3.8, emissive=(dead < 0.7))
        # Connected curved shepherd bell-crook staff
        sx = ox + 28 + windup * 12
        top_cy = sh_y - 24
        spr.draw_capsule(ox + 16, sh_y + 10, sx, by - 4, 2.2, BONE_RAMP, 3.7)
        spr.draw_capsule(ox + 16, sh_y + 10, sx, top_cy, 2.2, BONE_RAMP, 3.7)
        spr.draw_capsule(sx, top_cy, sx + 12, top_cy - 6, 2.0, BRONZE, 3.8)
        spr.draw_capsule(sx + 12, top_cy - 6, sx + 14, top_cy + 4, 1.4, BRONZE[1:], 3.8)
        spr.draw_poly([(sx + 8, top_cy + 3), (sx + 20, top_cy + 3), (sx + 22, top_cy + 15), (sx + 6, top_cy + 15)], VERDIGRIS, 4.0)
        if state == "attack" and f in (1, 2):
            _swing_arc(spr, ox + 18, sh_y + 6, 42, -75, 45, 4.2, RED_EYE, CRIMSON[2] + (255,))

    elif boss_id == "pale_archivist":
        cy = by - 64 + math.sin(ph) * 4.5
        _tattered_cloak(spr, ox, cy - 18, by - 6, 20, 38, SEA_GLASS, sway=-3.5, z=2.6, tatters=7)
        spr.draw_disc(ox, cy - 26, 9, 10, BONE_RAMP, 3.4)
        spr.draw_capsule(ox - 9, cy - 28, ox + 9, cy - 28, 2.2, CRIMSON, 3.8)
        for i in range(4):
            ang = ph + i * math.pi * 0.5
            px = ox + math.cos(ang) * (44 if state != "attack" else 56)
            py = cy - 6 + math.sin(ang) * 26
            spr.draw_poly([(px, py - 9), (px + 7, py), (px, py + 9), (px - 7, py)], [(58, 134, 154), (106, 206, 212), (210, 255, 246)], 4.0, emissive=(dead < 0.7))

    elif boss_id == "registrar":
        # THE REGISTRAR: winged bronze astrolabe halo, layered tattered crimson-violet vestments, veiled clockwork mask & great censer-scythe
        sh_y = by - 80 + bob
        # Ornate clockwork ring halo behind crown
        for deg in range(0, 360, 12):
            r = math.radians(deg)
            hx = int(round(ox + math.cos(r) * 24))
            hy = int(round(sh_y - 14 + math.sin(r) * 24))
            spr.set_px(hx, hy, (224, 184, 108, 255) if deg % 24 == 0 else (166, 126, 64, 255), 1.8)
        # Layered liturgical robes with asymmetric shoulder mantle & tattered hems (NO zebra stripes!)
        _tattered_cloak(spr, ox, sh_y, by - 3 - dead * 8, 26, 48, VIOLET, sway=-4.5 + windup * 3, z=2.5, tatters=7)
        _tattered_cloak(spr, ox, sh_y + 4, by - 22 - dead * 8, 22, 34, CRIMSON, sway=-2.5, z=2.9, tatters=5)
        # Gilded bronze liturgical shoulder stole & high collar
        spr.draw_poly([(ox - 18, sh_y + 12), (ox + 18, sh_y + 12), (ox + 15, sh_y - 4), (ox - 15, sh_y - 4)], BRONZE, 3.3, dither=True)
        spr.draw_poly([(ox - 6, sh_y + 12), (ox + 6, sh_y + 12), (ox + 3, sh_y + 46), (ox - 3, sh_y + 46)], BRONZE[1:], 3.4)
        # Obscured astrolabe mask & glowing timepiece eye
        spr.draw_disc(ox, sh_y - 13, 10, 12, BRONZE, 3.7)
        spr.draw_disc(ox, sh_y - 13, 5.5, 5.5, [(24, 18, 30)], 3.9)
        if dead < 0.7:
            spr.set_px(int(ox + 2), int(sh_y - 13), VIOLET[3] + (255,), 4.3, emissive=True)
        # Sweeping Great Censer-Scythe
        ang = -120 if state == "telegraph" else (10 if state == "attack" else 56)
        r = math.radians(ang)
        tip_x, tip_y = ox + 12 + math.cos(r) * 58, sh_y + 12 + math.sin(r) * 58
        spr.draw_capsule(ox - 12, sh_y + 20, tip_x, tip_y, 2.1, BRONZE, 4.0)
        spr.draw_poly([(tip_x, tip_y), (tip_x + 24, tip_y + 10), (tip_x + 8, tip_y + 26)], BONE_RAMP, 4.2)
        if state == "attack" and f in (1, 2):
            _swing_arc(spr, ox + 12, sh_y + 12, 56, -95, 36, 5.5, GOLD_LIGHT, VIOLET[3] + (255,))

    elif boss_id == "hollow_penitent":
        sh_y = by - 72 + bob
        _tattered_cloak(spr, ox, sh_y, by - 3, 28, 46, INK_RAMP, sway=-4.0, z=2.6, tatters=6)
        spr.draw_disc(ox, sh_y - 10, 10, 12, BONE_RAMP, 3.4)
        spr.draw_poly([(ox + 12, by - 4), (ox + 30, by - 4), (ox + 30, sh_y - 18), (ox + 12, sh_y - 18)], BONE_RAMP[:3], 3.8)

    elif boss_id == "unnamed_chorister":
        cy = by - 62 + bob * 1.4
        _tattered_cloak(spr, ox, cy - 20, by - 4, 20, 34, SEA_GLASS, sway=-4.0, z=2.6, tatters=6)
        for bx in (-22, 0, 22):
            spr.draw_poly([(ox + bx - 6, cy - 26), (ox + bx + 6, cy - 26), (ox + bx + 8, cy - 14), (ox + bx - 8, cy - 14)], BRONZE, 3.6)

    elif boss_id == "first_listener":
        # FINAL ENCOUNTER: Seraphic Echo-Salt resonance entity rising from shattered bell-crown, 4 feathered tattered wings
        cy = by - 68 + math.sin(ph) * 4.0
        wing_ramp = VIOLET if state == "phase2" else SEA_GLASS
        for side in (-1, 1):
            for tier, dy_off in enumerate((-22, 2)):
                span = 54 - tier * 10
                wy = cy + dy_off + math.sin(ph + tier) * 4.0
                # Multi-feathered jagged wing tips (NOT solid trapezoids!)
                wing_pts = [
                    (ox + side * 10, wy),
                    (ox + side * span, wy - 20),
                    (ox + side * (span - 8), wy - 6),
                    (ox + side * (span + 2), wy + 4),
                    (ox + side * (span - 14), wy + 12),
                    (ox + side * 12, wy + 14),
                ]
                spr.draw_poly(wing_pts, wing_ramp, 2.4 - tier * 0.2, fold_freq=0.0, dither=True)
        # Central shattered bell-vessel torso & luminous ribcage core
        _tattered_cloak(spr, ox, cy - 18, by - 6, 22, 34, BRONZE, sway=-2.0, z=3.1, tatters=5)
        spr.draw_poly([(ox - 16, cy - 24), (ox + 16, cy - 24), (ox + 12, cy - 38), (ox - 12, cy - 38)], BRONZE[1:], 3.5)
        if dead < 0.7:
            spr.draw_disc(ox, cy - 34, 11, 12, [(58, 134, 154), (106, 206, 212), (210, 255, 246)], 4.0, emissive=True)
            spr.draw_disc(ox, cy - 4, 8, 9, [(92, 230, 208), (210, 255, 246)], 4.2, emissive=True)
        if state == "attack" and f in (1, 2):
            _swing_arc(spr, ox, cy - 4, 48, -140, 140, 4.0, ECHO_CORE, ECHO_MID)

    if state == "hurt":
        spr.draw_disc(ox, by - 52, 7, 7, [(255, 225, 225)], 5.0, emissive=True)
    if dead > 0.35:
        for deg in range(0, 360, 24):
            r = math.radians(deg)
            spr.set_px(int(ox + math.cos(r) * dead * 42), int(by - 48 + math.sin(r) * dead * 42), ECHO_CORE, 5.3, emissive=True)

    spr.add_outline()
    return spr


def build_enemies_and_bosses() -> None:
    enemy_kinds = [
        "salt_husk", "pike_warden", "shore_spitter",
        "cinder_charger", "soot_bulwark", "ash_bomber", "cinder_wasp",
        "thorn_crawler", "mourning_weaver", "hollow_knight",
        "glass_wraith", "hour_warden",
    ]
    enemy_states = [("idle", 3), ("move", 4), ("telegraph", 2), ("attack", 3), ("hurt", 2), ("death", 3)]
    eframes: List[Tuple[str, PixelSprite]] = []
    for k in enemy_kinds:
        for st, cnt in enemy_states:
            for f in range(cnt):
                eframes.append((f"{k}_{st}_{f}", _draw_enemy_frame(k, st, f, cnt)))
    pack_variable_atlas(eframes, os.path.join("public", "assets", "enemies"), "enemies_world", max_width=768, padding=2, normal_strength=1.5)

    boss_ids = [
        "ferryman", "brass_widow", "thorn_shepherd", "pale_archivist",
        "registrar", "hollow_penitent", "unnamed_chorister", "first_listener",
    ]
    boss_states = [("idle", 4), ("telegraph", 3), ("attack", 4), ("phase2", 3), ("hurt", 2), ("death", 4)]
    b_dir = os.path.join("public", "assets", "bosses")
    for bid in boss_ids:
        bframes: List[Tuple[str, PixelSprite]] = []
        for st, cnt in boss_states:
            for f in range(cnt):
                bframes.append((f"{bid}_{st}_{f}", _draw_boss_frame(bid, st, f, cnt)))
        pack_atlas(bframes, b_dir, f"boss_{bid}", cols=7, padding=2, normal_strength=1.6)

    print("Regenerated v2 refined enemies and 8 bosses.")


if __name__ == "__main__":
    build_enemies_and_bosses()
