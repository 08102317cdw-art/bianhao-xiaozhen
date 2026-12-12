import { describe, expect, it } from "vitest";
import { english } from "./locale.ts";
import { createGame } from "../game/game.ts";
import { chapterStories } from "./chapterStories.ts";
import { investigationFor } from "../game/investigation.ts";
import { campaign, chapters } from "../game/scenarios.ts";
describe("双语界面", () => {
  it.each(chapters)("每章都有中英双语序幕、尾声与案件简报 $id", chapter => {
    const { intro, ending } = chapterStories[chapter.id]!;
    expect(intro.length).toBeGreaterThan(1);
    expect(ending.length).toBeGreaterThan(1);
    const lines = [chapter.title, chapter.district, ...intro, ...ending];
    for (const scene of chapter.scenarios) {
      lines.push(scene.title, scene.subtitle, scene.briefing);
      const tool = investigationFor(scene);
      if (tool) lines.push(tool.title, tool.description);
    }
    for (const text of lines) expect(english(text), text).not.toMatch(/[一-鿿]/);
  });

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
