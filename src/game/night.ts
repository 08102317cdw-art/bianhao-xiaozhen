import {
  INFO_ROLES,
  apparentFactionOfRole,
  apparentSuspiciousOfRole,
  factionOfRole,
  flipFaction,
  staysHome,
} from "./roles.ts";
import { intentPhrase, speak } from "./speech.ts";
import { nightRandom, shuffle } from "./deal.ts";
import type {
  DeathCause,
  DeathRecord,
  IntentType,
  KillOutcome,
  LieBody,
  NightArchive,
  PlayerState,
  RoleId,
  Scenario,
  SpeechInput,
  Statement,
} from "./types.ts";

interface Intent {
  actorId: string;
  seat: number;
  type: IntentType;
  targets: string[];
  cancelled: boolean;
  blockApplied?: boolean;
}

interface Attack {
  attackerId: string;
  originalTargetId: string;
  victimId: string;
  kind: "kill" | "veteran" | "bodyguard";
  prevented?: "doctor";
  redirected: boolean;
}

export interface NightResult {
  players: PlayerState[];
  archive: NightArchive;
  truth: Record<string, Statement>;
  spoken: Record<string, Statement>;
  deaths: DeathRecord[];
  suppressKill: boolean;
}

export function resolveNight(input: {
  players: PlayerState[];
  scenario: Scenario;
  night: number;
  day: number;
  killerId: string | null;
  suppressKill: boolean;
}): NightResult {
  const players = input.players.map((p) => ({ ...p }));
  const night = input.night;
  const aliveAtStart = new Set(players.filter((p) => p.alive).map((p) => p.id));
  const nameOf = (id: string) => {
    const person = players.find((p) => p.id === id);
    return person ? `${person.seat}号` : id;
  };
  const bySeat = (a: string, b: string) => seatOf(players, a) - seatOf(players, b);

  const killer = players.find((person) => person.id === input.killerId && person.alive && person.faction === "evil");
  const suppressed = new Set<string>();
  if (input.suppressKill) {
    for (const player of players) {
      if (aliveAtStart.has(player.id) && player.faction === "evil") {
        suppressed.add(player.id);
      }
    }
  }

  const killerIntent = killer ? intentForKiller(killer, players, input.scenario, night, aliveAtStart, suppressed.has(killer.id)) : null;
  const intents: Intent[] = [];
  for (const player of players.filter((p) => aliveAtStart.has(p.id)).sort((a, b) => a.seat - b.seat)) {
    if (killer && player.id === killer.id && killerIntent) intents.push(killerIntent);
    else if (suppressed.has(player.id)) {
      intents.push({ actorId: player.id, seat: player.seat, type: "idle", targets: [], cancelled: false });
    } else intents.push(intentForRole(player, players, input.scenario, night, aliveAtStart, killerIntent));
  }

  const swaps = intents.filter((i) => i.type === "swap" && i.targets.length >= 2).sort((a, b) => a.seat - b.seat);
  const completed = new Set<string>();
  for (const swap of swaps) {
    const [a, b] = swap.targets;
    if (!a || !b || a === b) continue;
    completed.add(swap.actorId);
    for (const intent of intents) {
      if (completed.has(intent.actorId)) continue;
      intent.targets = intent.targets.map((t) => (t === a ? b : t === b ? a : t));
    }
  }

  const blocked = new Set<string>();
  // 换门已结算。随后的拦截仍可阻止房东本人出门，但不会撤销换门。
  completed.clear();
  for (const intent of intents) {
    if (intent.type !== "block") continue;
    if (blocked.has(intent.actorId)) {
      intent.cancelled = true;
      continue;
    }
    const target = intent.targets[0];
    completed.add(intent.actorId);
    if (!target) continue;
    intent.blockApplied = !completed.has(target);
    if (intent.blockApplied) blocked.add(target);
  }
  for (const intent of intents) {
    if (blocked.has(intent.actorId) && intent.type !== "block") intent.cancelled = true;
  }

  const visits: { who: string; to: string }[] = [];
  for (const intent of intents) {
    if (intent.cancelled) continue;
    if (intent.type === "idle" || intent.type === "lurk" || intent.type === "alert") continue;
    // 首位目标是实际登门处。房东的第二个目标只参与门牌对调。
    const destination = intent.targets[0];
    if (destination) visits.push({ who: intent.actorId, to: destination });
  }

  const attacks: Attack[] = [];
  for (const intent of intents) {
    if (intent.cancelled || intent.type !== "kill" || !intent.targets[0]) continue;
    attacks.push({
      attackerId: intent.actorId,
      originalTargetId: intent.targets[0],
      victimId: intent.targets[0],
      kind: "kill",
      redirected: false,
    });
  }
  for (const intent of intents) {
    if (intent.cancelled || intent.type !== "alert") continue;
    const visitors = unique(visits.filter((v) => v.to === intent.actorId).map((v) => v.who));
    for (const visitor of visitors) {
      attacks.push({
        attackerId: intent.actorId,
        originalTargetId: visitor,
        victimId: visitor,
        kind: "veteran",
        redirected: false,
      });
    }
  }

  const intercepted = new Set<string>();
  const guards = intents
    .filter((i) => !i.cancelled && i.type === "guard" && i.targets[0])
    .sort((a, b) => a.seat - b.seat);
  for (const guard of guards) {
    const hit = attacks
      .filter((a) => !a.prevented && a.kind === "kill" && a.victimId === guard.targets[0])
      .sort((a, b) => seatOf(players, a.attackerId) - seatOf(players, b.attackerId))[0];
    if (!hit || !guard.targets[0]) continue;
    hit.victimId = guard.actorId;
    hit.kind = "bodyguard";
    hit.redirected = true;
    intercepted.add(guard.actorId);
  }

  const protectedIds = new Set(
    intents.filter((i) => !i.cancelled && i.type === "protect" && i.targets[0]).map((i) => i.targets[0]!),
  );
  for (const attack of attacks) {
    if (attack.kind === "veteran") continue;
    if (protectedIds.has(attack.victimId)) attack.prevented = "doctor";
  }

  const fatal = new Map<string, Attack[]>();
  for (const attack of attacks) {
    if (attack.prevented) continue;
    const list = fatal.get(attack.victimId) ?? [];
    list.push(attack);
    fatal.set(attack.victimId, list);
  }

  const preliminary: { id: string; cause: DeathCause; hostId?: string; guardedId?: string }[] = [];
  for (const [id, list] of fatal) {
    const vet = list.find((a) => a.kind === "veteran");
    const bg = list.find((a) => a.kind === "bodyguard");
    if (vet) preliminary.push({ id, cause: players.find((p) => p.id === vet.attackerId)?.role === "hunter" ? "hunter" : "veteran", hostId: vet.attackerId });
    else if (bg) preliminary.push({ id, cause: "bodyguard", guardedId: bg.originalTargetId });
    else preliminary.push({ id, cause: "night-kill" });
  }

  const cleans = new Map<string, "wiped" | "miss" | "exposed">();
  for (const intent of intents) {
    if (intent.cancelled || intent.type !== "clean" || !intent.targets[0]) continue;
    const death = preliminary.find((d) => d.id === intent.targets[0]);
    if (!death) cleans.set(intent.targets[0], "miss");
    else if (death.cause === "bodyguard") cleans.set(intent.targets[0], "exposed");
    else cleans.set(intent.targets[0], "wiped");
  }

  const outcomeFor = (id: string): KillOutcome => {
    const death = preliminary.find((d) => d.id === id);
    if (death && (death.cause === "night-kill" || death.cause === "bodyguard")) return "died";
    if (attacks.some((a) => a.prevented === "doctor" && a.victimId === id)) return "stopped";
    return "none";
  };

  const truth: Record<string, Statement> = {};
  const spoken: Record<string, Statement> = {};
  for (const player of players.filter((p) => aliveAtStart.has(p.id))) {
    const intent = intents.find((i) => i.actorId === player.id);
    const trueInput = trueSpeech(player, intent, {
      night,
      nameOf,
      blocked,
      suppressed,
      visits,
      players,
      scenario: input.scenario,
      aliveAtStart,
      bySeat,
      intercepted,
      cleans,
      outcomeFor,
      attacks,
      killerId: input.killerId,
    });
    truth[player.id] = speak(trueInput, nameOf);
    spoken[player.id] = speak(spokenSpeech(player, trueInput, input.scenario, night, players, aliveAtStart, visits, outcomeFor, input.killerId), nameOf);
  }

  const deaths: DeathRecord[] = [];
  for (const death of preliminary) {
    const cleaned = cleans.get(death.id) === "wiped";
    const role = players.find((p) => p.id === death.id)?.role;
    const record: DeathRecord = {
      playerId: death.id,
      night,
      day: input.day,
      cause: death.cause,
      cleaned,
      role,
      hostId: death.hostId,
      guardedId: death.guardedId,
    };
    deaths.push(record);
    const player = players.find((p) => p.id === death.id);
    if (player) {
      player.alive = false;
      player.died = record;
      if (!cleaned) player.revealed = true;
    }
    if ((death.cause === "hunter" || death.cause === "veteran") && death.hostId) {
      const host = players.find((p) => p.id === death.hostId);
      if (host) host.revealed = true;
    }
  }

  for (const intent of intents) {
    const player = players.find((p) => p.id === intent.actorId);
    if (!player || intent.cancelled) continue;
    if (intent.type === "alert" && player.role === "veteran") player.veteranCharges = Math.max(0, player.veteranCharges - 1);
    if (intent.type === "confirm" && intent.targets[0]) player.confirmerUsed = true;
    if (intent.type === "protect" && intent.targets[0]) player.lastProtect = intent.targets[0];
    if (intent.type === "guard" && intent.targets[0]) player.lastGuard = intent.targets[0];
  }

  const archive: NightArchive = {
    night,
    singleVisit: true,
    killerId: input.killerId,
    aliveAtStart: [...aliveAtStart],
    visits,
    blocked: [...blocked],
    deaths: deaths.map((d) => ({
      id: d.playerId,
      cause: d.cause,
      cleaned: d.cleaned,
      hostId: d.hostId,
      guardedId: d.guardedId,
    })),
  };

  return {
    players,
    archive,
    truth,
    spoken,
    deaths,
    suppressKill: false,
  };
}

