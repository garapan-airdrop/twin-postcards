// Procedural postcard painter v2. paintScene draws one 560x430 picture;
// when `altered` is true, every slot in level.diffs is flipped, so the twin
// differs in exactly those places and nowhere else. Ambient animation takes
// a shared time `t` — both panels are painted with the same t, so clouds,
// water, smoke and the kite stay in identical phase on both postcards.
export const PW = 560, PH = 430;

// Deterministic scatter (same in both twins, every frame).
function rng(seed) { let a = seed; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = rng(20261215);
const scatter = (n, fn) => Array.from({ length: n }, () => fn(R));
const SPECK = scatter(180, (r) => [r() * PW, 292 + r() * 134, 1 + r() * 2.4, r()]);
const GRASS = scatter(70, (r) => [r() * PW, 396 + r() * 30, 6 + r() * 8, r()]);
const STARS = scatter(90, (r) => [r() * PW, r() * 200, 0.8 + r() * 1.7, r() * 6.28]);
const LEAF = scatter(46, (r) => [(r() - 0.5) * 2, (r() - 0.5) * 2, 10 + r() * 17, r()]);
const SPARK = scatter(34, (r) => [338 + r() * 214, 314 + r() * 66, 6 + r() * 16, r() * 6.28]);

function circ(c, x, y, r, f) { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
function ell(c, x, y, rx, ry, f) { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); }
function rect(c, x, y, w, h, f) { c.fillStyle = f; c.fillRect(x, y, w, h); }
function rr(c, x, y, w, h, r, f) { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }
function tri(c, x1, y1, x2, y2, x3, y3, f) { c.fillStyle = f; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.closePath(); c.fill(); }
function line(c, x1, y1, x2, y2, s, w = 3) { c.strokeStyle = s; c.lineWidth = w; c.lineCap = "round"; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
function grad(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); for (const [o, col] of stops) g.addColorStop(o, col); return g; }
function glow(c, x, y, r, col) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, "rgba(255,255,255,0)"); circ(c, x, y, r, g); }
function shadow(c, x, y, rx) { ell(c, x, y, rx, rx * 0.18, "rgba(30,30,50,.18)"); }

function cloud(c, x, y, s, night, puffs = 5) {
  const top = night ? "#66799c" : "#ffffff", bot = night ? "#42557a" : "#d7e9f5";
  const P = [[0, 0, 30], [-30, 6, 21], [30, 6, 23], [-8, -13, 22], [16, -11, 18]];
  for (let i = 0; i < puffs; i++) { const [dx, dy, r] = P[i]; circ(c, x + dx * s, y + (dy + 4) * s, r * s, bot); }
  for (let i = 0; i < puffs; i++) { const [dx, dy, r] = P[i]; circ(c, x + dx * s, y + dy * s, r * s, top); }
  ell(c, x, y + 13 * s, 44 * s, 10 * s, bot);
}

function leafyTree(c, x, baseY, s, leaf, dark, apples = -1) {
  shadow(c, x, baseY + 4, 42 * s);
  c.fillStyle = "#6d4c41"; c.beginPath();
  c.moveTo(x - 7 * s, baseY); c.quadraticCurveTo(x - 4 * s, baseY - 52 * s, x - 16 * s, baseY - 78 * s);
  c.lineTo(x - 6 * s, baseY - 82 * s); c.quadraticCurveTo(x, baseY - 58 * s, x + 8 * s, baseY - 84 * s);
  c.lineTo(x + 17 * s, baseY - 76 * s); c.quadraticCurveTo(x + 5 * s, baseY - 50 * s, x + 8 * s, baseY);
  c.closePath(); c.fill();
  line(c, x - 2 * s, baseY - 8 * s, x - 2 * s, baseY - 60 * s, "rgba(0,0,0,.22)", 3 * s);
  const cy = baseY - 96 * s;
  for (const [dx, dy, r, v] of LEAF) {
    const px = x + dx * 40 * s, py = cy + dy * 30 * s;
    if (Math.hypot(dx, dy) > 1.05) continue;
    circ(c, px, py, r * s, v < 0.33 ? dark : v < 0.72 ? leaf : "#74c69d");
  }
  for (const [dx, dy, r, v] of LEAF.slice(0, 16))
    circ(c, x + dx * 34 * s - 6 * s, cy + dy * 26 * s - 8 * s, r * 0.42 * s, "rgba(255,255,220,.35)");
  if (apples >= 0) {
    const A = [[-30, -14], [-8, -30], [18, -22], [-22, 12], [6, 2], [28, 10], [-2, 24]];
    for (let i = 0; i < apples; i++) {
      const ax = x + A[i][0] * s, ay = cy + A[i][1] * s;
      circ(c, ax, ay, 6.4 * s, "#d62828"); circ(c, ax - 2 * s, ay - 2 * s, 2 * s, "rgba(255,255,255,.75)");
      line(c, ax, ay - 6 * s, ax + 2 * s, ay - 10 * s, "#5d4037", 2);
    }
  }
}
function pine(c, x, baseY, s, col, snow) {
  shadow(c, x, baseY + 3, 26 * s);
  rect(c, x - 4 * s, baseY - 22 * s, 8 * s, 24 * s, "#5d4037");
  for (let i = 0; i < 4; i++) {
    const w = (44 - i * 9) * s, y = baseY - 18 * s - i * 26 * s;
    tri(c, x - w / 2, y, x + w / 2, y, x, y - 38 * s, i % 2 ? col : "#2d6a4f");
    if (snow) tri(c, x - w * 0.2, y - 24 * s, x + w * 0.2, y - 24 * s, x, y - 38 * s, "rgba(255,255,255,.92)");
  }
}

