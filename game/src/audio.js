// Tiny WebAudio chimes, created lazily on the first user gesture.
let ctx = null;
function ensure() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === "suspended") ctx.resume();
  return ctx;
}
function tone(freq, at, dur, type = "sine", gain = 0.08) {
  const c = ensure(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(gain, c.currentTime + at);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + at + dur);
  o.connect(g).connect(c.destination);
  o.start(c.currentTime + at); o.stop(c.currentTime + at + dur + 0.02);
}
export const sfx = {
  found(streak = 0) { tone(660 + streak * 60, 0, 0.16); tone(990 + streak * 60, 0.08, 0.22); },
  wrong() { tone(180, 0, 0.22, "triangle", 0.09); tone(140, 0.1, 0.25, "triangle", 0.07); },
  hint() { tone(880, 0, 0.14); tone(1174, 0.12, 0.2); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.13, 0.3)); },
  lose() { [392, 330, 262].forEach((f, i) => tone(f, i * 0.18, 0.32, "triangle")); },
  click() { tone(520, 0, 0.07, "triangle", 0.04); },
};