function trueSpeech(
  player: PlayerState,
  intent: Intent | undefined,
  ctx: {
    night: number;
    nameOf: (id: string) => string;
    blocked: Set<string>;
    suppressed: Set<string>;
    visits: { who: string; to: string }[];
    players: PlayerState[];
    scenario: Scenario;
    aliveAtStart: Set<string>;
    bySeat: (a: string, b: string) => number;
    intercepted: Set<string>;
    cleans: Map<string, "wiped" | "miss" | "exposed">;
    outcomeFor: (id: string) => KillOutcome;
    attacks: Attack[];
    killerId: string | null;
  },
): SpeechInput {
  const base = { night: ctx.night, actorId: player.id, formatRole: player.role };
  if (ctx.blocked.has(player.id) && (!intent || intent.cancelled)) {
    return {
      ...base,
      kind: { type: "blocked", intent: intentPhrase(intent?.type ?? "idle", intent?.targets ?? [], ctx.nameOf) },
    };
  }
  if (ctx.suppressed.has(player.id)) return { ...base, kind: { type: "suppress" } };
  if (!intent || intent.cancelled) return { ...base, kind: { type: "idle" } };

  switch (intent.type) {
    case "count": {
      const house = intent.targets[0];
      if (!house) return { ...base, kind: { type: "idle" } };
      const others = ctx.visits.filter(v => v.to === house && v.who !== player.id).length;
      return { ...base, kind: { type: "count", house, others } };
    }
    case "rendezvous": return { ...base, kind: { type: "rendezvous", target: intent.targets[0]! } };
    case "watch": {
      const house = intent.targets[0];
      if (!house) return { ...base, kind: { type: "idle" } };
      const visitor = sightedVisitor(player, house, ctx.visits, ctx.scenario.seed, ctx.night);
      return { ...base, kind: { type: "watch", house, visitor } };
    }
    case "protect": {
      const target = intent.targets[0];
      if (!target) return { ...base, kind: { type: "idle" } };
      return { ...base, kind: { type: "protect", target, outcome: ctx.outcomeFor(target) } };
    }
    case "inspect": {
      const target = intent.targets[0];
      if (!target) return { ...base, kind: { type: "idle" } };
      const role = ctx.players.find((p) => p.id === target)?.role ?? "bystander";
      return { ...base, kind: { type: "inspect", target, faction: apparentFactionOfRole(role, target === ctx.killerId) } };
    }
    case "track":
    case "journal": {
      const target = intent.targets[0];
      if (!target) return { ...base, kind: { type: "idle" } };
      const tos = unique(ctx.visits.filter((v) => v.who === target).map((v) => v.to)).sort(ctx.bySeat);
      return intent.type === "journal"
        ? { ...base, kind: { type: "journal", target, tos } }
        : { ...base, kind: { type: "track", target, tos } };
    }
    case "sheriff": {
      const target = intent.targets[0];
      if (!target) return { ...base, kind: { type: "idle" } };
      const role = ctx.players.find((p) => p.id === target)?.role ?? "bystander";
      return { ...base, kind: { type: "sheriff", target, suspicious: apparentSuspiciousOfRole(role, target === ctx.killerId) } };
    }
    case "medium": {
      const target = intent.targets[0];
      if (!target) return { ...base, kind: { type: "medium-none" } };
      const person = ctx.players.find((p) => p.id === target);
      if (!person || ctx.aliveAtStart.has(target)) return { ...base, kind: { type: "medium-fail", target } };
      return { ...base, kind: { type: "medium", target, role: person.role } };
    }
    case "guard": {
      const target = intent.targets[0];
      if (!target) return { ...base, kind: { type: "idle" } };
      return { ...base, kind: { type: "guard", target, intercepted: ctx.intercepted.has(player.id) } };
    }
    case "confirm": {
      const target = intent.targets[0];
      if (!target) return { ...base, kind: { type: "confirm-idle" } };
      const role = ctx.players.find((p) => p.id === target)?.role ?? "bystander";
      return { ...base, kind: { type: "confirm", target, role } };
    }
    case "swap": {
      const [a, b] = intent.targets;
      if (!a || !b) return { ...base, kind: { type: "idle" } };
      return { ...base, kind: { type: "swap", a, b } };
    }
    case "alert": {
      const kills = ctx.attacks
        .filter((a) => a.kind === "veteran" && a.attackerId === player.id && !a.prevented)
        .map((a) => a.victimId);
      return { ...base, kind: { type: "alert", on: true, kills: unique(kills).sort(ctx.bySeat) } };
    }
    case "bounty": {
      const target = player.bountyTarget;
      if (!target) return { ...base, kind: { type: "idle" } };
      const role = ctx.players.find((p) => p.id === target)?.role ?? "bystander";
      return {
        ...base,
        kind: {
          type: "bounty",
          target,
          faction: factionOfRole(role),
          visited: intent.targets.length > 0,
          visitedId: intent.targets[0],
        },
      };
    }
    case "kill": {
      const target = intent.targets[0];
      if (!target) return { ...base, kind: { type: "idle" } };
      return { ...base, kind: { type: "kill", target } };
    }
    case "clean": {
      const target = intent.targets[0];
      if (!target) return { ...base, kind: { type: "idle" } };
      return { ...base, kind: { type: "clean", target, result: ctx.cleans.get(target) ?? "miss" } };
    }
    case "block": {
      const target = intent.targets[0];
      if (!target) return { ...base, kind: { type: "idle" } };
      return { ...base, kind: { type: "block", target, applied: intent.blockApplied } };
    }
    case "consig": {
      const target = intent.targets[0];
      if (!target) return { ...base, kind: { type: "idle" } };
      const role = ctx.players.find((p) => p.id === target)?.role ?? "bystander";
      return { ...base, kind: { type: "consig", target, role } };
    }
    case "disguise": {
      const target = intent.targets[0] ?? player.mimicId;
      if (!target) return { ...base, kind: { type: "idle" } };
      return { ...base, kind: { type: "disguise", target, visited: intent.targets.length > 0 } };
    }
    case "lurk":
      return { ...base, kind: { type: "lurk" } };
    case "idle":
    default:
      if (player.role === "veteran" || player.role === "hunter") return { ...base, kind: { type: "alert", on: false, kills: [] } };
      if (player.role === "scrambler") {
        const target = scramblerTarget(player, ctx.players, ctx.scenario, ctx.night, ctx.aliveAtStart) ?? player.id;
        return { ...base, kind: { type: "scrambler-true", target } };
      }
      return { ...base, kind: { type: "idle" } };
  }
}

