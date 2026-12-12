import { useEffect, useId, useRef, useState } from "react";
import type { AudioVolumes, TownAudio } from "../audio.ts";
import { deliveryVoices, sameClue, type DeliveryVoice } from "../game/voice-scenes.ts";
import { playSceneLine, prepareSceneVoices } from "./testimony-audio.ts";

export function AudioButton({ audible, onOpen }: { audible: boolean; onOpen: () => void }) {
  return (
    <button
      className="audio-button"
      type="button"
      aria-label="声音设置"
      aria-haspopup="dialog"
      data-audible={audible}
      title={audible ? "声音设置" : "声音设置 · 已静音"}
      onClick={onOpen}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 10v4h4l5 4V6l-5 4H4Z" />
        {audible ? <path d="M16 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10" /> : <path d="m16 10 5 5m0-5-5 5" />}
      </svg>
    </button>
  );
}

const castNames = { watcher:"观察者", inspector:"线人", doctor:"护士", reporter:"记者", guard:"保镖", neighbor:"街坊" };

export function AudioSettings({ audio, volumes, onChange }: { audio: TownAudio; volumes: AudioVolumes; onChange: (volumes: AudioVolumes) => void }) {
  const [playing, setPlaying] = useState<DeliveryVoice | null>(null);
  const stop = useRef<(() => void) | undefined>(undefined);
  useEffect(() => {
    prepareSceneVoices(audio);
    return () => stop.current?.();
  }, [audio]);
  function listen(voice: DeliveryVoice) {
    stop.current?.();
    if (playing === voice) { setPlaying(null); return; }
    setPlaying(voice);
    stop.current = playSceneLine(audio,voice,sameClue,() => setPlaying(null));
  }
  return (
    <div className="audio-settings">
      <label className="preference-line">界面语言 / Language
        <select aria-label="Language" value={volumes.language ?? "zh"} onChange={event => onChange({ ...volumes, language: event.target.value === "en" ? "en" : "zh" })}>
          <option value="zh" translate="no">简体中文</option><option value="en" translate="no">English</option>
        </select>
      </label>
      <label className="preference-line">角色配音<input type="checkbox" checked={volumes.voice !== false} onChange={e => onChange({ ...volumes, voice: e.target.checked })}/></label>
      <label className="preference-line">问询时自动播放演出<input type="checkbox" checked={volumes.inquiryShow !== false} onChange={e => onChange({ ...volumes, inquiryShow: e.target.checked })}/></label>
      <label className="preference-line">播放发牌与夜间过场<input type="checkbox" checked={volumes.nightShow !== false} onChange={e => onChange({ ...volumes, nightShow: e.target.checked })}/></label>
      {audio.chapterTitle && <div style={{ display: "flex", alignItems: "center", gap: ".6em", fontSize: ".88em" }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/><path d="M5 12a7 7 0 0 1 7-7m7 7a7 7 0 0 1-7 7"/>
        </svg>
        <span>章节配乐</span> <strong>{audio.chapterTitle}</strong>
      </div>}
      <VolumeSlider label="背景音乐" value={volumes.music} onChange={(music) => onChange({ ...volumes, music })} />
      <VolumeSlider label="音效与配音" value={volumes.effects} onChange={(effects) => onChange({ ...volumes, effects })} />
      <fieldset className="cast-audition"><legend>同一句口供，听听不同的人</legend>
        <p>“{sameClue}”</p><div>{deliveryVoices.map(voice => <button key={voice} type="button" data-sound="manual"
          disabled={!volumes.effects || volumes.voice === false} aria-pressed={playing===voice} onClick={() => listen(voice)}>
          {playing===voice ? "■" : "▷"} {castNames[voice]}</button>)}</div>
      </fieldset>
    </div>
  );
}

function VolumeSlider({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  const id = useId();
  const text = value === 0 ? "静音" : `${value}%`;
  return (
    <div className="volume-control" data-muted={value === 0}>
      <div>
        <label htmlFor={id}>{label}</label>
        <span aria-hidden="true">{text}</span>
      </div>
      <input id={id} type="range" min={0} max={100} value={value} aria-valuetext={text} onChange={(event) => onChange(event.currentTarget.valueAsNumber)} />
    </div>
  );
}
