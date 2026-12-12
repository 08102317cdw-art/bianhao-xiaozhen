import { renderTownScore, type SoundScene as OriginalSoundScene } from "./score.ts";
import { isSting, playSting, type Sting } from "./stings.ts";
import { makeInteractionSample, type InteractionCue } from "./interaction-audio.ts";
import { gameStorage, platformAsset } from "./platform.ts";

export type SoundScene = OriginalSoundScene | "night" | "win";
export type SoundCue = "file" | "shuffle" | "night" | "attack" | "dawn" | "seal" | "footsteps" | "stamp" | Sting;
export type AudioVolumes = { music: number; effects: number; voice?: boolean; inquiryShow?: boolean; nightShow?: boolean; language?: "zh" | "en" };
export type VoiceClip = { url: string; start: number; duration: number; pause: number };

const preferenceKey = "bianhao-xiaozhen:audio";
const musicLevel = 0.42;
const quietMusicLevel = 0.10;
const effectsLevel = 0.46;
type FileCue = Exclude<SoundCue, Sting>;
const effectLevels: Record<FileCue, number> = {
  file: .96, shuffle: .92, night: .73, attack: .54, dawn: .67, seal: .58, footsteps: .84, stamp: .62,
};
const musicFiles = (): Record<SoundScene, string> => import.meta.env.MODE === "astrocade" ? {
  town: platformAsset("case-files"),
  match: platformAsset("town_inquiry_score"),
  night: platformAsset("town_night_score"),
  win: platformAsset("case-closed"),
} : {
  town: new URL("./assets/audio/case-files.mp3", import.meta.url).href,
  match: new URL("./assets/audio/cross-examination.mp3", import.meta.url).href,
  night: new URL("./assets/audio/night-stakeout.mp3", import.meta.url).href,
  win: new URL("./assets/audio/case-closed.mp3", import.meta.url).href,
};
// Each cue is a seamless stereo arrangement with location sounds woven into
// its score. Fetch and decode only the district the player actually enters.
const chapterScores = {
  "ring-road": { title: "环线夜雨", transpose: 0, url: new URL("./assets/audio/score-ring-road.mp3", import.meta.url).href },
  blizzard: { title: "雪落北岭", transpose: 2, url: new URL("./assets/audio/score-blizzard.mp3", import.meta.url).href },
  harbor: { title: "潮汐电报", transpose: -2, url: new URL("./assets/audio/score-harbor.mp3", import.meta.url).href },
  express: { title: "铁轨上的影子", transpose: 3, url: new URL("./assets/audio/score-express.mp3", import.meta.url).href },
  clocktower: { title: "第十三响", transpose: 0, url: new URL("./assets/audio/score-clocktower.mp3", import.meta.url).href },
};
type ChapterScore = (typeof chapterScores)[keyof typeof chapterScores];

const effects = (): Record<FileCue, string> => import.meta.env.MODE === "astrocade" ? {
  file: platformAsset("town_folio_turn"),
  shuffle: platformAsset("town_cards_riffle"),
  night: platformAsset("town_night_door"),
  attack: platformAsset("shutter"),
  dawn: platformAsset("first-light"),
  seal: platformAsset("case-seal"),
  footsteps: platformAsset("town_night_steps"),
  stamp: platformAsset("town_evidence_stamp"),
} : {
  file: new URL("./assets/audio/file-card.mp3", import.meta.url).href,
  shuffle: new URL("./assets/audio/cards-riffle.mp3", import.meta.url).href,
  night: new URL("./assets/audio/night-signal.mp3", import.meta.url).href,
  attack: new URL("./assets/audio/shutter.mp3", import.meta.url).href,
  dawn: new URL("./assets/audio/first-light.mp3", import.meta.url).href,
  seal: new URL("./assets/audio/case-seal.mp3", import.meta.url).href,
  footsteps: new URL("./assets/audio/night-steps.mp3", import.meta.url).href,
  stamp: new URL("./assets/audio/evidence-stamp.mp3", import.meta.url).href,
};

function volume(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : 100;
}

