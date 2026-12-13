"""Core pixel-art sculpting, dithering, outline, and normal-map baking utilities
for A Bell Beneath Ash. Produces crisp palette-disciplined pixel art paired
with tangent-space normal maps for Phaser 4.3.0 WebGL lighting.
"""

from __future__ import annotations
import json
import math
import os
from typing import Dict, List, Optional, Sequence, Tuple
from PIL import Image

RGBA = Tuple[int, int, int, int]
RGB = Tuple[int, int, int]


def hex_rgba(h: str, a: int = 255) -> RGBA:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def lerp_rgb(c1: RGB, c2: RGB, t: float) -> RGB:
    t = max(0.0, min(1.0, t))
    return (
        int(round(c1[0] + (c2[0] - c1[0]) * t)),
        int(round(c1[1] + (c2[1] - c1[1]) * t)),
        int(round(c1[2] + (c2[2] - c1[2]) * t)),
    )


# 4x4 Bayer matrix normalized to [0, 1)
BAYER_4X4 = [
    [0 / 16, 8 / 16, 2 / 16, 10 / 16],
    [12 / 16, 4 / 16, 14 / 16, 6 / 16],
    [3 / 16, 11 / 16, 1 / 16, 9 / 16],
    [15 / 16, 7 / 16, 13 / 16, 5 / 16],
]

OUTLINE_INK: RGBA = (9, 10, 15, 255)  # #090a0f universal void ink


