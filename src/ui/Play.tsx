import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import type { TownAudio } from "../audio.ts";
import { deckTallies, findConflicts, publicBundles } from "../game/conflicts.ts";
import { effectCue, latestExecutionFaction } from "../game/cues.ts";
import {
  acknowledgeCoach, acknowledgeReveal, dismissDawn, execute, executeBlock,
  inquire, inquireBlock, setMark, spare, toJudgement,
} from "../game/game.ts";
import { focusAfterDeaths, shownIdentity, type SeatFace } from "../game/identity.ts";
import { membershipLabel } from "../game/roles.ts";
import { campaign } from "../game/scenarios.ts";
import { formatWinRate, isCleanWin, recordLevelResult, victoryMessage, victoryRemark } from "../game/stats.ts";
import type { GameState, Mark, PlayerState } from "../game/types.ts";
import { RoleCard } from "./glyphs.tsx";
import { NightTransition } from "./NightTransition.tsx";
import { CaseSketch } from "./SketchArt.tsx";
import { CardDeal, DawnNotice, dealDuration } from "./MatchOpening.tsx";
import { nightNotices, roundTimeline, seatTestimony } from "./rounds.ts";
import { StreetDialog } from "./StreetScene.tsx";
import { dawnFrames, inquiryFrames, type StreetFrame } from "./street-replay.ts";
import { roleLines, verdictLines } from "../game/voice-scenes.ts";
import { voiceForRole } from "../game/testimony-voice.ts";
import { playSceneLine, prepareSceneVoices, testimonyAudio } from "./testimony-audio.ts";

type DragState = { id: string; pointer: number; x: number; y: number; start: number; moved: boolean; over: boolean };
type Cutscene = "deal" | "night" | "attack";

const phaseNames = { inquiry: "问询", execution: "处刑", dawn: "黎明", reveal: "公示", ended: "结案" };
const markLabels: Record<Mark, string> = { trusted: "可信", suspect: "可疑", none: "清除标记" };
const sceneNames = { deal: "洗牌", night: "入夜", attack: "夜半惊声" };
const logNames = { dawn: "黎明", inquiry: "口供", execution: "公示", spare: "跳过处刑", note: "备忘" };
const symbolPaths = {
  map: "M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15m6-12v15",
  book: "M12 6c-3-2-6-2-9-1v13c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zm0 0v13",
  dawn: "M3 18h18M7 15a5 5 0 0110 0M12 3v3M4.5 7.5l2 2m13-2-2 2",
  moon: "M17 16A8 8 0 0 1 9 5a8 8 0 1 0 10 10z",
  inquiry: "M4 5h16v10H9l-5 4zm4 4h8m-8 3h5",
  execution: "M12 3v17M7 20h10M5 7h14M5 7l-3 7h6zm14 0-3 7h6z",
  spare: "M5 7h6l5 5-5 5H5m13-10v10",
  note: "M5 3h14v18H5zm3 5h8m-8 4h8m-8 4h5",
  alert: "M12 4l9 16H3zm0 5v4m0 3h.01",
  verified: "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zm-3 9 2 2 4-5",
  drop: "M12 4v11m-4-4 4 4 4-4M6 20h12",
  guide: "M9 18h6m-5 3h4M8.5 14.5a6 6 0 1 1 7 0L15 16H9zM3 9H1m22 0h-2M5 3 3 1m16 2 2-2",
};

function BoardSymbol({ name }: { name: keyof typeof symbolPaths }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={symbolPaths[name]} /></svg>;
}

const unknownFace: SeatFace = { faction: "unknown", role: "unknown", label: "?" };

