"""Protagonist sprite-atlas generator for Mara Venn (Refined v2).
72x72 crisp pixel-art animation cells (foot anchor at (36, 62), ~43px tall)
with articulated limbs, flowing ash-blue coat & scarf, silver hair, suspended
glass lantern, cracked Wakeshard ceremonial bell-blade, and unbroken crescent slash arcs.
"""

from __future__ import annotations
import math
import os
from typing import List, Optional, Tuple
from pixel_core import PixelSprite, RGBA, RGB, hex_rgba, pack_atlas

COAT_RAMP: List[RGB] = [
    (20, 31, 43),   # deep crease
    (34, 51, 67),   # shadow
    (52, 76, 97),   # mid ash-blue
    (79, 110, 134), # lit
    (118, 154, 178) # highlight rim
]
COAT_LINING: List[RGB] = [
    (40, 20, 26),
    (72, 32, 40),
    (106, 46, 54),
]
SCARF_RAMP: List[RGB] = [
    (48, 26, 33),
    (84, 42, 50),
    (124, 62, 70),
]
LEATHER_RAMP: List[RGB] = [
    (30, 20, 17),
    (54, 36, 29),
    (84, 57, 45),
    (116, 82, 64),
]
STEEL_RAMP: List[RGB] = [
    (54, 64, 76),
    (96, 112, 128),
    (152, 170, 184),
    (220, 232, 240),
]
BRONZE_RAMP: List[RGB] = [
    (68, 52, 30),
    (114, 86, 46),
    (170, 132, 68),
    (220, 182, 108),
]
SKIN_RAMP: List[RGB] = [
    (140, 118, 110),
    (188, 166, 154),
    (224, 208, 198),
]
HAIR_RAMP: List[RGB] = [
    (86, 96, 108),
    (136, 148, 162),
    (186, 198, 210),
    (226, 236, 244),
]

ECHO_CORE: RGBA = hex_rgba("#d2fff6")
ECHO_MID: RGBA = hex_rgba("#5ce6d0")
ECHO_EDGE: RGBA = hex_rgba("#248578")
LANTERN_CORE: RGBA = hex_rgba("#fff0ad")
LANTERN_MID: RGBA = hex_rgba("#ffaa3b")
LANTERN_DIM: RGBA = hex_rgba("#b8581c")


def _rot(px: float, py: float, ox: float, oy: float, deg: float) -> Tuple[float, float]:
    r = math.radians(deg)
    c = math.cos(r)
    s = math.sin(r)
    return (ox + px * c - py * s, oy + px * s + py * c)


def _draw_wakeshard(
    spr: PixelSprite,
    hx: float,
    hy: float,
    angle_deg: float,
    glow_strength: float = 1.0,
    length: float = 22.0,
    z: float = 4.2,
) -> Tuple[float, float]:
    rad = math.radians(angle_deg)
    dx = math.cos(rad)
    dy = math.sin(rad)
    nx = -dy
    ny = dx

    # Grip & bell-curved bronze crossguard
    spr.draw_capsule(hx - dx * 2.8, hy - dy * 2.8, hx + dx * 2.0, hy + dy * 2.0, 1.1, LEATHER_RAMP, z)
    gx1, gy1 = hx + dx * 2.0 - nx * 3.4, hy + dy * 2.0 - ny * 3.4
    gx2, gy2 = hx + dx * 2.0 + nx * 3.4, hy + dy * 2.0 + ny * 3.4
    spr.draw_capsule(gx1, gy1, gx2, gy2, 1.25, BRONZE_RAMP, z + 0.3)

    # Broken ceremonial bell-blade silhouette (chipped edge + jagged tip)
    tip_x = hx + dx * length
    tip_y = hy + dy * length
    mid_x = hx + dx * (length * 0.54)
    mid_y = hy + dy * (length * 0.54)
    poly = [
        (hx + dx * 2.6 - nx * 2.0, hy + dy * 2.6 - ny * 2.0),
        (mid_x - nx * 2.3, mid_y - ny * 2.3),
        (tip_x - dx * 2.8 - nx * 1.1, tip_y - dy * 2.8 - ny * 1.1),
        (tip_x, tip_y),
        (tip_x - dx * 4.2 + nx * 1.6, tip_y - dy * 4.2 + ny * 1.6),
        (mid_x + nx * 1.9, mid_y + ny * 1.9),
        (hx + dx * 2.6 + nx * 2.0, hy + dy * 2.6 + ny * 2.0),
    ]
    spr.draw_poly(poly, STEEL_RAMP, z)

    # Glowing Echo-Salt resonance fissure
    steps = int(length * 0.8)
    for i in range(3, steps):
        t = i / steps
        jitter = 0.65 if (i % 4 == 0) else 0.0
        cx = int(round(hx + dx * (2.6 + i * 0.86) + nx * jitter))
        cy = int(round(hy + dy * (2.6 + i * 0.86) + ny * jitter))
        col = ECHO_CORE if (glow_strength > 1.25 and i % 2 == 0) or t > 0.72 else ECHO_MID
        spr.set_px(cx, cy, col, z + 0.5, emissive=True)
    return tip_x, tip_y


