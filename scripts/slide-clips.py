"""Lifts the captions along the bottom of 2sense and macmimicnow, to leave room for the slideshow's squares.

Writes <name>-light.mp4 and its poster; colours are not changed.
Run from the repo root: python3 scripts/slide-clips.py   (needs numpy, Pillow and ffmpeg)
"""
import subprocess
import numpy as np
from PIL import Image

W, H = 960, 540

def read(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)

def write(name, fps, frames):
    out = f"public/projects/{name}"
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(fps), "-i", "-", "-c:v", "libx264", "-crf", "23", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart", f"{out}.mp4"]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i, f in enumerate(frames):
        f = np.clip(f, 0, 255).astype(np.uint8)
        if i == 40:
            Image.fromarray(f).save(f"{out}-poster.jpg", quality=85)
        p.stdin.write(f.tobytes())
    p.stdin.close()
    assert p.wait() == 0

def shrink(f, scale=0.95):
    """The whole slide a little smaller, held at the top centre."""
    w, h = round(W * scale), round(H * scale)
    small = Image.fromarray(np.clip(f, 0, 255).astype(np.uint8)).resize((w, h), Image.LANCZOS)
    out = np.empty((H, W, 3))
    out[:] = np.median(f[-6:], axis=(0, 1))
    out[:h, (W - w) // 2 : (W - w) // 2 + w] = small
    return out

def raise_bar(f, on, bar=468, by=22):
    """The bottom bar made taller, its text moved up with it."""
    up = f.copy()
    up[bar - by : H - by] = f[bar:]
    up[H - by :] = np.median(f[-6:], axis=(0, 1))
    return f * (1 - on) + up * on

def macmimicnow():
    src = read("public/projects/macmimicnow.mp4")
    paper = float(src[0, 5, 940, 1])
    floor = float(src[0, 300, 940, 1])
    for f in src:
        on = (np.median(f[474:, :, 1]) - floor) / (paper - floor)
        yield raise_bar(f.astype(float), np.clip((on - 0.45) / 0.1, 0, 1))  # the bar fades in partway through

write("2sense-light", 24, (shrink(f.astype(float)) for f in read("public/projects/2sense.mp4")))
write("macmimicnow-light", 30, macmimicnow())
