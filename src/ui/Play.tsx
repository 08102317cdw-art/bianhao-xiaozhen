import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { deckTallies, findConflicts, publicBundles } from "../game/conflicts.ts";
import {
  acknowledgeCoach, acknowledgeReveal, dismissDawn, execute, executeBlock,
  inquire, inquireBlock, spare, toJudgement,
} from "../game/game.ts";
import { factionOfRole, roleName } from "../game/roles.ts";
import type { Faction, GameState, LogEntry, PlayerState, RoleId } from "../game/types.ts";
import { RoleCard } from "./glyphs.tsx";
import { NightTransition } from "./NightTransition.tsx";

type DragState = { id: string; pointer: number; x: number; y: number; start: number; moved: boolean };
type Cutscene = { stage: "night" | "attack"; night: number; victims: number[] };

const phaseNames = { inquiry: "问询", execution: "处刑", dawn: "黎明", reveal: "公示", ended: "结案" };
const logNames = { dawn: "黎明公示", inquiry: "问询记录", execution: "处刑公示", spare: "跳过处刑", note: "备忘" };

function cardView(person: PlayerState, review = false): { faction: Faction | "unknown"; role: RoleId | "unknown"; label: string } {
  if (person.revealed || review) return { faction: person.faction, role: person.role, label: roleName(person.role) };
  if (person.testimonyNight > 0) {
    return { faction: factionOfRole(person.claim), role: person.claim, label: roleName(person.claim) };
  }
  return { faction: "unknown", role: "unknown", label: "?" };
}

function nightScene(game: GameState): Cutscene {
  const night = game.nightsResolved;
  const victims = game.deaths.filter((entry) => entry.night === night && entry.cause === "night-kill")
    .flatMap((entry) => {
      const player = game.players.find((person) => person.id === entry.playerId);
      return player ? [player.seat] : [];
    });
  return { stage: "night", night, victims };
}

function byDay(log: LogEntry[]) {
  const groups = new Map<number, LogEntry[]>();
  for (const entry of log) {
    const day = groups.get(entry.day);
    if (day) day.push(entry);
    else groups.set(entry.day, [entry]);
  }
  return [...groups];
}

function logText(entry: LogEntry) {
  return entry.kind === "dawn" ? entry.text.replace(/^第\d+日(?:\s*·\s*|\r?\n)/, "") : entry.text;
}

