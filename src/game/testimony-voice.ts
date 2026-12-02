import { roleName } from "./roles.ts";
import type { RoleId } from "./types.ts";

const casting = {
  watcher: "watcher", tracker: "watcher", pathfinder: "watcher", journalist: "watcher",
  doctor: "doctor", medium: "doctor", swapper: "doctor", bystander: "doctor",
  inspector: "inspector", sheriff: "inspector", registrar: "inspector", confirmer: "inspector",
  bodyguard: "inspector", veteran: "inspector", hunter: "inspector", bounty: "inspector",
  scrambler: "inspector", scapegoat: "inspector", godfather: "inspector", mafioso: "inspector",
  janitor: "inspector", consigliere: "inspector", consort: "inspector", disguiser: "inspector",
} as const satisfies Record<RoleId, string>;

export type TestimonyVoice = typeof casting[RoleId];
export const voiceForRole = (role: RoleId): TestimonyVoice => casting[role];

const publicVoices = new Map(Object.entries(casting).map(([role, voice]) => [roleName(role as RoleId), voice]));

export function testimonyVoice(heading: string): TestimonyVoice {
  return publicVoices.get(heading.match(/自称([^。\r\n]+)。/)?.[1] ?? "") ?? "watcher";
}

const digits = "零一二三四五六七八九";

function hanNumber(value: string) {
  const number = Number(value);
  if (number < 10) return digits[number];
  if (number >= 100) return value;
  const ten = Math.floor(number / 10);
  return (ten === 1 ? "" : digits[ten]) + "十" + (number % 10 ? digits[number % 10] : "");
}

export function speechText(text: string) {
  return text.replace(/[\[\]【】]/g, "")
    .replace(/第\s*(\d+)\s*夜/g, (_, n: string) => `第${hanNumber(n)}晚`)
    .replace(/(\d+)\s*号/g, (_, n: string) => `${hanNumber(n)}号`);
}

export function directedTestimony(text: string, asks = false) {
  if (asks) return text.replace(/^我认出了(\d+号)。$/, "认得。来的是$1，我看得很清楚。");
  return text.replace(/，为这个人挡住夜袭。$/, "。有人要伤他……我帮他挡住了。")
    .replace(/我(?:去)?护理(\[\d+号\])/, "我去给$1做护理")
    .replace(/在我的查验中，这个人显示为(善良|中立|邪恶)。$/, "结果显示，这个人是$1阵营。");
}

export function voicePhrases(text: string): { text: string; pause: number }[] {
  const normalized = speechText(text)
    .replace(/(第[零一二三四五六七八九十]+晚|[零一二三四五六七八九十]+号)/g, "|$1|")
    .replace(/(查明的真实身份是|此人的真实身份是)/g, "$1|");
  const phrases: { text: string; pause: number }[] = [];
  for (const part of normalized.split(/([。！？…；，、：|\s]+)/)) {
    if (!part) continue;
    if (!/^[。！？…；，、：|\s]/.test(part)) phrases.push({ text: part, pause: 0.035 });
    else if (phrases.length) phrases.at(-1)!.pause =
      part.includes("…") ? 0.30 : /[。！？]/.test(part) ? 0.18 : /[；，、：]/.test(part) ? 0.11 : 0.035;
  }
  return phrases;
}
