export type InteractionCue =
  | "tap" | "open" | "close" | "seat" | "peek" | "lift" | "ready"
  | "drop" | "return" | "mark" | "phase" | "adjust";

// Short transients leave space for the score and the longer case cues.
const profiles: Record<InteractionCue, [seconds: number, pitch: number, endPitch: number, tone: number, paper: number]> = {
  tap:    [0.045, 620, 420, 0.12, 0.13],
  open:   [0.112, 420, 690, 0.14, 0.17],
  close:  [0.075, 440, 240, 0.12, 0.15],
  seat:   [0.066, 690, 550, 0.14, 0.18],
  peek:   [0.102, 520, 810, 0.16, 0.16],
  lift:   [0.106, 400, 610, 0.11, 0.29],
  ready:  [0.054, 950, 850, 0.13, 0.07],
  drop:   [0.125, 245, 120, 0.26, 0.25],
  return: [0.084, 315, 165, 0.1, 0.18],
  mark:   [0.135, 420, 230, 0.24, 0.22],
  phase:  [0.162, 300, 545, 0.2, 0.17],
  adjust: [0.041, 840, 630, 0.10, 0.07],
};

export function makeInteractionSample(context: AudioContext, cue: InteractionCue) {
  const [duration, pitch, endPitch, tone, paper] = profiles[cue];
  const frames = Math.ceil(context.sampleRate * duration);
  const buffer = context.createBuffer(1, frames, context.sampleRate);
  const data = buffer.getChannelData(0);
  let phase = 0;
  let seed = 13441;
  let previousNoise = 0;
  for (let frame = 0; frame < frames; frame++) {
    const progress = frame / frames;
    phase += 2 * Math.PI * (pitch + (endPitch - pitch) * progress) / context.sampleRate;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 0x80000000 - 1;
    const texture = (noise - previousNoise * 0.8) * paper * (1 - progress) ** 5;
    previousNoise = noise;
    const body = (Math.sin(phase) + 0.24 * Math.sin(phase * 2.6)) * tone * (1 - progress) ** 2.5;
    data[frame] = (body + texture) * Math.min(1, frame / (0.002 * context.sampleRate));
  }
  return buffer;
}

export function clickCue(target: EventTarget | null): InteractionCue | undefined {
  if (!(target instanceof Element) || target.closest("[inert]")) return;
  const control = target.closest<HTMLElement>("button, a[href], summary, select, [data-sound]");
  if (!control || control.matches(":disabled, [aria-disabled='true'], [data-sound='manual']")) return;
  if (control.dataset.sound === "backdrop") return control === target ? "close" : undefined;
  if (control.dataset.sound === "close") return "close";
  if (control.dataset.sound === "phase") return "phase";
  return control.matches("summary, select, [aria-haspopup='dialog']") ? "open" : "tap";
}
