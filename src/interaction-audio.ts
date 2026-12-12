type Stroke = [at: number, length: number, wood: number, weight: number, paper: number];

// 轻响由木质触点和纸面摩擦组成。时间、重量和纹理随操作变化。
const gestures = {
  tap: [[0, .045, 490, .04, .10]],
  tab: [[0, .035, 365, .08, .09], [.032, .042, 530, .05, .06]],
  open: [[0, .072, 275, .06, .24], [.061, .051, 430, .08, .08]],
  close: [[0, .031, 450, .03, .16], [.024, .065, 195, .14, .10]],
  seat: [[0, .066, 300, .13, .21]],
  peek: [[0, .057, 0, 0, .27], [.055, .065, 380, .11, .14]],
  lift: [[0, .106, 0, 0, .36]],
  ready: [[0, .054, 760, .08, .08]],
  drop: [[0, .125, 168, .23, .27]],
  return: [[0, .045, 0, 0, .22], [.05, .044, 240, .07, .10]],
  mark: [[0, .050, 0, 0, .22], [.047, .087, 280, .07, .24]],
  erase: [[0, .060, 0, 0, .18], [.061, .063, 0, 0, .22]],
  phase: [[0, .065, 325, .09, .10], [.065, .076, 465, .09, .06]],
  skip: [[0, .072, 0, 0, .20], [.042, .042, 355, .06, .08]],
  adjust: [[0, .041, 650, .09, .07]],
  replay: [[0, .045, 503, .12, .13], [.057, .074, 285, .08, .14]],
  next: [[0, .068, 0, 0, .21], [.047, .040, 525, .11, .10]],
  previous: [[0, .042, 525, .08, .08], [.041, .084, 0, 0, .19]],
  map: [[0, .095, 0, 0, .31], [.072, .074, 210, .09, .11]],
  pin: [[0, .042, 625, .098, .08], [.037, .088, 244, .13, .07]],
  evidence: [[0, .102, 0, 0, .28], [.074, .093, 189, .18, .09], [.129, .108, 646, .096, .03]],
  confirm: [[0, .075, 340, .12, .09], [.05, .075, 508, .08, .035]],
} satisfies Record<string, Stroke[]>;

export type InteractionCue = keyof typeof gestures;
export type ClickCue = InteractionCue | "stamp";

export function makeInteractionSample(context: AudioContext, cue: InteractionCue) {
  const strokes = gestures[cue];
  const rate = context.sampleRate;
  const duration = Math.max(...strokes.map(([at, length]) => at + length));
  const buffer = context.createBuffer(1, Math.ceil(rate * duration), rate);
  const data = buffer.getChannelData(0);
  let seed = 13441;
  for (const [at, length, wood, weight, paper] of strokes) {
    const offset = Math.round(at * rate);
    const frames = Math.min(Math.ceil(rate * length), data.length - offset);
    let previousNoise = 0;
    for (let frame = 0; frame < frames; frame++) {
      const progress = frame / frames;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed / 0x80000000 - 1;
      const texture = (noise - previousNoise * .72) * paper * (1 - progress) ** 2.5;
      previousNoise = noise;
      const phase = 2 * Math.PI * wood * frame / rate;
      const body = (Math.sin(phase) + .22 * Math.sin(phase * 1.63)) * weight * (1 - progress) ** 5;
      data[offset + frame] += (body + texture) * Math.min(1, frame / (.003 * rate));
    }
  }
  return buffer;
}

export function clickCue(target: EventTarget | null): ClickCue | undefined {
  if (!(target instanceof Element) || target.closest("[inert]")) return;
  const control = target.closest("button, [role='button'], a[href], summary, select, [data-sound]");
  if (!control || control.matches(":disabled, [aria-disabled='true']")) return;
  const cue = control.getAttribute("data-sound");
  if (cue === "manual") return;
  if (cue === "backdrop") return control === target ? "close" : undefined;
  if (cue === "stamp") return cue;
  if (cue && Object.hasOwn(gestures, cue)) return cue as InteractionCue;
  if (control.matches("summary, select, [aria-haspopup='dialog']")) return "open";
  if (control.matches("[aria-pressed]")) return "tab";
  return "tap";
}
