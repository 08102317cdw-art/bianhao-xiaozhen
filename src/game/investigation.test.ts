import { afterEach, describe, expect, it, vi } from "vitest";
import { findConflicts, ironFacts, publicBundles } from "./conflicts.ts";
import { acknowledgeReveal, createGame, dismissDawn, execute, inquire, spare, toJudgement } from "./game.ts";
import { investigate, investigateBlock, investigationFor } from "./investigation.ts";
import { campaign, chapters, scenarioById, tutorial } from "./scenarios.ts";
import { defaultCustomCase, createCustomCase } from "./skirmish.ts";
import { rejectionReason } from "./solver.ts";
import { emptySave, loadSave, saveWithMatch, writeSave } from "./storage.ts";
import type { GameState } from "./types.ts";

const start = (id: string, seed: number) => dismissDawn(createGame(scenarioById(id)!, seed));
const conflicts = (game: GameState) => findConflicts(publicBundles(game), id => id, game.archives);

afterEach(() => vi.unstubAllGlobals());

describe("后三章专属调查", () => {
  it("五章案件各有独立存档编号，前两章及教学不获得调查能力", () => {
    expect(chapters.map(ch => ch.scenarios.length)).toEqual([8, 8, 8, 8, 8]);
    expect(new Set(campaign.map(s => s.id)).size).toEqual(40);
    for (const scenario of [tutorial, ...campaign.slice(0, 16)]) {
      const game = dismissDawn(createGame(scenario, 0));
      expect(investigationFor(game.scenario)).toBeUndefined();
      expect(investigate(game, "s1")).toBe(game);
    }
    for (const chapter of chapters.slice(2)) {
      expect(chapter.scenarios.every(s => s.investigation === chapter.id)).toBe(true);
    }
  });

  it("自制关卡可选调查工具，种子与名册保持不变，经典模式兼容旧草稿", () => {
    const draft = {...defaultCustomCase(17), seed:"8128"};
    const classic = createGame(createCustomCase(draft));
    expect(investigationFor(classic.scenario)).toBeUndefined();
    for (const investigation of ["express", "harbor", "clocktower"] as const) {
      const game = dismissDawn(createGame(createCustomCase({...draft, investigation})));
      expect(game.scenario.id).not.toBe(classic.scenario.id);
      expect(game.players).toEqual(classic.players);
      expect(investigate(game, "s1").investigations).toHaveLength(1);
    }
  });

  it("调查不占问询次数，黎明和处刑阶段不能调查，已用次数及证据随存档保留", () => {
    const storage = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    const dawn = createGame(scenarioById("express-1")!, 0);
    expect(investigate(dawn, "s2")).toBe(dawn);
    const open = dismissDawn(dawn);
    const judgment = toJudgement(open);
    expect(investigate(judgment, "s2")).toBe(judgment);
    expect(investigate(open, "missing")).toBe(open);
    const logged = investigate(open, "s2");
    expect(logged.inquiriesLeft).toBe(open.inquiriesLeft);
    expect(logged.inquiredToday).toEqual([]);
    expect(logged.investigations).toEqual([{ k: "visits", night: 1, who: "s2", tos: ["s3"] }]);
    expect(logged.log.at(-1)).toMatchObject({ day: 1, kind: "note", playerId: "s2", text: "存根验票 · 第1夜，2号到过3号。" });
    writeSave(saveWithMatch(emptySave(), logged));
    const restored = loadSave().match!;
    expect(restored.investigations).toEqual(logged.investigations);
    expect(investigate(restored, "s1")).toBe(restored);
    const next = dismissDawn(spare(toJudgement(restored)));
    expect(investigateBlock(next, "s2")).not.toBeNull(); // 1 夜遇害的人只能在 2 日调查
    expect(investigate(next, "s1").investigations).toHaveLength(2);
  });

  it("灯塔计数揭穿谎报登门者，不泄露访客名单", () => {
    const game = inquire(start("harbor-1", 1), "s8");
    expect(conflicts(game)).toEqual([]);
    const checked = investigate(game, "s2");
    expect(checked.investigations).toEqual([{ k: "doorCount", night: 1, house: "s2", total: 0 }]);
    expect(conflicts(checked)).toContainEqual(expect.objectContaining({ reason: "第1夜，s2家的访客人数对不上。" }));
  });

  it("车票记录实际到访和留家，不把计划或自称当成事实", () => {
    const game = inquire(start("express-1", 0), "s5");
    expect(conflicts(game)).toEqual([]);
    const checked = investigate(game, "s5");
    expect(checked.investigations).toEqual([{ k: "visits", night: 1, who: "s5", tos: ["s2"] }]);
    expect(conflicts(checked)).toContainEqual(expect.objectContaining({ reason: "第1夜，s5的去向对不上。" }));
    expect(investigate(game, "s9").investigations).toEqual([{ k: "visits", night: 1, who: "s9", tos: [] }]);
  });

  it("首尾相邻，已出局的号码不递补。依靠公开的点名结果完成一局", () => {
    let game = investigate(start("clocktower-1", 164), "s1");
    expect(game.investigations).toEqual([{ k: "evilCount", night: 1, seats: ["s10", "s1", "s2"], total: 3 }]);
    game = dismissDawn(acknowledgeReveal(execute(toJudgement(game), "s1")));
    game = investigate(game, "s2");
    expect(game.investigations?.at(-1)).toEqual({ k: "evilCount", night: 2, seats: ["s2", "s3"], total: 1 });
    game = dismissDawn(acknowledgeReveal(execute(toJudgement(game), "s2")));
    game = execute(toJudgement(game), "s10");
    expect(game.status).toBe("won");
    expect(saveWithMatch(emptySave(), game).completed).toEqual(["clocktower-1"]);
  });

  it("终章第八案可由两次公开点名锁定六名黑手党并记为独立通关", () => {
    let game = start("clocktower-8", 100);
    const suspects = new Set<string>();
    for (const target of ["s4", "s16"]) {
      game = investigate(game, target);
      const result = game.investigations!.at(-1)!;
      if (result.k !== "evilCount" || result.total !== 3) throw new Error("需要整组三人的点名记录");
      for (const id of result.seats) suspects.add(id);
      game = dismissDawn(acknowledgeReveal(execute(toJudgement(game), target)));
      suspects.delete(target);
    }
    expect(suspects.size).toBe(4);
    for (const id of suspects) game = dismissDawn(acknowledgeReveal(execute(toJudgement(game), id)));
    expect(game.status).toBe("won");
    expect(saveWithMatch(emptySave(), game)).toMatchObject({ completed: ["clocktower-8"], match: null });
  });

  it("钟楼只约束真实阵营，不能误判线人的表面查验", () => {
    const game = investigate(start("clocktower-1", 164), "s1");
    const evidence = publicBundles(game);
    const witness = { id: "heard", title: "口供", trusted: false };
    expect(findConflicts([...evidence, { ...witness, facts: [
      { k: "appFaction", who: "s1", night: 1, faction: "town" },
    ] }], id => id)).toEqual([]);
    expect(findConflicts([...evidence, { ...witness, facts: [
      { k: "trueFaction", who: "s1", faction: "town" },
    ] }], id => id)).toContainEqual(expect.objectContaining({ reason: "第1夜，真实阵营与钟楼点名人数不符。" }));
  });

  it("新章各关跨夜累积的调查实证与真实对局相容", () => {
    for (const scenario of campaign.filter(s => s.investigation)) {
      for (let seed = 0; seed < 4; seed++) {
        let game = start(scenario.id, seed);
        for (let night = 1; night <= 3 && game.status === "playing"; night++) {
          const alive = game.archives.at(-1)!.aliveAtStart;
          const id = alive[(seed + night) % alive.length]!;
          for (const p of game.players) game = inquire(game, p.id);
          game = investigate(game, id);
          expect(game.investigations).toHaveLength(night);
          expect(ironFacts(game)).toContainEqual(game.investigations!.at(-1));
          const roles = new Map(game.players.map(p => [p.id, p.role]));
          expect(rejectionReason(game, roles), `${scenario.id} / ${seed} / ${night}`).toBeNull();
          game = dismissDawn(spare(toJudgement(game)));
        }
      }
    }
  });
});
