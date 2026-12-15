// Twin Postcards v2 — spot the difference across six painted postcards.
// Click a difference in either picture (or steer the magnifier with arrow
// keys + Enter). Wrong clicks cost a heart and 5 seconds; hints pulse on
// both postcards for 50 points. H hint · P pause · R restart · M mute.
import { LEVELS, DIFF_SLOTS } from "./levels.js";
import { paintScene, PW, PH } from "./scenes.js";
import { sfx } from "./audio.js";

const W = 1280, H = 720;
const PANELS = [{ x: 36, y: 118 }, { x: 684, y: 118 }];
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
const params = new URLSearchParams(location.search);
const SHOT = params.get("shot");

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
  get unlocked() { return Math.min(LEVELS.length, Math.max(1, store.get("twin-unlocked", 1))); },
  set unlocked(v) { store.set("twin-unlocked", v); },
  get best() { return store.get("twin-best", 0); },
  set best(v) { store.set("twin-best", v); },
  get stars() { const s = store.get("twin-stars", []); return LEVELS.map((_, i) => s[i] || 0); },
  set stars(v) { store.set("twin-stars", v); },
};

const game = {
  screen: "menu", level: 0, found: new Set(), foundAt: {}, score: 0,
  hearts: 3, hints: 3, hintsUsed: 0, timeLeft: 0, streak: 0, bestStreak: 0,
  mistakes: 0, message: "", messageT: 0, hintSlot: null, hintT: 0,
  wrongMark: null, wrongT: 0, particles: [], floaters: [], confetti: [],
  cursor: { panel: 0, x: PW / 2, y: PH / 2, shown: false },
  levelScoreStart: 0, lastBonus: 0, lastStars: 0, totalFound: 0,
  shake: 0, animT: 0, transT: 0, lastTickSec: -1,
};
const level = () => LEVELS[game.level];
const remaining = () => level().diffs.length - game.found.size;
const combo = () => 1 + Math.floor(game.streak / 3);
function say(text) { statusEl.textContent = text; game.message = text; game.messageT = 3.4; }

function startLevel(index, keepScore = true) {
  game.level = index;
  game.found = new Set(); game.foundAt = {};
  game.timeLeft = level().seconds;
  game.streak = 0; game.mistakes = 0; game.hintsUsed = 0;
  game.hintSlot = null; game.wrongMark = null;
  game.particles = []; game.floaters = []; game.confetti = [];
  if (!keepScore) { game.score = 0; game.hearts = 3; game.hints = 3; game.totalFound = 0; game.bestStreak = 0; }
  game.levelScoreStart = game.score;
  game.screen = "playing"; game.transT = 0.45; game.lastTickSec = -1;
  say(`${level().name}: find ${level().diffs.length} differences.`);
}
const startRun = () => startLevel(0, false);

function burst(panel, x, y) {
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2, sp = 46 + (i % 5) * 30;
    game.particles.push({ panel, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 42,
      life: 0.75, max: 0.75, r: 3 + (i % 3) * 1.8,
      col: ["#ffd60a", "#06d6a0", "#ef476f", "#ffffff", "#118ab2"][i % 5] });
  }
}
function confettiRain(n = 150) {
  for (let i = 0; i < n; i++) game.confetti.push({
    x: (i * 173) % W, y: -30 - (i * 61) % 260, vx: ((i * 37) % 60) - 30,
    vy: 90 + (i * 53) % 130, rot: (i * 47) % 360, vr: ((i * 29) % 240) - 120,
    w: 7 + (i % 4) * 2, col: ["#ffd60a", "#06d6a0", "#ef476f", "#118ab2", "#ff8fa3"][i % 5] });
}

