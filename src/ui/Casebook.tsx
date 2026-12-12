import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { deckTallies } from "../game/conflicts.ts";
import { setGuess, setMark, setNote } from "../game/game.ts";
import { shownIdentity } from "../game/identity.ts";
import { investigateBlock, investigationFor } from "../game/investigation.ts";
import { roleName } from "../game/roles.ts";
import type { GameState, Mark, PlayerState, RoleId, Scenario } from "../game/types.ts";
import { debrief, evidenceFor } from "./evidence-index.ts";
import { RoleCard } from "./glyphs.tsx";

function FileDialog({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} className="sheet-card match-sheet file-dialog" aria-labelledby="file-heading"
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
    }}>{children}</dialog>;
}

function FileHeading({ person, review = false, judgement = false }: { person: PlayerState; review?: boolean; judgement?: boolean }) {
  const face = shownIdentity(person, review);
  return <header className="file-heading">
    <RoleCard faction={face.faction} role={face.role} seat={person.seat} label={face.label} dead={!person.alive} cross={person.died?.cause === "execution" ? "x" : "slash"} />
    <div><p className="sheet-kicker">{judgement ? "最终裁决" : "推理手记"}</p>
      <h2 id="file-heading">{person.seat} 号 · {face.role === "unknown" ? "身份待查" : !review && person.alive && !person.revealed ? `自称${face.label}` : face.label}</h2>
    </div>
  </header>;
}

export const markLabels: Record<Mark, string> = { trusted: "可信", suspect: "可疑", none: "清除标记" };

export function Casebook({ game, person, onClose, onSave }: {
  game: GameState; person: PlayerState; onClose: () => void; onSave: (next: GameState) => void;
}) {
  const [mark, changeMark] = useState(game.marks[person.id] ?? "none");
  const [guess, changeGuess] = useState(game.guesses?.[person.id] ?? null);
  const [note, changeNote] = useState(game.notes?.[person.id] ?? "");
  const evidence = evidenceFor(game, person);
  const review = game.status !== "playing";
  const verified = person.revealed || (!person.alive && shownIdentity(person).role !== "unknown");
  function save() {
    const marked = setMark(game, person.id, mark);
    const guessed = setGuess(marked, person.id, guess);
    onSave(setNote(guessed, person.id, note.trim()));
  }
  return <FileDialog onClose={onClose}>
    <FileHeading person={person} review={review} />
    {!review && <div className="book-tags">
      {(["trusted", "suspect", "none"] as const).map(value => <button key={value} type="button" data-mark={value} className="btn ghost"
        data-sound={value === "none" ? "erase" : "pin"} aria-pressed={mark === value} onClick={() => changeMark(value)}>{markLabels[value]}</button>)}
    </div>}
    {review || verified ? guess && <p>身份推测 · {roleName(guess)}</p> :
      <label className="guess">身份推测
        <select value={guess ?? ""} onChange={e => changeGuess(e.target.value as RoleId || null)}>
          <option value="">尚未确定</option>
          {deckTallies(game).filter(row => row.deck).map(row => <option key={row.role} value={row.role}>{row.name}</option>)}
        </select>
      </label>}
    {review ? <p className="book-note" translate="no">{note}</p> :
      <textarea aria-label="个人笔记" placeholder="写下疑点或下一步计划…" maxLength={240} rows={2} value={note} onChange={e => changeNote(e.target.value)} />}
    <section className="book-evidence">
      <h3>相关记录 <span>{evidence.length}</span></h3>
      {!evidence.length && <p>本人和提及该号码的记录会收在这里。</p>}
      {evidence.map((item, index) => <article key={index}>
        <h4><time>第 {item.day} 日</time> · <span>{item.kind === "note" ? "实证" : item.kind === "dawn" ? "黎明" : "口供"}</span> · <span>{item.seat}号</span></h4>
        <p>{item.text}</p>
      </article>)}
    </section>
    <div className="sheet-actions">
      <button className="btn ghost" type="button" onClick={onClose} data-sound="close">{review ? "关闭" : "取消"}</button>
      {!review && <button className="btn go" type="button" data-sound="mark" onClick={save}>保存手记</button>}
    </div>
  </FileDialog>;
}

