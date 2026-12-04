import type { TownAudio, VoiceClip } from "../audio.ts";
import { deliveryBeats, speechText, spokenDelivery, voicePhrases } from "../game/testimony-voice.ts";
import { questionLine, type DeliveryVoice } from "../game/voice-scenes.ts";
import timings from "../assets/voices/timings.json";
import cast from "../assets/voices/cast.json";
import { platformAsset } from "../platform.ts";
import type { StreetFrame } from "./street-replay.ts";

const localBanks = () => ({
  watcher: new URL("../assets/voices/watcher.mp3", import.meta.url).href,
  inspector: new URL("../assets/voices/inspector.mp3", import.meta.url).href,
  doctor: new URL("../assets/voices/doctor.mp3", import.meta.url).href,
  question: new URL("../assets/voices/question.mp3", import.meta.url).href,
});
const question = "等一下。你认得那个人吗？";
type Cast = DeliveryVoice | "town";
const castFiles = import.meta.glob<string>("../assets/voices/cast-*.mp3", { query: "?url", import: "default", eager: true });

function take(voice: Cast, line: string, pause = 0): VoiceClip | undefined {
  const entries: Record<string, number[]> = cast[voice];
  const range = entries[line];
  if (!range) return;
  if (range[2] === 2) {
    const url = import.meta.env.MODE === "astrocade" ? platformAsset("town_cast_extra") : new URL("../assets/voices/cast-extra.mp3", import.meta.url).href;
    return { url, start: range[0], duration: range[1], pause };
  }
  const bank = range[2] ? "town" : voice;
  const url = import.meta.env.MODE === "astrocade" ? platformAsset(`town_cast_${bank}`) : castFiles[`../assets/voices/cast-${bank}.mp3`];
  return { url, start: range[0], duration: range[1], pause };
}

export function prepareSceneVoices(audio: TownAudio) {
  const cry = take("town","啊！");
  if (cry) audio.preloadVoice(cry.url);
}

export function playSceneLine(audio: TownAudio, voice: Cast, text: string, done = () => {}) {
  const recorded = take(voice, text);
  return audio.playVoice(recorded ? [recorded] : [], text === "啊！" ? "" : text, done);
}

function breath(text: string, voice: DeliveryVoice) {
  const duration = text.endsWith("……") ? .30 : text.endsWith("？") ? .21 : text.endsWith("，") ? .08 : .16;
  return duration * (voice === "reporter" ? .82 : voice === "guard" ? 1.18 : 1);
}

function clip(voice: keyof typeof timings, text: string, pause: number): VoiceClip | undefined {
  const index: Record<string, number[]> = timings[voice];
  const range = index[text];
  if (!range) return;
  const url = import.meta.env.MODE === "astrocade" ? platformAsset(`town_testimony_${voice}`) : localBanks()[voice];
  return { url, start: range[0], duration: range[1], pause };
}

function legacyClips(voice: keyof typeof timings, text: string) {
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
  return phrases.map((phrase) => clip(voice, phrase.text, phrase.pause));
}

export function testimonyAudio({ voice, text, question: asks }: NonNullable<StreetFrame["speech"]>) {
  const spoken = spokenDelivery(text, voice);
  const beats = deliveryBeats(spoken);
  if (beats.length > 1 && take(voice, spoken)) {
    beats.splice(0, beats.length, spoken);
  } else if (beats.length > 2 && take(voice, beats.slice(1).join(""))) {
    beats.splice(1, beats.length - 1, beats.slice(1).join(""));
  } else if (beats.length > 1 && take(voice, beats[0] + beats[1])) {
    beats.splice(0, 2, beats[0] + beats[1]);
  }
  const oldVoice = voice === "watcher" || voice === "doctor" || voice === "inspector";
  let parts = beats.flatMap(beat => {
    const whole = take(voice, beat, breath(beat, voice));
    if (whole) return [whole];
    if (oldVoice) return legacyClips(voice, beat);
    return voicePhrases(beat).map(p => take(voice, p.text, p.pause));
  });
  let transcript = spoken;
  if (oldVoice && parts.some(part => !part)) {
    parts = legacyClips(voice, text);
    transcript = speechText(text);
  }
  if (asks) parts.unshift(take("town", questionLine, .24) ?? clip("question", question, .24));
  return { clips: parts.every(p => p !== undefined) ? parts : [], text: (asks ? questionLine : "") + transcript };
}