function sightedVisitor(player: PlayerState, house: string, visits: NightArchive["visits"], seed: number, night: number) {
  const others = visits.filter((v) => v.to === house && v.who !== player.id);
  const index = Math.floor(nightRandom(seed, night, player.seat, 4)() * others.length);
  return others[index]?.who;
}

function spokenSpeech(
  player: PlayerState,
  truth: SpeechInput,
  scenario: Scenario,
  night: number,
  players: PlayerState[],
  aliveAtStart: Set<string>,
  visits: { who: string; to: string }[],
  outcomeFor: (id: string) => KillOutcome,
  killerId: string | null,
): SpeechInput {
  if (player.role === "scrambler") {
    const scripted = scenario.lies?.[`${player.id}:${night}`];
    const target =
      scripted?.kind.type === "inspect"
        ? scripted.kind.target
        : scramblerTarget(player, players, scenario, night, aliveAtStart);
    if (!target) return { ...truth, kind: { type: "idle" }, formatRole: "inspector" };
    const role = players.find((p) => p.id === target)?.role ?? "bystander";
    return {
      night,
      actorId: player.id,
      formatRole: "inspector",
      kind: { type: "inspect", target, faction: flipFaction(apparentFactionOfRole(role, target === killerId)) },
    };
  }
  if (factionOfRole(player.role) !== "evil") return truth;
  const scripted = scenario.lies?.[`${player.id}:${night}`];
  if (scripted && scripted.formatRole === player.claim) return { night, actorId: player.id, formatRole: scripted.formatRole, kind: scripted.kind };
  return generateLie(player, scenario, night, players, aliveAtStart, visits, outcomeFor, killerId);
}

