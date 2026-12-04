import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createGame, inquiryLimit } from "./game/game.ts";
import { freshSeed } from "./game/deal.ts";
import { RULES } from "./game/rules.ts";
import { ROLE_GUIDE } from "./game/role-guide.ts";
import { AFFILIATIONS, affiliationOfRole, membershipLabel, factionLabel, factionOfRole, roleDef, roleName, ROLE_ORDER } from "./game/roles.ts";
import { campaign, chapters, scenarioById, tutorial } from "./game/scenarios.ts";
import { customCaseError, defaultCustomCase, type CustomCaseDraft } from "./game/skirmish.ts";
import { loadSave, saveWithMatch, writeSave, type SaveData } from "./game/storage.ts";
import type { Faction, GameState, RoleId, Scenario } from "./game/types.ts";
import { Play } from "./ui/Play.tsx";
import { RoleGlyph } from "./ui/glyphs.tsx";
import { AudioButton, AudioSettings } from "./ui/AudioSettings.tsx";
import { setLanguage } from "./ui/locale.ts";
import { readSoundPreference, TownAudio, writeSoundPreference, type AudioVolumes } from "./audio.ts";
import { clickCue } from "./interaction-audio.ts";
import { CaseSketch } from "./ui/SketchArt.tsx";
import { CustomCase } from "./ui/CustomCase.tsx";
import { CampaignMap } from "./ui/CampaignMap.tsx";
import { UpdateNotices } from "./ui/UpdateNotices.tsx";
import { BriefingRoster } from "./ui/BriefingRoster.tsx";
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
  const [chapterId, setChapterId] = useState<string | null>(null);
  const [codexRole, setCodexRole] = useState<RoleId | null>(null);
  const [ruleId, setRuleId] = useState<string | null>(null);
  const [playKey, setPlayKey] = useState(0);
  const [volumes, setVolumes] = useState(readSoundPreference);
  setLanguage(volumes.language ?? "zh");
  useEffect(() => {
    document.documentElement.lang = volumes.language === "en" ? "en" : "zh-Hans";
    document.title = volumes.language === "en" ? "Numbered Town" : "奇案小镇";
  }, [volumes.language]);
  const [utility, setUtility] = useState<"audio" | "updates" | null>(null);
  const [audio] = useState(() => new TownAudio(volumes));
  const lastVolumeCue = useRef(0);

  useEffect(() => {
    writeSave(save);
  }, [save]);

  useEffect(() => {
    const activate = () => audio.activate();
    const playClick = (event: MouseEvent) => {
      audio.activate();
      const cue = clickCue(event.target);
      if (cue === "stamp") audio.play(cue);
      else if (cue) audio.interact(cue);
    };
    const closeDialog = () => audio.interact("close");
    const visibilityChanged = () => audio.setVisible(!document.hidden);
    window.addEventListener("pointerdown", activate);
    document.addEventListener("click", playClick, true);
    document.addEventListener("cancel", closeDialog, true);
    document.addEventListener("visibilitychange", visibilityChanged);
    return () => {
      window.removeEventListener("pointerdown", activate);
      document.removeEventListener("click", playClick, true);
      document.removeEventListener("cancel", closeDialog, true);
      document.removeEventListener("visibilitychange", visibilityChanged);
      audio.dispose();
    };
  }, [audio]);

  useEffect(() => {
    if (route.name !== "game") audio.setScene("town");
  }, [audio, route.name]);

  function changeVolumes(next: AudioVolumes) {
    audio.setVolumes(next);
    const now = performance.now();
    if (now - lastVolumeCue.current > 65) {
      lastVolumeCue.current = now;
      audio.interact("adjust");
    }
    writeSoundPreference(next);
    setVolumes(next);
  }

  const soundControl = <AudioButton audible={volumes.music > 0 || volumes.effects > 0} onOpen={() => setUtility("audio")} />;

  function remember(game: GameState, firstNight = false) {
    setSave((current) => saveWithMatch(current, game));
    setRoute({ name: "game", game, firstNight });
  }

  function start(scenario: Scenario, seed?: number) {
    setPlayKey((key) => key + 1);
    remember(createGame(scenario, seed), true);
  }

  const continueMatch = save.match && save.match.status === "playing" ? save.match : null;
  const rule = RULES.find((item) => item.title === ruleId) ?? null;
  const activeRole = codexRole ? roleDef(codexRole) : null;
  const roleGuide = codexRole && codexRole !== "godfather" ? ROLE_GUIDE[codexRole] : null;
  const activeChapter = chapters.find((chapter) => chapter.id === chapterId) ?? null;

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

  function selectChapter(id: string | null) {
    if (id === chapterId) return;
    function update() {
      flushSync(() => setChapterId(id));
      window.scrollTo(0, 0);
      document.getElementById("campaign-heading")?.focus({ preventScroll: true });
    }
    if (document.startViewTransition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      void document.startViewTransition(update).ready.catch(() => {});
    } else update();
  }

  function leaveMatch(scenario: Scenario, target: Tab) {
    setChapterId(chapters.find((chapter) => chapter.scenarios.some((entry) => entry.id === scenario.id))?.id ?? null);
    setRoute({ name: "map" });
    setTab(target);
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
          inquiryShow={volumes.inquiryShow !== false}
          onChange={remember}
          onPause={() => leaveMatch(route.game.scenario, "map")}
          onHelp={() => leaveMatch(route.game.scenario, "codex")}
          onExit={() => {
            setSave((current) => ({ ...current, match: null }));
            leaveMatch(route.game.scenario, "map");
          }}
          onRestart={() => start(scenarioById(route.game.scenario.id) ?? { ...route.game.scenario, dealMode: "random" }, freshSeed())}
          onNext={afterWin(route.game, () => leaveMatch(route.game.scenario, "map"), start)}
        />
      ) : (
        <>
          <ShellNav tab={tab} onTab={(next) => {
            if (next === "map" && tab === "map") selectChapter(null);
            setTab(next);
          }} onUpdates={() => setUtility("updates")} soundControl={soundControl} />
          {tab === "map" ? (
            <CampaignMap
              key={chapterId ?? "index"}
              chapter={activeChapter}
              save={save}
              continueMatch={continueMatch}
              onChapter={selectChapter}
              onContinue={resume}
              onOpen={(scenario) => setRoute({ name: "briefing", scenario })}
              onCustom={openCustomCase}
            />
          ) : (
            <CodexScreen save={save} onOpenRole={setCodexRole} onOpenRule={setRuleId} onResume={continueMatch ? resume : undefined} />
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
          <CustomCase audio={audio} draft={save.customCase} onChange={changeCustomCase} onReview={(scenario) => setRoute({ name: "briefing", scenario })} />
        </ShellSheet>
      ) : null}
      {route.name === "briefing" ? (
        <Briefing
          scenario={route.scenario}
          onBack={() => setRoute({ name: route.scenario.id.startsWith("custom-") ? "custom" : "map" })}
          onStart={(seed) => start(route.scenario, seed)}
          onOpenRole={setCodexRole}
          audio={audio}
        />
      ) : null}
      {activeRole ? (
        <ShellSheet
          title={activeRole.name}
          className="role-reference"
          backdropHint="点击空白处以关闭"
          onDismiss={() => setCodexRole(null)}
        >
          <div className={`role-folio is-${activeRole.faction}`}>
            <div className="role-folio-emblem" aria-hidden="true"><RoleGlyph role={activeRole.id} /></div>
            <dl className="role-folio-details">
              <div><dt>阵营</dt><dd>{membershipLabel(activeRole.id)}</dd></div>
              <div><dt>发动时机</dt><dd>{activeRole.timing}</dd></div>
              <div><dt>能力</dt><dd>{activeRole.blurb}</dd></div>
              <div><dt>{activeRole.faction === "evil" ? "伪装口供示例" : "口供示例"}</dt><dd>{roleGuide?.example ?? activeRole.testimony}</dd></div>
              {activeRole.id !== "bystander" ? <div><dt>伪装辨别</dt><dd>{activeRole.fake}</dd></div> : null}
            </dl>
          </div>
          {roleGuide ? <section className="role-clarifier"><h3>容易混淆</h3><strong>{roleGuide.question}</strong><p>{roleGuide.answer}</p></section> : null}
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
      {utility ? (
        <ShellSheet
          key={utility}
          title={utility === "audio" ? "声音设置" : "更新公告"}
          onDismiss={() => setUtility(null)}
          actions={<button className="btn go" type="button" onClick={() => setUtility(null)}>完成</button>}
        >
          {utility === "audio" ? <AudioSettings audio={audio} volumes={volumes} onChange={changeVolumes} /> : <UpdateNotices />}
        </ShellSheet>
      ) : null}
    </div>
  );
}

function ShellNav({ tab, onTab, onUpdates, soundControl }: {
  tab: Tab;
  onTab: (tab: Tab) => void;
  onUpdates: () => void;
  soundControl: ReactNode;
}) {
  return (
    <header className="shell-nav">
      <div className="shell-width shell-nav-inner">
        <button className="shell-brand" type="button" onClick={() => onTab("map")}>
          <span className="shell-brand-glyph" aria-hidden="true"><RoleGlyph role="bystander" /></span>
          奇案小镇
        </button>
        <nav className="shell-tabs" aria-label="主导航">
          <button type="button" aria-pressed={tab === "map"} onClick={() => onTab("map")}>关卡</button>
          <button type="button" aria-pressed={tab === "codex"} onClick={() => onTab("codex")}>图鉴</button>
          <button type="button" aria-haspopup="dialog" onClick={onUpdates}>公告</button>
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

function CodexScreen({ save, onOpenRole, onOpenRule, onResume }: {
  save: SaveData;
  onOpenRole: (id: RoleId) => void;
  onOpenRule: (title: string) => void;
  onResume?: () => void;
}) {
  const [category, setCategory] = useState<"roles" | "rules" | "achievements">("roles");
  const finishedCases = campaign.filter((item) => save.completed.includes(item.id)).length;
  const achievements = [
    { title: "入门调查员", task: "完成教学", earned: save.tutorialDone },
    { title: "第一份结案报告", task: "通关任一主线案件", earned: finishedCases > 0 },
    ...chapters.map((chapter) => ({
      title: `${chapter.title} · 结案`,
      task: `通关第 ${chapter.number} 章全部案件`,
      earned: chapter.scenarios.every((item) => save.completed.includes(item.id)),
    })),
  ];
  return (
    <main className="shell-width shell-main codex-view">
      <header className="codex-intro">
        <h1>图鉴</h1>
        {onResume ? <button className="btn ghost" type="button" onClick={onResume}>继续本局</button> : null}
      </header>
      <nav className="codex-categories" aria-label="图鉴分类">
        <button type="button" aria-pressed={category === "roles"} onClick={() => setCategory("roles")}><RoleGlyph role="journalist" />角色图鉴</button>
        <button type="button" aria-pressed={category === "rules"} onClick={() => setCategory("rules")}><RoleGlyph role="inspector" />规则详解</button>
        <button type="button" aria-pressed={category === "achievements"} onClick={() => setCategory("achievements")}><RoleGlyph role="sheriff" />成就收集</button>
      </nav>
      {category === "rules" ? <section className="codex-section" aria-label="规则详解">
        <div className="codex-entries codex-rules">
          {RULES.map((rule) => (
            <button key={rule.title} type="button" className="codex-entry" onClick={() => onOpenRule(rule.title)}>
              <span className="codex-icon"><RoleGlyph role={rule.icon} /></span>
              <strong>{rule.title}</strong>
            </button>
          ))}
        </div>
      </section> : null}
      {category === "roles" ? factions.map((faction) => (
        <section key={faction} className={`codex-section is-${faction}`} aria-labelledby={`codex-${faction}-title`}>
          <h2 id={`codex-${faction}-title`}>{factionLabel(faction)} <span className="codex-faction-count">{ROLE_ORDER.filter((id) => factionOfRole(id) === faction).length} 角色</span></h2>
          <div className="codex-entries">
            {ROLE_ORDER.filter((id) => factionOfRole(id) === faction).map((id) => (
              <button key={id} type="button" className="codex-entry" onClick={() => onOpenRole(id)}>
                <span className="codex-icon"><RoleGlyph role={id} /></span>
                <span className="codex-role-text"><strong>{roleName(id)}</strong><small>{AFFILIATIONS[affiliationOfRole(id)].name} · {roleDef(id).timing}</small></span>
              </button>
            ))}
          </div>
        </section>
      )) : null}
      {category === "achievements" ? <section className="codex-section" aria-label="成就收集">
        <h2>已解锁 {achievements.filter((entry) => entry.earned).length} / {achievements.length}</h2>
        <ul className="achievement-list">
          {achievements.map((entry) => <li className="codex-entry" key={entry.title} data-earned={entry.earned}>
            <span className="codex-icon"><RoleGlyph role="sheriff" /></span>
            <span className="codex-role-text"><strong>{entry.title}</strong><small>{entry.task}</small></span>
            <span className="achievement-state">{entry.earned ? "已解锁" : "未解锁"}</span>
          </li>)}
        </ul>
      </section> : null}
    </main>
  );
}

function Briefing({ scenario, onBack, onStart, onOpenRole, audio }: {
  scenario: Scenario;
  onBack: () => void;
  onStart: (seed?: number) => void;
  onOpenRole: (role: RoleId) => void;
  audio: TownAudio;
}) {
  const [replaySeed, setReplaySeed] = useState("");
  const campaignIndex = campaign.findIndex((level) => level.id === scenario.id);
  const artIndex = scenario.id === tutorial.id ? 0 : campaignIndex < 0 ? null : campaignIndex + 1;
  const chapter = chapters.find((item) => item.scenarios.some((entry) => entry.id === scenario.id));
  const code = chapter ? `${chapter.number}-${chapter.scenarios.findIndex((entry) => entry.id === scenario.id) + 1}` : undefined;
  return (
    <ShellSheet
      title={scenario.title}
      className="case-briefing"
      code={code}
      onDismiss={onBack}
      actions={<><button className="btn ghost" type="button" data-sound="close" onClick={onBack}>返回</button><button className="btn go" type="button" data-sound="manual" onClick={() => onStart(replaySeed ? Number(replaySeed) : undefined)}>开始游戏</button></>}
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
      <p className="briefing-quota">{`第 2 日可问询 ${scenario.inquiriesPerDay} 人`}{scenario.mode === "campaign" ? ` · 第 3 日起每日 ${inquiryLimit(scenario, 2)} 人` : ""}</p>
      <BriefingRoster players={scenario.players} onOpenRole={onOpenRole} audio={audio} />
      {scenario.mode !== "skirmish" && <details className="briefing-details">
        <summary>按种子重演</summary>
        <label className="briefing-seed">本局种子<input inputMode="numeric" maxLength={9} placeholder="留空则重新抽签"
          value={replaySeed} onChange={(event) => setReplaySeed(event.target.value.replace(/\D/g, ""))}/></label>
      </details>}
    </ShellSheet>
  );
}

function ShellSheet({ title, onDismiss, actions, children, className, code, backdropHint }: {
  title: string;
  onDismiss: () => void;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  code?: string;
  backdropHint?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const hintId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={className ? `shell-sheet ${className}` : "shell-sheet"}
      data-sound="backdrop"
      aria-labelledby={titleId}
      aria-describedby={backdropHint ? hintId : undefined}
      onCancel={(event) => { event.preventDefault(); onDismiss(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onDismiss(); }}
    >
      <div className="shell-sheet-card">
        <header className="shell-sheet-heading">
          <div>
            {code ? <span className="case-briefing-code">{code}</span> : null}
            <h2 id={titleId}>{title}</h2>
          </div>
          <button className="shell-sheet-close" type="button" data-sound="close" aria-label="关闭窗口" onClick={onDismiss}>×</button>
        </header>
        <div className="shell-sheet-content">{children}</div>
        {actions ? <footer className="shell-sheet-actions">{actions}</footer> : null}
      </div>
      {backdropHint ? <button id={hintId} className="sheet-backdrop-hint" type="button" data-sound="close" onClick={onDismiss}>{backdropHint}</button> : null}
    </dialog>
  );
}