function house(c, x, y, w, h, wall, roof, opts) {
  const { night, attic = null, darkWin = -1, awning = null } = opts;
  shadow(c, x + w / 2, y + h + 5, w * 0.62);
  rect(c, x, y, w, h, grad(c, x, y, x, y + h, [[0, wall], [1, "rgba(120,90,60,.28)"]]));
  rect(c, x, y + h - 10, w, 10, "rgba(90,70,55,.35)"); // stone base
  for (let i = 0; i < 5; i++) line(c, x + 6 + i * (w - 12) / 4, y + h - 9, x + 6 + i * (w - 12) / 4, y + h - 1, "rgba(0,0,0,.18)", 2);
  // Roof with tile rows, clipped to the gable.
  const apexY = y - h * 0.64;
  c.save(); c.beginPath(); c.moveTo(x - 12, y + 3); c.lineTo(x + w / 2, apexY); c.lineTo(x + w + 12, y + 3); c.closePath(); c.clip();
  rect(c, x - 12, apexY, w + 24, h * 0.64 + 4, grad(c, 0, apexY, 0, y + 4, [[0, roof], [1, "rgba(0,0,0,.30)"]]));
  c.strokeStyle = "rgba(0,0,0,.20)"; c.lineWidth = 2;
  for (let row = 0; row < 5; row++) for (let i = 0; i < 9; i++) {
    c.beginPath(); c.arc(x - 6 + i * (w + 12) / 8 + (row % 2) * 7, apexY + 12 + row * 11, 8, 0.15, Math.PI - 0.15); c.stroke();
  }
  c.restore();
  line(c, x - 12, y + 3, x + w / 2, apexY, "rgba(0,0,0,.28)", 3);
  line(c, x + w + 12, y + 3, x + w / 2, apexY, "rgba(0,0,0,.28)", 3);
  if (attic !== null) { // round vs square attic window (slot: attic)
    const ax = x + w / 2, ay = y - h * 0.30;
    if (attic === "round") { circ(c, ax, ay, 11, "#5d4037"); circ(c, ax, ay, 8.5, night ? "#ffe66d" : "#bfe3f2"); line(c, ax - 8, ay, ax + 8, ay, "#5d4037", 2); line(c, ax, ay - 8, ax, ay + 8, "#5d4037", 2); }
    else { rr(c, ax - 10, ay - 10, 20, 20, 3, "#5d4037"); rr(c, ax - 7.5, ay - 7.5, 15, 15, 2, night ? "#ffe66d" : "#bfe3f2"); line(c, ax, ay - 8, ax, ay + 8, "#5d4037", 2); }
  }
  // Door with arch, step and knob.
  const dw = w * 0.22, dx = x + w / 2 - dw / 2, dy = y + h * 0.40;
  c.fillStyle = "#6d4c41"; c.beginPath();
  c.moveTo(dx, y + h); c.lineTo(dx, dy + dw / 2); c.arc(x + w / 2, dy + dw / 2, dw / 2, Math.PI, 0); c.lineTo(dx + dw, y + h); c.closePath(); c.fill();
  line(c, x + w / 2, dy + 4, x + w / 2, y + h - 2, "rgba(0,0,0,.25)", 2);
  circ(c, x + w / 2 + dw * 0.3, y + h * 0.72, 3, "#ffd60a");
  rect(c, dx - 4, y + h - 3, dw + 8, 5, "rgba(90,70,55,.5)");
  // Windows: frames, curtains, flower boxes, warm glow at night.
  [0.16, 0.68].forEach((fx, i) => {
    const wx = x + w * fx, wy = y + h * 0.20, ww = w * 0.19, wh = h * 0.30;
    const lit = night || i === 0, dark = i === darkWin;
    if (lit && !dark && night) glow(c, wx + ww / 2, wy + wh / 2, 30, "rgba(255,214,90,.35)");
    rr(c, wx - 3, wy - 3, ww + 6, wh + 6, 4, "#7f5539");
    rect(c, wx, wy, ww, wh, dark ? "#2e3d52" : lit ? grad(c, 0, wy, 0, wy + wh, [[0, "#fff3b0"], [1, "#ffb703"]]) : grad(c, 0, wy, 0, wy + wh, [[0, "#cdeffb"], [1, "#8ecae6"]]));
    tri(c, wx, wy, wx + ww * 0.42, wy, wx, wy + wh * 0.55, "rgba(255,255,255,.55)"); // curtain / glint
    line(c, wx + ww / 2, wy, wx + ww / 2, wy + wh, "#7f5539", 2.5);
    line(c, wx, wy + wh / 2, wx + ww, wy + wh / 2, "#7f5539", 2.5);
    rect(c, wx - 3, wy + wh + 3, ww + 6, 7, "#8d6e63");
    for (let f = 0; f < 4; f++) circ(c, wx + 3 + f * ww / 3.4, wy + wh + 4, 3.4, ["#ef476f", "#ffd166", "#ff8fa3", "#ffffff"][f]);
  });
  if (awning) { // striped café / market awning over the door
    for (let i = 0; i < 6; i++) {
      const ax = x + w * 0.22 + i * w * 0.095;
      c.fillStyle = i % 2 ? "#ffffff" : awning; c.beginPath();
      c.moveTo(ax, y + h * 0.34); c.lineTo(ax + w * 0.095, y + h * 0.34);
      c.lineTo(ax + w * 0.11, y + h * 0.46); c.arc(ax + w * 0.055, y + h * 0.46, w * 0.055, 0, Math.PI); c.closePath(); c.fill();
    }
  }
}

