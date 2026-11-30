import { findConflicts, ironFacts } from "./conflicts.ts";
import {
  apparentFactionOfRole,
  apparentSuspiciousOfRole,
  factionOfRole,
  flipFaction,
  staysHome,
} from "./roles.ts";
import type { Bundle, Fact, GameState, RoleId } from "./types.ts";

export interface Solution {
  evils: string[];
  assignment: Record<string, RoleId>;
}

export function solveEvils(state: GameState): Solution[] {
  const players = [...state.players].sort((a, b) => a.seat - b.seat);
  const fixed = new Map<string, RoleId>();
  for (const player of players) {
    if (player.revealed) fixed.set(player.id, player.role);
  }
  const pool: RoleId[] = state.scenario.players.map((p) => p.role);
  for (const role of fixed.values()) {
    const index = pool.indexOf(role);
    if (index < 0) return [];
    pool.splice(index, 1);
  }
  const quantities = new Map<RoleId, number>();
  for (const role of pool) quantities.set(role, (quantities.get(role) ?? 0) + 1);
  const candidates = players.filter((p) => !fixed.has(p.id)).map((person) => ({
    id: person.id,
    roles: [...quantities.keys()].filter((role) => {
      if (!person.testimonyNight) return true;
      if (person.claim === "bystander") return role === "bystander";
      if (role === "scrambler") return person.claim === "inspector";
      return role === person.claim || factionOfRole(role) === "evil";
    }),
  })).sort((a, b) => a.roles.length - b.roles.length);
  const assignment = new Map(fixed);
  const found: Solution[] = [];
  const seen = new Set<string>();
  function visit(index: number) {
    const seat = candidates[index];
    if (seat) {
      for (const role of seat.roles) {
        const left = quantities.get(role)!;
        if (!left) continue;
        quantities.set(role, left - 1);
        assignment.set(seat.id, role);
        visit(index + 1);
        assignment.delete(seat.id);
        quantities.set(role, left);
      }
      return;
    }
    const evils = players.filter((p) => factionOfRole(assignment.get(p.id)!) === "evil").map((p) => p.id).sort();
    const key = evils.join(",");
    if (seen.has(key) || rejectionReason(state, assignment)) return;
    seen.add(key);
    found.push({ evils, assignment: Object.fromEntries(assignment) });
  }
  visit(0);
  return found;
}

export function rejectionReason(state: GameState, assignment: Map<string, RoleId>): string | null {
  for (const player of state.players) {
    const role = assignment.get(player.id);
    if (!role) return "身份没有分完";
    if (player.revealed && role !== player.role) return `${player.name}已证实，不能改派`;
    if (player.testimonyNight <= 0) continue;
    if (player.claim === "bystander" && role !== "bystander") return `${player.name}已揭示为荣誉镇民`;
    if (role === "scrambler") {
      if (player.claim !== "inspector") return `${player.name}若是搅局人，必须自称里探`;
      continue;
    }
    if (factionOfRole(role) !== "evil" && player.claim !== role) {
      return `${player.name}若是${role}，自称应当一致`;
    }
  }

  const bundles: Bundle[] = [
    { id: "iron", title: "铁证", trusted: true, facts: ironFacts(state) },
  ];
  for (const player of state.players) {
    const role = assignment.get(player.id)!;
    if (player.testimonyNight > 0 && role !== "scrambler" && factionOfRole(role) !== "evil") {
      bundles.push({
        id: `spoken:${player.id}`,
        title: `${player.name}的口供`,
        trusted: false,
        facts: (state.spoken[player.id] ?? [])
          .filter((s) => s.night <= player.testimonyNight)
          .flatMap((s) => s.facts),
      });
    }
  }
  const nameOf = (id: string) => state.players.find((p) => p.id === id)?.name ?? id;
  let reason = "没有符合线索的夜袭职责继承路径";
  for (const killers of killerPaths(state, assignment)) {
    const wrongScrambler = state.players.some((person) => person.testimonyNight > 0
      && assignment.get(person.id) === "scrambler" && scramblerMatches(state, person.id, assignment, killers));
    if (wrongScrambler) continue;
    const conflicts = findConflicts([...bundles, { id: "hyp", title: "假设", trusted: true, facts: hypothesisFacts(state, assignment, killers) }], nameOf);
    if (!conflicts.length) return null;
    reason = conflicts[0]!.reason;
  }
  return reason;
}

type Killers = Map<number, string | null>;

function scramblerMatches(state: GameState, id: string, assignment: Map<string, RoleId>, killers: Killers): string | null {
  const through = state.players.find((person) => person.id === id)?.testimonyNight ?? 0;
  const facts = (state.spoken[id] ?? []).filter((s) => s.night <= through).flatMap((s) => s.facts);
  const reads = facts.filter((f) => f.k === "appFaction");
  if (reads.length === 0) return "搅局人没有给出判读";
  for (const fact of reads) {
    if (fact.k !== "appFaction") continue;
    const role = assignment.get(fact.who);
    if (!role) return "搅局人的目标没有身份";
    if (fact.faction !== flipFaction(apparentFactionOfRole(role, killers.get(fact.night ?? 1) === fact.who))) return "搅局人的对调结果不合";
  }
  return null;
}

