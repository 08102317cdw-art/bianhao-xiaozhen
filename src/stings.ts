export type Sting = "correct" | "celebrate" | "miss";

interface Tone {
  at: number;
  freq: number;
  dur: number;
  gain: number;
  type: OscillatorType;
  slide?: number;
  pan?: number;
}

const stings: Record<Sting, { level: number; noise: boolean; notes: Tone[] }> = {
  correct: {
    level: 0.92,
    noise: true,
    notes: [
      { at: 0, freq: 523.25, dur: 0.16, gain: 0.22, type: "triangle" },
      { at: 0.045, freq: 659.25, dur: 0.18, gain: 0.2, type: "triangle", pan: -0.25 },
      { at: 0.09, freq: 783.99, dur: 0.26, gain: 0.22, type: "triangle", pan: 0.28 },
      { at: 0.13, freq: 1046.5, dur: 0.34, gain: 0.16, type: "sine", slide: 1318.5 },
      { at: 0.2, freq: 1567.98, dur: 0.18, gain: 0.07, type: "sine", pan: 0.4 },
    ],
  },
  celebrate: {
    level: 0.84,
    noise: false,
    notes: [
      { at: 0, freq: 196, dur: 1.15, gain: 0.07, type: "sine" },
      { at: 0.02, freq: 261.63, dur: 0.28, gain: 0.16, type: "triangle", pan: -0.3 },
      { at: 0.16, freq: 329.63, dur: 0.28, gain: 0.16, type: "triangle", pan: 0.2 },
      { at: 0.3, freq: 392, dur: 0.3, gain: 0.17, type: "triangle", pan: -0.15 },
      { at: 0.46, freq: 523.25, dur: 0.36, gain: 0.18, type: "triangle", pan: 0.25 },
      { at: 0.64, freq: 659.25, dur: 0.4, gain: 0.14, type: "sine" },
      { at: 0.86, freq: 523.25, dur: 0.42, gain: 0.12, type: "triangle", pan: -0.35 },
      { at: 0.86, freq: 659.25, dur: 0.42, gain: 0.1, type: "sine", pan: 0.15 },
      { at: 0.86, freq: 783.99, dur: 0.48, gain: 0.11, type: "triangle", pan: 0.35 },
    ],
  },
  miss: {
    level: 0.55,
    noise: false,
    notes: [
      { at: 0, freq: 311.13, dur: 0.22, gain: 0.1, type: "sine", slide: 174.61 },
      { at: 0.03, freq: 155.56, dur: 0.2, gain: 0.06, type: "triangle" },
    ],
  },
};

export function playSting(sting: Sting, context: AudioContext, destination: AudioNode, when = context.currentTime): number {
  const score = stings[sting];
  const master = context.createGain();
  master.gain.value = score.level;
  master.connect(destination);
  let started = 0;
  for (const note of score.notes) started += voice(context, master, when, note);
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
  if (note.slide) osc.frequency.exponentialRampToValueAtTime(note.slide, stop);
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
