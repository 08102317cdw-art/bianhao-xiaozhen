import type { ReactNode } from "react";
import { factionLabel } from "../game/roles.ts";
import type { Faction, RoleId } from "../game/types.ts";
import "./glyphs.css";

const GLYPHS: Record<RoleId | "unknown", ReactNode> = {
  inspector: <>
    <path className="glyph-wash" d="M11 19h38v25H28l-9 8v-8h-8z" />
    <path d="M15 19h34a4 4 0 0 1 4 4v17a4 4 0 0 1-4 4H29L19 52v-8h-4a4 4 0 0 1-4-4V23a4 4 0 0 1 4-4z" />
    <path className="glyph-detail" d="M23 30h18m-18 6h11" />
  </>,
  doctor: <>
    <circle className="glyph-wash" cx="32" cy="32" r="18" />
    <circle cx="32" cy="32" r="18" />
    <path className="glyph-detail" d="M29 22h6v7h7v6h-7v7h-6v-7h-7v-6h7z" />
  </>,
  watcher: <>
    <path d="M7 32c8-10 17-14 25-14s17 4 25 14c-8 10-17 14-25 14S15 42 7 32z" />
    <circle className="glyph-wash" cx="32" cy="32" r="9" />
    <circle cx="32" cy="32" r="9" />
    <path className="glyph-detail" d="m32 27 4 5-4 5-4-5z" />
  </>,
  tracker: <>
    <path d="M16 46c5-13 8-22 17-22s8 14 15 14c3 0 6-2 8-5" />
    <path d="m48 33 8 0-2 8" />
    <circle className="glyph-wash" cx="15" cy="49" r="4" />
    <circle className="glyph-detail" cx="15" cy="49" r="4" />
    <path className="glyph-detail" d="M29 16h4m-13 4 3-2" />
  </>,
  sheriff: <>
    <path className="glyph-wash" d="M32 10l6.5 13 14 2-10 10 2.5 14L32 42l-13 7 2.5-14-10-10 14-2z" />
    <path d="M32 10l6.5 13 14 2-10 10 2.5 14L32 42l-13 7 2.5-14-10-10 14-2z" />
    <circle className="glyph-detail" cx="32" cy="32" r="5" />
  </>,
  medium: <>
    <path className="glyph-wash" d="M35 11a21 21 0 1 0 17 32A19 19 0 0 1 35 11Z" />
    <path d="M35 11a21 21 0 1 0 17 32A19 19 0 0 1 35 11Z" />
    <path className="glyph-detail" d="M46 15v12m-6-6h12m2 9v6m-3-3h6" />
  </>,
  bodyguard: <>
    <path className="glyph-wash" d="M32 11l17 6v13c0 10-7 18-17 23-10-5-17-13-17-23V17z" />
    <path d="M32 11l17 6v13c0 10-7 18-17 23-10-5-17-13-17-23V17z" />
    <path className="glyph-detail" d="m24 31 5 5 11-12" />
  </>,
  confirmer: <>
    <circle className="glyph-wash" cx="28" cy="27" r="14" />
    <circle cx="28" cy="27" r="14" />
    <path d="m38 38 13 13" />
    <path className="glyph-detail" d="m22 27 4 4 8-8" />
  </>,
  swapper: <>
    <rect className="glyph-wash" x="8" y="16" width="17" height="14" rx="3" />
    <rect x="8" y="16" width="17" height="14" rx="3" />
    <rect x="39" y="34" width="17" height="14" rx="3" />
    <path className="glyph-detail" d="M30 23h18l-5-5m5 5-5 5M34 41H16l5-5m-5 5 5 5" />
  </>,
  journalist: <>
    <path className="glyph-wash" d="M17 13h22l11 11v26H17z" />
    <path d="M17 13h22l11 11v26H17zM39 13v11h11" />
    <path className="glyph-detail" d="M24 30h18m-18 6h18m-18 6h12" />
  </>,
  bystander: <>
    <path className="glyph-wash" d="M14 31l18-15 18 15v18H14z" />
    <path d="m9 32 23-19 23 19M14 29v20h36V29M28 49V36h8v13" />
    <path className="glyph-detail" d="M24 28h16" />
  </>,
  veteran: <>
    <path className="glyph-wash" d="M29 14a3.5 3.5 0 0 1 6 0l17 30a3.5 3.5 0 0 1-3 5H15a3.5 3.5 0 0 1-3-5z" />
    <path d="M29 14a3.5 3.5 0 0 1 6 0l17 30a3.5 3.5 0 0 1-3 5H15a3.5 3.5 0 0 1-3-5z" />
    <path className="glyph-detail" d="M32 24v11m0 6h.1" />
  </>,
  bounty: <>
    <circle className="glyph-wash" cx="32" cy="32" r="16" />
    <circle cx="32" cy="32" r="16" />
    <circle cx="32" cy="32" r="7" />
    <path className="glyph-detail" d="M32 11v10m0 22v10M11 32h10m22 0h10" />
  </>,
  scrambler: <>
    <path d="M12 20h8c10 0 13 24 23 24h9m-6-6 6 6-6 6" />
    <path className="glyph-detail" d="M12 44h8c3 0 6-3 8-7m8-10c2-4 5-7 8-7h8m-6-6 6 6-6 6" />
  </>,
  scapegoat: <>
    <circle className="glyph-wash" cx="32" cy="32" r="18" />
    <circle cx="32" cy="32" r="18" />
    <path className="glyph-detail" d="m19 19 26 26" />
  </>,
  godfather: <>
    <path className="glyph-wash" d="m13 43-3-20 13 8 9-16 9 16 13-8-3 20z" />
    <path d="m13 43-3-20 13 8 9-16 9 16 13-8-3 20zM16 50h32" />
    <path className="glyph-detail" d="m32 30 4 5-4 5-4-5z" />
  </>,
  mafioso: <>
    <circle className="glyph-wash" cx="24" cy="24" r="8" />
    <circle cx="24" cy="24" r="8" />
    <path d="M10 50v-3a12 12 0 0 1 12-12h4a12 12 0 0 1 12 12v3z" />
    <path className="glyph-detail" d="M40 20a6 6 0 1 1 0 12m2 6c8 0 12 4 12 12H43" />
  </>,
  janitor: <>
    <path className="glyph-wash" d="M24 30c0 9-5 14-12 20h22c6-6 8-12 7-18z" />
    <path d="M24 30c0 9-5 14-12 20h22c6-6 8-12 7-18l-17-2zm10 1 10-18" />
    <path className="glyph-detail" d="M27 38c-1 4-4 7-7 10m15-10c-1 4-3 7-6 10" />
  </>,
  consigliere: <>
    <path className="glyph-wash" d="M12 16h16l4 3 4-3h16v32H36l-4 3-4-3H12z" />
    <path d="M12 16h16l4 3 4-3h16v32H36l-4 3-4-3H12zm20 3v32" />
    <path className="glyph-detail" d="M18 26h7m-7 7h7m14-7h7m-7 7h7" />
  </>,
  consort: <>
    <path d="M13 51V19m38 32V19" />
    <rect className="glyph-wash" x="10" y="25" width="44" height="13" rx="3" />
    <rect x="10" y="25" width="44" height="13" rx="3" />
    <path className="glyph-detail" d="m18 35 7-7m3 7 7-7m3 7 7-7" />
  </>,
  disguiser: <>
    <path className="glyph-wash" d="M10 21c8 2 14-4 22 2 8-6 14 0 22-2-2 16-10 24-17 20l-5-5-5 5c-7 4-15-4-17-20z" />
    <path d="M10 21c8 2 14-4 22 2 8-6 14 0 22-2-2 16-10 24-17 20l-5-5-5 5c-7 4-15-4-17-20z" />
    <path className="glyph-detail" d="M17 29c3-2 7-2 10 1m10 0c3-3 7-3 10-1" />
  </>,
  unknown: <>
    <circle className="glyph-wash" cx="32" cy="24" r="8" />
    <path className="glyph-wash" d="M18 46a14 14 0 0 1 28 0z" />
    <circle cx="32" cy="24" r="8" />
    <path d="M18 46a14 14 0 0 1 28 0" />
    <path className="glyph-detail" d="M10 30v4m-2-2h4m42-2v4m-2-2h4" />
  </>,
};

export function RoleGlyph({ role, light = false }: { role: RoleId | "unknown"; light?: boolean }) {
  return (
    <svg className={light ? "role-glyph role-glyph-light" : "role-glyph"} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth={2.7} strokeLinecap="round" strokeLinejoin="round">
        {GLYPHS[role]}
      </g>
    </svg>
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
        <RoleGlyph role={knownFaction ? role : "unknown"} light={!knownFaction} />
      </span>
      {seat ? <span className="rcard-seat">{seat}<span className="rcard-sr">号</span></span> : null}
    </span>
  );
}
