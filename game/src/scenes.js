// Procedural postcard painter. paintScene draws one 560x430 picture;
// when `altered` is true, every slot in level.diffs is flipped, so the
// twin differs in exactly those places and nowhere else.
export const PW = 560, PH = 430;

function circle(c, x, y, r, fill) { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
function ellipse(c, x, y, rx, ry, fill) { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); }
function rect(c, x, y, w, h, fill) { c.fillStyle = fill; c.fillRect(x, y, w, h); }
function tri(c, x1, y1, x2, y2, x3, y3, fill) {
  c.fillStyle = fill; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.closePath(); c.fill();
}
function line(c, x1, y1, x2, y2, stroke, w = 3) {
  c.strokeStyle = stroke; c.lineWidth = w; c.lineCap = "round";
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
}
function cloud(c, x, y, s, fill) {
  ellipse(c, x, y, 42 * s, 17 * s, fill); ellipse(c, x - 28 * s, y + 5 * s, 28 * s, 13 * s, fill);
  ellipse(c, x + 30 * s, y + 5 * s, 30 * s, 14 * s, fill); ellipse(c, x + 2 * s, y - 11 * s, 27 * s, 15 * s, fill);
}
function tree(c, x, y, s, leaf, trunk = "#7f5539") {
  rect(c, x - 5 * s, y - 42 * s, 10 * s, 46 * s, trunk);
  circle(c, x, y - 72 * s, 34 * s, leaf); circle(c, x - 26 * s, y - 50 * s, 24 * s, leaf);
  circle(c, x + 26 * s, y - 50 * s, 24 * s, leaf);
}
function house(c, x, y, w, h, wall, roof, lit, night) {
  rect(c, x, y, w, h, wall);
  tri(c, x - 10, y + 2, x + w / 2, y - h * 0.62, x + w + 10, y + 2, roof);
  rect(c, x + w * 0.4, y + h * 0.42, w * 0.2, h * 0.58, "#6d4c41");
  circle(c, x + w * 0.55, y + h * 0.72, 3, "#ffd60a");
  const win = lit ? "#ffe66d" : (night ? "#33415c" : "#a9d6e5");
  rect(c, x + w * 0.1, y + h * 0.22, w * 0.2, h * 0.3, win);
  rect(c, x + w * 0.7, y + h * 0.22, w * 0.2, h * 0.3, win);
  c.strokeStyle = "rgba(0,0,0,.25)"; c.lineWidth = 2;
  c.strokeRect(x + w * 0.1, y + h * 0.22, w * 0.2, h * 0.3);
  c.strokeRect(x + w * 0.7, y + h * 0.22, w * 0.2, h * 0.3);
}
function flowerPatch(c, x, y, petal) {
  ellipse(c, x, y + 8, 58, 18, "#40916c");
  for (let i = 0; i < 14; i++) {
    const fx = x - 48 + (i % 7) * 16, fy = y - 4 + Math.floor(i / 7) * 16 + (i % 3) * 3;
    for (let p = 0; p < 5; p++) {
      const a = p / 5 * Math.PI * 2;
      circle(c, fx + Math.cos(a) * 5, fy + Math.sin(a) * 5, 4.5, petal);
    }
    circle(c, fx, fy, 3.5, "#fff3b0");
  }
}
function cat(c, x, y) {
  ellipse(c, x, y, 26, 15, "#f4a261"); circle(c, x + 24, y - 12, 14, "#f4a261");
  tri(c, x + 14, y - 22, x + 18, y - 34, x + 24, y - 23, "#f4a261");
  tri(c, x + 27, y - 23, x + 34, y - 33, x + 36, y - 20, "#f4a261");
  circle(c, x + 20, y - 13, 2.4, "#222"); circle(c, x + 30, y - 13, 2.4, "#222");
  line(c, x - 24, y - 4, x - 42, y - 26, "#f4a261", 7);
  rect(c, x - 16, y + 10, 7, 12, "#e76f51"); rect(c, x + 10, y + 10, 7, 12, "#e76f51");
  line(c, x - 6, y - 13, x - 4, y + 2, "#bc6c25", 4); line(c, x + 6, y - 14, x + 8, y + 2, "#bc6c25", 4);
}