def _draw_lantern(
    spr: PixelSprite,
    ax: float,
    ay: float,
    swing_deg: float,
    echo_mode: bool = False,
    extinguished: bool = False,
    z: float = 4.6,
) -> None:
    rad = math.radians(90.0 + swing_deg)
    lx = ax + math.cos(rad) * 5.0
    ly = ay + math.sin(rad) * 5.0
    spr.draw_line(int(round(ax)), int(round(ay)), int(round(lx)), int(round(ly - 2.5)), (86, 94, 108, 255), z - 0.1)
    spr.draw_capsule(lx - 1.8, ly - 2.5, lx + 1.8, ly - 2.5, 1.0, BRONZE_RAMP, z + 0.25)
    spr.draw_capsule(lx - 1.8, ly + 2.8, lx + 1.8, ly + 2.8, 1.0, BRONZE_RAMP, z + 0.25)

    cx, cy = int(round(lx)), int(round(ly))
    if extinguished:
        for dy in (-1, 0, 1, 2):
            for dx in (-1, 0, 1):
                spr.set_px(cx + dx, cy + dy, (46, 56, 66, 255), z)
        return

    core = ECHO_CORE if echo_mode else LANTERN_CORE
    mid = ECHO_MID if echo_mode else LANTERN_MID
    dim = ECHO_EDGE if echo_mode else LANTERN_DIM
    for dy in (-1, 0, 1, 2):
        for dx in (-1, 0, 1):
            if abs(dx) == 1 and dy in (-1, 2):
                spr.set_px(cx + dx, cy + dy, dim, z, emissive=True)
            elif dx == 0 and dy in (0, 1):
                spr.set_px(cx + dx, cy + dy, core, z + 0.4, emissive=True)
            else:
                spr.set_px(cx + dx, cy + dy, mid, z + 0.2, emissive=True)


def _draw_slash_arc(
    spr: PixelSprite,
    cx: float,
    cy: float,
    radius: float,
    start_deg: float,
    end_deg: float,
    thickness: float,
    heavy: bool = False,
    charged: bool = False,
    downward: bool = False,
) -> None:
    """Dense continuous crescent pixel smear arc with zero gap artifacts."""
    outer = ECHO_CORE if (charged or downward) else ((242, 250, 255, 255) if not heavy else LANTERN_CORE)
    inner = ECHO_MID if not heavy else LANTERN_MID
    tail = ECHO_EDGE if not heavy else LANTERN_DIM

    steps = 110
    for i in range(steps + 1):
        t = i / steps
        ang = math.radians(start_deg + (end_deg - start_deg) * t)
        taper = math.sin(math.pi * (0.08 + 0.92 * t))
        w = max(0.8, thickness * taper)
        r_steps = max(4, int(math.ceil(w * 3.0)))
        for j in range(r_steps + 1):
            rt = j / r_steps
            rad = radius - w * 0.7 + rt * w * 1.4
            px = int(round(cx + math.cos(ang) * rad))
            py = int(round(cy + math.sin(ang) * rad))
            if rt > 0.68 and t > 0.28:
                col = outer
            elif rt > 0.30:
                col = inner
            else:
                col = tail
            spr.set_px(px, py, col, 5.2, emissive=True)