export function readSoundPreference(): AudioVolumes {
  try {
    const stored = gameStorage()?.getItem(preferenceKey);
    if (stored === "off") return { music: 0, effects: 0 };
    if (stored && stored !== "on") {
      const values = JSON.parse(stored) as Partial<AudioVolumes> | null;
      return { music: volume(values?.music), effects: volume(values?.effects),
        ...(values?.voice === false && { voice: false }), ...(values?.inquiryShow === false && { inquiryShow: false }),
        ...(values?.nightShow === false && { nightShow: false }),
        ...(values?.language === "en" && { language: "en" }) };
    }
  } catch {
    // Use the original mix when the saved setting is unreadable.
  }
  return { music: 100, effects: 100 };
}

export function writeSoundPreference(volumes: AudioVolumes) {
  try {
    gameStorage()?.setItem(preferenceKey, JSON.stringify(volumes));
  } catch {
    // Keep the setting for this session if storage is unavailable.
  }
}

type MusicTrack = {
  key: string;
  source: AudioBufferSourceNode;
  gain: GainNode;
  startedAt: number;
};

function softenedLoop(context: AudioContext, buffer: AudioBuffer) {
  const overlap = Math.floor(buffer.sampleRate * 0.35);
  if (buffer.length < overlap * 3) return buffer;
  const loop = context.createBuffer(buffer.numberOfChannels, buffer.length - overlap, buffer.sampleRate);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const original = buffer.getChannelData(channel);
    const data = loop.getChannelData(channel);
    data.set(original.subarray(overlap));
    for (let index = 0; index < overlap; index++) {
      const blend = index / (overlap - 1);
      const tail = data.length - overlap + index;
      data[tail] = data[tail]! * (1 - blend) + original[index]! * blend;
    }
  }
  return loop;
}

function ramp(gain: GainNode, value: number, now: number, seconds: number) {
  const current = gain.gain.value;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(current, now);
  gain.gain.linearRampToValueAtTime(value, now + seconds);
}

export class TownAudio {
  #context: AudioContext | null = null;
  #music: GainNode | null = null;
  #effects: GainNode | null = null;
  #buffers = new Map<string, Promise<AudioBuffer>>();
  #recentVoiceBanks = new Set<string>();
  #fallbackScores = new Map<OriginalSoundScene, Promise<AudioBuffer>>();
  #interactions = new Map<InteractionCue, AudioBuffer>();
  #interactionTimes = new Map<InteractionCue, number>();
  #scene: SoundScene = "town";
  #volumes: AudioVolumes;
  #ducked = false;
  #loadedEffects = false;
  #active: MusicTrack | null = null;
  #loadingKey: string | null = null;
  #chapter: ChapterScore | null = null;
  #chapterPosition = 0;
  #finishedWin = false;
  #request = 0;
  #finishVoice?: () => void;

  constructor(volumes: AudioVolumes) {
    this.#volumes = volumes;
  }