export function Play({
  game, audio, soundControl, onChange, onHelp, onExit, onPause, onRestart, onNext, showOpening, inquiryShow,
}: {
  game: GameState;
  audio: TownAudio;
  soundControl: ReactNode;
  onChange: (next: GameState) => void;
  onHelp: () => void;
  onExit: () => void;
  onPause: () => void;
  onRestart: () => void;
  onNext: { label: string; run: () => void } | null;
  showOpening: boolean;
  inquiryShow: boolean;
}) {
  const [focus, setFocus] = useState(() => focusAfterDeaths(game.players));
  const [over, setOver] = useState(false);
  const [ghost, setGhost] = useState<{ id: string; x: number; y: number } | null>(null);
  const [cutscene, setCutscene] = useState<Cutscene | null>(showOpening ? "deal" : null);
  const [announced, setAnnounced] = useState(0);
  const [reviewing, setReviewing] = useState(false);
  const [markedSeat, setMarkedSeat] = useState<PlayerState | null>(null);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [guidePrompt, setGuidePrompt] = useState(false);
  const [seatNote, setSeatNote] = useState<string | null>(null);
  const [street, setStreet] = useState<{ title: string; frames?: StreetFrame[]; testimony?: boolean } | null>(null);
  const [leftCapacity, setLeftCapacity] = useState(6);
  const lastTap = useRef<{ id: string; time: number } | null>(null);
  const wasDragged = useRef(false);
  const drag = useRef<DragState | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLElement>(null);
  const noteBox = useRef<HTMLDivElement>(null);
  const timeline = useRef<HTMLDivElement>(null);
  const heardEntries = useRef(game.log.length);
  const isDawn = game.modal === "dawn";
  const review = reviewing && game.modal === "end";
  const night = game.nightsResolved;
  const notices = useMemo(() => nightNotices(game.deaths, game.players), [game.deaths, game.players]);
  const tonight = notices.filter((notice) => notice.night === night);
  const pending = isDawn ? tonight.slice(announced) : [];
  const unpublished = new Set(pending.slice(cutscene ? 0 : 1).map((notice) => notice.personId));
  const focusPlayer = cutscene || unpublished.has(focus) ? undefined : game.players.find((player) => player.id === focus) ?? game.players[0];
  const attack = game.deaths.some(entry => entry.night === night);
  const selected = focusPlayer ? shownIdentity(focusPlayer, review) : null;
  const levelRecord = useMemo(() => {
    if (game.modal !== "end" || game.status === "playing" || game.guidance) return null;
    return recordLevelResult(game.scenario.id, game.status === "won", game.matchId);
  }, [game.modal, game.status, game.matchId, game.scenario.id, game.guidance]);
  const phase = cutscene ? sceneNames[cutscene] : review ? "复盘"
    : isDawn ? tonight.length ? "死亡公布" : "黎明" : phaseNames[game.phase];
  const artIndex = campaign.findIndex((scenario) => scenario.id === game.scenario.id) + 1;
  const canDrag = game.phase === "inquiry" || game.phase === "execution";
  const blocked = (!!game.modal && !review) || !!cutscene || !!markedSeat || rosterOpen || guidePrompt || !!street;
  const step = game.scenario.tutorial?.[game.tutorialStep];
  const used = game.inquiredToday.length;
  const quota = used + game.inquiriesLeft;
  const middle = leftCapacity;
  const left = game.players.slice(0, middle);
  const right = game.players.slice(middle);
  const guidance = game.guidance === "active";
  const tallies = deckTallies(game);
  const overflow = tallies.find((row) => row.overflow);
  const seats = useMemo(() => game.players.map((player) => player.seat), [game.players]);
  const houses = useMemo(() => game.players.map(({ id, seat }) => ({ id, seat })), [game.players]);
  const rounds = roundTimeline(game, notices, announced, !cutscene);
  const conflicts = useMemo(() => guidance ? findConflicts(publicBundles(game), (id) => {
    const player = game.players.find((item) => item.id === id);
    return player ? `${player.seat}号` : id;
  }, game.archives) : [], [game, guidance]);
  const focusedConflicts = focusPlayer ? conflicts.filter((item) => {
    const seat = `${focusPlayer.seat}号`;
    return item.leftTitle.startsWith(seat) || item.rightTitle.startsWith(seat);
  }) : [];
  const conflictsHere = (focusedConflicts.length ? focusedConflicts : conflicts).slice(0, 3);
  const notedPlayer = !blocked ? game.players.find((player) => player.id === seatNote) : undefined;
  const notedFace = notedPlayer ? shownIdentity(notedPlayer, review) : null;
  const testimony = notedPlayer ? seatTestimony(game.log, notedPlayer.id) : [];

  useLayoutEffect(() => {
    const column = rail.current;
    const row = column?.querySelector<HTMLElement>(".seat");
    if (!column || !row) return;
    const measure = () => {
      const padding = getComputedStyle(column);
      const gap = Number.parseFloat(getComputedStyle(row.parentElement!).rowGap);
      const height = column.clientHeight - Number.parseFloat(padding.paddingTop) - Number.parseFloat(padding.paddingBottom);
      const fits = Math.floor((height + gap) / (row.offsetHeight + gap));
      setLeftCapacity(Math.max(1, Math.ceil(game.players.length / 2), fits));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(column);
    observer.observe(row);
    measure();
    return () => observer.disconnect();
  }, [game.players.length]);

  useLayoutEffect(() => {
    const root = board.current;
    const panel = noteBox.current;
    const anchor = notedPlayer && root?.querySelector<HTMLElement>(`[data-seat="${notedPlayer.seat}"]`);
    const center = root?.querySelector(".center");
    if (!root || !panel || !anchor || !center) return;
    const position = () => {
      const bounds = root.getBoundingClientRect();
      const card = anchor.getBoundingClientRect();
      const middle = center.getBoundingClientRect();
      const top = Math.max(middle.top + 4, Math.min(card.top + 3, middle.bottom - panel.offsetHeight - 4));
      const right = card.left > middle.left;
      panel.dataset.side = right ? "right" : "left";
      panel.style.top = `${top - bounds.top}px`;
      panel.style.left = `${(right ? middle.right - panel.offsetWidth : middle.left) - bounds.left}px`;
      panel.style.setProperty("--note-arrow", `${Math.max(12, Math.min(panel.offsetHeight - 12, card.top + card.height / 2 - top))}px`);
    };
    const closeOutside = (event: globalThis.PointerEvent) => {
      if (!(event.target instanceof Element) || event.target.closest(".seat, .seat-note, [data-keep-seat-note]")) return;
      if (!event.target.closest("button, a[href], summary, input, select")) audio.interact("close");
      setSeatNote(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      audio.interact("close");
      setSeatNote(null);
    };
    const observer = new ResizeObserver(position);
    observer.observe(root);
    observer.observe(panel);
    root.addEventListener("scroll", position, true);
    document.addEventListener("pointerdown", closeOutside, true);
    document.addEventListener("keydown", escape);
    position();
    return () => {
      observer.disconnect();
      root.removeEventListener("scroll", position, true);
      document.removeEventListener("pointerdown", closeOutside, true);
      document.removeEventListener("keydown", escape);
    };
  }, [audio, notedPlayer?.id, notedPlayer?.seat, middle]);

  const publishedDeath = focusAfterDeaths(game.players);
  const seenDeath = useRef(publishedDeath);
  useEffect(() => {
    if (!publishedDeath || publishedDeath === seenDeath.current) return;
    const person = game.players.find((item) => item.id === publishedDeath);
    if (!person || person.alive) return;
    seenDeath.current = publishedDeath;
    setFocus(publishedDeath);
  }, [game.players, publishedDeath]);

  useEffect(() => {
    const person = game.players.find((item) => item.id === focus);
    if (!person || person.alive || cutscene) return;
    board.current?.querySelector(`[data-seat="${person.seat}"]`)?.scrollIntoView({ block: "nearest" });
  }, [focus, cutscene, game.players]);

  const musicScene = game.modal === "end" && game.status === "won" ? "win" : cutscene || isDawn ? "night" : "match";
  useEffect(() => { audio.setScene(musicScene); }, [audio, musicScene]);

  const ducked = !!cutscene || isDawn || !!street?.frames || game.modal === "reveal" || (game.modal === "end" && game.status !== "won");
  useEffect(() => { audio.setDucked(ducked); }, [audio, ducked]);

  const cue = effectCue({ cutscene, dawn: isDawn, announcement: announced, modal: game.modal,
    status: game.status, executedFaction: latestExecutionFaction(game) });
  const cutsceneTime = cutscene === "deal" ? dealDuration : cutscene === "night" ? 2700 : 790;
  useEffect(() => {
    if (cue) return audio.play(cue, cutscene ? cutsceneTime / 1000 : undefined);
  }, [audio, cue, cutscene, cutsceneTime, night]);

  useEffect(() => {
    if (game.log.length > heardEntries.current && game.log.at(-1)?.kind === "inquiry") audio.play("file");
    heardEntries.current = game.log.length;
  }, [audio, game.log]);

  useEffect(() => {
    if (!cutscene) return;
    const timer = window.setTimeout(() => {
      setCutscene((scene) => scene === cutscene ? afterScene(scene, attack) : scene);
    }, cutsceneTime);
    return () => window.clearTimeout(timer);
  }, [cutscene, cutsceneTime, attack]);

  useEffect(() => {
    const view = timeline.current;
    if (view && (!blocked || isDawn)) view.scrollTop = view.scrollHeight;
  }, [game.log.length, blocked, announced, isDawn, guidance]);

  function advanceCutscene() {
    setCutscene((scene) => scene === cutscene ? afterScene(scene, attack) : scene);
  }

  function applyNight(next: GameState) {
    setSeatNote(null);
    if (next.nightsResolved > night) {
      setAnnounced(0);
      setCutscene("night");
    }
    onChange(next);
  }

  function confirmDeath() {
    audio.interact(pending.length > 1 ? "peek" : "confirm");
    if (pending.length > 1) {
      setAnnounced((count) => count + 1);
    }
    else onChange(dismissDawn(game));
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
    if (!current.moved) return;
    if (!document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-drop]")) {
      audio.interact("return");
      return;
    }
    setFocus(person.id);
    audio.interact("drop");
    if (game.phase === "inquiry" && !inquireBlock(game, person.id)) collectTestimony(person.id);
    if (game.phase === "execution" && !executeBlock(game, person.id)) onChange(execute(game, person.id));
  }

  const stopNarration = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => stopNarration.current?.(), [game.phase, inquiryShow]);
  function collectTestimony(id: string) {
    const next = inquire(game, id);
    if (next === game) return;
    setSeatNote(null);
    onChange(next);
    const entry = next.log.at(-1)!;
    if (inquiryShow) showTestimony(entry);
    else {
      const dialogue = inquiryFrames(entry).flatMap(f => f.speech ? [testimonyAudio(f.speech)] : []);
      stopNarration.current = audio.playVoice(dialogue.every(d => d.clips.length) ? dialogue.flatMap(d => d.clips) : [],
        dialogue.map(d => d.text).join(" "), () => {});
    }
  }

  function showTestimony(entry: GameState["log"][number]) {
    const speaker = houses.find((house) => house.id === entry.playerId);
    if (!speaker) return;
    const frames = inquiryFrames(entry, entry.testimony ? undefined : game.spoken[speaker.id]);
    setStreet({ title: `${speaker.seat} 号口供重演`, frames, testimony: true });
  }

  function toggleGuidance() {
    if (guidance) onChange({ ...game, guidance: "used" });
    else if (game.guidance) onChange({ ...game, guidance: "active" });
    else setGuidePrompt(true);
  }

  function renderSeat(person: PlayerState) {
    const concealDeath = cutscene === "deal" || unpublished.has(person.id);
    const view = concealDeath ? unknownFace : shownIdentity(person, review);
    const dead = !concealDeath && !person.alive;
    const active = focusPlayer?.id === person.id;
    const mark = game.marks[person.id] ?? "none";
    const canDrop = game.phase === "inquiry" ? !inquireBlock(game, person.id)
      : game.phase === "execution" ? !executeBlock(game, person.id) : false;
    return (
      <button
        key={person.id}
        data-seat={person.seat}
        data-sound="manual"
        data-lifted={ghost?.id === person.id}
        type="button"
        className={active ? "seat on" : "seat"}
        aria-pressed={active}
        aria-expanded={notedPlayer?.id === person.id}
        aria-label={`${person.seat}号，${view.role === "unknown" ? "身份未知" : view.label}${dead ? (person.died?.cause === "execution" ? "，已处刑" : "，已死亡") : ""}${mark !== "none" ? `，标记${markLabels[mark]}` : ""}`}
        onClick={(event) => {
          if (event.detail !== 0 && wasDragged.current) return;
          setFocus(person.id);
          const previous = lastTap.current;
          if (canDrag && event.detail !== 0 && previous?.id === person.id && event.timeStamp - previous.time <= 380) {
            lastTap.current = null;
            setSeatNote(null);
            audio.interact("open");
            setMarkedSeat(person);
          } else {
            lastTap.current = event.detail === 0 ? null : { id: person.id, time: event.timeStamp };
            audio.interact(seatNote === person.id ? "close" : person.testimonyNight || dead ? "peek" : "seat");
            setSeatNote((shown) => shown === person.id ? null : person.id);
          }
        }}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          wasDragged.current = false;
          if (!canDrop) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { id: person.id, pointer: event.pointerId, x: event.clientX, y: event.clientY, start: event.timeStamp, moved: false, over: false };
        }}
        onPointerMove={(event) => {
          const current = drag.current;
          if (!current || current.pointer !== event.pointerId || current.id !== person.id) return;
          if (!current.moved) {
            if (event.pointerType === "touch" && event.timeStamp - current.start < 160) return;
            if (Math.hypot(event.clientX - current.x, event.clientY - current.y) < 6) return;
            audio.interact("lift");
            setSeatNote(null);
          }
          current.moved = true;
          wasDragged.current = true;
          lastTap.current = null;
          setGhost({ id: person.id, x: event.clientX, y: event.clientY });
          const inside = !!document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-drop]");
          if (inside && !current.over) audio.interact("ready");
          current.over = inside;
          setOver(inside);
        }}
        onPointerUp={(event) => finishDrop(event, person)}
        onPointerCancel={(event) => clearDrag(event.pointerId)}
        onLostPointerCapture={(event) => clearDrag(event.pointerId)}
      >
        <RoleCard faction={view.faction} role={view.role} seat={person.seat} dead={dead} cross={person.died?.cause === "execution" ? "x" : "slash"} label={view.label} />
        {mark !== "none" && <span aria-hidden="true" className="seat-mark" data-mark={mark}>{mark === "trusted" ? "可信" : "可疑"}</span>}
      </button>
    );
  }

  const dragPlayer = ghost ? game.players.find((person) => person.id === ghost.id) : undefined;
  const dragView = dragPlayer ? shownIdentity(dragPlayer) : null;
  const announcedDeath = pending[0] ? game.players.find((person) => person.id === pending[0]?.personId) : undefined;
  const announcedFace = announcedDeath ? shownIdentity(announcedDeath) : undefined;
  const execution = [...game.deaths].reverse().find((death) => death.cause === "execution");
  const executedPlayer = game.players.find((person) => person.id === execution?.playerId);
  const executedFace = executedPlayer ? shownIdentity(executedPlayer) : null;
  const cleanWin = game.status === "won" && isCleanWin(game.deaths, game.players);
  const publicRole = game.modal === "reveal" && executedFace?.role !== "unknown" ? executedFace?.role : undefined;
  const verdict = !review && game.modal === "end" ? verdictLines[game.status === "won" ? cleanWin ? "clean" : "won" : "lost"] : "";
  const sceneLine = cutscene ? (cutscene === "attack" ? "啊！" : "") : publicRole ? roleLines[publicRole][1] : verdict;
  const castVoice = publicRole && !cutscene ? voiceForRole(publicRole) : "town";
  useEffect(() => {
    if (cutscene === "night") prepareSceneVoices(audio);
    if (!sceneLine) return;
    let stop: (() => void) | undefined;
    const cue = window.setTimeout(() => { stop = playSceneLine(audio,castVoice,sceneLine); }, cutscene === "attack" ? 65 : 180);
    return () => { window.clearTimeout(cue); stop?.(); };
  }, [audio,cutscene,sceneLine,castVoice,night,executedPlayer?.id]);

  return (
    <div ref={board} className="match" data-phase={game.phase} data-dealing={cutscene === "deal"}
      onClickCapture={(event) => {
        if (!(event.target instanceof Element) || !event.target.closest(".seat")) lastTap.current = null;
      }}>
      <header className="match-head" inert={blocked}>
        <button className="btn ghost match-exit" type="button" data-sound="close" onClick={onPause}><BoardSymbol name="map" />关卡</button>
        <div className="match-title">
          <span aria-hidden="true" className="match-emblem">
            <CaseSketch motif={artIndex || (game.scenario.id === "tutorial" ? 0 : "free")} />
          </span>
          <div><h1>{game.scenario.title}</h1><p>{isDawn ? `第 ${night} 夜` : `第 ${game.day + 1} 日`} <span aria-hidden="true">·</span> 存活 {game.players.filter((person) => person.alive).length + unpublished.size}</p></div>
        </div>
        <div className="match-tools">
          {game.status === "playing" ? <button className="btn ghost match-guide" type="button" aria-pressed={guidance} aria-haspopup={!game.guidance ? "dialog" : undefined} onClick={toggleGuidance}><BoardSymbol name="guide" />指引</button> : null}
          <button className="btn ghost match-help" type="button" onClick={onHelp}><BoardSymbol name="book" />图鉴</button>
        </div>
      </header>

      <aside ref={rail} className="rail rail-left" aria-label="左侧座位" inert={blocked}><div className="seat-list">{left.map(renderSeat)}</div></aside>
      <main className={over ? "center drop hot" : "center drop"} data-drop="true" inert={blocked}>
        <header className="flow-head">
          {focusPlayer && selected && !focusPlayer.alive ? (
            <div className="flow-identity">
              <RoleCard faction={selected.faction} role={selected.role} seat={focusPlayer.seat} dead cross={focusPlayer.died?.cause === "execution" ? "x" : "slash"} label={selected.role === "unknown" ? undefined : selected.label} />
              <h2>{focusPlayer.seat} 号 · {selected.role === "unknown" ? "身份未明" : selected.label}</h2>
            </div>
          ) : (
            <div className="flow-heading"><span className="flow-heading-icon"><BoardSymbol name="note" /></span><div><h2>流程记录</h2><p>{selected && focusPlayer ? `${focusPlayer.seat} 号 · ${selected.role === "unknown" ? "身份待查" : selected.label}` : "选择座位查看"}</p></div></div>
          )}
          {canDrag || review ? <div className="flow-tools">
            <button className="btn ghost" type="button" data-sound="map" aria-haspopup="dialog" onClick={() => setStreet({ title: "小镇街区图" })}>街区图</button>
            <button className="btn ghost" type="button" aria-haspopup="dialog" onClick={() => setRosterOpen(true)}>名册</button>
            {canDrag && focusPlayer ? <button className="btn ghost" type="button" aria-haspopup="dialog" onClick={() => setMarkedSeat(focusPlayer)}>标记</button> : null}
          </div> : null}
          {focusPlayer && !focusPlayer.alive ? <p className="flow-identity-cause">{deathCaption(focusPlayer, notices)}</p> : null}
        </header>
        {review ? <p className="coach-line">复盘中。座位显示真实身份，夜里死了谁、白天问过什么，都留在记录里。</p> : null}
        {step && game.status === "playing" && !game.modal ? <p className="coach-line">{step.body}</p> : null}
        <div className="flow-scroll" ref={timeline} role="log" aria-label="按昼夜归档的流程记录" aria-relevant="additions" tabIndex={0}>
          {rounds.map((round) => {
            const label = `第 ${round.number} ${round.period === "night" ? "夜" : "日"}`;
            return <section className="flow-day" key={`${round.period}-${round.number}`} data-period={round.period} aria-label={label}>
              <h3 className="day-divider"><span><BoardSymbol name={round.period === "night" ? "moon" : "dawn"} />{label}</span></h3>
              {round.period === "night" ? <>
                {round.peaceful ? <article className="flow-entry" data-kind="dawn"><h4>平安夜</h4><p>这一夜无人遇害。</p></article> : null}
                {round.notices.map((notice) => {
                  const person = game.players.find((item) => item.id === notice.personId);
                  const face = person ? shownIdentity(person, review) : undefined;
                  return <article className="flow-entry" data-kind="dawn" data-selected={notice.personId === focusPlayer?.id} key={notice.personId}>
                    <h4><BoardSymbol name="moon" />{notice.seat} 号 · {face && face.role !== "unknown" ? face.label : "死亡公布"}</h4>
                    <p className="death-cause">死因 · {notice.cause}</p>
                    <button type="button" className="street-replay-link" data-sound="replay" onClick={() => setStreet({ title: "黎明现场", frames: dawnFrames(notice.night, notice) })}>回看现场</button>
                  </article>;
                })}
              </> : round.entries.map(({ source, claim, claimText, lines, repeated }, index) => {
                const seat = game.players.find((person) => person.id === source.playerId)?.seat;
                return <article className="flow-entry" data-kind={source.kind} data-selected={source.playerId === focusPlayer?.id} key={index}>
                  <h4><BoardSymbol name={source.kind} />{seat ? `${seat} 号 · ` : ""}{claim ? <span title={claim === "荣誉镇民" ? undefined : claimText}>{claim === "荣誉镇民" ? "荣誉镇民 · 已证实" : `自称${claim}`}</span> : logNames[source.kind]}</h4>
                  {lines.length ? <p>{lines.join("\n")}</p> : null}
                  {repeated.length ? <details className="flow-history"><summary>较早口供 · {repeated.length}</summary><p>{repeated.join("\n")}</p></details> : null}
                  {source.kind === "inquiry" && <button type="button" className="street-replay-link" data-sound="replay" onClick={() => showTestimony(source)}>回放口供</button>}
                </article>;
              })}
            </section>;
          })}
          {guidance && !isDawn ? <section className="conflict-log" aria-label="交叉核验">
            <h3><BoardSymbol name="alert" />交叉核验</h3>
            {overflow ? <p>{overflow.name} 超出名册</p> : null}
            {conflictsHere.map((item) => <p key={item.id}>{item.reason}</p>)}
            {!overflow && !conflictsHere.length ? <p>当前记录暂无可核验的矛盾。</p> : null}
          </section> : null}
        </div>
        {over ? <div className="drop-feedback" aria-hidden="true"><span><BoardSymbol name="drop" />松手{phase}</span></div> : null}
      </main>
      <aside className="rail rail-right" aria-label="右侧座位" inert={blocked}><div className="seat-list">{right.map(renderSeat)}</div></aside>

      {notedPlayer && notedFace ? <div ref={noteBox} className="seat-note" role="region" aria-label={`${notedPlayer.seat}号档案`}>
        <div className="seat-note-paper" tabIndex={0}>
          <header><strong>{notedPlayer.seat}号</strong>{notedFace.role === "unknown" ? null : <span>{notedPlayer.alive && !review && !notedPlayer.revealed ? "自称" : ""}{notedFace.label}{notedFace.role === "bystander" && notedPlayer.alive ? " · 已证实" : ""}</span>}</header>
          {!notedPlayer.alive ? <p className="seat-note-death">{notedPlayer.died?.night ? `第 ${notedPlayer.died.night} 夜 · ` : notedPlayer.died ? `第 ${notedPlayer.died.day + 1} 日 · ` : ""}{deathCaption(notedPlayer, notices)}</p> : null}
          {!testimony.length && notedPlayer.alive ? <p>{notedFace.role === "unknown" ? "身份还未揭示，拖动到中央区域以问询身份" : "还没有口供记录。"}</p> : null}
          {testimony.map(({ day, claim, lines }, index) => <section key={`${day}-${index}`}>
            <h3>第 {day} 日 · {claim && claim !== "荣誉镇民" && claim !== notedFace.label ? `自称${claim}` : "口供记录"}</h3>
            <p>{lines === null ? "口供与此前一致。" : lines.length ? lines.join("\n") : "未提供行动口供。"}</p>
          </section>)}
          {notedPlayer.alive && game.inquiredToday.includes(notedPlayer.id) ? <p className="seat-note-status">今天已问询此人</p> : null}
        </div>
      </div> : null}

      <footer className="phasebar" inert={blocked}>
        <div className="phase-label" aria-label={game.phase === "inquiry" ? `问询阶段，已问 ${used} 人，共可问 ${quota} 人` : game.phase === "execution" ? "处刑阶段，可处刑 1 人" : `${phase}阶段`}>
          <span className="phase-seal" key={phase}><BoardSymbol name={canDrag ? game.phase === "execution" ? "execution" : "inquiry" : "note"} /></span>
          <div><strong>{phase}</strong>{game.phase === "inquiry" ? <span className="phase-count">{used}/{quota}</span> : null}</div>
          {game.phase === "inquiry" && quota <= 8 ? <span className="phase-pips" aria-hidden="true">{Array.from({ length: quota }, (_, index) => <i data-used={index < used} key={index} />)}</span> : null}
        </div>
        <div className="phase-actions">
          {game.phase === "inquiry" && step?.kind === "tap" ? (
            <button className="btn go" type="button" onClick={() => onChange(acknowledgeCoach(game))}>知道了</button>
          ) : null}
          {game.phase === "inquiry" ? <>
            <button className="btn go" type="button" data-sound="manual" data-keep-seat-note disabled={!focusPlayer || !!inquireBlock(game, focusPlayer.id)} onClick={() => focusPlayer && collectTestimony(focusPlayer.id)}>问询</button>
            <button className="btn ghost" type="button" data-sound="stamp" onClick={() => { setSeatNote(null); onChange(toJudgement(game)); }}>进入处刑</button>
          </> : null}
          {game.phase === "execution" ? <>
            <button className="btn danger" type="button" data-sound="manual" disabled={!focusPlayer || !!executeBlock(game, focusPlayer.id)} onClick={() => focusPlayer && onChange(execute(game, focusPlayer.id))}>处刑</button>
            <button className="btn ghost" type="button" data-sound="skip" onClick={() => applyNight(spare(game))}>跳过</button>
          </> : null}
          {review ? <button className="btn go" type="button" autoFocus onClick={() => setReviewing(false)}>返回结算</button> : null}
          {soundControl}
        </div>
      </footer>

      {rosterOpen ? (
        <div className="overlay" data-sound="backdrop" onClick={() => setRosterOpen(false)} onKeyDown={(event) => {
          if (event.key === "Escape") { audio.interact("close"); setRosterOpen(false); }
        }}>
          <div className="sheet-card match-sheet" role="dialog" aria-modal="true" aria-labelledby="roster-title" onClick={(event) => event.stopPropagation()}>
            <h2 id="roster-title">本局名册</h2>
            {game.scenario.dealMode && <p>本局种子 {game.scenario.seed}</p>}
            <table className="match-roster">
              <thead><tr><th scope="col">角色</th><th scope="col">名额</th><th scope="col">已证实</th><th scope="col">仅自称</th></tr></thead>
              <tbody>{tallies.map((row) => <tr key={row.role} data-overflow={guidance && row.overflow}>
                <th scope="row">{row.name}<small className="roster-membership">{membershipLabel(row.role)}</small>{guidance && row.overflow ? <small>超出名册</small> : null}</th>
                <td>{row.deck}</td><td>{row.confirmed}</td><td>{row.claims}</td>
              </tr>)}</tbody>
            </table>
            <button className="btn go" type="button" data-sound="close" autoFocus onClick={() => setRosterOpen(false)}>关闭</button>
          </div>
        </div>
      ) : null}

      {markedSeat ? (
        <div className="overlay" data-sound="backdrop" onClick={() => setMarkedSeat(null)} onKeyDown={(event) => {
          if (event.key === "Escape") { audio.interact("close"); setMarkedSeat(null); }
        }}>
          <div className="sheet-card match-sheet" role="dialog" aria-modal="true" aria-labelledby="mark-title" onClick={(event) => event.stopPropagation()}>
            <h2 id="mark-title">{markedSeat.seat} 号 · 身份标记</h2>
            <div className="sheet-actions">
              {(["trusted", "suspect", "none"] as const).map((mark) => (
                <button key={mark} className="btn ghost" data-sound="manual" autoFocus={mark === "trusted"} type="button" onClick={() => {
                  audio.interact(mark === "none" ? "erase" : "mark");
                  onChange(setMark(game, markedSeat.id, mark));
                  setMarkedSeat(null);
                }}>{markLabels[mark]}</button>
              ))}
            </div>
            <button className="btn ghost" type="button" data-sound="close" onClick={() => setMarkedSeat(null)}>关闭</button>
          </div>
        </div>
      ) : null}

      {guidePrompt ? <div className="overlay" data-sound="backdrop" onClick={() => setGuidePrompt(false)} onKeyDown={(event) => {
        if (event.key === "Escape") { audio.interact("close"); setGuidePrompt(false); }
      }}>
        <div className="sheet-card match-sheet guide-sheet" role="dialog" aria-modal="true" aria-labelledby="guide-title" onClick={(event) => event.stopPropagation()}>
          <h2 id="guide-title">开启指引</h2>
          <p>显示口供冲突和超出名册的身份。</p>
          <p>开启后，本局不计入结算成就、胜率和连胜，关闭指引也不会恢复计入资格。</p>
          <div className="sheet-actions">
            <button className="btn ghost" type="button" data-sound="close" autoFocus onClick={() => setGuidePrompt(false)}>取消</button>
            <button className="btn go" type="button" data-sound="phase" onClick={() => { setGuidePrompt(false); onChange({ ...game, guidance: "active" }); }}>开启指引</button>
          </div>
        </div>
      </div> : null}

      {ghost && dragPlayer && dragView ? <div className="ghost-card" style={{ left: ghost.x, top: ghost.y }} aria-hidden="true">
        <RoleCard faction={dragView.faction} role={dragView.role} seat={dragPlayer.seat} label={dragView.label} />
      </div> : null}
      {cutscene === "deal" ? <CardDeal board={board} seats={seats} onSkip={advanceCutscene} /> : null}
      {cutscene && cutscene !== "deal" ? <NightTransition key={`${night}-${cutscene}`} stage={cutscene} night={night} snow={game.scenario.id.startsWith("blizzard-")} onSkip={advanceCutscene} /> : null}
      {isDawn && !cutscene ? <DawnNotice
        key={`${night}-${announced}`}
        audio={audio}
        board={board}
        houses={houses}
        night={night}
        notice={pending[0]}
        identity={announcedFace}
        progress={tonight.length > 1 ? `${announced + 1}/${tonight.length}` : ""}
        endReason={pending.length <= 1 ? game.endReason : ""}
        onConfirm={confirmDeath}
      /> : null}
      {street && <StreetDialog audio={audio} houses={houses} title={street.title} frames={street.frames} focus={focus} onClose={() => setStreet(null)}
        notices={street.testimony ? rounds.flatMap((round) => round.period === "night" ? round.notices : []) : undefined}
        onSelect={(id) => { audio.interact("peek"); setFocus(id); setSeatNote(id); setStreet(null); }}/>}
      {game.modal === "reveal" && executedPlayer && executedFace && !cutscene ? (
        <div className="overlay">
          <div className="sheet-card match-sheet reveal-sheet" role="dialog" aria-modal="true" aria-labelledby="reveal-title">
            <h2 id="reveal-title">身份公示</h2>
            <RoleCard faction={executedFace.faction} role={executedFace.role} seat={executedPlayer.seat} dead cross="x" big label={executedFace.label} />
            {publicRole && <p className="cast-subtitle">{executedFace.label}　“{roleLines[publicRole][1]}”</p>}
            {game.revealText.split("\n").filter((line) => line.trim() && !/口供|遗言/.test(line)).map((line, index) => <p className="bubble" key={index}>{line}</p>)}
            <button className="btn go" type="button" data-sound="manual" autoFocus onClick={() => applyNight(acknowledgeReveal(game))}>
              {game.pendingNight ? "进入黑夜" : "查看结局"}
            </button>
          </div>
        </div>
      ) : null}
      {game.modal === "end" && !cutscene && !review && game.status === "won" ? (
        <Settlement won
          title="找出黑手党"
          message={victoryMessage(cleanWin)}
          record={levelRecord}
          remark={levelRecord ? victoryRemark(levelRecord, cleanWin) : "指引局 · 本局未计入成就、胜率和连胜"}
          actions={<>
            <button className="btn go settlement-primary" type="button" onClick={onRestart}>重玩本关</button>
            <div className="sheet-actions">
              <button className="btn ghost" type="button" onClick={() => setReviewing(true)}>复盘</button>
              {onNext ? <button className="btn go" type="button" autoFocus onClick={onNext.run}>{onNext.label}</button> : null}
              <button className="btn ghost" type="button" autoFocus={!onNext} onClick={onExit}>退出</button>
            </div>
          </>}
        />
      ) : null}
      {game.modal === "end" && !cutscene && !review && game.status !== "won" ? (
        <Settlement won={false}
          title="你输了"
          message={game.endReason}
          record={levelRecord}
          remark={game.guidance ? "指引局 · 本局未计入成就、胜率和连胜" : undefined}
          actions={<>
            <div className="end-grid">
              {game.players.map((person) => {
                const face = shownIdentity(person, true);
                return <article key={person.id}>
                  <RoleCard faction={face.faction} role={face.role} seat={person.seat} dead={!person.alive} cross={person.died?.cause === "execution" ? "x" : "slash"} label={face.label} />
                </article>;
              })}
            </div>
            <div className="sheet-actions">
              <button className="btn ghost" type="button" onClick={() => setReviewing(true)}>复盘</button>
              <button className="btn ghost" type="button" autoFocus={!onNext} onClick={onRestart}>再来</button>
              {onNext ? <button className="btn go" type="button" autoFocus onClick={onNext.run}>{onNext.label}</button> : null}
              <button className="btn ghost" type="button" onClick={onExit}>返回</button>
            </div>
          </>}
        />
      ) : null}
    </div>
  );
}