def make_mara_pose(
    crouch: float = 0.0,
    lean_deg: float = 0.0,
    stride: float = 0.0,
    rear_knee: float = 0.0,
    front_knee: float = 0.0,
    coat_billow: float = 0.0,
    hair_flow: float = 0.0,
    sword_angle: float = 28.0,
    sword_hand_off: Tuple[float, float] = (5.0, -19.0),
    sword_glow: float = 1.0,
    lantern_off: Tuple[float, float] = (-5.0, -18.0),
    lantern_swing: float = 0.0,
    echo_mode: bool = False,
    parry_shield: bool = False,
    slash: Optional[dict] = None,
    cinder_trail: bool = False,
    dodge_tuck: float = 0.0,
    heal_glow: bool = False,
    hurt_recoil: bool = False,
    death_progress: float = 0.0,
) -> PixelSprite:
    spr = PixelSprite(72, 72)
    cx = 34.0
    by = 61.0  # Foot baseline (11 px clear below for down/bellfall arcs!)

    if death_progress > 0.0:
        sink = death_progress * 17.0
        lean_deg = -death_progress * 74.0
        crouch += sink * 0.65
        coat_billow += death_progress * 7.0

    hip_x = cx + lean_deg * 0.06
    hip_y = by - 16.0 + crouch + dodge_tuck * 5.0

    # --- 1. Flowing Crimson-Umber Scarf Tail ---
    sh_x, sh_y = _rot(0.0, -13.0 + dodge_tuck * 4.0, hip_x, hip_y, lean_deg)
    scarf_pts = [
        (sh_x - 3.0, sh_y + 1.0),
        (sh_x - 1.0, sh_y + 2.8),
        (sh_x - 10.0 - coat_billow * 0.8, sh_y + 6.0 + math.sin(coat_billow) * 1.5),
        (sh_x - 13.0 - coat_billow * 1.1, sh_y + 3.2),
    ]
    spr.draw_poly(scarf_pts, SCARF_RAMP, 2.5)

    # --- 2. Back Coat Lining ---
    tail_pts = [
        (hip_x - 3.5, hip_y - 2.0),
        (hip_x + 3.5, hip_y - 2.0),
        (hip_x + 5.5 - coat_billow * 0.18, by - 3.0 - crouch * 0.2),
        (hip_x - 8.0 - coat_billow, by - 2.0 - crouch * 0.25),
    ]
    spr.draw_poly(tail_pts, COAT_LINING, 1.3, fold_freq=0.6)

    # --- 3. Legs & Boots ---
    front_fx = cx + stride * 7.8 + 1.5
    front_fy = by - front_knee
    rear_fx = cx - stride * 7.2 - 1.5
    rear_fy = by - rear_knee

    spr.draw_capsule(hip_x - 1.5, hip_y, (hip_x + rear_fx) * 0.5 + 1.0, (hip_y + rear_fy) * 0.5, 2.0, COAT_RAMP[:3], 1.6)
    spr.draw_capsule((hip_x + rear_fx) * 0.5 + 1.0, (hip_y + rear_fy) * 0.5, rear_fx, rear_fy, 1.8, LEATHER_RAMP, 1.7)
    spr.draw_capsule(rear_fx, rear_fy, rear_fx + 2.8, rear_fy, 1.5, LEATHER_RAMP, 1.8)

    spr.draw_capsule(hip_x + 1.5, hip_y, (hip_x + front_fx) * 0.5 + 1.6, (hip_y + front_fy) * 0.5, 2.1, COAT_RAMP[:4], 2.1)
    spr.draw_capsule((hip_x + front_fx) * 0.5 + 1.6, (hip_y + front_fy) * 0.5, front_fx, front_fy, 1.9, LEATHER_RAMP, 2.2)
    spr.draw_capsule(front_fx, front_fy, front_fx + 3.2, front_fy, 1.5, LEATHER_RAMP, 2.3)

    # --- 4. Ash-Blue Travelling Coat & Harness ---
    coat_poly = [
        (sh_x - 5.2, sh_y + 0.5),
        (sh_x + 5.0, sh_y + 0.5),
        (hip_x + 6.0 - coat_billow * 0.08, by - 5.2 - crouch * 0.15),
        (hip_x - 7.2 - coat_billow * 0.9, by - 3.8 - crouch * 0.2),
    ]
    spr.draw_poly(coat_poly, COAT_RAMP, 2.8, fold_freq=0.85, dither=True)

    spr.draw_capsule(sh_x - 3.5, sh_y + 1.5, hip_x + 3.5, hip_y - 1.0, 1.3, LEATHER_RAMP, 3.3)
    spr.draw_capsule(hip_x - 4.5, hip_y - 0.5, hip_x + 4.5, hip_y - 0.5, 1.4, LEATHER_RAMP, 3.4)
    spr.set_px(int(round(hip_x + 1.5)), int(round(hip_y - 0.5)), (220, 182, 108, 255), 3.6)

    spr.draw_disc(sh_x + 3.2, sh_y + 1.2, 3.3, 2.4, STEEL_RAMP, 3.5)
    collar_pts = [
        (sh_x - 4.5, sh_y + 1.5),
        (sh_x - 5.2, sh_y - 3.4),
        (sh_x + 3.8, sh_y - 2.6),
        (sh_x + 4.2, sh_y + 1.5),
    ]
    spr.draw_poly(collar_pts, COAT_RAMP[1:], 3.2)

    # --- 5. Head & Silver-Ash Hair ---
    hd_x, hd_y = _rot(0.5, -18.5 + dodge_tuck * 4.5, hip_x, hip_y, lean_deg * 0.85)
    hair_poly = [
        (hd_x - 3.2, hd_y - 4.0),
        (hd_x + 2.5, hd_y - 4.2),
        (hd_x - 3.8 - hair_flow * 0.5, hd_y + 4.0),
        (hd_x - 9.2 - hair_flow, hd_y + 2.2),
    ]
    spr.draw_poly(hair_poly, HAIR_RAMP, 3.1, fold_freq=0.9)
    spr.draw_disc(hd_x + 0.5, hd_y, 3.8, 4.3, SKIN_RAMP, 3.6)
    spr.draw_disc(hd_x - 0.5, hd_y - 2.2, 4.3, 2.8, HAIR_RAMP, 3.8)
    if death_progress < 0.7:
        eye_col = ECHO_CORE if echo_mode else (235, 242, 248, 255)
        spr.set_px(int(round(hd_x + 2.5)), int(round(hd_y - 0.4)), eye_col, 4.0, emissive=echo_mode)

    # --- 6. Left Arm + Glass Lantern ---
    lx = hip_x + lantern_off[0]
    ly = hip_y + 16.0 + lantern_off[1]
    spr.draw_capsule(sh_x - 3.0, sh_y + 2.0, lx, ly, 1.5, COAT_RAMP[1:], 3.7)
    _draw_lantern(spr, lx, ly, lantern_swing, echo_mode=echo_mode or heal_glow, extinguished=(death_progress > 0.78), z=4.6)

    # --- 7. Right Arm + Wakeshard ---
    sx = hip_x + sword_hand_off[0]
    sy = hip_y + 16.0 + sword_hand_off[1]
    spr.draw_capsule(sh_x + 3.0, sh_y + 2.5, sx, sy, 1.6, COAT_RAMP[2:], 4.0)
    _draw_wakeshard(spr, sx, sy, sword_angle, glow_strength=sword_glow, z=4.3)

    if parry_shield:
        for deg in range(-75, 76, 8):
            r = math.radians(deg)
            px = int(round(sx + 6 + math.cos(r) * 11))
            py = int(round(sy + math.sin(r) * 13))
            spr.set_px(px, py, ECHO_CORE if abs(deg) < 28 else ECHO_MID, 5.1, emissive=True)

    if heal_glow:
        for deg in range(0, 360, 24):
            r = math.radians(deg)
            px = int(round(hip_x + math.cos(r) * 11))
            py = int(round(hip_y - 5 + math.sin(r) * 14))
            spr.set_px(px, py, LANTERN_CORE if deg % 48 == 0 else ECHO_MID, 5.0, emissive=True)

    if cinder_trail:
        for row in range(-12, 14, 3):
            tail_len = 14 - abs(row)
            for dx in range(5, tail_len + 5):
                if (dx + row) % 2 == 0:
                    col = ECHO_MID if dx < 9 else (142, 154, 168, 255)
                    spr.set_px(int(round(hip_x - dx)), int(round(hip_y - 4 + row)), col, 1.2, emissive=(dx < 9))

    if slash is not None:
        _draw_slash_arc(
            spr,
            cx=hip_x + slash.get("ox", 6.0),
            cy=hip_y + slash.get("oy", -8.0),
            radius=slash.get("radius", 22.0),
            start_deg=slash["start"],
            end_deg=slash["end"],
            thickness=slash.get("thickness", 3.6),
            heavy=slash.get("heavy", False),
            charged=slash.get("charged", False),
            downward=slash.get("downward", False),
        )

    if hurt_recoil:
        spr.set_px(int(round(sh_x + 4)), int(round(sh_y - 2)), (255, 190, 190, 255), 5.0, emissive=True)

    spr.add_outline()
    return spr