function cat(c, x, y, t, bell) {
  shadow(c, x, y + 16, 34);
  const sway = Math.sin(t * 2.2) * 7; // identical phase in both panels
  c.strokeStyle = "#e8873a"; c.lineWidth = 8; c.lineCap = "round";
  c.beginPath(); c.moveTo(x - 24, y + 2); c.quadraticCurveTo(x - 44, y - 8, x - 40 + sway, y - 30); c.stroke();
  line(c, x - 41 + sway * 0.7, y - 22, x - 38 + sway, y - 30, "#bc6c25", 8);
  ell(c, x, y, 27, 16, "#f4a261"); ell(c, x + 4, y + 5, 18, 10, "#ffd9b0");
  for (const dx of [-14, -4, 7]) line(c, x + dx, y - 14, x + dx + 3, y + 1, "#bc6c25", 4);
  circ(c, x + 25, y - 13, 15, "#f4a261");
  tri(c, x + 14, y - 23, x + 18, y - 37, x + 25, y - 25, "#f4a261");
  tri(c, x + 28, y - 25, x + 36, y - 36, x + 38, y - 21, "#f4a261");
  tri(c, x + 17, y - 26, x + 19, y - 33, x + 23, y - 26, "#ffb3c1");
  circ(c, x + 20, y - 14, 2.6, "#22223b"); circ(c, x + 31, y - 14, 2.6, "#22223b");
  circ(c, x + 26, y - 8, 2.2, "#ef476f");
  c.strokeStyle = "#9c6644"; c.lineWidth = 1.8;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) line(c, x + 26 + s * 6, y - 8 + i * 3, x + 26 + s * 17, y - 10 + i * 4, "rgba(90,60,40,.6)", 1.4);
  rect(c, x - 17, y + 9, 8, 13, "#e8873a"); rect(c, x + 11, y + 9, 8, 13, "#e8873a");
  ell(c, x - 13, y + 22, 7, 3.5, "#ffd9b0"); ell(c, x + 15, y + 22, 7, 3.5, "#ffd9b0");
  // Collar always; the little bell is the difference (slot: cat).
  c.strokeStyle = "#118ab2"; c.lineWidth = 5; c.beginPath(); c.arc(x + 22, y - 4, 11, 0.5, 2.4); c.stroke();
  if (bell) { circ(c, x + 18, y + 6, 5, "#ffd60a"); circ(c, x + 16.5, y + 4.5, 1.6, "#fff8e7"); line(c, x + 14, y + 8, x + 22, y + 8, "#b8860b", 1.6); }
}

function flowerPatch(c, x, y, flipOne) {
  ell(c, x, y + 10, 62, 17, "rgba(30,60,40,.25)");
  ell(c, x, y + 6, 60, 16, "#2f7d4f");
  const cols = ["#ff5d8f", "#ffd166", "#ffffff", "#c77dff", "#ff8fa3", "#ffb703"];
  for (let i = 0; i < 18; i++) {
    const fx = x - 52 + (i % 9) * 13, fy = y - 6 + Math.floor(i / 9) * 15 + (i % 3) * 3;
    line(c, fx, fy + 8, fx, fy + 2, "#1b5e3b", 2.5);
    const petal = (flipOne && i === 4) ? "#118ab2" : cols[i % cols.length];
    for (let p = 0; p < 5; p++) { const a = p / 5 * Math.PI * 2 - 1.57; circ(c, fx + Math.cos(a) * 5, fy + Math.sin(a) * 5, 4.4, petal); }
    circ(c, fx, fy, 3.4, "#fff3b0");
  }
}

