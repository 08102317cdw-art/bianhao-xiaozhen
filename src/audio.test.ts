import { afterEach, describe, expect, it, vi } from "vitest";
import { readSoundPreference, TownAudio, writeSoundPreference } from "./audio.ts";
import { playSting } from "./stings.ts";
import { makeInteractionSample } from "./interaction-audio.ts";

interface FakeOsc {
  type: OscillatorType;
  frequency: { setValueAtTime: (value: number, _time: number) => void; exponentialRampToValueAtTime: () => void };
  connect: () => FakeOsc;
  start: () => void;
  stop: () => void;
  onended: (() => void) | null;
}

function audioGraph() {
  const freqs: number[] = [];
  const starts: string[] = [];
  class FakeContext {
    state = "running";
    currentTime = 0;
    sampleRate = 8000;
    destination = {};
    resumed = 0;

    createGain() {
      return {
        gain: {
          value: 0,
          setValueAtTime: () => {},
          exponentialRampToValueAtTime: () => {},
          cancelScheduledValues: () => {},
          linearRampToValueAtTime: () => {},
        },
        connect: () => {},
      };
    }

    createOscillator(): FakeOsc {
      const osc: FakeOsc = {
        type: "sine",
        frequency: { setValueAtTime: (value: number) => { freqs.push(value); }, exponentialRampToValueAtTime: () => {} },
        connect: () => osc,
        start: () => { starts.push("osc"); },
        stop: () => {},
        onended: null,
      };
      return osc;
    }

    createBuffer() {
      return { getChannelData: () => new Float32Array(8) };
    }

    createBufferSource() {
      return { buffer: null, connect: () => {}, start: () => { starts.push("noise"); }, onended: null };
    }

    createBiquadFilter() {
      return { type: "", frequency: { value: 0 }, connect: () => {} };
    }

    createStereoPanner() {
      return { pan: { value: 0 }, connect: () => {} };
    }

    resume() {
      this.resumed += 1;
      this.state = "running";
      return Promise.resolve();
    }
  }
  return { FakeContext, freqs, starts };
}

afterEach(() => vi.unstubAllGlobals());

