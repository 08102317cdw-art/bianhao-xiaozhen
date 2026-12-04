import { resolveNight } from "./night.ts";
import { dealScenario, freshSeed, mulberry32 } from "./deal.ts";
import { factionLabel, factionOfRole, roleClaim, roleName } from "./roles.ts";
import { describeDeath } from "./speech.ts";
import { normalizeKillerScenario, selectKiller } from "./killer.ts";
import type {
  DeathRecord,
  GameState,
  Mark,
  PlayerState,
  RoleId,
  Scenario,
  ScenarioPlayer,
  TutorialStep,
} from "./types.ts";

export function createGame(source: Scenario, seed?: number): GameState {
  if (!source.dealMode) return openCase(normalizeKillerScenario(source));
  const firstSeed = seed ?? (source.dealMode === "seeded" ? source.seed : freshSeed());
  const retry = mulberry32(firstSeed);
  let game = openCase(dealScenario(source, firstSeed));
  // 排除镇长尚未得到一次行动机会就已经结束的开局。
  for (let attempt = 0; game.status !== "playing" && attempt < 64; attempt++) {
    game = openCase(dealScenario(source, Math.floor(retry() * 1000000000)));
  }
  return game;
}

function openCase(scenario: Scenario): GameState {
  const players = scenario.players
    .slice()
    .sort((a, b) => a.seat - b.seat)
    .map((spec) => initPlayer(spec, scenario));
  const blank: GameState = {
    scenario,
    matchId: crypto.randomUUID(),
    day: 1,
    phase: "dawn",
    modal: "dawn",
    status: "playing",
    endReason: "",
    inquiriesLeft: scenario.inquiriesPerDay,
    inquiredToday: [],
    nightsResolved: 0,
    players,
    archives: [],
    truth: {},
    spoken: {},
    deaths: [],
    log: [],
    dawnText: "",
    revealText: "",
    pendingNight: false,
    marks: Object.fromEntries(players.map((p) => [p.id, "none" as Mark])),
    guesses: Object.fromEntries(players.map((p) => [p.id, null])),
    notes: Object.fromEntries(players.map((p) => [p.id, ""])),
    tutorialStep: 0,
    suppressKill: false,
  };
  return runNight(blank);
}

export function inquiryLimit(scenario: Scenario, night: number): number {
  if (scenario.mode !== "campaign" || night <= 1) return scenario.inquiriesPerDay;
  return scenario.players.length === 16 ? 5 : 3;
}

function initPlayer(spec: ScenarioPlayer, scenario: Scenario): PlayerState {
  const faction = factionOfRole(spec.role);
  const claim = roleClaim(spec.role, spec.claim);
  const towns = scenario.players
    .filter((p) => p.id !== spec.id && factionOfRole(p.role) === "town")
    .sort((a, b) => a.seat - b.seat);
  const evils = scenario.players
    .filter((p) => p.id !== spec.id && factionOfRole(p.role) === "evil")
    .sort((a, b) => a.seat - b.seat);
  return {
    id: spec.id,
    seat: spec.seat,
    name: spec.name,
    role: spec.role,
    faction,
    claim,
    alive: true,
    revealed: false,
    testimonyNight: 0,
    veteranCharges: spec.role === "veteran" ? 2 : 0,
    confirmerUsed: false,
    mimicId: spec.role === "disguiser" ? towns.find((town) => town.id === spec.mimic && town.role !== "bystander")?.id
      ?? towns.find((town) => town.role !== "bystander")?.id : undefined,
    bountyTarget: spec.role === "bounty" ? spec.bounty ?? evils[0]?.id : undefined,
  };
}

