import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { TownAudio } from "../audio.ts";
import type { StreetFrame, StreetMark } from "./street-replay.ts";
import type { NightNotice } from "./rounds.ts";
import { testimonyAudio } from "./testimony-audio.ts";
import { streetWalk } from "./street-walk.ts";
import { nightDistrict } from "./NightPanorama.tsx";
import "./street-scene.css";

export interface Address { id: string; seat: number }
type Lot = Address & { x: number; y: number };

const signs: Record<StreetMark, string> = {
  lamp: "M-5 5h10M-4 3l-1-8H5L4 3ZM-3-6q0-6 6 0",
  eye: "M-9 0Q0-11 9 0Q0 11-9 0ZM-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0",
  lens: "M2 2l6 6M4-2a6 6 0 1 0-12 0a6 6 0 1 0 12 0",
  shield: "M0-9l7 3v5q0 6-7 10q-7-4-7-10v-5Z",
  bar: "M-7-7h14v14H-7ZM-4 4l8-8",
  exchange: "M-8-3H7L3-7M8 3H-7l4 4",
  scene: "M0-8v10M0 5v2M-8 7h-2v-15h3M8 7h2v-15H7",
};

const signatures: Record<StreetMark, React.ReactNode> = {
  lamp: <><ellipse cx="-1" cy="2" rx="24" ry="5"/><path d="M-19 7q16 5 34-1"/></>,
  eye: <><path className="sight-cone" d="M12 1-27-9l8-16Z"/><path d="M-21-17q3-6 9-7"/></>,
  lens: <><circle cx="-13" cy="-8" r="8"/><path d="m-7-2 7 7M-18-9q0-4 4-4"/></>,
  shield: <><path d="M-22-5v-13q13-1 20-8 8 7 20 8v13q-3 11-20 16Q-18 7-22-5Z"/><path d="m-10-5 6 6 12-13"/></>,
  bar: <><path d="m-19 1 35-7m-35 3 35-7M-17-5v13M14-11V3"/><path d="m-12-2 2-5m6 4 2-5m6 3 2-5"/></>,
  exchange: <><path d="M-23-4q-9-17 8-23l-5-2m5 2-2 6M14-2q10 9 20-5l-6 1m6-1 1 5"/></>,
  scene: <><path d="M-29-13v-6h7m-7 19v6h7M14-19h7v6M14 6h7V0"/><path className="scene-thread" d="m-27 2 45-10"/></>,
};

function StreetHouse({ lot, lit, origin, mark, delay, onSelect }: { lot: Lot; lit: boolean; origin: boolean; mark?: StreetMark; delay: number; onSelect?: (id: string) => void }) {
  const variant = (lot.seat - 1) % 3;
  return <g className="street-house" style={{ "--arrival": `${delay}ms` } as CSSProperties} transform={`translate(${lot.x} ${lot.y})`} data-lit={lit} data-origin={origin} data-address={lot.seat}
    role={onSelect ? "button" : undefined} tabIndex={onSelect ? 0 : undefined} data-sound={onSelect ? "manual" : undefined} aria-label={onSelect ? `选择 ${lot.seat} 号住所` : undefined}
    onClick={onSelect && (() => onSelect(lot.id))} onKeyDown={onSelect && ((event) => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(lot.id); }
    })}>
    <title>{lot.seat} 号住所</title>
    <rect className="house-hit" x="-42" y="-54" width="84" height="63" rx="6"/>
    {(lit || origin) && <ellipse className="house-halo" rx="41" ry="30" cy="-22"/>}
    <path className="house-cast" d="m-23-1 44-9 16 7-24 8-27 1Z"/>
    <ellipse className="house-shadow" cx="3" cy="1" rx="32" ry="6"/>
    <g className="street-garden" aria-hidden="true">
      <path d="M-39 0v-14m-3 3 3 2 4-3M-32 1v-9M-37 0l7 1"/>
      <path d="M31-2v-7m5 5v-8m-6 7 9-4"/>
    </g>
    <path className="house-doorstep" d="M-5 0h9l3 8H-8Z"/>
    <path className="house-side" d="M11-23l16-8v26L11 1Z"/>
    <path className="house-wall" d="M-24-25h35V1h-35Z"/>
    <path className="house-chimney" d="M12-34v-11l5-1 3 1v11Z"/>
    {variant === 0 ? <>
      <path className="house-roof" d="M-28-24l15-15 17-6 25 14-17 8-24-13-11 13Z"/>
      <path className="house-gable" d="M-23-24l11-11 20 11Z"/>
    </> : variant === 1 ? <>
      <path className="house-roof" d="M-27-23l5-12 37-9 14 13-17 8Z"/>
      <path className="house-eave" d="M-25-23h37l16-8M-16-29l24-1"/>
    </> : <>
      <path className="house-roof" d="M-27-25v-6l40-9 16 5v5l-17 7Z"/>
      <path className="house-eave" d="M-25-27l37 1 16-7M-24-15h34l3 4h-40Z"/>
    </>}
    <path className="roof-grain" d={variant === 0 ? "m-6-37 21 12m-11-16 18 11" : "m-15-29 12-3m2-1 17-4m-20 11 12-3"}/>
    <path className="house-masonry" d="M-23-2h7m-4-2h4M5-6h5m-2 2h3"/>
    <path className="house-window" d="M-19-11h8v8h-8ZM16-17l6-3v7l-6 3Z"/>
    <path className="window-mullion" d="M-15-11v8m-4-4h8"/>
    <path className="house-door" d="M-5 0v-11h8V0"/>
    {(lit || origin) && <path className="house-spill" d="M-19-3h8l-7 10-17 2Z"/>}

    {lit && mark && <g className={`house-effect effect-${mark}`} aria-hidden="true">
      {signatures[mark]}
    </g>}
    <text className="house-number" x="-6" y="-13">{lot.seat}</text>
    {lit && mark ? <g className="street-sign" transform="translate(26 -35)">
      <circle r="12"/><path d={signs[mark]} transform="scale(.83)"/>
    </g> : null}
  </g>;
}

