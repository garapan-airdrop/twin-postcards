// Twin Postcards — a spot-the-difference game in six hand-painted scenes.
// Click a difference in either postcard (or steer the magnifier with the
// arrow keys and press Enter). Find them all before the clock runs out;
// wrong clicks cost a heart and five seconds. H = hint, P = pause.
import { LEVELS, DIFF_SLOTS } from "./levels.js";
import { paintScene, PW, PH } from "./scenes.js";
import { sfx } from "./audio.js";

const W = 1280, H = 720;
const PANELS = [{ x: 36, y: 148 }, { x: 684, y: 148 }];
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
const params = new URLSearchParams(location.search);

const store = {
  get unlocked() { return Math.min(LEVELS.length, +(localStorage.getItem("twin-unlocked") || 1)); },
  set unlocked(v) { localStorage.setItem("twin-unlocked", String(v)); },
  get best() { return +(localStorage.getItem("twin-best") || 0); },
  set best(v) { localStorage.setItem("twin-best", String(v)); },
};

const game = {
  screen: "menu", level: 0, found: new Set(), score: 0, hearts: 3, hints: 3,
  timeLeft: 0, streak: 0, mistakes: 0, message: "", messageT: 0,
  hintSlot: null, hintT: 0, wrongMark: null, wrongT: 0, particles: [],
  cursor: { panel: 0, x: PW / 2, y: PH / 2, shown: false },
  levelScoreStart: 0, lastBonus: 0, totalFound: 0, shake: 0,
};

function level() { return LEVELS[game.level]; }
function remaining() { return level().diffs.length - game.found.size; }
function say(text) { statusEl.textContent = text; game.message = text; game.messageT = 3.2; }

function startLevel(index, keepScore = true) {
  game.level = index;
  game.found = new Set();
  game.timeLeft = level().seconds;
  game.streak = 0; game.mistakes = 0;
  game.hintSlot = null; game.wrongMark = null; game.particles = [];
  if (!keepScore) { game.score = 0; game.hearts = 3; game.hints = 3; game.totalFound = 0; }
  game.levelScoreStart = game.score;
  game.screen = "playing";
  say(`${level().name}: find ${level().diffs.length} differences.`);
}
function startRun() { startLevel(0, false); }

function burst(panel, x, y) {
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * Math.PI * 2, sp = 40 + (i % 5) * 26;
    game.particles.push({ panel, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      life: 0.7, col: ["#ffd60a", "#06d6a0", "#ef476f", "#ffffff"][i % 4] });
  }
}

function pickAt(panel, x, y) {
  if (game.screen !== "playing") return;
  const hit = level().diffs.find((id) => !game.found.has(id) &&
    Math.hypot(DIFF_SLOTS[id].x - x, DIFF_SLOTS[id].y - y) <= DIFF_SLOTS[id].r + 8);
  if (hit) {
    game.found.add(hit); game.totalFound++; game.streak++;
    const pts = 100 + (game.streak - 1) * 25;
    game.score += pts;
    burst(0, DIFF_SLOTS[hit].x, DIFF_SLOTS[hit].y);
    burst(1, DIFF_SLOTS[hit].x, DIFF_SLOTS[hit].y);
    if (game.hintSlot === hit) game.hintSlot = null;
    sfx.found(game.streak);
    say(`Found it — ${DIFF_SLOTS[hit].label}! +${pts} · ${remaining()} to go.`);
    if (remaining() === 0) finishLevel();
  } else {
    const already = level().diffs.some((id) => game.found.has(id) &&
      Math.hypot(DIFF_SLOTS[id].x - x, DIFF_SLOTS[id].y - y) <= DIFF_SLOTS[id].r + 8);
    if (already) { say("That one is already circled."); return; }
    game.mistakes++; game.streak = 0; game.hearts--;
    game.timeLeft = Math.max(0, game.timeLeft - 5);
    game.wrongMark = { panel, x, y }; game.wrongT = 0.8; game.shake = 0.35;
    sfx.wrong();
    say(game.hearts > 0 ? `No difference there. −5s · ${game.hearts} hearts left.` : "Out of hearts!");
    if (game.hearts <= 0) gameOver("Out of hearts");
  }
}

function useHint() {
  if (game.screen !== "playing") return;
  const left = level().diffs.filter((id) => !game.found.has(id));
  if (!left.length) return;
  if (game.hints <= 0) { say("No hints left — trust your eyes!"); return; }
  game.hints--; game.score = Math.max(game.levelScoreStart, game.score - 50);
  game.hintSlot = left[0]; game.hintT = 2.4;
  sfx.hint(); say("Hint: watch the pulsing ring. −50 pts.");
}

