"""Prepare crisp 30 FPS Landscape (1920x1080) and Portrait (800x1200) frame sequences."""
import json
import shutil
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
RAW_DIR = ROOT / "test-results" / "trailer-raw"
LAND_SEQ = ROOT / "test-results" / "trailer-seq-land"
PORT_SEQ = ROOT / "test-results" / "trailer-seq-port"

FPS = 30
TARGET_TOTAL_SEC = 15.0  # Strictly under CrazyGames 20s preview cap


def group_beats(manifest: list[dict]) -> list[tuple[str, list[dict]]]:
    beats: dict[str, list[dict]] = {}
    order: list[str] = []
    for row in manifest:
        prefix = "_".join(row["file"].split("_")[:2])
        if prefix not in beats:
            beats[prefix] = []
            order.append(prefix)
        beats[prefix].append(row)
    return [(k, beats[k]) for k in order]


def resample_beat(entries: list[dict], max_sec: float) -> list[np.ndarray]:
    if not entries:
        return []
    start_ms = entries[0]["tMs"]
    end_ms = entries[-1]["tMs"]
    raw_sec = max(0.5, (end_ms - start_ms) / 1000.0)
    use_sec = min(max_sec, raw_sec)
    n_frames = max(1, int(round(use_sec * FPS)))
    cache: dict[str, np.ndarray] = {}

    def get_img(fname: str) -> np.ndarray:
        if fname not in cache:
            cache[fname] = cv2.imread(str(RAW_DIR / fname))
        return cache[fname]

    out: list[np.ndarray] = []
    e_idx = 0
    for f in range(n_frames):
        target_ms = start_ms + (f / FPS) * 1000.0
        while e_idx + 1 < len(entries) and entries[e_idx + 1]["tMs"] <= target_ms:
            e_idx += 1
        img = get_img(entries[e_idx]["file"])
        if img is not None:
            out.append(img)
    return out


def build_portrait_backdrop() -> np.ndarray:
    """Create rich 800x1200 gothic Lorn Vale portrait stage behind the crisp 800x450 gameplay feed."""
    canvas = Image.new("RGBA", (800, 1200), (8, 10, 16, 255))
    scale = 2.0
    for bg_rel in (
        "public/assets/backgrounds/bg_quay_sky.png",
        "public/assets/backgrounds/bg_quay_arch.png",
    ):
        src = Image.open(ROOT / bg_rel).convert("RGBA")
        nw, nh = int(src.width * scale), int(src.height * scale)
        scaled = src.resize((nw, nh), Image.Resampling.NEAREST)
        for x in range(0, 800, nw):
            canvas.alpha_composite(scaled, (x, -60))

    # Subtle bronze ornamental borders framing the gameplay window (y: 375..825)
    d = ImageDraw.Draw(canvas, "RGBA")
    d.rectangle((0, 370, 800, 830), fill=(5, 7, 11, 255))
    d.line((24, 372, 776, 372), fill=(156, 122, 66, 230), width=3)
    d.line((24, 828, 776, 828), fill=(156, 122, 66, 230), width=3)

    # Bell emblem silhouette subtle top accent & crisp serif title
    bell = Image.open(ROOT / "public/assets/environments/props.png").convert("RGBA").crop((2, 2, 146, 146))
    bell_sm = bell.resize((132, 132), Image.Resampling.NEAREST)
    bell_sm.putalpha(bell_sm.getchannel("A").point(lambda a: int(a * 0.42)))
    canvas.alpha_composite(bell_sm, (400 - 66, 42))

    font_title = ImageFont.truetype(r"C:\Windows\Fonts\georgiab.ttf", 46)
    for i, (line, col) in enumerate((("A BELL", (234, 225, 211, 255)), ("BENEATH ASH", (212, 177, 104, 255)))):
        bbox = d.textbbox((0, 0), line, font=font_title)
        tx = 400 - (bbox[2] - bbox[0]) // 2
        ly = 188 + i * 54
        d.text((tx + 3, ly + 3), line, font=font_title, fill=(0, 0, 0, 235))
        d.text((tx, ly), line, font=font_title, fill=col)

    # Outer gothic frame
    d.rectangle((8, 8, 791, 1191), outline=(156, 122, 66, 160), width=2)
    rgb = np.array(canvas.convert("RGB"))
    return cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)


