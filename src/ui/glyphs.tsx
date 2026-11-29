import type { Faction, RoleId } from "../game/types.ts";

export function RoleGlyph({ role, light = false }: { role: RoleId | "unknown"; light?: boolean }) {
  const ink = light ? "#f6f3ee" : "#2b241c";
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <GlyphShape role={role} ink={ink} />
    </svg>
  );
}

function GlyphShape({ role, ink }: { role: RoleId | "unknown"; ink: string }) {
  const s = { fill: "none", stroke: ink, strokeWidth: 3.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (role) {
    case "inspector":
      return (
        <g {...s}>
          <path d="M14 18h28a6 6 0 0 1 6 6v16a6 6 0 0 1-6 6H28l-10 8v-8h-4a6 6 0 0 1-6-6V24a6 6 0 0 1 6-6z" />
          <circle cx="32" cy="32" r="3" fill={ink} stroke="none" />
        </g>
      );
    case "doctor":
      return (
        <g {...s}>
          <circle cx="32" cy="32" r="16" />
          <path d="M32 22v20M22 32h20" />
        </g>
      );
    case "watcher":
      return (
        <g {...s}>
          <path d="M8 32s8-12 24-12 24 12 24 12-8 12-24 12S8 32 8 32z" />
          <circle cx="32" cy="32" r="6" />
        </g>
      );
    case "tracker":
      return (
        <g {...s}>
          <path d="M16 46c6-14 8-18 16-18s8 8 14 8 8-6 8-6" />
          <path d="M46 22l8 8-8 2" />
        </g>
      );
    case "sheriff":
      return (
        <g {...s}>
          <path d="M32 10l6 12 13 2-9 9 2 13-12-7-12 7 2-13-9-9 13-2z" />
        </g>
      );
    case "medium":
      return (
        <g {...s}>
          <path d="M40 16a16 16 0 1 0 0 32 12 12 0 1 1 0-32z" />
        </g>
      );
    case "bodyguard":
      return (
        <g {...s}>
          <path d="M32 10l16 6v14c0 12-7 18-16 22-9-4-16-10-16-22V16z" />
        </g>
      );
    case "confirmer":
      return (
        <g {...s}>
          <circle cx="28" cy="28" r="12" />
          <path d="M37 37l12 12" />
        </g>
      );
    case "swapper":
      return (
        <g {...s}>
          <rect x="10" y="16" width="16" height="14" rx="2" />
          <rect x="38" y="34" width="16" height="14" rx="2" />
          <path d="M26 23h12l-4-4M38 41H26l4 4" />
        </g>
      );
    case "journalist":
      return (
        <g {...s}>
          <path d="M18 46V18h22l8 8v20z" />
          <path d="M40 18v8h8M24 30h16M24 38h10" />
        </g>
      );
    case "bystander":
      return (
        <g {...s}>
          <path d="M12 30l20-14 20 14v20H12z" />
          <path d="M28 50V36h8v14" />
        </g>
      );
    case "veteran":
      return (
        <g {...s}>
          <path d="M32 12l18 32H14z" />
          <path d="M32 24v10M32 38h.1" />
        </g>
      );
    case "bounty":
      return (
        <g {...s}>
          <circle cx="32" cy="32" r="16" />
          <circle cx="32" cy="32" r="8" />
          <circle cx="32" cy="32" r="2" fill={ink} stroke="none" />
        </g>
      );
    case "scrambler":
      return (
        <g {...s}>
          <path d="M16 24h24l-6-6M48 40H24l6 6" />
        </g>
      );
    case "scapegoat":
      return (
        <g {...s}>
          <circle cx="32" cy="32" r="16" />
          <path d="M22 22l20 20" />
        </g>
      );
    case "godfather":
      return (
        <g {...s}>
          <circle cx="32" cy="34" r="12" />
          <path d="M32 14v8M24 34h16" />
        </g>
      );
    case "mafioso":
      return (
        <g {...s}>
          <circle cx="24" cy="24" r="8" />
          <circle cx="42" cy="28" r="6" />
          <path d="M10 50c2-10 8-14 14-14s10 4 16 4 8-2 12-6" />
        </g>
      );
    case "janitor":
      return (
        <g {...s}>
          <path d="M18 46l22-22" />
          <path d="M34 18l8 8-4 4" />
          <path d="M16 50h14" />
        </g>
      );
    case "consigliere":
      return (
        <g {...s}>
          <rect x="16" y="16" width="32" height="32" rx="4" />
          <path d="M24 28h16M24 36h10" />
        </g>
      );
    case "consort":
      return (
        <g {...s}>
          <circle cx="22" cy="28" r="8" />
          <path d="M34 20v24M30 28h16" />
        </g>
      );
    case "disguiser":
      return (
        <g {...s}>
          <path d="M14 28c4-10 12-12 18-8 6 4 12 2 18-6 2 14-2 24-10 28-6 4-16 2-22-4-4-4-6-8-4-10z" />
        </g>
      );
    default:
      return (
        <g {...s}>
          <circle cx="32" cy="22" r="8" />
          <path d="M16 52c2-12 8-16 16-16s14 4 16 16" />
          <path d="M44 16h8M48 12v8" />
        </g>
      );
  }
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
  const light = faction === "evil" || faction === "neutral";
  const title = faction === "unknown" ? "?" : label ?? "";
  return (
    <div className={`rcard ${faction} ${big ? "big" : ""} ${dead ? "dead" : ""} ${dead && cross === "x" ? "executed" : ""}`}>
      {dead ? <span className="xmark" aria-hidden="true" /> : null}
      <div className="rcard-title">{title}</div>
      <RoleGlyph role={role} light={light} />
      {seat ? <div className="rcard-seat">{seat}号</div> : null}
    </div>
  );
}