function deathCaption(person: PlayerState, notices: { personId: string; cause: string }[]): string {
  if (person.died?.cleaned && !person.revealed) {
    const cause = notices.find((notice) => notice.personId === person.id)?.cause;
    return cause ? `死因 · ${cause}` : "公开身份已被抹去。";
  }
  if (person.died?.cause === "execution") return "死因 · 被镇长处刑。";
  const cause = notices.find((notice) => notice.personId === person.id)?.cause;
  return cause ? `死因 · ${cause}` : "身份已经公开。";
}

function Settlement({ won, title, message, record, remark, actions }: {
  won: boolean;
  title: string;
  message: string;
  record: { games: number; wins: number; streak: number } | null;
  remark?: string;
  actions: ReactNode;
}) {
  return (
    <div className="overlay">
      <div className="sheet-card match-sheet settlement" role="dialog" aria-modal="true" aria-labelledby="settlement-title">
        <header className="settlement-heading" data-won={won}>
          <div><p className="sheet-kicker">结案报告</p><h2 id="settlement-title">{title}</h2></div>
          <svg className="verdict-seal" viewBox="0 0 56 56" aria-hidden="true">
            <circle cx="28" cy="28" r="24"/><circle className="seal-inner" cx="28" cy="28" r="20.5"/>
            {won ? <path d="m16 28 8 8 16-18"/> : <path d="M16 18h24v16H29l-7 6v-6h-6ZM21 26h14"/>}
          </svg>
        </header>
        {message ? <p className="settlement-message">{message}</p> : null}
        {record ? <dl className="settlement-stats">
          <div><dt>本关胜率</dt><dd>{formatWinRate(record)}</dd></div>
          <div><dt>对局数</dt><dd>{record.games}</dd></div>
          <div><dt>胜利数</dt><dd>{record.wins}场</dd></div>
          <div><dt>连胜次数</dt><dd>{record.streak}</dd></div>
        </dl> : null}
        {remark ? <p className="settlement-remark">{remark}</p> : null}
        {actions}
      </div>
    </div>
  );
}

function afterScene(scene: Cutscene | null, attack: boolean): Cutscene | null {
  if (scene === "deal") return "night";
  return scene === "night" && attack ? "attack" : null;
}