function runNight(state: GameState): GameState {
  const night = state.nightsResolved + 1;
  const killerId = selectKiller(state.players, state.scenario, night, state.killerId);
  const day = state.nightsResolved === 0 ? state.day : state.day + 1;
  const result = resolveNight({
    players: state.players,
    scenario: state.scenario,
    night,
    day,
    killerId,
    suppressKill: state.suppressKill,
  });
  const truth = { ...state.truth };
  const spoken = { ...state.spoken };
  for (const [id, stmt] of Object.entries(result.truth)) {
    truth[id] = [...(state.truth[id] ?? []), stmt];
  }
  for (const [id, stmt] of Object.entries(result.spoken)) {
    spoken[id] = [...(state.spoken[id] ?? []), stmt];
  }
  const dawnBody = buildDawn(day, result.deaths, result.players);
  const judged = judge(result.players, 1);
  const dawnText = judged.status === "playing" ? dawnBody : `${dawnBody}\n\n${judged.reason}`;
  return syncTutorial({
    ...state,
    day,
    nightsResolved: night,
    killerId,
    players: result.players,
    archives: [...state.archives, result.archive],
    truth,
    spoken,
    deaths: [...state.deaths, ...result.deaths],
    suppressKill: false,
    inquiriesLeft: inquiryLimit(state.scenario, night),
    inquiredToday: [],
    pendingNight: false,
    revealText: "",
    dawnText,
    log: [...state.log, { kind: "dawn", day, text: dawnText }],
    status: judged.status,
    endReason: judged.reason,
    phase: judged.status === "playing" ? "dawn" : "ended",
    modal: "dawn",
  });
}

export function judge(players: PlayerState[], executionsLeft = 0): { status: GameState["status"]; reason: string } {
  const living = players.filter((p) => p.alive);
  const evil = living.filter((p) => p.faction === "evil").length;
  const nonEvil = living.length - evil;
  if (evil === 0) {
    return { status: "won", reason: "黑手党已全部出局。" };
  }
  if (nonEvil === 0 || evil >= nonEvil + executionsLeft) {
    return {
      status: "lost",
      reason: `邪恶 ${evil} 人，非邪恶 ${nonEvil} 人，还能处刑 ${executionsLeft} 次。`,
    };
  }
  return { status: "playing", reason: "" };
}

function buildDawn(day: number, deaths: DeathRecord[], players: PlayerState[]): string {
  if (deaths.length === 0) return `第${day}日 · 平安夜`;
  return `第${day}日\n${deaths.map((d) => describeDeath(d, players)).join("\n")}`;
}

export function dismissDawn(state: GameState): GameState {
  if (state.modal !== "dawn") return state;
  if (state.status !== "playing") return { ...state, modal: "end", phase: "ended" };
  return syncTutorial({
    ...state,
    modal: null,
    phase: "inquiry",
    inquiriesLeft: inquiryLimit(state.scenario, state.nightsResolved),
    inquiredToday: [],
  });
}

export function inquireBlock(state: GameState, id: string): string | null {
  if (state.status !== "playing") return "本案已经结束。";
  if (state.modal) return "先把眼前的公示看完。";
  if (state.phase !== "inquiry") return "现在不是问询的时候。";
  const player = state.players.find((p) => p.id === id);
  if (!player) return "没有这个人。";
  if (!player.alive) return "死者不能再问。死亡信息都在案卷里。";
  if (state.inquiredToday.includes(id)) return "今日已经问过此人。";
  if (state.inquiriesLeft <= 0) return "今日的问询次数已经用完。";
  return null;
}

export function inquire(state: GameState, id: string): GameState {
  if (inquireBlock(state, id)) return state;
  const player = state.players.find((p) => p.id === id);
  if (!player) return state;
  const stmts = (state.spoken[id] ?? []).filter((s) => s.night <= state.nightsResolved);
  const previous = state.log.findLast((entry) => entry.kind === "inquiry" && entry.playerId === id);
  const heard = new Set(previous?.text.split("\n").slice(1));
  const fresh = stmts.filter((statement) => !heard.has(statement.text));
  const text = `${player.name}自称${roleName(player.claim)}。\n${stmts.map((s) => s.text).join("\n")}`;
  return syncTutorial({
    ...state,
    players: state.players.map((p) => (p.id === id ? { ...p, revealed: p.revealed || p.role === "bystander", testimonyNight: state.nightsResolved } : p)),
    inquiriesLeft: state.inquiriesLeft - 1,
    inquiredToday: [...state.inquiredToday, id],
    log: [...state.log, { kind: "inquiry", day: state.day, playerId: id, text, testimony: fresh.length ? fresh : stmts.slice(-1) }],
  });
}

export function toJudgement(state: GameState): GameState {
  if (state.phase !== "inquiry" || state.status !== "playing" || state.modal) return state;
  return { ...state, phase: "execution" };
}

export function executeBlock(state: GameState, id: string): string | null {
  if (state.status !== "playing") return "本案已经结束。";
  if (state.modal) return "先把眼前的公示看完。";
  if (state.phase !== "execution") return "现在不是裁决的时候。";
  const player = state.players.find((p) => p.id === id);
  if (!player) return "没有这个人。";
  if (!player.alive) return "此人已经死了。";
  return null;
}