class PixelSprite:
    """Pixel buffer holding color, height (for normal-map baking), and material tags."""

    def __init__(self, width: int, height: int) -> None:
        self.w = width
        self.h = height
        self.color: List[List[Optional[RGBA]]] = [[None] * width for _ in range(height)]
        self.depth: List[List[float]] = [[0.0] * width for _ in range(height)]
        self.emissive: List[List[bool]] = [[False] * width for _ in range(height)]

    def set_px(
        self,
        x: int,
        y: int,
        rgba: RGBA,
        z: float = 1.0,
        emissive: bool = False,
    ) -> None:
        if 0 <= x < self.w and 0 <= y < self.h:
            if rgba[3] == 0:
                return
            self.color[y][x] = rgba
            self.depth[y][x] = z
            self.emissive[y][x] = emissive

    def get_px(self, x: int, y: int) -> Optional[RGBA]:
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.color[y][x]
        return None

    def draw_disc(
        self,
        cx: float,
        cy: float,
        rx: float,
        ry: float,
        ramp: Sequence[RGB],
        base_z: float = 2.0,
        emissive: bool = False,
    ) -> None:
        x0 = max(0, int(math.floor(cx - rx - 1)))
        x1 = min(self.w - 1, int(math.ceil(cx + rx + 1)))
        y0 = max(0, int(math.floor(cy - ry - 1)))
        y1 = min(self.h - 1, int(math.ceil(cy + ry + 1)))
        n = len(ramp)
        for py in range(y0, y1 + 1):
            for px in range(x0, x1 + 1):
                dx = (px + 0.5 - cx) / max(0.5, rx)
                dy = (py + 0.5 - cy) / max(0.5, ry)
                d2 = dx * dx + dy * dy
                if d2 <= 1.0:
                    # Top-left directional lighting bias (-0.55, -0.65)
                    nz = math.sqrt(max(0.0, 1.0 - d2))
                    light = 0.52 + 0.38 * (-0.55 * dx - 0.65 * dy + 0.45 * nz)
                    light = max(0.0, min(0.999, light))
                    idx = min(n - 1, max(0, int(light * n)))
                    rgb = ramp[idx]
                    self.set_px(px, py, (rgb[0], rgb[1], rgb[2], 255), base_z + nz * 1.6, emissive)

    def draw_capsule(
        self,
        x0: float,
        y0: float,
        x1: float,
        y1: float,
        radius: float,
        ramp: Sequence[RGB],
        base_z: float = 2.0,
        emissive: bool = False,
    ) -> None:
        min_x = max(0, int(math.floor(min(x0, x1) - radius - 1)))
        max_x = min(self.w - 1, int(math.ceil(max(x0, x1) + radius + 1)))
        min_y = max(0, int(math.floor(min(y0, y1) - radius - 1)))
        max_y = min(self.h - 1, int(math.ceil(max(y0, y1) + radius + 1)))
        vx = x1 - x0
        vy = y1 - y0
        len2 = vx * vx + vy * vy
        n = len(ramp)
        for py in range(min_y, max_y + 1):
            for px in range(min_x, max_x + 1):
                cx = px + 0.5
                cy = py + 0.5
                if len2 < 1e-5:
                    t = 0.0
                else:
                    t = max(0.0, min(1.0, ((cx - x0) * vx + (cy - y0) * vy) / len2))
                qx = x0 + vx * t
                qy = y0 + vy * t
                dx = cx - qx
                dy = cy - qy
                dist = math.hypot(dx, dy)
                if dist <= radius:
                    u = dist / max(0.5, radius)
                    nz = math.sqrt(max(0.0, 1.0 - u * u))
                    nx = dx / max(0.5, radius)
                    ny = dy / max(0.5, radius)
                    light = 0.52 + 0.42 * (-0.55 * nx - 0.65 * ny + 0.42 * nz)
                    light = max(0.0, min(0.999, light))
                    idx = min(n - 1, max(0, int(light * n)))
                    rgb = ramp[idx]
                    self.set_px(px, py, (rgb[0], rgb[1], rgb[2], 255), base_z + nz * 1.4, emissive)

    def draw_poly(
        self,
        pts: Sequence[Tuple[float, float]],
        ramp: Sequence[RGB],
        base_z: float = 2.0,
        fold_freq: float = 0.0,
        dither: bool = False,
        emissive: bool = False,
    ) -> None:
        if len(pts) < 3:
            return
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        min_x = max(0, int(math.floor(min(xs))))
        max_x = min(self.w - 1, int(math.ceil(max(xs))))
        min_y = max(0, int(math.floor(min(ys))))
        max_y = min(self.h - 1, int(math.ceil(max(ys))))
        cx_mean = sum(xs) / len(xs)
        cy_mean = sum(ys) / len(ys)
        span_x = max(1.0, max(xs) - min(xs))
        span_y = max(1.0, max(ys) - min(ys))
        n = len(ramp)

        for py in range(min_y, max_y + 1):
            for px in range(min_x, max_x + 1):
                sx = px + 0.5
                sy = py + 0.5
                if _point_in_poly(sx, sy, pts):
                    nx = (sx - cx_mean) / (span_x * 0.6)
                    ny = (sy - cy_mean) / (span_y * 0.6)
                    fold = 0.14 * math.sin((sx - cx_mean) * fold_freq + (sy - min(ys)) * 0.15) if fold_freq else 0.0
                    light = 0.55 + 0.35 * (-0.55 * nx - 0.62 * ny) + fold
                    if dither:
                        light += (BAYER_4X4[py & 3][px & 3] - 0.45) * 0.14
                    light = max(0.0, min(0.999, light))
                    idx = min(n - 1, max(0, int(light * n)))
                    rgb = ramp[idx]
                    z_val = base_z + max(0.0, 1.0 - 0.35 * (nx * nx + ny * ny)) + fold * 0.8
                    self.set_px(px, py, (rgb[0], rgb[1], rgb[2], 255), z_val, emissive)

    def draw_line(
        self,
        x0: int,
        y0: int,
        x1: int,
        y1: int,
        rgba: RGBA,
        z: float = 3.0,
        emissive: bool = False,
    ) -> None:
        dx = abs(x1 - x0)
        dy = -abs(y1 - y0)
        sx = 1 if x0 < x1 else -1
        sy = 1 if y0 < y1 else -1
        err = dx + dy
        x, y = x0, y0
        while True:
            self.set_px(x, y, rgba, z, emissive)
            if x == x1 and y == y1:
                break
            e2 = 2 * err
            if e2 >= dy:
                err += dy
                x += sx
            if e2 <= dx:
                err += dx
                y += sy

    def draw_rect(self, x: int, y: int, w: int, h: int, rgba: RGBA, z: float = 2.0, emissive: bool = False) -> None:
        for py in range(y, y + h):
            for px in range(x, x + w):
                self.set_px(px, py, rgba, z, emissive)

    def add_outline(self, outline_color: RGBA = OUTLINE_INK) -> None:
        """Apply crisp 1px 4-connected outline around opaque pixels without overwriting interior."""
        to_outline: List[Tuple[int, int]] = []
        for y in range(self.h):
            for x in range(self.w):
                if self.color[y][x] is not None:
                    continue
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < self.w and 0 <= ny < self.h:
                        px = self.color[ny][nx]
                        if px is not None and px[3] >= 200 and not self.emissive[ny][nx]:
                            to_outline.append((x, y))
                            break
        for x, y in to_outline:
            self.color[y][x] = outline_color
            self.depth[y][x] = 0.6

    def to_images(self, normal_strength: float = 1.6) -> Tuple[Image.Image, Image.Image]:
        diff = Image.new("RGBA", (self.w, self.h), (0, 0, 0, 0))
        norm = Image.new("RGBA", (self.w, self.h), (128, 128, 255, 255))
        dp = diff.load()
        np_px = norm.load()
        assert dp is not None and np_px is not None

        for y in range(self.h):
            for x in range(self.w):
                c = self.color[y][x]
                if c is None:
                    continue
                dp[x, y] = c
                if self.emissive[y][x]:
                    # Emissive glow faces straight toward light
                    np_px[x, y] = (128, 128, 255, c[3])
                    continue
                zl = self.depth[y][x - 1] if x > 0 and self.color[y][x - 1] is not None else self.depth[y][x] * 0.5
                zr = self.depth[y][x + 1] if x + 1 < self.w and self.color[y][x + 1] is not None else self.depth[y][x] * 0.5
                zu = self.depth[y - 1][x] if y > 0 and self.color[y - 1][x] is not None else self.depth[y][x] * 0.5
                zd = self.depth[y + 1][x] if y + 1 < self.h and self.color[y + 1][x] is not None else self.depth[y][x] * 0.5

                dx = (zl - zr) * normal_strength
                # Note: OpenGL/Phaser Y-normal points up, so top edge facing up => positive Y
                dy = (zd - zu) * normal_strength
                dz = 1.0
                inv = 1.0 / math.sqrt(dx * dx + dy * dy + dz * dz)
                r = max(0, min(255, int(round((dx * inv * 0.5 + 0.5) * 255))))
                g = max(0, min(255, int(round((dy * inv * 0.5 + 0.5) * 255))))
                b = max(0, min(255, int(round((dz * inv * 0.5 + 0.5) * 255))))
                np_px[x, y] = (r, g, b, c[3])

        return diff, norm