function hypothesisFacts(state: GameState, assignment: Map<string, RoleId>, killers: Killers): Fact[] {
  const facts: Fact[] = [];
  for (const player of state.players) {
    const role = assignment.get(player.id)!;
    facts.push({ k: "role", who: player.id, role });
    facts.push({ k: "trueFaction", who: player.id, faction: factionOfRole(role) });
    for (const archive of state.archives) {
      const leads = killers.get(archive.night) === player.id;
      facts.push({ k: "appFaction", night: archive.night, who: player.id, faction: apparentFactionOfRole(role, leads) });
      facts.push({ k: "appSus", night: archive.night, who: player.id, suspicious: apparentSuspiciousOfRole(role, leads) });
      if (staysHome(role, leads) || (!leads && ((role === "registrar" && archive.night !== 1) || (role === "pathfinder" && archive.night % 2 !== 0)))) {
        facts.push({ k: "visits", night: archive.night, who: player.id, tos: [] });
      }
    }
  }
  for (const archive of state.archives) {
    const alive = new Set(archive.aliveAtStart);
    const killer = killers.get(archive.night);
    for (const death of state.deaths) {
      if (death.night !== archive.night) continue;
      if ((death.cause === "night-kill" || death.cause === "bodyguard") && killer) {
        if (killer === death.playerId) {
          facts.push({ k: "visits", night: archive.night, who: killer, tos: ["__impossible__"] });
          facts.push({ k: "visits", night: archive.night, who: killer, tos: [] });
        }
        else {
          const destination = death.cause === "bodyguard" ? death.guardedId ?? death.playerId : death.playerId;
          facts.push({ k: "visits", night: archive.night, who: killer, tos: [destination] });
        }
      }
      if ((death.cause === "hunter" || death.cause === "veteran") && death.hostId) {
        facts.push({ k: "visits", night: archive.night, who: death.playerId, tos: [death.hostId] });
      }
      if (death.cleaned) {
        const janitor = [...assignment.entries()].find(([id, role]) => role === "janitor" && alive.has(id))?.[0];
        if (!janitor || janitor === killer || janitor === death.playerId) {
          facts.push({ k: "visits", night: archive.night, who: death.playerId, tos: ["__no_janitor__"] });
          facts.push({ k: "visits", night: archive.night, who: death.playerId, tos: [] });
        } else {
          facts.push({ k: "visits", night: archive.night, who: janitor, tos: [death.playerId] });
        }
      }
    }
    const blocked = blockedSpeakers(state, assignment, archive.night);
    if (blocked.length > 1) {
      facts.push({ k: "visits", night: archive.night, who: blocked[0]!, tos: ["__two_blocks__"] });
      facts.push({ k: "visits", night: archive.night, who: blocked[0]!, tos: [] });
    } else if (blocked.length === 1) {
      const consort = [...assignment.entries()].find(([id, role]) => role === "consort" && alive.has(id) && id !== killer)?.[0];
      if (!consort) {
        facts.push({ k: "controlled", night: archive.night, who: blocked[0]!, value: false });
      } else {
        facts.push({ k: "visits", night: archive.night, who: consort, tos: [blocked[0]!] });
      }
    }
  }
  return facts;
}

function blockedSpeakers(state: GameState, assignment: Map<string, RoleId>, night: number): string[] {
  const found: string[] = [];
  for (const player of state.players) {
    const role = assignment.get(player.id);
    if (!role || role === "scrambler" || factionOfRole(role) === "evil") continue;
    if (player.testimonyNight < night) continue;
    const facts = (state.spoken[player.id] ?? []).filter((s) => s.night <= player.testimonyNight).flatMap((s) => s.facts);
    if (facts.some((f) => f.k === "controlled" && f.night === night && f.who === player.id && f.value)) found.push(player.id);
  }
  return found;
}

function* killerPaths(state: GameState, assignment: Map<string, RoleId>, index = 0, previous: string | null = null, path: Killers = new Map()): Generator<Killers> {
  const archive = state.archives[index];
  if (!archive) {
    yield new Map(path);
    return;
  }
  const evils = archive.aliveAtStart.filter((id) => factionOfRole(assignment.get(id)!) === "evil");
  const regular = evils.filter((id) => assignment.get(id) === "mafioso");
  const candidates = previous && evils.includes(previous) ? [previous]
    : index > 0 && regular.length ? regular : evils;
  for (const candidate of candidates.length ? candidates : [null]) {
    path.set(archive.night, candidate);
    yield* killerPaths(state, assignment, index + 1, candidate, path);
  }
  path.delete(archive.night);
}
