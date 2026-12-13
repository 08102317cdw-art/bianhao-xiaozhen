"""Check the published sprites against the playable lines, without an inference model."""

import json
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[2]


def verify(folder):
    lines = json.loads(
        subprocess.check_output(["node", "scripts/voice-performance-catalog.mjs"], cwd=ROOT)
    )
    expected = {(v, t) for v, t, style in lines} | {("town", "啊！")}
    index = json.loads((folder / "cast.json").read_text(encoding="utf-8"))
    actual = {(v, t) for v, cues in index.items() for t in cues}
    if expected != actual:
        raise ValueError(f"Missing {expected - actual}, unexpected {actual - expected}")

    banks = defaultdict(list)
    for v, cues in index.items():
        for text, (start, duration, *bank) in cues.items():
            if bank not in ([], [1]):
                raise ValueError((v, text, bank))
            banks["town" if bank else v].append((start, duration, v, text))

    for bank, cues in sorted(banks.items()):
        data, rate = sf.read(folder / f"cast-{bank}.mp3", dtype="float32")
        if rate != 24000 or data.ndim != 1 or not np.isfinite(data).all():
            raise ValueError(f"Invalid format or samples in {bank}")
        end = 0
        for offset, duration, v, text in sorted(cues):
            start = round(offset * rate)
            stop = start + round(duration * rate)
            if start < end or stop > len(data) or duration < 0.1:
                raise ValueError(f"Invalid range {v} {text} {start}:{stop}")
            audio = data[start:stop]
            if np.max(np.abs(audio)) >= 1 or np.std(audio) < 0.003:
                raise ValueError(f"Clipping or silence in {v} {text}")
            end = stop
        print(f"{bank:10} {len(cues):3} cues, {len(data) / rate:6.2f} seconds")
    print(f"Verified {len(actual)} cues across {len(banks)} banks.")


if __name__ == "__main__":
    verify(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "src/assets/voices")
