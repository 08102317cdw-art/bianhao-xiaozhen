import { factionOfRole, roleName } from "./roles.ts";
import type { Faction, PlayerState, RoleId } from "./types.ts";

export interface SeatFace {
  faction: Faction | "unknown";
  role: RoleId | "unknown";
  label: string;
}

const unknownFace: SeatFace = { faction: "unknown", role: "unknown", label: "?" };

function trueFace(person: PlayerState): SeatFace {
  return { faction: person.faction, role: person.role, label: roleName(person.role) };
}

/**
 * What a seat card is allowed to show.
 * Any death publishes the true role, including a seat nobody asked.
 * A cleaner wipe is the exception: the card goes blank and must not keep the claim
 * or any testimony. Living seats stay unknown until someone asks.
 */
/** Prefer the latest dead seat whose true role is public, so the center is not left on an unasked living seat. */
export function focusAfterDeaths(players: PlayerState[]): string {
  const known = players.filter((person) => !person.alive && shownIdentity(person).role !== "unknown");
  const newest = [...known].sort((a, b) => deathOrder(a) - deathOrder(b) || a.seat - b.seat).at(-1);
  return newest?.id ?? players.find((person) => person.alive)?.id ?? players[0]?.id ?? "";
}

function deathOrder(person: PlayerState): number {
  const death = person.died;
  if (!death) return 0;
  return death.night == null ? death.day * 2 + 1 : death.night * 2;
}

export function shownIdentity(person: PlayerState, review = false): SeatFace {
  if (review) return trueFace(person);
  if (!person.alive) {
    const wiped = person.died?.cleaned === true && !person.revealed;
    return wiped ? unknownFace : trueFace(person);
  }
  if (person.revealed) return trueFace(person);
  if (person.testimonyNight > 0) {
    return { faction: factionOfRole(person.claim), role: person.claim, label: roleName(person.claim) };
  }
  return unknownFace;
}
