import { createSkirmish } from "../game/skirmish.ts";
import { freshSeed } from "../game/deal.ts";
import { campaign, chapters, tutorial, type CampaignChapter } from "../game/scenarios.ts";
import { clearedForProgress, type SaveData } from "../game/storage.ts";
import type { GameState, Scenario } from "../game/types.ts";
import { chapterArt } from "./chapterArt.ts";
import { ArchiveIcon } from "./ArchiveIcon.tsx";
import { chapterStories } from "./chapterStories.ts";
import guide from "../assets/guide.webp";
import mask from "../assets/mask.webp";
import quill from "../assets/quill.webp";
import "./campaign-map.css";

const numerals = ["I","II","III","IV","V"];
export const chapterNames = ["第一章","第二章","第三章","第四章","终章"];

function Corners() {
  return <span aria-hidden="true" className="foil-frame">{[0,1,2,3].map(n => <svg key={n} viewBox="0 0 40 40" fill="currentColor">
    <path d="M0 33V0h33L21 2H2v19zm4-15V4h14L9 6zM0 36l2-3 2 3-2 3zM36 0l3 2-3 2-3-2z"/>
  </svg>)}</span>;
}

function Progress({chapter,save}: {chapter: CampaignChapter; save: SaveData}) {
  const cleared = chapter.scenarios.filter(s=>clearedForProgress(save,s.id)).length;
  return <span className="folio-progress">
    <span aria-hidden="true">{chapter.scenarios.map(s => <i key={s.id} data-done={clearedForProgress(save,s.id)} />)}</span>
    <span>{cleared} / {chapter.scenarios.length}</span>
  </span>;
}

interface MapProps {
  save: SaveData;
  continueMatch: GameState | null;
  chapter: CampaignChapter | null;
  onChapter: (id: string | null) => void;
  onContinue: () => void;
  onOpen: (scenario: Scenario) => void;
  onCustom: () => void;
  onStory: (ending: boolean) => void;
}

function ChapterPage({chapter, save, onChapter, continueMatch, onOpen, onContinue, onStory}: MapProps & {chapter: CampaignChapter}) {
  const story = chapterStories[chapter.id]!;
  const ending = clearedForProgress(save,chapter.scenarios.at(-1)!.id);
  const index = chapter.number - 1;
  const current = continueMatch?.scenario.id;
  return <main className="shell-width chapter-page" aria-labelledby="campaign-heading"
    onKeyDown={e => { if (e.key === "Escape") onChapter(null); }}>
    <nav className="archive-tools">
      <button data-sound="close" onClick={()=>onChapter(null)}><ArchiveIcon name="back"/>章节索引</button>
      <div>{chapters.map((ch,i) => <button key={ch.id} aria-label={ch.title} title={ch.title} aria-current={ch === chapter ? "page" : undefined} onClick={()=>onChapter(ch.id)}>{numerals[i]}</button>)}</div>
    </nav>
    <div className="open-folio">
      <section className="spread-cover" style={{viewTransitionName: "cover-"+chapter.id}}>
        <img src={chapterArt(chapter)} alt="" />
        <Corners/>
        <div>
          <span className="foil-label">{chapterNames[index]}</span>
          <h1 id="campaign-heading" tabIndex={-1}>{chapter.title}</h1>
          <span className="folio-place"><ArchiveIcon name="place"/>{chapter.district}</span>
          <p>{story.intro[0]}</p>
          <div className="story-controls">
            <button onClick={()=>onStory(false)}><ArchiveIcon name="play"/>章节序幕</button>
            {ending && <button onClick={()=>onStory(true)}><ArchiveIcon name="play"/>尾声</button>}
          </div>
        </div>
      </section>
      <section className="files-list">
        <header><h2>案件目录</h2><Progress chapter={chapter} save={save}/></header>
        <ol>{chapter.scenarios.map((scene,i)=>{
          const active = current === scene.id;
          const done = clearedForProgress(save,scene.id);
          return <li key={scene.id}>
            <button className="case-ticket" data-sound="open" data-done={done} aria-current={active ? "step" : undefined} onClick={()=>active ? onContinue() : onOpen(scene)}>
              <span className="ticket-no">{String(i+1).padStart(2,"0")}</span>
              <span className="ticket-text"><strong>{scene.title}</strong><small>{scene.subtitle}</small></span>
              {active ? <span className="ticket-resume">继续本局</span> : done ? <span className="ticket-solved">{save.completed.includes(scene.id) ? "已结案" : "指引通关"}</span> :
                <span className="ticket-size">{scene.players.length} 席</span>}
              <ArchiveIcon name="right"/>
            </button>
            {active && <button className="ticket-new" data-sound="open" onClick={()=>onOpen(scene)}>新开一局</button>}
          </li>;
        })}</ol>
        <footer>{ending ? <button onClick={()=>onStory(true)}>重温尾声 <ArchiveIcon name="arrow"/></button> : <small>完成第八案，解锁章节尾声</small>}
          {chapters[index+1] && <button onClick={()=>onChapter(chapters[index+1]!.id)}>下一章 <ArchiveIcon name="arrow"/></button>}
        </footer>
      </section>
    </div>
  </main>;
}

