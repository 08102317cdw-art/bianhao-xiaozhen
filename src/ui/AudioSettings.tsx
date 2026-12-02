import { useId } from "react";
import type { AudioVolumes } from "../audio.ts";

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

export function AudioSettings({ volumes, onChange }: { volumes: AudioVolumes; onChange: (volumes: AudioVolumes) => void }) {
  return (
    <div className="audio-settings">
      <VolumeSlider label="背景音乐" value={volumes.music} onChange={(music) => onChange({ ...volumes, music })} />
      <VolumeSlider label="音效与配音" value={volumes.effects} onChange={(effects) => onChange({ ...volumes, effects })} />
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