function stringLights(c, y0, sag, n, cols, flipIdx, t, lanterns) {
  const x0 = 128, x1 = 432;
  c.strokeStyle = "rgba(40,35,55,.65)"; c.lineWidth = 2; c.beginPath();
  c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2, y0 + sag * 2, x1, y0); c.stroke();
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, x = x0 + (x1 - x0) * u;
    const y = y0 + sag * 2 * 2 * u * (1 - u) + 4;
    let col = cols[i % cols.length];
    if (i === flipIdx) col = "#06d6a0"; // one lantern / pennant recoloured
    if (lanterns) {
      glow(c, x, y + 12, 26 + Math.sin(t * 3 + i) * 3, "rgba(255,190,80,.30)");
      ell(c, x, y + 12, 10, 13, col); ell(c, x - 3, y + 8, 4, 7, "rgba(255,255,255,.55)");
      rect(c, x - 5, y - 3, 10, 4, "#5d4037"); rect(c, x - 4, y + 24, 8, 3, "#5d4037");
      line(c, x, y + 27, x, y + 34, "#ffd60a", 2);
    } else {
      tri(c, x - 11, y, x + 11, y, x, y + 22, col);
      tri(c, x - 11, y, x, y, x, y + 22, "rgba(255,255,255,.25)");
    }
  }
}

