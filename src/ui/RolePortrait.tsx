import type { RoleId } from "../game/types.ts";
import "./role-portrait.css";

// The atlas contains six columns and five rows of 229 px square paintings.
const frames: Record<RoleId | "unknown", number> = {
  watcher: 0, doctor: 1, inspector: 2, tracker: 3, sheriff: 4, medium: 5,
  bodyguard: 6, confirmer: 7, swapper: 8, journalist: 9, bystander: 10, bellkeeper: 11,
  registrar: 12, pathfinder: 13, veteran: 14, hunter: 15, bounty: 16, scrambler: 17,
  scapegoat: 18, roundsman: 19, godfather: 20, mafioso: 21, janitor: 22, consigliere: 23,
  consort: 24, disguiser: 25, lookout: 26, unknown: 27,
};

export function RolePortrait({ role }: { role: RoleId | "unknown" }) {
  const frame = frames[role];
  const x = (frame % 6) * 20;
  const y = Math.floor(frame / 6) * 25;
  return <span className="role-portrait" aria-hidden="true" style={{ backgroundPosition: `${x}% ${y}%` }} />;
}
