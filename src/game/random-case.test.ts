import { describe, expect, it } from "vitest";
import { caseTemplate } from "./deal.ts";
import { createGame, dismissDawn, inquire, spare, toJudgement } from "./game.ts";
import { resolveNight } from "./night.ts";
import { deckTallies } from "./conflicts.ts";
import { campaign, tutorial } from "./scenarios.ts";
import { factionOfRole, roleClaim, ROLE_ORDER } from "./roles.ts";
import { ROLE_GUIDE } from "./role-guide.ts";
import { rejectionReason } from "./solver.ts";
import type { GameState, RoleId } from "./types.ts";

const mixed = caseTemplate("组合", "组合", "", "", 16, [
  "consort", "consort", "janitor", "janitor", "mafioso", "watcher", "tracker", "swapper",
  "swapper", "bounty", "hunter", "veteran", "doctor", "inspector", "bodyguard", "medium",
]);

describe("随机案件", () => {
  it("同种子和同选择复现口供与下一夜，换种子会换座位和行动", () => {
    const fingerprints = new Set<string>();
    for (let seed = 0; seed < 16; seed++) {
      const game = createGame(mixed, seed);
      const again = createGame(game.scenario, game.scenario.seed);
      expect(again.players).toEqual(game.players);
      expect(again.spoken).toEqual(game.spoken);
      const next = (state: GameState) => spare(toJudgement(dismissDawn(state)));
      expect(next(game).archives).toEqual(next(JSON.parse(JSON.stringify(again))).archives);
      fingerprints.add(JSON.stringify([game.scenario.players, game.archives[0]?.visits]));
    }
    expect(fingerprints.size).toBe(16);
  });

  it("相同座位和名册下，每种主动拜访都能抽到不同合法目标", () => {
    const base = createGame(mixed, 1);
    const active: RoleId[] = ["watcher", "tracker", "journalist", "doctor", "bodyguard", "sheriff", "inspector",
      "registrar", "pathfinder", "confirmer", "swapper", "consort", "consigliere", "janitor", "medium", "mafioso"];
    for (const role of active) {
      const roster: RoleId[] = [role, "bystander", "bystander", "bystander", "bystander", "mafioso"];
      const players = base.players.slice(0, 6).map((p, i) => ({
        ...p, role: roster[i]!, faction: factionOfRole(roster[i]!), claim: roleClaim(roster[i]!),
        alive: role !== "medium" || (i !== 1 && i !== 2), lastGuard: undefined, lastProtect: undefined, confirmerUsed: false,
      }));
      const destinations = new Set<string>();
      for (let seed = 0; seed < 40; seed++) {
        const night = role === "pathfinder" || role === "confirmer" || role === "medium" ? 2 : 1;
        const result = resolveNight({ players, scenario: { ...base.scenario, seed }, night, day: night,
          killerId: role === "mafioso" ? "s1" : "s6", suppressKill: false });
        const visits = result.archive.visits.filter((v) => v.who === "s1").map((v) => v.to);
        expect(visits, role).toHaveLength(1);
        for (const id of visits) destinations.add(id);
      }
      const allowed = players.slice(1).filter((p) => role === "medium" ? !p.alive : role !== "mafioso" || p.faction !== "evil");
      expect(destinations, role).toEqual(new Set(allowed.map((p) => p.id)));
    }
  });

  it("图鉴和真实问询都遵循伪装身份，名册顺序与座位无关", () => {
    for (const role of ROLE_ORDER.filter((r) => factionOfRole(r) === "evil" && r !== "godfather")) {
      expect(factionOfRole(roleClaim(role, role))).not.toBe("evil");
      expect(ROLE_GUIDE[role as keyof typeof ROLE_GUIDE].example).toContain("我自称");
    }
    const g = dismissDawn(createGame(mixed, 10));
    expect(deckTallies(g)).toEqual(deckTallies({ ...g, scenario: { ...g.scenario, players: [...g.scenario.players].reverse() } }));
    for (const p of g.players.filter((p) => p.faction === "evil" && p.alive)) {
      const entry = inquire(g, p.id).log.at(-1)!;
      expect(entry.testimony?.every((s) => s.formatRole === p.claim)).toBe(true);
      expect(factionOfRole(p.claim)).not.toBe("evil");
    }
  });

  it("用真实身份检验各关的公开证据，包含换门、多名拦截者和多名清洁工", () => {
    for (const template of [tutorial, ...campaign, mixed]) {
      for (let seed = 0; seed < 16; seed++) {
        let game = createGame(template, seed);
        expect(game.status).toBe("playing");
        for (let i = 0; i < 4; i++) {
          const archive = game.archives.at(-1)!;
          const tag = `${template.id} 种子 ${seed} 第 ${archive.night} 夜`;
          for (const id of archive.aliveAtStart) {
            const facts = game.truth[id]!.at(-1)!.facts;
            const own = facts.find((f) => f.k === "visits" && f.who === id);
            expect(archive.visits.filter((v) => v.who === id).length, tag).toBeLessThanOrEqual(1);
            for (const fact of facts) {
              if (fact.k !== "sighting") continue;
              const others = archive.visits.filter((v) => v.to === fact.house && v.who !== id).map((v) => v.who);
              if (others.length) expect(others, tag).toContain(fact.visitor);
              else expect(fact.visitor, tag).toBeUndefined();
            }
            expect(own?.k === "visits" && [...own.tos].sort(), tag)
              .toEqual(archive.visits.filter((v) => v.who === id).map((v) => v.to).sort());
          }
          // 即使把所有已生成的口供都交给核验器，诚实证据也应容得下实际发生的对局。
          const evidence = { ...game, players: game.players.map((p) => ({ ...p, testimonyNight: game.spoken[p.id]!.at(-1)!.night })) };
          expect(rejectionReason(evidence, new Map(game.players.map((p) => [p.id, p.role]))), tag).toBeNull();
          if (game.status !== "playing") break;
          game = spare(toJudgement(dismissDawn(game)));
          if (game.nightsResolved === archive.night) break;
        }
      }
    }
  });
});
