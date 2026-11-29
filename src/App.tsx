import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createGame } from "./game/game.ts";
import { RULES } from "./game/rules.ts";
import { factionLabel, factionOfRole, roleDef, roleName, ROLE_ORDER } from "./game/roles.ts";
import { campaign, tutorial } from "./game/scenarios.ts";
import { createSkirmish } from "./game/skirmish.ts";
import { loadSave, writeSave, type SaveData } from "./game/storage.ts";
import type { Faction, GameState, RoleId, Scenario } from "./game/types.ts";
import { Play } from "./ui/Play.tsx";
import { RoleCard, RoleGlyph } from "./ui/glyphs.tsx";
import "./ui/shell.css";

const factions: Faction[] = ["town", "neutral", "evil"];

type Tab = "map" | "codex";

type Route =
  | { name: "map" }
  | { name: "briefing"; scenario: Scenario }
  | { name: "game"; game: GameState; firstNight?: boolean };

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [route, setRoute] = useState<Route>({ name: "map" });
  const [tab, setTab] = useState<Tab>("map");
  const [codexRole, setCodexRole] = useState<RoleId | null>(null);
  const [ruleId, setRuleId] = useState<string | null>(null);
  const [playKey, setPlayKey] = useState(0);
  const [seedText, setSeedText] = useState("1024");

  useEffect(() => {
    writeSave(save);
  }, [save]);

  function remember(game: GameState, firstNight = false) {
    setSave((current) => ({
      version: 1,
      tutorialDone: current.tutorialDone || (game.scenario.id === "tutorial" && game.status === "won"),
      completed:
        game.status === "won" && !current.completed.includes(game.scenario.id)
          ? [...current.completed, game.scenario.id]
          : current.completed,
      match: game.status === "playing" ? game : null,
    }));
    setRoute({ name: "game", game, firstNight });
  }

  function start(scenario: Scenario) {
    setPlayKey((key) => key + 1);
    remember(createGame(scenario), true);
  }

  const continueMatch = save.match && save.match.status === "playing" ? save.match : null;
  const rule = RULES.find((item) => item.title === ruleId) ?? null;
  const activeRole = codexRole ? roleDef(codexRole) : null;

  function resume() {
    if (continueMatch) setRoute({ name: "game", game: continueMatch });
  }

  return (
    <div className="app">
      {route.name === "game" ? (
        <Play
          key={playKey}
          game={route.game}
          showOpening={route.firstNight ?? false}
          onChange={remember}
          onPause={() => {
            setRoute({ name: "map" });
            setTab("map");
          }}
          onHelp={() => {
            setRoute({ name: "map" });
            setTab("codex");
          }}
          onExit={() => {
            setSave((current) => ({ ...current, match: null }));
            setRoute({ name: "map" });
            setTab("map");
          }}
          onRestart={() => start(route.game.scenario)}
          onNext={afterWin(route.game, () => {
            setRoute({ name: "map" });
            setTab("map");
          }, start)}
        />
      ) : (
        <>
          <ShellNav tab={tab} onTab={setTab} onResume={continueMatch ? resume : undefined} />
          {tab === "map" ? (
            <MapScreen
              save={save}
              continueMatch={continueMatch}
              seedText={seedText}
              setSeedText={setSeedText}
              onContinue={resume}
              onOpen={(scenario) => setRoute({ name: "briefing", scenario })}
              onSkirmish={(seed) => setRoute({ name: "briefing", scenario: createSkirmish(seed) })}
            />
          ) : (
            <CodexScreen onOpenRole={setCodexRole} onOpenRule={setRuleId} />
          )}
        </>
      )}
      {route.name === "briefing" ? (
        <Briefing scenario={route.scenario} onBack={() => setRoute({ name: "map" })} onStart={() => start(route.scenario)} />
      ) : null}
      {activeRole ? (
        <ShellSheet
          title={activeRole.name}
          onDismiss={() => setCodexRole(null)}
          actions={<button className="btn go" type="button" onClick={() => setCodexRole(null)}>关闭</button>}
        >
          <div className={`role-folio is-${activeRole.faction}`}>
            <div className="role-folio-emblem" aria-hidden="true"><RoleGlyph role={activeRole.id} /></div>
            <dl className="role-folio-details">
              <div><dt>阵营</dt><dd>{factionLabel(activeRole.faction)}</dd></div>
              <div><dt>发动时机</dt><dd>{activeRole.timing}</dd></div>
              <div><dt>能力</dt><dd>{activeRole.blurb}</dd></div>
              <div><dt>口供格式</dt><dd>{activeRole.testimony}</dd></div>
              <div><dt>伪装辨别</dt><dd>{activeRole.fake}</dd></div>
            </dl>
          </div>
        </ShellSheet>
      ) : null}
      {rule ? (
        <ShellSheet
          title={rule.title}
          onDismiss={() => setRuleId(null)}
          actions={<button className="btn go" type="button" onClick={() => setRuleId(null)}>关闭</button>}
        >
          <ul className="rule-list">
            {rule.paragraphs.map((line) => <li key={line}>{line}</li>)}
          </ul>
        </ShellSheet>
      ) : null}
    </div>
  );
}

