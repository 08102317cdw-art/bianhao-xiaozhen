import type { ReactNode } from "react";
import { factionLabel } from "../game/roles.ts";
import type { Faction, RoleId } from "../game/types.ts";
import { InkDrawing } from "./SketchArt.tsx";
import { RolePortrait } from "./RolePortrait.tsx";
import "./glyphs.css";

const GLYPHS: Record<RoleId | "unknown", ReactNode> = {
  bellkeeper: <><path className="ink-wash" d="M14 43h36l-5-7v-9a13 13 0 0 0-26 0v9z"/><path d="M13 43h38l-6-8v-8a13 13 0 0 0-26 0v8zM28 47q4 8 9 0M32 10v5"/></>,
  roundsman: <><circle cx="32" cy="32" r="19"/><path d="M32 17v16l10 4M25 8h14"/><path className="ink-mark" d="m12 49 6-5m29 2 5 4"/></>,
  lookout: <><path d="M10 49h44M17 48V19l19-6v35m4-27 7 3v23M27 31v4"/><path className="ink-mark" d="M36 9h13l5 6H38z"/></>,
  hunter: <>
    <path className="ink-wash" d="m13 31 18-16 19 17-5-1v18H18V31z" />
    <path d="m10 32 21-19 22 20m-36-4v20h28V29m-21 20V36h12v13" />
    <path className="ink-mark" d="M46 9q-6 11 7 13-8 5-13-2-3-7 6-11z" />
  </>,
  registrar: <>
    <path className="ink-wash" d="m16 14 30-1 2 39-32 1z" />
    <path d="m16 14 30-1 2 39-32 1zM21 11v7m8-8v7m8-7v7m-16 9 17-1m-17 8h9m-9 7h7" />
    <path className="ink-mark" d="m34 38 4 4 10-12" />
  </>,
  pathfinder: <>
    <circle className="ink-wash" cx="32" cy="34" r="18" /><circle cx="32" cy="34" r="18" />
    <path d="M29 16v-4q3-6 7 0v4m-4 3v3m15 12h-4m-11 15v-4m-15-11h4" />
    <path className="ink-mark" d="m40 24-5 13-11 6 5-13z" />
  </>,
  inspector: <>
    <path className="ink-wash" d="M11 19h38v25H28l-9 8v-8h-8z" />
    <path d="M15 19h34a4 4 0 0 1 4 4v17a4 4 0 0 1-4 4H29L19 52v-8h-4a4 4 0 0 1-4-4V23a4 4 0 0 1 4-4z" />
    <path className="ink-mark" d="M23 30h18m-18 6h11" />
  </>,
  doctor: <>
    <circle className="ink-wash" cx="32" cy="32" r="18" />
    <circle cx="32" cy="32" r="18" />
    <path className="ink-mark" d="M29 22h6v7h7v6h-7v7h-6v-7h-7v-6h7z" />
  </>,
  watcher: <>
    <path d="M7 32c8-10 17-14 25-14s17 4 25 14c-8 10-17 14-25 14S15 42 7 32z" />
    <circle className="ink-wash" cx="32" cy="32" r="9" />
    <circle cx="32" cy="32" r="9" />
    <path className="ink-mark" d="m32 27 4 5-4 5-4-5z" />
  </>,
  tracker: <>
    <path d="M16 46c5-13 8-22 17-22s8 14 15 14c3 0 6-2 8-5" />
    <path d="m48 33 8 0-2 8" />
    <circle className="ink-wash" cx="15" cy="49" r="4" />
    <circle className="ink-mark" cx="15" cy="49" r="4" />
    <path className="ink-mark" d="M29 16h4m-13 4 3-2" />
  </>,
  sheriff: <>
    <path className="ink-wash" d="M32 10l6.5 13 14 2-10 10 2.5 14L32 42l-13 7 2.5-14-10-10 14-2z" />
    <path d="M32 10l6.5 13 14 2-10 10 2.5 14L32 42l-13 7 2.5-14-10-10 14-2z" />
    <circle className="ink-mark" cx="32" cy="32" r="5" />
  </>,
  medium: <>
    <path className="ink-wash" d="m15 27 34-1-1 24-34-1z" />
    <path d="m15 27 34-1-1 24-34-1zm5-1 17-17m2 24h4m-4 6h4" />
    <path className="ink-mark" d="m19 39 3 0 3-6 3 11 3-7h4M39 14q5-1 7 3m-6 1q2 0 3 2" />
  </>,
  bodyguard: <>
    <path className="ink-wash" d="m18 14 8-3 6 11 6-11 9 3 1 11 5 7-1 20-40-1V32l5-7z" />
    <path d="m18 14 8-3 6 11 6-11 9 3 1 11 5 7-1 20-40-1V32l5-7zm14 8v29" />
    <path className="ink-mark" d="m17 35 10 1m10 0 11-1m-31 8 10 1m10 0 11-1" />
  </>,
  confirmer: <>
    <circle className="ink-wash" cx="28" cy="27" r="14" />
    <circle cx="28" cy="27" r="14" />
    <path d="m38 38 13 13" />
    <path className="ink-mark" d="m22 27 4 4 8-8" />
  </>,
  swapper: <>
    <rect className="ink-wash" x="8" y="16" width="17" height="14" rx="3" />
    <rect x="8" y="16" width="17" height="14" rx="3" />
    <rect x="39" y="34" width="17" height="14" rx="3" />
    <path className="ink-mark" d="M30 23h18l-5-5m5 5-5 5M34 41H16l5-5m-5 5 5 5" />
  </>,
  journalist: <>
    <path className="ink-wash" d="M17 13h22l11 11v26H17z" />
    <path d="M17 13h22l11 11v26H17zM39 13v11h11" />
    <path className="ink-mark" d="M24 30h18m-18 6h18m-18 6h12" />
  </>,
  bystander: <>
    <path className="ink-wash" d="m15 20 11-7 22 1v36H15z" />
    <path d="m15 20 11-7 22 1v36H15zm11-7-1 37m7 0V39h8v11m-22 0-5 3h39" />
    <path className="ink-mark" d="M30 22h13m-13 9h13m-10-8v3m7-3v3m-7 6v3m7-3v3" />
  </>,
  veteran: <>
    <path className="ink-wash" d="M29 14a3.5 3.5 0 0 1 6 0l17 30a3.5 3.5 0 0 1-3 5H15a3.5 3.5 0 0 1-3-5z" />
    <path d="M29 14a3.5 3.5 0 0 1 6 0l17 30a3.5 3.5 0 0 1-3 5H15a3.5 3.5 0 0 1-3-5z" />
    <path className="ink-mark" d="M32 24v11m0 6h.1" />
  </>,
  bounty: <>
    <circle className="ink-wash" cx="32" cy="32" r="16" />
    <circle cx="32" cy="32" r="16" />
    <circle cx="32" cy="32" r="7" />
    <path className="ink-mark" d="M32 11v10m0 22v10M11 32h10m22 0h10" />
  </>,
  scrambler: <>
    <path d="M12 20h8c10 0 13 24 23 24h9m-6-6 6 6-6 6" />
    <path className="ink-mark" d="M12 44h8c3 0 6-3 8-7m8-10c2-4 5-7 8-7h8m-6-6 6 6-6 6" />
  </>,
  scapegoat: <>
    <circle className="ink-wash" cx="32" cy="32" r="18" />
    <circle cx="32" cy="32" r="18" />
    <path className="ink-mark" d="m19 19 26 26" />
  </>,
  godfather: <>
    <path className="ink-wash" d="m15 19 35 1-1 29-34-1z" />
    <path d="m15 19 35 1-1 29-34-1zm5-5 24 1m-4 11h4m-4 8h4m-4 8h4" />
    <path d="M22 31a5 5 0 1 0 10 0 5 5 0 0 0-10 0zm-1 12q6-10 12 0" />
    <path className="ink-mark" d="m20 40 14-11m-16 23 13 1" />
  </>,
  mafioso: <>
    <circle className="ink-wash" cx="24" cy="24" r="8" />
    <circle cx="24" cy="24" r="8" />
    <path d="M10 50v-3a12 12 0 0 1 12-12h4a12 12 0 0 1 12 12v3z" />
    <path className="ink-mark" d="M40 20a6 6 0 1 1 0 12m2 6c8 0 12 4 12 12H43" />
  </>,
  janitor: <>
    <path className="ink-wash" d="M24 30c0 9-5 14-12 20h22c6-6 8-12 7-18z" />
    <path d="M24 30c0 9-5 14-12 20h22c6-6 8-12 7-18l-17-2zm10 1 10-18" />
    <path className="ink-mark" d="M27 38c-1 4-4 7-7 10m15-10c-1 4-3 7-6 10" />
  </>,
  consigliere: <>
    <path className="ink-wash" d="M12 16h16l4 3 4-3h16v32H36l-4 3-4-3H12z" />
    <path d="M12 16h16l4 3 4-3h16v32H36l-4 3-4-3H12zm20 3v32" />
    <path className="ink-mark" d="M18 26h7m-7 7h7m14-7h7m-7 7h7" />
  </>,
  consort: <>
    <path d="M13 51V19m38 32V19" />
    <rect className="ink-wash" x="10" y="25" width="44" height="13" rx="3" />
    <rect x="10" y="25" width="44" height="13" rx="3" />
    <path className="ink-mark" d="m18 35 7-7m3 7 7-7m3 7 7-7" />
  </>,
  disguiser: <>
    <path className="ink-wash" d="M10 21c8 2 14-4 22 2 8-6 14 0 22-2-2 16-10 24-17 20l-5-5-5 5c-7 4-15-4-17-20z" />
    <path d="M10 21c8 2 14-4 22 2 8-6 14 0 22-2-2 16-10 24-17 20l-5-5-5 5c-7 4-15-4-17-20z" />
    <path className="ink-mark" d="M17 29c3-2 7-2 10 1m10 0c3-3 7-3 10-1" />
  </>,
  unknown: <>
    <path fill="currentColor" d="M13 31q-1-12 8-18 6-4 13 0 8 5 8 16l-5 5-3 5q11 3 14 14-17 7-39-1 2-10 13-13l-4-5z" />
    <path className="suspect-pencil" d="M15 30q1-11 9-16 6-2 12 3M16 49q2-4 6-6" />
    <path className="ink-mark" strokeWidth="4" d="M45 19c3-8 15-7 15 1 0 6-8 6-8 12m0 7h.1" />
  </>,
};