function generateLie(
  player: PlayerState,
  scenario: Scenario,
  night: number,
  players: PlayerState[],
  aliveAtStart: Set<string>,
  visits: { who: string; to: string }[],
  outcomeFor: (id: string) => KillOutcome,
  killerId: string | null,
): SpeechInput {
  const claim = player.claim;
  const base = { night, actorId: player.id, formatRole: claim };
  const ring = candidatesFor(players, player, aliveAtStart, scenario, night, 1);
  // 伪装身份始终一致，某一条去向或判读可以恰好属实。
  const accurate = !!scenario.dealMode && nightRandom(scenario.seed, night, player.seat, 2)() < 0.25;
  const rotate = (avoid?: string) => pickRotate(ring, night, avoid);

  if (player.role === "consigliere" && claim === "inspector") {
    const real = visits.find((v) => v.who === player.id);
    if (real && night === 1) {
      const role = players.find((p) => p.id === real.to)?.role ?? "bystander";
      return { ...base, kind: { type: "inspect", target: real.to, faction: apparentFactionOfRole(role, real.to === killerId) } };
    }
  }

  if ((claim === "registrar" && night !== 1) || (claim === "pathfinder" && night % 2 !== 0)) return { ...base, kind: { type: "idle" } };
  switch (claim) {
    case "bellkeeper": {
      const house = rotate();
      if (!house) return { ...base, kind: { type: "idle" } };
      const count = visits.filter(v => v.to === house && v.who !== player.id).length;
      const others = accurate ? count : count > 0 ? count - 1 : 1;
      return { ...base, kind: { type: "count", house, others } };
    }
    case "watcher": {
      const house = rotate();
      if (!house) return { ...base, kind: { type: "idle" } };
      const real = sightedVisitor(player, house, visits, scenario.seed, night);
      const decoy = ring.find((p) => p.id !== house)?.id;
      const visitor = accurate ? real : real ? undefined : decoy;
      return { ...base, kind: { type: "watch", house, visitor } };
    }
    case "tracker":
    case "pathfinder":
    case "journalist": {
      const target = rotate();
      if (!target) return { ...base, kind: { type: "idle" } };
      const real = unique(visits.filter((v) => v.who === target).map((v) => v.to));
      const decoy = ring.find((p) => p.id !== target && !real.includes(p.id))?.id;
      const tos = accurate ? real : real.length === 0 ? (decoy ? [decoy] : []) : [];
      return claim === "journalist"
        ? { ...base, kind: { type: "journal", target, tos } }
        : { ...base, kind: { type: "track", target, tos } };
    }
    case "inspector": {
      let target = rotate();
      const better = ring.find((p) => apparentFactionOfRole(p.role) !== "neutral");
      if (!scenario.dealMode && target && apparentFactionOfRole(players.find((p) => p.id === target)?.role ?? "bystander") === "neutral" && better) {
        target = better.id;
      }
      if (!target) return { ...base, kind: { type: "idle" } };
      const role = players.find((p) => p.id === target)?.role ?? "bystander";
      const faction = apparentFactionOfRole(role, target === killerId);
      return { ...base, kind: { type: "inspect", target, faction: accurate ? faction : flipFaction(faction) } };
    }
    case "sheriff": {
      const target = rotate();
      if (!target) return { ...base, kind: { type: "idle" } };
      const role = players.find((p) => p.id === target)?.role ?? "bystander";
      const suspicious = apparentSuspiciousOfRole(role, target === killerId);
      return { ...base, kind: { type: "sheriff", target, suspicious: accurate ? suspicious : !suspicious } };
    }
    case "doctor": {
      let target = rotate(player.lastProtect);
      const deadNow = new Set(
        players.filter((p) => aliveAtStart.has(p.id) && outcomeFor(p.id) === "died").map((p) => p.id),
      );
      if (target && deadNow.has(target)) {
        const other = ring.find((p) => !deadNow.has(p.id) && p.id !== player.lastProtect);
        if (other) target = other.id;
      }
      if (!target) return { ...base, kind: { type: "idle" } };
      const real = outcomeFor(target);
      const outcome: KillOutcome = accurate ? real : real === "none" ? "stopped" : "none";
      return { ...base, kind: { type: "protect", target, outcome } };
    }
    case "medium": {
      const dead = players.filter((p) => !aliveAtStart.has(p.id)).sort((a, b) => a.seat - b.seat);
      const pick = scenario.dealMode ? shuffle(nightRandom(scenario.seed, night, player.seat, 1), dead)[0] : dead[0];
      if (!pick) return { ...base, kind: { type: "medium-none" } };
      const wrong = scenario.players.map((p) => p.role).find((r) => r !== pick.role) ?? "bystander";
      return { ...base, kind: { type: "medium", target: pick.id, role: accurate ? pick.role : wrong } };
    }
    case "registrar":
    case "confirmer": {
      if (claim === "confirmer" && (night < 2 || (scenario.dealMode && night > 2))) return { ...base, kind: { type: "confirm-idle" } };
      const target = rotate();
      if (!target) return { ...base, kind: { type: "confirm-idle" } };
      const real = players.find((p) => p.id === target)?.role ?? "bystander";
      const wrong = scenario.players.map((p) => p.role).find((r) => r !== real) ?? "bystander";
      return { ...base, kind: { type: "confirm", target, role: accurate ? real : wrong } };
    }
    case "bodyguard": {
      const target = rotate(player.lastGuard);
      if (!target) return { ...base, kind: { type: "idle" } };
      return { ...base, kind: { type: "guard", target, intercepted: false } };
    }
    case "swapper": {
      if (ring.length < 2) return { ...base, kind: { type: "idle" } };
      const a = ring[(night - 1) % ring.length]!;
      const b = ring[night % ring.length]!;
      return { ...base, kind: { type: "swap", a: a.id, b: b.id === a.id ? ring[0]!.id : b.id } };
    }
    case "bounty": {
      const target = rotate();
      if (!target) return { ...base, kind: { type: "idle" } };
      const role = players.find((p) => p.id === target)?.role ?? "bystander";
      return {
        ...base,
        kind: { type: "bounty", target, faction: flipFaction(factionOfRole(role)), visited: night === 1 },
      };
    }
    case "hunter":
      return { ...base, kind: { type: "alert", on: night % 2 === 0, kills: [] } };
    case "veteran":
      return { ...base, kind: { type: "alert", on: false, kills: [] } };
    default:
      return { ...base, kind: { type: "idle" } };
  }
}