export function execute(state: GameState, id: string): GameState {
  if (executeBlock(state, id)) return state;
  const player = state.players.find((p) => p.id === id);
  if (!player) return state;
  const record: DeathRecord = {
    playerId: id,
    night: null,
    day: state.day,
    cause: "execution",
    cleaned: false,
    role: player.role,
  };
  const players = state.players.map((p) =>
    p.id === id ? { ...p, alive: false, revealed: true, died: record } : p,
  );
  const judged = judge(players, 0);
  const lines = [
    `${player.seat}号 · ${roleName(player.role)} · ${factionLabel(player.faction)}`,
  ];
  if (player.role === "scapegoat") lines.push("下一夜黑手党按兵。");
  if (judged.reason) lines.push(judged.reason);
  const revealText = lines.join("\n");
  return syncTutorial({
    ...state,
    players,
    deaths: [...state.deaths, record],
    status: judged.status,
    endReason: judged.reason,
    suppressKill: state.suppressKill || player.role === "scapegoat",
    revealText,
    pendingNight: judged.status === "playing",
    phase: judged.status === "playing" ? "reveal" : "ended",
    modal: "reveal",
    log: [...state.log, { kind: "execution", day: state.day, playerId: id, text: revealText }],
  });
}

export function acknowledgeReveal(state: GameState): GameState {
  if (state.modal !== "reveal") return state;
  if (state.pendingNight && state.status === "playing") return runNight({ ...state, modal: null });
  return { ...state, modal: "end", phase: "ended", pendingNight: false };
}

export function spare(state: GameState): GameState {
  if (state.phase !== "execution" || state.status !== "playing" || state.modal) return state;
  const forfeited = judge(state.players, 0);
  if (forfeited.status === "lost") {
    return {
      ...state,
      status: "lost",
      endReason: forfeited.reason,
      phase: "ended",
      modal: "end",
      pendingNight: false,
    };
  }
  return runNight({
    ...state,
    log: [...state.log, { kind: "spare", day: state.day, text: "今夜没有处刑。" }],
  });
}

export function setMark(state: GameState, id: string, mark: Mark): GameState {
  return { ...state, marks: { ...state.marks, [id]: mark } };
}

export function setGuess(state: GameState, id: string, guess: RoleId | null): GameState {
  return { ...state, guesses: { ...state.guesses, [id]: guess } };
}

export function setNote(state: GameState, id: string, note: string): GameState {
  return { ...state, notes: { ...state.notes, [id]: note } };
}

export function acknowledgeCoach(state: GameState): GameState {
  const steps = state.scenario.tutorial ?? [];
  const step = steps[state.tutorialStep];
  if (!step) return state;
  if (step.kind !== "tap" && !stepSatisfied(step, state)) return state;
  return syncTutorial({ ...state, tutorialStep: state.tutorialStep + 1 });
}

export function livingTally(state: GameState): { evil: number; nonEvil: number; alive: number } {
  const alive = state.players.filter((p) => p.alive);
  const evil = alive.filter((p) => p.faction === "evil").length;
  return { evil, nonEvil: alive.length - evil, alive: alive.length };
}

function syncTutorial(state: GameState): GameState {
  const steps = state.scenario.tutorial;
  if (!steps?.length) return state;
  let index = state.tutorialStep;
  while (index < steps.length) {
    const step = steps[index];
    if (!step || step.kind === "tap" || !stepSatisfied(step, state)) break;
    index += 1;
  }
  if (index === state.tutorialStep) return state;
  return { ...state, tutorialStep: index };
}

function stepSatisfied(step: TutorialStep, state: GameState): boolean {
  if (step.kind === "inquire" && !step.playerId) return state.log.some((entry) => entry.kind === "inquiry");
  if (step.kind === "execute" && !step.playerId) return state.log.some((entry) => entry.kind === "execution" || entry.kind === "spare");
  if (step.kind === "inquire" && step.playerId) {
    const player = state.players.find((p) => p.id === step.playerId);
    return !!player && (player.testimonyNight > 0 || player.revealed);
  }
  if (step.kind === "execute" && step.playerId) {
    const player = state.players.find((p) => p.id === step.playerId);
    return !!player && !player.alive && player.died?.cause === "execution";
  }
  return false;
}
