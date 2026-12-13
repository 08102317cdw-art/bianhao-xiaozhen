"""Render Mandarin performances offline from the game's own synthetic voices."""

import argparse
import json
from concurrent.futures import ProcessPoolExecutor
from hashlib import sha256
from pathlib import Path

import numpy as np
import sherpa_onnx as sh
import soundfile as sf

ROOT = Path(__file__).resolve().parent
RATE = 24000
TEMPO = {
    "watcher": 0.85,
    "doctor": 0.90,
    "inspector": 0.965,
    "guard": 1.11,
    "neighbor": 1.15,
    "reporter": 0.96,
    "town": 1.12,
}
STYLE = {
    "intro": 0.99,
    "farewell": 0.922,
    "verdict": 0.965,
    "question": 1.04,
    "sample": 0.98,
    "night": 0.86,
    "line": 1,
    "answer": 0.97,
}
# Alternate characters are pronunciation directions only, never the displayed text.
READ = {
    "巡更人": "巡庚人",
    "我认得": "我认的",
    "你认得": "你认的",
    "还记得": "还记的",
    "数来客": "鼠来客",
    "用得上": "用的上",
    "击中": "击众",
    "警长": "警掌",
}


DIRECTION = json.loads((ROOT / "direction.json").read_text(encoding="utf-8"))


def name(v, t):
    return v + "-" + sha256(t.encode()).hexdigest()[:16] + ".wav"


def init(model, cache):
    global tts, refs, folder
    folder = cache
    p = model / "sherpa-onnx-zipvoice-distill-int8-zh-en-emilia"
    config = sh.OfflineTtsZipvoiceModelConfig(
        encoder=str(p / "encoder.int8.onnx"),
        decoder=str(p / "decoder.int8.onnx"),
        vocoder=str(model / "vocos_24khz.onnx"),
        tokens=str(p / "tokens.txt"),
        data_dir=str(p / "espeak-ng-data"),
        lexicon=str(p / "lexicon.txt"),
    )
    tts = sh.OfflineTts(
        sh.OfflineTtsConfig(
            model=sh.OfflineTtsModelConfig(zipvoice=config, num_threads=1)
        )
    )
    refs = json.loads((ROOT / "reference.json").read_text())


def record(item):
    v, t, mode = item
    override = DIRECTION.get(v, {}).get(t)
    source = "watcher-long" if override and override[2:] == ["extended"] else v
    ref, sr = sf.read(ROOT / (source + ".flac"), dtype="float32")
    assert sr == RATE
    c = sh.GenerationConfig()
    c.num_steps = 4
    c.reference_audio = np.pad(ref, (0, 1800))
    c.reference_text = refs[source]
    c.reference_sample_rate = RATE
    c.speed = TEMPO[v] * STYLE[mode]
    text = t.replace("……", "，")
    for token, phone in READ.items():
        text = text.replace(token, phone)
    if override:
        text, c.speed = override[:2]
    a = np.asarray(tts.generate(text, config=c).samples, np.float32)
    if len(a) < 3000 or not np.isfinite(a).all() or np.max(abs(a)) < 0.01:
        raise ValueError(item)
    path = folder / name(v, t)
    sf.write(path.with_suffix(".tmp.wav"), a, RATE, subtype="FLOAT")
    path.with_suffix(".tmp.wav").replace(path)
    return (v, t, len(a) / RATE)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("model", type=Path)
    p.add_argument("cache", type=Path)
    p.add_argument("list", type=Path)
    p.add_argument("-j", type=int, default=3)
    p.add_argument("--retake", help="Re-record lines containing this string")
    args = p.parse_args()
    args.cache.mkdir(exist_ok=True, parents=True)
    todo = [
        item
        for item in json.loads(args.list.read_text())
        if (
            args.retake in item[1]
            if args.retake
            else not (args.cache / name(*item[:2])).exists()
        )
    ]
    with ProcessPoolExecutor(
        args.j, initializer=init, initargs=(args.model, args.cache)
    ) as pool:
        for i, (v, t, d) in enumerate(pool.map(record, todo)):
            print(f"{i + 1}/{len(todo)} {v} {t} {d:.2f}", flush=True)
