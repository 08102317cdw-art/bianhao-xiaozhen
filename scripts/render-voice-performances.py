"""离线渲染整句和角色表演。模型位置由调用方指定，玩家只下载所需音轨。"""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import subprocess
import time

import numpy as np
import soundfile as sf


parser = argparse.ArgumentParser()
for option in ("prime", "kokoro", "omni", "cache"):
    parser.add_argument("--" + option, type=Path, required=True)
parser.add_argument("--stage", choices=("lines", "acting", "pack", "extend", "preview"), required=True)
args = parser.parse_args()
args.cache.mkdir(parents=True, exist_ok=True)
catalog = json.loads(subprocess.check_output(["node", "scripts/voice-performance-catalog.mjs"], encoding="utf-8"))
out = Path("src/assets/voices")
spec = importlib.util.spec_from_file_location("prime_render", Path(__file__).with_name("render-testimony-voices.py"))
prime = importlib.util.module_from_spec(spec)
spec.loader.exec_module(prime)
rate = prime.RATE
speakers = {"reporter": (8, 1.07), "guard": (86, .96), "neighbor": (34, .99), "town": (21, 1.0)}
anchor_text = "门口有人，我先听一听。等我想好了，再告诉你。"


def file_for(voice, line, take="line"):
    digest = hashlib.sha256((voice + "\n" + line).encode()).hexdigest()[:20]
    return args.cache / f"{voice}-{digest}-{take}.wav"


def cast_engines():
    import onnxruntime as ort
    import sherpa_onnx as sherpa
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 3
    ort.set_seed(8245)
    model = ort.InferenceSession(str(args.prime / "primetts_v21_3voice.onnx"), opts, providers=["CPUExecutionProvider"])
    symbols = json.loads((args.prime / "symbol_table.json").read_text(encoding="utf-8"))["sym2id"]
    lex = json.loads((args.prime / "lexicon.json").read_text(encoding="utf-8"))
    k = args.kokoro
    config = sherpa.OfflineTtsKokoroModelConfig(
        model=str(k / "model.onnx"), voices=str(k / "voices.bin"), tokens=str(k / "tokens.txt"),
        lexicon=str(k / "lexicon-zh.txt"), data_dir=str(k / "espeak-ng-data"), dict_dir=str(k / "dict"), lang="zh")
    kokoro = sherpa.OfflineTts(sherpa.OfflineTtsConfig(model=sherpa.OfflineTtsModelConfig(kokoro=config, num_threads=3)))

    def generate(voice, line):
        if line[-1] not in "，。？！…":
            line += "。"
        if voice in speakers:
            sid, speed = speakers[voice]
            return np.asarray(kokoro.generate(line, sid=sid, speed=speed).samples, dtype=np.float32)
        pronunciation = line.replace("：", "，").replace("；", "，").replace(" ", "，")
        return prime.render(pronunciation, voice, model, symbols, lex["characters"], lex["phrases"])
    return generate


def lines():
    generate = cast_engines()
    # 先制备每位角色自己的合成参考，表演和普通口供共用一副嗓子。
    for voice in catalog:
        anchor = file_for(voice, anchor_text)
        if not anchor.exists():
            sf.write(anchor, prime.prepare_take(generate(voice, anchor_text)), rate)
    for voice, texts in catalog.items():
        for n, line in enumerate(texts):
            path = file_for(voice, line)
            if not path.exists():
                try:
                    sf.write(path, prime.prepare_take(generate(voice, line)), rate)
                except Exception as error:
                    raise RuntimeError(f"{voice} 合成失败：{line}") from error
            if n % 100 == 0:
                print(f"{voice} {n+1}/{len(texts)}", flush=True)


def acting():
    import torch
    from omnivoice import OmniVoice
    torch.set_num_threads(5)
    torch.set_num_interop_threads(1)
    model = OmniVoice.from_pretrained(str(args.omni), dtype=torch.float32, device_map="cpu", local_files_only=True)
    # 这些内容是可直接排演的一整句，包括最容易被玩家记住的开场与收尾。
    highlights = {"绷带，剪子。好，都带上了。", "哎，慢点说！最要紧的那句我还没记呢。", "这道门，最后拦的是我。",
                  "你走里边。我靠门站就好。", "药箱留给你们，用得上。", "我守着呢，没见别人过来。",
                  "有人要伤他……", "还好，我挡住了。"}
    for voice, texts in catalog.items():
        prompt = None
        for line, kind in texts.items():
            if kind not in ("acting","cry") and line not in highlights:
                continue
            target = file_for(voice, line, "acting")
            if target.exists():
                continue
            anchor = file_for(voice, anchor_text)
            if not anchor.exists():
                raise ValueError("缺少角色的合成参考，请先运行 lines 阶段")
            if prompt is None:
                samples = sf.read(anchor, dtype="float32")[0]
                prompt = model.create_voice_clone_prompt(ref_audio=(samples[None,:],rate), ref_text=anchor_text)
            torch.manual_seed(int(hashlib.md5((voice+line).encode()).hexdigest()[:7],16))
            start = time.monotonic()
            take = model.generate(text=line, language="zh", voice_clone_prompt=prompt,
                                  speed={"reporter":1.08,"guard":.94,"neighbor":.97}.get(voice,1.0), num_step=16)[0]
            sf.write(target, prime.prepare_take(take), rate)
            print(f"{voice} {line} {time.monotonic()-start:.1f} 秒",flush=True)