  activate() {
    if ((!this.#volumes.music && !this.#volumes.effects) || document.hidden || !window.AudioContext) return;
    try {
      const context = this.#context ?? this.#openContext();
      if (context.state !== "running") {
        void context.resume().then(() => this.#begin()).catch(() => {});
      } else {
        this.#begin();
      }
    } catch {
      // Audio capability is optional on restricted browsers.
    }
  }

  setVolumes(volumes: AudioVolumes) {
    const previous = this.#volumes;
    this.#volumes = volumes;
    const context = this.#context;
    if (context && this.#music && volumes.music !== previous.music) {
      ramp(this.#music, this.#musicVolume(), context.currentTime, 0.08);
    }
    if (context && this.#effects && volumes.effects !== previous.effects) {
      ramp(this.#effects, effectsLevel * volumes.effects / 100, context.currentTime, 0.08);
    }
    if (!volumes.effects || volumes.voice === false) this.#finishVoice?.();
    if ((!previous.music && volumes.music) || (!previous.effects && volumes.effects)) this.activate();
  }

  get chapterTitle() { return this.#chapter?.title; }

  setChapter(id: string | null) {
    const chapter = id && Object.hasOwn(chapterScores, id) ? chapterScores[id as keyof typeof chapterScores] : null;
    if (chapter === this.#chapter) return;
    if (this.#chapter) this.#buffers.delete(this.#chapter.url);
    this.#chapter = chapter;
    this.#chapterPosition = 0;
    this.#syncMusic();
  }

  setScene(scene: SoundScene) {
    if (this.#scene === scene) return;
    this.#scene = scene;
    this.#finishedWin = false;
    if (scene === "town") this.setDucked(false);
    this.#syncMusic();
  }

  setDucked(ducked: boolean) {
    if (ducked === this.#ducked) return;
    this.#ducked = ducked;
    if (this.#context && this.#music) {
      ramp(this.#music, this.#musicVolume(), this.#context.currentTime, ducked ? 0.15 : 0.42);
    }
  }

  setVisible(visible: boolean) {
    if (!visible) this.#finishVoice?.();
    const context = this.#context;
    if (!context) return;
    if (visible) this.activate();
    else if (context.state === "running") {
      void context.suspend().then(() => {
        if (this.#context === context && !document.hidden) this.activate();
      }).catch(() => {});
    }
  }

  play(cue: SoundCue, seconds?: number): (() => void) | undefined {
    if (!this.#volumes.effects || document.hidden) return;
    this.activate();
    const context = this.#context;
    const output = this.#effects;
    if (!context || !output) return;
    let cancelled = false;
    let active: { source?: AudioBufferSourceNode; level: GainNode } | undefined;
    const started = performance.now();
    const canStart = () => !cancelled && this.#context === context && context.state === "running"
      && !!this.#volumes.effects && !document.hidden;
    const run = () => {
      if (!canStart()) return;
      if (isSting(cue)) {
        try {
          const level = context.createGain();
          level.connect(output);
          active = { level };
          playSting(cue, context, level, context.currentTime, this.#chapter?.transpose);
        } catch { /* A missing synth node should not stop the match. */ }
        return;
      }
      void this.#buffer(effects()[cue], context).then((buffer) => {
        if (!canStart() || performance.now() - started > 700) return;
        const source = context.createBufferSource();
        const level = context.createGain();
        active = { source, level };
        source.buffer = buffer;
        level.gain.value = effectLevels[cue];
        source.connect(level);
        level.connect(output);
        source.onended = () => {
          active = undefined;
          source.disconnect();
          level.disconnect();
        };
        if (seconds && buffer.duration > seconds) {
          const end = context.currentTime + seconds;
          level.gain.setValueAtTime(effectLevels[cue], end - 0.08);
          level.gain.linearRampToValueAtTime(0, end);
          source.start(0, 0, seconds);
        } else source.start();
      }).catch(() => {});
    };
    if (context.state === "running") run();
    else void context.resume().then(run).catch(() => {});
    return () => {
      if (cancelled) return;
      cancelled = true;
      if (!active || context.state === "closed") return;
      const now = context.currentTime;
      ramp(active.level, 0, now, 0.035);
      active.source?.stop(now + 0.04);
    };
  }

  preloadVoice(url: string) {
    if (url && this.#volumes.voice !== false && this.#volumes.effects && this.#context) void this.#voiceBuffer(url, this.#context).catch(() => {});
  }

  #voiceBuffer(url: string, context: AudioContext) {
    this.#recentVoiceBanks.delete(url);
    this.#recentVoiceBanks.add(url);
    // 一轮通常只用问询员和一位证人。及时释放旧录音解码后的长音轨。
    if (this.#recentVoiceBanks.size > 3) {
      const oldest = this.#recentVoiceBanks.values().next().value!;
      this.#recentVoiceBanks.delete(oldest);
      this.#buffers.delete(oldest);
    }
    return this.#buffer(url, context);
  }

  playVoice(clips: readonly VoiceClip[], text: string, onEnd: () => void) {
    this.#finishVoice?.();
    if (this.#volumes.voice === false || !this.#volumes.effects || document.hidden) {
      onEnd();
      return;
    }
    let stopped = false;
    let fallbackStarted = false;
    let timer: number | undefined;
    const sources: AudioBufferSourceNode[] = [];
    let output: GainNode | undefined;
    let speech: SpeechSynthesisUtterance | undefined;
    const stop = () => {
      if (stopped) return;
      stopped = true;
      window.clearTimeout(timer);
      if (this.#finishVoice === finish) {
        this.#finishVoice = undefined;
        if (this.#music && this.#context) ramp(this.#music, this.#musicVolume(), this.#context.currentTime, .35);
      }
      for (const source of sources) {
        source.onended = null;
        source.stop();
        source.disconnect();
      }
      output?.disconnect();
      if (speech) {
        speech.onend = speech.onerror = null;
        window.speechSynthesis.cancel();
      }
    };
    const finish = () => {
      if (stopped) return;
      stop();
      onEnd();
    };
    this.#finishVoice = finish;
    if (this.#music && this.#context) ramp(this.#music, this.#musicVolume(), this.#context.currentTime, .1);
    const fallback = () => {
      if (stopped || fallbackStarted) return;
      fallbackStarted = true;
      window.clearTimeout(timer);
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance || !text) return finish();
      speech = new SpeechSynthesisUtterance(text);
      speech.lang = "zh-CN";
      speech.volume = .8 * this.#volumes.effects / 100;
      speech.onend = speech.onerror = finish;
      timer = window.setTimeout(finish, 5000 + 350 * text.length);
      window.speechSynthesis.speak(speech);
    };

    this.activate();
    const context = this.#context;
    const effects = this.#effects;
    if (!clips.length || !context || !effects) {
      fallback();
      return stop;
    }
    timer = window.setTimeout(fallback, 6500);
    void Promise.all([
      context.state === "running" ? Promise.resolve() : context.resume(),
      Promise.all(clips.map((clip) => this.#voiceBuffer(clip.url, context))),
    ]).then(([, buffers]) => {
      if (stopped || fallbackStarted || context !== this.#context) return;
      window.clearTimeout(timer);
      output = context.createGain();
      output.gain.value = 1.7;
      output.connect(effects);
      let at = context.currentTime + .035;
      clips.forEach((clip, index) => {
        const buffer = buffers[index];
        const duration = Math.min(clip.duration, buffer.duration - clip.start);
        if (duration <= 0) throw Error("口供配音片段超出音频范围");
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(output!);
        if (index === clips.length - 1) source.onended = finish;
        source.start(at, clip.start, duration);
        sources.push(source);
        at += duration + clip.pause;
      });
    }).catch(() => sources.length ? finish() : fallback());
    return stop;
  }

  interact(cue: InteractionCue) {
    if (!this.#volumes.effects || document.hidden) return;
    this.activate();
    const context = this.#context;
    const output = this.#effects;
    if (!context || !output) return;
    const run = () => {
      if (this.#context !== context || context.state !== "running" || !this.#volumes.effects || document.hidden) return;
      const now = context.currentTime;
      if (now - (this.#interactionTimes.get(cue) ?? -1) < 0.045) return;
      this.#interactionTimes.set(cue, now);
      let buffer = this.#interactions.get(cue);
      if (!buffer) {
        buffer = makeInteractionSample(context, cue);
        this.#interactions.set(cue, buffer);
      }
      const source = context.createBufferSource();
      source.buffer = buffer;
      // Slight differences in strike keep consecutive pencil and paper hits natural.
      if (source.playbackRate && cue !== "adjust") source.playbackRate.value = .967 + Math.random() * .066;
      source.connect(output);
      source.onended = () => source.disconnect();
      source.start();
    };
    if (context.state === "running") run();
    else void context.resume().then(run).catch(() => {});
  }

  dispose() {
    this.#finishVoice?.();
    this.#request++;
    if (this.#context) void this.#context.close().catch(() => {});
    this.#context = null;
    this.#music = null;
    this.#effects = null;
    this.#active = null;
    this.#chapterPosition = 0;
    this.#loadingKey = null;
    this.#loadedEffects = false;
    this.#buffers.clear();
    this.#recentVoiceBanks.clear();
    this.#fallbackScores.clear();
    this.#finishedWin = false;
    this.#interactions.clear();
    this.#interactionTimes.clear();
  }

  #openContext() {
    const context = new AudioContext();
    this.#context = context;
    this.#music = context.createGain();
    this.#effects = context.createGain();
    this.#music.gain.value = this.#musicVolume();
    this.#effects.gain.value = effectsLevel * this.#volumes.effects / 100;
    this.#music.connect(context.destination);
    this.#effects.connect(context.destination);
    return context;
  }

  #begin() {
    const context = this.#context;
    if (!context || document.hidden) return;
    if (!this.#loadedEffects && this.#volumes.effects) {
      this.#loadedEffects = true;
      for (const url of Object.values(effects())) void this.#buffer(url, context).catch(() => {});
    }
    this.#syncMusic();
  }

  #musicVolume() {
    return (this.#ducked || this.#finishVoice ? quietMusicLevel : musicLevel) * this.#volumes.music / 100;
  }

  #buffer(url: string, context: AudioContext) {
    const cached = this.#buffers.get(url);
    if (cached) return cached;
    const pending = (url ? fetch(url) : Promise.reject(new Error("音频素材缺失"))).then((response) => {
      if (!response.ok) throw Error(`Audio HTTP ${response.status}`);
      return response.arrayBuffer();
    }).then((data) => context.decodeAudioData(data));
    this.#buffers.set(url, pending);
    void pending.catch(() => {
      if (this.#buffers.get(url) === pending) this.#buffers.delete(url);
    });
    return pending;
  }

  #musicBuffer(scene: SoundScene, context: AudioContext, chapter: ChapterScore | null) {
    const original = () => this.#buffer(musicFiles()[scene], context);
    const recording = chapter ? this.#buffer(chapter.url, context).catch(original) : original();
    return recording.catch((failure: unknown) => {
      if (scene === "win" || !window.OfflineAudioContext || context !== this.#context) throw failure;
      const originalScene = scene === "town" ? "town" : "match";
      const fallback = this.#fallbackScores.get(originalScene);
      if (fallback) return fallback;
      const render = renderTownScore(originalScene).then((buffer) => softenedLoop(context, buffer));
      this.#fallbackScores.set(originalScene, render);
      return render;
    });
  }

  #syncMusic() {
    const context = this.#context;
    const output = this.#music;
    const scene = this.#scene;
    if (!context || !output || context.state !== "running" || !this.#volumes.music || document.hidden) return;
    const chapter = scene === "town" || scene === "match" ? this.#chapter : null;
    const key = chapter?.url ?? scene;
    // Cancel stale decodes even when returning to the still-playing track.
    if (this.#loadingKey === key) return;
    if (this.#loadingKey !== null) {
      this.#request++;
      this.#loadingKey = null;
    }
    if (this.#active?.key === key || (scene === "win" && this.#finishedWin)) return;
    if (scene === "night") void this.#buffer(this.#chapter?.url ?? musicFiles().match, context).catch(() => {});
    if (scene === "match") {
      void this.#buffer(musicFiles().night, context).catch(() => {});
      void this.#buffer(musicFiles().win, context).catch(() => {});
    }
    const request = ++this.#request;
    this.#loadingKey = key;
    void this.#musicBuffer(scene, context, chapter).then((buffer) => {
      if (request !== this.#request || this.#context !== context || !this.#volumes.music || document.hidden) return;
      const source = context.createBufferSource();
      const gain = context.createGain();
      const now = context.currentTime;
      source.buffer = buffer;
      source.loop = scene !== "win";
      gain.gain.value = 0;
      source.connect(gain).connect(output);
      // Preserve the phrase over night/day changes instead of repeating bar 1.
      const offset = chapter ? this.#chapterPosition % buffer.duration : 0;
      source.start(now, offset);
      ramp(gain, 1, now, 0.65);
      if (this.#active) {
        const previous = this.#active;
        if (previous.key === this.#chapter?.url) this.#chapterPosition = now - previous.startedAt;
        ramp(previous.gain, 0, now, 0.65);
        previous.source.onended = () => { previous.source.disconnect(); previous.gain.disconnect(); };
        previous.source.stop(now + 0.7);
      }
      this.#active = { key, source, gain, startedAt: now - offset };
      if (scene === "win") {
        source.onended = () => {
          source.disconnect();
          gain.disconnect();
          if (this.#active?.source === source) {
            this.#active = null;
            this.#finishedWin = true;
          }
        };
      }
    }).catch(() => {}).finally(() => {
      if (request === this.#request) this.#loadingKey = null;
    });
  }
}