function pickAt(panel, x, y) {
  if (game.screen !== "playing") return;
  const hit = level().diffs.find((id) => !game.found.has(id) &&
    Math.hypot(DIFF_SLOTS[id].x - x, DIFF_SLOTS[id].y - y) <= DIFF_SLOTS[id].r + 9);
  if (hit) {
    game.found.add(hit); game.foundAt[hit] = game.animT; game.totalFound++;
    game.streak++; game.bestStreak = Math.max(game.bestStreak, game.streak);
    const pts = 100 * combo() + (game.streak - 1) * 10;
    game.score += pts;
    burst(0, DIFF_SLOTS[hit].x, DIFF_SLOTS[hit].y);
    burst(1, DIFF_SLOTS[hit].x, DIFF_SLOTS[hit].y);
    game.floaters.push({ panel, x: DIFF_SLOTS[hit].x, y: DIFF_SLOTS[hit].y - DIFF_SLOTS[hit].r - 6, text: `+${pts}`, life: 1.15 });
    if (game.hintSlot === hit) game.hintSlot = null;
    sfx.pop(); sfx.found(game.streak);
    say(`Found it — ${DIFF_SLOTS[hit].label}! +${pts} · ${remaining()} to go.`);
    if (remaining() === 0) finishLevel();
  } else {
    const already = level().diffs.some((id) => game.found.has(id) &&
      Math.hypot(DIFF_SLOTS[id].x - x, DIFF_SLOTS[id].y - y) <= DIFF_SLOTS[id].r + 9);
    if (already) { say("That one is already circled."); return; }
    game.mistakes++; game.streak = 0; game.hearts--;
    game.timeLeft = Math.max(0, game.timeLeft - 5);
    game.wrongMark = { panel, x, y }; game.wrongT = 0.85; game.shake = 0.35;
    game.floaters.push({ panel, x, y: y - 24, text: "−5s", life: 0.9, bad: true });
    sfx.wrong();
    say(game.hearts > 0 ? `No difference there. −1 ♥, −5s · ${game.hearts} hearts left.` : "Out of hearts!");
    if (game.hearts <= 0) gameOver("Out of hearts");
  }
}

function useHint() {
  if (game.screen !== "playing") return;
  const left = level().diffs.filter((id) => !game.found.has(id));
  if (!left.length) return;
  if (game.hints <= 0) { say("No hints left — trust your eyes!"); return; }
  game.hints--; game.hintsUsed++;
  game.score = Math.max(game.levelScoreStart, game.score - 50);
  game.hintSlot = left[0]; game.hintT = 2.6;
  sfx.hint(); say("Hint: watch the pulsing rings. −50 pts.");
}

function finishLevel() {
  game.lastBonus = Math.round(game.timeLeft) * 5 + game.hearts * 50;
  game.score += game.lastBonus;
  const frac = game.timeLeft / level().seconds;
  game.lastStars = 1 + (game.mistakes <= 1 ? 1 : 0) + (frac > 0.25 && game.hintsUsed === 0 ? 1 : 0);
  const stars = store.stars;
  stars[game.level] = Math.max(stars[game.level], game.lastStars);
  store.stars = stars;
  store.unlocked = Math.max(store.unlocked, Math.min(LEVELS.length, game.level + 2));
  if (game.score > store.best) store.best = game.score;
  sfx.win(); confettiRain(game.level === LEVELS.length - 1 ? 220 : 140);
  game.screen = game.level === LEVELS.length - 1 ? "victory" : "complete";
  say(game.screen === "victory" ? "Every postcard solved!" : `${level().name} complete!`);
}
function gameOver(why) {
  game.screen = "over"; sfx.lose();
  say(`${why}. The postcards keep their secrets… this time.`);
}

// ---------- drawing helpers ----------
function rr(x, y, w, h, r, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); }
function text(str, x, y, size, fill = "#fff", align = "left", weight = 700) {
  ctx.fillStyle = fill; ctx.font = `${weight} ${size}px system-ui, 'Segoe UI', sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.fillText(str, x, y);
}
const buttons = [];
function addButton(x, y, w, h, label, action, fill = "#ffd60a", fg = "#1d3557", size = 20) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
  rr(x, y, w, h, 14, fill); ctx.restore();
  rr(x, y, w, h * 0.46, 14, "rgba(255,255,255,.22)");
  text(label, x + w / 2, y + h / 2 + 1, size, fg, "center", 800);
  buttons.push({ x, y, w, h, label, action });
}
const easeOutBack = (u) => { const s = 1.9; return 1 + (s + 1) * Math.pow(u - 1, 3) + s * Math.pow(u - 1, 2); };

function drawBackdrop() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#1d3557"); g.addColorStop(0.55, "#274060"); g.addColorStop(1, "#141f33");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const glowG = ctx.createRadialGradient(640, 300, 60, 640, 300, 720);
  glowG.addColorStop(0, "rgba(120,180,255,.14)"); glowG.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glowG; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.04 + (i % 4) * 0.025})`;
    ctx.beginPath(); ctx.arc((i * 211) % W, (i * 97) % H, 1.6, 0, 7); ctx.fill();
  }
}

