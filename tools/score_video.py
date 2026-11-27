"""Score shaky-video results: how steady the angle is, and what the screen would show.

The arm never moves in these videos, so every change in the number is a glitch.
Usage: python3 -I score_video.py <video result.json> [...]
"""
import json
import statistics
import sys

WINDOW = 15            # app smoothing window (frames)
UI_EVERY = 3           # screen updates every ~100 ms at 30 fps
WARMUP = 2             # first screen updates (~0.2 s) while the model settles; not scored
MIN_VIS = 0.5


def median(values):
    return statistics.median(values) if values else None


def screen_current(frames, key):
    """Current app: reset the window on any lost frame; show '–' when empty."""
    window, shown = [], []
    for i, f in enumerate(frames):
        ok = "angle2d" in f and f["visibility"] >= MIN_VIS and f.get(key) is not None
        if ok:
            window = (window + [f[key]])[-WINDOW:]
        else:
            window = []
        if i % UI_EVERY == 0:
            shown.append(median(window))
    return shown


def screen_app(frames):
    """New app: values from the app's own AngleSmoother, sampled like the screen."""
    return [f["shown"] for i, f in enumerate(frames) if i % UI_EVERY == 0]


def describe(shown, label):
    shown = shown[WARMUP:]
    numbers = [round(v) for v in shown if v is not None]
    blanks = sum(v is None for v in shown)
    flips = sum((a is None) != (b is None) for a, b in zip(shown, shown[1:]))
    jumps = [abs(a - b) for a, b in zip(numbers, numbers[1:])]
    spread = max(numbers) - min(numbers) if numbers else 0
    err = statistics.mean(abs(v - label) for v in numbers) if numbers else float("nan")
    return blanks, flips, max(jumps, default=0), spread, err


def score(path):
    result = json.load(open(path))
    if "error" in result:
        print(path, "ERROR", result["error"])
        return
    print(f"\n== {result['model']} / {result['delegate']}")
    print(f"{'video':28} {'true':>5} | {'raw jitter 2D/3D':>16} | {'old app (3D): blank flips maxjump spread err':47} | {'new app (2D): blank flips maxjump spread err'}")
    totals = {"now": [], "new": []}
    for seq in result["data"]:
        frames = seq["frames"]
        good = [f for f in frames if "angle2d" in f]
        jit = lambda k: statistics.pstdev([f[k] for f in good if f.get(k) is not None]) if sum(f.get(k) is not None for f in good) > 1 else float("nan")
        now = describe(screen_current(frames, "angle3d"), seq["label"])
        new = describe(screen_app(frames), seq["label"])
        totals["now"].append(now)
        totals["new"].append(new)
        fmt = lambda d: f"{d[0]:5d} {d[1]:5d} {d[2]:6d}° {d[3]:5d}° {d[4]:5.1f}°"
        print(f"{seq['name']:28} {seq['label']:5.0f} | {jit('angle2d'):6.1f}° / {jit('angle3d'):5.1f}° | {fmt(now):47} | {fmt(new)}")
    for k, name in (("now", "old app (3D, reset)"), ("new", "new app (2D, hold)")):
        t = totals[k]
        print(f"TOTAL {name:26}: blanks={sum(d[0] for d in t)} flips={sum(d[1] for d in t)} "
              f"worst jump={max(d[2] for d in t)}° median spread={statistics.median(d[3] for d in t)}° "
              f"mean err={statistics.mean(d[4] for d in t):.1f}°")


for p in sys.argv[1:]:
    score(p)
