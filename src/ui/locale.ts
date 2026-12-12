import entries from "./locale-en.json";
import codex from "./codex-en.json";
import story from "./story-en.json";
import motion from "./motion-en.json";
import play from "./play-en.json";
import sound from "./sound-en.json";
import archive from "./archive-en.json";

export type Language = "zh" | "en";
let language: Language = "zh";
export const setLanguage = (value: Language) => { language = value; };
const table: Record<string, string> = { ...entries, ...story, ...play, ...motion, ...sound, ...archive, ...codex };
const han = /[\u3400-\u9fff]/;
const escaped = (part: string) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const patterns = Object.entries(table).filter(([key]) => key.includes("§"))
  .sort(([a], [b]) => b.replaceAll("§", "").length - a.replaceAll("§", "").length)
  .map(([key, translation]) => ({ pattern: new RegExp("^" + key.split("§").map(escaped).join("([\\s\\S]*?)") + "$"), translation }));
const cache = new Map<string, string>();

export function english(text: string, depth = 0): string {
  if (!han.test(text) || depth > 9) return text;
  const fixed = table[text];
  if (fixed !== undefined && !text.includes("§")) return fixed;
  const saved = cache.get(text);
  if (saved !== undefined) return saved;
  const trimmed = text.trim();
  if (trimmed !== text) return text.replace(trimmed, () => english(trimmed, depth + 1));
  if (/^\[[^\]]+\]$/.test(text)) return "[" + english(text.slice(1, -1), depth + 1) + "]";
  if (text.includes("\n")) return text.split("\n").map(line => english(line, depth + 1)).join("\n");
  let result = text;
  for (const {pattern, translation} of patterns) {
    const hit = pattern.exec(text);
    if (!hit || hit.slice(1).includes(text)) continue;
    let n = 0;
    result = translation.replace(/§(\d+)?/g, (_, explicit?: string) => english(hit[explicit ? Number(explicit) : ++n] ?? "", depth + 1));
    break;
  }
  if (result === text) {
    const parts = text.split(/(\n+| · |、|　|“|”)/);
    if (parts.length > 1) result = parts.map(p => p === "、" ? ", " : english(p, depth + 1)).join("");
    else if (text.includes("。") && text.indexOf("。") < text.length - 1) {
      result = (text.match(/[^。]+。?/g) ?? []).map(p => english(p, depth + 1)).join(" ");
    } else if (text.endsWith("。")) {
      result = english(text.slice(0, -1), depth + 1) + ".";
    }
  }
  if (cache.size > 5000) cache.clear();
  cache.set(text, result);
  return result;
}

type Props = Record<string, unknown>;
function children(value: unknown): unknown {
  if (typeof value === "string") return english(value);
  if (!Array.isArray(value)) return value;
  if (value.every(v => typeof v === "string" || typeof v === "number")) {
    const line = english(value.join(""));
    if (!han.test(line)) return [line];
  }
  return value.map(children);
}

// 仅翻译交给浏览器的文字。证据、存档、笔记输入和音轨索引继续使用原始数据。
export function displayProps(type: unknown, input: unknown): unknown {
  if (!input || typeof input !== "object") return input;
  const props = input as Props;
  if (language === "zh" || (typeof type !== "string" && type !== Symbol.for("react.fragment")) || props.translate === "no") return props;
  const next = { ...props };
  if ("children" in props) next.children = children(props.children);
  for (const key of ["title", "aria-label", "placeholder", "alt", "aria-valuetext", "label"]) {
    if (typeof props[key] === "string") next[key] = english(props[key]);
  }
  return next;
}
