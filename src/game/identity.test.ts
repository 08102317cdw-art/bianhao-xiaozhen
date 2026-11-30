import { describe, expect, it } from "vitest";
import { shownIdentity } from "./identity.ts";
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