function ShellNav({ tab, onTab, onResume }: { tab: Tab; onTab: (tab: Tab) => void; onResume?: () => void }) {
  return (
    <header className="shell-nav">
      <div className="shell-width shell-nav-inner">
        <button className="shell-brand" type="button" onClick={() => onTab("map")}>
          <span className="shell-brand-glyph" aria-hidden="true"><RoleGlyph role="bystander" /></span>
          编号小镇
        </button>
        <nav className="shell-tabs" aria-label="主导航">
          <button type="button" aria-pressed={tab === "map"} onClick={() => onTab("map")}>关卡</button>
          <button type="button" aria-pressed={tab === "codex"} onClick={() => onTab("codex")}>图鉴</button>
          {tab === "codex" && onResume ? <button type="button" onClick={onResume}>继续本局</button> : null}
        </nav>
      </div>
    </header>
  );
}

function afterWin(
  game: GameState,
  openMap: () => void,
  start: (scenario: Scenario) => void,
): { label: string; run: () => void } | null {
  if (game.status !== "won") return null;
  if (game.scenario.id === "tutorial") return { label: "去关卡", run: openMap };
  if (game.scenario.mode !== "campaign") return null;
  const index = campaign.findIndex((item) => item.id === game.scenario.id);
  const next = campaign[index + 1];
  if (!next) return null;
  return { label: "下一关", run: () => start(next) };
}

