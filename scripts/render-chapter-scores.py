"""Render the five original chapter loops. Optional: Python, NumPy, SciPy, ffmpeg.

Run from any directory. No sound fonts, external samples or model downloads.
Each last bar feeds the first through circular note tails and a stereo room.
"""
from pathlib import Path
import subprocess

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

RATE = 32000
TAU = 2 * np.pi
DEST = Path(__file__).resolve().parents[1] / "src/assets/audio"
# Voicings are bass, guide tones, upper extension (MIDI). The minor ninth
# above a falling fifth returns as the clock's major ninth in the finale.
CHORDS = {
    "d": (38, 53, 57, 62, 64), "b": (34, 53, 57, 60, 62),
    "g": (31, 50, 53, 58, 60), "a": (33, 52, 55, 58, 61),
    "c": (36, 52, 55, 58, 62), "f": (41, 52, 57, 60, 67),
    "e": (40, 50, 55, 58, 62), "s": (33, 52, 55, 57, 62),
    "m": (38, 54, 57, 62, 64), "p": (36, 50, 53, 57, 62),
}
# District, beats per bar, bpm, chromatic transposition, harmony, melody.
# Each tuple marks one bar. Zeroes are rests.
SCORES = {
    "ring-road": (3, 61, 0, "dpbg efsa dfbc gebs", [
        (69, 70, 64, 62), (), (65, 64, 62), (58, 60),
        (62, 64, 67), (69,), (67, 65, 64, 62), (61,),
        (74, 76, 69, 65), (64, 60), (65, 69, 70), (),
        (70, 69, 67), (64, 62), (60, 62, 65, 64), (62,),
    ]),
    "blizzard": (4, 74, 2, "dpgb fces bgdp gesd", [
        (76, 77, 69, 65), (), (70, 69), (),
        (67, 65, 64), (62, 60), (58, 62), (64,),
        (65, 64, 62, 57), (58,), (69, 74), (),
        (70, 69, 65), (67, 64), (62, 64), (),
    ]),
    "harbor": (3, 64, -2, "dgbc fdsa bfcd gebs", [
        (65, 64, 62), (58, 60, 62), (69, 70, 64, 62), (),
        (60, 64), (65, 69, 65, 62), (64,), (61, 57),
        (58, 60, 62, 65), (67, 69), (70, 67), (65, 64, 62),
        (58,), (62, 64), (65, 64, 60), (62,),
    ]),
    "express": (4, 92, 3, "dgda bcea gdbf geba", [
        (69, 70, 64, 62), (), (69, 70, 76, 74), (73,),
        (74, 72), (70, 67), (64, 67, 70), (69, 67, 64, 61),
        (62, 65), (69, 65), (62, 65, 69), (72,),
        (70, 69, 67), (64, 62), (65, 64, 62), (61,),
    ]),
    "clocktower": (4, 71, 0, "dbga fces dpgb esam", [
        (69, 70, 64, 62), (), (62, 65, 67, 69), (64, 61),
        (60, 64, 65), (67,), (70, 69, 67, 64), (62,),
        (74, 76, 77, 81), (79, 76), (77, 74, 70), (69, 65),
        (67, 64, 62), (64, 67, 69), (73, 76, 79, 81), (78, 76, 74),
    ]),
}


def filtered(source, low, high):
    return sosfilt(butter(2, (low, high), fs=RATE, btype="bandpass", output="sos"), source)


def circular_add(bus, at, sample):
    at %= len(bus)
    size = min(len(sample), len(bus) - at)
    bus[at:at + size] += sample[:size]
    bus[:len(sample) - size] += sample[size:]


