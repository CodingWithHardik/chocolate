// Every sound is made here with Web Audio. No files.

let context: AudioContext | null = null;
let out: AudioNode;
let hiss: AudioBuffer;

export function wake() {
  if (!context) {
    context = new AudioContext();
    const limit = context.createDynamicsCompressor();
    limit.threshold.value = -10;
    limit.ratio.value = 12;
    const volume = context.createGain();
    volume.gain.value = 0.55;
    volume.connect(limit).connect(context.destination);
    out = volume;
    hiss = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  // An iPhone on silent plays web sounds only as "playback".
  const session = (navigator as Navigator & { audioSession?: { type: string } })
    .audioSession;
  if (session) session.type = "playback";
  if (context.state !== "running") context.resume();
}

export function tone(
  from: number,
  to: number,
  seconds: number,
  loud: number,
  type: OscillatorType = "triangle",
  delay = 0,
) {
  if (!context) return;
  const at = context.currentTime + delay;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + seconds);
  gain.gain.setValueAtTime(loud, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + seconds);
}

export function noise(
  pitch: number,
  wide: number,
  seconds: number,
  loud: number,
  delay = 0,
  type: BiquadFilterType = "bandpass",
) {
  if (!context) return;
  const at = context.currentTime + delay;
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  source.buffer = hiss;
  filter.type = type;
  filter.frequency.value = pitch;
  filter.Q.value = wide;
  gain.gain.setValueAtTime(loud, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  source.connect(filter).connect(gain).connect(out);
  source.start(at, Math.random() * 0.5);
  source.stop(at + seconds);
}

export const sound = {
  // A dry snap, then a few smaller ones: that is what makes it sound like chocolate.
  crunch() {
    tone(190, 60, 0.07, 0.7);
    for (let i = 0; i < 7; i++)
      noise(
        900 + Math.random() * 3200,
        2.5,
        0.035 + Math.random() * 0.03,
        0.9 - i * 0.09,
        i * 0.022 + Math.random() * 0.014,
      );
  },
  snap() {
    noise(2600, 1.2, 0.05, 1.2);
    tone(320, 90, 0.06, 0.8, "square");
  },
  rip() {
    for (let i = 0; i < 26; i++)
      noise(
        2400 + i * 150 + Math.random() * 900,
        1.4,
        0.05,
        0.28 + Math.random() * 0.4,
        i * 0.019 + Math.random() * 0.01,
      );
  },
  tick(pitch: number) {
    tone(500 + pitch * 900, 480 + pitch * 880, 0.045, 0.22, "square");
  },
  spot() {
    tone(660, 660, 0.09, 0.3, "triangle");
    tone(990, 990, 0.14, 0.3, "triangle", 0.08);
  },
  escape() {
    tone(240, 760, 0.16, 0.6, "triangle");
    tone(760, 420, 0.12, 0.3, "triangle", 0.15);
  },
  grab() {
    tone(150, 48, 0.28, 1.1, "sine");
    noise(1500, 0.8, 0.09, 0.8);
  },
  land() {
    tone(110, 38, 0.4, 1.2, "sine");
    noise(420, 0.7, 0.16, 0.9);
  },
  fall(seconds: number) {
    tone(1300, 170, seconds, 0.35, "sine");
    tone(1320, 176, seconds, 0.2, "triangle");
  },
  boom() {
    tone(105, 26, 1.4, 1.5, "sine");
    tone(60, 30, 0.9, 0.9, "triangle");
    noise(210, 0.5, 0.9, 1.6, 0, "lowpass");
    for (let i = 0; i < 12; i++)
      noise(
        700 + Math.random() * 2600,
        2,
        0.05,
        0.7 - i * 0.045,
        0.05 + i * 0.045 + Math.random() * 0.03,
      );
  },
  chime(level: number) {
    const notes = [
      [523, 659, 784],
      [523, 659, 784, 1047],
      [392, 523, 659, 784, 1047, 1319],
    ][level];
    notes.forEach((note, i) => {
      tone(note, note, 0.9, 0.24, "triangle", i * 0.085);
      tone(note * 2, note * 2, 0.5, 0.08, "sine", i * 0.085);
    });
  },
  shutter() {
    noise(3800, 1, 0.03, 0.8);
    noise(2100, 1, 0.05, 0.7, 0.08);
  },
  press() {
    tone(210, 130, 0.05, 0.4, "square");
  },
};
