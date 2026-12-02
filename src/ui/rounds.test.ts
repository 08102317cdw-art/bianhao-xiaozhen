import { describe, expect, it } from "vitest";
import { createGame, dismissDawn, inquire, spare, toJudgement } from "../game/game.ts";
import { campaign, tutorial } from "../game/fixtures/scenarios.ts";
import { createCustomCase, customCaseError, type CustomCaseDraft } from "../game/skirmish.ts";
import { nightNotices, roundTimeline, seatTestimony } from "./rounds.ts";

describe("night announcements", () => {
  it("shows only already collected testimony, with earlier statements deduplicated", () => {
    const first = dismissDawn(createGame(tutorial));
    expect(seatTestimony(first.log, "s2")).toEqual([]);
    const asked = inquire(first, "s2");
    const entry = asked.log.at(-1)!;
    expect(seatTestimony([...asked.log, { ...entry, day: 2 }], "s2")).toEqual([
      { day: 2, claim: "护士", lines: [expect.stringContaining("护理")] },
      { day: 3, claim: "护士", lines: null },
    ]);
    expect(seatTestimony(asked.log, "s4")).toEqual([]);
  });

  it("groups opening and later deaths under their night, including saved day numbering", () => {
    const opening = createGame(tutorial);
    const day = inquire(dismissDawn(opening), "s1");
    const nextNight = spare(toJudgement(day));
    const saved = JSON.parse(JSON.stringify(nextNight)) as typeof nextNight;
    const reports = nightNotices(saved.deaths, saved.players);
    const groups = roundTimeline(saved, reports, 0, true);
    expect(groups.map(({ period, number }) => [period, number])).toEqual([["night", 1], ["day", 2], ["night", 2]]);
    expect(groups[0]).toMatchObject({ notices: [{ seat: 4, cause: "遭到黑手党夜袭，身亡。" }] });
    expect(groups[2]).toMatchObject({ notices: [] });
    expect(roundTimeline(dismissDawn(saved), reports, 0, true).at(-1)).toMatchObject({ period: "day", number: 3 });
  });

  it("publishes consecutive notices as confirmed, keeping wiped information out of both views", () => {
    const opening = createGame(campaign[3]!);
    const first = opening.deaths[0]!;
    const deaths = [
      { ...first, cleaned: true, lastWords: "不应显示的行动" },
      { ...first, playerId: opening.players.find((p) => p.id !== first.playerId)!.id },
    ];
    const reports = nightNotices(deaths, opening.players);
    expect(reports[0]).not.toHaveProperty("role");
    expect(JSON.stringify(reports)).not.toContain("不应显示的行动");
    const [during] = roundTimeline(opening, reports, 1, true);
    expect(during).toMatchObject({ period: "night", notices: [reports[0]] });
    const [after] = roundTimeline(dismissDawn(opening), reports, 0, true);
    expect(after).toMatchObject({ period: "night", notices: reports });
  });
});

describe("custom cases", () => {
  const draft: CustomCaseDraft = { title: "高架下", seed: "3092", inquiries: 2, roles: ["watcher", "doctor", "bystander", "mafioso"] };

  it("keeps the configured roster and query limit, with deterministic seating", () => {
    const first = createCustomCase(draft);
    expect(createCustomCase({ ...draft })).toEqual(first);
    expect(first.players.map((person) => person.role).sort()).toEqual([...draft.roles].sort());
    expect(createGame(first).inquiriesLeft).toBe(2);
    expect(first.title).toBe(draft.title);
  });

  it("rejects rosters without an opposing faction", () => {
    const invalid = { ...draft, roles: draft.roles.filter((role) => role !== "mafioso").concat("doctor") };
    expect(customCaseError(invalid)).toBe("至少加入一名黑手党角色。");
    expect(() => createCustomCase(invalid)).toThrow(RangeError);
  });

  it("自制案件留空开局，再用名册里的种子复现相同住户和口供", () => {
    const game = createGame(createCustomCase({ ...draft, seed: "" }));
    const replay = createGame(createCustomCase({ ...draft, seed: String(game.scenario.seed) }));
    expect(replay.players).toEqual(game.players);
    expect(replay.archives).toEqual(game.archives);
    expect(replay.spoken).toEqual(game.spoken);
  });
});