function finishLevel() {
  game.lastBonus = Math.round(game.timeLeft) * 5 + game.hearts * 50;
  game.score += game.lastBonus;
  store.unlocked = Math.max(store.unlocked, Math.min(LEVELS.length, game.level + 2));
  if (game.score > store.best) store.best = game.score;
  sfx.win();
  game.screen = game.level === LEVELS.length - 1 ? "victory" : "complete";
  say(game.screen === "victory" ? "Every postcard solved!" : `${level().name} complete!`);
}
function gameOver(why) {
  game.screen = "over"; sfx.lose(); say(`${why}. The postcards keep their secrets… this time.`);
}

// ---------- drawing ----------
function rr(x, y, w, h, r, fill) {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
}
function text(str, x, y, size, fill = "#ffffff", align = "left", weight = 700) {
  ctx.fillStyle = fill; ctx.font = `${weight} ${size}px system-ui, 'Segoe UI', sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.fillText(str, x, y);
}
function button(x, y, w, h, label, fill = "#ffd60a", fg = "#1d3557") {
  rr(x, y, w, h, 14, fill); text(label, x + w / 2, y + h / 2 + 1, 21, fg, "center", 800);
  return { x, y, w, h };
}
const buttons = [];
function addButton(x, y, w, h, label, action, fill, fg) {
  buttons.push({ ...button(x, y, w, h, label, fill, fg), action });
}

function drawBackdrop() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#1d3557"); g.addColorStop(0.6, "#274060"); g.addColorStop(1, "#172033");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.05 + (i % 4) * 0.03})`;
    ctx.beginPath(); ctx.arc((i * 211) % W, (i * 97) % H, 1.6, 0, 7); ctx.fill();
  }
}

function drawPanel(panel, altered) {
  const { x, y } = PANELS[panel];
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
  rr(x - 10, y - 10, PW + 20, PH + 20, 18, "#fff8e7");
  ctx.restore();
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.roundRect(0, 0, PW, PH, 10); ctx.clip();
  paintScene(ctx, level(), altered);
  // Found markers ring the difference on BOTH postcards.
  for (const id of game.found) {
    const s = DIFF_SLOTS[id];
    ctx.strokeStyle = "#06d6a0"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r + 5, 0, 7); ctx.stroke();
    ctx.fillStyle = "#06d6a0"; ctx.beginPath(); ctx.arc(s.x + s.r * 0.72, s.y - s.r * 0.72, 13, 0, 7); ctx.fill();
    text("✓", s.x + s.r * 0.72, s.y - s.r * 0.72 + 1, 17, "#ffffff", "center", 900);
  }
  if (game.hintSlot && game.hintT > 0) {
    const s = DIFF_SLOTS[game.hintSlot], pulse = 1 + Math.sin(performance.now() / 130) * 0.16;
    ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 5; ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r * pulse, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  }
  if (game.wrongMark && game.wrongMark.panel === panel && game.wrongT > 0) {
    const { x: wx, y: wy } = game.wrongMark;
    ctx.strokeStyle = "#ef476f"; ctx.lineWidth = 7; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(wx - 16, wy - 16); ctx.lineTo(wx + 16, wy + 16);
    ctx.moveTo(wx + 16, wy - 16); ctx.lineTo(wx - 16, wy + 16); ctx.stroke();
  }
  for (const p of game.particles) if (p.panel === panel) {
    ctx.globalAlpha = Math.max(0, p.life / 0.7); ctx.fillStyle = p.col;
    ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  }
  if (game.cursor.shown && game.cursor.panel === panel && game.screen === "playing") {
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(game.cursor.x, game.cursor.y, 24, 0, 7); ctx.stroke();
    ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(game.cursor.x, game.cursor.y, 29, 0, 7); ctx.stroke();
    ctx.fillStyle = "#ffd60a"; ctx.beginPath(); ctx.arc(game.cursor.x, game.cursor.y, 3.5, 0, 7); ctx.fill();
  }
  ctx.restore();
  text(panel === 0 ? "ORIGINAL" : "TWIN", x + PW / 2, y - 26, 17, "#a8dadc", "center", 800);
}

