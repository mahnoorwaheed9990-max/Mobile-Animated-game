// Tiny Web-Audio synth for arcade sounds — no audio files needed.
let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(v: boolean) { enabled = v; }
export function isSoundEnabled() { return enabled; }

function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, dur = 0.08, type: OscillatorType = "square", vol = 0.06, delay = 0, slideTo?: number) {
  if (!enabled) return;
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain); gain.connect(a.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export const sfx = {
  click: () => tone(660, 0.05, "square", 0.04),
  move: () => tone(220, 0.04, "square", 0.025),
  eat: () => { tone(520, 0.07, "square", 0.06); tone(880, 0.09, "square", 0.06, 0.06); },
  bonus: () => { tone(784, 0.07, "triangle", 0.07); tone(988, 0.07, "triangle", 0.07, 0.07); tone(1319, 0.12, "triangle", 0.07, 0.14); },
  merge: (n = 1) => tone(320 + n * 60, 0.08, "triangle", 0.06, 0, 520 + n * 60),
  flip: () => tone(440, 0.05, "sine", 0.05, 0, 660),
  match: () => { tone(659, 0.08, "triangle", 0.07); tone(880, 0.12, "triangle", 0.07, 0.07); },
  noMatch: () => tone(180, 0.12, "sawtooth", 0.04, 0, 120),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, "triangle", 0.07, i * 0.09)),
  lose: () => { tone(392, 0.15, "sawtooth", 0.05); tone(330, 0.15, "sawtooth", 0.05, 0.12); tone(262, 0.25, "sawtooth", 0.05, 0.24); },
  levelUp: () => [440, 554, 659, 880].forEach((f, i) => tone(f, 0.1, "square", 0.05, i * 0.06)),
  spawn: () => tone(980, 0.05, "sine", 0.04),
};
