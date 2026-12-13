import type { TownAudio, VoiceClip } from "../audio.ts";
import { deliveryBeats, spokenDelivery } from "../game/testimony-voice.ts";
import { alternateLines, questions, type DeliveryVoice } from "../game/voice-scenes.ts";
import cast from "../assets/voices/cast.json";
import type { StreetFrame } from "./street-replay.ts";

type Cast = DeliveryVoice | "town";
const castFiles = import.meta.glob<string>("../assets/voices/cast-*.mp3", { query: "?url", import: "default", eager: true });

// Keep the index and its recordings together, even in the standalone and Astrocade builds.
function take(voice: Cast, line: string, pause = 0): VoiceClip | undefined {
  const entries: Record<string, number[]> = cast[voice];
  const range = entries[line];
  if (!range) return;
  const bank = range[2] === 1 ? "town" : voice;
  const url = castFiles[`../assets/voices/cast-${bank}.mp3`];
  if (!url) return;
  return { url, start: range[0], duration: range[1], pause };
}

export function prepareSceneVoices(audio: TownAudio) {
  const cry = take("town", "啊！");
  if (cry) audio.preloadVoice(cry.url);
}

export function playSceneLine(audio: TownAudio, voice: Cast, text: string, done = () => {}) {
  const recorded = take(voice, text);
  return audio.playVoice(recorded ? [recorded] : [], done);
}

const pacing: Record<DeliveryVoice, number> = {
  guard: 1.08, watcher: 1, inspector: 1.03, reporter: .90, doctor: 1.02, neighbor: .96,
};

function breath(line: string, next: string, voice: DeliveryVoice) {
  // The mastering pass retains a little air on both sides of each recording.
  if (line.endsWith("、")) return .08;
  if (line.endsWith("，")) return (line.endsWith("晚，") ? .085 : .055) * pacing[voice];
  if (next.startsWith("第")) return .38;
  if (next.startsWith("他的真实") || next.startsWith("我查到")) return .23 * pacing[voice];
  if (next.startsWith("可他")) return .3;
  return .17 * pacing[voice];
}

export function testimonyAudio({ voice, text, question }: NonNullable<StreetFrame["speech"]>, night = 1) {
  const spoken = spokenDelivery(text, voice);
  const turn = Math.max(0, night - 1);
  const questionLine = questions[turn % questions.length];
  const parts = deliveryBeats(spoken).map(line => {
    const variants = alternateLines[voice]?.[line];
    if (!variants) return line;
    const version = turn % (variants.length + 1);
    return version === 0 ? line : variants[version - 1];
  });
  const clips: VoiceClip[] = [];
  if (question) {
    const ask = take("town", questionLine, .31);
    if (ask) clips.push(ask);
  }
  for (let i = 0; i < parts.length; i++) {
    // Prefer a single performance of the first night and action when available.
    const pair = parts[i + 1] && take(voice, parts[i] + parts[i + 1]);
    const clip = pair || take(voice, parts[i]);
    // Unknown historic wording remains in the transcript. Never narrate partial evidence.
    if (!clip) return { clips: [], text: spoken };
    if (pair) i++;
    clip.pause = breath(parts[i], parts[i + 1] ?? "", voice);
    clips.push(clip);
  }
  return { clips, text: (question ? questionLine : "") + parts.join("") };
}
