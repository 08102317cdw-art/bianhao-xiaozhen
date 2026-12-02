import { describe, expect, it, vi } from "vitest";
import { deckTallies, findConflicts, publicBundles } from "./conflicts.ts";
import { acknowledgeReveal, createGame, dismissDawn, execute, inquire, inquiryLimit, spare, toJudgement } from "./game.ts";
import { shownIdentity } from "./identity.ts";
import { campaign, tutorial } from "./fixtures/scenarios.ts";
import { createSkirmish } from "./skirmish.ts";
import { selectKiller } from "./killer.ts";
import { clearedForProgress, emptySave, loadSave, saveWithMatch } from "./storage.ts";
import type { Fact, RoleId, Scenario, ScenarioPlayer, Statement } from "./types.ts";

function seat(id: string, role: RoleId, claim?: RoleId, extra?: Partial<ScenarioPlayer>): ScenarioPlayer {
  const seatNo = Number(id.slice(1));
  return { id, seat: seatNo, name: id, role, claim, ...extra };
}

function scene(players: ScenarioPlayer[], extra?: Partial<Scenario>): Scenario {
  return {
    id: "spec",
    mode: "skirmish",
    title: "spec",
    subtitle: "",
    briefing: "",
    inquiriesPerDay: 4,
    seed: 3,
    players,
    ...extra,
  };
}