export function InvestigationEmblem({ kind }: { kind: Scenario["investigation"] }) {
  return <svg className="field-emblem" viewBox="0 0 48 48" strokeWidth="2" stroke="currentColor" fill="none" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    {kind === "harbor" ? <>
      <path d="M14 40h20l-3-19H17zM14 21h20m-15 0V11h10v10M15 11h18l-9-6zM24 3v2m-8 23 15-5m-16 13 17-6M5 42q5-4 10 0t10 0t10 0t9 0"/>
      <path className="beacon" d="M3 8l12 7-12 3m42-9-12 6 12 3"/>
    </> : kind === "express" ? <g transform="rotate(-25 24 24)">
      <path d="M4 11h40v9a4 4 0 000 8v9H4v-9a4 4 0 000-8zM10 17h14m-14 5h10m-10 9h14"/>
      <path className="beacon" d="M32 11v4m0 4v3m0 4v3m0 4v4"/>
    </g> : <>
      <circle cx="24" cy="24" r="19"/><circle cx="24" cy="24" r="15"/>
      <path d="M24 9v2m0 26v2M9 24h2m26 0h2"/>
      <path className="beacon" d="M24 14v10l9 4"/>
    </>}
  </svg>;
}

export function FieldInvestigation({ game, focus, onClose, onInvestigate }: {
  game: GameState; focus: string; onClose: () => void; onInvestigate: (id: string) => void;
}) {
  const [id, setId] = useState(investigateBlock(game, focus) ? "" : focus);
  const tool = investigationFor(game.scenario)!;
  const target = game.players.find(p => p.id === id);
  const result = game.log.findLast(entry => entry.kind === "note" && entry.day === game.day);
  return <FileDialog onClose={onClose}>
    <header className="file-heading">
      <InvestigationEmblem kind={game.scenario.investigation} />
      <div><p className="sheet-kicker">第 {game.nightsResolved} 夜</p><h2 id="file-heading">{tool.title}</h2></div>
    </header>
    <p>{tool.description}</p>
    {result ? <article className="field-result" role="status"><strong>实证</strong><p>{result.text}</p></article> :
      <div className="field-seats">
        {game.players.map(p => {
          const distance = target ? Math.abs(p.seat - target.seat) : 0;
          const neighbor = game.scenario.investigation === "clocktower" && (distance === 1 || distance === game.players.length - 1);
          return <button className="btn ghost" type="button" key={p.id} disabled={!!investigateBlock(game, p.id)}
            data-neighbor={neighbor} aria-pressed={p.id === id} data-sound="pin" onClick={() => setId(p.id)}>{p.seat}</button>;
        })}
      </div>}
    <div className="sheet-actions">
      <button className="btn ghost" type="button" onClick={onClose} data-sound="close">{result ? "返回案卷" : "取消"}</button>
      {!result && <button type="button" className="btn go" disabled={!target} data-sound="evidence" onClick={() => onInvestigate(id)}>
        {target ? `调查 ${target.seat} 号` : "选择号码"}
      </button>}
    </div>
  </FileDialog>;
}

export function ConfirmJudgement({ target, game, onClose, onConfirm }: {
  target: PlayerState | "skip"; game: GameState; onClose: () => void; onConfirm: () => void;
}) {
  return <FileDialog onClose={onClose}>
    {target === "skip" ? <>
      <h2 id="file-heading">跳过处刑</h2>
      <p>今天将不再处刑。如果黑手党人数已达半数，本局将立刻结束。</p>
    </> : <>
      <FileHeading person={target} judgement />
      {game.marks[target.id] === "trusted" && <p className="execution-warning">你曾将此人标为可信。</p>}
      {game.notes?.[target.id] && <p className="book-note" translate="no">{game.notes[target.id]}</p>}
      <p>每天只能处刑一人，确认后无法撤回。</p>
    </>}
    <div className="sheet-actions">
      <button className="btn ghost" type="button" onClick={onClose} data-sound="close">取消</button>
      <button className="btn danger" type="button" data-sound={target === "skip" ? "skip" : "manual"} onClick={onConfirm}>
        {target === "skip" ? "确认跳过" : `处刑 ${target.seat} 号`}
      </button>
    </div>
  </FileDialog>;
}

export function CaseDebrief({ game }: { game: GameState }) {
  const { inquiries, correct, guesses, mistakes } = debrief(game);
  return <div className="case-debrief">
    <div><span>{game.scenario.title}</span><span>第 {game.day + 1} 日</span><span>问询 {inquiries} 次</span></div>
    {guesses > 0 && <p>推测命中 {correct} / {guesses}</p>}
    {mistakes.length > 0 && <p>误判记录 · <span>{mistakes.map(p => p.seat).join(" / ")}</span></p>}
  </div>;
}
