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