function StreetTrail({ walk }: { walk: ReturnType<typeof streetWalk> }) {
  const figure = useRef<SVGGElement>(null);
  useLayoutEffect(() => {
    const el = figure.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const movement = el.animate(walk.stops.map(({x,y,time}) => ({
      transform: `translate(${x}px, ${y}px)`, offset: time / walk.duration,
    })), { duration: walk.duration, delay: walk.departMs, fill: "both" });
    return () => movement.cancel();
  }, [walk]);
  return <g className="street-trail" aria-hidden="true">
    {walk.prints.map((p,i) => <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${p.angle})`}>
      <path className="trail-print" style={{animationDelay: `${p.time}ms`}} d="M-2-.85h.85v1.7H-2zM-.5-1.05Q2.6-1.6 2.7 0T-.5 1Z"/>
    </g>)}
    <g ref={figure} className="street-walker"><g className="walker-vanish" style={{ "--walk-end": `${walk.arrival}ms` } as CSSProperties}>
      <ellipse cx="0" cy="1" rx="4.6" ry="1.65" fill="#0d1d21" opacity=".8"/>
      <g transform="scale(1.22)"><g className="walker-coat"><path d="M-2.5-6q2.5-2 5 0l1.5 7-3-1-1 1-3-.6Z" fill="#252f31" stroke="#d1baa0" strokeWidth=".65"/>
      <circle cy="-8.6" r="2.1" fill="#283639" stroke="#dfc79e" strokeWidth=".65"/>
      <path d="m-3-8.8 5.6-.6" stroke="#e2c497" strokeWidth=".85"/>
      <circle cx="4.5" cy="-2" r="3" fill="#f9bc6555"/><circle cx="4.5" cy="-2" r="1.25" fill="#ffdf99"/></g></g>
    </g></g>
  </g>;
}

export function StreetMap({ scenarioId, houses, frame, focus, onSelect }: { scenarioId: string; houses: Address[]; frame?: StreetFrame; focus?: string; onSelect?: (id: string) => void }) {
  const pattern = useId();
  const district = nightDistrict(scenarioId);
  const columns = Math.max(1, Math.ceil(Math.sqrt(houses.length)));
  const rows = Math.ceil(houses.length / columns);
  const width = columns * 96 + 28;
  const height = rows * 78 + 22;
  const lots = useMemo(() => houses.map((house, index) => ({ ...house, x: 62 + index % columns * 96, y: 59 + Math.floor(index / columns) * 78 })), [houses,columns]);
  const routes = useMemo(() => (frame?.routes ?? []).flatMap(({from,to}) => {
    const a=lots.find(l => l.id===from), b=lots.find(l => l.id===to);
    return a && b && a !== b ? [{ from,to,walk: streetWalk(a,b) }] : [];
  }), [lots,frame]);
  const emptyLots = Array.from({length: rows * columns - houses.length}, (_, i) => houses.length + i);
  return <svg className="street-map" data-district={district} data-dawn={!!frame?.dawn} viewBox={`0 0 ${width} ${height}`} role={onSelect ? "group" : "img"} aria-label={`小镇街区，${houses.length} 栋编号住所`}>
    <defs><pattern id={pattern} width="11" height="11" patternUnits="userSpaceOnUse">
      <path d="M0 2h2m4 5h1" stroke="#99b1a7" strokeOpacity=".16" strokeWidth=".8"/>
    </pattern></defs>
    <rect x="-500" width={width+1000} height={height} fill={`url(#${pattern})`}/>
    {emptyLots.map(i => <g key={i} className="street-plaza" transform={`translate(${62+i%columns*96} ${39+Math.floor(i/columns)*78})`} aria-hidden="true">
      <circle r="24"/><circle r="21"/><path d="M-29 0H29M0 29V-29"/>
      {district === "clocktower" ? <><circle className="plaza-face" r="16"/><path d="M0-11V0L9-4"/></>
       : <path className="plaza-face" d="M0-19 4-4 19 0 4 4 0 19-4 4-19 0-4-4Z"/>}
    </g>)}
    {Array.from({ length: columns + 1 }, (_, i) => <path key={i} className="street-lane" d={`M${14 + i * 96} 0v${height}`}/>)}
    {Array.from({ length: rows }, (_, i) => <g key={i}>
      <path className="street-lane" d={`M-500 ${75 + i * 78}h${width+1000}`}/>
      <path className="street-centerline" d={`M-500 ${75 + i * 78}h${width+1000}`}/>
    </g>)}
    {Array.from({ length: rows * columns }, (_, i) => <g key={i} aria-hidden="true"
      className="street-lantern" transform={`translate(${25 + (i%columns)*96} ${65+Math.floor(i/columns)*78})`}>
      <path d="M-2 0h4M0 0v-10m-3 0h6l-3-3Z" stroke="#182a2f" strokeWidth="1.5"/>
      <path d="M-2-9h4l-.5 4h-3Z" fill="#fbd48a"/>
    </g>)}
    {lots.map((lot) => <StreetHouse key={lot.id} lot={lot}
      lit={frame ? frame.homes.includes(lot.id) : lot.id === focus}
      delay={frame?.dawn ? routes.length ? 850 : 180 : routes.find(r => r.to === lot.id)?.walk.arrival ?? 0}
      origin={routes.some((r) => r.from === lot.id)} mark={frame?.mark} onSelect={onSelect}/>)}
    {routes.map(({from,to,walk},i) => frame?.dawn ?
      <path key={i} className="scene-connection" d={walk.path} pathLength="1"/> :
      <StreetTrail key={`${from}-${to}-${i}`} walk={walk}/>)}
  </svg>;
}

export function StreetPlayback({ scenarioId, audio, houses, frames, notices }: { scenarioId: string; audio: TownAudio; houses: Address[]; frames: StreetFrame[]; notices?: NightNotice[] }) {
  const [index, setIndex] = useState(0);
  const [run, setRun] = useState(0);
  const [finished, setFinished] = useState(false);
  const frame = frames[index];
  const [reading, setReading] = useState(false);
  const [autoplay, setAutoplay] = useState(true);
  const [voicedFrame, setVoicedFrame] = useState("");
  const frameId = `${run}:${index}`;
  const frameStart = useRef(0);
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    frameStart.current = performance.now();
    if (!frame?.speech || finished) return;
    const speech = testimonyAudio(frame.speech, frame.night);
    return audio.playVoice(speech.clips, () => setVoicedFrame(frameId));
  }, [audio, frame, frameId, finished]);
  useEffect(() => {
    if (!frame?.routes.length || frame.dawn || finished) return;
    let stop: (() => void) | undefined;
    const timer = window.setTimeout(() => { stop = audio.play("footsteps", 1.35); }, 180);
    return () => { window.clearTimeout(timer); stop?.(); };
  }, [audio, frame, run, finished]);
  useEffect(() => {
    if (!frame || finished || reading || (!autoplay && index + 1 < frames.length) || (frame.speech && voicedFrame !== frameId)) return;
    const duration = frame.routes.length ? 3000 : 2100;
    const timer = window.setTimeout(() => {
      if (index + 1 < frames.length) setIndex(index + 1);
      else setFinished(true);
    }, Math.max(220, duration - (performance.now() - frameStart.current)));
    return () => window.clearTimeout(timer);
  }, [frame, frames.length, index, frameId, finished, reading, autoplay, voicedFrame]);
  useEffect(() => {
    const dialog = section.current?.closest("dialog");
    if (!dialog || frames.length < 2) return;
    function step(event: KeyboardEvent) {
      if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
      if (event.key === "ArrowLeft" && index > 0) play(index - 1);
      if (event.key === "ArrowRight" && index < frames.length - 1) play(index + 1);
    }
    dialog.addEventListener("keydown", step);
    return () => dialog.removeEventListener("keydown", step);
  },[index,frames.length]);
  if (!frame) return null;
  const seat = (id: string) => houses.find((house) => house.id === id)?.seat;
  const related = notices?.filter((notice) => notice.night === frame.night &&
    (frame.homes.includes(notice.personId) || (notice.siteId && frame.homes.includes(notice.siteId))));
  function play(at: number) {
    setIndex(at);
    setRun((value) => value + 1);
    setReading(false);
    setFinished(false);
  }
  return <section ref={section} className="street-playback" aria-label="夜间线索演出">
    <div className="street-caption"><span>第 {frame.night} 夜</span><strong>{frame.heading}</strong>
      {frames.length > 1 && <small>{index + 1} / {frames.length}</small>}</div>
    {frames.length > 1 && <div className="street-progress" aria-hidden="true">
      <span style={{width: `${(index+1)*100/frames.length}%`}}/>
    </div>}
    <StreetMap scenarioId={scenarioId} key={`${run}-${index}`} houses={houses} frame={frame}/>
    <div className="street-evidence" aria-live="polite">
      {!frame.dawn && <span className="street-unverified">口供重演 · 未经核实</span>}
      <strong>{frame.routes.length ? frame.routes.map((r) => frame.dawn ? `住所 ${seat(r.from)} 号 · 现场 ${seat(r.to)} 号` : `${seat(r.from)} 号 → ${seat(r.to)} 号`).join("　·　")
        : frame.homes.map((id) => `${seat(id)} 号住所`).join("、")}</strong>
      <p>{frame.quote}</p>
      {related && related.length > 0 && <details key={`${index}-${run}`} className="street-related" onToggle={(event) => setReading(event.currentTarget.open)}>
        <summary>查看同夜死亡通报</summary>
        {related.map((notice) => <p key={notice.personId}><b>{notice.seat} 号遇害</b> · {notice.cause}</p>)}
      </details>}
    </div>
    <div className="street-controls">
      {frames.length > 1 && <>
        <button type="button" data-sound="manual" className="street-autoplay" aria-label="自动播放下一幕" aria-pressed={autoplay} onClick={() => setAutoplay(!autoplay)}>
          <span aria-hidden="true">{autoplay ? "✓" : "–"}</span>{autoplay ? "自动连播" : "逐幕查看"}</button>
        <button type="button" data-sound="previous" disabled={!index} onClick={() => play(index - 1)}>上一幕</button>
        <button type="button" data-sound="next" disabled={index === frames.length - 1} onClick={() => play(index + 1)}>下一幕</button></>}
      <button type="button" className="street-again" data-sound="replay" aria-label={finished ? "↻ 再播一次" : "↻ 从头回放"} onClick={() => {setAutoplay(true); play(0);}}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8 8 0 1 1 2 8m-2-8V4m0 6h6"/></svg>
      </button>
    </div>
  </section>;
}

