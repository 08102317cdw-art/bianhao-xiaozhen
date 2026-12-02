import argparse
import ctypes
import json
from math import gcd
from pathlib import Path
import subprocess

import numpy as np
import onnxruntime as ort
import soundfile as sf
from scipy.signal import resample_poly


RATE = 24000
CAST = {"watcher": (2, .99), "inspector": (1, .98), "doctor": (0, .97)}
PUNCTUATION = {"。": ".", "，": ",", "？": "?", "！": "!", "、": ",", "…": "…"}
# 继续使用上一版试音里的收句，切点避开了示例中的固定门牌。
AUDITION_TAKES = {
    "watcher": {"第一晚": ("watcher-first", 0, .45), "我看得很清楚": ("watcher-second", .94, 2.07)},
    "inspector": {"结果显示": ("inspector", 1.71, 2.43)},
    "doctor": {"有人要伤他": ("doctor", 1.69, 2.91), "我帮他挡住了": ("doctor", 2.91, 4.24)},
}


def traditional(text):
    # 模型的注音词典采用繁体键。游戏台词和时间索引仍使用简体。
    if not hasattr(ctypes, "windll"):
        from opencc import OpenCC
        return OpenCC("s2t").convert(text)
    buffer = ctypes.create_unicode_buffer(len(text) * 2 + 1)
    size = ctypes.windll.kernel32.LCMapStringEx(
        ctypes.c_wchar_p("zh-TW"), 0x04000000, ctypes.c_wchar_p(text), -1,
        buffer, len(buffer), None, None, 0)
    if not size:
        raise ValueError(f"无法查询注音词典用字：{text}")
    return buffer.value


def render(text, voice, session, symbols, chars, phrases):
    speaker, speed = CAST[voice]
    phones, tones = [], []
    text = traditional(text)
    offset = 0
    while offset < len(text):
        char = text[offset]
        if char in PUNCTUATION:
            phones.append(PUNCTUATION[char])
            tones.append(0)
            offset += 1
            continue
        size = min(6, len(text) - offset)
        while size > 1 and text[offset:offset + size] not in phrases:
            size -= 1
        syllables = phrases[text[offset:offset + size]] if size > 1 else [chars[char]]
        for syllable in syllables:
            units = list(syllable[:-1])
            if len(units) == 1 and units[0] in "ㄓㄔㄕㄖㄗㄘㄙ" and "ㄭ" in symbols:
                units.append("ㄭ")
            phones.extend(units)
            tones.extend([int(syllable[-1])] * len(units))
        offset += size

    def blank(sequence):
        matrix = np.zeros((1, len(sequence) * 2 + 1), dtype=np.int64)
        matrix[0, 1::2] = sequence
        return matrix

    data = session.run(None, {
        "x": blank([symbols[phone] for phone in phones]), "tone": blank(tones),
        "lang": blank([0] * len(phones)), "x_lengths": np.asarray([len(phones) * 2 + 1], dtype=np.int64),
        "sid": np.asarray([speaker], dtype=np.int64), "noise_scale": np.asarray([.60], dtype=np.float32),
        "length_scale": np.asarray([1 / speed], dtype=np.float32),
    })[0].reshape(-1)
    return resample_poly(data, 3, 2)


def read_mono(path):
    data, rate = sf.read(path, dtype="float32", always_2d=True)
    divisor = gcd(rate, RATE)
    return resample_poly(data.mean(axis=1), RATE // divisor, rate // divisor)


def prepare_take(data):
    data = np.asarray(data, dtype=np.float32).reshape(-1)
    peak = np.max(np.abs(data))
    if peak < .01:
        raise ValueError("语音生成结果为空")
    edges = np.flatnonzero(np.abs(data) >= peak * .032)
    data = data[max(0, edges[0] - 480):edges[-1] + 720].copy()
    voiced = data[np.abs(data) >= peak * .061]
    data *= min(.17 / np.sqrt(np.mean(voiced ** 2)), .72 / peak)
    fade = np.linspace(0, 1, min(120, len(data) // 2))
    data[:len(fade)] *= fade
    data[-len(fade):] *= fade[::-1]
    return data


def write_bank(out, voice, takes):
    index, parts, start = {}, [], 0
    gap = np.zeros(1200, dtype=np.float32)
    for phrase, take in takes.items():
        index[phrase] = [round(start / RATE, 5), round(len(take) / RATE, 5)]
        start += len(take) + len(gap)
        parts.extend([take, gap])
    sf.write(out / f"{voice}.mp3", np.concatenate(parts), RATE, compression_level=.66)
    return index


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model-dir", type=Path, required=True)
    parser.add_argument("--audition", type=Path, required=True)
    parser.add_argument("--out", type=Path, default=Path("src/assets/voices"))
    args = parser.parse_args()

    args.out.mkdir(parents=True, exist_ok=True)
    catalog = json.loads(subprocess.check_output(["node", "scripts/testimony-voice-catalog.mjs"], encoding="utf-8"))
    question = read_mono(args.audition / "question.wav")
    index = {"question": write_bank(args.out, "question", {"等一下。你认得那个人吗？": question})}
    symbols = json.loads((args.model_dir / "symbol_table.json").read_text(encoding="utf-8"))["sym2id"]
    lexicon = json.loads((args.model_dir / "lexicon.json").read_text(encoding="utf-8"))
    options = ort.SessionOptions()
    options.intra_op_num_threads = 4
    ort.set_seed(7162)
    session = ort.InferenceSession(str(args.model_dir / "primetts_v21_3voice.onnx"), sess_options=options,
                                   providers=["CPUExecutionProvider"])

    for voice, phrases in catalog.items():
        takes = {}
        excerpts = AUDITION_TAKES[voice]
        recordings = {name: read_mono(args.audition / f"{name}.wav") for name, _, _ in set(excerpts.values())}
        for phrase in phrases:
            try:
                if phrase in excerpts:
                    name, start, end = excerpts[phrase]
                    audio = recordings[name][round(start * RATE):round(end * RATE)]
                else:
                    audio = render(phrase + "。", voice, session, symbols, lexicon["characters"], lexicon["phrases"])
                takes[phrase] = prepare_take(audio)
            except (KeyError, ValueError) as error:
                raise ValueError(f"生成失败（{voice}）：{phrase}") from error
        print(f"{voice}: {len(takes)} 条", flush=True)
        index[voice] = write_bank(args.out, voice, takes)

    (args.out / "timings.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