export function CampaignMap(props: MapProps) {
  const { save, continueMatch, chapter, onChapter, onContinue, onOpen, onCustom } = props;
  if (chapter) return <ChapterPage {...props} chapter={chapter}/>;
  const solves = campaign.filter(item=>clearedForProgress(save,item.id)).length;
  const modes = [
    { title: "新手教学", text: clearedForProgress(save,tutorial.id) ? "重温问询和处刑" : "学习问询与推理", art: guide, open: ()=>onOpen(tutorial) },
    { title: "十六人夜局", text: "随机名册 · 自由推演", art: mask, open: ()=>onOpen(createSkirmish(freshSeed())) },
    { title: "自制关卡", text: "编排你的专属案件", art: quill, open: onCustom },
  ];
  return <main className="shell-width campaign-index" aria-labelledby="campaign-heading">
    <div className="archive-lights" aria-hidden="true">
      {Array.from({length: 24}, (_, i) => <i key={i} style={{
        left: (5 + i * 37 % 91) + "%", bottom: (i * 23 % 63) + "%",
        animationDelay: -(i * .61) + "s", animationDuration: (5 + i % 5) + "s",
      }}/>)}
    </div>
    <header className="archive-heading">
      <div>
        <span className="archive-en" aria-hidden="true">CASE ARCHIVES</span>
        <h1 id="campaign-heading" tabIndex={-1}>案件索引</h1>
        <div className="archive-count"><ArchiveIcon name="folder"/>主线进度 <b>{solves}</b> / {campaign.length}</div>
      </div>
      {continueMatch && <button className="archive-resume" onClick={onContinue}><ArchiveIcon name="play"/><span>继续本局<small>{continueMatch.scenario.title}</small></span></button>}
    </header>
    <ol className="chapter-index-list" aria-label="主线章节">
      {chapters.map((item,i) => <li key={item.id}>
        <button className="chapter-folder" type="button" data-sound="map" style={{ viewTransitionName: "cover-"+item.id }} onClick={()=>onChapter(item.id)}>
          <img src={chapterArt(item)} alt="" />
          <Corners/>
          <span className="folio-number">{numerals[i]}</span>
          {item.scenarios.every(scene => clearedForProgress(save,scene.id)) && (
            <span className="completed-volume" aria-label="已结案"><ArchiveIcon name="check"/></span>
          )}
          <span className="cover-copy">
            <span className="foil-label">{chapterNames[i]}</span>
            <strong>{item.title}</strong>
            <Progress chapter={item} save={save}/>
          </span>
        </button>
      </li>)}
    </ol>
    <div className="mode-row">
      {modes.map(mode=><button key={mode.title} className="archive-mode" data-sound="open" onClick={mode.open}>
        <img src={mode.art} alt=""/><span><strong>{mode.title}</strong><small>{mode.text}</small></span><ArchiveIcon name="right"/>
      </button>)}
    </div>
  </main>;
}