export function StreetDialog({ scenarioId, audio, houses, frames, notices, title, focus, onClose, onSelect }: {
  scenarioId: string;
  audio: TownAudio;
  houses: Address[]; frames?: StreetFrame[]; notices?: NightNotice[]; title: string; focus?: string; onClose: () => void; onSelect: (id: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const blankPress = useRef<{ x: number; y: number } | null>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  function isBlank(target: EventTarget | null) {
    return target instanceof Element && target.matches(
      "dialog, header, .street-playback, .street-caption, .street-evidence, .street-controls, .street-map, .street-map > rect, .street-lane, .street-centerline",
    );
  }
  return <dialog className="street-dialog" aria-labelledby={titleId} ref={ref}
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onPointerDown={(event) => {
      blankPress.current = event.isPrimary && event.button === 0 && isBlank(event.target)
        ? { x: event.clientX, y: event.clientY } : null;
    }}
    onPointerCancel={() => { blankPress.current = null; }}
    onClick={(event) => {
      const start = blankPress.current;
      blankPress.current = null;
      if (start && isBlank(event.target) && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 10) {
        audio.interact("close");
        onClose();
      }
    }}>
    <header><h2 id={titleId}>{title}</h2><button className="street-dismiss-hint" aria-label="关闭" type="button" data-sound="close" onClick={onClose}><span>点空白处关闭</span><b aria-hidden="true">×</b></button></header>
    {frames ? <StreetPlayback scenarioId={scenarioId} audio={audio} houses={houses} frames={frames} notices={notices}/> : <>
      <StreetMap scenarioId={scenarioId} houses={houses} focus={focus} onSelect={onSelect}/><p className="street-picker-help">选择住所，查看对应座位的档案。</p>
    </>}
  </dialog>;
}
