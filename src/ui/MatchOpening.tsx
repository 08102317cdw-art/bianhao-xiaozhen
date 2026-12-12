import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import type { SeatFace } from "../game/identity.ts";
import type { TownAudio } from "../audio.ts";
import { RoleCard } from "./glyphs.tsx";
import type { NightNotice } from "./rounds.ts";
import { StreetPlayback, type Address } from "./StreetScene.tsx";
import { dawnFrames } from "./street-replay.ts";
import "./match-opening.css";

export const dealDuration = 1880;

function seatRect(board: HTMLElement | null, seat: number) {
  return board?.querySelector(`[data-seat="${seat}"] .rcard`)?.getBoundingClientRect();
}

function OpeningDialog({ className, titleId, onSkip, children }: {
  className: string;
  titleId: string;
  onSkip?: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    dialog?.querySelector<HTMLButtonElement>(".dawn-confirm")?.focus({preventScroll:true});
    return () => dialog?.close();
  }, []);
  return <dialog
    ref={ref}
    className={className}
    aria-labelledby={titleId}
    onCancel={(event) => { event.preventDefault(); onSkip?.(); }}
  >{children}</dialog>;
}

export function CardDeal({ board, seats, onSkip }: {
  board: RefObject<HTMLDivElement | null>;
  seats: number[];
  onSkip: () => void;
}) {
  const titleId = useId();
  const [targets, setTargets] = useState<{ seat: number; rect: DOMRect }[]>([]);
  useEffect(() => {
    function measure() {
      setTargets(seats.flatMap((seat) => {
        const rect = seatRect(board.current, seat);
        return rect ? [{ seat, rect }] : [];
      }));
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [board, seats]);
  return (
    <OpeningDialog titleId={titleId} className="deal-scene" onSkip={onSkip}>
      <svg viewBox="-153 -153 306 306" aria-hidden="true" className="deal-dial">
        <circle r="151"/><circle r="144"/><circle r="123"/>
        <circle r="137" pathLength="120" strokeDasharray=".16 .84" strokeWidth="8"/>
        {Array.from({length:12},(_,i)=><g key={i} transform={`rotate(${30*i})`}>
          <path d="M0-149 4-140 0-131-4-140ZM0-121V-87M-7-121 0-91 7-121"/>
        </g>)}
      </svg>
      <h2 id={titleId} className="deal-title">洗牌入座</h2>
      <div className="deal-cards" aria-hidden="true">
        {targets.map(({ seat, rect }, index) => {
          const bias = index % 2 ? 1 : -1;
          const spread = index - (targets.length - 1) / 2;
          const style = {
            "--deal-spread": `${spread * Math.min(21, 155 / targets.length)}px`,
            "--deal-lift": `${Math.abs(spread) * 2.4}px`,
            "--deal-swerve": `${bias * (40 + index * 1.8)}px`,
            "--deal-angle": `${bias * (10 + index * .8)}deg`,
            "--deal-x": `${rect.x + rect.width / 2}px`,
            "--deal-y": `${rect.y + rect.height / 2}px`,
            "--card-width": `${rect.width}px`,
            "--card-height": `${rect.height}px`,
            "--deal-delay": `${index * 18}ms`,
          } as CSSProperties;
          return <div className="deal-card" key={seat} style={style}>
            <div className="deal-flip">
              <div className="deal-back"><svg viewBox="0 0 50 68" aria-hidden="true">
                <path d="m25 4 19 29-19 31L6 33Z M25 11l14 22-14 24-14-24Z"/>
                <circle cx="25" cy="33" r="9"/><path d="m18 34 7-8 8 8m-13-2v7h10v-7m-6 6v-4h3v4M20 17h10m-10 33h10"/>
              </svg></div>
              <div className="deal-face"><RoleCard faction="unknown" role="unknown" seat={seat}/></div>
            </div>
          </div>;
        })}
      </div>
      <button type="button" data-sound="skip" autoFocus className="btn ghost deal-skip" onClick={onSkip}>跳过洗牌</button>
    </OpeningDialog>
  );
}

export function DawnNotice({ scenarioId, audio, board, houses, night, notice, identity, progress, endReason, onConfirm }: {
  scenarioId: string;
  audio: TownAudio;
  board: RefObject<HTMLDivElement | null>;
  houses: Address[];
  night: number;
  notice: NightNotice | undefined;
  identity?: SeatFace;
  progress: string;
  endReason: string;
  onConfirm: () => void;
}) {
  const titleId = useId();
  const anchor = useRef<HTMLDivElement>(null);
  const frames = useMemo(() => dawnFrames(night, notice), [night, notice]);
  useLayoutEffect(() => {
    if (!notice || !anchor.current) return;
    const element = anchor.current;
    const origin = seatRect(board.current, notice.seat);
    const target = element.getBoundingClientRect();
    if (!origin || !target.width || !target.height) return;
    element.style.setProperty("--death-x", `${origin.x + origin.width / 2 - target.x - target.width / 2}px`);
    element.style.setProperty("--death-y", `${origin.y + origin.height / 2 - target.y - target.height / 2}px`);
    element.style.setProperty("--death-scale", String(Math.min(origin.width / target.width, origin.height / target.height)));
  }, [board, notice]);
  return (
    <OpeningDialog className="dawn-notice" titleId={titleId} onSkip={onConfirm}>
      <div className="dawn-notice-body">
        <header>
          <p><span>第 {night} 夜</span>{progress && <span>{progress}</span>}</p>
          <h2 id={titleId}>{notice ? "死亡公布" : "平安夜"}</h2>
        </header>
        <StreetPlayback scenarioId={scenarioId} audio={audio} houses={houses} frames={frames}/>
        {notice ? <div className="dawn-identity">
          <div className="death-card-anchor" ref={anchor} aria-hidden="true">
            <div className="death-card-travel">
              <div className="death-card-flip">
                <div className="death-card-back"><RoleCard faction="unknown" role="unknown" seat={notice.seat} big /></div>
                <div className="death-card-face"><RoleCard faction={identity?.faction ?? "unknown"} role={identity?.role ?? "unknown"} seat={notice.seat} dead big label={identity?.label} /></div>
              </div>
            </div>
          </div>
          <div className="dawn-notice-paper">
            {identity?.role && identity.role !== "unknown" ? <p className="death-role">真实身份 · {identity.label}</p> : identity?.role === "unknown" ? <p className="death-role">公开身份已被抹去。</p> : null}
          </div>
        </div> : null}
        {endReason ? <p className="dawn-end">{endReason}</p> : null}
        <button type="button" data-sound="manual" className="btn go dawn-confirm" onClick={onConfirm} autoFocus>确认</button>
      </div>
    </OpeningDialog>
  );
}
