import { describe, expect, it } from "vitest";
import { caseTemplate } from "../game/deal.ts";
import { createGame, dismissDawn, inquire, spare, toJudgement } from "../game/game.ts";
import { roleName } from "../game/roles.ts";
import { campaign, tutorial } from "../game/scenarios.ts";
import { speak } from "../game/speech.ts";
import { inquiryFrames } from "./street-replay.ts";
import { testimonyAudio } from "./testimony-audio.ts";
import cast from "../assets/voices/cast.json";
import { deliveryVoices, roleLines, sameClue, verdictLines } from "../game/voice-scenes.ts";
import { voiceForRole } from "../game/testimony-voice.ts";
import type { RoleId } from "../game/types.ts";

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
    const dialogue = testimonyAudio(answer.speech!);
    expect(dialogue.clips).toHaveLength(2);
    expect(dialogue.text).toBe("等等，你认得来的人吗？十三号来过，我认得。");
  });

  it("每张身份牌的独白、临别话和六个试听都对应真实录音区间", () => {
    for (const [role,lines] of Object.entries(roleLines)) {
      const index: Record<string, number[]> = cast[voiceForRole(role as RoleId)];
      for (const line of lines) expect(index[line]?.[1],line).toBeGreaterThan(.4);
    }
    const samples = deliveryVoices.map(voice => cast[voice][sameClue][0]);
    expect(new Set(samples).size).toBe(6);
    for (const line of Object.values(verdictLines)) expect((cast.town as Record<string, number[]>)[line][1]).toBeGreaterThan(1);
    expect(cast.town["啊！"][1]).toBeLessThan(.7);
  });

  it("记者留在家里的反问和回答连读，换一夜也保留整句", () => {
    const first = testimonyAudio({ voice: "reporter", text: "第1夜，我整晚没出门，没有访问任何人。" });
    const later = testimonyAudio({ voice: "reporter", text: "第2夜，我整晚没出门，没有访问任何人。" });
    expect(first.clips).toHaveLength(1);
    expect(later.clips).toHaveLength(2);
    expect(later.text).toBe("第二晚，我呀？在家呢，谁家也没去。");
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
