export function AudioToggle({ enabled, onToggle }: { enabled: boolean; onToggle: () => void }) {
  return (
    <button
      className="audio-toggle"
      type="button"
      aria-label="游戏声音"
      aria-pressed={enabled}
      title={enabled ? "关闭游戏声音" : "开启游戏声音"}
      onClick={onToggle}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 10v4h4l5 4V6l-5 4H4Z" />
        {enabled ? <path d="M16 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10" /> : <path d="m16 10 5 5m0-5-5 5" />}
      </svg>
    </button>
  );
}
