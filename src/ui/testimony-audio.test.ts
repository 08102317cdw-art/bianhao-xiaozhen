import { describe, expect, it } from "vitest";
import { caseTemplate } from "../game/deal.ts";
import { createGame, dismissDawn, inquire, spare, toJudgement } from "../game/game.ts";
import { roleName } from "../game/roles.ts";
import { campaign, tutorial } from "../game/scenarios.ts";
import { speak } from "../game/speech.ts";
import { inquiryFrames } from "./street-replay.ts";
import { testimonyAudio } from "./testimony-audio.ts";

describe("口供配音", () => {
  it("使用自称身份配音，问询员追问后只念出口供认出的来访者", () => {
    const heard = speak({ night: 2, actorId: "s2", formatRole: "watcher",
      kind: { type: "watch", house: "s16", visitor: "s13" } }, (id) => `${id.slice(1)}号`);
    const [arrival, answer] = inquiryFrames({
      kind: "inquiry", playerId: "s2", day: 2, text: `镇民自称${roleName("watcher")}。\n${heard.text}`, testimony: [heard],
    });
    expect(arrival.speech).toMatchObject({ voice: "watcher", text: "第2夜，我守在[16号]门外。" });
    expect(answer.speech).toEqual({ voice: "watcher", text: "认得。来的是13号，我看得很清楚。", question: true });
    expect(testimonyAudio(arrival.speech!).clips).toHaveLength(2);
    expect(testimonyAudio(answer.speech!).clips).toHaveLength(4);
  });

  it("随机主线和十六人组合口供都有录音可播", () => {
    const mixed = caseTemplate("配音组合", "配音组合", "", "", 16, [
      "consort", "janitor", "mafioso", "watcher", "tracker", "journalist", "swapper", "bounty",
      "hunter", "veteran", "doctor", "inspector", "sheriff", "bodyguard", "medium", "confirmer",
    ]);
    for (const scenario of [tutorial, ...campaign, mixed]) {
      for (let seed = 0; seed < 8; seed++) {
        let game = dismissDawn(createGame(scenario, seed));
        for (let night = 0; night < 4 && game.phase === "inquiry"; night++) {
          for (const player of game.players.filter((person) => person.alive)) {
            const asked = inquire(game, player.id);
            if (asked === game) continue;
            const scenes = inquiryFrames(asked.log.at(-1)!);
            for (const scene of scenes) {
              if (scene.speech) expect(testimonyAudio(scene.speech).clips.length, scene.speech.text).toBeGreaterThan(0);
            }
          }
          game = dismissDawn(spare(toJudgement(game)));
        }
      }
    }
  });
});
