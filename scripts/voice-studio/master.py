"""Master, encode and index release audio. Takes are mono, 24 kHz."""

import argparse
import json
import subprocess
from collections import defaultdict
from pathlib import Path

import numpy as np
import parselmouth as pm
import soundfile as sf
from parselmouth.praat import call
from record import DIRECTION, RATE, ROOT, name
from scipy import ndimage, signal

# Leave a deliberate beat before a change of thought. Values are (approximate
# position in performance, minimum quiet time in ms). Snap only to audible rests.
BEATS = {
    "等等……你听": (0.25, 260),
    "等等，来的人": (0.23, 165),
    "最后那一声": (0.52, 295),
    "下一班": (0.4, 285),
    "再想想": (0.36, 245),
    "你去睡吧": (0.36, 205),
    "我的本子": (0.41, 300),
    "绷带": (0.52, 220),
    "最后这句": (0.40, 300),
    "药箱别扔": (0.50, 210),
    "你先进去": (0.45, 230),
    "你等一等": (0.38, 310),
    "还有句话": (0.64, 470),
    "这回……": (0.33, 305),
    "茶凉了": (0.46, 305),
    "可以了": (0.31, 230),
    "名字再说": (0.65, 195),
    "镜子借": (0.54, 220),
    "天亮了": (0.18, 270),
    "案子破了": (0.72, 360),
    "再翻一遍": (0.30, 300),
    "有人想伤他": (0.44, 245),
    "这回啊": (0.36, 195),
    "哎，慢点": (0.32, 160),
}


def ms(t):
    return round(RATE * t / 1000)


def smooth_level(x, width):
    rms = ndimage.uniform_filter1d(x * x, ms(width), mode="constant")
    return np.sqrt(np.maximum(rms, 1e-12))


def breathe(x, text):
    for opening, (fraction, minimum) in BEATS.items():
        if not text.startswith(opening):
            continue
        level = smooth_level(x, 18)
        center = round(len(x) * fraction)
        radius = min(ms(200), round(len(x) * 0.105))
        at = center - radius + np.argmin(level[center - radius : center + radius])
        threshold = max(0.0012, np.max(level) * 0.025)
        if level[at] >= threshold:
            break
        active = np.flatnonzero(level > threshold)
        left, right = active[active < at], active[active > at]
        if not len(left) or not len(right):
            break
        length = right[0] - left[-1]
        if ms(25) < length < ms(minimum):
            fade = np.linspace(1, 0, ms(6))
            x[at - len(fade) : at] *= fade
            x[at : at + len(fade)] *= fade[::-1]
            return np.concatenate((x[:at], np.zeros(ms(minimum) - length), x[at:]))
    return x


def shape_line(x, text, style):
    # A slow pitch gesture across the entire phrase preserves Mandarin tones.
    # Values are semitones at phrase level, leaving unvoiced consonants alone.
    if style == "farewell":
        arc = [0.1, 0.25, -0.2, -0.54, -1.35]
    elif style == "question" or text.endswith("？"):
        arc = [0, 0.34, -0.28, 0.14, 1.05]
    elif style == "verdict":
        arc = (
            [0.20, 0.07, 0.49, 0.05, -0.84]
            if text.startswith("天亮")
            else [-0.4, -0.1, -0.3, -0.65, -1.1]
        )
    elif style == "intro":
        arc = [0.17, 0.42, -0.1, 0.2, -0.58]
    elif "挡住了" in text:
        arc = [0.2, 0.67, -0.19, -0.54, -1.15]
    else:
        return x
    if text.endswith("？") and style == "farewell":
        arc = [0.02, -0.38, -0.85, -0.6, 0.29]
    if text.startswith(("轻点", "小声点", "茶先放着")):
        arc = [-0.95, -0.54, -0.82, -0.36, -1.0]
    if text.startswith(("哎，慢点", "等等……")):
        arc = [0.85, 0.35, 0.16, 0.36, -0.19]
    sound = pm.Sound(x, sampling_frequency=RATE)
    manip = call(sound, "To Manipulation", 0.008, 73, 430)
    pitch = call(manip, "Extract pitch tier")
    n = call(pitch, "Get number of points")
    if n < 5:
        return x
    for i in range(1, n + 1):
        at = call(pitch, "Get time from index", i)
        shift = np.interp(at / sound.duration, [0, 0.25, 0.52, 0.77, 1], arc)
        hz = call(pitch, "Get value at index", i)
        call(
            pitch, "Formula", f"if col = {i} then {hz * 2 ** (shift / 12)} else self fi"
        )
    call([pitch, manip], "Replace pitch tier")
    return call(manip, "Get resynthesis (overlap-add)").values[0].copy()


