import { describe, expect, it } from "vitest";
import { createGame, dismissDawn, spare, toJudgement } from "./game.ts";
import { campaign } from "./fixtures/scenarios.ts";
import { createSkirmish } from "./skirmish.ts";
import { focusAfterDeaths, shownIdentity } from "./identity.ts";
import type { DeathRecord, PlayerState } from "./types.ts";

function person(extra: Partial<PlayerState> = {}): PlayerState {
  return {
    id: "s1",
    seat: 1,
    name: "甲",
    role: "bystander",
    faction: "town",
    claim: "doctor",
    alive: true,
    revealed: false,
    testimonyNight: 0,
    veteranCharges: 0,
    confirmerUsed: false,
    ...extra,
  };
}

function death(extra: Partial<DeathRecord> = {}): DeathRecord {
  return { playerId: "s1", night: 1, day: 1, cause: "night-kill", cleaned: false, role: "bystander", ...extra };
}

describe("shown identity", () => {
  it("keeps a living unasked seat unknown and shows only the claim after a question", () => {
    expect(shownIdentity(person())).toEqual({ faction: "unknown", role: "unknown", label: "?" });
    expect(shownIdentity(person({ testimonyNight: 1 }))).toEqual({ faction: "town", role: "doctor", label: "护士" });
  });

  it("shows the true role after death even if the seat was never asked and the revealed flag was missed", () => {
    const dead = person({
      alive: false,
      revealed: false,
      testimonyNight: 0,
      role: "mafioso",
      faction: "evil",
      claim: "watcher",
      died: death({ cause: "execution", night: null, role: "mafioso" }),
    });
    expect(shownIdentity(dead)).toEqual({ faction: "evil", role: "mafioso", label: "党徒" });
    expect(JSON.stringify(shownIdentity(dead))).not.toMatch(/口供|遗言|观察者|护士/);
  });

  it("does not keep testimony on a wiped death, but review can open the true role", () => {
    const wiped = person({
      alive: false,
      revealed: false,
      testimonyNight: 2,
      claim: "doctor",
      died: death({ cleaned: true, lastWords: "不应显示的口供" }),
    });
    expect(shownIdentity(wiped)).toEqual({ faction: "unknown", role: "unknown", label: "?" });
    expect(JSON.stringify(shownIdentity(wiped))).not.toContain("不应显示的口供");
    expect(shownIdentity(wiped, true)).toEqual({ faction: "town", role: "bystander", label: "荣誉镇民" });
  });

  it("publishes every non-wiped death outside the tutorial, and keeps the center on that seat", () => {
    for (const scenario of campaign) {
      const game = createGame(scenario);
      for (const person of game.players.filter((item) => !item.alive)) {
        const face = shownIdentity(person);
        if (person.died?.cleaned && !person.revealed) expect(face).toMatchObject({ role: "unknown", label: "?" });
        else expect(face).toMatchObject({ role: person.role, faction: person.faction });
        expect(JSON.stringify(face)).not.toMatch(/口供|遗言/);
      }
      const focus = focusAfterDeaths(game.players);
      const focused = game.players.find((person) => person.id === focus);
      const revealedDeath = game.players.some((person) => !person.alive && shownIdentity(person).role !== "unknown");
      expect(focused?.alive).toBe(!revealedDeath);
    }
    const guarded = createGame(campaign.find((scenario) => scenario.id === "c5")!);
    expect(shownIdentity(guarded.players.find((person) => person.died?.cause === "bodyguard")!).label).toBe("保镖");
    const veteran = createGame(campaign.find((scenario) => scenario.id === "c7")!);
    expect(shownIdentity(veteran.players.find((person) => person.died?.cause === "veteran")!).label).toBe("护士");
    const later = spare(toJudgement(dismissDawn(createGame(campaign.find((scenario) => scenario.id === "c1")!))));
    const second = later.players.find((person) => person.died?.night === 2)!;
    expect(shownIdentity(second).role).toBe(second.role);
    expect(focusAfterDeaths(later.players)).toBe(second.id);
    const skirmish = createGame(createSkirmish(2026));
    for (const person of skirmish.players.filter((item) => !item.alive && !(item.died?.cleaned && !item.revealed))) {
      expect(shownIdentity(person).role).toBe(person.role);
    }
  });

  it("still shows a wiped seat when some other fact already published the role", () => {
    const veteran = person({
      alive: false,
      revealed: true,
      role: "veteran",
      faction: "neutral",
      claim: "bystander",
      died: death({ cause: "night-kill", cleaned: true, role: "veteran" }),
    });
    expect(shownIdentity(veteran)).toEqual({ faction: "neutral", role: "veteran", label: "幸存者" });
  });
});
