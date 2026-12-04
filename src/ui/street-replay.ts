import type { LogEntry, Statement } from "../game/types.ts";
import { directedTestimony, testimonyVoice, type TestimonyVoice } from "../game/testimony-voice.ts";
import type { NightNotice } from "./rounds.ts";

export type StreetMark = "lamp" | "eye" | "lens" | "shield" | "bar" | "exchange" | "scene";
export interface StreetFrame {
  night: number;
  heading: string;
  quote: string;
  mark: StreetMark;
  dawn?: boolean;
  homes: string[];
  routes: { from: string; to: string }[];
  speech?: { voice: TestimonyVoice; text: string; question?: boolean };
}

// 动作决定镜头用语和图记，路线始终来自这份口供公开的事实。
const actions = {
  count: ["听门铃", "eye"], rendezvous: ["赴约接应", "lamp"],
  idle: ["留在住处", "lamp"], lurk: ["潜伏", "lamp"], suppress: ["按兵不动", "lamp"],
  blocked: ["行动受阻", "bar"], block: ["门前拦截", "bar"], watch: ["观察住处", "eye"],
  inspect: ["查验线索", "lens"], sheriff: ["登门查访", "lens"], track: ["跟踪目标", "eye"],
  journal: ["走访取证", "lens"], protect: ["上门护理", "shield"], guard: ["保护住户", "shield"],
  intercept: ["挡下袭击", "shield"], confirm: ["验明身份", "lens"], "confirm-idle": ["按兵未动", "lamp"],
  medium: ["调查死者", "lens"], "medium-none": ["当夜无死者", "lamp"], "medium-fail": ["调查落空", "lens"],
  swap: ["上门办理换门", "exchange"], alert: ["在家警戒", "shield"], bounty: ["核对契约", "lens"],
  kill: ["夜袭行动", "scene"], clean: ["清理现场", "lens"], consig: ["摸查身份", "lens"],
  disguise: ["伪装行动", "eye"], "scrambler-true": ["扰乱查验", "exchange"],
} satisfies Record<NonNullable<Statement["action"]>, [string, StreetMark]>;

function statementFrames(actor: string, statement: Statement, voice: TestimonyVoice): StreetFrame[] {
  const { night, facts, action, text: quote } = statement;
  const [heading, mark] = action ? actions[action] : ["行动口供", "lamp"] as const;
  const visits = facts.filter((fact) => fact.k === "visits");
  const own = visits.find((fact) => fact.who === actor);
  const targets = own?.tos ?? [];
  const routes = (from: string, tos: string[]) => tos.filter((to) => from !== to).map((to) => ({ from, to }));
  const first: StreetFrame = { night, heading, quote, mark, homes: targets.length ? targets : [actor], routes: routes(actor, targets) };
  const frames = [first];
  for (const fact of facts) {
    if (fact.k === "doorCount") {
      frames.push({ night, heading: `另外来了 ${fact.total - 1} 人`, quote, homes: [fact.house], mark: "eye", routes: [] });
    } else if (fact.k === "sighting") {
      frames.push({ night, heading: fact.visitor ? "认出一名访客" : "未见其他访客", quote, mark: "eye", homes: [fact.house],
        routes: fact.visitor ? routes(fact.visitor, [fact.house]) : [] });
    } else if (fact.k === "swap") {
      frames.push({ night, heading: "两户门牌对调", quote, mark: "exchange", homes: [fact.a, fact.b], routes: [] });
    } else if (fact.k === "watch") {
      frames.push({ night, heading: fact.visitors.length ? "目击来访" : "未见其他访客", quote, mark: "eye", homes: [fact.house],
        routes: fact.visitors.flatMap((visitor) => routes(visitor, [fact.house])) });
    } else if (fact.k === "visits" && fact !== own) {
      frames.push({ night, heading: fact.tos.length ? "口供中的去向" : "目标留在住处", quote, mark: "eye",
        homes: fact.tos.length ? fact.tos : [fact.who], routes: routes(fact.who, fact.tos) });
    } else if (fact.k === "killOutcome" && fact.outcome !== "none") {
      frames.push({ night, heading: fact.outcome === "stopped" ? "夜袭被挡下" : "护理对象遇袭", quote,
        mark: fact.outcome === "stopped" ? "shield" : "scene", homes: [fact.who], routes: [] });
    } else if (fact.k === "trueFaction" && !targets.includes(fact.who)) {
      frames.push({ night, heading: "口供提及的契约对象", quote, mark: "lens", homes: [fact.who], routes: [] });
    }
  }
  const visitors = facts.flatMap((fact) => fact.k === "dead" ? [fact.who] : []);
  if (action === "alert" && visitors.length) {
    frames.push({ night, heading: "警戒时有人来访", quote, mark: "shield", homes: [actor],
      routes: visitors.flatMap((visitor) => routes(visitor, [actor])) });
  }
  const line = directedTestimony(quote);
  const boundary = line.indexOf("。") + 1;
  if (frames.length > 1 && boundary && boundary < line.length) {
    const question = action === "watch" && facts.some((fact) => fact.k === "sighting" && !!fact.visitor);
    first.speech = { voice, text: line.slice(0, boundary) };
    frames[1].speech = { voice, text: directedTestimony(line.slice(boundary), question), question };
  } else first.speech = { voice, text: line };
  return frames;
}

export function inquiryFrames(entry: LogEntry, oldStatements: readonly Statement[] = []): StreetFrame[] {
  if (entry.kind !== "inquiry" || !entry.playerId) return [];
  const actor = entry.playerId;
  const [heading, ...lines] = entry.text.split(/\r?\n/);
  const voice = testimonyVoice(heading);
  // 旧档只复用能与当次公开原话逐字核对的口供，无法对应时只展示原文。
  if (entry.testimony?.length) return entry.testimony.flatMap((s) => statementFrames(actor, s, voice));
  const published = new Map(oldStatements.filter((s) => s.night <= entry.day).map((s) => [s.text, s]));
  const quotes = lines.filter(Boolean);
  return (quotes.length ? quotes : [entry.text]).flatMap((quote) => {
    const statement = published.get(quote);
    if (statement) return statementFrames(actor, statement, voice);
    const night = Number(quote.match(/第\s*(\d+)\s*夜/)?.[1]) || entry.day;
    return [{ night, heading: "口供记录", mark: "lamp", quote, homes: [actor], routes: [], speech: { voice, text: quote } }];
  });
}

export function dawnFrames(night: number, notice?: NightNotice): StreetFrame[] {
  if (!notice) return [{ night, dawn: true, heading: "平安夜", quote: "这一夜无人遇害。", mark: "lamp", homes: [], routes: [] }];
  const first: StreetFrame = { night, heading: `${notice.seat} 号 · 死者住所`, quote: notice.cause,
    dawn: true, mark: "scene", homes: [notice.personId], routes: [] };
  if (!notice.siteId || notice.siteId === notice.personId) return [first];
  return [first, { ...first, heading: "通报中的案发地点", homes: [notice.siteId], routes: [{ from: notice.personId, to: notice.siteId }] }];
}
