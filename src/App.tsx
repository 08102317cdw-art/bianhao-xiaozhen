import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createGame, inquiryLimit } from "./game/game.ts";
import { freshSeed } from "./game/deal.ts";
import { RULES } from "./game/rules.ts";
import { roleDef } from "./game/roles.ts";
import { RoleReference, CodexScreen } from "./ui/CodexScreen.tsx";
import { ArchiveIcon, DetectiveMark } from "./ui/ArchiveIcon.tsx";
import { ChapterFilm } from "./ui/ChapterFilm.tsx";
import { chapterArt, findChapter } from "./ui/chapterArt.ts";
import { investigationFor } from "./game/investigation.ts";
import { chapters, scenarioById, tutorial, type CampaignChapter } from "./game/scenarios.ts";
import { customCaseError, defaultCustomCase, type CustomCaseDraft } from "./game/skirmish.ts";
import { clearedForProgress, loadSave, saveWithMatch, writeSave, type SaveData } from "./game/storage.ts";
import type { GameState, RoleId, Scenario } from "./game/types.ts";
import { Play } from "./ui/Play.tsx";
import { AudioButton, AudioSettings } from "./ui/AudioSettings.tsx";
import { setLanguage } from "./ui/locale.ts";
import { readSoundPreference, TownAudio, writeSoundPreference, type AudioVolumes } from "./audio.ts";
import { clickCue } from "./interaction-audio.ts";
import guideArt from "./assets/guide.webp";
import maskArt from "./assets/mask.webp";
import quillArt from "./assets/quill.webp";
import { CustomCase } from "./ui/CustomCase.tsx";
import { CampaignMap } from "./ui/CampaignMap.tsx";
import { UpdateNotices } from "./ui/UpdateNotices.tsx";
import { BriefingRoster } from "./ui/BriefingRoster.tsx";
import "./ui/shell.css";

type Tab = "map" | "codex";

type Route =
  | { name: "map" | "custom" }
  | { name: "film"; chapter: CampaignChapter; ending: boolean; pending?: { scenario: Scenario; seed?: number } }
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
    window.scrollTo(0, 0);
    setPlayKey((key) => key + 1);
    remember(createGame(scenario, seed), true);
  }

  const playedIntros = useRef(new Set<string>());
  function showFilm(chapter: CampaignChapter, ending: boolean, pending?: { scenario: Scenario; seed?: number }) {
    if (!ending) playedIntros.current.add(chapter.id);
    setChapterId(chapter.id);
    setTab("map");
    setRoute({ name: "film", chapter, ending, pending });
    audio.play(ending ? "coda" : "overture");
  }

  function begin(scenario: Scenario, seed?: number) {
    const chapter = findChapter(scenario);
    if (chapter && chapter.scenarios[0]?.id === scenario.id && !clearedForProgress(save, scenario.id)
        && !playedIntros.current.has(chapter.id)) {
      showFilm(chapter, false, { scenario, seed });
    } else start(scenario, seed);
  }

  const continueMatch = save.match && save.match.status === "playing" ? save.match : null;
  const rule = RULES.find((item) => item.title === ruleId) ?? null;
  const activeRole = codexRole ? roleDef(codexRole) : null;
  const activeChapter = chapters.find((chapter) => chapter.id === chapterId) ?? null;

  const currentCase = route.name === "game" ? route.game.scenario : route.name === "briefing" ? route.scenario : null;
  const district = currentCase ? currentCase.investigation ?? findChapter(currentCase)?.id : activeChapter?.id;
  useEffect(() => { audio.setChapter(district ?? null); }, [audio, district]);

  function resume() {
    if (continueMatch) {
      window.scrollTo(0, 0);
      setRoute({ name: "game", game: continueMatch });
    }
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
    setChapterId(findChapter(scenario)?.id ?? null);
    setRoute({ name: "map" });
    setTab(target);
    window.scrollTo(0, 0);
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
          nightShow={volumes.nightShow !== false}
          inquiryShow={volumes.inquiryShow !== false}
          onChange={remember}
          onPause={() => leaveMatch(route.game.scenario, "map")}
          onHelp={() => leaveMatch(route.game.scenario, "codex")}
          onExit={() => {
            setSave((current) => ({ ...current, match: null }));
            leaveMatch(route.game.scenario, "map");
          }}
          onRestart={() => start(scenarioById(route.game.scenario.id) ?? { ...route.game.scenario, dealMode: "random" }, freshSeed())}
          onNext={afterWin(route.game, () => leaveMatch(route.game.scenario, "map"),
            scenario => {
              setChapterId(findChapter(scenario)?.id ?? null);
              setRoute({ name: "briefing", scenario });
            }, chapter => showFilm(chapter, true))}
        />
      ) : (
        <>
          <ShellNav tab={tab} onTab={(next) => {
            if (next === "map" && tab === "map") selectChapter(null);
            setTab(next);
            window.scrollTo(0, 0);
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
              onStory={ending => activeChapter && showFilm(activeChapter, ending)}
            />
          ) : (
            <CodexScreen save={save} onOpenRole={setCodexRole} onOpenRule={setRuleId} onResume={continueMatch ? resume : undefined} />
          )}
        </>
      )}
      {route.name === "film" && (
        <ChapterFilm chapter={route.chapter} ending={route.ending} starting={!!route.pending}
          onFinish={() => {
            if (route.pending) start(route.pending.scenario, route.pending.seed);
            else setRoute({name: "map"});
          }}
          onNextChapter={route.ending && chapters[route.chapter.number] ? () => {
            setRoute({name: "map"});
            selectChapter(chapters[route.chapter.number]!.id);
          } : undefined}
        />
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
          onStart={(seed) => begin(route.scenario, seed)}
          existing={continueMatch?.scenario.title}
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
          <RoleReference id={activeRole.id} />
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
          <span className="shell-brand-glyph" aria-hidden="true"><DetectiveMark /></span>
          奇案小镇
        </button>
        <nav className="shell-tabs" aria-label="主导航">
          <button type="button" aria-pressed={tab === "map"} onClick={() => onTab("map")}><ArchiveIcon name="folder" />关卡</button>
          <button type="button" aria-pressed={tab === "codex"} onClick={() => onTab("codex")}><ArchiveIcon name="book" />图鉴</button>
          <button type="button" aria-haspopup="dialog" onClick={onUpdates}><ArchiveIcon name="bell" />公告</button>
          {soundControl}
        </nav>
      </div>
    </header>
  );
}