function intentForKiller(
  killer: PlayerState,
  players: PlayerState[],
  scenario: Scenario,
  night: number,
  alive: Set<string>,
  suppressed: boolean,
): Intent {
  if (suppressed) return { actorId: killer.id, seat: killer.seat, type: "idle", targets: [], cancelled: false };
  const script = scenario.scripts?.[`${killer.id}:${night}`];
  if (script?.type === "idle" || (script?.type === "kill" && script.targets?.[0] && alive.has(script.targets[0]))) return { actorId: killer.id, seat: killer.seat, type: script.type, targets: script.targets ?? [], cancelled: false };
  const target = scenario.dealMode
    ? candidatesFor(players, killer, alive, scenario, night).find((p) => p.faction !== "evil")?.id
    : pickVictim(players, alive, killer.id);
  if (!target) return { actorId: killer.id, seat: killer.seat, type: "idle", targets: [], cancelled: false };
  return { actorId: killer.id, seat: killer.seat, type: "kill", targets: [target], cancelled: false };
}

function intentForRole(
  player: PlayerState,
  players: PlayerState[],
  scenario: Scenario,
  night: number,
  alive: Set<string>,
  killerIntent: Intent | null,
): Intent {
  const script = scenario.scripts?.[`${player.id}:${night}`];
  const ring = candidatesFor(players, player, alive, scenario, night);
  if (player.role === "hunter" || player.role === "registrar" || player.role === "pathfinder") {
    const intent: Intent = { actorId: player.id, seat: player.seat, type: "idle", targets: [], cancelled: false };
    if (player.role === "hunter") return { ...intent, type: night % 2 === 0 ? "alert" : "idle" };
    const active = player.role === "registrar" ? night === 1 : night % 2 === 0;
    if (!active) return intent;
    const type = player.role === "registrar" ? "confirm" : "track";
    const candidates = ring;
    const chosen = script?.type === type && candidates.find((p) => p.id === script.targets?.[0]);
    const target = chosen ? chosen.id : pickRotate(candidates, night);
    return { ...intent, type, targets: target ? [target] : [] };
  }
  if (script && (script.targets ?? []).every((id) => script.type === "medium" ? !alive.has(id) : alive.has(id)) && (!staysHome(player.role) || script.type === "idle" || (player.role === "veteran" && script.type === "alert"))) {
    const targets = player.role === "disguiser" ? (script.targets ?? []).filter((id) => players.find((person) => person.id === id)?.role !== "bystander") : script.targets ?? [];
    return { actorId: player.id, seat: player.seat, type: script.type, targets, cancelled: false };
  }
  const one = (type: IntentType, target?: string): Intent => ({
    actorId: player.id,
    seat: player.seat,
    type,
    targets: target ? [target] : [],
    cancelled: false,
  });

  switch (player.role) {
    case "bellkeeper": return one("count", pickRotate(ring, night));
    case "roundsman": return one(night % 2 ? "watch" : "track", pickRotate(ring, night));
    case "lookout": return killerIntent?.type === "kill" ? one("rendezvous", killerIntent.targets[0]) : one("idle");
    case "watcher":
    case "inspector":
    case "tracker":
    case "sheriff":
    case "journalist":
      return one(roleIntent(player.role), pickRotate(ring, night));
    case "doctor":
      return one("protect", pickRotate(ring, night, player.lastProtect));
    case "bodyguard":
      return one("guard", pickRotate(ring, night, player.lastGuard));
    case "medium": {
      const deadPlayers = players.filter((p) => !alive.has(p.id));
      const dead = scenario.dealMode ? shuffle(nightRandom(scenario.seed, night, player.seat), deadPlayers)[0] : deadPlayers[0];
      return one("medium", dead?.id);
    }
    case "confirmer":
      if (player.confirmerUsed || night < 2) return one("confirm");
      return one("confirm", pickRotate(ring, night));
    case "swapper": {
      if (ring.length < 2) return one("idle");
      const a = ring[(night - 1) % ring.length]!;
      const b = ring[night % ring.length]!;
      const second = b.id === a.id ? ring.find((p) => p.id !== a.id) : b;
      if (!second) return one("idle");
      return { actorId: player.id, seat: player.seat, type: "swap", targets: [a.id, second.id], cancelled: false };
    }
    case "veteran":
      if (player.veteranCharges > 0 && night % 2 === 1) return one("alert");
      return one("idle");
    case "bounty":
      return player.bountyTarget && night === 1 ? one("bounty", player.bountyTarget) : one("bounty");
    case "disguiser":
      return player.mimicId && night === 1 ? one("disguise", player.mimicId) : one("disguise");
    case "janitor": {
      if (scenario.dealMode) return one("clean", ring[0]?.id);
      const copied = killerIntent?.type === "kill" ? killerIntent.targets[0] : pickRotate(ring, night);
      return one("clean", copied);
    }
    case "consort":
      return one("block", scenario.dealMode ? ring[0]?.id : pickBlock(players, alive, player.id));
    case "consigliere": {
      if (scenario.dealMode) return one("consig", ring[0]?.id);
      const town = players.filter((p) => alive.has(p.id) && p.faction === "town").sort((a, b) => a.seat - b.seat)[0];
      return one("consig", town?.id ?? pickRotate(ring, night));
    }
    case "mafioso":
      return one("lurk");
    case "scrambler":
    case "bystander":
    case "scapegoat":
    case "godfather":
    default:
      return one("idle");
  }
}

