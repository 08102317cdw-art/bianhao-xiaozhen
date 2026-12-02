import { describe, expect, it } from "vitest";
import { effectCue, latestExecutionFaction } from "./cues.ts";
import { createGame, dismissDawn, execute, toJudgement } from "./game.ts";
import { tutorial } from "./fixtures/scenarios.ts";

describe("result cues", () => {
  it("plays the correct sting only for an evil execution, and celebration only for a win", () => {
    const evil = execute(toJudgement(dismissDawn(createGame(tutorial))), "s3");
    expect(latestExecutionFaction(evil)).toBe("evil");
    expect(effectCue({ cutscene: null, dawn: false, modal: "reveal", status: evil.status, executedFaction: "evil" })).toBe("correct");
    expect(effectCue({ cutscene: null, dawn: false, modal: "end", status: "won", executedFaction: "evil" })).toBe("celebrate");

    const innocent = execute(toJudgement(dismissDawn(createGame(tutorial))), "s1");
    expect(latestExecutionFaction(innocent)).toBe("town");
    expect(effectCue({ cutscene: null, dawn: false, modal: "reveal", status: "lost", executedFaction: "town" })).toBe("miss");
    expect(effectCue({ cutscene: null, dawn: false, modal: "reveal", status: "playing", executedFaction: "neutral" })).toBe("miss");
    expect(effectCue({ cutscene: null, dawn: false, modal: "end", status: "lost", executedFaction: "town" })).toBe("seal");
    expect(effectCue({ cutscene: null, dawn: true, modal: "dawn", status: "playing", executedFaction: null })).toBe("dawn");
  });
});