function drawPanel(panel, altered) {
  const { x, y } = PANELS[panel];
  const slide = game.transT > 0 ? (1 - game.transT / 0.45) : 1;
  const dy = (1 - slide) * 26, alpha = 0.25 + 0.75 * slide;
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(0, dy);
  ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 26; ctx.shadowOffsetY = 12;
  rr(x - 9, y - 9, PW + 18, PH + 18, 18, "#fff8e7");
  ctx.shadowColor = "transparent";
  // postage-stamp perforation dots on the frame
  ctx.fillStyle = "rgba(29,53,87,.16)";
  for (let i = 0; i < 28; i++) { ctx.beginPath(); ctx.arc(x - 4 + i * (PW + 8) / 27, y - 4.5, 1.7, 0, 7); ctx.fill(); }
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.roundRect(0, 0, PW, PH, 10); ctx.clip();
  paintScene(ctx, level(), altered, game.animT);
  // Found markers: ring draws on, then a check badge pops — both panels.
  for (const id of game.found) {
    const s = DIFF_SLOTS[id];
    const age = game.animT - (game.foundAt[id] ?? -10);
    const u = Math.min(1, age / 0.45);
    ctx.strokeStyle = "rgba(255,255,255,.92)"; ctx.lineWidth = 9; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#06d6a0"; ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2); ctx.stroke();
    if (age > 0.32) {
      const pop = easeOutBack(Math.min(1, (age - 0.32) / 0.28));
      const bx = s.x + s.r * 0.72, by = s.y - s.r * 0.72;
      ctx.fillStyle = "#06d6a0"; ctx.beginPath(); ctx.arc(bx, by, 13 * pop, 0, 7); ctx.fill();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(bx, by, 13 * pop, 0, 7); ctx.stroke();
      text("✓", bx, by + 1, 16 * pop, "#fff", "center", 900);
    }
  }
  if (game.hintSlot && game.hintT > 0) {
    const s = DIFF_SLOTS[game.hintSlot];
    for (let k = 0; k < 2; k++) {
      const ph = (game.animT * 1.6 + k * 0.5) % 1;
      ctx.strokeStyle = `rgba(90,55,0,${0.55 - ph * 0.35})`; ctx.lineWidth = 8 - ph * 2;
      ctx.setLineDash([11, 8]);
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (0.85 + ph * 0.45), 0, 7); ctx.stroke();
      ctx.strokeStyle = `rgba(255,214,10,${0.95 - ph * 0.7})`; ctx.lineWidth = 5 - ph * 2;
      ctx.setLineDash([11, 8]);
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (0.85 + ph * 0.45), 0, 7); ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  if (game.wrongMark && game.wrongMark.panel === panel && game.wrongT > 0) {
    const { x: wx, y: wy } = game.wrongMark, a = Math.min(1, game.wrongT / 0.5);
    ctx.strokeStyle = `rgba(239,71,111,${a})`; ctx.lineWidth = 8; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(wx - 17, wy - 17); ctx.lineTo(wx + 17, wy + 17);
    ctx.moveTo(wx + 17, wy - 17); ctx.lineTo(wx - 17, wy + 17); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${a * 0.8})`; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(wx, wy, 27, 0, 7); ctx.stroke();
  }
  for (const p of game.particles) if (p.panel === panel) {
    ctx.globalAlpha = Math.max(0, p.life / p.max) * alpha; ctx.fillStyle = p.col;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = alpha;
  for (const f of game.floaters) if (f.panel === panel) {
    const rise = (1.15 - f.life) * 34;
    ctx.globalAlpha = Math.min(1, f.life / 0.4) * alpha;
    text(f.text, f.x, f.y - rise, 26, f.bad ? "#ef476f" : "#06d6a0", "center", 900);
    ctx.globalAlpha = alpha;
  }
  if (game.cursor.shown && game.cursor.panel === panel && game.screen === "playing") {
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(game.cursor.x, game.cursor.y, 24, 0, 7); ctx.stroke();
    ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(game.cursor.x, game.cursor.y, 30, 0, 7); ctx.stroke();
    line2(game.cursor.x + 21, game.cursor.y + 21, game.cursor.x + 38, game.cursor.y + 38, "#ffd60a", 6);
    ctx.fillStyle = "#ffd60a"; ctx.beginPath(); ctx.arc(game.cursor.x, game.cursor.y, 3.5, 0, 7); ctx.fill();
  }
  ctx.restore(); ctx.restore();
  // Label chip sits in its own row above the frame — never under the timer.
  const lx = x + PW / 2;
  rr(lx - 74, y - 27, 148, 22, 11, panel === 0 ? "#457b9d" : "#7b2d8b");
  text(panel === 0 ? "✉  ORIGINAL" : "✉  TWIN", lx, y - 15.5, 14.5, "#fff", "center", 800);
}
function line2(x1, y1, x2, y2, s, w) {
  ctx.strokeStyle = s; ctx.lineWidth = w; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

function drawHud() {
  // Row 1: title | remaining counter | score & hearts.
  text("TWIN POSTCARDS", 36, 27, 29, "#fff", "left", 900);
  text(`${level().name} · ${level().place} · Level ${game.level + 1}/${LEVELS.length}`, 37, 53, 17.5, "#a8dadc", "left", 600);
  ctx.save(); ctx.shadowColor = "rgba(0,0,0,.4)"; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
  rr(492, 7, 296, 56, 18, "#ffd60a"); ctx.restore();
  text(`${remaining()}`, 548, 36, 44, "#1d3557", "center", 900);
  text(remaining() === 1 ? "difference left" : "differences left", 678, 27, 19, "#1d3557", "center", 800);
  text(`${game.found.size} found of ${level().diffs.length}`, 678, 49, 16, "#7a5c00", "center", 700);
  text(`Score ${game.score}`, 1244, 26, 26, "#fff", "right", 800);
  text(`${"♥".repeat(Math.max(0, game.hearts))}${"♡".repeat(Math.max(0, 3 - game.hearts))}   💡 ${game.hints}`,
    1244, 53, 21, "#ff8fa3", "right", 800);
  // Row 2: timer bar gets the whole row to itself.
  const t = Math.max(0, Math.ceil(game.timeLeft));
  const frac = Math.max(0, game.timeLeft / level().seconds);
  rr(36, 72, 884, 15, 7.5, "rgba(255,255,255,.16)");
  const low = t <= 15 && game.screen === "playing";
  const barCol = low && Math.floor(game.animT * 3) % 2 ? "#ff8fa3" : low ? "#ef476f" : "#06d6a0";
  if (frac > 0) rr(36, 72, Math.max(15, 884 * frac), 15, 7.5, barCol);
  // Streak / combo chip lives in the timer row — its own space, no overlap.
  rr(932, 66, 180, 27, 13.5, game.streak >= 2 ? "rgba(255,183,3,.95)" : "rgba(255,255,255,.16)");
  text(`🔥 streak ×${game.streak} · combo ×${combo()}`, 1022, 80, 15.5,
    game.streak >= 2 ? "#5c3d00" : "#a8dadc", "center", 800);
  rr(1124, 66, 120, 27, 13.5, low ? "#ef476f" : "rgba(255,255,255,.16)");
  text(`⏱ ${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`, 1184, 80, 18, "#fff", "center", 800);
}

function drawPlay() {
  drawHud();
  drawPanel(0, false); drawPanel(1, true);
  if (game.messageT > 0 && game.message) {
    rr(260, 560, 760, 38, 19, "rgba(10,18,32,.85)");
    text(game.message, 640, 580, 19.5, "#fff", "center", 700);
  }
  const bw = 196, gap = 14, total = bw * 5 + gap * 4, x0 = (W - total) / 2;
  const labels = [
    [`💡 Hint (H) · ${game.hints}`, useHint],
    ["⏸ Pause (P)", () => { game.screen = "paused"; sfx.click(); }],
    ["↺ Restart (R)", () => { game.score = game.levelScoreStart; startLevel(game.level); }],
    [sfx.muted ? "🔇 Sound (M)" : "🔊 Sound (M)", () => { sfx.toggleMute(); }],
    ["☰ Menu", () => { game.screen = "menu"; sfx.click(); }],
  ];
  labels.forEach(([label, fn], i) =>
    addButton(x0 + i * (bw + gap), 608, bw, 46, label, fn, "#33546d", "#fff", 18.5));
  text("Click a difference in either picture · arrows + Enter steer the magnifier · wrong click: −1 ♥, −5s",
    640, 678, 17.5, "#a8dadc", "center", 600);
  text(`Best score ${store.best}`, 640, 702, 15, "#7f95b5", "center", 600);
}

function drawMiniPostcard(cx, cy, scale, rot, lv, altered) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(scale, scale);
  ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 30; ctx.shadowOffsetY = 14;
  rr(-PW / 2 - 12, -PH / 2 - 12, PW + 24, PH + 24, 16, "#fff8e7");
  ctx.shadowColor = "transparent";
  ctx.save(); ctx.translate(-PW / 2, -PH / 2);
  ctx.beginPath(); ctx.roundRect(0, 0, PW, PH, 10); ctx.clip();
  paintScene(ctx, lv, altered, game.animT);
  ctx.restore(); ctx.restore();
}

function drawMenu() {
  drawMiniPostcard(196, 392, 0.56, -0.07, LEVELS[0], false);
  drawMiniPostcard(1084, 392, 0.56, 0.07, LEVELS[5], true);
  text("✉  TWIN POSTCARDS", 640, 62, 58, "#fff", "center", 900);
  text("Six postcards, each with a twin that is not quite identical. Spot every difference!",
    640, 106, 20, "#a8dadc", "center", 600);
  const unlocked = store.unlocked, stars = store.stars;
  LEVELS.forEach((lv, i) => {
    const x = 398, y = 132 + i * 60, open = i < unlocked;
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
    rr(x, y, 484, 50, 14, open ? "rgba(255,248,231,.97)" : "rgba(255,255,255,.13)"); ctx.restore();
    circ2(x + 30, y + 25, 17, open ? "#ffd60a" : "rgba(255,255,255,.18)");
    text(`${i + 1}`, x + 30, y + 26, 19, open ? "#1d3557" : "#8fa3bf", "center", 900);
    text(lv.name, x + 58, y + 19, 21, open ? "#1d3557" : "#8fa3bf", "left", 800);
    text(lv.place, x + 58, y + 38, 14.5, open ? "#7a8aa0" : "#66788f", "left", 600);
    if (open) {
      text(`${lv.diffs.length} differences · ${lv.seconds}s`, x + 466, y + 18, 15.5, "#457b9d", "right", 700);
      text("★★★".slice(0, stars[i]) + "☆☆☆".slice(0, 3 - stars[i]), x + 466, y + 38, 17, "#ffb703", "right", 800);
      buttons.push({ x, y, w: 484, h: 50, label: lv.name, action: () => { sfx.click(); startLevel(i, false); } });
    } else text("🔒 locked", x + 466, y + 26, 16, "#8fa3bf", "right", 700);
  });
  addButton(478, 502, 324, 58, "▶  Start the tour", () => { sfx.click(); startRun(); }, "#ffd60a", "#1d3557", 24);
  const totalStars = stars.reduce((a, b) => a + b, 0);
  text(`Best score ${store.best} · ★ ${totalStars}/18 · click either picture · H hint · P pause · M mute`,
    640, 592, 18, "#a8dadc", "center", 600);
  text("Sly differences: a missing bell, one dark window, a bird that flew off…",
    640, 622, 17, "#7f95b5", "center", 600);
  text("Wrong clicks cost a heart and 5 seconds. Streaks build your combo multiplier.",
    640, 648, 17, "#7f95b5", "center", 600);
}
function circ2(x, y, r, f) { ctx.fillStyle = f; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }

function drawStars(cx, cy, earned, size = 46) {
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * (size + 22);
    const pop = 1;
    ctx.save(); ctx.translate(x, cy); ctx.scale(pop, pop); ctx.rotate((i - 1) * 0.12);
    ctx.fillStyle = i < earned ? "#ffb703" : "rgba(29,53,87,.18)";
    ctx.strokeStyle = i < earned ? "#b8860b" : "rgba(29,53,87,.3)"; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * Math.PI * 2 - Math.PI / 2, r = k % 2 ? size * 0.45 : size;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
}

function drawConfetti() {
  for (const p of game.confetti) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot * Math.PI / 180);
    ctx.fillStyle = p.col; ctx.fillRect(-p.w / 2, -p.w / 4, p.w, p.w / 2);
    ctx.restore();
  }
}

function drawOverlay(title, lines, actions, stars = -1) {
  drawPlay();
  ctx.fillStyle = "rgba(10,16,28,.72)"; ctx.fillRect(0, 0, W, H);
  drawConfetti();
  ctx.save(); ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 34; ctx.shadowOffsetY = 14;
  rr(330, 140, 620, 420, 26, "#fff8e7"); ctx.restore();
  text(title, 640, 198, 42, "#1d3557", "center", 900);
  let ly = 246;
  if (stars >= 0) { drawStars(640, 262, stars); ly = 330; }
  lines.forEach((ln, i) => text(ln, 640, ly + i * 34, 22, "#33546d", "center", 650));
  actions.forEach((a, i) =>
    addButton(640 - (actions.length * 252 - 24) / 2 + i * 252, 478, 228, 56, a.label, a.fn, a.fill, a.fg, 21));
}

function draw() {
  buttons.length = 0;
  ctx.save();
  if (game.shake > 0 && !SHOT) ctx.translate((Math.random() - 0.5) * 11, (Math.random() - 0.5) * 9);
  drawBackdrop();
  if (game.screen === "menu") drawMenu();
  else if (game.screen === "playing") drawPlay();
  else if (game.screen === "paused")
    drawOverlay("⏸ Paused", [`${level().name} — ${remaining()} differences still hiding.`, "The clock is stopped. Take a breath."],
      [{ label: "▶ Resume", fn: () => { game.screen = "playing"; } },
       { label: "☰ Menu", fn: () => { game.screen = "menu"; }, fill: "#457b9d", fg: "#fff" }]);
  else if (game.screen === "complete")
    drawOverlay(`${level().name} ✓`, [
      `All ${level().diffs.length} differences found · mistakes ${game.mistakes} · best streak ×${game.bestStreak}`,
      `Time + heart bonus +${game.lastBonus} · score ${game.score}`,
      `Next postcard: ${LEVELS[game.level + 1].name} (${LEVELS[game.level + 1].diffs.length} differences)`],
      [{ label: "Next postcard ▶", fn: () => startLevel(game.level + 1) },
       { label: "☰ Menu", fn: () => { game.screen = "menu"; }, fill: "#457b9d", fg: "#fff" }], game.lastStars);
  else if (game.screen === "victory")
    drawOverlay("Tour complete! 🏆", [
      `All six postcards solved — ${game.totalFound} differences spotted.`,
      `Final score ${game.score} · best ${store.best} · ★ ${store.stars.reduce((a, b) => a + b, 0)}/18`,
      "Every twin gave up its secrets."],
      [{ label: "↺ Play again", fn: startRun },
       { label: "☰ Menu", fn: () => { game.screen = "menu"; }, fill: "#457b9d", fg: "#fff" }], game.lastStars);
  else if (game.screen === "over")
    drawOverlay("Out of luck", [
      `${level().name}: ${remaining()} differences were still hiding.`,
      `Score ${game.score} · found ${game.found.size} of ${level().diffs.length}`,
      "Tip: scan sky, rooftops, water, then foreground."],
      [{ label: "↺ Try again", fn: startRun },
       { label: "☰ Menu", fn: () => { game.screen = "menu"; }, fill: "#457b9d", fg: "#fff" }]);
  ctx.restore();
}

// ---------- input & loop ----------
function toGame(e) {
  const r = canvas.getBoundingClientRect();
  const scale = Math.min(r.width / W, r.height / H);
  return { x: (e.clientX - r.left - (r.width - W * scale) / 2) / scale,
           y: (e.clientY - r.top - (r.height - H * scale) / 2) / scale };
}
canvas.addEventListener("pointerdown", (e) => {
  const p = toGame(e);
  for (const b of [...buttons].reverse())
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.action(); return; }
  PANELS.forEach((panel, i) => {
    const x = p.x - panel.x, y = p.y - panel.y;
    if (x >= 0 && x <= PW && y >= 0 && y <= PH) pickAt(i, x, y);
  });
});
window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (k === "h") useHint();
  else if (k === "m") sfx.toggleMute();
  else if (k === "p" || k === "escape") {
    if (game.screen === "playing") game.screen = "paused";
    else if (game.screen === "paused") game.screen = "playing";
  } else if (k === "r" && game.screen !== "menu") { game.score = game.levelScoreStart; startLevel(game.level); }
  else if (k === "enter" || k === " ") {
    if (game.screen === "menu") startRun();
    else if (game.screen === "complete") startLevel(game.level + 1);
    else if (game.screen === "victory" || game.screen === "over") startRun();
    else if (game.screen === "paused") game.screen = "playing";
    else if (game.cursor.shown) pickAt(game.cursor.panel, game.cursor.x, game.cursor.y);
    e.preventDefault();
  } else if (k.startsWith("arrow") || "wasd".includes(k)) {
    game.cursor.shown = true;
    const step = e.shiftKey ? 42 : 16;
    if (k === "arrowleft" || k === "a") game.cursor.x -= step;
    if (k === "arrowright" || k === "d") game.cursor.x += step;
    if (k === "arrowup" || k === "w") game.cursor.y -= step;
    if (k === "arrowdown" || k === "s") game.cursor.y += step;
    if (game.cursor.x < 0 && game.cursor.panel === 1) { game.cursor.panel = 0; game.cursor.x = PW - 4; }
    if (game.cursor.x > PW && game.cursor.panel === 0) { game.cursor.panel = 1; game.cursor.x = 4; }
    game.cursor.x = Math.max(0, Math.min(PW, game.cursor.x));
    game.cursor.y = Math.max(0, Math.min(PH, game.cursor.y));
    e.preventDefault();
  }
});

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
}
window.addEventListener("resize", resize); resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!SHOT) {
    if (game.screen !== "paused") game.animT += dt;
    game.transT = Math.max(0, game.transT - dt);
    if (game.screen === "playing") {
      game.timeLeft -= dt;
      const whole = Math.ceil(game.timeLeft);
      if (whole <= 5 && whole > 0 && whole !== game.lastTickSec) { game.lastTickSec = whole; sfx.click(); }
      if (game.timeLeft <= 0) { game.timeLeft = 0; gameOver("Time up"); }
    }
    game.messageT = Math.max(0, game.messageT - dt);
    game.hintT = Math.max(0, game.hintT - dt);
    game.wrongT = Math.max(0, game.wrongT - dt);
    game.shake = Math.max(0, game.shake - dt);
    for (const p of game.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; p.life -= dt; }
    game.particles = game.particles.filter((p) => p.life > 0);
    for (const f of game.floaters) f.life -= dt;
    game.floaters = game.floaters.filter((f) => f.life > 0);
    for (const p of game.confetti) { p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; if (p.y > H + 30) p.y = -30; }
  }
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  draw();
  requestAnimationFrame(frame);
}

// Screenshot presets: real game states, frozen clock and animation phase,
// so screenshots/ are deterministic renders of the actual game.
if (SHOT) {
  game.animT = 2.6; game.transT = 0;
  const preset = (lv, foundIds, score, timeLeft, msg) => {
    startLevel(lv, false);
    game.found = new Set(foundIds);
    game.foundAt = Object.fromEntries(foundIds.map((id) => [id, -10]));
    game.score = score; game.timeLeft = timeLeft; game.transT = 0; game.animT = 2.6;
    say(msg); game.messageT = 99;
  };
  if (SHOT === "play") {
    preset(0, ["birds", "bunting"], 225, 71, "Found it — one pennant changed colour! +125 · 3 to go.");
    game.streak = 2;
    game.floaters.push({ panel: 1, x: DIFF_SLOTS.bunting.x, y: DIFF_SLOTS.bunting.y - 52, text: "+125", life: 0.9 });
    burst(1, DIFF_SLOTS.bunting.x, DIFF_SLOTS.bunting.y);
  } else if (SHOT === "night") {
    preset(5, ["sun", "window", "lamp", "cat"], 1840, 96, "Found it — the cat lost its bell! +100 · 6 to go.");
    game.hints = 2; game.streak = 3;
  } else if (SHOT === "market") {
    preset(3, ["sign", "umbrella", "flowers"], 940, 82, "Hint: watch the pulsing rings. −50 pts.");
    game.hintSlot = "lantern"; game.hintT = 99; game.hints = 2;
  } else if (SHOT === "menu") {
    game.screen = "menu";
    store.unlocked = 6; store.stars = [3, 2, 3, 2, 1, 0]; store.best = Math.max(store.best, 3265);
  }
}
// Exposed for automated headless play-testing (read state, real clicks).
window.__twin = { game, LEVELS, DIFF_SLOTS, PANELS, startLevel, startRun, pickAt, useHint,
  buttons: () => buttons.map(({ x, y, w, h, label }) => ({ x, y, w, h, label })) };
requestAnimationFrame(frame);
