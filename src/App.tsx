import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createGame } from "./game/game.ts";
import { RULES } from "./game/rules.ts";
import { factionLabel, factionOfRole, roleDef, roleName, ROLE_ORDER } from "./game/roles.ts";
import { campaign, tutorial } from "./game/scenarios.ts";
import { customCaseError, defaultCustomCase, type CustomCaseDraft } from "./game/skirmish.ts";
import { loadSave, writeSave, type SaveData } from "./game/storage.ts";
import type { Faction, GameState, RoleId, Scenario } from "./game/types.ts";
import { Play } from "./ui/Play.tsx";
import { RoleCard, RoleGlyph } from "./ui/glyphs.tsx";
import { AudioToggle } from "./ui/AudioToggle.tsx";
import { readSoundPreference, TownAudio, writeSoundPreference } from "./audio.ts";
import { CaseSketch, CitySketch } from "./ui/SketchArt.tsx";
import { CustomCase } from "./ui/CustomCase.tsx";
import "./ui/shell.css";

const factions: Faction[] = ["town", "neutral", "evil"];

type Tab = "map" | "codex";

type Route =
  | { name: "map" | "custom" }
  | { name: "briefing"; scenario: Scenario }
  | { name: "game"; game: GameState; firstNight?: boolean };

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [route, setRoute] = useState<Route>({ name: "map" });
  const [tab, setTab] = useState<Tab>("map");
  const [codexRole, setCodexRole] = useState<RoleId | null>(null);
  const [ruleId, setRuleId] = useState<string | null>(null);
  const [playKey, setPlayKey] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(readSoundPreference);
  const [audio] = useState(() => new TownAudio(soundEnabled));

  useEffect(() => {
    writeSave(save);
  }, [save]);

  useEffect(() => {
    const activate = () => audio.activate();
    const visibilityChanged = () => audio.setVisible(!document.hidden);
    window.addEventListener("click", activate);
    document.addEventListener("visibilitychange", visibilityChanged);
    return () => {
      window.removeEventListener("click", activate);
      document.removeEventListener("visibilitychange", visibilityChanged);
      audio.dispose();
    };
  }, [audio]);

  useEffect(() => {
    audio.setScene(route.name === "game" ? "match" : "town");
  }, [audio, route.name]);

  function toggleSound() {
    const enabled = !soundEnabled;
    audio.setEnabled(enabled);
    writeSoundPreference(enabled);
    setSoundEnabled(enabled);
  }

  const soundControl = <AudioToggle enabled={soundEnabled} onToggle={toggleSound} />;

  function remember(game: GameState, firstNight = false) {
    setSave((current) => ({
      ...current,
      tutorialDone: current.tutorialDone || (game.scenario.id === "tutorial" && game.status === "won"),
      completed:
        game.status === "won" && game.scenario.mode !== "skirmish" && !current.completed.includes(game.scenario.id)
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

  function changeCustomCase(customCase: CustomCaseDraft) {
    setSave((current) => ({ ...current, customCase }));
  }

  function openCustomCase() {
    if (!save.customCase) changeCustomCase(defaultCustomCase());
    setRoute({ name: "custom" });
  }

  return (
    <div className="app">
      {route.name === "game" ? (
        <Play
          key={playKey}
          game={route.game}
          audio={audio}
          soundControl={soundControl}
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
          <ShellNav tab={tab} onTab={setTab} onResume={continueMatch ? resume : undefined} soundControl={soundControl} />
          {tab === "map" ? (
            <MapScreen
              save={save}
              continueMatch={continueMatch}
              onContinue={resume}
              onOpen={(scenario) => setRoute({ name: "briefing", scenario })}
              onCustom={openCustomCase}
            />
          ) : (
            <CodexScreen onOpenRole={setCodexRole} onOpenRule={setRuleId} />
          )}
        </>
      )}
      {route.name === "custom" && save.customCase ? (
        <ShellSheet
          title="自制关卡"
          onDismiss={() => setRoute({ name: "map" })}
          actions={<>
            <button className="btn ghost" type="button" onClick={() => setRoute({ name: "map" })}>返回</button>
            <button className="btn go" type="submit" form="custom-case-form" disabled={!!customCaseError(save.customCase)}>查看简报</button>
          </>}
        >
          <CustomCase draft={save.customCase} onChange={changeCustomCase} onReview={(scenario) => setRoute({ name: "briefing", scenario })} />
        </ShellSheet>
      ) : null}
      {route.name === "briefing" ? (
        <Briefing
          scenario={route.scenario}
          onBack={() => setRoute({ name: route.scenario.mode === "skirmish" ? "custom" : "map" })}
          onStart={() => start(route.scenario)}
          onOpenRole={setCodexRole}
        />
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

function ShellNav({ tab, onTab, onResume, soundControl }: { tab: Tab; onTab: (tab: Tab) => void; onResume?: () => void; soundControl: ReactNode }) {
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
          {soundControl}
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
  onContinue,
  onOpen,
  onCustom,
}: {
  save: SaveData;
  continueMatch: GameState | null;
  onContinue: () => void;
  onOpen: (scenario: Scenario) => void;
  onCustom: () => void;
}) {
  const nodes = [
    { id: "tutorial", label: "入门", title: tutorial.title, scenario: tutorial, open: true, done: save.tutorialDone },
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
  const inProgress = continueMatch?.scenario.id;
  const currentId = nodes.some((node) => node.id === inProgress) ? inProgress : next?.id;
  const cleared = nodes.filter((node) => node.id !== "tutorial" && node.done).length;
  return (
    <main className="shell-width shell-main">
      <section className="archive-hero" aria-labelledby="archive-title">
        <CitySketch className="archive-scene" />
        <div className="archive-hero-copy">
          <h1 id="archive-title">小镇案卷</h1>
          <p>核对口供，找出黑手党。</p>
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
              <button className="btn go" type="button" onClick={onCustom}>自制关卡</button>
            )}
          </div>
        </div>
      </section>

      <section className="archive-section" aria-labelledby="campaign-title">
        <div className="archive-section-heading">
          <h2 id="campaign-title">主线关卡</h2>
          <span><span className="archive-progress">{cleared} / {campaign.length}</span> 已通关</span>
        </div>
        <ol className="archive-grid">
          {nodes.map((node, index) => {
            const current = node.id === currentId;
            return (
              <li key={node.id}>
                <button
                  type="button"
                  className="archive-card"
                  data-status={node.done ? "done" : node.open ? "open" : "locked"}
                  aria-current={current ? "step" : undefined}
                  disabled={!node.open}
                  onClick={() => onOpen(node.scenario)}
                >
                  <span className="archive-card-art">
                    <CaseSketch className="stage-preview" motif={index} />
                    <span className="archive-card-meta">
                      <span className="archive-id">{node.label}</span>
                      {node.id === inProgress ? <span className="archive-state is-active">在查</span> : null}
                      {node.done && node.id !== inProgress ? <span className="archive-state is-done"><span aria-hidden="true">✓</span><span className="archive-sr-only">已通关</span></span> : null}
                      {!node.open ? <span className="archive-state is-locked"><span className="archive-lock" aria-hidden="true" /><span className="archive-sr-only">未解锁</span></span> : null}
                    </span>
                  </span>
                  <strong>{node.title}</strong>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="custom-entry" aria-labelledby="custom-case-title">
        <div className="custom-entry-about">
          <span className="custom-entry-icon" aria-hidden="true"><RoleGlyph role="journalist" light /></span>
          <div>
            <h2 id="custom-case-title">自制关卡</h2>
            <p>{save.tutorialDone ? "自选角色，编排一局案件。" : "通关教学后解锁"}</p>
          </div>
        </div>
        {save.tutorialDone ? (
          <button className="btn go" type="button" onClick={onCustom}>编辑关卡</button>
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

function Briefing({ scenario, onBack, onStart, onOpenRole }: {
  scenario: Scenario;
  onBack: () => void;
  onStart: () => void;
  onOpenRole: (role: RoleId) => void;
}) {
  const groups = new Map<Faction, Map<RoleId, number>>();
  for (const player of scenario.players) {
    const faction = factionOfRole(player.role);
    const bucket = groups.get(faction) ?? new Map<RoleId, number>();
    bucket.set(player.role, (bucket.get(player.role) ?? 0) + 1);
    groups.set(faction, bucket);
  }
  const campaignIndex = campaign.findIndex((level) => level.id === scenario.id);
  const artIndex = scenario.id === tutorial.id ? 0 : campaignIndex < 0 ? null : campaignIndex + 1;
  return (
    <ShellSheet
      title={scenario.title}
      onDismiss={onBack}
      actions={<><button className="btn ghost" type="button" onClick={onBack}>返回</button><button className="btn go" type="button" onClick={onStart}>开始游戏</button></>}
    >
      <div className="briefing-overview">
        <div className="briefing-art" aria-hidden="true">
          <CaseSketch className="stage-preview" motif={artIndex ?? "free"} />
        </div>
        <details className="briefing-details" open={scenario.mode === "tutorial"}>
          <summary>{scenario.subtitle}</summary>
          <p className="briefing-copy">{scenario.briefing}</p>
        </details>
      </div>
      <div className="briefing-roster">
        <div className="briefing-roster-heading"><h3>本局名册</h3><span>{scenario.players.length} 人 · 点卡片查看技能</span></div>
        {factions.map((faction) => {
          const bucket = groups.get(faction);
          if (!bucket) return null;
          const count = [...bucket.values()].reduce((sum, n) => sum + n, 0);
          return (
            <div className={`briefing-group is-${faction}`} key={faction}>
              <div className="briefing-group-title"><strong>{factionLabel(faction)}</strong><span>{count} 人</span></div>
              <div className="briefing-role-cards">
                {[...bucket.entries()].map(([role, n]) => (
                  <button className="briefing-role" key={role} type="button" onClick={() => onOpenRole(role)} aria-label={`查看${roleName(role)}的技能`}>
                    <RoleCard faction={faction} role={role} label={n > 1 ? `${roleName(role)}×${n}` : roleName(role)} />
                  </button>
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