function MapScreen({
  save,
  continueMatch,
  seedText,
  setSeedText,
  onContinue,
  onOpen,
  onSkirmish,
}: {
  save: SaveData;
  continueMatch: GameState | null;
  seedText: string;
  setSeedText: (value: string) => void;
  onContinue: () => void;
  onOpen: (scenario: Scenario) => void;
  onSkirmish: (seed: number) => void;
}) {
  const nodes = [
    { id: "tutorial", label: "教学", title: tutorial.title, scenario: tutorial, open: true, done: save.tutorialDone },
    ...campaign.map((scenario, index) => ({
      id: scenario.id,
      label: `1-${index + 1}`,
      title: scenario.title,
      scenario,
      open: index === 0 ? save.tutorialDone : save.completed.includes(campaign[index - 1]!.id),
      done: save.completed.includes(scenario.id),
    })),
  ];
  const next = nodes.find((node) => node.open && !node.done);
  const cleared = nodes.filter((node) => node.id !== "tutorial" && node.done).length;
  return (
    <main className="shell-width shell-main">
      <section className="archive-hero" aria-labelledby="archive-title">
        <div className="archive-hero-copy">
          <h1 id="archive-title">巡夜案卷</h1>
          <p>作为镇长，核对编号人物的口供与行踪，找出潜伏的黑手党。</p>
          <div className="archive-hero-actions">
            {continueMatch ? (
              <>
                <button className="btn go" type="button" onClick={onContinue}>继续本局</button>
                <span>{continueMatch.scenario.title}</span>
              </>
            ) : next ? (
              <>
                <button className="btn go" type="button" onClick={() => onOpen(next.scenario)}>
                  {next.id === "tutorial" ? "开始教学" : "查阅下一案"}
                </button>
                {next.id !== "tutorial" ? <span>{next.title}</span> : null}
              </>
            ) : (
              <button className="btn go" type="button" onClick={() => onSkirmish(Number(seedText || "1"))}>开始自由夜巡</button>
            )}
          </div>
        </div>
        <div className="archive-scene" aria-hidden="true">
          <span className="archive-moon" />
          <span className="archive-ridge ridge-far" /><span className="archive-ridge ridge-near" />
          <span className="archive-house house-left" /><span className="archive-house house-center" /><span className="archive-house house-right" />
          <span className="archive-lantern" />
        </div>
      </section>

      <section className="archive-section" aria-labelledby="campaign-title">
        <div className="archive-section-heading">
          <h2 id="campaign-title">关卡</h2>
          <span>主线已通关 {cleared} / {campaign.length}</span>
        </div>
        <ol className="archive-grid">
          {nodes.map((node) => (
            <li key={node.id}>
              <button
                type="button"
                className={`archive-card${node.id === next?.id ? " is-next" : ""}`}
                data-status={node.done ? "done" : node.open ? "open" : "locked"}
                disabled={!node.open}
                onClick={() => onOpen(node.scenario)}
              >
                <span className="archive-card-meta">
                  <span className="archive-id">{node.label}</span>
                  {node.done ? <span className="archive-state">已通关</span> : !node.open ? <span className="archive-state">未解锁</span> : null}
                </span>
                <strong>{node.title}</strong>
                <span className="archive-subtitle">{node.scenario.subtitle}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>

      <section className="free-night" aria-labelledby="free-night-title">
        <div className="free-night-about">
          <span className="free-night-icon" aria-hidden="true"><RoleGlyph role="medium" light /></span>
          <div>
            <h2 id="free-night-title">自由夜巡</h2>
            <p>{save.tutorialDone ? "按种子生成一局。同一枚种子的名册与行动相同。" : "通关教学后解锁。"}</p>
          </div>
        </div>
        {save.tutorialDone ? (
          <form className="free-night-form" onSubmit={(event) => { event.preventDefault(); onSkirmish(Number(seedText || "1")); }}>
            <div className="free-night-seed">
              <label htmlFor="night-seed">种子</label>
              <input id="night-seed" inputMode="numeric" value={seedText} onChange={(event) => setSeedText(event.target.value.replace(/[^\d]/g, "").slice(0, 9))} />
            </div>
            <button className="btn ghost" type="button" onClick={() => setSeedText(String(Math.floor(Math.random() * 900000) + 1000))}>换种子</button>
            <button className="btn go" type="submit">开始夜巡</button>
          </form>
        ) : null}
      </section>
    </main>
  );
}

function CodexScreen({ onOpenRole, onOpenRule }: { onOpenRole: (id: RoleId) => void; onOpenRule: (title: string) => void }) {
  return (
    <main className="shell-width shell-main codex-view">
      <header className="codex-intro">
        <h1>图鉴</h1>
        <p>查询镇规、职业技能与可能的伪装。</p>
      </header>
      <section className="codex-section" aria-labelledby="codex-rules-title">
        <h2 id="codex-rules-title">镇规</h2>
        <div className="codex-entries codex-rules">
          {RULES.map((rule) => (
            <button key={rule.title} type="button" className="codex-entry" onClick={() => onOpenRule(rule.title)}>
              <span className="codex-icon"><RoleGlyph role={rule.title === "胜负" ? "sheriff" : rule.title === "问询" ? "inspector" : rule.title === "黑夜" ? "medium" : "confirmer"} /></span>
              <strong>{rule.title}</strong>
            </button>
          ))}
        </div>
      </section>
      {factions.map((faction) => (
        <section key={faction} className={`codex-section is-${faction}`} aria-labelledby={`codex-${faction}-title`}>
          <h2 id={`codex-${faction}-title`}>{factionLabel(faction)}</h2>
          <div className="codex-entries">
            {ROLE_ORDER.filter((id) => factionOfRole(id) === faction).map((id) => (
              <button key={id} type="button" className="codex-entry" onClick={() => onOpenRole(id)}>
                <span className="codex-icon"><RoleGlyph role={id} /></span>
                <span className="codex-role-text"><strong>{roleName(id)}</strong><small>{roleDef(id).timing}</small></span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}

function Briefing({ scenario, onBack, onStart }: { scenario: Scenario; onBack: () => void; onStart: () => void }) {
  const groups = new Map<Faction, Map<RoleId, number>>();
  for (const player of scenario.players) {
    const faction = factionOfRole(player.role);
    const bucket = groups.get(faction) ?? new Map<RoleId, number>();
    bucket.set(player.role, (bucket.get(player.role) ?? 0) + 1);
    groups.set(faction, bucket);
  }
  return (
    <ShellSheet
      title={scenario.title}
      onDismiss={onBack}
      actions={<><button className="btn ghost" type="button" onClick={onBack}>返回</button><button className="btn go" type="button" onClick={onStart}>开始游戏</button></>}
    >
      <p className="briefing-copy">{scenario.briefing}</p>
      <div className="briefing-roster">
        <h3>本局名册</h3>
        {factions.map((faction) => {
          const bucket = groups.get(faction);
          if (!bucket) return null;
          const count = [...bucket.values()].reduce((sum, n) => sum + n, 0);
          return (
            <div className={`briefing-group is-${faction}`} key={faction}>
              <div className="briefing-group-title"><strong>{factionLabel(faction)}</strong><span>{count} 人</span></div>
              <div className="briefing-role-cards">
                {[...bucket.entries()].map(([role, n]) => (
                  <RoleCard key={role} faction={faction} role={role} label={n > 1 ? `${roleName(role)}×${n}` : roleName(role)} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </ShellSheet>
  );
}

function ShellSheet({ title, onDismiss, actions, children }: {
  title: string;
  onDismiss: () => void;
  actions: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="shell-sheet"
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onDismiss(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onDismiss(); }}
    >
      <div className="shell-sheet-card">
        <header className="shell-sheet-heading">
          <h2 id={titleId}>{title}</h2>
          <button className="shell-sheet-close" type="button" aria-label="关闭窗口" onClick={onDismiss}>×</button>
        </header>
        <div className="shell-sheet-content">{children}</div>
        <footer className="shell-sheet-actions">{actions}</footer>
      </div>
    </dialog>
  );
}