export function reissueDisguise(person: PlayerState, scenario: Scenario, players: PlayerState[], archives: NightArchive[]): Statement[] {
  const nameOf = (id: string) => {
    const seat = players.find((player) => player.id === id)?.seat;
    return seat === undefined ? id : `${seat}号`;
  };
  return archives.filter((archive) => archive.aliveAtStart.includes(person.id)).map((archive) => {
    const { night, aliveAtStart, visits, killerId, deaths } = archive;
    const scripted = scenario.lies?.[`${person.id}:${night}`];
    if (scripted?.formatRole === person.claim) return speak({ ...scripted, night, actorId: person.id }, nameOf);
    const outcomeFor = (id: string) => deaths.some((death) => death.id === id && (death.cause === "night-kill" || death.cause === "bodyguard")) ? "died" : "none";
    return speak(generateLie(person, scenario, night, players, new Set(aliveAtStart), visits, outcomeFor, killerId ?? null), nameOf);
  });
}

function roleIntent(role: RoleId): IntentType {
  if (role === "watcher") return "watch";
  if (role === "inspector") return "inspect";
  if (role === "tracker") return "track";
  if (role === "sheriff") return "sheriff";
  if (role === "journalist") return "journal";
  return "idle";
}

function livingRing(players: PlayerState[], selfId: string, alive: Set<string>): PlayerState[] {
  const ordered = players.filter((p) => alive.has(p.id)).sort((a, b) => a.seat - b.seat);
  const idx = ordered.findIndex((p) => p.id === selfId);
  if (idx < 0) return [];
  const ring: PlayerState[] = [];
  for (let i = 1; i < ordered.length; i++) ring.push(ordered[(idx + i) % ordered.length]!);
  return ring;
}

