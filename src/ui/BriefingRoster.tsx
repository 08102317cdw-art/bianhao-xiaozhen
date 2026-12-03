import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { AFFILIATIONS, affiliationOfRole, factionLabel, factionOfRole, roleDef, ROLE_ORDER } from "../game/roles.ts";
import type { Faction, RoleId, ScenarioPlayer } from "../game/types.ts";
import { RoleCard } from "./glyphs.tsx";
import type { TownAudio } from "../audio.ts";
import { roleLines } from "../game/voice-scenes.ts";
import { voiceForRole } from "../game/testimony-voice.ts";
import { playSceneLine, prepareSceneVoices } from "./testimony-audio.ts";

const factions: Faction[] = ["town", "neutral", "evil"];
const holdMs = 420;
const doubleTapMs = 380;

const quickNotes: Partial<Record<RoleId, string>> = {
  bodyguard: "替守护对象承受一次夜袭，护士可以救下保镖。",
  bystander: "身份无法冒称，始终是城镇。没有夜间能力，不会出门。",
  confirmer: "第 2 夜起可验明一人真实身份，全局一次。",
  disguiser: "查验时显示为善良，可骗过线人和警长。",
  mafioso: "潜伏并伪装，可能接任黑手党的夜袭职责。",
  scapegoat: "被处刑后，黑手党下一夜停止夜袭。",
  scrambler: "自称线人，口供会对调善良与邪恶。",
  veteran: "奇数夜可警戒并反杀来访者，最多两次。",
};

type QuickNote = { role: RoleId; anchor: HTMLButtonElement };
type HeldPointer = { id: number; x: number; y: number; timer: number };

