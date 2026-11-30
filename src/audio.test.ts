import { afterEach, describe, expect, it, vi } from "vitest";
import { readSoundPreference, TownAudio, writeSoundPreference } from "./audio.ts";

afterEach(() => vi.unstubAllGlobals());

describe("sound levels", () => {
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
    expect(gains.map((gain) => gain.value)).toEqual([.08, 0]);
    mixer.setDucked(false);
    expect(gains.map((gain) => gain.value)).toEqual([.21, 0]);
  });
});