def _point_in_poly(x: float, y: float, poly: Sequence[Tuple[float, float]]) -> bool:
    inside = False
    j = len(poly) - 1
    for i in range(len(poly)):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / ((yj - yi) or 1e-9) + xi):
            inside = not inside
        j = i
    return inside


def pack_atlas(
    frames: List[Tuple[str, PixelSprite]],
    out_dir: str,
    atlas_name: str,
    cols: int = 12,
    padding: int = 2,
    normal_strength: float = 1.6,
) -> None:
    """Pack named PixelSprite frames into a Phaser 3/4 JSON Hash atlas + paired normal map."""
    os.makedirs(out_dir, exist_ok=True)
    if not frames:
        return
    fw = max(f.w for _, f in frames)
    fh = max(f.h for _, f in frames)
    rows = math.ceil(len(frames) / cols)
    sheet_w = cols * (fw + padding) + padding
    sheet_h = rows * (fh + padding) + padding

    diff_sheet = Image.new("RGBA", (sheet_w, sheet_h), (0, 0, 0, 0))
    norm_sheet = Image.new("RGBA", (sheet_w, sheet_h), (128, 128, 255, 0))

    json_frames: Dict[str, dict] = {}
    for idx, (name, spr) in enumerate(frames):
        c_idx = idx % cols
        r_idx = idx // cols
        ox = padding + c_idx * (fw + padding)
        oy = padding + r_idx * (fh + padding)
        d_img, n_img = spr.to_images(normal_strength=normal_strength)
        diff_sheet.paste(d_img, (ox, oy))
        norm_sheet.paste(n_img, (ox, oy))
        json_frames[name] = {
            "frame": {"x": ox, "y": oy, "w": spr.w, "h": spr.h},
            "rotated": False,
            "trimmed": False,
            "spriteSourceSize": {"x": 0, "y": 0, "w": spr.w, "h": spr.h},
            "sourceSize": {"w": spr.w, "h": spr.h},
        }

    diff_path = os.path.join(out_dir, f"{atlas_name}.png")
    norm_path = os.path.join(out_dir, f"{atlas_name}_n.png")
    json_path = os.path.join(out_dir, f"{atlas_name}.json")

    diff_sheet.save(diff_path, optimize=True)
    norm_sheet.save(norm_path, optimize=True)
    meta = {
        "frames": json_frames,
        "meta": {
            "app": "ABellBeneathAshArtGen",
            "version": "1.0",
            "image": f"{atlas_name}.png",
            "normalMap": f"{atlas_name}_n.png",
            "format": "RGBA8888",
            "size": {"w": sheet_w, "h": sheet_h},
            "scale": "1",
        },
    }
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(meta, f, separators=(",", ":"))


