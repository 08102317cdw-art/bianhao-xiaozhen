import type { PlayerState, RoleId, Scenario } from "./types.ts";

export function memberRole(role: RoleId): RoleId {
  return role === "godfather" ? "mafioso" : role;
}

export function normalizeKillerScenario(scenario: Scenario): Scenario {
  const oldOwner = scenario.players.find((person) => person.role === "godfather");
  if (!oldOwner) return scenario;
  return {
    ...scenario,
    initialKillerId: scenario.initialKillerId ?? oldOwner.id,
    players: scenario.players.map((person) => ({
      ...person, role: memberRole(person.role), claim: person.claim && memberRole(person.claim),
    })),
  };
}

export function selectKiller(players: PlayerState[], scenario: Scenario, night: number, previous?: string | null): string | null {
  const members = players.filter((person) => person.alive && person.faction === "evil").sort((a, b) => a.seat - b.seat);
  if (previous && members.some((person) => person.id === previous)) return previous;
  if (night === 1 && scenario.initialKillerId && members.some((person) => person.id === scenario.initialKillerId)) return scenario.initialKillerId;
  const regulars = members.filter((person) => memberRole(person.role) === "mafioso");
  const candidates = night > 1 && regulars.length ? regulars : members;
  if (!candidates.length) return null;
  // A saved game and a replay of the same seed must choose the same successor.
  let hash = Math.imul((scenario.seed | 0) ^ night, 0x45d9f3b);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  return candidates[(hash >>> 0) % candidates.length]!.id;
}
