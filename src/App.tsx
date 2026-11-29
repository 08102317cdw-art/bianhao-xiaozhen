import { useEffect, useState } from "react";
import { createGame } from "./game/game.ts";
import { RULES } from "./game/rules.ts";
import { factionLabel, factionOfRole, roleDef, roleName, ROLE_ORDER } from "./game/roles.ts";
import { campaign, tutorial } from "./game/scenarios.ts";
import { createSkirmish } from "./game/skirmish.ts";
import { loadSave, writeSave, type SaveData } from "./game/storage.ts";
import type { Faction, GameState, RoleId, Scenario } from "./game/types.ts";
import { Play } from "./ui/Play.tsx";
import { RoleCard, RoleGlyph } from "./ui/glyphs.tsx";

type Route =
  | { name: "map" }
  | { name: "briefing"; scenario: Scenario }
  | { name: "game"; game: GameState };

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [route, setRoute] = useState<Route>({ name: "map" });
  const [tab, setTab] = useState<"map" | "codex">("map");
  const [codexRole, setCodexRole] = useState<RoleId | null>(null);
  const [ruleId, setRuleId] = useState<string | null>(null);
  const [playKey, setPlayKey] = useState(0);
  const [seedText, setSeedText] = useState("1024");

  useEffect(() => {
    writeSave(save);
  }, [save]);

  function remember(game: GameState) {
    setSave((current) => ({
      version: 1,
      tutorialDone: current.tutorialDone || (game.scenario.id === "tutorial" && game.status === "won"),
      completed:
        game.status === "won" && !current.completed.includes(game.scenario.id)
          ? [...current.completed, game.scenario.id]
          : current.completed,
      match: game.status === "playing" ? game : null,
    }));
    setRoute({ name: "game", game });
  }

  function start(scenario: Scenario) {
    setPlayKey((key) => key + 1);
    remember(createGame(scenario));
  }

  const continueMatch = save.match && save.match.status === "playing" ? save.match : null;
  const rule = RULES.find((item) => item.title === ruleId) ?? null;

  return (
    <div className="app">
      {route.name === "game" ? (
        <Play
          key={playKey}
          game={route.game}
          onChange={remember}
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
      ) : tab === "map" ? (
        <MapScreen
          save={save}
          continueMatch={continueMatch}
          seedText={seedText}
          setSeedText={setSeedText}
          onContinue={() => continueMatch && setRoute({ name: "game", game: continueMatch })}
          onOpen={(scenario) => setRoute({ name: "briefing", scenario })}
          onSkirmish={(seed) => setRoute({ name: "briefing", scenario: createSkirmish(seed) })}
        />
      ) : (
        <CodexScreen onOpenRole={setCodexRole} onOpenRule={setRuleId} />
      )}
      {route.name !== "game" ? (
        <nav className="tabbar">
          <button type="button" className={tab === "map" ? "on" : ""} onClick={() => setTab("map")}>关卡</button>
          <button type="button" className={tab === "codex" ? "on" : ""} onClick={() => setTab("codex")}>图鉴</button>
        </nav>
      ) : null}
      {route.name === "briefing" ? (
        <Briefing scenario={route.scenario} onBack={() => setRoute({ name: "map" })} onStart={() => start(route.scenario)} />
      ) : null}
      {codexRole ? (
        <div className="sheet" onClick={() => setCodexRole(null)}>
          <div className="sheet-card" onClick={(event) => event.stopPropagation()}>
            <RoleCard faction={factionOfRole(codexRole)} role={codexRole} label={roleName(codexRole)} big />
            <div className="modal-copy">
              <p>{roleDef(codexRole).blurb}</p>
              <p>{roleDef(codexRole).timing}</p>
              <p>{roleDef(codexRole).testimony}</p>
              <p>{roleDef(codexRole).fake}</p>
            </div>
            <button className="btn go" type="button" onClick={() => setCodexRole(null)}>关闭</button>
          </div>
        </div>
      ) : null}
      {rule ? (
        <div className="sheet" onClick={() => setRuleId(null)}>
          <div className="sheet-card" onClick={(event) => event.stopPropagation()}>
            <h2>{rule.title}</h2>
            <div className="modal-copy">
              {rule.paragraphs.map((line) => <p key={line}>{line}</p>)}
            </div>
            <button className="btn go" type="button" onClick={() => setRuleId(null)}>关闭</button>
          </div>
        </div>
      ) : null}
    </div>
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
  return (
    <div className="map-screen">
      <header className="topbar">
        <h1 className="logo">编号小镇</h1>
        <span className="top-meta">镇长</span>
      </header>
      {continueMatch ? (
        <button className="banner" type="button" onClick={onContinue}>继续本局</button>
      ) : null}
      <div className="path">
        {nodes.map((node) => (
          <button
            key={node.id}
            type="button"
            className={`node ${node.done ? "done" : ""} ${node.open ? "" : "locked"}`}
            disabled={!node.open}
            onClick={() => onOpen(node.scenario)}
          >
            <span className="node-id">{node.label}</span>
            <strong>{node.title}</strong>
            <small>{node.scenario.subtitle}</small>
            {node.done ? <i className="cleared">已通关</i> : null}
          </button>
        ))}
        <button
          type="button"
          className={`node ${save.tutorialDone ? "" : "locked"}`}
          disabled={!save.tutorialDone}
          onClick={() => save.tutorialDone && onSkirmish(Number(seedText || "1"))}
        >
          <span className="node-id">自由</span>
          <strong>自由夜巡</strong>
          <small>{save.tutorialDone ? `种子 ${seedText}` : "先通关教学"}</small>
        </button>
      </div>
      {save.tutorialDone ? (
        <div className="seed-slip" style={{ margin: "0 16px 12px" }}>
          <input
            aria-label="种子"
            inputMode="numeric"
            value={seedText}
            onChange={(event) => setSeedText(event.target.value.replace(/[^\d]/g, "").slice(0, 9))}
          />
          <button className="btn ghost" type="button" onClick={() => setSeedText(String(Math.floor(Math.random() * 900000) + 1000))}>换</button>
        </div>
      ) : null}
    </div>
  );
}