def generate_mara_frames() -> List[Tuple[str, PixelSprite]]:
    frames: List[Tuple[str, PixelSprite]] = []

    for i in range(6):
        ph = i / 6.0 * math.tau
        frames.append((
            f"mara_idle_{i}",
            make_mara_pose(
                crouch=math.sin(ph) * 0.8,
                coat_billow=1.8 + math.sin(ph) * 0.8,
                hair_flow=1.4 + math.cos(ph) * 0.6,
                sword_angle=30.0 + math.sin(ph) * 2.0,
                sword_hand_off=(4.5, -18.0 + math.sin(ph) * 0.6),
                lantern_off=(-4.5, -17.0 + math.sin(ph + 0.8) * 0.8),
                lantern_swing=math.sin(ph) * 7.0,
            ),
        ))

    for i in range(8):
        ph = i / 8.0 * math.tau
        st = math.sin(ph)
        bob = abs(math.cos(ph)) * 1.8
        frames.append((
            f"mara_run_{i}",
            make_mara_pose(
                crouch=-bob,
                lean_deg=12.0,
                stride=st,
                front_knee=max(0.0, math.sin(ph + 1.2) * 3.8),
                rear_knee=max(0.0, math.sin(ph - 1.8) * 3.8),
                coat_billow=7.0 + math.sin(ph * 2) * 1.4,
                hair_flow=6.5 + math.cos(ph * 2) * 1.2,
                sword_angle=155.0 + st * 8.0,
                sword_hand_off=(-1.5, -17.5 - bob * 0.5),
                lantern_off=(5.0, -18.5 - bob * 0.5),
                lantern_swing=-16.0 + math.cos(ph) * 8.0,
            ),
        ))

    for i in range(3):
        frames.append((
            f"mara_jump_{i}",
            make_mara_pose(
                crouch=-2.5 + i * 0.5,
                lean_deg=6.0,
                stride=0.45,
                front_knee=4.2,
                rear_knee=1.5,
                coat_billow=4.5,
                hair_flow=4.0 + i * 0.8,
                sword_angle=-40.0 + i * 8.0,
                sword_hand_off=(5.0, -23.0),
                lantern_off=(-4.5, -20.0),
                lantern_swing=-10.0,
            ),
        ))
    for i in range(3):
        frames.append((
            f"mara_fall_{i}",
            make_mara_pose(
                crouch=0.5,
                lean_deg=-4.0,
                stride=-0.35,
                front_knee=2.5,
                rear_knee=3.8,
                coat_billow=5.2 + i * 0.9,
                hair_flow=5.5 + i * 0.9,
                sword_angle=52.0 + i * 4.0,
                sword_hand_off=(3.5, -16.0),
                lantern_off=(-5.0, -22.0),
                lantern_swing=18.0 + i * 4.0,
            ),
        ))
    for i in range(3):
        c = [5.0, 3.0, 1.0][i]
        frames.append((
            f"mara_land_{i}",
            make_mara_pose(
                crouch=c,
                lean_deg=8.0 - i * 2.5,
                stride=0.4,
                coat_billow=3.0 - i * 0.6,
                sword_angle=25.0,
                sword_hand_off=(5.5, -15.0 + i),
                lantern_off=(-5.0, -14.0 + i),
                lantern_swing=8.0 - i * 3.0,
            ),
        ))
    for i in range(2):
        frames.append((
            f"mara_wall_{i}",
            make_mara_pose(
                crouch=1.0,
                lean_deg=-8.0,
                stride=-0.2,
                front_knee=4.0,
                coat_billow=2.5,
                hair_flow=2.0 + i,
                sword_angle=120.0,
                sword_hand_off=(-4.0, -18.0),
                lantern_off=(5.0, -24.0),
                lantern_swing=-6.0,
            ),
        ))

    for i in range(5):
        tuck = [0.6, 1.0, 1.0, 0.7, 0.2][i]
        frames.append((
            f"mara_dodge_{i}",
            make_mara_pose(
                crouch=4.0,
                dodge_tuck=tuck,
                lean_deg=34.0 * tuck,
                stride=0.95 if i in (1, 2) else 0.3,
                front_knee=4.0 * tuck,
                rear_knee=3.0 * tuck,
                coat_billow=12.5 * tuck,
                hair_flow=11.0 * tuck,
                sword_angle=174.0,
                sword_hand_off=(-4.0, -12.0),
                lantern_off=(5.0, -14.0),
                lantern_swing=-28.0,
                cinder_trail=(i in (1, 2, 3)),
            ),
        ))
    for i in range(5):
        frames.append((
            f"mara_cinderstep_{i}",
            make_mara_pose(
                crouch=2.0,
                dodge_tuck=0.5,
                lean_deg=34.0,
                stride=0.9,
                coat_billow=14.0,
                hair_flow=13.0,
                sword_angle=178.0,
                sword_hand_off=(-3.0, -16.0),
                sword_glow=1.7,
                lantern_off=(6.0, -18.0),
                lantern_swing=-34.0,
                echo_mode=True,
                cinder_trail=True,
            ),
        ))

    for i in range(3):
        frames.append((
            f"mara_tidegrip_{i}",
            make_mara_pose(
                crouch=-2.0,
                lean_deg=18.0,
                stride=0.5,
                front_knee=4.5,
                coat_billow=8.0,
                sword_angle=145.0,
                sword_hand_off=(-4.0, -18.0),
                lantern_off=(7.0, -28.0),
                lantern_swing=-20.0,
                echo_mode=True,
            ),
        ))
    for i in range(4):
        frames.append((
            f"mara_bellfall_{i}",
            make_mara_pose(
                crouch=1.0 if i < 2 else 5.0,
                lean_deg=14.0,
                stride=0.2,
                coat_billow=7.0,
                sword_angle=90.0,
                sword_hand_off=(4.0, -18.0),
                sword_glow=2.0,
                lantern_off=(-6.0, -25.0),
                echo_mode=True,
                slash={"ox": 3.0, "oy": -1.0, "radius": 18.0, "start": 25, "end": 155, "thickness": 4.2, "downward": True} if i >= 1 else None,
            ),
        ))

    for i, ang in enumerate([-95.0, -35.0, 8.0, 28.0, 32.0]):
        frames.append((
            f"mara_light1_{i}",
            make_mara_pose(
                crouch=2.5 if i in (1, 2) else 1.0,
                lean_deg=15.0 if i in (1, 2) else 6.0,
                stride=0.6 if i >= 1 else 0.1,
                coat_billow=4.5,
                sword_angle=ang,
                sword_hand_off=(7.0, -18.0),
                sword_glow=1.4 if i in (1, 2) else 1.0,
                slash={"ox": 6.0, "oy": -11.0, "radius": 23.0, "start": -75, "end": 35, "thickness": 3.5} if i in (1, 2) else None,
            ),
        ))

    for i, ang in enumerate([68.0, 12.0, -52.0, -78.0, -40.0]):
        frames.append((
            f"mara_light2_{i}",
            make_mara_pose(
                crouch=2.0 if i in (1, 2) else 0.5,
                lean_deg=18.0 if i in (1, 2) else 8.0,
                stride=0.75,
                coat_billow=6.0,
                sword_angle=ang,
                sword_hand_off=(7.5, -19.0),
                sword_glow=1.5 if i in (1, 2) else 1.0,
                slash={"ox": 6.0, "oy": -11.0, "radius": 24.0, "start": 55, "end": -75, "thickness": 3.6} if i in (1, 2) else None,
            ),
        ))

    for i, ang in enumerate([-125.0, -60.0, 0.0, 20.0, 35.0, 30.0]):
        frames.append((
            f"mara_light3_{i}",
            make_mara_pose(
                crouch=3.5 if i in (2, 3) else 1.0,
                lean_deg=22.0 if i in (2, 3) else 4.0,
                stride=0.95 if i >= 2 else -0.3,
                coat_billow=8.5,
                hair_flow=7.5,
                sword_angle=ang,
                sword_hand_off=(8.5, -18.0),
                sword_glow=1.8 if i in (1, 2, 3) else 1.0,
                echo_mode=(i in (2, 3)),
                slash={"ox": 8.0, "oy": -10.0, "radius": 26.0, "start": -95, "end": 42, "thickness": 4.4, "charged": True} if i in (2, 3) else None,
            ),
        ))

    for i, ang in enumerate([-145.0, -148.0, -90.0, -5.0, 22.0, 25.0, 28.0]):
        frames.append((
            f"mara_heavy_{i}",
            make_mara_pose(
                crouch=4.5 if i in (3, 4) else (2.0 if i < 2 else 1.0),
                lean_deg=-10.0 if i < 2 else 22.0,
                stride=-0.4 if i < 2 else 0.9,
                coat_billow=6.0,
                sword_angle=ang,
                sword_hand_off=(2.0 if i < 2 else 8.0, -25.0 if i < 2 else -16.0),
                sword_glow=1.8,
                slash={"ox": 8.0, "oy": -11.0, "radius": 27.0, "start": -105, "end": 34, "thickness": 4.8, "heavy": True} if i in (3, 4) else None,
            ),
        ))

    for i in range(6):
        frames.append((
            f"mara_charged_{i}",
            make_mara_pose(
                crouch=3.0 if i in (2, 3) else 1.5,
                lean_deg=24.0 if i >= 2 else -12.0,
                stride=0.95 if i >= 2 else -0.5,
                coat_billow=9.0,
                sword_angle=[-150.0, -110.0, 0.0, 6.0, 18.0, 26.0][i],
                sword_hand_off=(8.0, -18.0),
                sword_glow=2.2,
                echo_mode=True,
                slash={"ox": 9.0, "oy": -11.0, "radius": 28.0, "start": -92, "end": 45, "thickness": 5.2, "charged": True} if i in (2, 3) else None,
            ),
        ))

    for i in range(4):
        frames.append((
            f"mara_air_{i}",
            make_mara_pose(
                crouch=-1.0,
                lean_deg=14.0,
                stride=0.4,
                front_knee=3.0,
                sword_angle=[-85.0, -15.0, 28.0, 42.0][i],
                sword_hand_off=(7.0, -18.0),
                slash={"ox": 7.0, "oy": -10.0, "radius": 23.0, "start": -75, "end": 45, "thickness": 3.5} if i in (1, 2) else None,
            ),
        ))
    for i in range(4):
        frames.append((
            f"mara_down_{i}",
            make_mara_pose(
                crouch=-1.0,
                lean_deg=8.0,
                front_knee=3.5,
                sword_angle=[45.0, 90.0, 95.0, 70.0][i],
                sword_hand_off=(4.0, -16.0),
                sword_glow=1.6,
                slash={"ox": 2.0, "oy": -2.0, "radius": 18.0, "start": 30, "end": 150, "thickness": 3.6, "downward": True} if i in (1, 2) else None,
            ),
        ))

    for i in range(3):
        frames.append((
            f"mara_parry_{i}",
            make_mara_pose(
                crouch=3.0,
                lean_deg=-5.0,
                stride=0.45,
                sword_angle=-68.0,
                sword_hand_off=(7.0, -21.0),
                sword_glow=1.8,
                lantern_off=(-6.0, -17.0),
                parry_shield=True,
                echo_mode=(i == 1),
            ),
        ))
    for i in range(5):
        frames.append((
            f"mara_counter_{i}",
            make_mara_pose(
                crouch=2.0,
                lean_deg=26.0,
                stride=1.0,
                coat_billow=10.0,
                sword_angle=2.0,
                sword_hand_off=(10.0, -19.0),
                sword_glow=2.2,
                echo_mode=True,
                slash={"ox": 12.0, "oy": -12.0, "radius": 26.0, "start": -35, "end": 28, "thickness": 4.8, "charged": True} if i in (1, 2) else None,
            ),
        ))

    for i in range(6):
        frames.append((
            f"mara_heal_{i}",
            make_mara_pose(
                crouch=1.5,
                lean_deg=-3.0,
                sword_angle=45.0,
                sword_hand_off=(3.0, -15.0),
                lantern_off=(2.0, -28.0),
                lantern_swing=0.0,
                heal_glow=(i in (1, 2, 3, 4)),
                echo_mode=(i in (2, 3)),
            ),
        ))
    for i in range(3):
        frames.append((
            f"mara_hurt_{i}",
            make_mara_pose(
                crouch=2.5,
                lean_deg=-18.0,
                stride=-0.4,
                coat_billow=-3.0,
                sword_angle=65.0,
                sword_hand_off=(1.0, -17.0),
                hurt_recoil=True,
            ),
        ))
    for i in range(8):
        p = i / 7.0
        frames.append((
            f"mara_death_{i}",
            make_mara_pose(
                death_progress=p,
                sword_angle=25.0 + p * 60.0,
                sword_glow=max(0.0, 1.0 - p),
                lantern_swing=p * 30.0,
            ),
        ))

    for i in range(4):
        b = math.sin(i / 4.0 * math.tau)
        frames.append((
            f"mara_shrine_{i}",
            make_mara_pose(
                crouch=6.0 + b * 0.5,
                lean_deg=10.0,
                stride=0.45,
                front_knee=4.8,
                rear_knee=5.0,
                coat_billow=1.4 + b * 0.4,
                hair_flow=1.2 + b * 0.5,
                sword_angle=82.0,
                sword_hand_off=(4.5, -13.0),
                sword_glow=0.85,
                lantern_off=(3.5, -20.0 + b * 0.6),
                lantern_swing=b * 3.0,
                echo_mode=(i in (1, 2)),
            ),
        ))

    for i in range(4):
        p = math.sin(i / 3.0 * math.pi)
        frames.append((
            f"mara_look_{i}",
            make_mara_pose(
                crouch=0.6 * p,
                lean_deg=-2.5 * p,
                stride=0.14,
                coat_billow=2.2 + 1.8 * p,
                hair_flow=1.8 + 1.4 * p,
                sword_angle=28.0 - 6.0 * p,
                sword_hand_off=(5.0, -19.0 - p * 1.2),
                lantern_off=(-4.5 - p * 1.5, -20.5 - p * 1.8),
                lantern_swing=-8.0 * p,
            ),
        ))

    return frames


if __name__ == "__main__":
    out = os.path.join("public", "assets", "characters")
    pack_atlas(generate_mara_frames(), out, "mara", cols=12, padding=2, normal_strength=1.5)
    print("Regenerated Mara v2 atlas at", out)
