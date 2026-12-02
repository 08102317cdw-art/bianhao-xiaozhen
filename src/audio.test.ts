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
    const levels = { music: 25, effects: 80 };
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
