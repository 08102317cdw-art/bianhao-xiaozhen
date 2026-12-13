# 《奇案小镇》中文配音

[新版对白选段](QianTown-Voice-Demo.mp3) · [六组新旧对比，每组先旧后新](QianTown-Voice-AB.mp3)

游戏内的中文对白为预先制作的合成语音。六种角色声线和问询旁白沿用本作旧版合成音色，参考片段取自 `a13168b` 的游戏音轨。这里的 FLAC 是制作参考和一声夜间惊叫。游戏只读取 `src/assets/voices` 下的 MP3 与索引，无需安装模型或联网请求语音服务。

## 修改台词

- 在 `src/game/voice-scenes.ts` 调整开场、临别、结案和替换台词。先核对公开身份，确保同一份口供在同一夜重播时音色、文本和停顿相同。
- 在 `src/game/testimony-voice.ts` 处理口语化和分句。案卷保留原文。重听数字前后的连读，重点比较一号与十一号、有人与无人、可疑与不可疑。改动案件动作时，同步检查 `scripts/voice-performance-catalog.mjs` 的采样范围。
- `direction.json` 以声线和原句为键。数组依次为合成读法、语速和可选的长参考标记。辅助读音不会改动画面文字。保镖短句末尾的辅助音“嗯”在混音时裁掉。
- `master.py` 在原有静音中留出思考或换气的时间。追问、临别和结案有各自的语调曲线。游戏里的镜头间隔和分句间隔分别在 `Play.tsx` 和 `testimony-audio.ts` 中控制。

## 只校验现有配音

从仓库根目录执行。需要 Node.js 22.18 或更新版本，以及支持 MP3 的 SoundFile。校验会重新枚举台词，核对索引与音轨，并排查区间重叠、越界、静音和削波。

```bash
python3 -m pip install numpy soundfile
python3 scripts/voice-studio/verify.py
npm test
```

## 重新制作

使用带 libmp3lame 的 FFmpeg。将 [ZipVoice Distill INT8](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/sherpa-onnx-zipvoice-distill-int8-zh-en-emilia.tar.bz2) 解压至下方的 `$studio/models/`，保留模型目录名。将 [Vocos](https://github.com/k2-fsa/sherpa-onnx/releases/download/vocoder-models/vocos_24khz.onnx) 放到 `$studio/models/vocos_24khz.onnx`。制作目录放在仓库外。

```bash
studio="$HOME/qiantown-audio"
mkdir -p "$studio/models"
python3 -m pip install numpy scipy soundfile sherpa-onnx==2.0.4 praat-parselmouth
node scripts/voice-performance-catalog.mjs > "$studio/lines.json"
python3 scripts/voice-studio/record.py "$studio/models" "$studio/takes" "$studio/lines.json" -j 3
python3 scripts/voice-studio/master.py "$studio/takes" "$studio/lines.json" "$studio/export"
python3 scripts/voice-studio/verify.py "$studio/export"
```

推理存在随机性，重新合成的表演会有差异。录制程序按声线与台词缓存选段，更换语速或读法后可在录制命令末尾加 `--retake '句子里的关键词'` 重录匹配项。先备份选好的干声，重新混音后在耳机和外放上比较对白。确认字音、句尾和口供含义，再把导出目录里的 `cast-*.mp3` 与 `cast.json` 一起复制到 `src/assets/voices/`，执行校验和测试。模型与干声缓存不随仓库分发。