function afterWin(
  game: GameState,
  openMap: () => void,
  review: (scenario: Scenario) => void,
  epilogue: (chapter: CampaignChapter) => void,
): { label: string; run: () => void } | null {
  if (game.status !== "won") return null;
  if (game.scenario.id === "tutorial") return { label: "去关卡", run: openMap };
  if (game.scenario.mode !== "campaign") return null;
  const chapter = findChapter(game.scenario);
  if (!chapter) return null;
  const index = chapter.scenarios.findIndex(item => item.id === game.scenario.id);
  const next = chapter.scenarios[index + 1];
  if (!next) return { label: "观看尾声", run: () => epilogue(chapter) };
  return { label: "下一关", run: () => review(next) };
}

function Briefing({ existing, scenario, onBack, onStart, onOpenRole, audio }: {
  scenario: Scenario;
  existing?: string;
  onBack: () => void;
  onStart: (seed?: number) => void;
  onOpenRole: (role: RoleId) => void;
  audio: TownAudio;
}) {
  const [confirming, setConfirming] = useState(false);
  const [replaySeed, setReplaySeed] = useState("");
  const tool = investigationFor(scenario);
  const chapter = findChapter(scenario);
  const district = scenario.investigation ?? chapter?.id;
  const illustration = scenario.id === tutorial.id ? guideArt : scenario.id.startsWith("custom-") ? quillArt : maskArt;
  const code = chapter ? `${chapter.number}-${chapter.scenarios.findIndex((entry) => entry.id === scenario.id) + 1}` : undefined;
  const launch = () => onStart(replaySeed ? Number(replaySeed) : undefined);
  return <>
    <ShellSheet
      title={scenario.title}
      className="case-briefing"
      code={code}
      onDismiss={onBack}
      actions={<><button className="btn ghost" type="button" data-sound="close" onClick={onBack}>返回</button><button className="btn go" type="button" data-sound="manual" onClick={() => existing !== undefined ? setConfirming(true) : launch()}>开始游戏</button></>}
    >
      <div className="briefing-overview">
        <div className="briefing-art" aria-hidden="true">
          {district ? <img src={chapterArt(scenario)} alt="" className="stage-preview" data-district={district} />
            : <img src={illustration} alt="" className="stage-preview mode-preview" />}
        </div>
        <details className="briefing-details" open>
          <summary>{scenario.subtitle}</summary>
          <p className="briefing-copy">{scenario.briefing}</p>
        </details>
      </div>
      {tool && <p className="briefing-tool"><strong>{tool.title}</strong>{tool.description}</p>}
      <p className="briefing-quota">{`第 2 日可问询 ${scenario.inquiriesPerDay} 人`}{scenario.mode === "campaign" ? ` · 第 3 日起每日 ${inquiryLimit(scenario, 2)} 人` : ""}</p>
      <BriefingRoster players={scenario.players} onOpenRole={onOpenRole} audio={audio} />
      {scenario.mode !== "skirmish" && <details className="briefing-details">
        <summary>按种子重演</summary>
        <label className="briefing-seed">本局种子<input inputMode="numeric" maxLength={9} placeholder="留空则重新抽签"
          value={replaySeed} onChange={(event) => setReplaySeed(event.target.value.replace(/\D/g, ""))}/></label>
      </details>}
    </ShellSheet>
    {confirming && <ShellSheet title="替换当前对局？" onDismiss={() => setConfirming(false)}
      actions={<>
        <button className="btn ghost" onClick={() => setConfirming(false)}>取消</button>
        <button className="btn go" onClick={launch}>替换并开始</button>
      </>}>
      <p>正在调查《{existing}》。开始新局会覆盖原对局和手记，已结案记录会保留。</p>
    </ShellSheet>}
  </>;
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