export function Play({
  game, onChange, onHelp, onExit, onPause, onRestart, onNext, showOpening,
}: {
  game: GameState;
  onChange: (next: GameState) => void;
  onHelp: () => void;
  onExit: () => void;
  onPause: () => void;
  onRestart: () => void;
  onNext: { label: string; run: () => void } | null;
  showOpening: boolean;
}) {
  const [focus, setFocus] = useState(game.players.find((player) => player.alive)?.id ?? "");
  const [over, setOver] = useState(false);
  const [ghost, setGhost] = useState<{ id: string; x: number; y: number } | null>(null);
  const [cutscene, setCutscene] = useState<Cutscene | null>(() => showOpening ? nightScene(game) : null);
  const [reviewing, setReviewing] = useState(false);
  const drag = useRef<DragState | null>(null);
  const timeline = useRef<HTMLDivElement>(null);
  const focusPlayer = game.players.find((player) => player.id === focus) ?? game.players[0];
  const review = reviewing && game.modal === "end";
  const selected = focusPlayer ? cardView(focusPlayer, review) : null;
  const phase = review ? "复盘" : phaseNames[game.phase];
  const canDrag = game.phase === "inquiry" || game.phase === "execution";
  const blocked = (!!game.modal && !review) || !!cutscene;
  const step = game.scenario.tutorial?.[game.tutorialStep];
  const used = game.scenario.inquiriesPerDay - game.inquiriesLeft;
  const middle = Math.ceil(game.players.length / 2);
  const left = game.players.slice(0, middle);
  const right = game.players.slice(middle).reverse();
  const overflow = deckTallies(game).find((row) => row.overflow);
  const days = useMemo(() => byDay(game.log), [game.log]);
  const conflicts = useMemo(() => findConflicts(publicBundles(game), (id) => {
    const player = game.players.find((item) => item.id === id);
    return player ? `${player.seat}号` : id;
  }), [game]);
  const conflictsHere = focusPlayer ? conflicts.filter((item) => {
    const seat = `${focusPlayer.seat}号`;
    return item.leftTitle.startsWith(seat) || item.rightTitle.startsWith(seat);
  }).slice(0, 2) : [];
  const confirmed = focusPlayer && (focusPlayer.revealed || review) ? (game.truth[focusPlayer.id] ?? []) : [];

  useEffect(() => {
    if (!cutscene) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const delay = reduced ? 650 : cutscene.stage === "night" ? 1500 : 1450;
    const timer = window.setTimeout(advanceCutscene, delay);
    return () => window.clearTimeout(timer);
  }, [cutscene]);

  useEffect(() => {
    const view = timeline.current;
    if (view && !blocked) view.scrollTop = view.scrollHeight;
  }, [game.log.length, blocked]);

  function advanceCutscene() {
    setCutscene((scene) => scene?.stage === "night" && scene.victims.length ? { ...scene, stage: "attack" } : null);
  }

  function applyNight(next: GameState) {
    if (next.nightsResolved > game.nightsResolved) setCutscene(nightScene(next));
    onChange(next);
  }

  function clearDrag(pointer: number) {
    if (drag.current?.pointer !== pointer) return;
    drag.current = null;
    setGhost(null);
    setOver(false);
  }

  function finishDrop(event: PointerEvent<HTMLButtonElement>, person: PlayerState) {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    clearDrag(event.pointerId);
    setFocus(person.id);
    if (!current.moved || !document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-drop]")) return;
    if (game.phase === "inquiry" && !inquireBlock(game, person.id)) onChange(inquire(game, person.id));
    if (game.phase === "execution" && !executeBlock(game, person.id)) onChange(execute(game, person.id));
  }

  function renderSeat(person: PlayerState) {
    const view = cardView(person, review);
    const active = focusPlayer?.id === person.id;
    const canDrop = game.phase === "inquiry" ? !inquireBlock(game, person.id)
      : game.phase === "execution" ? !executeBlock(game, person.id) : false;
    return (
      <button
        key={person.id}
        type="button"
        className={active ? "seat on" : "seat"}
        aria-pressed={active}
        aria-label={`${person.seat}号，${view.role === "unknown" ? "身份未知" : view.label}${person.alive ? "" : "，已死亡"}`}
        onClick={() => setFocus(person.id)}
        onPointerDown={(event) => {
          if (!canDrop || !event.isPrimary || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { id: person.id, pointer: event.pointerId, x: event.clientX, y: event.clientY, start: event.timeStamp, moved: false };
        }}
        onPointerMove={(event) => {
          const current = drag.current;
          if (!current || current.pointer !== event.pointerId || current.id !== person.id) return;
          if (!current.moved) {
            if (event.pointerType === "touch" && event.timeStamp - current.start < 160) return;
            if (Math.hypot(event.clientX - current.x, event.clientY - current.y) < 6) return;
          }
          current.moved = true;
          setGhost({ id: person.id, x: event.clientX, y: event.clientY });
          setOver(!!document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-drop]"));
        }}
        onPointerUp={(event) => finishDrop(event, person)}
        onPointerCancel={(event) => clearDrag(event.pointerId)}
        onLostPointerCapture={(event) => clearDrag(event.pointerId)}
      >
        <RoleCard faction={view.faction} role={view.role} seat={person.seat} dead={!person.alive} label={view.label} />
      </button>
    );
  }

  const dragPlayer = ghost ? game.players.find((person) => person.id === ghost.id) : undefined;
  const dragView = dragPlayer ? cardView(dragPlayer) : null;

  return (
    <div className="match" data-phase={game.phase}>
      <header className="match-head" inert={blocked}>
        <button className="btn ghost match-exit" type="button" onClick={onPause}>关卡</button>
        <div className="match-title"><h1>{game.scenario.title}</h1><p>第 {game.day} 日 · {game.players.filter((person) => person.alive).length} 人存活</p></div>
        <button className="btn ghost match-help" type="button" onClick={onHelp}>图鉴</button>
      </header>

      <aside className="rail rail-left" aria-label="左侧座位" inert={blocked}><div className="seat-list">{left.map(renderSeat)}</div></aside>
      <main className={over ? "center drop hot" : "center drop"} data-drop="true" inert={blocked}>
        <header className="flow-head">
          <div><h2>流程记录</h2><p>{selected && focusPlayer ? `${focusPlayer.seat} 号 · ${selected.role === "unknown" ? "身份待查" : selected.label}` : "选择座位查看"}</p></div>
          {canDrag ? <span className="drop-label" title={`长按座位卡片并拖入${phase}`}>拖入{phase}</span> : null}
        </header>
        {step && game.status === "playing" && !game.modal ? <p className="coach-line">{step.body}</p> : null}
        <div className="flow-scroll" ref={timeline} role="log" aria-label="按日归档的流程记录" aria-relevant="additions" tabIndex={0}>
          {days.map(([day, entries]) => (
            <section className="flow-day" key={day} aria-label={`第 ${day} 日`}>
              <h3 className="day-divider"><span>第 {day} 日</span></h3>
              {entries.map((entry, index) => (
                <article className="flow-entry" data-kind={entry.kind} data-selected={entry.playerId === focusPlayer?.id} key={index}>
                  <h4>{entry.playerId ? `${game.players.find((person) => person.id === entry.playerId)?.seat ?? "·"} 号 · ` : ""}{logNames[entry.kind]}</h4>
                  <p>{logText(entry)}</p>
                </article>
              ))}
            </section>
          ))}
          {confirmed.length ? <section className="focus-record" aria-label="已公示的真实行动">
            <h3>{focusPlayer.seat} 号 · 真实行动</h3>
            {confirmed.map((item) => <p key={item.night}>{item.text}</p>)}
          </section> : null}
          {(overflow || conflictsHere.length) ? <section className="conflict-log" aria-label="交叉核对">
            <h3>交叉核对</h3>
            {overflow ? <p>{overflow.name} 超出名册</p> : null}
            {conflictsHere.map((item) => <p key={item.id}>{item.reason}</p>)}
          </section> : null}
        </div>
        {over ? <div className="drop-feedback" aria-hidden="true">松手{phase}</div> : null}
      </main>
      <aside className="rail rail-right" aria-label="右侧座位" inert={blocked}><div className="seat-list">{right.map(renderSeat)}</div></aside>

      <footer className="phasebar" inert={blocked}>
        <div className="phase-label">
          <strong>{phase}{canDrag || review ? "阶段" : ""}</strong>
          {game.phase === "inquiry" ? <span>已问 {used} / {game.scenario.inquiriesPerDay}</span> : null}
          {game.phase === "execution" ? <span>可处刑 1 人</span> : null}
        </div>
        <div className="phase-actions">
          {game.phase === "inquiry" && step?.kind === "tap" ? (
            <button className="btn go" type="button" onClick={() => onChange(acknowledgeCoach(game))}>知道了</button>
          ) : null}
          {game.phase === "inquiry" ? <>
            <button className="btn go" type="button" disabled={!focusPlayer || !!inquireBlock(game, focusPlayer.id)} onClick={() => focusPlayer && onChange(inquire(game, focusPlayer.id))}>问询</button>
            <button className="btn ghost" type="button" onClick={() => onChange(toJudgement(game))}>进入处刑</button>
          </> : null}
          {game.phase === "execution" ? <>
            <button className="btn danger" type="button" disabled={!focusPlayer || !!executeBlock(game, focusPlayer.id)} onClick={() => focusPlayer && onChange(execute(game, focusPlayer.id))}>处刑</button>
            <button className="btn ghost" type="button" onClick={() => applyNight(spare(game))}>跳过</button>
          </> : null}
          {review ? <button className="btn go" type="button" autoFocus onClick={() => setReviewing(false)}>返回结算</button> : null}
        </div>
      </footer>

      {ghost && dragPlayer && dragView ? <div className="ghost-card" style={{ left: ghost.x, top: ghost.y }} aria-hidden="true">
        <RoleCard faction={dragView.faction} role={dragView.role} seat={dragPlayer.seat} label={dragView.label} />
      </div> : null}
      {cutscene ? <NightTransition key={`${cutscene.night}-${cutscene.stage}`} {...cutscene} onSkip={advanceCutscene} /> : null}
      {game.modal === "dawn" && !cutscene ? (
        <div className="overlay">
          <div className="sheet-card match-sheet" role="dialog" aria-modal="true" aria-labelledby="dawn-title">
            <p className="sheet-kicker">第 {game.day} 日</p><h2 id="dawn-title">黎明</h2>
            {game.dawnText.split("\n").map((line, index) => <p className="bubble" key={index}>{line}</p>)}
            <button className="btn go" type="button" autoFocus onClick={() => onChange(dismissDawn(game))}>
              {game.status === "playing" ? "开始问询" : "查看结局"}
            </button>
          </div>
        </div>
      ) : null}
      {game.modal === "reveal" && focusPlayer && !cutscene ? (
        <div className="overlay">
          <div className="sheet-card match-sheet reveal-sheet" role="dialog" aria-modal="true" aria-labelledby="reveal-title">
            <h2 id="reveal-title">身份公示</h2>
            <RoleCard faction={focusPlayer.revealed ? focusPlayer.faction : "unknown"} role={focusPlayer.revealed ? focusPlayer.role : "unknown"} seat={focusPlayer.seat} dead cross="x" big label={focusPlayer.revealed ? roleName(focusPlayer.role) : "?"} />
            {game.revealText.split("\n").filter(Boolean).map((line, index) => <p className="bubble" key={index}>{line}</p>)}
            <button className="btn go" type="button" autoFocus onClick={() => applyNight(acknowledgeReveal(game))}>
              {game.pendingNight ? "进入黑夜" : "查看结局"}
            </button>
          </div>
        </div>
      ) : null}
      {game.modal === "end" && !cutscene && !review ? (
        <div className="overlay">
          <div className="sheet-card match-sheet end-sheet" role="dialog" aria-modal="true" aria-labelledby="result-title">
            <p className="sheet-kicker">对局结算</p><h2 id="result-title">{game.status === "won" ? "小镇平安" : "你输了"}</h2>
            <p>{game.endReason}</p>
            <div className="end-grid">
              {game.players.map((person) => <article key={person.id}>
                <RoleCard faction={person.faction} role={person.role} seat={person.seat} dead={!person.alive} label={roleName(person.role)} />
                <small>{roleName(person.claim) === roleName(person.role) ? "自称属实" : `伪装${roleName(person.claim)}`}</small>
              </article>)}
            </div>
            <div className="sheet-actions">
              <button className="btn ghost" type="button" onClick={() => setReviewing(true)}>复盘</button>
              <button className="btn ghost" type="button" autoFocus={!onNext} onClick={onRestart}>再来</button>
              {onNext ? <button className="btn go" type="button" autoFocus onClick={onNext.run}>{onNext.label}</button> : null}
              <button className="btn ghost" type="button" onClick={onExit}>返回</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
