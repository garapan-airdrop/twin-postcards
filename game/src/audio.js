// Tiny WebAudio synth, created lazily on the first user gesture.
let ctx = null, muted = false;
function ensure() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === "suspended") ctx.resume();
  return ctx;
}
function tone(freq, at, dur, type = "sine", gain = 0.08, slideTo = null) {
  if (muted) return;
  const c = ensure(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain(), t0 = c.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
export const sfx = {
  get muted() { return muted; },
  toggleMute() { muted = !muted; if (!muted) tone(880, 0, 0.1, "sine", 0.05); return muted; },
  pop() { tone(620, 0, 0.09, "sine", 0.07, 980); },
  found(streak = 0) {
    const base = 660 + Math.min(streak, 6) * 55;
    tone(base, 0, 0.16); tone(base * 1.5, 0.07, 0.24); tone(base * 2, 0.14, 0.2, "sine", 0.05);
  },
  wrong() { tone(190, 0, 0.22, "sawtooth", 0.045, 130); tone(140, 0.09, 0.26, "triangle", 0.08); },
  hint() { tone(880, 0, 0.14); tone(1174, 0.12, 0.22); tone(1568, 0.24, 0.18, "sine", 0.04); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.12, 0.34, "sine", 0.08)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.18, 0.34, "triangle", 0.07)); },
  click() { tone(520, 0, 0.07, "triangle", 0.04, 700); },
  star(i = 0) { tone(1046 + i * 262, 0, 0.25, "sine", 0.07); },
};
