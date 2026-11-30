export type SoundScene = "town" | "match";

const harmony = [
  [50, 57, 60, 64], [53, 57, 60, 62], [55, 59, 62, 64], [48, 55, 59, 62],
  [50, 57, 60, 65], [45, 57, 60, 64], [52, 55, 59, 62], [55, 57, 62, 64],
] as const;
const tunes = {
  town: { tempo: 70, bass: .115, room: .07, melody: .12, motif: [64, 65, 69, 67, 64, 62] },
  match: { tempo: 63, bass: .14, room: .055, melody: .085, motif: [57, 60, 64, 62, 60, 57] },
};
type NoteStyle = "wood" | "reed" | "bass";

export async function renderTownScore(scene: SoundScene) {
  const tune = tunes[scene];
  const beat = 60 / tune.tempo;
  const bars = 16;
  const seconds = bars * 4 * beat;
  const rate = 24000;
  const audio = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate);

  const mix = audio.createGain();
  mix.gain.value = .82;
  mix.connect(audio.destination);
  const room = audio.createDelay(.36);
  const roomGain = audio.createGain();
  room.delayTime.value = .22;
  roomGain.gain.value = .18;
  room.connect(roomGain).connect(mix);

  const pluck = audio.createPeriodicWave(
    new Float32Array([0, 0, 0, 0, 0, 0]),
    new Float32Array([0, .85, .34, .135, .043, .02]),
  );
  const reed = audio.createPeriodicWave(
    new Float32Array([0, 0, 0, 0, 0]),
    new Float32Array([0, .78, .12, .22, .035]),
  );

  function note(position: number, midi: number, beats: number, volume: number, style: NoteStyle, pan = 0) {
    const start = position * beat;
    const sustain = beats * beat;
    const attack = style === "reed" ? .52 : style === "bass" ? .12 : .032;
    const tail = style === "reed" ? 1.05 : style === "bass" ? .7 : .72;
    const stop = start + sustain + tail;
    const source = audio.createOscillator();
    const envelope = audio.createGain();
    const stereo = audio.createStereoPanner();
    source.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    if (style === "wood") source.setPeriodicWave(pluck);
    else if (style === "reed") source.setPeriodicWave(reed);
    else source.type = "sine";
    stereo.pan.value = pan;
    envelope.gain.setValueAtTime(.0001, start);
    envelope.gain.linearRampToValueAtTime(volume, start + attack);
    envelope.gain.exponentialRampToValueAtTime(volume * (style === "wood" ? .18 : .62), start + sustain);
    envelope.gain.exponentialRampToValueAtTime(.0001, stop);
    source.connect(envelope).connect(stereo);
    stereo.connect(mix);
    if (style !== "bass") stereo.connect(room);
    source.start(start);
    source.stop(stop);
  }

  for (let bar = 0; bar < bars; bar++) {
    const [root, fifth, upper, color] = harmony[Math.floor(bar / 2)]!;
    const time = bar * 4;
    note(time, root, 1.7, tune.bass, "bass");
    if (bar % 2 === 0) {
      note(time + .12, fifth, 4.9, tune.room, "reed", -.26);
      note(time + .48, upper, 4.35, tune.room * .74, "reed", .32);
      note(time + .8, color, 3.6, tune.room * .42, "reed", -.12);
    } else if (bar !== 15) {
      note(time + 2.6, root + 12, .32, tune.melody * .44, "wood", .22);
    }
    if ([0, 4, 8, 12].includes(bar)) {
      const ending = bar < 8 ? 0 : 3;
      note(time + .72, tune.motif[ending]!, .46, tune.melody, "wood", -.24);
      note(time + 1.33, tune.motif[ending + 1]!, .43, tune.melody * .83, "wood", -.05);
      note(time + 2.12, tune.motif[ending + 2]!, 1.12, tune.melody * .76, "wood", .18);
    }
  }

  mix.gain.setValueAtTime(.82, seconds - .54);
  mix.gain.linearRampToValueAtTime(.14, seconds);
  return audio.startRendering();
}
