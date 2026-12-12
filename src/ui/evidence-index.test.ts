import { describe, expect, it } from "vitest";
import { createGame, dismissDawn, execute, setGuess, toJudgement } from "../game/game.ts";
import { investigate } from "../game/investigation.ts";
import { scenarioById } from "../game/scenarios.ts";
import { debrief, evidenceFor } from "./evidence-index.ts";

const start = () => dismissDawn(createGame(scenarioById("clocktower-8")!, 5323));
describe("推理手记", () => {
  it("只索引公开的词句，不混淆 1 号与 11 号，不重复引用旧口供", () => {
    const game = start();
    const [target, witness] = game.players;
    expect(evidenceFor(game, target).filter(e => e.kind === "inquiry")).toEqual([]);
    const text = "2号自称追踪者。\n第1夜，去了[11号]。\n第2夜，去了[1号]。";
    game.log.push({ kind: "inquiry", text, playerId: witness.id, day: 2 }, { kind: "inquiry", text, playerId: witness.id, day: 3 });
    expect(evidenceFor(game, target).filter(e => e.kind === "inquiry")).toEqual([
      { kind: "inquiry", text: "第2夜，去了[1号]。", seat: 2, day: 3 },
    ]);
  });
  it("首尾点名结果同时记入三个相关档案，不泄露谁是黑手党", () => {
    const game = start();
    const next = investigate(game, game.players[0].id);
    const cited = next.players.filter(p => evidenceFor(next, p).some(e => e.kind === "note"));
    expect(cited.map(p => p.seat)).toEqual([1, 2, 16]);
    expect(evidenceFor(next, cited[2])[0]?.text).toBe(next.log.at(-1)?.text);
  });
  it("复盘按最终身份汇总命中数与误判号码", () => {
    const game = start();
    const resident = game.players.find(p => p.alive && p.faction === "town")!;
    const marked = setGuess(game, resident.id, resident.role);
    const result = execute(toJudgement(marked), resident.id);
    expect(debrief(result)).toMatchObject({ correct: 1, guesses: 1, inquiries: 0 });
    expect(debrief(result).mistakes.map(p => p.id)).toEqual([resident.id]);
  });
});
