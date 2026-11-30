import type { CSSProperties } from "react";
import { campaign, chapters, tutorial, type CampaignChapter } from "../game/scenarios.ts";
import { clearedForProgress, type SaveData } from "../game/storage.ts";
import type { GameState, Scenario } from "../game/types.ts";
import { CaseSketch, CitySketch, InkDrawing } from "./SketchArt.tsx";
import blizzardArt from "../assets/blizzard-lodge.jpg";
import ringRoadArt from "../assets/ring-road.jpg";
import "./campaign-map.css";

function MapIcon({ name }: { name: "back" | "open" | "lock" | "check" }) {
  const paths = {
    back: "M21 12H4m7-7-7 7 7 7",
    open: "M3 12h17m-6-6 6 6-6 6",
    lock: "M6 10h12v10H6zm2 0V7a4 4 0 0 1 8 0v3m-4 4v2",
    check: "m4 13 5 5L21 6",
  };
  return <InkDrawing className="map-icon" viewBox="0 0 24 24" weight={2.2}><path d={paths[name]} /></InkDrawing>;
}

function ChapterCover({ chapter, completed, onOpen }: {
  chapter: CampaignChapter;
  completed: string[];
  onOpen?: () => void;
}) {
  const expanded = !onOpen;
  const total = chapter.scenarios.length;
  const count = chapter.scenarios.filter((scene) => completed.includes(scene.id)).length;
  const style = { viewTransitionName: `archive-${chapter.id}` };
  const CoverText = expanded ? "div" : "span";
  const content = <>
    <span className="chapter-cover-paper" aria-hidden="true" />
    <span className="chapter-cover-city" aria-hidden="true">
      <img src={chapter.id === "blizzard" ? blizzardArt : ringRoadArt} alt="" width={1536} height={1024} loading={expanded || chapter.number === 1 ? "eager" : "lazy"} />
    </span>
    <CoverText className="chapter-cover-copy">
      <span className="chapter-tab">第 {chapter.number} 章</span>
      {expanded ? <h1 id="campaign-heading" tabIndex={-1}>{chapter.title}</h1> : <strong className="chapter-name">{chapter.title}</strong>}
      <span className="chapter-district">{chapter.district}</span>
      <span className="chapter-count">已结案 <strong>{count}<span> / {total}</span></strong></span>
      <span className="chapter-progress" aria-hidden="true">
        {chapter.scenarios.map((scene) => <i key={scene.id} data-complete={completed.includes(scene.id)} />)}
      </span>
    </CoverText>
  </>;
  if (expanded) return <header className="chapter-cover chapter-cover-open" style={style}>{content}</header>;
  return <button type="button" className="chapter-cover chapter-folder" style={style} onClick={onOpen}>
    {content}
    <span className="chapter-open-action">打开章节 <MapIcon name="open" /></span>
  </button>;
}

function SnowRoute() {
  return <svg className="snow-route-survey" viewBox="0 0 240 560" preserveAspectRatio="none" fill="none">
    {[0, 1, 2, 3, 4, 5].map((i) => <g key={i} transform={`translate(0 ${i * 106 - 38})`}>
      <path d="M-5 82Q30 92 67 58T137 37Q172 42 193 13T255 1M-9 91Q31 104 70 67T140 45Q176 49 200 19T255 9M-8 100Q34 113 75 75T147 53Q182 57 207 27T255 17" />
    </g>)}
  </svg>;
}