def compose_portrait(frame_bgr: np.ndarray, backdrop: np.ndarray) -> np.ndarray:
    """Place un-cropped crisp 800x450 gameplay window centered with subtle water reflection below."""
    out = backdrop.copy()
    gameplay = cv2.resize(frame_bgr, (800, 450), interpolation=cv2.INTER_NEAREST)
    out[375:825, 0:800] = gameplay

    # Subtle dark obsidian water shimmer mirror below (y: 832..1170)
    lower_src = cv2.flip(gameplay[160:450, :], 0)
    lower_resized = cv2.resize(lower_src, (800, 340), interpolation=cv2.INTER_LINEAR)
    # Darken vertically toward bottom edge
    grad = np.linspace(0.32, 0.04, 340, dtype=np.float32)[:, None, None]
    out[832:1172, 0:800] = np.clip(
        out[832:1172, 0:800].astype(np.float32) * (1.0 - grad) + lower_resized.astype(np.float32) * grad,
        0,
        255,
    ).astype(np.uint8)
    return out


def main() -> None:
    shutil.rmtree(LAND_SEQ, ignore_errors=True)
    shutil.rmtree(PORT_SEQ, ignore_errors=True)
    LAND_SEQ.mkdir(parents=True, exist_ok=True)
    PORT_SEQ.mkdir(parents=True, exist_ok=True)

    manifest = json.loads((RAW_DIR / "frames.json").read_text(encoding="utf-8"))
    grouped = group_beats(manifest)
    beat_budgets = {
        "b1_toll": 3.2,
        "b2_combat": 3.4,
        "b3_ferryman": 3.5,
        "b4_cinder": 2.4,
        "b5_belfry": 2.5,
    }

    beat_clips: list[tuple[str, list[np.ndarray]]] = []
    for name, entries in grouped:
        clip = resample_beat(entries, beat_budgets.get(name, 3.0))
        if clip:
            beat_clips.append((name, clip))

    timeline: list[np.ndarray] = []
    fade_len = 4
    for idx, (_name, clip) in enumerate(beat_clips):
        if idx == 0:
            timeline.extend(clip)
            continue
        overlap = min(fade_len, len(timeline), len(clip))
        for k in range(overlap):
            alpha = (k + 1) / (overlap + 1)
            a = timeline[-overlap + k].astype(np.float32)
            b = clip[k].astype(np.float32)
            timeline[-overlap + k] = np.clip(a * (1.0 - alpha) + b * alpha, 0, 255).astype(np.uint8)
        timeline.extend(clip[overlap:])

    max_frames = int(round(TARGET_TOTAL_SEC * FPS))
    if len(timeline) > max_frames:
        timeline = timeline[:max_frames]

    backdrop = build_portrait_backdrop()
    for i, fr in enumerate(timeline):
        land = cv2.resize(fr, (1920, 1080), interpolation=cv2.INTER_NEAREST)
        port = compose_portrait(fr, backdrop)
        cv2.imwrite(str(LAND_SEQ / f"f_{i:04d}.jpg"), land, [cv2.IMWRITE_JPEG_QUALITY, 94])
        cv2.imwrite(str(PORT_SEQ / f"f_{i:04d}.jpg"), port, [cv2.IMWRITE_JPEG_QUALITY, 94])

    shutil.copyfile(PORT_SEQ / f"f_{len(timeline)//2:04d}.jpg", RAW_DIR / "_verify_portrait_mid.png")
    print(f"Prepared {len(timeline)} frame pairs ({len(timeline)/FPS:.2f}s @ {FPS} FPS)")


if __name__ == "__main__":
    main()