def distant_cry(take):
    from scipy.signal import correlate, butter, sosfilt

    # 单字表演有时会带出第二个音节。取开口元音的一段声带振动，沿惊叫的音高重叠相加。
    window = int(rate * .042)
    energy = np.convolve(take * take, np.ones(window) / window, mode="valid")
    center = int(np.argmax(energy)) + window // 2
    vowel = take[center - window // 2:center + window // 2]
    corr = correlate(vowel, vowel, mode="full")[len(vowel) - 1:]
    minimum, maximum = rate // 410, rate // 160
    period = minimum + int(np.argmax(corr[minimum:maximum]))
    grain = take[center - period:center + period] * np.hanning(2 * period)

    t = np.arange(round(.54 * rate)) / rate
    pitch = np.interp(t, [0, .07, .19, .31, .49, .54], [285, 415, 455, 420, 310, 260])
    pitch *= 1 + .018 * np.sin(2 * np.pi * 32 * t)
    voice = np.zeros(len(t) + len(grain))
    pulse = 0.
    while int(pulse) < len(t):
        at = int(pulse)
        voice[at:at + len(grain)] += grain
        pulse += rate / pitch[at]
    voice = voice[:len(t)] / max(1e-5, np.max(np.abs(voice)))
    breath = np.random.default_rng(825).normal(0, 1, len(t))
    breath = sosfilt(butter(2, [950, 3600], btype="bandpass", fs=rate, output="sos"), breath)
    envelope = np.interp(t, [0, .025, .075, .19, .36, .48, .54], [0, .10, .90, 1, .69, .12, 0])
    dry = (voice + .14 * breath) * envelope
    # 门板削去齿音和高频，两次短反射把叫声放到街道远处。
    dry = sosfilt(butter(2, [340, 1950], btype="bandpass", fs=rate, output="sos"), dry)
    sound = np.pad(dry, (0, 2600)) + .18 * np.pad(dry, (1250, 1350)) + .08 * np.pad(dry, (2600, 0))
    return sound * (.28 / max(.28, np.max(np.abs(sound))))


def pack():
    index, stage_takes = {}, {}
    for voice, texts in catalog.items():
        takes = {}
        for line, kind in texts.items():
            acted = file_for(voice, line, "acting")
            path = acted if acted.exists() else file_for(voice, line)
            audio = sf.read(path, dtype="float32")[0]
            if kind == "cry":
                audio = distant_cry(audio)
            if kind in ("scene", "acting", "cry"):
                stage_takes[(voice,line)] = audio
            else:
                takes[line] = audio
        index[voice] = prime.write_bank(out, "cast-"+voice, takes) if takes else {}
    # 小音轨先提供点卡、试听和事件对白，大音轨只在问到该类证人时读取。
    stage_index = prime.write_bank(out, "cast-town", stage_takes)
    for (voice,line), interval in stage_index.items():
        index[voice][line] = [*interval, 1]
    (out/"cast.json").write_text(json.dumps(index,ensure_ascii=False,separators=(",",":"))+"\n", encoding="utf-8")


def extend():
    # 旧音轨的时间点保持固定。把尚未收录的台词单独打包，供两个平台增量更新。
    dest = out / "cast.json"
    index = json.loads(dest.read_text(encoding="utf-8"))
    takes = {}
    for voice, texts in catalog.items():
        for line in texts:
            old = index[voice].get(line)
            if old and old[2:] != [2]:
                continue
            samples = sf.read(file_for(voice, line), dtype="float32")[0]
            takes[voice, line] = samples
    for (voice, line), interval in prime.write_bank(out, "cast-extra", takes).items():
        index[voice][line] = [*interval, 2]
    dest.write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def preview():
    index = json.loads((out/"cast.json").read_text(encoding="utf-8"))
    preview_dir = Path("dist/voice-cast")
    preview_dir.mkdir(parents=True,exist_ok=True)
    banks = {}

    def montage(filename, cues):
        segments = []
        for voice,line,rest in cues:
            start,duration,*shared = index[voice][line]
            bank = "town" if shared else voice
            if bank not in banks:
                banks[bank] = sf.read(out/f"cast-{bank}.mp3",dtype="float32")[0]
            left = round(start*rate)
            segments.extend([banks[bank][left:left+round(duration*rate)],np.zeros(round(rest*rate),dtype=np.float32)])
        sf.write(preview_dir/filename,np.concatenate(segments),rate,compression_level=.5)
    montage("六人同词.mp3", [(voice,"三号来过，我认得。",.42) for voice in ("watcher","inspector","doctor","reporter","guard","neighbor")])
    montage("从开局到结案.mp3", [
        ("reporter","哎，慢点说！最要紧的那句我还没记呢。",.45),
        ("town","啊！",.55), ("town","等等，你认得来的人吗？",.23),
        ("watcher","三号来过，我认得。",.44), ("guard","这道门，最后拦的是我。",.52),
        ("town","卷宗合上吧。人抓对了，一个无辜的人也没判错。",.12),
    ])


{"lines":lines,"acting":acting,"pack":pack,"extend":extend,"preview":preview}[args.stage]()
