import { describe, expect, it } from "vitest";
import { caseTemplate } from "../game/deal.ts";
import { createGame, dismissDawn, inquire, spare, toJudgement } from "../game/game.ts";
import { roleName } from "../game/roles.ts";
import { campaign, tutorial } from "../game/scenarios.ts";
import { speak } from "../game/speech.ts";
import { inquiryFrames } from "./street-replay.ts";
import { testimonyAudio } from "./testimony-audio.ts";
import cast from "../assets/voices/cast.json";
import { alternateLines, questions, deliveryVoices, roleLines, sameClue, verdictLines } from "../game/voice-scenes.ts";
import { speechText, voiceForRole } from "../game/testimony-voice.ts";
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
    expect(dialogue.text).toBe("等等，来的人你认得吗？十三号来过，我认得。");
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

  it("记者留在家里的证词连读，换一夜也保留整句", () => {
    const first = testimonyAudio({ voice: "reporter", text: "第1夜，我整晚没出门，没有访问任何人。" });
    const later = testimonyAudio({ voice: "reporter", text: "第2夜，我整晚没出门，没有访问任何人。" });
    expect(first.clips).toHaveLength(1);
    expect(later.clips).toHaveLength(2);
    expect(later.text).toBe("第二晚，我呀，就在家里，哪儿也没去。");
  });

  it("夜次和人名不拆字，切换版本后再次回放听到同一句", () => {
    const line = { voice: "watcher" as const, text: "认得。来的是11号，我看得很清楚。", question: true };
    for (const voice of deliveryVoices) {
      const bank: Record<string, number[]> = cast[voice];
      for (let n = 1; n <= 24; n++) expect(bank[speechText(`第${n}夜，`)][1]).toBeGreaterThan(.25);
      for (const [base, versions] of Object.entries(alternateLines[voice] ?? {})) {
        for (const text of [base, ...versions]) expect(bank[text]?.[1], text).toBeGreaterThan(.35);
      }
    }
    for (let i = 0; i < questions.length; i++) {
      const dialogue = testimonyAudio(line, i + 1);
      expect(dialogue.text).toBe(questions[i] + "十一号来过，我认得。");
      expect(dialogue.clips).toHaveLength(2);
      expect(dialogue.clips[0].pause).toBeGreaterThan(.25);
      expect(testimonyAudio(line, i + 1)).toEqual(dialogue);
    }
  });

  it("查验不混淆一号和十一号，口供保留阵营与多个来访者", () => {
    for (const seat of [1, 11, 16]) {
      const blocked = testimonyAudio({ voice: "inspector", text: `第3夜 被拦住。原计划验明${seat}号。` }, 3);
      expect(blocked.text).toContain(speechText(`我本来要查的是${seat}号的身份。`));
      expect(blocked.clips).toHaveLength(3);
      for (const result of ["善良", "邪恶", "中立"]) {
        const answer = testimonyAudio({ voice: "inspector", text: `第2夜，我查了[${seat}号]。结果显示，这个人是${result}阵营。` }, 2);
        expect(answer.text).toContain(result);
        expect(answer.clips).toHaveLength(3);
      }
    }
    const alerts = testimonyAudio({ voice: "guard", text: "1号、11号、16号来访，被我击中。" });
    expect(alerts.text).toBe("一号来过。还有十一号。还有十六号。我击中了来访的人。");
    expect(alerts.clips).toHaveLength(4);
  });

  it("铃匠不计自己，换门保留顺序，陌生旧档不会播出半句", () => {
    expect(testimonyAudio({ voice: "watcher", text: "除我以外，有0人来过。" }).text).toBe("除了我，没别人来过。");
    expect(testimonyAudio({ voice: "watcher", text: "除我以外，有2人来过。" }).text).toBe("不算我，还有两个人来过。");
    const swapped = testimonyAudio({ voice: "neighbor", text: "第4夜，我到[12号]办理换门，把这户和3号的门牌对调了。" }, 4);
    expect(swapped.text).toBe("第四晚，我去了十二号家，把那家的门牌跟三号的换了。");
    expect(swapped.clips).toHaveLength(3);
    expect(testimonyAudio({ voice: "watcher", text: "第2夜，未录制的旧版描述。" }).clips).toEqual([]);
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
              if (scene.speech) expect(testimonyAudio(scene.speech, scene.night).clips.length, scene.speech.text).toBeGreaterThan(0);
            }
          }
          game = dismissDawn(spare(toJudgement(game)));
        }
      }
    }
  });
});
