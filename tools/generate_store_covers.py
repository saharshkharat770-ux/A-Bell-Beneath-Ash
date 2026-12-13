"""Generate CrazyGames store cover images from original pixel-art assets."""
import random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "release" / "store-assets"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def load_crop(rel_path: str, rect: tuple[int, int, int, int]) -> Image.Image:
    im = Image.open(ROOT / rel_path).convert("RGBA")
    x, y, w, h = rect
    return im.crop((x, y, x + w, y + h))


def radial_glow(size: tuple[int, int], center: tuple[int, int], radius: int, color: tuple[int, int, int], alpha: int) -> Image.Image:
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    cx, cy = center
    for step in range(18, 0, -1):
        r = int(radius * (step / 18.0))
        a = int(alpha * (1.0 - step / 19.0) ** 1.6)
        draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(*color, a))
    return layer.filter(ImageFilter.GaussianBlur(radius=max(6, radius // 8)))


def tile_bg(bg_path: str, width: int, height: int, scale: float) -> Image.Image:
    src = Image.open(ROOT / bg_path).convert("RGBA")
    nh = int(src.height * scale)
    nw = max(1, int(src.width * scale))
    scaled = src.resize((nw, nh), Image.Resampling.NEAREST)
    canvas = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    y_off = height - nh
    for x in range(0, width, nw):
        canvas.alpha_composite(scaled, (x, y_off))
    return canvas


def compose_cover(width: int, height: int, out_name: str, layout: str) -> None:
    canvas = Image.new("RGBA", (width, height), (8, 10, 16, 255))

    scale = max(width / 640.0, height / 360.0)
    for bg in (
        "public/assets/backgrounds/bg_quay_sky.png",
        "public/assets/backgrounds/bg_quay_arch.png",
        "public/assets/backgrounds/bg_quay_mid.png",
    ):
        canvas.alpha_composite(tile_bg(bg, width, height, scale))

    # Subtle dark atmospheric vignette & ground ledge
    ground_h = int(height * 0.14)
    gd = ImageDraw.Draw(canvas, "RGBA")
    gd.rectangle((0, height - ground_h, width, height), fill=(11, 14, 21, 255))
    gd.line((0, height - ground_h, width, height - ground_h), fill=(94, 72, 38, 220), width=max(3, height // 240))

    # Props: Cracked Bronze First Bell Monument + Lantern Shrine + Mara Venn
    bell = load_crop("public/assets/environments/props.png", (2, 2, 144, 144))
    shrine = load_crop("public/assets/environments/props.png", (370, 2, 48, 64))
    mara = load_crop("public/assets/characters/mara.png", (2, 2, 72, 72))

    if layout == "landscape":
        bell_scale = 3.9
        mara_scale = 5.2
        shrine_scale = 4.6
        bell_pos = (int(width * 0.56), int(height * 0.14))
        shrine_pos = (int(width * 0.15), height - ground_h - int(64 * shrine_scale))
        mara_pos = (int(width * 0.25), height - ground_h - int(72 * mara_scale) + int(6 * mara_scale))
        title_y = int(height * 0.12)
        title_x = int(width * 0.06)
        title_align = "left"
        font_sz = 92
    elif layout == "portrait":
        bell_scale = 3.4
        mara_scale = 4.5
        shrine_scale = 4.0
        bell_pos = (int(width * 0.5 - (144 * bell_scale) / 2), int(height * 0.30))
        shrine_pos = (int(width * 0.12), height - ground_h - int(64 * shrine_scale))
        mara_pos = (int(width * 0.34), height - ground_h - int(72 * mara_scale) + int(6 * mara_scale))
        title_y = int(height * 0.09)
        title_x = width // 2
        title_align = "center"
        font_sz = 62
    else:  # square
        bell_scale = 2.8
        mara_scale = 3.8
        shrine_scale = 3.2
        bell_pos = (int(width * 0.48), int(height * 0.28))
        shrine_pos = (int(width * 0.09), height - ground_h - int(64 * shrine_scale))
        mara_pos = (int(width * 0.20), height - ground_h - int(72 * mara_scale) + int(5 * mara_scale))
        title_y = int(height * 0.08)
        title_x = width // 2
        title_align = "center"
        font_sz = 56

    bell_img = bell.resize((int(144 * bell_scale), int(144 * bell_scale)), Image.Resampling.NEAREST)
    shrine_img = shrine.resize((int(48 * shrine_scale), int(64 * shrine_scale)), Image.Resampling.NEAREST)
    mara_img = mara.resize((int(72 * mara_scale), int(72 * mara_scale)), Image.Resampling.NEAREST)

    # Ambient glows beneath Shrine & Bell fissure before foreground composition
    canvas.alpha_composite(radial_glow((width, height), (shrine_pos[0] + shrine_img.width // 2, shrine_pos[1] + shrine_img.height // 2), int(140 * scale), (92, 230, 208), 115))
    canvas.alpha_composite(radial_glow((width, height), (bell_pos[0] + bell_img.width // 2, bell_pos[1] + bell_img.height // 2), int(190 * scale), (92, 230, 208), 90))
    canvas.alpha_composite(radial_glow((width, height), (mara_pos[0] + int(mara_img.width * 0.36), mara_pos[1] + int(mara_img.height * 0.56)), int(105 * scale), (255, 190, 102), 110))

    canvas.alpha_composite(bell_img, bell_pos)
    canvas.alpha_composite(shrine_img, shrine_pos)
    canvas.alpha_composite(mara_img, mara_pos)

    # Atmospheric rain & ash flecks (deterministic jittered distribution)
    rng = random.Random(42)
    rain = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    rd = ImageDraw.Draw(rain, "RGBA")
    for _ in range(110):
        rx = rng.randint(0, width)
        ry = rng.randint(0, height)
        ln = rng.randint(16, 36)
        rd.line((rx, ry, rx - 4, ry + ln), fill=(176, 224, 232, 68), width=2)
    canvas.alpha_composite(rain)

    # Clean gothic outer border
    bdr = ImageDraw.Draw(canvas, "RGBA")
    bdr.rectangle((10, 10, width - 11, height - 11), outline=(156, 122, 66, 175), width=3)

    # Strictly game title text only per CrazyGames cover guidelines
    font_bold = ImageFont.truetype(r"C:\Windows\Fonts\georgiab.ttf", font_sz)
    if layout == "landscape":
        lines = ["A BELL", "BENEATH ASH"]
        gap = int(font_sz * 1.12)
        for i, line in enumerate(lines):
            ly = title_y + i * gap
            bdr.text((title_x + 4, ly + 4), line, font=font_bold, fill=(0, 0, 0, 235))
            bdr.text((title_x, ly), line, font=font_bold, fill=(234, 225, 211, 255) if i == 0 else (212, 177, 104, 255))
    else:
        lines = ["A BELL", "BENEATH ASH"]
        gap = int(font_sz * 1.15)
        for i, line in enumerate(lines):
            bbox = bdr.textbbox((0, 0), line, font=font_bold)
            tw = bbox[2] - bbox[0]
            tx = title_x - tw // 2
            ly = title_y + i * gap
            bdr.text((tx + 4, ly + 4), line, font=font_bold, fill=(0, 0, 0, 235))
            bdr.text((tx, ly), line, font=font_bold, fill=(234, 225, 211, 255) if i == 0 else (212, 177, 104, 255))

    # Flatten to opaque 24-bit RGB PNG (sRGB clean, zero transparency issues on storefronts)
    canvas.convert("RGB").save(OUT_DIR / out_name, format="PNG", optimize=True)


compose_cover(1920, 1080, "cover_landscape_1920x1080.png", "landscape")
compose_cover(800, 1200, "cover_portrait_800x1200.png", "portrait")
compose_cover(800, 800, "cover_square_800x800.png", "square")
print("Generated CrazyGames covers in", OUT_DIR)