def pack_variable_atlas(
    frames: List[Tuple[str, PixelSprite]],
    out_dir: str,
    atlas_name: str,
    max_width: int = 512,
    padding: int = 2,
    normal_strength: float = 1.6,
) -> None:
    """Shelf-pack variable-sized PixelSprites into a compact JSON Hash atlas + normal map."""
    os.makedirs(out_dir, exist_ok=True)
    if not frames:
        return
    ordered = sorted(frames, key=lambda item: (-item[1].h, item[0]))
    placements: List[Tuple[str, PixelSprite, int, int]] = []
    cur_x = padding
    cur_y = padding
    row_h = 0
    used_w = padding

    for name, spr in ordered:
        if cur_x + spr.w + padding > max_width and cur_x > padding:
            cur_x = padding
            cur_y += row_h + padding
            row_h = 0
        placements.append((name, spr, cur_x, cur_y))
        cur_x += spr.w + padding
        used_w = max(used_w, cur_x)
        row_h = max(row_h, spr.h)

    sheet_w = max(used_w, 16)
    sheet_h = max(cur_y + row_h + padding, 16)
    diff_sheet = Image.new("RGBA", (sheet_w, sheet_h), (0, 0, 0, 0))
    norm_sheet = Image.new("RGBA", (sheet_w, sheet_h), (128, 128, 255, 0))
    json_frames: Dict[str, dict] = {}

    for name, spr, ox, oy in placements:
        d_img, n_img = spr.to_images(normal_strength=normal_strength)
        diff_sheet.paste(d_img, (ox, oy))
        norm_sheet.paste(n_img, (ox, oy))
        json_frames[name] = {
            "frame": {"x": ox, "y": oy, "w": spr.w, "h": spr.h},
            "rotated": False,
            "trimmed": False,
            "spriteSourceSize": {"x": 0, "y": 0, "w": spr.w, "h": spr.h},
            "sourceSize": {"w": spr.w, "h": spr.h},
        }

    diff_sheet.save(os.path.join(out_dir, f"{atlas_name}.png"), optimize=True)
    norm_sheet.save(os.path.join(out_dir, f"{atlas_name}_n.png"), optimize=True)
    meta = {
        "frames": json_frames,
        "meta": {
            "app": "ABellBeneathAshArtGen",
            "version": "1.0",
            "image": f"{atlas_name}.png",
            "normalMap": f"{atlas_name}_n.png",
            "format": "RGBA8888",
            "size": {"w": sheet_w, "h": sheet_h},
            "scale": "1",
        },
    }
    with open(os.path.join(out_dir, f"{atlas_name}.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, separators=(",", ":"))

