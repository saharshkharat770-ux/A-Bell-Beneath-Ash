"""Environment, ornate gothic parallax layers, and normal-mapped modular 16x16 tilesets
for A Bell Beneath Ash (Refined v2).
"""

from __future__ import annotations
import math
import os
import random
from typing import Dict, List, Sequence, Tuple
from PIL import Image, ImageDraw
from pixel_core import BAYER_4X4, PixelSprite, RGB, lerp_rgb

REGION_THEMES: Dict[str, dict] = {
    "quay": {
        "sky_top": (12, 18, 28),
        "sky_bot": (36, 51, 69),
        "horizon_glow": (96, 126, 148),
        "arch_far": (22, 31, 44),
        "arch_mid": (31, 43, 59),
        "mid_fg": (17, 24, 34),
        "stone": [(24, 30, 39), (38, 47, 60), (56, 68, 84), (82, 98, 116)],
        "trim": [(34, 58, 54), (52, 86, 78), (74, 118, 106)],
        "wood": [(38, 28, 22), (60, 44, 34), (86, 63, 47)],
        "accent": (92, 230, 208),
        "lamp": (255, 182, 76),
        "hazard": [(46, 52, 60), (96, 108, 118), (168, 182, 192)],
    },
    "cinder": {
        "sky_top": (18, 13, 16),
        "sky_bot": (52, 26, 22),
        "horizon_glow": (176, 72, 32),
        "arch_far": (30, 21, 23),
        "arch_mid": (44, 30, 31),
        "mid_fg": (22, 15, 17),
        "stone": [(23, 19, 23), (40, 32, 36), (62, 50, 54), (92, 75, 76)],
        "trim": [(88, 58, 26), (138, 92, 40), (196, 138, 62)],
        "wood": [(54, 38, 24), (88, 62, 34), (130, 92, 48)],
        "accent": (255, 178, 56),
        "lamp": (255, 122, 40),
        "hazard": [(154, 32, 18), (226, 86, 22), (255, 192, 64)],
    },
    "orchard": {
        "sky_top": (30, 33, 42),
        "sky_bot": (76, 81, 95),
        "horizon_glow": (146, 150, 164),
        "arch_far": (46, 49, 59),
        "arch_mid": (60, 62, 73),
        "mid_fg": (33, 35, 44),
        "stone": [(42, 41, 47), (66, 64, 72), (98, 95, 104), (138, 134, 142)],
        "trim": [(138, 136, 144), (186, 184, 192), (228, 226, 232)],
        "wood": [(78, 74, 80), (118, 114, 120), (168, 164, 170)],
        "accent": (171, 59, 76),
        "lamp": (232, 236, 245),
        "hazard": [(56, 24, 34), (108, 38, 54), (168, 58, 76)],
    },
    "archive": {
        "sky_top": (8, 18, 28),
        "sky_bot": (21, 52, 70),
        "horizon_glow": (64, 154, 158),
        "arch_far": (14, 34, 47),
        "arch_mid": (22, 49, 66),
        "mid_fg": (10, 24, 34),
        "stone": [(18, 34, 46), (31, 56, 72), (48, 84, 102), (76, 122, 140)],
        "trim": [(112, 92, 44), (168, 138, 66), (218, 184, 96)],
        "wood": [(34, 58, 72), (54, 90, 108), (86, 134, 152)],
        "accent": (92, 230, 208),
        "lamp": (138, 248, 232),
        "hazard": [(24, 72, 86), (52, 148, 156), (136, 238, 228)],
    },
    "belfry": {
        "sky_top": (16, 11, 22),
        "sky_bot": (50, 25, 44),
        "horizon_glow": (152, 58, 96),
        "arch_far": (27, 18, 35),
        "arch_mid": (41, 28, 51),
        "mid_fg": (19, 13, 25),
        "stone": [(24, 19, 31), (42, 34, 52), (66, 54, 80), (98, 82, 114)],
        "trim": [(98, 76, 38), (150, 118, 56), (206, 168, 86)],
        "wood": [(62, 46, 28), (104, 78, 44), (156, 122, 68)],
        "accent": (240, 110, 155),
        "lamp": (255, 210, 116),
        "hazard": [(92, 24, 52), (168, 48, 92), (242, 114, 158)],
    },
}


