import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import type { SeatFace } from "../game/identity.ts";
import { RoleCard } from "./glyphs.tsx";
import type { NightNotice } from "./rounds.ts";
import "./match-opening.css";

export const dealDuration = 1760;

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
      <h2 id={titleId} className="deal-title">洗牌入座</h2>
      <div className="deal-cards" aria-hidden="true">
        {targets.map(({ seat, rect }, index) => {
          const bias = index % 2 ? 1 : -1;
          const style = {
            "--deal-spread": `${(index - (targets.length - 1) / 2) * 24}px`,
            "--deal-lift": `${Math.abs(index - (targets.length - 1) / 2) * 8}px`,
            "--deal-swerve": `${bias * (35 + index * 4)}px`,
            "--deal-angle": `${bias * (9 + index * 2)}deg`,
            "--deal-x": `${rect.x + rect.width / 2}px`,
            "--deal-y": `${rect.y + rect.height / 2}px`,
            "--card-width": `${rect.width}px`,
            "--card-height": `${rect.height}px`,
            "--deal-delay": `${index * 18}ms`,
          } as CSSProperties;
          return <div className="deal-card" key={seat} style={style}>
            <RoleCard faction="unknown" role="unknown" seat={seat} />
          </div>;
        })}
      </div>
      <button type="button" autoFocus className="btn ghost deal-skip" onClick={onSkip}>跳过洗牌</button>
    </OpeningDialog>
  );
}

export function DawnNotice({ board, night, notice, identity, progress, endReason, onConfirm }: {
  board: RefObject<HTMLDivElement | null>;
  night: number;
  notice: NightNotice | undefined;
  identity?: SeatFace;
  progress: string;
  endReason: string;
  onConfirm: () => void;
}) {
  const titleId = useId();
  const anchor = useRef<HTMLDivElement>(null);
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
    <OpeningDialog className="dawn-notice" titleId={titleId}>
      <div className="dawn-notice-body">
        <header>
          <p>第 {night} 夜{progress ? ` · ${progress}` : ""}</p>
          <h2 id={titleId}>{notice ? "死亡公布" : "平安夜"}</h2>
        </header>
        {notice ? <>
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
            <p className="death-cause">死因 · {notice.cause}</p>
          </div>
        </> : <p className="dawn-notice-paper">这一夜无人遇害。</p>}
        {endReason ? <p className="dawn-end">{endReason}</p> : null}
        <button type="button" className="btn go dawn-confirm" onClick={onConfirm} autoFocus>确认</button>
      </div>
    </OpeningDialog>
  );
}
