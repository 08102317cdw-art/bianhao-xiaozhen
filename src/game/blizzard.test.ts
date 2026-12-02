import { describe, expect, it } from "vitest";
import { blizzardCases } from "./fixtures/blizzard.ts";
import { acknowledgeReveal, createGame, dismissDawn, execute, inquire, spare, toJudgement } from "./game.ts";
import { resolveNight } from "./night.ts";
import { AFFILIATIONS, affiliationOfRole, factionOfRole, membershipLabel, ROLE_ORDER } from "./roles.ts";
import { solveEvils } from "./solver.ts";

describe("暴雪山庄", () => {
  it("keeps every affiliation under one of three alignments", () => {
    expect(new Set(Object.values(AFFILIATIONS).map((group) => group.parent))).toEqual(new Set(["town", "neutral", "evil"]));
    for (const role of ROLE_ORDER) expect(AFFILIATIONS[affiliationOfRole(role)].parent).toBe(factionOfRole(role));
    expect(membershipLabel("registrar")).toBe("善良 · 山地搜救队");
    expect(membershipLabel("hunter")).toBe("中立 · 独立人士");
  });

  it.each(blizzardCases)("$title can be solved from public evidence and completed", (scene) => {
    let game = dismissDawn(createGame(scene));
    for (const seat of game.players.filter((p) => p.alive)) game = inquire(game, seat.id);
    const solutions = solveEvils(game);
    expect(solutions).toHaveLength(1);
    const guilty = solutions[0]!.evils;
    for (const id of guilty) {
      if (!game.players.find((p) => p.id === id)?.alive) continue;
      game = execute(toJudgement(game), id);
      if (game.status === "playing") game = dismissDawn(acknowledgeReveal(game));
    }
    expect(game.status).toBe("won");
  });

  it("resolves all visitors together on even nights, until blocked", () => {
    const scene = blizzardCases[1]!;
    const game = createGame(scene);
    const players = game.players;
    for (const night of [1, 2, 3, 4, 6]) {
      const scenario = { ...scene, scripts: {
        ["s6:" + night]: { type: "kill" as const, targets: ["s1"] },
        ["s3:" + night]: { type: "protect" as const, targets: ["s1"] },
      } };
      const outcome = resolveNight({ players, scenario, night, day: night, killerId: "s6", suppressKill: false });
      expect(outcome.archive.visits.some((v) => v.who === "s1")).toBe(false);
      const visitors = outcome.archive.visits.filter((v) => v.to === "s1").map((v) => v.who).sort();
      const shots = outcome.deaths.filter((d) => d.cause === "hunter" && d.hostId === "s1").map((d) => d.playerId).sort();
      expect(shots).toEqual(night % 2 ? [] : visitors);
    }
    const blocked = resolveNight({ players: players.map((p) => p.id === "s7" ? { ...p, role: "consort", faction: "evil" } : p),
      scenario: { ...scene, scripts: { ...scene.scripts, "s7:2": { type: "block", targets: ["s1"] } } },
      night: 2, day: 2, killerId: "s6", suppressKill: false });
    expect(blocked.archive.blocked).toContain("s1");
    expect(blocked.deaths.some((d) => d.cause === "hunter")).toBe(false);
  });

  it("records the rescue roles only on their active nights", () => {
    const scene = blizzardCases[2]!;
    let game = createGame(scene);
    expect(game.archives[0]!.visits.some((v) => v.who === "s1")).toBe(false);
    expect(game.truth.s5![0]!.facts).toContainEqual({ k: "role", who: "s3", role: "consigliere" });
    game = spare(toJudgement(dismissDawn(game)));
    const second = game.archives[1]!;
    expect(second.visits).toContainEqual({ who: "s1", to: "s3" });
    expect(second.visits.some((v) => v.who === "s5")).toBe(false);
  });
});
