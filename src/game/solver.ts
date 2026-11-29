import { findConflicts, ironFacts } from "./conflicts.ts";
import {
  apparentFactionOfRole,
  apparentSuspiciousOfRole,
  factionOfRole,
  flipFaction,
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
  const open = players.filter((p) => !fixed.has(p.id)).map((p) => p.id);
  const found: Solution[] = [];
  const seen = new Set<string>();
  for (const perm of permutations(pool)) {
    const assignment = new Map(fixed);
    open.forEach((id, index) => assignment.set(id, perm[index]!));
    if (rejectionReason(state, assignment)) continue;
    const evils = players
      .filter((p) => factionOfRole(assignment.get(p.id)!) === "evil")
      .map((p) => p.id)
      .sort();
    const key = evils.join(",");
    if (seen.has(key)) continue;
    seen.add(key);
    const record: Record<string, RoleId> = {};
    for (const [id, role] of assignment) record[id] = role;
    found.push({ evils, assignment: record });
  }
  return found;
}

export function rejectionReason(state: GameState, assignment: Map<string, RoleId>): string | null {
  for (const player of state.players) {
    const role = assignment.get(player.id);
    if (!role) return "身份没有分完";
    if (player.revealed && role !== player.role) return `${player.name}已证实，不能改派`;
    if (player.testimonyNight <= 0) continue;
    if (role === "scrambler") {
      if (player.claim !== "inspector") return `${player.name}若是搅局人，必须自称里探`;
      const reason = scramblerMatches(state, player.id, assignment);
      if (reason) return reason;
      continue;
    }
    if (factionOfRole(role) !== "evil" && player.claim !== role) {
      return `${player.name}若是${role}，自称应当一致`;
    }
  }

  const bundles: Bundle[] = [
    { id: "iron", title: "铁证", trusted: true, facts: ironFacts(state) },
    { id: "hyp", title: "假设", trusted: true, facts: hypothesisFacts(state, assignment) },
  ];
  for (const player of state.players) {
    const role = assignment.get(player.id)!;
    if (player.revealed) {
      bundles.push({
        id: `truth:${player.id}`,
        title: `${player.name}的实录`,
        trusted: true,
        facts: (state.truth[player.id] ?? []).flatMap((s) => s.facts),
      });
    }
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
  const conflicts = findConflicts(bundles, nameOf);
  return conflicts[0]?.reason ?? null;
}

function scramblerMatches(state: GameState, id: string, assignment: Map<string, RoleId>): string | null {
  const facts = (state.spoken[id] ?? []).filter((s) => s.night <= state.nightsResolved).flatMap((s) => s.facts);
  const reads = facts.filter((f) => f.k === "appFaction");
  if (reads.length === 0) return "搅局人没有给出判读";
  for (const fact of reads) {
    if (fact.k !== "appFaction") continue;
    const role = assignment.get(fact.who);
    if (!role) return "搅局人的目标没有身份";
    if (fact.faction !== flipFaction(apparentFactionOfRole(role))) return "搅局人的对调结果不合";
  }
  return null;
}

function hypothesisFacts(state: GameState, assignment: Map<string, RoleId>): Fact[] {
  const facts: Fact[] = [];
  for (const player of state.players) {
    const role = assignment.get(player.id)!;
    facts.push({ k: "role", who: player.id, role });
    facts.push({ k: "trueFaction", who: player.id, faction: factionOfRole(role) });
    facts.push({ k: "appFaction", who: player.id, faction: apparentFactionOfRole(role) });
    facts.push({ k: "appSus", who: player.id, suspicious: apparentSuspiciousOfRole(role) });
    if (role === "scrambler") {
      for (const archive of state.archives) {
        facts.push({ k: "visits", night: archive.night, who: player.id, tos: [] });
      }
    }
  }
  for (const archive of state.archives) {
    const alive = new Set(archive.aliveAtStart);
    const killer = actingKiller(state, assignment, alive);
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
      if (death.cause === "veteran" && death.hostId) {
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
      const consort = [...assignment.entries()].find(([id, role]) => role === "consort" && alive.has(id))?.[0];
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
    if (player.testimonyNight < night && !player.revealed) continue;
    const facts = player.revealed
      ? (state.truth[player.id] ?? []).flatMap((s) => s.facts)
      : (state.spoken[player.id] ?? []).filter((s) => s.night <= player.testimonyNight).flatMap((s) => s.facts);
    if (facts.some((f) => f.k === "controlled" && f.night === night && f.who === player.id && f.value)) found.push(player.id);
  }
  return found;
}

function actingKiller(state: GameState, assignment: Map<string, RoleId>, alive: Set<string>): string | null {
  const evils = state.players
    .filter((p) => alive.has(p.id) && factionOfRole(assignment.get(p.id)!) === "evil")
    .sort((a, b) => a.seat - b.seat);
  return evils.find((p) => assignment.get(p.id) === "godfather")?.id ?? evils[0]?.id ?? null;
}

function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items];
  const out: T[][] = [];
  for (let i = 0; i < items.length; i++) {
    const rest = [...items.slice(0, i), ...items.slice(i + 1)];
    for (const perm of permutations(rest)) out.push([items[i]!, ...perm]);
  }
  return out;
}
