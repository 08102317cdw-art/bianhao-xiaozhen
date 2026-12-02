import { describe, expect, it } from "vitest";
import { createGame, dismissDawn, inquire, spare, toJudgement } from "../game/game.ts";
import { tutorial } from "../game/fixtures/scenarios.ts";
import { speak } from "../game/speech.ts";
import type { LogEntry, SpeechKind } from "../game/types.ts";
import { dawnFrames, inquiryFrames } from "./street-replay.ts";
import { nightNotices } from "./rounds.ts";
import { streetWalk } from "./street-walk.ts";

function stage(kind: SpeechKind) {
  const statement = speak({ actorId: "a", night: 1, formatRole: "watcher", kind }, (id) => id);
  return inquiryFrames({ day: 1, kind: "inquiry", text: statement.text, testimony: [statement], playerId: "a" });
}

describe("公开线索的街区重演", () => {
  it("十六座所有不同起终点的脚印按时间落下，到达门前才点亮终点", () => {
    const lots = Array.from({ length: 16 }, (_, i) => ({ x: 62 + i % 4 * 96, y: 59 + Math.floor(i / 4) * 78 }));
    for (const a of lots) for (const b of lots) {
      if (a === b) continue;
      const walk = streetWalk(a, b);
      expect(walk.stops[0]).toEqual({ x: a.x, y: a.y + 4, time: 0 });
      expect(walk.stops.at(-1)).toMatchObject({ x: b.x, y: b.y + 4 });
      expect(walk.stops.at(-1)!.time).toBeCloseTo(walk.duration);
      expect(walk.prints.length).toBeGreaterThan(0);
      expect(walk.prints.every((p,i) => p.time > (walk.prints[i-1]?.time ?? walk.departMs) && p.time < walk.arrival)).toBe(true);
    }
  });
  it("教学里的假观察者只演出口供中的住处", () => {
    const game = dismissDawn(createGame(tutorial));
    expect(game.archives[0]?.visits).toContainEqual({ who: "s3", to: "s4" });
    const asked = inquire(game, "s3");
    const entry = JSON.parse(JSON.stringify(asked.log.at(-1))) as LogEntry;
    const frames = inquiryFrames(entry, game.truth.s3);
    expect(frames[0].routes).toEqual([{ from: "s3", to: "s1" }]);
    expect(frames[1]).toMatchObject({ heading: "未见其他访客", homes: ["s1"], routes: [] });
    expect(JSON.stringify(frames)).not.toContain("s4");
    expect(asked.inquiriesLeft).toBe(game.inquiriesLeft - 1);
  });

  it("跟踪与采访各自拜访一户，报告的目标也只有一个去向", () => {
    for (const type of ["track", "journal"] as const) {
      const [first, observed] = stage({ type, target: "b", tos: ["c", "d"] });
      expect(first.routes).toEqual([{ from: "a", to: "b" }]);
      expect(observed.routes).toEqual([{ from: "b", to: "c" }]);
    }
    expect(stage({ type: "track", target: "b", tos: [] })[1]).toMatchObject({ homes: ["b"], routes: [] });
  });

  it("观察只认出一人，门牌对调单独演出，两种口供都只画声称的足迹", () => {
    expect(stage({ type: "watch", house: "c", visitor: "b" })[1].routes).toEqual([{ from: "b", to: "c" }]);
    const [door, swap] = stage({ type: "swap", a: "b", b: "c" });
    expect(door.routes).toEqual([{ from: "a", to: "b" }]);
    expect(swap).toMatchObject({ homes: ["b", "c"], routes: [], mark: "exchange" });
    expect(stage({ type: "blocked", intent: "原计划跟踪乙" })[0]).toMatchObject({ homes: ["a"], mark: "bar", routes: [] });
    expect(stage({ type: "protect", target: "a", outcome: "stopped" })[1]).toMatchObject({ homes: ["a"], mark: "shield", routes: [] });
    expect(stage({ type: "alert", on: true, kills: ["b"] })[1].routes).toEqual([{ from: "b", to: "a" }]);
    expect(stage({ type: "disguise", visited: false, target: "secret" })[0]).toMatchObject({ homes: ["a"], routes: [] });
  });

  it("黎明按通报逐户点灯，只有公开案发位置时才连接两处", () => {
    const game = createGame(tutorial);
    const death = game.deaths[0];
    const notes = nightNotices([
      death, { ...death, playerId: "s2", cause: "hunter", hostId: "s1" },
      { ...death, playerId: "s3", cause: "veteran", hostId: "s2", cleaned: true },
    ], game.players);
    expect(dawnFrames(1, notes[0])).toHaveLength(1);
    expect(dawnFrames(1, notes[0])[0]).toMatchObject({ homes: ["s4"], routes: [] });
    expect(dawnFrames(1, notes[1])[1]).toMatchObject({ dawn: true, routes: [{ from: "s2", to: "s1" }] });
    expect(JSON.stringify(dawnFrames(1, notes[2]))).not.toContain("s2");
    expect(dawnFrames(1)[0]).toMatchObject({ homes: [], routes: [] });
  });

  it("相同旧口供不重复自动播放，前一天的回放也不会追加新夜线索", () => {
    const first = inquire(dismissDawn(createGame(tutorial)), "s2");
    const firstEntry = first.log.at(-1)!;
    const second = inquire(dismissDawn(spare(toJudgement(first))), "s2");
    const entry = second.log.at(-1)!;
    expect(entry.kind).toBe("inquiry");
    expect(inquiryFrames(entry).map((frame) => frame.night)).not.toContain(1);
    expect(inquiryFrames(firstEntry, second.spoken.s2).every((frame) => frame.night === 1)).toBe(true);
  });

  it("旧档过滤未说出口的行动，无法匹配的原话保留为静态镜头", () => {
    const game = inquire(dismissDawn(createGame(tutorial)), "s3");
    const entry = { ...game.log.at(-1)!, testimony: undefined };
    const legacy = game.spoken.s3.map((s) => ({ ...s, action: undefined }));
    const frames = inquiryFrames({ ...entry, text: entry.text + "\n第1夜，记不清了。" }, [...legacy, ...game.truth.s3]);
    expect(frames[0].routes).toEqual([{ from: "s3", to: "s1" }]);
    expect(frames.at(-1)).toMatchObject({ quote: "第1夜，记不清了。", routes: [] });
    expect(inquiryFrames({ ...entry, kind: "note" }, legacy)).toEqual([]);
  });
});
