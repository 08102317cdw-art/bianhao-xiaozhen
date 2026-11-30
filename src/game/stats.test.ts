import { describe, expect, it } from "vitest";
import { acknowledgeReveal, createGame, dismissDawn, execute, toJudgement } from "./game.ts";
import { formatWinRate, isCleanWin, recordLevelResult, victoryMessage, victoryRemark } from "./stats.ts";
import type { RoleId, Scenario, ScenarioPlayer } from "./types.ts";

function memory() {
  const saved = new Map<string, string>();
  return {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => { saved.set(key, value); },
    saved,
  };
}

function seat(id: string, role: RoleId, claim?: RoleId): ScenarioPlayer {
  return { id, seat: Number(id.slice(1)), name: id, role, claim };
}

function scene(id: string): Scenario {
  return {
    id,
    mode: "skirmish",
    title: id,
    subtitle: "",
    briefing: "",
    inquiriesPerDay: 2,
    seed: 4,
    players: [
      seat("s1", "bystander"),
      seat("s2", "bystander"),
      seat("s3", "bystander"),
      seat("s4", "mafioso", "bystander"),
    ],
    scripts: { "s4:1": { type: "idle" }, "s4:2": { type: "idle" } },
  };
}

describe("level stats", () => {
  it("tracks win rate, games, wins and streak per level, and ignores a repeated match", () => {
    const store = memory();
    expect(recordLevelResult("c1", true, "m1", store)).toEqual({ games: 1, wins: 1, streak: 1 });
    expect(formatWinRate(recordLevelResult("c1", true, "m2", store))).toBe("100.00%");
    const lost = recordLevelResult("c1", false, "m3", store);
    expect(lost).toEqual({ games: 3, wins: 2, streak: 0 });
    expect(formatWinRate(lost)).toBe("66.67%");
    expect(recordLevelResult("c1", false, "m3", store)).toEqual(lost);
    expect(recordLevelResult("c2", true, "m4", store)).toEqual({ games: 1, wins: 1, streak: 1 });
    const resumed = recordLevelResult("c1", true, "m5", store);
    expect(resumed).toEqual({ games: 4, wins: 3, streak: 1 });
    expect(formatWinRate(resumed)).toBe("75.00%");
    expect(store.saved.has("qingshi-gongduan-v1")).toBe(false);
    expect(store.saved.has("bianhao-xiaozhen:level-stats")).toBe(true);
  });

  it("uses the perfect-game line only when nobody innocent was executed", () => {
    let flawed = dismissDawn(createGame(scene("flawed")));
    flawed = execute(toJudgement(flawed), "s1");
    expect(flawed.status).toBe("playing");
    flawed = dismissDawn(acknowledgeReveal(flawed));
    flawed = execute(toJudgement(flawed), "s4");
    expect(flawed.status).toBe("won");
    expect(isCleanWin(flawed.deaths, flawed.players)).toBe(false);
    expect(victoryMessage(false)).toBe("你获胜了。");
    expect(victoryRemark({ games: 2, wins: 2, streak: 2 }, false)).toBe("虽然冤枉过好人，连胜还是保住了。");
    expect(victoryRemark({ games: 1, wins: 1, streak: 1 }, false)).toBe("有人被冤枉了，好在黑手党已经出局。");

    const clean = execute(toJudgement(dismissDawn(createGame(scene("clean")))), "s4");
    expect(clean.status).toBe("won");
    expect(isCleanWin(clean.deaths, clean.players)).toBe(true);
    expect(victoryMessage(true)).toBe("你获胜了，而且没有处刑错任何人！");
    expect(victoryRemark({ games: 1, wins: 1, streak: 1 }, true)).toBe("这一刀落得很准。");
    expect(victoryRemark({ games: 3, wins: 3, streak: 3 }, true)).toBe("连着几局都没有冤枉人。");
    expect(victoryRemark({ games: 2, wins: 2, streak: 1 }, true)).toBe("这一关目前还没输过。");
  });
});