describe("sound levels", () => {
  it("generates distinct short samples and routes gestures through the effects volume", () => {
    const graph = audioGraph();
    const samples: Float32Array[] = [];
    class GestureContext extends graph.FakeContext {
      override createBuffer(_channels = 1, frames = 8) {
        const data = new Float32Array(frames);
        samples.push(data);
        return { getChannelData: () => data };
      }
    }
    vi.stubGlobal("window", { AudioContext: GestureContext });
    vi.stubGlobal("AudioContext", GestureContext);
    vi.stubGlobal("document", { hidden: false });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("interaction audio is synthesized")));
    const context = new GestureContext() as unknown as AudioContext;
    makeInteractionSample(context, "tap");
    makeInteractionSample(context, "drop");
    expect(samples.map((sample) => sample.length)).toEqual([360, 1000]);
    expect(samples.every((sample) => sample.some((value) => Math.abs(value) > 0.01))).toBe(true);
    const mixer = new TownAudio({ music: 0, effects: 100 });
    mixer.interact("lift");
    mixer.interact("lift");
    mixer.interact("ready");
    expect(graph.starts).toHaveLength(2);
    mixer.setVolumes({ music: 100, effects: 0 });
    mixer.interact("mark");
    expect(graph.starts).toHaveLength(2);
  });

  it("honors an existing all-sound mute and persists independent levels", () => {
    let saved = "off";
    vi.stubGlobal("localStorage", {
      getItem: () => saved,
      setItem: (_key: string, value: string) => { saved = value; },
    });
    expect(readSoundPreference()).toEqual({ music: 0, effects: 0 });
    const levels = { music: 25, effects: 80, nightShow: false };
    writeSoundPreference(levels);
    expect(readSoundPreference()).toEqual(levels);
    saved = "on";
    expect(readSoundPreference()).toEqual({ music: 100, effects: 100 });
  });

  it("跳过转场时取消尚未解码的音效，已开始的拟音随画面淡出", async () => {
    const graph = audioGraph();
    const playback: Array<{ start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }> = [];
    let decode: ((buffer: { duration: number }) => void) | undefined;
    class SceneContext extends graph.FakeContext {
      override createBufferSource() {
        const source = { ...super.createBufferSource(), start: vi.fn(), stop: vi.fn() };
        playback.push(source);
        return source;
      }
      decodeAudioData() {
        return new Promise<{ duration: number }>((resolve) => { decode = resolve; });
      }
    }
    vi.stubGlobal("window", { AudioContext: SceneContext });
    vi.stubGlobal("AudioContext", SceneContext);
    vi.stubGlobal("document", { hidden: false });
    vi.stubGlobal("fetch", vi.fn((url: string) => url.includes("cards-riffle")
      ? Promise.resolve({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) })
      : Promise.reject(new Error("仅提供洗牌测试素材"))));
    const mixer = new TownAudio({ music: 0, effects: 100 });
    const skip = mixer.play("shuffle", 1.76);
    skip?.();
    await vi.waitFor(() => expect(decode).toBeDefined());
    decode!({ duration: 1.96 });
    const stop = mixer.play("shuffle", 1.76);
    await vi.waitFor(() => expect(playback).toHaveLength(1));
    expect(playback[0]?.start).toHaveBeenCalledWith(0, 0, 1.76);
    stop?.();
    expect(playback[0]?.stop).toHaveBeenCalledWith(.04);
  });

  it("attenuates the music and effects buses independently, including during a cutscene", () => {
    const gains: { value: number }[] = [];
    class AudioMixer {
      state = "running";
      currentTime = 0;
      destination = {};

      createGain() {
        const gain = {
          value: 0,
          cancelScheduledValues: () => {},
          setValueAtTime: (value: number) => { gain.value = value; },
          linearRampToValueAtTime: (value: number) => { gain.value = value; },
        };
        gains.push(gain);
        return { gain, connect: () => {} };
      }
    }
    vi.stubGlobal("window", { AudioContext: AudioMixer });
    vi.stubGlobal("AudioContext", AudioMixer);
    vi.stubGlobal("document", { hidden: false });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("no audio download in the mixer test")));
    const mixer = new TownAudio({ music: 50, effects: 100 });
    mixer.activate();
    expect(gains.map((gain) => gain.value)).toEqual([.21, .46]);
    mixer.setVolumes({ music: 0, effects: 100 });
    expect(gains.map((gain) => gain.value)).toEqual([0, .46]);
    mixer.setVolumes({ music: 50, effects: 0 });
    mixer.setDucked(true);
    expect(gains.map((gain) => gain.value)).toEqual([.05, 0]);
    mixer.setDucked(false);
    expect(gains.map((gain) => gain.value)).toEqual([.21, 0]);
  });

  it("synthesizes a correct hit and a different celebration without a sound file", async () => {
    const correct = audioGraph();
    playSting("correct", new correct.FakeContext() as unknown as AudioContext, {} as AudioNode);
    const celebrate = audioGraph();
    playSting("celebrate", new celebrate.FakeContext() as unknown as AudioContext, {} as AudioNode);
    const miss = audioGraph();
    playSting("miss", new miss.FakeContext() as unknown as AudioContext, {} as AudioNode);
    expect(correct.starts).toContain("noise");
    expect(celebrate.starts).not.toContain("noise");
    expect(correct.freqs).not.toEqual(celebrate.freqs);
    expect(miss.freqs).not.toEqual(correct.freqs);
    expect(correct.freqs).toContain(392);
    expect(celebrate.freqs).toContain(261.63);

    const graph = audioGraph();
    class Suspended extends graph.FakeContext {
      override state = "suspended";
      override resume() {
        this.resumed += 1;
        return Promise.resolve().then(() => { this.state = "running"; });
      }
    }
    vi.stubGlobal("window", { AudioContext: Suspended });
    vi.stubGlobal("AudioContext", Suspended);
    vi.stubGlobal("document", { hidden: false });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("synth cues do not download audio")));
    const mixer = new TownAudio({ music: 0, effects: 100 });
    mixer.play("correct");
    expect(graph.starts).toEqual([]);
    for (let step = 0; step < 6; step++) await Promise.resolve();
    expect(graph.freqs).toContain(392);
    expect(graph.starts).toContain("noise");
    const quiet = new TownAudio({ music: 100, effects: 0 });
    const before = graph.starts.length;
    quiet.play("celebrate");
    expect(graph.starts.length).toBe(before);
  });
});

