import { roleName } from "./roles.ts";
import type { RoleId } from "./types.ts";
import type { DeliveryVoice } from "./voice-scenes.ts";

const casting = {
  bellkeeper: "watcher", roundsman: "watcher", lookout: "inspector",
  watcher: "watcher", tracker: "watcher", pathfinder: "watcher", journalist: "watcher",
  doctor: "doctor", medium: "doctor", swapper: "doctor", bystander: "doctor",
  inspector: "inspector", sheriff: "inspector", registrar: "inspector", confirmer: "inspector",
  bodyguard: "inspector", veteran: "inspector", hunter: "inspector", bounty: "inspector",
  scrambler: "inspector", scapegoat: "inspector", godfather: "inspector", mafioso: "inspector",
  janitor: "inspector", consigliere: "inspector", consort: "inspector", disguiser: "inspector",
} as const satisfies Record<RoleId, string>;

export const legacyVoiceForRole = (role: RoleId) => casting[role];
export type { DeliveryVoice as TestimonyVoice } from "./voice-scenes.ts";
export function voiceForRole(role: RoleId): DeliveryVoice {
  if (role === "journalist" || role === "disguiser") return "reporter";
  if (["bodyguard","hunter","veteran","godfather","consort"].includes(role)) return "guard";
  if (["bystander","swapper","scapegoat","janitor"].includes(role)) return "neighbor";
  return casting[role];
}

const publicVoices = new Map(Object.keys(casting).map(role => [roleName(role as RoleId), voiceForRole(role as RoleId)]));

export function testimonyVoice(heading: string): DeliveryVoice {
  return publicVoices.get(heading.match(/自称([^。\r\n]+)。/)?.[1] ?? "") ?? "watcher";
}

const stayHome: Record<DeliveryVoice, string> = {
  reporter: "我呀？在家呢，谁家也没去。",
  watcher: "我在家。整晚都没出去。",
  doctor: "那晚我在家，谁也没去看。",
  inspector: "我没出门。整晚都在家里。",
  guard: "在家。一步也没出去。",
  neighbor: "我没出门呀，就在自己家。",
};

export function spokenDelivery(text: string, voice: DeliveryVoice) {
  return speechText(text)
    .replace("我整晚没出门，没有访问任何人。", stayHome[voice])
    .replace(/认得。来的是(.+?号)，我看得很清楚。/, "$1来过，我认得。")
    .replace("除我之外，无人上门。", "我守着呢，没见别人过来。")
    .replace("我照看的这个人没有遭到夜袭。", "我照看的人，那晚没遇袭。")
    .replace("有人要伤他……我帮他挡住了。", "有人要伤他……还好，我挡住了。")
    .replace("但夜袭还是落在这个人身上。", "可那个人，还是遇袭了。")
    .replace("我打听到的当晚去向是：整夜未出门。", "我打听过了。那个人整晚都没出门。")
    .replace("我打听到的当晚去向是：去了", "我打听过了。那个人去了")
    .replace("我看到的去向是：整夜未出门。", "我盯着呢，那个人没出过门。")
    .replace("我看到的去向是：去了", "我看见那个人去了")
    .replace(/结果显示，这个人是(善良|邪恶|中立)阵营。/, "我查到的结果是，$1。");
}

// 只在语意完整处换气，号码和紧跟它的动作留在同一遍录音里。
export function deliveryBeats(text: string) {
  return text.replace(/(第[零一二三四五六七八九十百\d]+晚)[，\s]*/g, "$1，|")
    .replace(/([。！？]|……)/g, "$1|")
    .replace(/(办理换门，)/g, "$1|")
    .replace(/(摸清[^：]+)：/g, "$1，|")
    .split("|").map(part => part.trim()).filter(Boolean);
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
    .replace(/(\d+)\s*号/g, (_, n: string) => `${hanNumber(n)}号`)
    .replace(/有(\d+)人来过/g, (_, n: string) => `有${hanNumber(n)}人来过`);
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
