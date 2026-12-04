import { describe, expect, it } from "vitest";
import { english } from "./locale.ts";
import { createGame } from "../game/game.ts";
import { campaign } from "../game/scenarios.ts";
describe("双语界面", () => {
  it("保留门牌、夜次与口供事实", () => {
    expect(english("第3夜，我守在[13号]门外。除我以外，有2人来过。")).toBe("Night 3: I watched the door at [No. 13]. I counted 2 other visitors.");
    const missed = new Set<string>();
    for (const scenario of campaign) for (let seed = 1; seed <= 12; seed++) {
      const game = createGame(scenario, seed);
      for (const list of Object.values(game.spoken)) for (const line of list) {
        const translation = english(line.text);
        if (/[\u3400-\u9fff]/.test(translation)) missed.add(translation);
      }
    }
    expect([...missed].slice(0, 10)).toEqual([]);
  });
});