export function paintScene(c, level, altered) {
  const flip = (id) => altered && level.diffs.includes(id);
  const sky = c.createLinearGradient(0, 0, 0, PH);
  sky.addColorStop(0, level.sky[0]); sky.addColorStop(1, level.sky[1]);
  rect(c, 0, 0, PW, PH, sky);
  if (level.night) for (let i = 0; i < 46; i++)
    circle(c, (i * 137) % PW, (i * 53) % 170 + 8, i % 3 === 0 ? 2.2 : 1.3, "#ffffff");

  // Sun / moon (slot: sun)
  const sunCol = flip("sun") ? (level.night ? "#ffb703" : "#ef476f") : (level.night ? "#f1fa8c" : "#ffd60a");
  circle(c, 78, 66, 46, "rgba(255,230,120,.35)");
  circle(c, 78, 66, 33, sunCol);
  if (level.night && !flip("sun")) circle(c, 92, 56, 28, level.sky[0]);
  circle(c, 68, 60, 3, "rgba(0,0,0,.35)"); circle(c, 88, 60, 3, "rgba(0,0,0,.35)");
  c.strokeStyle = "rgba(0,0,0,.35)"; c.lineWidth = 3; c.beginPath(); c.arc(78, 70, 12, 0.15, Math.PI - 0.15); c.stroke();

  cloud(c, 205, 52, 0.8, level.night ? "#5a6b8a" : "#ffffff");
  if (!flip("cloud")) cloud(c, 438, 58, 1, level.night ? "#6b7fa3" : "#ffffff");
  cloud(c, 520, 116, 0.62, level.night ? "#4a5a78" : "rgba(255,255,255,.9)");

  // Birds (slot: birds)
  if (!flip("birds")) for (const [bx, by, s] of [[272, 78, 1], [302, 66, 0.8], [330, 88, 0.9]]) {
    c.strokeStyle = level.night ? "#dbe7ff" : "#33546d"; c.lineWidth = 3; c.lineCap = "round";
    c.beginPath(); c.arc(bx - 10 * s, by, 10 * s, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    c.beginPath(); c.arc(bx + 10 * s, by, 10 * s, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
  }
  // Kite (slot: kite)
  if (!flip("kite")) {
    tri(c, 368, 96, 392, 128, 368, 160, "#ef476f"); tri(c, 368, 96, 344, 128, 368, 160, "#ffd166");
    line(c, 368, 160, 338, 216, "rgba(40,40,60,.55)", 2);
    for (let i = 0; i < 3; i++) circle(c, 360 - i * 8, 178 + i * 16, 4, ["#06d6a0", "#118ab2", "#ef476f"][i]);
  }

  // Hills and far shore
  ellipse(c, 90, 300, 260, 130, level.hill); ellipse(c, 500, 292, 280, 140, level.hill2);
  ellipse(c, 300, 330, 340, 120, level.hill);
  for (let i = 0; i < 9; i++) tree(c, 28 + i * 64, 252 + (i % 3) * 12, 0.55, level.hill2);

  // Houses (slots: roof, window, smoke)
  house(c, 78, 196, 108, 92, level.house, flip("roof") ? level.roofAlt : level.roof, true, level.night);
  house(c, 196, 210, 92, 80, level.house2, level.accent, !flip("window"), level.night);
  house(c, 398, 202, 104, 88, level.house, level.roof, true, level.night);
  rect(c, 446, 150, 16, 34, "#8d6e63");
  if (!flip("smoke")) { circle(c, 456, 140, 10, "rgba(255,255,255,.85)"); circle(c, 466, 122, 14, "rgba(255,255,255,.7)"); circle(c, 480, 100, 18, "rgba(255,255,255,.5)"); }

  // Apple tree (slot: apples)
  tree(c, 66, 330, 1.05, level.night ? "#2d6a4f" : "#40916c");
  if (!flip("apples")) for (const [ax, ay] of [[42, 252], [66, 238], [90, 254], [54, 278], [82, 280], [66, 264]])
    circle(c, ax, ay, 7, "#e63946");
  tree(c, 522, 338, 0.9, level.night ? "#1b4332" : "#2d6a4f");

  // Water / pond strip with boat (slot: sail)
  rect(c, 0, 330, PW, 46, level.water);
  for (let i = 0; i < 12; i++) line(c, 14 + i * 48, 344 + (i % 3) * 9, 40 + i * 48, 344 + (i % 3) * 9, "rgba(255,255,255,.55)", 3);
  tri(c, 492, 262, 492, 322, 528, 322, flip("sail") ? "#06d6a0" : "#ffffff");
  tri(c, 486, 278, 486, 322, 458, 322, flip("sail") ? "#ffffff" : level.accent);
  line(c, 489, 258, 489, 330, "#5d4037", 5);
  tri(c, 462, 330, 520, 330, 506, 348, "#8d6e63"); rect(c, 462, 326, 58, 6, "#6d4c41");
  tri(c, 489, 258, 512, 266, 489, 274, "#ffd60a");

  // Ground, path, fence
  rect(c, 0, 376, PW, PH - 376, level.ground);
  tri(c, 300, 376, 356, 376, 420, PH, "#d9c7a7"); tri(c, 300, 376, 244, PH, 420, PH, "rgba(0,0,0,.05)");
  for (let i = 0; i < 7; i++) { rect(c, 16 + i * 26, 362, 6, 26, "#a98467"); }
  line(c, 12, 370, 190, 370, "#a98467", 5);

  // Signpost (slot: sign)
  rect(c, 326, 292, 8, 74, "#7f5539");
  rect(c, 296, 268, 68, 34, "#fff8e7"); c.strokeStyle = "#7f5539"; c.lineWidth = 3; c.strokeRect(296, 268, 68, 34);
  if (flip("sign")) { circle(c, 330, 285, 11, "#118ab2"); tri(c, 330, 274, 342, 292, 318, 292, "#ffd166"); }
  else { circle(c, 330, 285, 12, "#ffd60a"); for (let i = 0; i < 8; i++) { const a = i / 8 * 7; line(c, 330 + Math.cos(a) * 14, 285 + Math.sin(a) * 14, 330 + Math.cos(a) * 19, 285 + Math.sin(a) * 19, "#f4a261", 3); } }

  // Lamp (slot: lamp)
  line(c, 196, 366, 196, 306, "#343a40", 6); line(c, 196, 306, 214, 306, "#343a40", 5);
  if (!flip("lamp")) circle(c, 218, 318, 24, "rgba(255,224,102,.45)");
  circle(c, 218, 318, 11, flip("lamp") ? "#6c757d" : "#ffe66d");
  c.strokeStyle = "#343a40"; c.lineWidth = 3; c.beginPath(); c.arc(218, 318, 11, 0, 7); c.stroke();

  // Café umbrella + table (slot: umbrella)
  line(c, 118, 398, 118, 344, "#5d4037", 5);
  c.fillStyle = flip("umbrella") ? "#118ab2" : "#ef476f";
  c.beginPath(); c.arc(118, 352, 52, Math.PI, 0); c.closePath(); c.fill();
  c.fillStyle = "rgba(255,255,255,.85)";
  c.beginPath(); c.moveTo(118, 300); c.arc(118, 352, 52, Math.PI * 1.28, Math.PI * 1.5); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(118, 300); c.arc(118, 352, 52, Math.PI * 1.72, Math.PI * 1.94); c.closePath(); c.fill();
  ellipse(c, 118, 400, 34, 8, "#ffffff"); rect(c, 114, 400, 8, 20, "#8d6e63");
  circle(c, 104, 392, 6, "#ffd166"); circle(c, 132, 392, 6, "#06d6a0");

  flowerPatch(c, 262, 392, flip("flowers") ? "#9d4edd" : "#ff5d8f");
  if (!flip("cat")) cat(c, 402, 380);
  // Scattered foreground detail, identical in both twins.
  for (let i = 0; i < 26; i++) circle(c, (i * 89) % PW + 8, 388 + (i * 29) % 34, 3, ["#ffffff", "#ffd166", "#ff8fa3"][i % 3]);
  for (let i = 0; i < 16; i++) line(c, (i * 71) % PW + 6, 424, (i * 71) % PW + 2, 412, level.hill2, 3);
}
