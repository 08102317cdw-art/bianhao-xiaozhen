import { useEffect, useRef, useState, type CSSProperties } from "react";
import { type CampaignChapter } from "../game/scenarios.ts";
import { chapterArt } from "./chapterArt.ts";
import { chapterStories } from "./chapterStories.ts";
import { ArchiveIcon } from "./ArchiveIcon.tsx";
import { chapterNames } from "./CampaignMap.tsx";
import sunrise from "../assets/dawn.webp";
import "./chapter-film.css";

const dial = Array.from({length:60}, (_,i)=>i);

function Dial({ending}: {ending:boolean}) {
  return <svg className="reel-dial" viewBox="-160 -160 320 320" fill="none" stroke="currentColor" aria-hidden="true">
    {[110,127,131,145].map(r=><circle key={r} r={r}/>)}
    {dial.map(i=><path key={i} d={i%5 === 0 ? "M0 -112V-125M0 -134l-3 -5 3 -4 3 4Z" : "M0 -119V-125"} strokeWidth={i%5===0?2:1} transform={`rotate(${i*6})`}/>)}
    <g className="reel-hands" fill="currentColor">
      <circle r="5"/>
      <path d="M-1 26V-78l-2 -10 3 -14 3 14-2 10V26Z"/>
      <path d="M0 -74 -4 -55 -2 -18 0 -6 2 -18 4 -55Z" transform={ending ? "rotate(0)" : "rotate(-30)"} />
    </g>
  </svg>;
}

interface Props {
  chapter: CampaignChapter;
  ending: boolean;
  onFinish: () => void;
  onNextChapter?: () => void;
  starting: boolean;
}

export function ChapterFilm({chapter, ending, onFinish, onNextChapter, starting}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [frame, setFrame] = useState(0);
  const [paused, setPaused] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const lines = chapterStories[chapter.id]![ending ? "ending" : "intro"];
  const last = frame === lines.length-1;
  const finale = chapter.id === "clocktower" && ending && last;
  const daylight = chapter.id === "clocktower" && ending && frame >= 2;
  const advance = () => last ? onFinish() : setFrame(frame+1);
  useEffect(()=>{
    const dialog = ref.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  useEffect(()=>{
    if (paused || last) return;
    const timer = window.setTimeout(()=>setFrame(frame+1),5600);
    return ()=>clearTimeout(timer);
  },[frame,paused,last]);

  return <dialog className="chapter-film" ref={ref} aria-labelledby="film-heading" data-chapter={chapter.id}
    onCancel={event=>{ event.preventDefault(); onFinish(); }}
    onKeyDown={event=>{
      if (event.key === "ArrowRight") advance();
      if (event.key === "ArrowLeft") setFrame(Math.max(0,frame-1));
    }}>
    <div className="film-stage" data-paused={paused} data-daylight={daylight}>
      <div className="film-art" aria-hidden="true">
        <img src={chapterArt(chapter)} alt=""/>
        {chapter.id === "clocktower" && ending && <img className="film-sunrise" src={sunrise} alt="" />}
        <div className="reel-weather">
          {Array.from({length:42},(_,i)=><i key={i} style={{
            left:(i*37%100)+"%", top:(i*51%100)+"%", animationDelay:`-${i*0.41}s`,
            "--period": (4+(i*7)%8)+"s",
          } as CSSProperties}/>)}
        </div>
      </div>
      <Dial ending={ending}/>
      {!last && <button className="film-skip" onClick={onFinish} data-sound="skip">跳过</button>}
      <div className="film-copy">
        <span className="foil-label">{chapterNames[chapter.number-1]} · {ending ? "尾声" : "序幕"}</span>
        <h1 id="film-heading">{chapter.title}</h1>
        <p key={frame} aria-live="polite">{lines[frame]}</p>
        {finale && <strong className="fin">全剧终</strong>}
        <div className="film-buttons">
          {!last && <button aria-pressed={paused} onClick={()=>setPaused(!paused)}>{paused?"自动播放":"暂停"}</button>}
          {frame>0 && <button onClick={()=>setFrame(frame-1)} data-sound="previous">上一幕</button>}
          <button onClick={advance} data-sound="next">{last ? starting ? "开始调查" : "回到章节" : "下一幕"}<ArchiveIcon name="arrow"/></button>
          {last && onNextChapter && <button onClick={onNextChapter}>下一章<ArchiveIcon name="arrow"/></button>}
        </div>
      </div>
      <div className="film-timeline" aria-hidden="true">
        {lines.map((line,i)=><span key={line} data-fill={i<frame || (i===frame && last) ? "full" : i===frame ? "animate" : "none"}/>)}
      </div>
    </div>
  </dialog>;
}