function drawHud() {
  text("TWIN POSTCARDS", 36, 38, 34, "#ffffff", "left", 900);
  text(`${level().name} · ${level().place} · Level ${game.level + 1}/${LEVELS.length}`, 38, 72, 19, "#a8dadc", "left", 600);
  // Remaining counter — the number the whole game is about.
  rr(496, 14, 288, 86, 18, "#ffd60a");
  text(`${remaining()}`, 566, 58, 56, "#1d3557", "center", 900);
  text(remaining() === 1 ? "difference left" : "differences left", 682, 46, 21, "#1d3557", "center", 800);
  text(`${game.found.size} found of ${level().diffs.length}`, 682, 76, 18, "#457b9d", "center", 700);
  // Score, hearts, hints, clock.
  text(`Score ${game.score}`, 1244, 34, 26, "#ffffff", "right", 800);
  text(`${"♥".repeat(Math.max(0, game.hearts))}${"♡".repeat(Math.max(0, 3 - game.hearts))}   Hints ${game.hints}`, 1244, 68, 22, "#ff8fa3", "right", 800);
  const t = Math.max(0, Math.ceil(game.timeLeft));
  const frac = Math.max(0, game.timeLeft / level().seconds);
  rr(36, 100, 1208, 16, 8, "rgba(255,255,255,.16)");
  rr(36, 100, 1208 * frac, 16, 8, t <= 15 ? "#ef476f" : "#06d6a0");
  text(`⏱ ${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`, 640, 108, 17, "#ffffff", "center", 800);
  if (game.streak >= 2) text(`Streak ×${game.streak} — bonus points!`, 1244, 128, 18, "#ffd60a", "right", 800);
}

function drawPlay() {
  drawHud();
  drawPanel(0, false); drawPanel(1, true);
  if (game.messageT > 0) {
    rr(290, 592, 700, 40, 20, "rgba(10,18,32,.82)");
    text(game.message, 640, 613, 20, "#ffffff", "center", 700);
  }
  text("Click a difference in either picture · arrows + Enter work too · wrong click: −1 ♥, −5s",
    640, 650, 18, "#a8dadc", "center", 600);
  addButton(356, 664, 170, 44, `Hint (H) · ${game.hints}`, useHint, "#457b9d", "#ffffff");
  addButton(546, 664, 170, 44, "Pause (P)", () => { game.screen = "paused"; }, "#457b9d", "#ffffff");
  addButton(736, 664, 200, 44, "Restart level", () => { game.score = game.levelScoreStart; startLevel(game.level); }, "#457b9d", "#ffffff");
  addButton(956, 664, 170, 44, "Menu", () => { game.screen = "menu"; }, "#457b9d", "#ffffff");
}

function drawMenu() {
  text("TWIN POSTCARDS", 640, 84, 64, "#ffffff", "center", 900);
  text("Spot the difference — six postcards, each with a twin that is not quite identical.", 640, 132, 23, "#a8dadc", "center", 600);
  // Mini preview pair behind the level cards.
  ctx.save(); ctx.translate(96, 168); ctx.scale(0.42, 0.42);
  ctx.beginPath(); ctx.roundRect(0, 0, PW, PH, 14); ctx.clip(); paintScene(ctx, LEVELS[0], false); ctx.restore();
  ctx.save(); ctx.translate(948, 168); ctx.scale(0.42, 0.42);
  ctx.beginPath(); ctx.roundRect(0, 0, PW, PH, 14); ctx.clip(); paintScene(ctx, LEVELS[0], true); ctx.restore();
  const unlocked = store.unlocked;
  LEVELS.forEach((lv, i) => {
    const x = 356, y = 176 + i * 62, open = i < unlocked;
    rr(x, y, 568, 52, 14, open ? "rgba(255,248,231,.96)" : "rgba(255,255,255,.14)");
    text(`${i + 1}. ${lv.name}`, x + 22, y + 27, 23, open ? "#1d3557" : "#8fa3bf", "left", 800);
    text(open ? `${lv.diffs.length} differences · ${lv.seconds}s` : "🔒 locked",
      x + 546, y + 27, 18, open ? "#457b9d" : "#8fa3bf", "right", 700);
    if (open) buttons.push({ x, y, w: 568, h: 52, action: () => { sfx.click(); startLevel(i, false); } });
  });
  addButton(490, 562, 300, 58, "▶  Start the tour", startRun);
  text(`Best score ${store.best} · click either picture · H hint · P pause · arrows + Enter to mark`,
    640, 656, 19, "#a8dadc", "center", 600);
  text("Wrong clicks cost a heart and 5 seconds. Finish fast for a time bonus.", 640, 686, 18, "#7f95b5", "center", 600);
}