function BriefingRoleButton({ role, count, peeking, onPeek, onTap }: {
  role: RoleId;
  count: number;
  peeking: boolean;
  onPeek: (note: QuickNote) => void;
  onTap: (role: RoleId, event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const press = useRef<HeldPointer | null>(null);
  const skipClick = useRef(false);
  const definition = roleDef(role);

  function clearPress() {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
  }

  useEffect(() => clearPress, []);

  function startPress(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    clearPress();
    skipClick.current = false;
    const anchor = event.currentTarget;
    press.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      timer: window.setTimeout(() => {
        skipClick.current = true;
        onPeek({ role, anchor });
      }, holdMs),
    };
  }

  return (
    <button
      type="button"
      className="briefing-role"
      data-sound="manual"
      data-peeking={peeking}
      aria-label={`${definition.name}${count > 1 ? `，${count} 人` : ""}，角色技能`}
      aria-describedby="briefing-gestures"
      aria-haspopup="dialog"
      onContextMenu={(event) => event.preventDefault()}
      onPointerDown={startPress}
      onPointerMove={(event) => {
        const current = press.current;
        if (current?.id === event.pointerId && Math.hypot(event.clientX - current.x, event.clientY - current.y) > 9) {
          skipClick.current = true;
          clearPress();
        }
      }}
      onPointerUp={clearPress}
      onPointerCancel={clearPress}
      onPointerLeave={clearPress}
      onClick={(event) => {
        if (event.detail === 0 || !skipClick.current) onTap(role, event);
      }}
    >
      <RoleCard faction={definition.faction} role={role} label={count > 1 ? `${definition.name}×${count}` : definition.name} />
    </button>
  );
}

export function BriefingRoster({ players, onOpenRole, audio }: {
  players: ScenarioPlayer[];
  onOpenRole: (role: RoleId) => void;
  audio: TownAudio;
}) {
  const [note, setNote] = useState<QuickNote | null>(null);
  const previousTap = useRef<{ role: RoleId; time: number } | null>(null);
  const roster = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const stopLine = useRef<(() => void) | undefined>(undefined);
  const [heardRole, setHeardRole] = useState<RoleId | null>(null);
  useEffect(() => {
    prepareSceneVoices(audio);
    return () => stopLine.current?.();
  }, [audio]);
  const counts = new Map<RoleId, number>();
  for (const player of players) counts.set(player.role, (counts.get(player.role) ?? 0) + 1);

  useLayoutEffect(() => {
    if (!note || !roster.current || !bubble.current) return;
    const scroll = roster.current.closest(".shell-sheet-content");
    if (!scroll) return;
    const box = roster.current.getBoundingClientRect();
    const visible = scroll.getBoundingClientRect();
    const card = note.anchor.getBoundingClientRect();
    const { width, height } = bubble.current.getBoundingClientRect();
    const left = Math.max(0, Math.min(box.width - width, card.left + card.width / 2 - box.left - width / 2));
    const top = card.top - height - 7 >= visible.top
      ? card.top - height - 7
      : Math.min(card.bottom + 7, Math.max(visible.top, visible.bottom - height - 4));
    bubble.current.style.left = `${left}px`;
    bubble.current.style.top = `${top - box.top}px`;

    const dismiss = () => setNote(null);
    const dismissOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !note.anchor.contains(event.target)) dismiss();
    };
    document.addEventListener("pointerdown", dismissOutside, true);
    scroll.addEventListener("scroll", dismiss, { passive: true });
    window.addEventListener("resize", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside, true);
      scroll.removeEventListener("scroll", dismiss);
      window.removeEventListener("resize", dismiss);
    };
  }, [note]);

  function onPeek(next: QuickNote) {
    audio.interact("peek");
    previousTap.current = null;
    setNote(next);
  }

  function onTap(role: RoleId, event: MouseEvent<HTMLButtonElement>) {
    const last = previousTap.current;
    const secondTap = last?.role === role && (event.detail === 2 || event.timeStamp - last.time <= doubleTapMs);
    if (!secondTap) {
      setHeardRole(role);
      stopLine.current = playSceneLine(audio, voiceForRole(role), roleLines[role][0]);
    }
    if (event.detail === 0 || secondTap) {
      audio.interact("open");
      previousTap.current = null;
      setNote(null);
      onOpenRole(role);
    } else {
      audio.interact("seat");
      previousTap.current = { role, time: event.timeStamp };
    }
  }

  const role = note ? roleDef(note.role) : null;
  return (
    <div className="briefing-roster" ref={roster}>
      <div className="briefing-roster-heading"><h3>本局名册</h3><span>{players.length} 人</span></div>
      <p id="briefing-gestures" className="briefing-gestures">点卡听独白 · 长按看技能 · 双击打开图鉴</p>
      {heardRole && <p className="cast-subtitle" aria-live="polite">{roleDef(heardRole).name}　“{roleLines[heardRole][0]}”</p>}
      {factions.map((faction) => {
        const group = ROLE_ORDER.filter((entry) => counts.has(entry) && factionOfRole(entry) === faction)
          .map((entry) => [entry, counts.get(entry)!] as const);
        if (!group.length) return null;
        const count = group.reduce((sum, [, n]) => sum + n, 0);
        return (
          <div className={`briefing-group is-${faction}`} key={faction}>
            <div className="briefing-group-title"><strong>{factionLabel(faction)}</strong><span>{count} 人</span></div>
            {Object.entries(AFFILIATIONS).filter(([key]) => group.some(([entry]) => affiliationOfRole(entry) === key)).map(([key, groupInfo]) => <div key={key} className="briefing-subgroup">
              <small>{groupInfo.name}</small>
              <div className="briefing-role-cards">
              {group.filter(([entry]) => affiliationOfRole(entry) === key).map(([entry, n]) => <BriefingRoleButton key={entry} role={entry} count={n} peeking={note?.role === entry} onPeek={onPeek} onTap={onTap} />)}
              </div>
            </div>)}
          </div>
        );
      })}
      {role ? <div className="role-quick-note" ref={bubble} role="status">
        <strong>{role.name}</strong>
        <p>{quickNotes[role.id] ?? role.blurb.split("。")[0] + "。"}</p>
      </div> : null}
    </div>
  );
}