function candidatesFor(players: PlayerState[], actor: PlayerState, alive: Set<string>, scenario: Scenario, night: number, stream = 0) {
  const ring = livingRing(players, actor.id, alive);
  return scenario.dealMode ? shuffle(nightRandom(scenario.seed, night, actor.seat, stream), ring) : ring;
}

function pickRotate(ring: PlayerState[], night: number, avoid?: string): string | undefined {
  if (ring.length === 0) return undefined;
  if (ring.length === 1 && ring[0]?.id === avoid) return undefined;
  let index = (night - 1) % ring.length;
  if (avoid && ring[index]?.id === avoid && ring.length > 1) index = (index + 1) % ring.length;
  return ring[index]?.id;
}

function pickVictim(players: PlayerState[], alive: Set<string>, selfId: string): string | undefined {
  const living = players.filter((p) => alive.has(p.id) && p.id !== selfId).sort((a, b) => a.seat - b.seat);
  return living.find((p) => p.faction === "town")?.id ?? living.find((p) => p.faction === "neutral")?.id;
}

function pickBlock(players: PlayerState[], alive: Set<string>, selfId: string): string | undefined {
  const living = players.filter((p) => alive.has(p.id) && p.id !== selfId && p.faction !== "evil").sort((a, b) => a.seat - b.seat);
  return living.find((p) => INFO_ROLES.has(p.role))?.id ?? living.find((p) => p.faction === "town")?.id ?? living[0]?.id;
}

function scramblerTarget(
  player: PlayerState,
  players: PlayerState[],
  scenario: Scenario | undefined,
  night: number,
  alive: Set<string>,
): string | undefined {
  if (scenario) {
    const scripted = scenario.lies?.[`${player.id}:${night}`];
    if (scripted?.kind.type === "inspect") return scripted.kind.target;
  }
  return pickRotate(scenario ? candidatesFor(players, player, alive, scenario, night, 3) : livingRing(players, player.id, alive), night);
}

function seatOf(players: PlayerState[], id: string): number {
  return players.find((p) => p.id === id)?.seat ?? 0;
}

function unique(ids: string[]): string[] {
  return [...new Set(ids)];
}

export function lieBody(input: SpeechInput): LieBody {
  return { formatRole: input.formatRole, kind: input.kind };
}