describe("night resolution", () => {
  it("换门后多人可到同一户，房东只留一条足迹，两个观察者各自只认出一人", () => {
    const base = scene([seat("s1", "swapper"), seat("s2", "bystander"), seat("s3", "bystander"),
      seat("s4", "watcher"), seat("s5", "watcher"), seat("s6", "doctor"), seat("s7", "tracker"), seat("s8", "mafioso")], {
      scripts: { "s1:1": { type: "swap", targets: ["s2", "s3"] }, "s4:1": { type: "watch", targets: ["s3"] },
        "s5:1": { type: "watch", targets: ["s3"] }, "s6:1": { type: "protect", targets: ["s3"] },
        "s7:1": { type: "track", targets: ["s1"] }, "s8:1": { type: "kill", targets: ["s3"] } },
    });
    const identified = new Set<string>();
    let sawDifferent = false;
    for (let seed = 0; seed < 32; seed++) {
      const game = createGame({ ...base, seed });
      const arrivals = game.archives[0]!.visits.filter((v) => v.to === "s2").map((v) => v.who);
      expect(arrivals).toEqual(["s1", "s4", "s5", "s6", "s8"]);
      expect(game.truth.s7![0]!.facts).toContainEqual({ k: "visits", night: 1, who: "s1", tos: ["s2"] });
      const seen = ["s4", "s5"].map((id) => {
        const statement = game.spoken[id]![0]!;
        const fact = statement.facts.find((f) => f.k === "sighting")!;
        expect(fact.house).toBe("s2");
        expect(arrivals.filter((v) => v !== id)).toContain(fact.visitor);
        expect(statement.text.match(/\d+号/g)).toHaveLength(2);
        return fact.visitor!;
      });
      identified.add(seen[0]!);
      sawDifferent ||= seen[0] !== seen[1];
    }
    expect(identified).toEqual(new Set(["s1", "s5", "s6", "s8"]));
    expect(sawDifferent).toBe(true);
  });

  it("同户认出不同访客可以同时成立，留家、两地目击或独自守门的冲突可核验", () => {
    const witness = (watcher: string, house: string, visitor?: string): Fact => ({ k: "sighting", night: 1, watcher, house, visitor });
    const verify = (...facts: Fact[]) => findConflicts(facts.map((f, i) => ({ id: String(i), title: String(i), trusted: false, facts: [f] })), (id) => id);
    const sighting = witness("甲", "一", "乙");
    const arrived: Fact = { k: "visited", night: 1, who: "丙", to: "一" };
    expect(verify(sighting, arrived, witness("丁", "一", "戊"))).toEqual([]);
    expect(verify(sighting, { k: "visits", night: 1, who: "乙", tos: [] })).not.toEqual([]);
    expect(verify(sighting, witness("丁", "二", "乙"))).not.toEqual([]);
    expect(verify(witness("甲", "一"), arrived)).not.toEqual([]);
    expect(verify(sighting, { k: "visits", night: 2, who: "乙", tos: ["二"] })).toEqual([]);
  });

  it("旧档已公开的多人目击保留原文，未问过的真假口供各自只认出一人", () => {
    const game = dismissDawn(createGame(tutorial));
    const old = (watcher: string, visitors: string[]): Statement => ({ formatRole: "watcher", night: 1, text: "旧版完整目击",
      facts: [{ k: "watch", night: 1, watcher, house: "s4", visitors }] });
    const published = old("s1", ["s2", "s3"]);
    const asked = inquire(game, "s1");
    asked.spoken.s1 = [published];
    asked.truth.s3 = [old("s3", ["s1"])];
    asked.spoken.s3 = [old("s3", ["s2"])];
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify({ ...emptySave(), match: asked }) });
    try {
      const loaded = loadSave().match!;
      expect(loaded.spoken.s1).toEqual([published]);
      expect(loaded.truth.s3![0]!.text).toContain("认出了1号");
      expect(loaded.spoken.s3![0]!.text).toContain("认出了2号");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("keeps honorary and other passive roles at home even with invalid visit scripts", () => {
    const first = createGame(scene([
      seat("s1", "bystander"),
      seat("s2", "scapegoat"),
      seat("s3", "scrambler"),
      seat("s4", "mafioso", "bystander"),
      seat("s5", "doctor"),
      seat("s6", "mafioso", "bystander"),
    ], {
      initialKillerId: "s4",
      scripts: {
        "s1:1": { type: "watch", targets: ["s5"] },
        "s2:1": { type: "watch", targets: ["s5"] },
        "s3:1": { type: "inspect", targets: ["s5"] },
        "s4:1": { type: "kill", targets: ["s5"] },
        "s5:1": { type: "idle" },
        "s6:1": { type: "watch", targets: ["s5"] },
      },
      lies: { "s4:1": { formatRole: "bystander", kind: { type: "idle" } } },
    }));
    expect(first.archives[0]?.visits).toEqual([{ who: "s4", to: "s5" }]);
    expect(first.spoken.s4?.[0]?.formatRole).toBe("watcher");
    const day = inquire(dismissDawn(first), "s1");
    expect(day.players[0]).toMatchObject({ role: "bystander", faction: "town", revealed: true });
    expect(day.log.at(-1)?.text).toContain("荣誉镇民");
  });

  it("migrates forbidden honorary claims in an in-progress case", () => {
    const game = inquire(dismissDawn(createGame(campaign[0]!)), "s2");
    const old = {
      ...game,
      players: game.players.map((player) => player.id === "s2" ? { ...player, claim: "bystander" } : player),
      log: game.log.map((entry) => entry.kind === "inquiry" ? { ...entry, text: "曹小满自称荣誉镇民。\n旧口供" } : entry),
    };
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify({ ...emptySave(), match: old }) });
    try {
      const migrated = loadSave().match!;
      expect(migrated.matchId).toBe(game.matchId);
      expect(migrated.inquiredToday).toEqual(["s2"]);
      expect(migrated.players[1]?.claim).toBe("watcher");
      expect(migrated.log.at(-1)?.text).toContain("自称观察者");
      expect(migrated.log.at(-1)?.text).not.toContain("旧口供");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("retains progression for a guided win without recording the achievement", () => {
    const won = { ...createGame(tutorial), status: "won" as const, guidance: "used" as const };
    const assisted = saveWithMatch(emptySave(), won);
    expect(clearedForProgress(assisted, "tutorial")).toBe(true);
    expect(assisted.tutorialDone).toBe(false);
    expect(assisted.completed).toEqual([]);
    const earned = saveWithMatch(assisted, { ...won, guidance: undefined });
    expect(earned.tutorialDone).toBe(true);
  });

  it("lets the doctor stop a night kill", () => {
    const game = createGame(scene([
      seat("s1", "doctor"),
      seat("s2", "bystander"),
      seat("s3", "mafioso", "bystander"),
    ], { scripts: { "s1:1": { type: "protect", targets: ["s2"] }, "s3:1": { type: "kill", targets: ["s2"] } } }));
    expect(game.players.find((p) => p.id === "s2")?.alive).toBe(true);
    expect(game.truth.s1?.[0]?.text).toContain("挡住夜袭");
    expect(game.deaths).toHaveLength(0);
  });

  it("does not let the doctor stop a veteran", () => {
    const game = createGame(scene([
      seat("s1", "veteran"),
      seat("s2", "doctor"),
      seat("s3", "bystander"),
      seat("s4", "mafioso", "bystander"),
    ], { scripts: { "s2:1": { type: "protect", targets: ["s1"] }, "s4:1": { type: "kill", targets: ["s3"] }, "s1:1": { type: "alert" } } }));
    const doctor = game.deaths.find((d) => d.playerId === "s2");
    expect(doctor?.cause).toBe("veteran");
    expect(doctor?.hostId).toBe("s1");
    expect(game.players.find((p) => p.id === "s1")?.revealed).toBe(true);
    expect(game.players.find((p) => p.id === "s1")?.alive).toBe(true);
  });

  it("cancels a godfather's kill and visit when he is blocked", () => {
    const game = createGame(scene([
      seat("s1", "bystander"),
      seat("s2", "godfather", "bystander"),
      seat("s3", "consort", "doctor"),
      seat("s4", "watcher"),
    ], {
      scripts: {
        "s2:1": { type: "kill", targets: ["s1"] },
        "s3:1": { type: "block", targets: ["s2"] },
        "s4:1": { type: "watch", targets: ["s1"] },
      },
    }));
    expect(game.deaths).toHaveLength(0);
    expect(game.truth.s2?.[0]?.text).toContain("被拦住");
    expect(game.archives[0]?.visits.some((v) => v.who === "s2")).toBe(false);
    expect(game.archives[0]?.visits.some((v) => v.who === "s3" && v.to === "s2")).toBe(true);
    expect(game.truth.s4?.[0]?.text).toContain("无人");
  });

  it("swaps targets before the kill lands", () => {
    const game = createGame(scene([
      seat("s1", "swapper"),
      seat("s2", "bystander"),
      seat("s3", "bystander"),
      seat("s4", "godfather", "bystander"),
      seat("s5", "doctor"),
    ], {
      scripts: {
        "s1:1": { type: "swap", targets: ["s2", "s3"] },
        "s4:1": { type: "kill", targets: ["s2"] },
        "s5:1": { type: "protect", targets: ["s5"] },
      },
    }));
    expect(game.players.find((p) => p.id === "s2")?.alive).toBe(true);
    expect(game.deaths.map((d) => d.playerId)).toContain("s3");
    expect(game.archives[0]?.visits.some((v) => v.who === "s4" && v.to === "s3")).toBe(true);
  });

  it("applies a swap even if the swapper is blocked, without the swapper visiting", () => {
    const game = createGame(scene([
      seat("s1", "swapper"),
      seat("s2", "bystander"),
      seat("s3", "bystander"),
      seat("s4", "godfather", "watcher"),
      seat("s5", "consort", "doctor"),
    ], {
      scripts: {
        "s1:1": { type: "swap", targets: ["s2", "s3"] },
        "s4:1": { type: "kill", targets: ["s2"] },
        "s5:1": { type: "block", targets: ["s1"] },
      },
    }));
    expect(game.deaths.map((d) => d.playerId)).toEqual(["s3"]);
    expect(game.archives[0]?.visits.some((v) => v.who === "s1")).toBe(false);
    expect(game.archives[0]?.blocked).toContain("s1");
  });

  it("blocks the post-swap target", () => {
    const game = createGame(scene([
      seat("s1", "swapper"),
      seat("s2", "bystander"),
      seat("s3", "watcher"),
      seat("s4", "godfather", "bystander"),
      seat("s5", "consort", "doctor"),
    ], {
      scripts: {
        "s1:1": { type: "swap", targets: ["s2", "s3"] },
        "s3:1": { type: "watch", targets: ["s1"] },
        "s4:1": { type: "kill", targets: ["s3"] },
        "s5:1": { type: "block", targets: ["s2"] },
      },
    }));
    expect(game.deaths.map((d) => d.playerId)).toContain("s2");
    expect(game.archives[0]?.blocked).toContain("s3");
    expect(game.archives[0]?.visits.some((v) => v.who === "s3")).toBe(false);
    expect(game.truth.s3?.[0]?.text).toContain("被拦住");
  });

  it("lets the earlier blocker interrupt a later block before it visits", () => {
    const game = createGame(scene([
      seat("s1", "consort", "doctor"), seat("s2", "consort", "watcher"),
      seat("s3", "watcher"), seat("s4", "godfather"), seat("s5", "bystander"),
    ], { scripts: {
      "s1:1": { type: "block", targets: ["s2"] },
      "s2:1": { type: "block", targets: ["s3"] },
      "s3:1": { type: "watch", targets: ["s5"] },
      "s4:1": { type: "idle" },
    } }));
    expect(game.archives[0]?.blocked).toEqual(["s2"]);
    expect(game.archives[0]?.visits).toEqual([{ who: "s1", to: "s2" }, { who: "s3", to: "s5" }]);
    expect(game.truth.s3?.[0]?.facts).toContainEqual({ k: "sighting", watcher: "s3", night: 1, house: "s5", visitor: undefined });
  });

  it("reads the godfather as town and not suspicious, while the bounty sees evil", () => {
    const game = createGame(scene([
      seat("s1", "inspector"),
      seat("s2", "godfather", "bystander"),
      seat("s3", "sheriff"),
      seat("s4", "bounty", undefined, { bounty: "s2" }),
      seat("s5", "bystander"),
    ], {
      scripts: {
        "s1:1": { type: "inspect", targets: ["s2"] },
        "s3:1": { type: "sheriff", targets: ["s2"] },
        "s2:1": { type: "kill", targets: ["s5"] },
      },
    }));
    expect(game.truth.s1?.[0]?.text).toContain("善良");
    expect(game.truth.s3?.[0]?.text).toContain("不可疑");
    expect(game.truth.s4?.[0]?.text).toContain("真实阵营：邪恶");
  });

  it("masks the disguiser from inspector and sheriff but not from the confirmer", () => {
    const nightOne = createGame(scene([
      seat("s1", "inspector"),
      seat("s2", "disguiser", "bystander", { mimic: "s4" }),
      seat("s3", "sheriff"),
      seat("s4", "bystander"),
      seat("s5", "confirmer"),
    ], {
      scripts: {
        "s1:1": { type: "inspect", targets: ["s2"] },
        "s3:1": { type: "sheriff", targets: ["s2"] },
        "s5:2": { type: "confirm", targets: ["s2"] },
      },
    }));
    expect(nightOne.truth.s1?.[0]?.text).toContain("善良");
    expect(nightOne.truth.s3?.[0]?.text).toContain("不可疑");
    expect(nightOne.truth.s5?.[0]?.text).toContain("按兵未动");
    let game = dismissDawn(nightOne);
    game = spare(toJudgement(game));
    game = dismissDawn(game);
    expect(game.truth.s5?.[1]?.text).toContain("伪装者");
    expect(game.players.find((p) => p.id === "s5")?.confirmerUsed).toBe(true);
  });

  it("hides a cleaned role and lets the medium read it the next night", () => {
    const opened = createGame(scene([
      seat("s1", "medium"),
      seat("s2", "bystander"),
      seat("s3", "godfather", "doctor"),
      seat("s4", "janitor", "watcher"),
      seat("s5", "watcher"),
      seat("s6", "doctor"),
    ], { scripts: { "s3:1": { type: "kill", targets: ["s2"] } } }));
    const wiped = opened.deaths.find((d) => d.playerId === "s2");
    expect(wiped?.cleaned).toBe(true);
    expect(wiped?.cause).toBe("night-kill");
    expect(opened.dawnText).toContain("被抹去");
    expect(opened.dawnText).not.toContain("荣誉镇民");
    expect(opened.players.find((p) => p.id === "s2")?.revealed).toBe(false);
    expect(shownIdentity(opened.players.find((p) => p.id === "s2")!).role).toBe("unknown");
    let game = dismissDawn(opened);
    game = spare(toJudgement(game));
    expect(game.truth.s1?.[1]?.text).toContain("是荣誉镇民");
  });

  it("redirects one night kill onto the bodyguard", () => {
    const game = createGame(scene([
      seat("s1", "bodyguard"),
      seat("s2", "bystander"),
      seat("s3", "godfather", "bystander"),
      seat("s4", "watcher"),
    ], {
      scripts: {
        "s1:1": { type: "guard", targets: ["s2"] },
        "s3:1": { type: "kill", targets: ["s2"] },
        "s4:1": { type: "watch", targets: ["s2"] },
      },
    }));
    expect(game.players.find((p) => p.id === "s2")?.alive).toBe(true);
    const death = game.deaths.find((d) => d.playerId === "s1");
    expect(death?.cause).toBe("bodyguard");
    expect(death?.guardedId).toBe("s2");
    expect(game.truth.s4?.[0]?.text).toContain("3号");
    expect(game.players.find((p) => p.id === "s1")?.revealed).toBe(true);
    expect(shownIdentity(game.players.find((p) => p.id === "s1")!)).toMatchObject({ role: "bodyguard", label: "保镖" });
  });

  it("lets a dying godfather and an alert veteran kill each other", () => {
    const game = createGame(scene([
      seat("s1", "veteran"),
      seat("s2", "godfather", "bystander"),
      seat("s3", "bystander"),
      seat("s4", "doctor"),
    ], {
      scripts: {
        "s2:1": { type: "kill", targets: ["s1"] },
        "s1:1": { type: "alert" },
        "s4:1": { type: "protect", targets: ["s3"] },
      },
    }));
    expect(game.players.find((p) => p.id === "s1")?.alive).toBe(false);
    expect(game.players.find((p) => p.id === "s2")?.alive).toBe(false);
    expect(shownIdentity(game.players.find((p) => p.id === "s1")!)).toMatchObject({ role: "veteran", label: "幸存者" });
    expect(shownIdentity(game.players.find((p) => p.id === "s2")!)).toMatchObject({ role: "mafioso", label: "党徒" });
    expect(game.deaths.find((d) => d.playerId === "s2")?.cause).toBe("veteran");
    expect(game.deaths.find((d) => d.playerId === "s1")?.cause).toBe("night-kill");
  });

  it("still cleans when the janitor dies on the same night", () => {
    const game = createGame(scene([
      seat("s1", "veteran"),
      seat("s2", "godfather", "bystander"),
      seat("s3", "janitor", "doctor"),
      seat("s4", "bystander"),
      seat("s5", "watcher"),
    ], {
      scripts: {
        "s1:1": { type: "alert" },
        "s2:1": { type: "kill", targets: ["s1"] },
        "s3:1": { type: "clean", targets: ["s1"] },
      },
    }));
    const veteran = game.deaths.find((d) => d.playerId === "s1");
    expect(veteran?.cleaned).toBe(true);
    expect(game.players.find((p) => p.id === "s3")?.alive).toBe(false);
    expect(game.players.find((p) => p.id === "s1")?.revealed).toBe(true);
  });

  it("passes the kill to the lowest living evil after the godfather dies", () => {
    let game = createGame(scene([
      seat("s1", "bystander"),
      seat("s2", "watcher"),
      seat("s3", "doctor"),
      seat("s4", "inspector"),
      seat("s5", "godfather", "bystander"),
      seat("s6", "mafioso", "doctor"),
    ], { scripts: { "s5:1": { type: "kill", targets: ["s1"] } } }));
    game = dismissDawn(game);
    game = toJudgement(game);
    game = execute(game, "s5");
    expect(game.status).toBe("playing");
    game = acknowledgeReveal(game);
    const killed = game.deaths.find((d) => d.night === 2);
    expect(killed?.playerId).toBe("s2");
    expect(killed?.cleaned).toBe(false);
    expect(game.truth.s6?.[1]?.text).toContain("夜袭");
  });

  it("makes a succeeding janitor kill instead of cleaning", () => {
    let game = createGame(scene([
      seat("s1", "bystander"),
      seat("s2", "watcher"),
      seat("s3", "doctor"),
      seat("s4", "inspector"),
      seat("s5", "godfather", "bystander"),
      seat("s6", "janitor", "watcher"),
    ]));
    expect(game.deaths.find((d) => d.playerId === "s1")?.cleaned).toBe(true);
    game = dismissDawn(game);
    game = execute(toJudgement(game), "s5");
    game = acknowledgeReveal(game);
    const second = game.deaths.find((d) => d.night === 2);
    expect(second?.playerId).toBe("s2");
    expect(second?.cleaned).toBe(false);
    expect(second?.role).toBe("watcher");
  });

  it("keeps a scrambler at home and flips the godfather into an evil read", () => {
    const game = createGame(scene([
      seat("s1", "scrambler"),
      seat("s2", "godfather", "bystander"),
      seat("s3", "bystander"),
      seat("s4", "tracker"),
    ], { scripts: { "s2:1": { type: "kill", targets: ["s3"] }, "s4:1": { type: "track", targets: ["s1"] } } }));
    expect(game.spoken.s1?.[0]?.text).toContain("邪恶");
    expect(game.spoken.s1?.[0]?.formatRole).toBe("inspector");
    expect(game.truth.s1?.[0]?.text).toContain("没有出门");
    expect(game.truth.s4?.[0]?.text).toContain("整夜未出门");
  });

  it("holds every evil at home the night after a scapegoat is executed", () => {
    let game = createGame(scene([
      seat("s1", "scapegoat"),
      seat("s2", "bystander"),
      seat("s3", "watcher"),
      seat("s4", "doctor"),
      seat("s5", "godfather", "bystander"),
      seat("s6", "consort", "doctor"),
    ], { scripts: {
      "s5:1": { type: "idle" }, "s6:1": { type: "idle" },
      "s5:2": { type: "kill", targets: ["s2"] }, "s6:2": { type: "block", targets: ["s3"] },
    } }));
    expect(game.deaths).toHaveLength(0);
    game = dismissDawn(game);
    game = execute(toJudgement(game), "s1");
    game = acknowledgeReveal(game);
    expect(game.deaths.filter((d) => d.night === 2)).toHaveLength(0);
    expect(game.truth.s5?.[1]?.text).toContain("按兵不动");
    expect(game.truth.s6?.[1]?.text).toContain("按兵不动");
  });

  it("loses when evil reach parity", () => {
    let game = createGame(tutorial);
    game = dismissDawn(game);
    game = execute(toJudgement(game), "s1");
    expect(game.status).toBe("lost");
    expect(game.endReason).toContain("处刑");
  });

  it("reports a claimed role even when it has no place in the deck", () => {
    const game = inquire(dismissDawn(createGame(scene([
      seat("s1", "godfather", "doctor"), seat("s2", "bystander"), seat("s3", "watcher"), seat("s4", "tracker"),
    ]))), "s1");
    expect(deckTallies(game).find((row) => row.role === "doctor")).toMatchObject({ deck: 0, claims: 1, overflow: true });
  });

  it("uses separate opening and later query limits without changing a custom limit", () => {
    const scenario = campaign[3]!;
    const dayTwo = dismissDawn(createGame(scenario));
    const dayThree = dismissDawn(spare(toJudgement(dayTwo)));
    expect(dayTwo.inquiriesLeft).toBe(5);
    expect(dayThree.inquiriesLeft).toBe(3);
    expect(inquiryLimit({ ...scenario, mode: "skirmish" }, 2)).toBe(5);
  });
});

describe("tutorial", () => {
  it("does not disclose private night statements when an unqueried role dies", () => {
    const opened = createGame(tutorial);
    const nightVictim = opened.players.find((p) => p.id === "s4")!;
    expect(nightVictim.alive).toBe(false);
    expect(nightVictim.testimonyNight).toBe(0);
    expect(shownIdentity(nightVictim)).toEqual({ faction: "town", role: "bystander", label: "荣誉镇民" });
    expect(shownIdentity({ ...nightVictim, revealed: false })).toEqual({ faction: "town", role: "bystander", label: "荣誉镇民" });
    expect(shownIdentity(opened.players.find((p) => p.id === "s1")!)).toMatchObject({ role: "unknown", label: "?" });
    expect(opened.deaths[0]?.lastWords).toBeUndefined();
    expect(opened.dawnText).not.toMatch(/口供|遗言/);
    expect(publicBundles(opened).some((bundle) => bundle.id.startsWith("spoken:") || bundle.id.startsWith("truth:"))).toBe(false);
    const execution = execute(toJudgement(dismissDawn(opened)), "s3");
    const executed = execution.players.find((p) => p.id === "s3")!;
    expect(executed.testimonyNight).toBe(0);
    expect(shownIdentity(executed)).toEqual({ faction: "evil", role: "mafioso", label: "党徒" });
    expect(execution.revealText).not.toMatch(/自称|伪装成|口供|遗言|第1夜/);
    expect(execution.deaths.at(-1)?.lastWords).toBeUndefined();
    expect(publicBundles(execution).some((bundle) => bundle.id.startsWith("truth:"))).toBe(false);
  });
  it("reaches a win by cross-checking the three living testimonies", () => {
    let game = createGame(tutorial);
    expect(game.dawnText).toContain("4号");
    expect(game.dawnText).toContain("荣誉镇民");
    game = dismissDawn(game);
    game = inquire(game, "s1");
    game = inquire(game, "s3");
    game = inquire(game, "s2");
    const conflicts = findConflicts(publicBundles(game), (id) => game.players.find((p) => p.id === id)?.name ?? id);
    expect(conflicts.length).toBeGreaterThan(0);
    expect(conflicts.some((c) => c.reason.includes("许三槐"))).toBe(true);
    game = execute(toJudgement(game), "s3");
    expect(game.status).toBe("won");
    expect(game.players.find((p) => p.id === "s3")?.revealed).toBe(true);
    expect(shownIdentity(game.players.find((p) => p.id === "s3")!)).toMatchObject({ role: "mafioso", label: "党徒" });
    expect(game.revealText).toContain("党徒");
    expect(game.revealText).not.toMatch(/口供|遗言|自称|伪装/);
  });
});

describe("campaign play", () => {
  it("wins the scripted cases by executing the evil seats", () => {
    const plans: { id: string; ask: string[]; kill: string[]; secondAsk?: string[] }[] = [
      { id: "c1", ask: ["s2"], kill: ["s2"] },
      { id: "c2", ask: ["s1", "s2", "s4"], kill: ["s4"] },
      { id: "c3", ask: ["s3", "s4", "s1", "s5"], kill: ["s4"] },
      { id: "c4", ask: ["s1", "s2", "s3", "s4", "s5"], kill: ["s4", "s5"] },
      { id: "c5", ask: ["s1", "s4"], kill: ["s5"] },
      { id: "c6", ask: ["s1", "s2", "s3", "s4"], kill: ["s4", "s5"] },
      { id: "c7", ask: ["s1", "s5", "s4"], kill: ["s4"] },
      { id: "c8", ask: ["s1", "s2", "s3", "s5", "s6"], kill: ["s5", "s6"] },
    ];
    for (const plan of plans) {
      const scenario = campaign.find((s) => s.id === plan.id);
      expect(scenario, plan.id).toBeTruthy();
      let game = createGame(scenario!);
      expect(game.status, plan.id).toBe("playing");
      game = dismissDawn(game);
      for (const id of plan.ask) game = inquire(game, id);
      game = execute(toJudgement(game), plan.kill[0]!);
      if (plan.kill[1]) {
        expect(game.status, plan.id).toBe("playing");
        game = acknowledgeReveal(game);
        expect(game.status, `${plan.id} after night`).toBe("playing");
        game = dismissDawn(game);
        game = execute(toJudgement(game), plan.kill[1]);
      }
      expect(game.status, plan.id).toBe("won");
    }
  });
});

describe("skirmish", () => {
  it("deals a legal ongoing game from a seed", () => {
    const scenario = createSkirmish(2026);
    const again = createSkirmish(2026);
    expect(again.players.map((p) => p.role).join()).toBe(scenario.players.map((p) => p.role).join());
    const game = createGame(scenario);
    expect(game.status).toBe("playing");
    expect(scenario.players.some((p) => p.role === "godfather")).toBe(false);
    expect(game.players.find((p) => p.id === game.killerId)?.faction).toBe("evil");
    expect(scenario.players.some((p) => p.role === "watcher")).toBe(true);
    for (const evil of scenario.players.filter((p) => p.role === "godfather" || p.role === "mafioso" || p.role === "janitor" || p.role === "consigliere" || p.role === "consort" || p.role === "disguiser")) {
      expect(evil.claim).toBeTruthy();
      expect(["godfather", "mafioso", "janitor", "consigliere", "consort", "disguiser"]).not.toContain(evil.claim);
    }
  });

  it("chooses a seeded successor among living regular members without changing their cards", () => {
    const scenario = scene([
      seat("s1", "mafioso", "doctor"), seat("s2", "mafioso", "watcher"), seat("s3", "mafioso", "doctor"),
      seat("s4", "janitor", "watcher"), seat("s5", "watcher"), seat("s6", "doctor"),
    ], { initialKillerId: "s1" });
    const match = createGame(scenario);
    const players = match.players.map((person) => person.id === "s1" ? { ...person, alive: false } : person);
    const options = Array.from({ length: 24 }, (_, seed) => selectKiller(players, { ...scenario, seed }, 2, "s1"));
    expect(new Set(options)).toEqual(new Set(["s2", "s3"]));
    expect(selectKiller(match.players, scenario, 2, "s1")).toBe("s1");
    expect(match.players.filter((person) => person.role === "mafioso")).toHaveLength(3);
  });
});
