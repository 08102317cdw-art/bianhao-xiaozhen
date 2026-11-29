import { useEffect, useMemo, useRef, useState } from "react";
import { deckTallies, findConflicts, publicBundles } from "../game/conflicts.ts";
import {
  acknowledgeCoach,
  acknowledgeReveal,
  dismissDawn,
  execute,
  inquire,
  inquireBlock,
  spare,
  toJudgement,
} from "../game/game.ts";
import { factionOfRole, roleName } from "../game/roles.ts";
import type { Faction, GameState, PlayerState, RoleId } from "../game/types.ts";
import { RoleCard } from "./glyphs.tsx";

export function Play({
  game,
  onChange,
  onHelp,
  onExit,
  onRestart,
  onNext,
}: {
  game: GameState;
  onChange: (next: GameState) => void;
  onHelp: () => void;
  onExit: () => void;
  onRestart: () => void;
  onNext: { label: string; run: () => void } | null;
}) {
  const [focus, setFocus] = useState(game.players.find((p) => p.alive)?.id ?? game.players[0]?.id ?? "");
  const [over, setOver] = useState(false);
  const [ghost, setGhost] = useState<{ id: string; x: number; y: number } | null>(null);
  const [holdDawn, setHoldDawn] = useState(false);
  const drag = useRef<{ id: string; moved: boolean } | null>(null);
  const veilTimer = useRef<number | null>(null);
  const nameOf = (id: string) => {
    const person = game.players.find((p) => p.id === id);
    return person ? `${person.seat}号` : id;
  };
  const conflicts = useMemo(() => findConflicts(publicBundles(game), nameOf), [game]);
  const tallies = deckTallies(game);
  const focusPlayer = game.players.find((p) => p.id === focus) ?? game.players[0];
  const step = game.scenario.tutorial?.[game.tutorialStep];
  const used = game.scenario.inquiriesPerDay - game.inquiriesLeft;

  useEffect(() => () => {
    if (veilTimer.current) window.clearTimeout(veilTimer.current);
  }, []);

  function playNight(apply: () => void) {
    apply();
    setHoldDawn(true);
    if (veilTimer.current) window.clearTimeout(veilTimer.current);
    veilTimer.current = window.setTimeout(() => setHoldDawn(false), 1400);
  }

  function cardView(person: PlayerState): { faction: Faction | "unknown"; role: RoleId | "unknown"; label: string } {
    if (person.revealed) return { faction: person.faction, role: person.role, label: roleName(person.role) };
    if (person.testimonyNight > 0) {
      return { faction: factionOfRole(person.claim), role: person.claim, label: roleName(person.claim) };
    }
    return { faction: "unknown", role: "unknown", label: "?" };
  }

  return (
    <div className="match">
      <aside className="rail">
        {game.players.map((person) => {
          const view = cardView(person);
          return (
            <button
              key={person.id}
              type="button"
              className={focus === person.id ? "seat on" : "seat"}
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                drag.current = { id: person.id, moved: false };
                setGhost({ id: person.id, x: event.clientX, y: event.clientY });
              }}
              onPointerMove={(event) => {
                if (!drag.current || drag.current.id !== person.id) return;
                drag.current.moved = true;
                setGhost({ id: person.id, x: event.clientX, y: event.clientY });
                const hit = document.elementFromPoint(event.clientX, event.clientY);
                setOver(!!hit?.closest("[data-drop]"));
              }}
              onPointerUp={(event) => {
                const current = drag.current;
                drag.current = null;
                setGhost(null);
                const hit = document.elementFromPoint(event.clientX, event.clientY);
                const dropped = !!hit?.closest("[data-drop]");
                setOver(false);
                setFocus(person.id);
                if (current?.moved && dropped && game.phase === "inquiry") onChange(inquire(game, person.id));
              }}
            >
              <RoleCard faction={view.faction} role={view.role} seat={person.seat} dead={!person.alive} label={view.label} />
            </button>
          );
        })}
      </aside>
      <main className="center">
        <div className={over ? "drop hot" : "drop"} data-drop="true">
          {focusPlayer ? (
            <RoleCard
              faction={cardView(focusPlayer).faction}
              role={cardView(focusPlayer).role}
              seat={focusPlayer.seat}
              dead={!focusPlayer.alive}
              big
              label={cardView(focusPlayer).label}
            />
          ) : (
            <p className="hint">把编号拖到这里</p>
          )}
        </div>
        {step && game.status === "playing" && !game.modal ? <p className="coach-line">{step.body}</p> : null}
        <div className="bubbles">
          {focusPlayer && focusPlayer.testimonyNight > 0
            ? (game.spoken[focusPlayer.id] ?? [])
                .filter((item) => item.night <= focusPlayer.testimonyNight)
                .map((item) => <p className="bubble" key={`s${item.night}`}>{item.text}</p>)
            : null}
          {focusPlayer?.revealed
            ? (game.truth[focusPlayer.id] ?? []).map((item) => <p className="bubble" key={`t${item.night}`}>{item.text}</p>)
            : null}
          {tallies.filter((row) => row.overflow).slice(0, 1).map((row) => (
            <p className="bubble bad" key={row.role}>{row.name} 超出名册</p>
          ))}
          {focusPlayer
            ? conflicts
                .filter((item) => item.leftTitle.startsWith(`${focusPlayer.seat}号`) || item.rightTitle.startsWith(`${focusPlayer.seat}号`))
                .slice(0, 2)
                .map((item) => <p className="bubble bad" key={item.id}>{item.reason}</p>)
            : null}
        </div>
      </main>
      <footer className="phasebar">
        {game.phase === "inquiry" ? <div className="phase-label">问询阶段 {used}/{game.scenario.inquiriesPerDay}</div> : null}
        {game.phase === "execution" ? <div className="phase-label">处刑阶段 1/1</div> : null}
        {game.phase !== "inquiry" && game.phase !== "execution" ? (
          <div className="phase-label">{game.phase === "dawn" ? "黎明" : game.phase === "reveal" ? "公示" : "结案"}</div>
        ) : null}
        <div className="phase-actions">
          {game.phase === "inquiry" && step?.kind === "tap" ? (
            <button type="button" onClick={() => onChange(acknowledgeCoach(game))}>知道了</button>
          ) : null}
          {game.phase === "inquiry" ? (
            <button type="button" disabled={!focus || !!inquireBlock(game, focus)} onClick={() => focus && onChange(inquire(game, focus))}>问询</button>
          ) : null}
          {game.phase === "inquiry" ? (
            <button className="ghost" type="button" onClick={() => onChange(toJudgement(game))}>处刑</button>
          ) : null}
          {game.phase === "execution" ? (
            <button type="button" disabled={!focusPlayer?.alive} onClick={() => focus && onChange(execute(game, focus))}>处刑</button>
          ) : null}
          {game.phase === "execution" ? (
            <button className="ghost" type="button" onClick={() => playNight(() => onChange(spare(game)))}>跳过</button>
          ) : null}
          <button className="ghost" type="button" onClick={onHelp}>图鉴</button>
        </div>
      </footer>
      {ghost ? (
        <div className="ghost-card" style={{ left: ghost.x, top: ghost.y }}>
          <RoleCard faction="unknown" role="unknown" seat={game.players.find((p) => p.id === ghost.id)?.seat} label="?" />
        </div>
      ) : null}
      {game.modal === "dawn" && !holdDawn ? (
        <div className="overlay">
          <div className="sheet-card">
            <h2>黎明</h2>
            {game.dawnText.split("\n").map((line) => <p className="bubble" key={line}>{line}</p>)}
            <button className="btn go" type="button" onClick={() => onChange(dismissDawn(game))}>
              {game.status === "playing" ? "开始问询" : "查看结局"}
            </button>
          </div>
        </div>
      ) : null}
      {game.modal === "reveal" && focusPlayer ? (
        <div className="overlay">
          <div className="sheet-card" style={{ textAlign: "center" }}>
            <RoleCard faction={focusPlayer.revealed ? focusPlayer.faction : "unknown"} role={focusPlayer.revealed ? focusPlayer.role : "unknown"} seat={focusPlayer.seat} dead cross="x" big label={focusPlayer.revealed ? roleName(focusPlayer.role) : "?"} />
            {game.revealText.split("\n").filter(Boolean).map((line) => <p className="bubble" key={line}>{line}</p>)}
            <button
              className="btn go"
              type="button"
              onClick={() => {
                if (game.pendingNight) playNight(() => onChange(acknowledgeReveal(game)));
                else onChange(acknowledgeReveal(game));
              }}
            >
              {game.pendingNight ? "进入黑夜" : "查看结局"}
            </button>
          </div>
        </div>
      ) : null}
      {game.modal === "end" ? (
        <div className="overlay">
          <div className="sheet-card">
            <h2>{game.status === "won" ? "小镇平安" : "你输了"}</h2>
            <p>{game.endReason}</p>
            <div className="end-grid">
              {game.players.map((person) => (
                <article key={person.id}>
                  <RoleCard faction={person.faction} role={person.role} seat={person.seat} dead={!person.alive} label={roleName(person.role)} />
                  <small>{roleName(person.claim) === roleName(person.role) ? "自称属实" : `伪装${roleName(person.claim)}`}</small>
                </article>
              ))}
            </div>
            <div className="sheet-actions">
              <button className="btn ghost" type="button" onClick={onRestart}>再来</button>
              {onNext ? <button className="btn go" type="button" onClick={onNext.run}>{onNext.label}</button> : null}
              <button className="btn ghost" type="button" onClick={onExit}>返回</button>
            </div>
          </div>
        </div>
      ) : null}
      {holdDawn ? (
        <div className="night-veil">
          <div>
            <h2>入夜</h2>
            <p>每个人按自己的规矩出门。</p>
            <button className="btn go" type="button" onClick={() => setHoldDawn(false)}>跳过</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