function CaseRoute({ chapter, save, inProgress, onOpen }: {
  chapter: CampaignChapter;
  save: SaveData;
  inProgress: string | undefined;
  onOpen: (scenario: Scenario) => void;
}) {
  const all = campaign.map((scenario, index) => ({
    id: scenario.id,
    open: clearedForProgress(save, index === 0 ? "tutorial" : campaign[index - 1]!.id),
    done: save.completed.includes(scenario.id),
    assisted: clearedForProgress(save, scenario.id) && !save.completed.includes(scenario.id),
  }));
  const next = all.find((scene) => scene.open && !scene.done && !scene.assisted)?.id;
  const total = chapter.scenarios.length;
  const route = chapter.scenarios.map((_, index) => `${index % 2 ? 69 : 31},${(index + .5) / total * 100}`).join(" ");
  return (
    <section className="chapter-route" aria-label={`${chapter.title}关卡路线`} style={{ "--route-count": total } as CSSProperties}>
      <div className="route-landmarks" aria-hidden="true">
        {chapter.id === "blizzard" ? <SnowRoute /> : <>
          <CitySketch className="route-landmark route-landmark-first" />
          <CitySketch className="route-landmark route-landmark-last" />
        </>}
      </div>
      <svg className="route-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <polyline points={route} vectorEffect="non-scaling-stroke" />
        <polyline className="route-line-center" points={route} vectorEffect="non-scaling-stroke" />
      </svg>
      <ol className="case-route-list">
        {chapter.scenarios.map((scenario, index) => {
          const info = all.find((scene) => scene.id === scenario.id)!;
          const active = scenario.id === inProgress;
          const highlighted = active || scenario.id === next;
          const open = info.open || info.done || info.assisted || active;
          const status = active ? "调查中" : info.done ? "已结案" : info.assisted ? "指引通关" : open ? "可调查" : "未解锁";
          return <li key={scenario.id} className="case-route-stop">
            <button type="button" className="case-ticket"
              disabled={!open}
              aria-current={highlighted ? "step" : undefined}
              data-state={active ? "active" : info.done ? "done" : highlighted ? "next" : open ? "open" : "locked"}
              onClick={() => onOpen(scenario)}>
              <span className="case-ticket-ink" aria-hidden="true" />
              <span className="case-ticket-art"><CaseSketch motif={campaign.indexOf(scenario) + 1} /></span>
              <span className="case-ticket-info">
                <span className="case-ticket-id">{chapter.number}-{index + 1}</span>
                <strong>{scenario.title}</strong>
                <span className="case-ticket-status">
                  <MapIcon name={info.done && !active ? "check" : open ? "open" : "lock"} />{status}
                </span>
              </span>
            </button>
          </li>;
        })}
      </ol>
    </section>
  );
}

export function CampaignMap({ save, continueMatch, chapter, onChapter, onContinue, onOpen, onCustom }: {
  save: SaveData;
  continueMatch: GameState | null;
  chapter: CampaignChapter | null;
  onChapter: (id: string | null) => void;
  onContinue: () => void;
  onOpen: (scenario: Scenario) => void;
  onCustom: () => void;
}) {
  if (chapter) return <main className="shell-width campaign-shell chapter-page" aria-labelledby="campaign-heading">
    <div className="chapter-toolbar">
      <button className="chapter-back" type="button" onClick={() => onChapter(null)}><MapIcon name="back" />章节索引</button>
      {continueMatch && chapter.scenarios.some((scene) => scene.id === continueMatch.scenario.id) ?
        <button className="btn go campaign-resume" type="button" onClick={onContinue}>继续本局 <MapIcon name="open" /></button> : null}
    </div>
    <ChapterCover chapter={chapter} completed={save.completed} />
    {chapter.number === 2 && !clearedForProgress(save, "c8") ? <p className="route-gate"><MapIcon name="lock" />通关 1-8「半句真话」后解锁首案</p> : chapter.number === 1 && !clearedForProgress(save, "tutorial") ? <p className="route-gate">
      <MapIcon name="lock" />通关<button type="button" onClick={() => onOpen(tutorial)}>教学</button>后解锁首案
    </p> : null}
    <CaseRoute chapter={chapter} save={save} inProgress={continueMatch?.scenario.id} onOpen={onOpen} />
  </main>;

  return <main className="shell-width campaign-shell campaign-index" aria-labelledby="campaign-heading">
    <header className="campaign-index-head">
      <h1 id="campaign-heading" tabIndex={-1}>案件索引</h1>
      {continueMatch ? <button className="btn go campaign-resume" type="button" onClick={onContinue}>继续本局 <MapIcon name="open" /></button> : null}
    </header>
    <ol className="chapter-index-list" aria-label="主线章节">
      {chapters.map((item) => <li key={item.id}><ChapterCover chapter={item} completed={save.completed} onOpen={() => onChapter(item.id)} /></li>)}
    </ol>
    <div className="campaign-shortcuts">
      <button className="campaign-shortcut" type="button" onClick={() => onOpen(tutorial)}>
        <CaseSketch motif={0} /><span><strong>教学</strong><small>{save.tutorialDone ? "已通关" : clearedForProgress(save, "tutorial") ? "指引通关" : "熟悉问询和处刑"}</small></span>
        <MapIcon name={clearedForProgress(save, "tutorial") ? "check" : "open"} />
      </button>
      <button className="campaign-shortcut" type="button" disabled={!clearedForProgress(save, "tutorial")} onClick={onCustom}>
        <CaseSketch motif="free" /><span><strong>自制关卡</strong><small>{clearedForProgress(save, "tutorial") ? "编辑角色名册" : "通关教学后解锁"}</small></span>
        <MapIcon name={clearedForProgress(save, "tutorial") ? "open" : "lock"} />
      </button>
    </div>
  </main>;
}