class Session:
    def __init__(self, district):
        self.name = district
        beats, tempo, self.key, harmony, self.melody = SCORES[district]
        self.meter = beats
        self.beat = 60 / tempo
        self.harmony = harmony.replace(" ", "")
        self.rng = np.random.default_rng(1200 + list(SCORES).index(district))
        self.bus = np.zeros((round(self.beat * beats * len(self.harmony) * RATE), 2))

    def add(self, at, sample, level, pan):
        p = (pan + 1) * np.pi / 4
        circular_add(self.bus, round(at * RATE), sample[:, None] * level * [np.cos(p), np.sin(p)])

    def note(self, at, midi, beats, gain, instrument, pan=0):
        pitch = midi + self.key + self.rng.normal(0, .015)
        freq = 440 * 2 ** ((pitch - 69) / 12)
        hold = beats * self.beat
        t = np.arange(round(RATE * (hold + 2.1))) / RATE
        x = TAU * freq * t
        phase = self.rng.uniform(0, TAU)
        # String section and free reed use beating and delayed vibrato.
        if instrument in ("viola", "reed", "horn"):
            v = np.sin(t * (25 + self.rng.random() * 6) + phase) * .11 * (1 - np.exp(-t * 3))
            wave = np.zeros_like(x)
            overtones = {"viola": (1, .52, .32, .19, .11, .08), "reed": (1, .17, .38, .06, .13),
                         "horn": (1, .6, .37, .23, .12)}[instrument]
            for i, a in enumerate(overtones, 1):
                wave += a * (.51 * np.sin(i * (x + v) + phase)
                             + .28 * np.sin(i * (x * 1.003 - v))
                             + .21 * np.sin(i * x * .996 + phase))
            attack = {"viola": .72, "reed": .23, "horn": .41}[instrument]
            env = np.sin(np.minimum(1, t / attack) * np.pi / 2) ** 2
            env *= np.exp(-np.maximum(0, t - hold) * 3.8)
        else:
            # Modes: frequency ratio, excitation, release in seconds.
            modes = {
                "felt": [(1, 1, 1.12), (2.001, .36, .68), (3.005, .23, .37),
                         (4.012, .16, .23), (6.04, .08, .12), (8.09, .05, .07)],
                "pizz": [(1, 1, .31), (2.002, .64, .18), (3.01, .4, .095), (4.03, .2, .057)],
                "bass": [(1, 1, .96), (2.002, .49, .58), (3, .18, .33), (4.011, .13, .14)],
                "glass": [(1, 1, 1.12), (2, .28, .59), (2.77, .16, .26), (5.4, .055, .14)],
                "bronze": [(.5, .58, 1.85), (1, 1, 1.42), (1.189, .26, .97),
                           (1.501, .38, .87), (2, .49, .54), (2.71, .12, .24), (3.07, .18, .19)],
            }[instrument]
            wave = np.zeros_like(x)
            for ratio, a, tau in modes:
                wave += a * np.exp(-t / tau) * (np.sin(x * ratio) * .69 + np.sin(x * ratio * 1.002 + phase) * .31)
            wave += filtered(self.rng.normal(size=len(x)), 380, 2900) * np.exp(-t * 64) * .22
            env = (1 - np.exp(-t * 430)) * np.exp(-np.maximum(0, t - hold) * 4)
        self.add(at * self.beat + self.rng.normal(0, .009), wave * env,
                 gain * self.rng.uniform(.91, 1.08), pan)

    def room_tone(self):
        # Staggered overlapping swells avoid abrupt boundaries at loop points.
        rain, snow, port, rail, tower = [self.name == name for name in SCORES]
        for n in range(16):
            at = n * self.meter * self.beat
            t = np.arange(round(2.7 * self.meter * self.beat * RATE)) / RATE
            spray = np.sin(np.pi * t / t[-1]) ** 2
            low, high, grit = [(1250, 5800, .017), (210, 800, .056), (350, 2000, .043),
                               (110, 470, .044), (85, 400, .021)][list(SCORES).index(self.name)]
            hush = filtered(self.rng.normal(size=len(t)), low, high)
            self.add(at, spray * hush, grit * self.rng.uniform(.6, 1), (-1)**n * .65)
            if snow or rain or port:
                rumble = filtered(self.rng.normal(size=len(t)), 47, 114)
                self.add(at, spray * rumble, .16 if port else .088, .16)
            if rain:
                for _ in range(9):
                    drop = filtered(self.rng.normal(size=4300), 2100, 4200)
                    self.add(at + self.rng.uniform(0, 3), drop * np.exp(-t[:len(drop)] * 77),
                             .039, self.rng.uniform(-1, 1))
            if port and n in (0, 11):
                self.note(n * self.meter, 38, 2.7, .067, "horn", .33)
                self.note(n * self.meter, 45, 2.1, .031, "horn", .34)
            if rail or tower:
                for i in range(self.meter):
                    for j, offset in enumerate((0, .23) if rail else (0,)):
                        tick = filtered(self.rng.normal(size=4100), 1850 if tower else 410, 3400)
                        noise = tick * np.exp(-t[:len(tick)] * 59)
                        clack = (np.sin(t[:len(noise)] * TAU * (860 if tower else 183) * (1 - i % 2 * .24))
                                 * np.exp(-t[:len(noise)] * 75))
                        self.add(at + self.beat * (i + offset), noise + clack * .78,
                                 (.032 if tower else .062) * (1 - .5 * j), .45 * (-1)**i)

    def play(self):
        rain, snow, port, rail, tower = [self.name == name for name in SCORES]
        self.room_tone()
        for bar, chord in enumerate(self.harmony):
            root, lo, mid, hi, extension = CHORDS[chord]
            pos = bar * self.meter
            self.note(pos, root, self.meter * .68, .15, "bass")
            if not snow and bar % 4 != 3:
                self.note(pos + self.meter * .67, root + 12, .43, .063, "pizz", -.16)
            for k, m in enumerate((lo, mid, hi)):
                self.note(pos + k * .07, m, self.meter - .56, .04 if not snow else .055,
                          "reed" if port else "viola", [-.45, .34, -.3][k])
            if rail:
                notes = (lo, mid, hi, mid, extension, hi, mid, hi)
                for i, pitch in enumerate(notes):
                    if i == 3 or bar % 4 == 3 and i >= 5:
                        continue
                    self.note(pos + i * .5, pitch, .36, .068 if i % 2 else .086, "pizz", -.22)
            if rain or port:
                for i, pitch in enumerate((mid, hi, extension, hi)):
                    self.note(pos + (.5, 1, 1.5, 2.5)[i], pitch, .69, .051, "felt" if port else "pizz", .33)
            if tower:
                if bar % 4 == 0 or bar == 15:
                    self.note(pos, root + 24, 3.3, .093, "bronze", -.29)
                for i, pitch in enumerate((lo, mid, hi, extension)):
                    self.note(pos + i + .5, pitch, 1.41, .065, "felt", -.34)
            phrase = self.melody[bar]
            if not phrase:
                self.note(pos + 1.22, hi + 12, .7, .039, "glass", .48)
                continue
            spacing = {1: (0,), 2: (0, .63), 3: (0, .37, .67), 4: (0, .18, .49, .73)}
            times = spacing[len(phrase)] + (1,)
            for i, pitch in enumerate(phrase):
                beat = pos + times[i] * self.meter
                length = (times[i + 1] - times[i]) * self.meter
                instrument = "glass" if snow else "reed" if rail and bar < 8 else "felt"
                self.note(beat, pitch, length + .25, (.109 if instrument == "reed" else .137) * (1 - i * .093),
                          instrument, .11)
                if (tower and bar >= 8) or (port and bar < 5):
                    self.note(beat, pitch - 12, length, .068, "viola", -.13)
                if snow and bar in (0, 8):
                    self.note(beat + 1.46, pitch, length, .038, "glass", -.59)

    def export(self):
        t = np.arange(RATE * 3) / RATE
        for c in (0, 1):
            response = filtered(self.rng.normal(size=len(t)), 130, 4400)
            response *= np.exp(-t * 2.78) * np.minimum(1, t * 23)
            response /= np.linalg.norm(response)
            wet = oaconvolve(self.bus[:, c], response) * (.36 if self.name == "blizzard" else .24)
            self.bus[:, c] += wet[:len(self.bus)]
            self.bus[:len(wet) - len(self.bus), c] += wet[len(self.bus):]
        self.bus = np.tanh(self.bus * (.078 / np.sqrt(np.mean(self.bus**2))))
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ac", "2",
                        "-ar", str(RATE), "-i", "-", "-b:a", "96k", "-codec:a", "libmp3lame",
                        str(DEST / f"score-{self.name}.mp3")], check=True, input=self.bus.astype("<f4").tobytes())


if __name__ == "__main__":
    for chapter in SCORES:
        session = Session(chapter)
        session.play()
        session.export()
        print(chapter, len(session.bus) / RATE, "s", "peak", np.max(np.abs(session.bus)), flush=True)
