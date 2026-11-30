import { renderTownScore, type SoundScene } from "./score.ts";

export type SoundCue = "file" | "night" | "attack" | "dawn" | "seal";

const preferenceKey = "bianhao-xiaozhen:audio";
const musicLevel = 0.42;
const quietMusicLevel = 0.16;
const effectLevels: Record<SoundCue, number> = { file: 0.9, night: 0.8, attack: 0.62, dawn: 0.78, seal: 0.58 };
const effects: Record<SoundCue, string> = {
  file: new URL("./assets/audio/file-card.mp3", import.meta.url).href,
  night: new URL("./assets/audio/night-signal.mp3", import.meta.url).href,
  attack: new URL("./assets/audio/shutter.mp3", import.meta.url).href,
  dawn: new URL("./assets/audio/first-light.mp3", import.meta.url).href,
  seal: new URL("./assets/audio/case-seal.mp3", import.meta.url).href,
};

export function readSoundPreference() {
  try {
    return localStorage.getItem(preferenceKey) !== "off";
  } catch {
    return true;
  }
}

export function writeSoundPreference(enabled: boolean) {
  try {
    localStorage.setItem(preferenceKey, enabled ? "on" : "off");
  } catch {
    // Keep the setting for this session if storage is unavailable.
  }
}

type MusicTrack = { scene: SoundScene; source: AudioBufferSourceNode; gain: GainNode };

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
  #master: GainNode | null = null;
  #music: GainNode | null = null;
  #effects: GainNode | null = null;
  #buffers = new Map<string, Promise<AudioBuffer>>();
  #scores = new Map<SoundScene, Promise<AudioBuffer>>();
  #loops = new Map<SoundScene, AudioBuffer>();
  #scene: SoundScene = "town";
  #enabled = true;
  #ducked = false;
  #loadedEffects = false;
  #active: MusicTrack | null = null;
  #loadingScene: SoundScene | null = null;
  #request = 0;

  constructor(enabled: boolean) {
    this.#enabled = enabled;
  }

  activate() {
    if (!this.#enabled || document.hidden || !window.AudioContext) return;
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

  setEnabled(enabled: boolean) {
    this.#enabled = enabled;
    if (this.#context && this.#master) {
      ramp(this.#master, enabled ? 1 : 0, this.#context.currentTime, 0.16);
    }
    if (enabled) this.activate();
  }

  setScene(scene: SoundScene) {
    if (this.#scene === scene) return;
    this.#scene = scene;
    if (scene === "town") this.setDucked(false);
    this.#request++;
    this.#loadingScene = null;
    this.#syncMusic();
  }

  setDucked(ducked: boolean) {
    this.#ducked = ducked;
    if (this.#context && this.#music) {
      ramp(this.#music, ducked ? quietMusicLevel : musicLevel, this.#context.currentTime, 0.3);
    }
  }

  setVisible(visible: boolean) {
    const context = this.#context;
    if (!context) return;
    if (visible) this.activate();
    else if (context.state === "running") {
      void context.suspend().then(() => {
        if (this.#context === context && !document.hidden) this.activate();
      }).catch(() => {});
    }
  }

  play(cue: SoundCue) {
    const context = this.#context;
    const output = this.#effects;
    if (!context || !output || !this.#enabled || document.hidden) return;
    const started = performance.now();
    void this.#buffer(effects[cue], context).then((buffer) => {
      if (this.#context !== context || context.state !== "running" || !this.#enabled || document.hidden || performance.now() - started > 1000) return;
      const source = context.createBufferSource();
      const level = context.createGain();
      source.buffer = buffer;
      level.gain.value = effectLevels[cue];
      source.connect(level).connect(output);
      source.onended = () => { source.disconnect(); level.disconnect(); };
      source.start();
    }).catch(() => {});
  }

  dispose() {
    this.#request++;
    if (this.#context) void this.#context.close().catch(() => {});
    this.#context = null;
    this.#active = null;
    this.#loadingScene = null;
    this.#loadedEffects = false;
    this.#buffers.clear();
    this.#scores.clear();
    this.#loops.clear();
  }

  #openContext() {
    const context = new AudioContext();
    this.#context = context;
    this.#master = context.createGain();
    this.#music = context.createGain();
    this.#effects = context.createGain();
    this.#master.gain.value = this.#enabled ? 1 : 0;
    this.#music.gain.value = this.#ducked ? quietMusicLevel : musicLevel;
    this.#effects.gain.value = 0.46;
    this.#music.connect(this.#master);
    this.#effects.connect(this.#master);
    this.#master.connect(context.destination);
    return context;
  }

  #begin() {
    const context = this.#context;
    if (!context || !this.#enabled || document.hidden) return;
    if (!this.#loadedEffects) {
      this.#loadedEffects = true;
      for (const url of Object.values(effects)) void this.#buffer(url, context).catch(() => {});
    }
    this.#syncMusic();
  }

  #buffer(url: string, context: AudioContext) {
    const cached = this.#buffers.get(url);
    if (cached) return cached;
    const pending = fetch(url).then((response) => {
      if (!response.ok) throw Error(`Audio HTTP ${response.status}`);
      return response.arrayBuffer();
    }).then((data) => context.decodeAudioData(data));
    this.#buffers.set(url, pending);
    void pending.catch(() => {
      if (this.#buffers.get(url) === pending) this.#buffers.delete(url);
    });
    return pending;
  }

  #syncMusic() {
    const context = this.#context;
    const output = this.#music;
    const scene = this.#scene;
    if (!context || !output || !window.OfflineAudioContext || context.state !== "running" || !this.#enabled || document.hidden || this.#active?.scene === scene || this.#loadingScene === scene) return;
    const request = ++this.#request;
    this.#loadingScene = scene;
    let score = this.#scores.get(scene);
    if (!score) {
      score = renderTownScore(scene);
      this.#scores.set(scene, score);
      void score.catch(() => {
        if (this.#scores.get(scene) === score) this.#scores.delete(scene);
      });
    }
    void score.then((original) => {
      if (request !== this.#request || this.#context !== context || !this.#enabled || document.hidden) return;
      const buffer = this.#loops.get(scene) ?? softenedLoop(context, original);
      this.#loops.set(scene, buffer);
      const source = context.createBufferSource();
      const gain = context.createGain();
      const now = context.currentTime;
      source.buffer = buffer;
      source.loop = true;
      gain.gain.value = 0;
      source.connect(gain).connect(output);
      source.start();
      ramp(gain, 1, now, 0.65);
      if (this.#active) {
        const previous = this.#active;
        ramp(previous.gain, 0, now, 0.65);
        previous.source.onended = () => { previous.source.disconnect(); previous.gain.disconnect(); };
        previous.source.stop(now + 0.7);
      }
      this.#active = { scene, source, gain };
    }).catch(() => {}).finally(() => {
      if (request === this.#request) this.#loadingScene = null;
    });
  }
}
