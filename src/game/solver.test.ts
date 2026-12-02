import { describe, expect, it } from "vitest";
import { factionOfRole } from "./roles.ts";
import { createGame, dismissDawn, inquire } from "./game.ts";
import { campaign, tutorial } from "./fixtures/scenarios.ts";
import { rejectionReason, solveEvils } from "./solver.ts";
import type { GameState, RoleId } from "./types.ts";

function trueAssignment(state: GameState): Map<string, RoleId> {
  return new Map(state.players.map((p) => [p.id, p.role]));
}

function prepare(id: string, ask: string[]): GameState {
  const scenario = id === "tutorial" ? tutorial : campaign.find((s) => s.id === id)!;
  let game = dismissDawn(createGame(scenario));
  for (const seat of ask) game = inquire(game, seat);
  return game;
}

describe("logical uniqueness", () => {
  const cases: { id: string; ask: string[] }[] = [
    { id: "tutorial", ask: ["s1", "s2", "s3"] },
    { id: "c1", ask: ["s2", "s3"] },
    { id: "c2", ask: ["s1", "s2", "s4"] },
    { id: "c3", ask: ["s1", "s3", "s4", "s5"] },
    { id: "c4", ask: ["s1", "s2", "s3", "s4", "s5"] },
    { id: "c5", ask: ["s1", "s4", "s5"] },
    { id: "c6", ask: ["s1", "s2", "s3", "s4", "s5"] },
    { id: "c7", ask: ["s1", "s4", "s5"] },
    { id: "c8", ask: ["s1", "s2", "s3", "s5", "s6"] },
  ];

  for (const item of cases) {
    it(`${item.id} has one evil set after the golden questions`, () => {
      const state = prepare(item.id, item.ask);
      const expected = state.players
        .filter((p) => p.faction === "evil")
        .map((p) => p.id)
        .sort();
      const reason = rejectionReason(state, trueAssignment(state));
      const solutions = solveEvils(state);
      expect(reason ?? "", `${item.id} true world rejected: ${reason}`).toBe("");
      expect(solutions.map((s) => s.evils.join(",")), JSON.stringify(solutions.map((s) => s.evils))).toEqual([
        expected.join(","),
      ]);
      expect(factionOfRole(state.players[0]!.role)).toBeTruthy();
    });
  }
});
