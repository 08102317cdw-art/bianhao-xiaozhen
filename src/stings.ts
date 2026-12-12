export type Sting = "correct" | "celebrate" | "miss" | "insight" | "overture" | "coda";

export function isSting(cue: string): cue is Sting {
  return Object.hasOwn(stings, cue);
}

interface Tone {
  at: number;
  freq: number;
  dur: number;
  gain: number;
  type: OscillatorType;
  pan?: number;
}

const stings: Record<Sting, { level: number; noise: boolean; notes: Tone[] }> = {
  insight: {
    level: .64,
    noise: true,
    notes: [
      { at: 0, freq: 293.66, dur: .34, gain: .16, type: "triangle", pan: -.19 },
      { at: .081, freq: 440, dur: .59, gain: .19, type: "sine", pan: .17 },
      { at: .154, freq: 659.26, dur: .79, gain: .14, type: "sine" },
      { at: .158, freq: 1319, dur: .28, gain: .042, type: "sine" },
    ],
  },
  overture: {
    level: .71,
    noise: false,
    notes: [
      { at: 0, freq: 73.42, dur: 2.2, gain: .27, type: "sine" },
      { at: .01, freq: 146.83, dur: 1.42, gain: .14, type: "triangle" },
      { at: .063, freq: 220, dur: 1.9, gain: .15, type: "sine", pan: -.32 },
      { at: .13, freq: 293.66, dur: 1.74, gain: .13, type: "triangle", pan: .32 },
      { at: .38, freq: 329.63, dur: 1.69, gain: .083, type: "sine" },
    ],
  },
  coda: {
    level: .63,
    noise: false,
    notes: [
      { at: 0, freq: 146.83, dur: 2.5, gain: .22, type: "triangle" },
      { at: .045, freq: 220, dur: 2.18, gain: .17, type: "sine", pan: -.34 },
      { at: .16, freq: 293.66, dur: 2.26, gain: .13, type: "sine", pan: .28 },
      { at: .32, freq: 369.99, dur: 1.96, gain: .12, type: "triangle" },
      { at: .58, freq: 587.33, dur: 1.87, gain: .15, type: "sine", pan: -.14 },
      { at: .587, freq: 588.48, dur: 1.91, gain: .08, type: "sine", pan: .14 },
    ],
  },
  correct: {
    level: 0.78,
    noise: true,
    notes: [
      { at: 0, freq: 261.63, dur: 0.15, gain: 0.22, type: "triangle" },
      { at: 0.055, freq: 329.63, dur: 0.20, gain: 0.17, type: "triangle", pan: -0.15 },
      { at: 0.125, freq: 392, dur: 0.26, gain: 0.18, type: "sine", pan: 0.18 },
    ],
  },
  celebrate: {
    level: 0.63,
    noise: false,
    notes: [
      { at: 0, freq: 196, dur: 0.21, gain: 0.12, type: "sine" },
      { at: 0.06, freq: 261.63, dur: 0.21, gain: 0.18, type: "triangle", pan: -0.15 },
      { at: 0.14, freq: 523.25, dur: 0.26, gain: 0.14, type: "sine", pan: 0.12 },
    ],
  },
  miss: {
    level: 0.55,
    noise: false,
    notes: [
      { at: 0, freq: 233.08, dur: 0.16, gain: 0.15, type: "triangle" },
      { at: 0.075, freq: 155.56, dur: 0.24, gain: 0.13, type: "sine" },
    ],
  },
};

export function playSting(sting: Sting, context: AudioContext, destination: AudioNode, when = context.currentTime, semitones = 0): number {
  const score = stings[sting];
  const master = context.createGain();
  master.gain.value = score.level;
  master.connect(destination);
  let started = 0;
  const ratio = 2 ** (semitones / 12);
  for (const note of score.notes) started += voice(context, master, when, { ...note, freq: note.freq * ratio });
  if (score.noise) started += tick(context, master, when);
  return started;
}

function voice(context: AudioContext, destination: AudioNode, when: number, note: Tone): number {
  const start = when + note.at;
  const stop = start + note.dur;
  const osc = context.createOscillator();
  const envelope = context.createGain();
  osc.type = note.type;
  osc.frequency.setValueAtTime(note.freq, start);
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(note.gain, start + Math.min(0.02, note.dur / 3));
  envelope.gain.exponentialRampToValueAtTime(0.0001, stop);
  const panner = context.createStereoPanner();
  panner.pan.value = note.pan ?? 0;
  osc.connect(envelope);
  envelope.connect(panner);
  panner.connect(destination);
  osc.onended = () => {
    osc.disconnect();
    envelope.disconnect();
    panner.disconnect();
  };
  osc.start(start);
  osc.stop(stop + 0.02);
  return 1;
}

function tick(context: AudioContext, destination: AudioNode, when: number): number {
  const length = Math.max(1, Math.floor(context.sampleRate * 0.045));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < length; index++) data[index] = (Math.random() * 2 - 1) * (1 - index / length) ** 2;
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const envelope = context.createGain();
  source.buffer = buffer;
  filter.type = "highpass";
  filter.frequency.value = 1400;
  envelope.gain.value = 0.18;
  source.connect(filter);
  filter.connect(envelope);
  envelope.connect(destination);
  source.onended = () => {
    source.disconnect();
    filter.disconnect();
    envelope.disconnect();
  };
  source.start(when);
  return 1;
}
