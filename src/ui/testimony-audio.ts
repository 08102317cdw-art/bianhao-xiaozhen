import type { VoiceClip } from "../audio.ts";
import { speechText, voicePhrases } from "../game/testimony-voice.ts";
import timings from "../assets/voices/timings.json";
import { platformAsset } from "../platform.ts";
import type { StreetFrame } from "./street-replay.ts";

const localBanks = () => ({
  watcher: new URL("../assets/voices/watcher.mp3", import.meta.url).href,
  inspector: new URL("../assets/voices/inspector.mp3", import.meta.url).href,
  doctor: new URL("../assets/voices/doctor.mp3", import.meta.url).href,
  question: new URL("../assets/voices/question.mp3", import.meta.url).href,
});
const question = "等一下。你认得那个人吗？";

function clip(voice: keyof typeof timings, text: string, pause: number): VoiceClip | undefined {
  const index: Record<string, number[]> = timings[voice];
  const range = index[text];
  if (!range) return;
  const url = import.meta.env.MODE === "astrocade" ? platformAsset(`town_testimony_${voice}`) : localBanks()[voice];
  return { url, start: range[0], duration: range[1], pause };
}

export function testimonyAudio({ voice, text, question: asks }: NonNullable<StreetFrame["speech"]>) {
  const phrases = voicePhrases(text);
  for (let i = phrases.length - 1; i > 0; i--) {
    const previous = phrases[i - 1];
    const current = phrases[i];
    const joined = previous.text + current.text;
    if (previous.pause === .035 && clip(voice, joined, current.pause)) {
      phrases.splice(i - 1, 2, { text: joined, pause: current.pause });
    } else if (i > 1 && previous.pause === .035 && phrases[i - 2].pause === .035) {
      const longer = phrases[i - 2].text + joined;
      if (clip(voice, longer, current.pause)) {
        phrases.splice(i - 2, 3, { text: longer, pause: current.pause });
        i--;
      }
    }
  }
  const clips = phrases.map((phrase) => clip(voice, phrase.text, phrase.pause));
  if (asks) clips.unshift(clip("question", question, .22));
  return {
    clips: clips.every((part) => part !== undefined) ? clips : [],
    text: speechText((asks ? question : "") + text),
  };
}