def _draw_seamless_poly(img: Image.Image, pts: Sequence[Tuple[float, float]], fill: Tuple[int, ...]) -> None:
    w, _ = img.size
    draw = ImageDraw.Draw(img)
    col = fill if len(fill) == 4 else fill + (255,)
    for shift in (-w, 0, w):
        draw.polygon([(px + shift, py) for px, py in pts], fill=col)


def _draw_seamless_rect(img: Image.Image, x: int, y: int, rw: int, rh: int, fill: Tuple[int, ...]) -> None:
    w, _ = img.size
    draw = ImageDraw.Draw(img)
    col = fill if len(fill) == 4 else fill + (255,)
    for shift in (-w, 0, w):
        draw.rectangle([x + shift, y, x + shift + rw - 1, y + rh - 1], fill=col)


def _draw_seamless_line(img: Image.Image, x0: int, y0: int, x1: int, y1: int, fill: Tuple[int, ...], width: int = 1) -> None:
    w, _ = img.size
    draw = ImageDraw.Draw(img)
    col = fill if len(fill) == 4 else fill + (255,)
    for shift in (-w, 0, w):
        draw.line([(x0 + shift, y0), (x1 + shift, y1)], fill=col, width=width)


def _draw_gothic_house_silhouette(
    img: Image.Image,
    x: int,
    base_y: int,
    width: int,
    wall_h: int,
    roof_h: int,
    body_col: RGB,
    rim_col: RGB,
    lamp_col: RGB,
    lit: bool,
    has_bell: bool,
) -> None:
    """Detailed gothic coastal gable house with overhanging eaves, chimney, mullions & dock pilings."""
    top_y = base_y - wall_h
    ridge_x = x + width // 2
    peak_y = top_y - roof_h

    # Wooden dock pilings under house
    for px in range(x + 6, x + width - 4, 14):
        _draw_seamless_rect(img, px, base_y, 4, 360 - base_y, lerp_rgb(body_col, (8, 10, 14), 0.35))

    # Stone foundation & timbered upper story
    _draw_seamless_rect(img, x, base_y - 18, width, 18, rim_col)
    _draw_seamless_rect(img, x + 2, top_y, width - 4, wall_h - 18, body_col)
    _draw_seamless_poly(img, [(x + 2, top_y), (ridge_x, peak_y), (x + width - 2, top_y)], body_col)

    # Stepped gable eaves & ridge crossbeam
    _draw_seamless_line(img, x - 4, top_y + 2, ridge_x, peak_y - 2, rim_col, width=2)
    _draw_seamless_line(img, x + width + 4, top_y + 2, ridge_x, peak_y - 2, rim_col, width=2)
    _draw_seamless_rect(img, ridge_x - 2, peak_y - 10, 4, 10, rim_col)

    # Tall crooked stone chimney
    _draw_seamless_rect(img, x + width - 16, peak_y + 6, 8, roof_h // 2 + 10, body_col)
    _draw_seamless_rect(img, x + width - 18, peak_y + 4, 12, 3, rim_col)

    # Timber half-frame crossbeams
    _draw_seamless_rect(img, x + 2, top_y + wall_h // 2, width - 4, 2, rim_col)
    _draw_seamless_rect(img, x + 5, top_y, 2, wall_h, rim_col)
    _draw_seamless_rect(img, x + width - 7, top_y, 2, wall_h, rim_col)

    # Pointed lancet window + mullion cross
    wx = ridge_x - 5
    wy = top_y + 10
    win_col = lamp_col if lit else lerp_rgb(body_col, rim_col, 0.45)
    _draw_seamless_rect(img, wx - 1, wy - 1, 12, 18, rim_col)
    _draw_seamless_rect(img, wx, wy, 10, 16, win_col)
    _draw_seamless_rect(img, wx + 4, wy, 2, 16, body_col)
    _draw_seamless_rect(img, wx, wy + 7, 10, 2, body_col)
    if lit:
        # Subtle warm window halo on wet pier below
        _draw_seamless_rect(img, wx - 2, base_y + 4, 14, 2, lerp_rgb(body_col, lamp_col, 0.32))

    # Hanging exterior harbor bell bracket
    if has_bell:
        bx = x + width + 2
        by = top_y + 6
        _draw_seamless_rect(img, bx - 4, by, 12, 2, rim_col)
        _draw_seamless_poly(img, [(bx + 4, by + 2), (bx + 8, by + 2), (bx + 10, by + 11), (bx + 2, by + 11)], rim_col)


def generate_region_backgrounds(region: str, out_dir: str) -> None:
    os.makedirs(out_dir, exist_ok=True)
    th = REGION_THEMES[region]
    W, H = 640, 360

    # --- Layer 0: Windswept Layered Sky & Distant Landmark ---
    sky = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    sp = sky.load()
    assert sp is not None
    for y in range(H):
        t = y / (H - 1)
        base = lerp_rgb(th["sky_top"], th["sky_bot"], t ** 0.85)
        glow_band = math.exp(-((y - 230) / 52.0) ** 2) * 0.46
        col = lerp_rgb(base, th["horizon_glow"], glow_band)
        # Horizontal windswept cloud ribbons (layered strata, Bayer dithered edge)
        stratum = (
            math.sin(x_phase := (y * 0.085)) * 0.5
            + math.cos(y * 0.037) * 0.5
        )
        for x in range(W):
            drift = math.sin(x * math.tau / W * 2.0 + y * 0.04) * 0.45 + math.sin(x * math.tau / W * 5.0 - y * 0.02) * 0.35
            cloud_val = (stratum + drift) * 0.5 + 0.5
            if y < 225:
                dither_thresh = BAYER_4X4[y & 3][x & 3]
                if cloud_val > 0.62 + dither_thresh * 0.24:
                    c = lerp_rgb(col, th["horizon_glow"], 0.16)
                elif cloud_val < 0.30 - dither_thresh * 0.15:
                    c = lerp_rgb(col, th["sky_top"], 0.22)
                else:
                    c = col
            else:
                # Rippling dark water/ash horizon below y=245
                ripple = math.sin(x * math.tau / W * 6.0 + y * 0.7) * 0.5 + 0.5
                if y >= 250 and ripple > 0.72:
                    c = lerp_rgb(col, th["horizon_glow"], 0.12)
                else:
                    c = col
            sp[x, y] = c + (255,)

    draw_sky = ImageDraw.Draw(sky)
    if region == "quay":
        # Pale veiled moon + distant Hollow Belfry spire silhouette piercing storm clouds
        draw_sky.ellipse([482, 42, 524, 84], fill=lerp_rgb(th["sky_bot"], (220, 232, 240), 0.5) + (255,))
        draw_sky.ellipse([490, 44, 526, 80], fill=lerp_rgb(th["sky_top"], th["sky_bot"], 0.35) + (255,))
        tower_col = lerp_rgb(th["sky_bot"], th["arch_far"], 0.72)
        _draw_seamless_poly(sky, [(296, 250), (305, 114), (318, 62), (331, 114), (340, 250)], tower_col)
        _draw_seamless_rect(sky, 315, 48, 6, 16, tower_col)
        _draw_seamless_rect(sky, 310, 54, 16, 3, tower_col)
        # Sea horizon mist strip
        _draw_seamless_rect(sky, 0, 246, W, 3, lerp_rgb(th["sky_bot"], th["horizon_glow"], 0.35))
    elif region == "cinder":
        for cx in (100, 290, 490):
            _draw_seamless_poly(sky, [(cx - 20, 360), (cx - 11, 88), (cx + 11, 88), (cx + 20, 360)], th["arch_far"])
            _draw_seamless_rect(sky, cx - 13, 84, 26, 5, th["arch_mid"])
            _draw_seamless_rect(sky, cx - 7, 74, 14, 10, th["horizon_glow"])
    elif region == "orchard":
        draw_sky.ellipse([270, 52, 336, 118], fill=lerp_rgb(th["sky_bot"], (240, 240, 246), 0.45) + (255,))
        _draw_seamless_poly(sky, [(494, 360), (508, 128), (528, 84), (548, 128), (562, 360)], th["arch_far"])
    elif region == "archive":
        for sx in (80, 245, 425, 565):
            _draw_seamless_poly(sky, [(sx, 0), (sx + 32, 0), (sx + 92, 360), (sx + 16, 360)], lerp_rgb(th["sky_bot"], th["horizon_glow"], 0.25))
    elif region == "belfry":
        draw_sky.ellipse([268, 28, 372, 132], fill=th["horizon_glow"] + (255,))
        draw_sky.ellipse([277, 37, 363, 123], fill=th["sky_top"] + (255,))

    sky.save(os.path.join(out_dir, f"bg_{region}_sky.png"), optimize=True)

    # --- Layer 1: Monumental Gothic Architectural Background ---
    arch = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    acol = th["arch_far"]
    amid = th["arch_mid"]
    rim = lerp_rgb(amid, th["horizon_glow"], 0.35)

    if region == "quay":
        # Gothic coastal stone viaduct with pointed lancet arches & bridge piers
        _draw_seamless_rect(arch, 0, 198, W, 10, amid)
        _draw_seamless_rect(arch, 0, 194, W, 3, rim)
        for i in range(0, W, 80):
            _draw_seamless_rect(arch, i + 4, 208, 16, 152, acol)
            _draw_seamless_poly(arch, [(i + 20, 232), (i + 44, 208), (i + 68, 232), (i + 68, 208), (i + 20, 208)], acol)
            _draw_seamless_rect(arch, i + 8, 186, 8, 8, amid)
        # Coastal ruined lighthouse & bell tower
        _draw_seamless_poly(arch, [(144, 360), (153, 104), (168, 70), (183, 104), (192, 360)], amid)
        _draw_seamless_rect(arch, 151, 120, 34, 4, rim)
        _draw_seamless_rect(arch, 163, 98, 10, 18, th["lamp"])
        # Ruined cathedral nave with flying buttresses
        _draw_seamless_poly(arch, [(406, 360), (406, 138), (446, 84), (486, 138), (486, 360)], amid)
        _draw_seamless_poly(arch, [(386, 208), (406, 158), (406, 174), (392, 208)], acol)
        _draw_seamless_poly(arch, [(506, 208), (486, 158), (486, 174), (500, 208)], acol)
        _draw_seamless_rect(arch, 441, 128, 10, 42, th["sky_bot"])
        _draw_seamless_rect(arch, 445, 128, 2, 42, rim)
    elif region == "cinder":
        for i in range(0, W, 128):
            _draw_seamless_rect(arch, i + 12, 62, 20, 298, acol)
            _draw_seamless_rect(arch, i + 88, 84, 16, 276, acol)
            _draw_seamless_poly(arch, [(i, 114), (i + 64, 68), (i + 128, 114), (i + 128, 132), (i, 132)], amid)
            _draw_seamless_rect(arch, i + 44, 212, 24, 52, th["horizon_glow"])
            _draw_seamless_rect(arch, i + 54, 212, 4, 52, acol)
    elif region == "orchard":
        for i in range(0, W, 160):
            _draw_seamless_poly(arch, [(i + 48, 360), (i + 58, 160), (i + 24, 84), (i + 52, 116), (i + 74, 62), (i + 96, 118), (i + 128, 86), (i + 94, 164), (i + 106, 360)], acol)
            _draw_seamless_poly(arch, [(i + 120, 360), (i + 120, 198), (i + 140, 164), (i + 160, 198), (i + 160, 360)], amid)
            _draw_seamless_rect(arch, i + 137, 196, 6, 36, th["sky_bot"])
    elif region == "archive":
        for i in range(0, W, 128):
            _draw_seamless_rect(arch, i + 8, 36, 18, 324, acol)
            _draw_seamless_poly(arch, [(i + 26, 126), (i + 64, 56), (i + 102, 126), (i + 102, 36), (i + 26, 36)], amid)
            _draw_seamless_rect(arch, i + 52, 114, 24, 98, rim)
            _draw_seamless_rect(arch, i + 62, 114, 4, 98, acol)
    elif region == "belfry":
        for i in range(0, W, 160):
            _draw_seamless_poly(arch, [(i + 10, 360), (i + 22, 46), (i + 44, 46), (i + 58, 360)], acol)
            _draw_seamless_poly(arch, [(i + 78, 22), (i + 108, 22), (i + 130, 112), (i + 56, 112)], amid)
            _draw_seamless_rect(arch, i + 91, 0, 4, 360, rim)

    arch.save(os.path.join(out_dir, f"bg_{region}_arch.png"), optimize=True)

    # --- Layer 2: Midground Storytelling Silhouettes ---
    mid = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    mcol = th["mid_fg"]
    m_rim = lerp_rgb(mcol, th["horizon_glow"], 0.25)

    if region == "quay":
        # Continuous timber pier deck across water at y=286 + gothic gabled harbor cottages
        _draw_seamless_rect(mid, 0, 286, W, 6, m_rim)
        _draw_seamless_rect(mid, 0, 292, W, 5, mcol)
        for px in range(10, W, 42):
            _draw_seamless_rect(mid, px, 292, 6, 68, mcol)
        # Asymmetric varied coastal village silhouettes (NOT giant flat blocks!)
        specs = [
            (18, 286, 66, 62, 34, True, True),
            (142, 286, 54, 48, 28, False, False),
            (256, 286, 78, 74, 40, True, True),
            (396, 286, 58, 52, 30, False, True),
            (516, 286, 72, 66, 36, True, False),
        ]
        for hx, hy, hw, wh, rh, lit, bell in specs:
            _draw_gothic_house_silhouette(mid, hx, hy, hw, wh, rh, mcol, m_rim, th["lamp"], lit, bell)
    elif region == "cinder":
        for i in range(0, W, 160):
            _draw_seamless_rect(mid, i + 36, 0, 4, 210, mcol)
            _draw_seamless_poly(mid, [(i + 24, 210), (i + 52, 210), (i + 48, 242), (i + 28, 242)], m_rim)
            _draw_seamless_rect(mid, i + 116, 0, 4, 175, mcol)
            _draw_seamless_rect(mid, 0, 268, W, 6, mcol)
            for rx in range(0, W, 24):
                _draw_seamless_rect(mid, rx, 256, 2, 12, m_rim)
            _draw_seamless_rect(mid, 0, 256, W, 2, m_rim)
    elif region == "orchard":
        for i in range(0, W, 128):
            _draw_seamless_poly(mid, [(i + 22, 360), (i + 30, 196), (i + 48, 196), (i + 56, 360)], mcol)
            for b in range(0, 68, 12):
                _draw_seamless_rect(mid, i + 8 + b, 186 + (b % 18), 14, 4, m_rim)
            for fx in range(i + 64, i + 124, 10):
                _draw_seamless_rect(mid, fx, 290, 2, 70, m_rim)
            _draw_seamless_rect(mid, i + 62, 300, 64, 2, mcol)
    elif region == "archive":
        for i in range(0, W, 96):
            _draw_seamless_rect(mid, i + 8, 122, 32, 238, mcol)
            for shelf in range(138, 340, 26):
                _draw_seamless_rect(mid, i + 12, shelf, 24, 3, m_rim)
            _draw_seamless_rect(mid, i + 66, 0, 2, 168, m_rim)
            _draw_seamless_rect(mid, i + 60, 168, 14, 18, th["accent"])
            _draw_seamless_rect(mid, i + 63, 171, 8, 12, th["lamp"])
    elif region == "belfry":
        for i in range(0, W, 128):
            _draw_seamless_rect(mid, i + 40, 0, 3, 210, m_rim)
            _draw_seamless_poly(mid, [(i + 30, 175), (i + 54, 175), (i + 64, 228), (i + 20, 228)], mcol)
            _draw_seamless_rect(mid, i + 26, 224, 32, 3, m_rim)
            _draw_seamless_rect(mid, i + 104, 0, 2, 290, mcol)

    mid.save(os.path.join(out_dir, f"bg_{region}_mid.png"), optimize=True)


def _make_stone_tile(
    th: dict,
    variant: int,
    has_top_trim: bool = False,
    is_bottom_trim: bool = False,
    left_edge: bool = False,
    right_edge: bool = False,
) -> PixelSprite:
    spr = PixelSprite(16, 16)
    ramp = th["stone"]
    trim = th["trim"]
    rng = random.Random(variant * 97 + (17 if has_top_trim else 0) + (31 if is_bottom_trim else 0))

    split_x1 = 7 + (variant % 3)
    split_x2 = 3 + ((variant * 5) % 9)
    mortar = (11, 13, 18, 255)

    for y in range(16):
        for x in range(16):
            is_mortar = (y == 7) or (y < 7 and x == split_x1) or (y > 7 and x == split_x2)
            if y == 0 and has_top_trim:
                is_mortar = False
            if is_mortar:
                spr.set_px(x, y, mortar, 0.7)
                continue

            brick_id = (0 if y < 7 else 2) + (0 if ((y < 7 and x < split_x1) or (y > 7 and x < split_x2)) else 1)
            local_y = y if y < 7 else y - 8
            local_x = x if ((y < 7 and x < split_x1) or (y > 7 and x < split_x2)) else (x - (split_x1 if y < 7 else split_x2) - 1)
            base_idx = 1 + ((brick_id + variant) % 2)
            if local_y == 0 or local_x == 0:
                base_idx = min(3, base_idx + 1)
            elif local_y >= 5:
                base_idx = max(0, base_idx - 1)
            if rng.random() < 0.08:
                base_idx = max(0, base_idx - 1)

            c = ramp[base_idx]
            spr.set_px(x, y, c + (255,), 1.6 + base_idx * 0.45)

    if has_top_trim:
        for x in range(16):
            spr.set_px(x, 0, (9, 10, 15, 255), 2.5)
            spr.set_px(x, 1, trim[2] + (255,), 3.2)
            spr.set_px(x, 2, trim[1] + (255,), 2.9)
            hang = (x + variant * 3) % 5
            if hang in (0, 2):
                spr.set_px(x, 3, trim[0] + (255,), 2.4)
                if hang == 0 and x % 3 == 0:
                    spr.set_px(x, 4, trim[0] + (255,), 2.1)

    if is_bottom_trim:
        for x in range(16):
            spr.set_px(x, 14, ramp[0] + (255,), 1.0)
            spr.set_px(x, 15, (9, 10, 15, 255), 0.5)

    if left_edge:
        for y in range(16):
            spr.set_px(0, y, (9, 10, 15, 255), 0.9)
            spr.set_px(1, y, ramp[3] + (255,), 2.6)
    if right_edge:
        for y in range(16):
            spr.set_px(15, y, (9, 10, 15, 255), 0.9)
            spr.set_px(14, y, ramp[0] + (255,), 1.4)

    return spr


def _make_oneway_platform(th: dict, variant: int) -> PixelSprite:
    spr = PixelSprite(16, 16)
    w = th["wood"]
    for x in range(16):
        spr.set_px(x, 0, (9, 10, 15, 255), 2.2)
        spr.set_px(x, 1, w[2] + (255,), 3.0)
        spr.set_px(x, 2, w[1] + (255,), 2.6)
        spr.set_px(x, 3, w[0] + (255,), 2.0)
        spr.set_px(x, 4, (9, 10, 15, 255), 1.2)
        if x % 8 == 0:
            spr.set_px(x, 2, (9, 10, 15, 255), 1.8)
    if variant == 1:
        for y in range(5, 11):
            spr.set_px(2, y, w[0] + (255,), 1.6)
            spr.set_px(13, y, w[0] + (255,), 1.6)
    return spr


def _make_bellfall_tile(th: dict) -> PixelSprite:
    spr = _make_stone_tile(th, 7, has_top_trim=False)
    acc = th["accent"]
    for i in range(2, 14):
        spr.set_px(i, 7 + (i % 2), acc + (255,), 3.4, emissive=True)
        spr.set_px(7 + ((i + 1) % 2), i, acc + (255,), 3.4, emissive=True)
    spr.set_px(7, 7, (255, 255, 255, 255), 3.8, emissive=True)
    return spr


def _make_echosight_tile(th: dict) -> PixelSprite:
    spr = PixelSprite(16, 16)
    acc = th["accent"]
    for x in range(16):
        if x % 2 == 0:
            spr.set_px(x, 0, (200, 255, 244, 210), 2.5, emissive=True)
        spr.set_px(x, 1, acc + (180,), 2.2, emissive=True)
        if x % 3 == 0:
            spr.set_px(x, 2, acc + (120,), 1.8, emissive=True)
    return spr


def _make_backwall_pillar(th: dict, is_cap: bool) -> PixelSprite:
    spr = PixelSprite(16, 16)
    ramp = th["stone"]
    for y in range(16):
        for x in range(2, 14):
            if x in (2, 13):
                spr.set_px(x, y, (11, 13, 18, 255), 0.9)
            elif x in (3, 4):
                spr.set_px(x, y, lerp_rgb(ramp[0], ramp[2], 0.55) + (255,), 1.9)
            elif x in (7, 8):
                spr.set_px(x, y, ramp[0] + (255,), 1.1)
            else:
                spr.set_px(x, y, ramp[1] + (255,), 1.5)
    if is_cap:
        for y in (0, 1, 2, 3):
            for x in range(16):
                spr.set_px(x, y, ramp[2 if y < 2 else 1] + (255,), 2.3)
        for x in range(16):
            spr.set_px(x, 4, (9, 10, 15, 255), 1.0)
    return spr


def _make_lancet_window(th: dict, lit: bool) -> PixelSprite:
    spr = PixelSprite(16, 16)
    ramp = th["stone"]
    glass = lerp_rgb(th["sky_bot"], th["lamp"], 0.45 if lit else 0.12)
    for y in range(16):
        for x in range(16):
            dist = abs(x - 7.5)
            arch_limit = 5.5 if y >= 5 else max(0.5, y * 1.1)
            if dist <= arch_limit and 1 <= y <= 14:
                if x in (7, 8) or y == 8:
                    spr.set_px(x, y, (14, 16, 22, 255), 1.4)
                else:
                    spr.set_px(x, y, glass + (235,), 1.2, emissive=lit)
            else:
                spr.set_px(x, y, ramp[0] + (255,), 1.5)
    return spr


def _make_hazard_tile(th: dict) -> PixelSprite:
    spr = PixelSprite(16, 16)
    haz = th["hazard"]
    for sx in (2, 7, 12):
        for h in range(12):
            y = 15 - h
            half = max(0, (11 - h) // 4)
            for dx in range(-half, half + 1):
                col = haz[2] if h >= 8 else (haz[1] if dx <= 0 else haz[0])
                spr.set_px(sx + dx, y, col + (255,), 2.2 + h * 0.12, emissive=(h >= 9))
    spr.add_outline()
    return spr


def _make_water_tile(th: dict) -> PixelSprite:
    spr = PixelSprite(16, 16)
    acc = th["accent"]
    base = lerp_rgb(th["sky_top"], acc, 0.35)
    for y in range(16):
        for x in range(16):
            if y == 0:
                col = lerp_rgb(acc, (235, 250, 255), 0.5) if (x % 4 < 2) else acc
                spr.set_px(x, y, col + (210,), 2.0, emissive=True)
            else:
                spr.set_px(x, y, base + (145,), 1.0)
    return spr


def _make_chain_tile(th: dict) -> PixelSprite:
    spr = PixelSprite(16, 16)
    ramp = th["trim"]
    for y in range(16):
        if y % 4 != 3:
            spr.set_px(7, y, ramp[1] + (255,), 2.2)
            spr.set_px(8, y, ramp[2] + (255,), 2.4)
        else:
            spr.set_px(7, y, (9, 10, 15, 255), 1.2)
            spr.set_px(8, y, ramp[0] + (255,), 1.5)
    return spr


def generate_region_tileset(region: str, out_dir: str) -> None:
    os.makedirs(out_dir, exist_ok=True)
    th = REGION_THEMES[region]
    tiles: List[PixelSprite] = [
        _make_stone_tile(th, 0, has_top_trim=True),
        _make_stone_tile(th, 1, has_top_trim=True),
        _make_stone_tile(th, 2, has_top_trim=True),
        _make_stone_tile(th, 3, has_top_trim=True),
        _make_stone_tile(th, 10),
        _make_stone_tile(th, 11),
        _make_stone_tile(th, 12),
        _make_stone_tile(th, 13),
        _make_stone_tile(th, 20, left_edge=True),
        _make_stone_tile(th, 21, right_edge=True),
        _make_stone_tile(th, 30, is_bottom_trim=True),
        _make_stone_tile(th, 31, is_bottom_trim=True),
        _make_oneway_platform(th, 0),
        _make_oneway_platform(th, 1),
        _make_bellfall_tile(th),
        _make_echosight_tile(th),
        _make_backwall_pillar(th, is_cap=False),
        _make_backwall_pillar(th, is_cap=True),
        _make_lancet_window(th, lit=False),
        _make_lancet_window(th, lit=True),
        _make_hazard_tile(th),
        _make_hazard_tile(th),
        _make_water_tile(th),
        _make_chain_tile(th),
    ]

    cols, rows = 8, 3
    sheet_d = Image.new("RGBA", (cols * 16, rows * 16), (0, 0, 0, 0))
    sheet_n = Image.new("RGBA", (cols * 16, rows * 16), (128, 128, 255, 255))
    for i, t in enumerate(tiles):
        dx = (i % cols) * 16
        dy = (i // cols) * 16
        di, ni = t.to_images(normal_strength=1.7)
        sheet_d.paste(di, (dx, dy))
        sheet_n.paste(ni, (dx, dy))

    sheet_d.save(os.path.join(out_dir, f"tiles_{region}.png"), optimize=True)
    sheet_n.save(os.path.join(out_dir, f"tiles_{region}_n.png"), optimize=True)


def build_all_environments() -> None:
    bg_dir = os.path.join("public", "assets", "backgrounds")
    ts_dir = os.path.join("public", "assets", "tilesets")
    for region in REGION_THEMES:
        generate_region_backgrounds(region, bg_dir)
        generate_region_tileset(region, ts_dir)
    print("Regenerated v2 ornate backgrounds and tilesets for all 5 regions.")


if __name__ == "__main__":
    build_all_environments()