export function paintScene(c, level, altered, t = 0) {
  const flip = (id) => altered && level.diffs.includes(id);
  const kind = level.kind, night = level.night;
  rect(c, 0, 0, PW, PH, grad(c, 0, 0, 0, 300, [[0, level.sky[0]], [1, level.sky[1]]]));
  if (night) for (const [sx, sy, sr, ph] of STARS) {
    c.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(t * 1.4 + ph));
    circ(c, sx, sy, sr, "#ffffff");
  }
  c.globalAlpha = 1;

  // Sun with rays / crescent moon (slot: sun — one ray, or the side star).
  if (night) {
    glow(c, 78, 66, 78, "rgba(240,240,200,.28)");
    circ(c, 78, 66, 30, "#f4f1de"); circ(c, 66, 58, 6, "#ddd8c4"); circ(c, 86, 78, 4.5, "#ddd8c4");
    circ(c, 94, 54, 26, level.sky[0]);
    if (!flip("sun")) { // small companion star
      c.fillStyle = "#ffe66d"; c.beginPath();
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - 1.57, r = i % 2 ? 3.5 : 8; const px = 122 + Math.cos(a) * r, py = 40 + Math.sin(a) * r; i ? c.lineTo(px, py) : c.moveTo(px, py); }
      c.closePath(); c.fill();
    }
  } else {
    glow(c, 78, 66, 92, kind === "beach" ? "rgba(255,160,90,.5)" : "rgba(255,230,120,.5)");
    for (let i = 0; i < 12; i++) {
      if (flip("sun") && i === 2) continue; // one ray missing
      const a = i / 12 * Math.PI * 2 + 0.26;
      line(c, 78 + Math.cos(a) * 40, 66 + Math.sin(a) * 40, 78 + Math.cos(a) * 52, 66 + Math.sin(a) * 52, "#ffb703", 5);
    }
    circ(c, 78, 66, 33, grad(c, 50, 38, 106, 96, [[0, "#ffe66d"], [1, "#ffb703"]]));
    circ(c, 67, 61, 3.2, "rgba(120,70,0,.55)"); circ(c, 89, 61, 3.2, "rgba(120,70,0,.55)");
    c.strokeStyle = "rgba(120,70,0,.55)"; c.lineWidth = 3; c.beginPath(); c.arc(78, 70, 12, 0.2, Math.PI - 0.2); c.stroke();
    ell(c, 60, 74, 6, 4, "rgba(255,120,120,.5)"); ell(c, 96, 74, 6, 4, "rgba(255,120,120,.5)");
  }

  const drift = Math.sin(t * 0.35) * 7; // shared phase
  cloud(c, 205 + drift, 50, 0.78, night);
  cloud(c, 438 + drift * 0.7, 56, 1, night, flip("cloud") ? 4 : 5); // slot: cloud
  cloud(c, 524 + drift * 0.5, 118, 0.58, night);

  // Birds (slot: birds — four become three).
  const birds = [[258, 88, 1], [290, 70, 0.85], [320, 90, 0.95], [348, 66, 0.75]];
  birds.forEach(([bx, by, s], i) => {
    if (flip("birds") && i === 2) return;
    const flap = Math.sin(t * 6 + i * 1.7) * 3;
    c.strokeStyle = night ? "#dbe7ff" : "#33546d"; c.lineWidth = 3; c.lineCap = "round";
    c.beginPath(); c.arc(bx - 10 * s, by + flap * 0.4, 10 * s, Math.PI * 1.12, Math.PI * 1.88); c.stroke();
    c.beginPath(); c.arc(bx + 10 * s, by + flap * 0.4, 10 * s, Math.PI * 1.12, Math.PI * 1.88); c.stroke();
  });

  // Kite (slot: kite — a tail bow is missing). Sway is phase-identical.
  if (["cabin", "beach", "harbor"].includes(kind)) {
    const kx = 368 + Math.sin(t * 1.3) * 6, ky = 108 + Math.cos(t * 1.7) * 4;
    tri(c, kx, ky - 30, kx + 24, ky, kx, ky + 34, "#ef476f");
    tri(c, kx, ky - 30, kx - 24, ky, kx, ky + 34, "#ffd166");
    tri(c, kx, ky - 30, kx + 24, ky, kx - 24, ky, "rgba(255,255,255,.35)");
    line(c, kx - 24, ky, kx + 24, ky, "rgba(0,0,0,.25)", 2);
    line(c, kx, ky - 30, kx, ky + 34, "rgba(0,0,0,.25)", 2);
    c.strokeStyle = "rgba(40,40,60,.5)"; c.lineWidth = 1.8; c.beginPath();
    c.moveTo(kx, ky + 34); c.quadraticCurveTo(kx - 16, ky + 66, kx - 34, ky + 104); c.stroke();
    const bows = flip("kite") ? 3 : 4;
    for (let i = 0; i < bows; i++) {
      const bx = kx - 6 - i * 8, by = ky + 48 + i * 17;
      tri(c, bx, by, bx - 9, by - 5, bx - 9, by + 5, ["#06d6a0", "#118ab2", "#ef476f", "#ffd166"][i]);
      tri(c, bx, by, bx + 9, by - 5, bx + 9, by + 5, ["#06d6a0", "#118ab2", "#ef476f", "#ffd166"][i]);
    }
  }

  // Distant scenery per kind.
  if (kind === "cabin") {
    for (const [mx, mw, mh] of [[30, 210, 120], [210, 240, 150], [400, 200, 110]]) {
      tri(c, mx, 262, mx + mw, 262, mx + mw / 2, 262 - mh, "#7d9bbd");
      tri(c, mx + mw / 2 - 26, 262 - mh + 34, mx + mw / 2 + 26, 262 - mh + 34, mx + mw / 2, 262 - mh, "#ffffff");
      tri(c, mx + mw / 2, 262 - mh, mx + mw, 262, mx + mw / 2, 262, "rgba(0,0,0,.12)");
    }
  }
  if (kind === "harbor") { // lighthouse on the far point
    for (let i = 0; i < 4; i++) rect(c, 516, 196 - i * 24, 26, 24, i % 2 ? "#ffffff" : "#d62828");
    tri(c, 512, 100, 546, 100, 529, 82, "#343a40"); rect(c, 520, 100, 18, 14, "#ffe66d");
    glow(c, 529, 107, 34, "rgba(255,230,120,.4)");
  }
  if (kind === "beach") { // palm fronds, top-right corner
    c.strokeStyle = "#2d6a4f"; c.lineWidth = 7; c.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      const a = 2.4 + i * 0.42 + Math.sin(t * 1.1 + i) * 0.03;
      c.beginPath(); c.moveTo(566, 6);
      c.quadraticCurveTo(566 + Math.cos(a) * 62, 6 + Math.sin(a) * 40 + 26, 566 + Math.cos(a) * 104, 6 + Math.sin(a) * 62 + 52); c.stroke();
    }
  }

  // Layered hills with a treeline.
  ell(c, 60, 318, 280, 128, level.hill2);
  ell(c, 512, 310, 300, 138, level.hill2);
  ell(c, 286, 344, 360, 128, grad(c, 0, 220, 0, 360, [[0, level.hill], [1, level.hill2]]));
  for (let i = 0; i < 11; i++) {
    const tx = 18 + i * 52, ty = 258 + (i % 3) * 10;
    if (kind === "cabin" || kind === "night") pine(c, tx, ty, 0.62, level.hill2, kind === "cabin");
    else { circ(c, tx, ty - 20, 17, level.hill2); circ(c, tx - 13, ty - 10, 12, level.hill2); circ(c, tx + 13, ty - 10, 12, level.hill2); rect(c, tx - 3, ty - 12, 6, 14, "#5d4037"); }
  }

  // Festive strings (slots: lantern / bunting — one piece recoloured).
  if (["market", "night", "cafe"].includes(kind))
    stringLights(c, 128, 26, 7, ["#ef476f", "#ffd166", "#ff8fa3", "#f4a261"], flip("lantern") ? 3 : -1, t, true);
  if (["harbor", "cafe", "beach", "cabin"].includes(kind))
    stringLights(c, 166, 20, 9, ["#ef476f", "#ffd166", "#06d6a0", "#118ab2", "#ff8fa3"], flip("bunting") ? 4 : -1, t, false);

  // Houses (slots: attic, window, smoke).
  house(c, 96, 196, 104, 92, level.house, level.roof, { night, attic: flip("attic") ? "square" : "round" });
  house(c, 224, 210, 92, 78, level.house2, level.accent,
    { night, darkWin: flip("window") ? 0 : -1, awning: ["cafe", "market"].includes(kind) ? level.accent : null });
  house(c, 398, 200, 104, 88, level.house, level.roof, { night });
  rect(c, 452, 156, 17, 36, "#8d6e63"); rect(c, 449, 152, 23, 7, "#6d4c41");
  const puffs = flip("smoke") ? 2 : 3; // slot: smoke
  for (let i = 0; i < puffs; i++) {
    const rise = (t * 0.14 + i / 3) % 1;
    circ(c, 462 + i * 13 + Math.sin(t + i) * 2, 140 - i * 20 - rise * 6, 9 + i * 4.5,
      night ? `rgba(190,205,230,${0.8 - i * 0.2})` : `rgba(255,255,255,${0.85 - i * 0.22})`);
  }

  // Foreground ground with texture, path and grass.
  rect(c, 0, 288, PW, PH - 288, grad(c, 0, 288, 0, PH, [[0, level.ground[0]], [1, level.ground[1]]]));
  for (const [sx, sy, sr, v] of SPECK) circ(c, sx, sy, sr, v < 0.5 ? "rgba(120,90,50,.16)" : "rgba(255,255,255,.20)");
  if (kind === "cabin") for (const [sx, sy, sr] of [[90, 312, 52], [300, 404, 66], [500, 322, 44], [170, 416, 58]])
    ell(c, sx, sy, sr, sr * 0.24, "rgba(255,255,255,.85)");
  c.fillStyle = night ? "#57687c" : "#e6d3ac"; c.beginPath(); // winding path
  c.moveTo(252, 288); c.quadraticCurveTo(286, 350, 250, PH); c.lineTo(356, PH);
  c.quadraticCurveTo(330, 348, 318, 288); c.closePath(); c.fill();
  for (let i = 0; i < 6; i++) ell(c, 286 + (i % 2) * 22 - 8, 306 + i * 21, 17 - i, 6, "rgba(140,115,80,.4)");
  for (const [gx, gy, gh, v] of GRASS) {
    line(c, gx, gy, gx - 3, gy - gh, v < 0.5 ? level.hill2 : level.leaf, 2.4);
    line(c, gx + 4, gy, gx + 7, gy - gh * 0.8, level.leaf, 2.4);
  }

  // Water: harbour / pond / sea with waves, sparkle and reflections.
  const wy = 304;
  c.save(); c.beginPath(); c.roundRect(332, wy, 228, 84, 26); c.clip();
  rect(c, 332, wy, 228, 84, grad(c, 0, wy, 0, wy + 84, [[0, level.water[1]], [1, level.water[0]]]));
  for (let row = 0; row < 5; row++) {
    c.strokeStyle = `rgba(255,255,255,${0.34 - row * 0.04})`; c.lineWidth = 2.6; c.beginPath();
    for (let x = 332; x <= 560; x += 8) {
      const yy = wy + 12 + row * 16 + Math.sin(x / 26 + t * 2.4 + row * 1.6) * 2.6;
      x === 332 ? c.moveTo(x, yy) : c.lineTo(x, yy);
    }
    c.stroke();
  }
  for (const [sx, sy, sw, ph] of SPARK) {
    c.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 2.8 + ph));
    line(c, sx, sy, sx + sw, sy, "#ffffff", 2.4);
  }
  c.globalAlpha = 1;
  // Sun / moon glitter path.
  for (let i = 0; i < 9; i++) {
    const gx = 470 + Math.sin(t * 3 + i * 2.1) * 9, gy = wy + 10 + i * 8.6;
    line(c, gx - 13 + i, gy, gx + 13 - i * 0.4, gy, night ? "rgba(240,240,200,.65)" : "rgba(255,220,110,.7)", 3);
  }
  ell(c, 465, wy + 44, 34, 7, "rgba(20,30,60,.22)"); // boat reflection
  c.restore();
  if (kind === "beach") { // foam edge
    c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 4; c.beginPath();
    for (let x = 336; x <= 556; x += 10) { const yy = wy + 3 + Math.sin(x / 22 + t * 2.4) * 2.4; x === 336 ? c.moveTo(x, yy) : c.lineTo(x, yy); }
    c.stroke();
  }
  if (["harbor", "night", "beach"].includes(kind)) { // dock planks
    for (let i = 0; i < 6; i++) rect(c, 338 + i * 17, 378, 15, 9, i % 2 ? "#a98467" : "#96754f");
    rect(c, 344, 387, 7, 16, "#6d4c41"); rect(c, 424, 387, 7, 16, "#6d4c41");
    circ(c, 362, 352, 9, "#ef476f"); circ(c, 362, 352, 9, "rgba(255,255,255,0)"); rect(c, 353, 349, 18, 5, "#ffffff"); // buoy
  }

  // Boat (slot: sail — one stripe fewer). Bobbing is phase-identical.
  const bob = Math.sin(t * 1.8) * 2.4;
  c.save(); c.translate(0, bob);
  line(c, 462, 250, 462, 334, "#5d4037", 5);
  tri(c, 462, 250, 487, 259, 462, 268, "#ffd60a");
  tri(c, 467, 258, 467, 326, 505, 326, "#ffffff");
  const stripes = flip("sail") ? 1 : 2;
  c.save(); c.beginPath(); c.moveTo(467, 258); c.lineTo(467, 326); c.lineTo(505, 326); c.closePath(); c.clip();
  for (let i = 0; i < stripes; i++) rect(c, 467, 282 + i * 20, 42, 11, level.accent);
  rect(c, 467, 258, 7, 68, "rgba(0,0,0,.10)");
  c.restore();
  tri(c, 457, 274, 457, 326, 427, 326, level.accent);
  tri(c, 457, 274, 457, 326, 443, 326, "rgba(255,255,255,.30)");
  tri(c, 429, 330, 499, 330, 483, 352, "#8d6e63");
  rect(c, 429, 326, 70, 7, "#6d4c41");
  for (let i = 0; i < 4; i++) line(c, 439 + i * 15, 334, 435 + i * 15, 348, "rgba(0,0,0,.22)", 2);
  circ(c, 464, 340, 5, "#ffd60a");
  c.restore();

  // Trees (slot: apples — seven become five).
  leafyTree(c, 58, 356, 1.02, level.leaf, level.hill2, flip("apples") ? 5 : 7);
  if (kind === "cabin" || kind === "night") pine(c, 530, 362, 1.25, level.leaf, kind === "cabin");
  else leafyTree(c, 528, 360, 0.88, level.leaf, level.hill2, -1);

  // Fence (slot: fence — one picket missing).
  for (let i = 0; i < 8; i++) {
    if (flip("fence") && i === 4) continue;
    const fx = 22 + i * 19;
    rect(c, fx, 342, 8, 34, "#b08968"); tri(c, fx, 342, fx + 8, 342, fx + 4, 334, "#b08968");
  }
  line(c, 18, 352, 168, 352, "#96754f", 5); line(c, 18, 366, 168, 366, "#96754f", 5);

  // Signpost (slot: sign — sun icon becomes a moon).
  shadow(c, 330, 370, 26);
  rect(c, 326, 300, 8, 68, "#7f5539");
  rr(c, 294, 268, 72, 38, 7, "#fff8e7"); c.strokeStyle = "#7f5539"; c.lineWidth = 3;
  c.beginPath(); c.roundRect(294, 268, 72, 38, 7); c.stroke();
  if (flip("sign")) {
    circ(c, 330, 287, 12, "#35507a"); circ(c, 337, 281, 10, "#fff8e7");
    circ(c, 316, 278, 2.2, "#ffd60a"); circ(c, 344, 296, 2, "#ffd60a");
  } else {
    circ(c, 330, 287, 11, "#ffd60a");
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; line(c, 330 + Math.cos(a) * 14, 287 + Math.sin(a) * 14, 330 + Math.cos(a) * 19, 287 + Math.sin(a) * 19, "#f4a261", 3); }
    circ(c, 326, 285, 1.8, "#9c6644"); circ(c, 334, 285, 1.8, "#9c6644");
  }
  tri(c, 352, 287, 362, 281, 362, 293, "#7f5539");

  // Lamp (slot: lamp — lit vs dark).
  line(c, 198, 372, 198, 308, "#343a40", 6);
  c.strokeStyle = "#343a40"; c.lineWidth = 5; c.beginPath();
  c.moveTo(198, 308); c.quadraticCurveTo(198, 296, 216, 298); c.stroke();
  if (!flip("lamp")) glow(c, 216, 314, 42 + Math.sin(t * 4) * 3, "rgba(255,224,102,.5)");
  circ(c, 216, 314, 11, flip("lamp") ? "#5c6770" : "#ffe66d");
  circ(c, 212, 310, 3.4, "rgba(255,255,255,.8)");
  c.strokeStyle = "#343a40"; c.lineWidth = 3; c.beginPath(); c.arc(216, 314, 11, 0, 7); c.stroke();
  tri(c, 203, 304, 229, 304, 216, 295, "#343a40");

  // Café / beach umbrella (slot: umbrella — stripe pattern changes).
  if (["cafe", "market", "beach", "harbor"].includes(kind)) {
    shadow(c, 118, 420, 52);
    line(c, 118, 404, 118, 338, "#5d4037", 5);
    for (let i = 0; i < 8; i++) {
      const a0 = Math.PI + i / 8 * Math.PI, a1 = Math.PI + (i + 1) / 8 * Math.PI;
      // Slot: umbrella — one coloured wedge turns white, breaking the pattern.
      const col = (i % 2 === 0 && !(flip("umbrella") && i === 4)) ? level.accent : "#ffffff";
      c.fillStyle = col; c.beginPath(); c.moveTo(118, 344);
      c.arc(118, 344, 54, a0, a1); c.closePath(); c.fill();
      const mx = 118 + Math.cos((a0 + a1) / 2) * 54, my = 344 + Math.sin((a0 + a1) / 2) * 54;
      circ(c, mx, my, 7, col); // scalloped edge
    }
    circ(c, 118, 288, 5, "#ffd60a");
    ell(c, 118, 402, 36, 9, "#ffffff"); ell(c, 118, 399, 36, 9, "#f1faee");
    rect(c, 114, 402, 8, 18, "#8d6e63");
    circ(c, 103, 393, 6, "#ffd166"); circ(c, 133, 393, 6, "#06d6a0");
    rect(c, 99, 390, 8, 5, "#ffffff"); rect(c, 129, 390, 8, 5, "#ffffff");
  }

  // Kind foreground props.
  if (kind === "harbor") {
    for (const [cx, cy] of [[346, 396], [346, 372], [376, 396]]) {
      rr(c, cx, cy, 28, 24, 3, "#c49a6c"); c.strokeStyle = "rgba(90,60,35,.6)"; c.lineWidth = 2;
      c.strokeRect(cx + 2, cy + 2, 24, 20); line(c, cx, cy, cx + 28, cy + 24, "rgba(90,60,35,.45)", 2);
    }
    ell(c, 318, 404, 13, 16, "#8d6e63"); rect(c, 305, 396, 26, 4, "#6d4c41"); rect(c, 305, 408, 26, 4, "#6d4c41");
  }
  if (kind === "market") {
    for (let i = 0; i < 3; i++) {
      const cx = 168 + i * 34;
      rr(c, cx, 392, 30, 22, 3, "#c49a6c");
      for (let f = 0; f < 5; f++) circ(c, cx + 6 + (f % 3) * 9, 390 - Math.floor(f / 3) * 8, 5.5, ["#e63946", "#ffb703", "#ff8fa3"][i]);
    }
    ell(c, 316, 404, 12, 15, "#d9c7a7"); ell(c, 340, 408, 10, 12, "#cbb58d");
  }
  if (kind === "cafe") {
    for (const px of [176, 300]) {
      rr(c, px, 398, 26, 18, 4, "#b5654d");
      for (let f = 0; f < 5; f++) circ(c, px + 4 + f * 5, 396 - (f % 2) * 5, 4.6, ["#ff5d8f", "#ffd166", "#ffffff"][f % 3]);
    }
  }
  if (kind === "cabin") { // woodpile + sled
    for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - (row === 2 ? 1 : 0); i++) {
      const lx = 306 + i * 17 + row * 8, ly = 404 - row * 14;
      circ(c, lx, ly, 8, "#a98467"); circ(c, lx, ly, 5, "#e6d3ac"); circ(c, lx, ly, 2, "#b08968");
    }
    c.strokeStyle = "#c75146"; c.lineWidth = 4; c.beginPath();
    c.moveTo(160, 416); c.lineTo(206, 416); c.quadraticCurveTo(220, 416, 218, 404); c.stroke();
    rect(c, 166, 402, 38, 5, "#8d6e63");
  }
  if (kind === "beach") { // towel, bucket, shells (slot: shells)
    c.save(); c.translate(196, 406); c.rotate(-0.06);
    for (let i = 0; i < 5; i++) rect(c, -34 + i * 14, -11, 14, 22, i % 2 ? "#ffffff" : "#118ab2");
    c.restore();
    tri(c, 248, 398, 268, 398, 264, 418, "#ef476f"); rect(c, 246, 394, 24, 6, "#ffd60a");
    const star = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - 1.57, rad = i % 2 ? r * 0.45 : r; const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.closePath(); c.fill(); };
    star(424, 404, 11, "#ff9f68"); star(486, 412, 9, "#ffb3c1");
    if (!flip("shells")) star(454, 400, 12, "#f4845f");
    ell(c, 452, 418, 8, 5, "#fff1e6"); ell(c, 504, 400, 7, 4.5, "#ffe5ec");
  }
  if (night) for (let i = 0; i < 14; i++) { // fireflies, shared phase
    const fx = (i * 83) % PW + Math.sin(t * 1.6 + i * 2.3) * 9;
    const fy = 300 + (i * 37) % 110 + Math.cos(t * 2.1 + i) * 6;
    c.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(t * 2.4 + i * 1.9));
    circ(c, fx, fy, 2.6, "#ffe66d");
  }
  c.globalAlpha = 1;

  flowerPatch(c, 262, 396, flip("flowers")); // slot: flowers
  cat(c, 402, 386, t, !flip("cat")); // slot: cat (bell)

  // Soft vignette for a painted-postcard feel.
  const v = c.createRadialGradient(280, 215, 240, 280, 215, 430);
  v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(20,20,50,.16)");
  rect(c, 0, 0, PW, PH, v);
}