function CodexScreen({ onOpenRole, onOpenRule }: { onOpenRole: (id: RoleId) => void; onOpenRule: (title: string) => void }) {
  return (
    <div className="codex-screen">
      <header className="topbar">
        <h1 className="logo">图鉴</h1>
      </header>
      <div className="codex-grid">
        {RULES.map((rule) => (
          <button key={rule.title} type="button" className="codex-tile town" onClick={() => onOpenRule(rule.title)}>
            <RoleGlyph role={rule.title === "胜负" ? "sheriff" : rule.title === "问询" ? "inspector" : rule.title === "黑夜" ? "medium" : "confirmer"} />
            <span>{rule.title}</span>
          </button>
        ))}
        {ROLE_ORDER.map((id) => (
          <button key={id} type="button" className={`codex-tile ${factionOfRole(id)}`} onClick={() => onOpenRole(id)}>
            <RoleGlyph role={id} light={factionOfRole(id) !== "town"} />
            <span>{roleName(id)}</span>
          </button>
        ))}
      </div>
    </div>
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
  const order: Faction[] = ["town", "neutral", "evil"];
  return (
    <div className="sheet" onClick={onBack}>
      <div className="sheet-card" onClick={(event) => event.stopPropagation()}>
        <h2>{scenario.title}</h2>
        <p>{scenario.briefing}</p>
        {order.map((faction) => {
          const bucket = groups.get(faction);
          if (!bucket) return null;
          const count = [...bucket.values()].reduce((sum, n) => sum + n, 0);
          return (
            <div key={faction}>
              <div className={`group-label ${faction}`}>{factionLabel(faction)}：{count}人</div>
              <div className="card-row">
                {[...bucket.entries()].map(([role, n]) => (
                  <RoleCard key={role} faction={faction} role={role} label={n > 1 ? `${roleName(role)}×${n}` : roleName(role)} />
                ))}
              </div>
            </div>
          );
        })}
        <div className="sheet-actions">
          <button className="btn ghost" type="button" onClick={onBack}>返回</button>
          <button className="btn go" type="button" onClick={onStart}>开始游戏</button>
        </div>
      </div>
    </div>
  );
}
