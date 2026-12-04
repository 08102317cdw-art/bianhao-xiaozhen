import { describe, expect, it } from "vitest";
import { caseTemplate } from "./deal.ts";
import { createGame } from "./game.ts";
import { resolveNight } from "./night.ts";
import { campaign } from "./scenarios.ts";
import { createSkirmish } from "./skirmish.ts";
import { factionOfRole } from "./roles.ts";

describe("十六人同职局", () => {
  it("每个种子的随机名册都有十六人和重复的黑手党，三个阵营均可重职", () => {
    const duplicates = new Set<string>();
    for (let seed = 1; seed <= 48; seed++) {
      const deck = createSkirmish(seed).players.map(p => p.role);
      expect(deck).toHaveLength(16);
      const mafia = deck.filter(r => factionOfRole(r) === "evil");
      expect(mafia).toHaveLength(4);
      expect(new Set(mafia).size).toBeLessThan(4);
      for (const role of deck.filter((r, i) => deck.indexOf(r) < i)) duplicates.add(factionOfRole(role));
    }
    expect(duplicates).toEqual(new Set(["town", "neutral", "evil"]));
    expect(campaign.filter(s => s.players.length === 16)).toHaveLength(14);
  });

  it("两名铃匠互相计数；被拦的袭击者不会取消两名接应人的约定", () => {
    const scenario = caseTemplate("同门", "", "", "", 7,
      ["bellkeeper", "bellkeeper", "lookout", "lookout", "mafioso", "consort", "bystander", "roundsman"]);
    const players = createGame(scenario, 7).players.map((p, i) => ({ ...p, ...scenario.players[i]!,
      alive: true, faction: factionOfRole(scenario.players[i]!.role), claim: scenario.players[i]!.role === "bellkeeper" ? "bellkeeper" as const : "watcher" as const }));
    for (const night of [1, 2]) {
      const scripts = Object.fromEntries(["count","count","rendezvous","rendezvous","kill","block"].map((type,i) => [
        "s" + (i + 1) + ":" + night, { type, targets: [i === 5 ? "s5" : "s7"] },
      ])) as NonNullable<typeof scenario.scripts>;
      delete scripts["s3:" + night];
      delete scripts["s4:" + night];
      const result = resolveNight({ players, scenario: { ...scenario, scripts }, night, day: night, killerId: "s5", suppressKill: false });
      expect(result.archive.visits.filter(v => v.who === "s5")).toHaveLength(0);
      const visitors = result.archive.visits.filter(v => v.to === "s7").map(v => v.who);
      for (const id of ["s1","s2","s3","s4"]) expect(visitors).toContain(id);
      for (const id of ["s1","s2"]) expect(result.spoken[id]?.facts).toContainEqual({ k: "doorCount", night, house: "s7", total: visitors.length });
      expect(result.spoken.s3?.formatRole).toBe("watcher");
      expect(result.truth.s8?.action).toBe(night === 1 ? "watch" : "track");
      expect(result.deaths).toEqual([]);
    }
  });
});