def release_guard(x):
    # The carrier syllable after a short list item lets the voice finish the
    # number without clipping it. End the clip in the rest before that syllable.
    step = ms(5)
    db = 10 * np.log10(
        (x[: len(x) // step * step].reshape(-1, step) ** 2).mean(axis=1) + 1e-10
    )
    lo, hi = int(len(db) * 0.585), int(len(db) * 0.843)
    mid = lo + np.argmin(np.convolve(db, np.ones(7) / 7, mode="same")[lo:hi])
    return x[: mid * step]


def master(raw, v, text, style):
    direction = DIRECTION.get(v, {}).get(text)
    if v == "guard" and direction and direction[0].endswith("嗯。"):
        raw = release_guard(raw)

    x = signal.sosfilt(signal.butter(2, 74, "highpass", fs=RATE, output="sos"), raw)
    if not np.isfinite(x).all() or np.max(abs(x)) < 0.008:
        raise ValueError((v, text))
    # Retain unvoiced initial consonants and a small amount of natural release.
    level = smooth_level(x, 6)
    active = np.flatnonzero(level > np.max(level) * 0.009)
    x = x[max(0, active[0] - ms(21)) : active[-1] + ms(42)]
    x = shape_line(x, text, style)
    x = breathe(x, text)
    x[: ms(6)] *= np.linspace(0, 1, ms(6))
    x[-ms(28) :] *= np.linspace(1, 0, ms(28)) ** 0.7
    # Slow gain rider controls a loud syllable without raising noise between words.
    rms = smooth_level(x, 120)
    ref = np.percentile(rms, 70)
    x *= np.clip((max(ref, 1e-5) / rms) ** 0.31, 0.65, 1.28)
    # Dynamic de-essing. Retain the attack of initials such as shi and si.
    hf = signal.sosfilt(signal.butter(2, 5400, "highpass", fs=RATE, output="sos"), x)
    ess = np.clip(smooth_level(hf, 23) / (smooth_level(x, 23) + 0.009) - 0.28, 0, 0.63)
    x -= hf * ess * 0.65
    if style in ("verdict", "farewell"):
        x *= np.interp(
            np.linspace(0, 1, len(x)), [0, 0.55, 0.89, 1], [1, 1.015, 0.91, 0.77]
        )
    # Shared short early reflections place the cast at the same table.
    dry = x
    x = np.pad(dry, (0, ms(68)))
    room = signal.sosfilt(signal.butter(2, 4300, fs=RATE, output="sos"), dry)
    for delay, gain in [
        (13, 0.065),
        (21, -0.049),
        (32, 0.037),
        (44, 0.025),
        (58, -0.018),
    ]:
        x[ms(delay) : ms(delay) + len(room)] += gain * room
    # Gate on active speech, not total cue length. A farewell can be quieter
    # than a challenge without the game needing a different volume slider.
    active = smooth_level(x, 55) > 0.15 * ref
    weight = signal.sosfilt(signal.butter(1, 155, "highpass", fs=RATE, output="sos"), x)
    target = {
        "farewell": -20.3,
        "verdict": -19.4,
        "question": -19.6,
        "night": -19.9,
    }.get(style, -19.1)
    x *= 10 ** (target / 20) / np.std(weight[active])
    # Transparent knee for the rare peak. Keep headroom for MP3 overshoot.
    y = np.abs(x)
    above = y > 0.58
    x[above] = np.sign(x[above]) * (0.58 + 0.20 * np.tanh((y[above] - 0.58) / 0.20))
    return x.astype("float32")


def pack(cache, lines, out):
    out.mkdir(parents=True, exist_ok=True)
    banks = defaultdict(list)
    for v, t, style, *_ in lines:
        raw, sr = sf.read(cache / name(v, t))
        assert sr == RATE
        bank = (
            "town"
            if style in {"intro", "farewell", "verdict", "sample", "question"}
            else v
        )
        banks[bank].append((v, t, master(raw, v, t, style)))
    cry, sr = sf.read(ROOT / "night.flac")
    assert sr == RATE
    banks["town"].append(("town", "啊！", cry * 0.9))
    index = defaultdict(dict)
    for key, takes in banks.items():
        samples, pos = [], 0
        gap = np.zeros(ms(62), dtype=np.float32)
        for v, t, x in takes:
            assert t not in index[v]
            index[v][t] = [round(pos / RATE, 6), round(len(x) / RATE, 6)] + (
                [1] if key == "town" else []
            )
            samples.extend([x, gap])
            pos += len(x) + len(gap)
        path = out / f"cast-{key}.mp3"
        subprocess.run(
            [
                "ffmpeg",
                "-nostdin",
                "-v",
                "error",
                "-y",
                "-f",
                "f32le",
                "-ar",
                str(RATE),
                "-ac",
                "1",
                "-i",
                "pipe:0",
                "-c:a",
                "libmp3lame",
                "-q:a",
                "4",
                str(path),
            ],
            input=np.concatenate(samples).astype("<f4").tobytes(),
            check=True,
        )
        decoded, sr = sf.read(path)
        assert (
            sr == RATE and abs(len(decoded) - pos) <= 1 and np.max(abs(decoded)) < 1
        ), key
        print(
            key,
            len(takes),
            round(pos / RATE, 2),
            round(path.stat().st_size / 1e6, 2),
            flush=True,
        )
    (out / "cast.json").write_text(
        json.dumps(index, ensure_ascii=False, separators=(",", ":")) + "\n"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("cache", type=Path)
    parser.add_argument("list", type=Path)
    parser.add_argument("out", type=Path)
    args = parser.parse_args()
    pack(args.cache, json.loads(args.list.read_text()), args.out)
