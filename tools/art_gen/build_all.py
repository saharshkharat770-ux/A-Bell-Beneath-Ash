"""Master asset build script for A Bell Beneath Ash.
Generates all crisp pixel-art sprites, normal maps, multi-layer parallax
backgrounds, tilesets, props, NPCs, enemies, bosses, and combat VFX atlases.
"""

from __future__ import annotations
import os
from typing import List, Tuple
from pixel_core import PixelSprite, RGBA, hex_rgba, pack_variable_atlas
from mara_sprites import generate_mara_frames
from env_and_tiles import build_all_environments
from props_and_npcs import build_props_and_npcs
from enemies_and_bosses import build_enemies_and_bosses
from pixel_core import pack_atlas


def build_vfx() -> None:
    frames: List[Tuple[str, PixelSprite]] = []
    # Soft glow dot, rain streak, ash speck, ember spark, shockwave ring, echo bolt, bile orb, hit spark
    dot = PixelSprite(8, 8)
    dot.draw_disc(4, 4, 3.0, 3.0, [(92, 230, 208), (210, 255, 246)], 2.0, emissive=True)
    frames.append(("echo_spark", dot))

    ember = PixelSprite(6, 6)
    ember.draw_disc(3, 3, 2.2, 2.2, [(220, 72, 22), (255, 198, 72)], 2.0, emissive=True)
    frames.append(("ember_spark", ember))

    rain = PixelSprite(4, 14)
    rain.draw_line(2, 0, 0, 13, (148, 174, 198, 165), 1.0, emissive=True)
    frames.append(("rain_drop", rain))

    ash = PixelSprite(4, 4)
    ash.draw_rect(1, 1, 2, 2, (216, 214, 222, 190), 1.0)
    frames.append(("ash_flake", ash))

    # Enemy projectiles
    bile = PixelSprite(12, 12)
    bile.draw_disc(6, 6, 4.2, 4.2, [(34, 128, 114), (92, 230, 208), (210, 255, 246)], 2.5, emissive=True)
    bile.add_outline()
    frames.append(("proj_echo", bile))

    fire = PixelSprite(12, 12)
    fire.draw_disc(6, 6, 4.2, 4.2, [(154, 32, 18), (255, 138, 34), (255, 238, 152)], 2.5, emissive=True)
    fire.add_outline()
    frames.append(("proj_ember", fire))

    # Hit burst 3 frames
    for i in range(3):
        hb = PixelSprite(28, 28)
        r = 4 + i * 4
        for deg in range(0, 360, 45):
            rad = deg * 3.14159 / 180.0
            px = int(round(14 + r * __import__("math").cos(rad)))
            py = int(round(14 + r * __import__("math").sin(rad)))
            hb.set_px(px, py, hex_rgba("#d2fff6"), 3.0, emissive=True)
            hb.set_px(px - 1, py, hex_rgba("#ffcf5e"), 3.0, emissive=True)
        frames.append((f"hit_burst_{i}", hb))

    # Parry ring 3 frames
    for i in range(3):
        pr = PixelSprite(36, 36)
        rad = 6 + i * 5
        for deg in range(0, 360, 12):
            a = deg * 3.14159 / 180.0
            px = int(round(18 + rad * __import__("math").cos(a)))
            py = int(round(18 + rad * __import__("math").sin(a)))
            pr.set_px(px, py, hex_rgba("#fff0ad") if i == 0 else hex_rgba("#5ce6d0"), 3.5, emissive=True)
        frames.append((f"parry_ring_{i}", pr))

    # Charged Resonance Wave projectile
    wave = PixelSprite(24, 36)
    for y in range(4, 32):
        curve = int(round(8.0 * __import__("math").sin((y - 4) / 28.0 * 3.14159)))
        for dx in range(curve, curve + 5):
            col = hex_rgba("#d2fff6") if dx >= curve + 3 else hex_rgba("#5ce6d0")
            wave.set_px(6 + dx, y, col, 3.0, emissive=True)
    frames.append(("res_wave", wave))

    pack_variable_atlas(frames, os.path.join("public", "assets", "effects"), "vfx", max_width=256, padding=2, normal_strength=1.0)


def main() -> None:
    pack_atlas(generate_mara_frames(), os.path.join("public", "assets", "characters"), "mara", cols=12, padding=2, normal_strength=1.5)
    build_all_environments()
    build_props_and_npcs()
    build_enemies_and_bosses()
    build_vfx()
    print("All art assets built successfully.")


if __name__ == "__main__":
    main()