describe("chapter score", () => {
  function recordings(unavailable?: string) {
    const starts: { url: string; at: number; offset: number; loop: boolean }[] = [];
    let now = 0;
    class RecordingContext {
      state = "running";
      get currentTime() { return now; }
      destination = {};
      createGain() {
        const gain = {
          value: 0,
          cancelScheduledValues: () => {},
          setValueAtTime: (value: number) => { gain.value = value; },
          linearRampToValueAtTime: (value: number) => { gain.value = value; },
        };
        return { gain, connect: () => {}, disconnect: () => {} };
      }
      createBufferSource() {
        return {
          buffer: { url: "" },
          loop: false,
          connect: (node: GainNode) => node,
          disconnect: () => {},
          start(at: number, offset: number) {
            starts.push({ url: this.buffer.url, at, offset, loop: this.loop });
          },
          stop: () => {},
        };
      }
      decodeAudioData(url: string) {
        return Promise.resolve({ url, duration: 45 });
      }
    }
    vi.stubGlobal("window", { AudioContext: RecordingContext });
    vi.stubGlobal("AudioContext", RecordingContext);
    vi.stubGlobal("document", { hidden: false });
    const fetch = vi.fn(async (url: string) => ({
      ok: !unavailable || !url.includes(unavailable), status: 404, arrayBuffer: async () => url,
    }));
    vi.stubGlobal("fetch", fetch);
    const mixer = new TownAudio({ music: 100, effects: 0 });
    return { starts, mixer, fetch, at: (time: number) => { now = time; } };
  }

  it("keeps the phrase over a night transition and doesn't fetch unrelated scores", async () => {
    const { starts, fetch, mixer, at } = recordings();
    mixer.setChapter("harbor");
    mixer.activate();
    await vi.waitFor(() => expect(starts).toHaveLength(1));
    expect(starts[0].url).toContain("score-harbor");
    expect(starts[0].loop).toBe(true);
    expect(mixer.chapterTitle).toBe("潮汐电报");
    expect(fetch).toHaveBeenCalledTimes(1);
    at(4);
    mixer.setScene("match");
    at(57);
    mixer.setScene("night");
    await vi.waitFor(() => expect(starts).toHaveLength(2));
    expect(starts[1].url).toContain("night-stakeout");
    at(60);
    mixer.setScene("match");
    await vi.waitFor(() => expect(starts).toHaveLength(3));
    expect(starts[2]).toMatchObject({ url: starts[0].url, at: 60, offset: 12 });
    mixer.setScene("win");
    await vi.waitFor(() => expect(starts[3]?.loop).toBe(false));
  });

  it("keeps the latest selection through rapid clicks and silently falls back when a file fails", async () => {
    const { starts, mixer } = recordings("score-express");
    mixer.activate();
    mixer.setChapter("blizzard");
    mixer.setChapter("clocktower");
    await vi.waitFor(() => expect(starts).toHaveLength(1));
    expect(starts[0].url).toContain("score-clocktower");
    mixer.setVolumes({ music: 0, effects: 0 });
    mixer.setChapter("express");
    mixer.setScene("match");
    expect(starts).toHaveLength(1);
    mixer.setVolumes({ music: 50, effects: 0 });
    await vi.waitFor(() => expect(starts[1]?.url).toContain("cross-examination"));
    mixer.setChapter(null);
    mixer.setScene("town");
    await vi.waitFor(() => expect(starts[2]?.url).toContain("case-files"));
  });
});

describe("角色录音", () => {
  it("按语气留白，跳过时淡出，旧回调不能截停下一句", async () => {
    const graph = audioGraph();
    const starts: number[][] = [];
    const stops: number[] = [];
    const fades: number[][] = [];
    class DialogueContext extends graph.FakeContext {
      override createGain() {
        const node = super.createGain();
        return { ...node, disconnect() {}, gain: { ...node.gain,
          linearRampToValueAtTime: (...args: number[]) => { fades.push(args); },
        } };
      }
      override createBufferSource() {
        return { ...super.createBufferSource(), start: (...args: number[]) => { starts.push(args); },
          stop: (when: number) => { stops.push(when); }, disconnect() {} };
      }
      decodeAudioData() { return Promise.resolve({ duration: 25 }); }
    }
    const context = new DialogueContext();
    vi.stubGlobal("AudioContext", class { constructor() { return context; } });
    vi.stubGlobal("window", { AudioContext, setTimeout, clearTimeout });
    vi.stubGlobal("document", { hidden: false });
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) })));
    const mixer = new TownAudio({ music: 0, effects: 100 });
    const done = vi.fn();
    const stop = mixer.playVoice([
      { url: "question", start: 3, duration: 1.2, pause: .31 },
      { url: "answer", start: 5, duration: 1.5, pause: 0 },
    ], done);
    await vi.waitFor(() => expect(starts).toHaveLength(2));
    expect(starts[1][0] - starts[0][0]).toBeCloseTo(1.51);
    context.currentTime = 1;
    stop?.();
    stop?.();
    expect(fades).toContainEqual([0, 1.024]);
    expect(stops).toEqual([1.026, 1.026]);
    expect(done).not.toHaveBeenCalled();
  });

  it("音轨缺失时保留字幕，不切换到设备默认朗读声", async () => {
    const { FakeContext } = audioGraph();
    const speak = vi.fn();
    vi.stubGlobal("window", { AudioContext: FakeContext, speechSynthesis: { speak }, setTimeout, clearTimeout });
    vi.stubGlobal("AudioContext", FakeContext);
    vi.stubGlobal("document", { hidden: false });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const done = vi.fn();
    const mixer = new TownAudio({ music: 0, effects: 85 });
    mixer.playVoice([{ url: "missing", start: 1, duration: 2, pause: 0 }], done);
    await vi.waitFor(() => expect(done).toHaveBeenCalledOnce());
    expect(speak).not.toHaveBeenCalled();
  });
});