function drawOverlay(title, lines, actions) {
  drawPlay();
  ctx.fillStyle = "rgba(10,16,28,.72)"; ctx.fillRect(0, 0, W, H);
  rr(340, 168, 600, 384, 26, "#fff8e7");
  text(title, 640, 232, 44, "#1d3557", "center", 900);
  lines.forEach((ln, i) => text(ln, 640, 292 + i * 36, 23, "#33546d", "center", 650));
  actions.forEach((a, i) =>
    addButton(640 - (actions.length * 240 - 30) / 2 + i * 240, 452, 210, 56, a.label, a.fn, a.fill, a.fg));
}

function draw() {
  buttons.length = 0;
  ctx.save();
  if (game.shake > 0) ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 8);
  drawBackdrop();
  if (game.screen === "menu") drawMenu();
  else if (game.screen === "playing") drawPlay();
  else if (game.screen === "paused")
    drawOverlay("Paused", [`${level().name} — ${remaining()} differences still hiding.`, "The clock is stopped."],
      [{ label: "Resume", fn: () => { game.screen = "playing"; } },
       { label: "Menu", fn: () => { game.screen = "menu"; }, fill: "#457b9d", fg: "#ffffff" }]);
  else if (game.screen === "complete")
    drawOverlay(`${level().name} ✓`, [
      `All ${level().diffs.length} differences found · mistakes ${game.mistakes}`,
      `Time + heart bonus +${game.lastBonus}`, `Score ${game.score} · hearts ${game.hearts} · hints ${game.hints}`,
      `Next postcard: ${LEVELS[game.level + 1].name} (${LEVELS[game.level + 1].diffs.length} differences)`],
      [{ label: "Next postcard ▶", fn: () => startLevel(game.level + 1) },
       { label: "Menu", fn: () => { game.screen = "menu"; }, fill: "#457b9d", fg: "#ffffff" }]);
  else if (game.screen === "victory")
    drawOverlay("Tour complete! 🏆", [
      `All six postcards solved — ${game.totalFound} differences spotted.`,
      `Final score ${game.score} · best ${store.best}`,
      `Hearts left ${game.hearts} · hints left ${game.hints}`,
      "Every twin gave up its secrets."],
      [{ label: "Play again", fn: startRun },
       { label: "Menu", fn: () => { game.screen = "menu"; }, fill: "#457b9d", fg: "#ffffff" }]);
  else if (game.screen === "over")
    drawOverlay("Out of luck", [
      `${level().name}: ${remaining()} differences were still hiding.`,
      `Score ${game.score} · found ${game.found.size} of ${level().diffs.length}`,
      "Tip: scan sky, houses, water, then foreground."],
      [{ label: "Try again", fn: startRun },
       { label: "Menu", fn: () => { game.screen = "menu"; }, fill: "#457b9d", fg: "#ffffff" }]);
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
  if (game.screen === "playing" && !params.has("shot")) {
    game.timeLeft -= dt;
    if (game.timeLeft <= 0) { game.timeLeft = 0; gameOver("Time up"); }
  }
  game.messageT = Math.max(0, game.messageT - dt);
  game.hintT = Math.max(0, game.hintT - dt);
  game.wrongT = Math.max(0, game.wrongT - dt);
  game.shake = Math.max(0, game.shake - dt);
  for (const p of game.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.life -= dt; }
  game.particles = game.particles.filter((p) => p.life > 0);
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  draw();
  requestAnimationFrame(frame);
}

// Screenshot presets: real game states, frozen clock, for screenshots/.
const shot = params.get("shot");
if (shot === "play") { startLevel(0, false); game.found = new Set(["sun", "roof"]); game.score = 225; game.streak = 2; game.timeLeft = 71; say("Found it — a roof was repainted! +125 · 3 to go."); }
else if (shot === "night") { startLevel(5, false); game.found = new Set(["sun", "window", "lamp", "cat"]); game.score = 1840; game.hints = 2; game.timeLeft = 96; say("Found it — the cat wandered away! +100 · 6 to go."); }
else if (shot === "market") { startLevel(3, false); game.found = new Set(["sign", "umbrella", "flowers"]); game.score = 940; game.timeLeft = 82; game.hintSlot = "lamp"; game.hintT = 99; say("Hint: watch the pulsing ring. −50 pts."); }
else if (shot === "win") { startLevel(5, false); game.found = new Set(LEVELS[5].diffs); game.score = 3265; game.totalFound = 45; game.lastBonus = 630; game.screen = "victory"; }
else if (shot === "menu") { game.screen = "menu"; }
requestAnimationFrame(frame);