export function RoleGlyph({ role, light = false }: { role: RoleId | "unknown"; light?: boolean }) {
  return (
    <InkDrawing className={light ? "role-glyph role-glyph-light" : "role-glyph"} viewBox="0 0 64 64" weight={2.7}>
      {GLYPHS[role]}
    </InkDrawing>
  );
}

export function RoleCard({
  faction,
  role,
  seat,
  dead = false,
  big = false,
  cross = "slash",
  label,
}: {
  faction: Faction | "unknown";
  role: RoleId | "unknown";
  seat?: number;
  dead?: boolean;
  big?: boolean;
  cross?: "slash" | "x";
  label?: string;
}) {
  const knownFaction = faction !== "unknown";
  const status = cross === "x" ? "，已处刑" : "，已死亡";
  return (
    <span className={`rcard ${faction}${big ? " big" : ""}${dead ? " dead" : ""}${dead && cross === "x" ? " executed" : ""}`}>
      <span className="rcard-rim" aria-hidden="true" />
      <span className="rcard-seal" aria-hidden="true" />
      <span className="rcard-sr">
        {knownFaction ? factionLabel(faction) : "身份未知"}{dead && status}
      </span>
      {dead ? <span className="xmark" aria-hidden="true" /> : null}
      {knownFaction && label ? <span className="rcard-title">{label}</span> : null}
      <span className="rcard-emblem" aria-hidden="true">
        <RolePortrait role={knownFaction ? role : "unknown"} />
      </span>
      {seat ? <span className="rcard-seat">{seat}号</span> : null}
    </span>
  );
}
