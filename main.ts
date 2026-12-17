// Deny Everything: The Cat on the Keyboard
// One procedural 1024x1024 PNG. Node stdlib only: signed-distance shapes,
// anti-aliased painter layers, own CRC32 + zlib deflate PNG encoder.
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const W = 1024, H = 1024;
const px = new Float32Array(W * H * 3);

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const mix = (a, b, t) => a + (b - a) * t;
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

// ---- signed distance helpers (negative = inside) ----
function sdCircle(x, y, cx, cy, r) { return Math.hypot(x - cx, y - cy) - r; }
function sdEllipse(x, y, cx, cy, rx, ry) {
  const dx = (x - cx) / rx, dy = (y - cy) / ry;
  const k = Math.hypot(dx, dy);
  return (k - 1) * Math.min(rx, ry);
}
function sdRoundRect(x, y, cx, cy, hw, hh, r) {
  const dx = Math.abs(x - cx) - (hw - r), dy = Math.abs(y - cy) - (hh - r);
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}
function sdCapsule(x, y, ax, ay, bx, by, r) {
  const pax = x - ax, pay = y - ay, bax = bx - ax, bay = by - ay;
  const t = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay), 0, 1);
  return Math.hypot(pax - bax * t, pay - bay * t) - r;
}
function sdPoly(x, y, pts) {
  let d = Infinity, inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
    const ex = xj - xi, ey = yj - yi;
    const t = clamp(((x - xi) * ex + (y - yi) * ey) / (ex * ex + ey * ey), 0, 1);
    d = Math.min(d, Math.hypot(x - (xi + ex * t), y - (yi + ey * t)));
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside ? -d : d;
}
function sdRing(x, y, cx, cy, rx, ry, thick) {
  return Math.abs(sdEllipse(x, y, cx, cy, rx, ry)) - thick;
}

// Painter: blend `color` (array or fn(x,y)->array) where distance fn < 0.
function paint(distFn, color, alpha = 1, maskFn = null) {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = distFn(x + 0.5, y + 0.5);
      if (d > 1.5) continue;
      let a = clamp(0.5 - d, 0, 1) * alpha;
      if (a <= 0) continue;
      if (maskFn) {
        const m = maskFn(x + 0.5, y + 0.5);
        a *= clamp(0.5 - m, 0, 1);
        if (a <= 0) continue;
      }
      const c = typeof color === "function" ? color(x, y) : color;
      const i = (y * W + x) * 3;
      px[i] = mix(px[i], c[0], a);
      px[i + 1] = mix(px[i + 1], c[1], a);
      px[i + 2] = mix(px[i + 2], c[2], a);
    }
  }
}
// Bounded paint for small shapes (faster): only scan bbox.
function paintBox(x0, y0, x1, y1, distFn, color, alpha = 1, maskFn = null) {
  const bx0 = Math.max(0, Math.floor(x0)), by0 = Math.max(0, Math.floor(y0));
  const bx1 = Math.min(W - 1, Math.ceil(x1)), by1 = Math.min(H - 1, Math.ceil(y1));
  for (let y = by0; y <= by1; y++) {
    for (let x = bx0; x <= bx1; x++) {
      const d = distFn(x + 0.5, y + 0.5);
      if (d > 1.5) continue;
      let a = clamp(0.5 - d, 0, 1) * alpha;
      if (a <= 0) continue;
      if (maskFn) {
        a *= clamp(0.5 - maskFn(x + 0.5, y + 0.5), 0, 1);
        if (a <= 0) continue;
      }
      const c = typeof color === "function" ? color(x, y) : color;
      const i = (y * W + x) * 3;
      px[i] = mix(px[i], c[0], a);
      px[i + 1] = mix(px[i + 1], c[1], a);
      px[i + 2] = mix(px[i + 2], c[2], a);
    }
  }
}

// deterministic rng for gibberish / sparkles
let seed = 1234567;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

// ================= BACKGROUND =================
const bgTop = hex("#17263f"), bgBot = hex("#0d1526");
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const t = y / H;
    const glow = Math.exp(-(((x - 760) / 430) ** 2 + ((y - 280) / 360) ** 2)) * 46;
    const warm = Math.exp(-(((x - 400) / 520) ** 2 + ((y - 430) / 520) ** 2)) * 26;
    const i = (y * W + x) * 3;
    px[i] = mix(bgTop[0], bgBot[0], t) + glow * 0.35 + warm;
    px[i + 1] = mix(bgTop[1], bgBot[1], t) + glow * 0.75 + warm * 0.55;
    px[i + 2] = mix(bgTop[2], bgBot[2], t) + glow + warm * 0.2;
  }
}
// faint wall dots / stars of a late-night room
for (let n = 0; n < 70; n++) {
  const sx = rnd() * W, sy = rnd() * 620, sr = 1.5 + rnd() * 2.5;
  paintBox(sx - 6, sy - 6, sx + 6, sy + 6, (x, y) => sdCircle(x, y, sx, sy, sr), hex("#9fd8e8"), 0.35);
}

// ================= MONITOR (behind, right) =================
// soft screen glow halo
paint((x, y) => sdEllipse(x, y, 762, 282, 300, 250), hex("#2e7f9e"), 0.20);
// bezel
paintBox(530, 60, 1000, 510, (x, y) => sdRoundRect(x, y, 765, 282, 232, 205, 26),
  (x, y) => { const t = (y - 77) / 410; return [mix(52, 30, t), mix(60, 36, t), mix(78, 52, t)]; });
// screen
paintBox(555, 85, 975, 480, (x, y) => sdRoundRect(x, y, 765, 282, 204, 178, 14),
  (x, y) => { const t = (y - 104) / 356; return [mix(196, 116, t), mix(242, 205, t), mix(238, 222, t)]; });
// screen top bar + window dots (abstract, no words)
paintBox(555, 85, 975, 150, (x, y) => sdRoundRect(x, y, 765, 128, 204, 24, 10), hex("#e8fbf6"), 0.9,
  (x, y) => sdRoundRect(x, y, 765, 282, 204, 178, 14));
for (const [dx, col] of [[-176, "#ff6b6b"], [-146, "#ffc94d"], [-116, "#5fd68a"]]) {
  paintBox(765 + dx - 14, 114, 765 + dx + 14, 142, (x, y) => sdCircle(x, y, 765 + dx, 128, 11), hex(col));
}
// gibberish rows: chunky pseudo-letter bars the cat just typed
const glyphCols = ["#14586e", "#1b7f96", "#0f4258", "#e07b39", "#14586e", "#2a9db8"];
let gy = 178;
for (let row = 0; row < 7; row++) {
  let gx = 592 + (row % 3) * 26;
  const rowEnd = 940 - rnd() * 130;
  while (gx < rowEnd) {
    const wdt = 14 + rnd() * 44, hgt = 15 + rnd() * 7;
    const col = hex(glyphCols[Math.floor(rnd() * glyphCols.length)]);
    const cxg = gx + wdt / 2, cyg = gy;
    paintBox(gx - 4, gy - 16, gx + wdt + 4, gy + 16,
      (x, y) => sdRoundRect(x, y, cxg, cyg, wdt / 2, hgt / 2, 6), col, 0.92);
    // little stem tick on some glyphs so they read as typed characters
    if (rnd() < 0.45) {
      const tx = gx + 4 + rnd() * (wdt - 8);
      paintBox(tx - 5, gy - 24, tx + 5, gy + 4,
        (x, y) => sdCapsule(x, y, tx, gy - hgt / 2 - 9, tx, gy - 2, 3.4), col, 0.92);
    }
    gx += wdt + 13 + rnd() * 12;
  }
  gy += 40;
}
// blinking cursor block after the last gibberish
paintBox(744, 408, 780, 452, (x, y) => sdRoundRect(x, y, 762, 430, 13, 20, 4), hex("#e07b39"));
// paw-print smudge on the screen corner (evidence!)
for (const [ox, oy, r] of [[0, 10, 17], [-26, -12, 9], [-9, -22, 9], [10, -22, 9], [27, -12, 9]]) {
  paintBox(880 + ox - r - 3, 392 + oy - r - 3, 880 + ox + r + 3, 392 + oy + r + 3,
    (x, y) => sdEllipse(x, y, 880 + ox, 392 + oy, r, r * 0.82), hex("#ffffff"), 0.5);
}
// monitor stand
paintBox(725, 480, 805, 560, (x, y) => sdRoundRect(x, y, 765, 516, 26, 34, 8), hex("#232c40"));
paintBox(650, 535, 880, 575, (x, y) => sdRoundRect(x, y, 765, 552, 105, 15, 12), hex("#2b3550"));

// ================= DESK =================
paint((x, y) => sdPoly(x, y, [[0, 700], [1024, 660], [1024, 1024], [0, 1024]]),
  (x, y) => { const t = clamp((y - 660) / 364, 0, 1); return [mix(122, 74, t), mix(82, 48, t), mix(58, 36, t)]; });
// desk front edge highlight
paintBox(0, 650, 1024, 720, (x, y) => sdCapsule(x, y, -20, 704, 1044, 664, 5), hex("#c98d5f"), 0.8);

// ================= CAT =================
const fur = hex("#f59a3c"), furDark = hex("#d97a26"), furLight = hex("#ffb45e");
const cream = hex("#fff1dc"), pink = hex("#ff8fab"), pinkDark = hex("#e56b8c");
const stripe = hex("#c96a1e");

// tail curling up on the left, striped tip
paintBox(40, 380, 330, 820, (x, y) => Math.min(
  sdCapsule(x, y, 235, 760, 130, 640, 46),
  sdCapsule(x, y, 130, 640, 118, 500, 42),
  sdCapsule(x, y, 118, 500, 168, 420, 38)), fur);
paintBox(60, 400, 260, 640, (x, y) => Math.min(
  sdCapsule(x, y, 96, 548, 150, 560, 15),
  sdCapsule(x, y, 104, 472, 158, 470, 15)), stripe, 0.85,
  (x, y) => Math.min(sdCapsule(x, y, 130, 640, 118, 500, 42), sdCapsule(x, y, 118, 500, 168, 420, 38)));

// body (big, centre-left) with soft shading
paintBox(120, 380, 760, 900, (x, y) => sdEllipse(x, y, 435, 640, 275, 255),
  (x, y) => { const t = clamp((y - 400) / 480, 0, 1); return [mix(furLight[0], furDark[0], t), mix(furLight[1], furDark[1], t), mix(furLight[2], furDark[2], t)]; });
// belly
paintBox(250, 520, 620, 900, (x, y) => sdEllipse(x, y, 435, 720, 168, 185), cream);
// body side stripes
for (const [ax, ay, bx, by] of [[205, 560, 268, 585], [200, 630, 262, 648], [668, 560, 606, 585], [672, 630, 610, 648]]) {
  paintBox(Math.min(ax, bx) - 20, Math.min(ay, by) - 20, Math.max(ax, bx) + 20, Math.max(ay, by) + 20,
    (x, y) => sdCapsule(x, y, ax, ay, bx, by, 13), stripe, 0.8,
    (x, y) => sdEllipse(x, y, 435, 640, 275, 255));
}

// ears (behind head top)
const earL = [[252, 300], [232, 96], [408, 196]];
const earR = [[618, 300], [638, 96], [462, 196]];
paintBox(200, 70, 450, 330, (x, y) => sdPoly(x, y, earL), fur);
paintBox(430, 70, 670, 330, (x, y) => sdPoly(x, y, earR), fur);
paintBox(240, 120, 420, 300, (x, y) => sdPoly(x, y, [[282, 272], [272, 150], [382, 212]]), pink);
paintBox(450, 120, 630, 300, (x, y) => sdPoly(x, y, [[588, 272], [598, 150], [488, 212]]), pink);
// ear tufts
for (const [ax, ay, bx, by] of [[238, 104, 208, 70], [632, 104, 662, 70]]) {
  paintBox(Math.min(ax, bx) - 12, Math.min(ay, by) - 12, Math.max(ax, bx) + 12, Math.max(ay, by) + 12,
    (x, y) => sdCapsule(x, y, ax, ay, bx, by, 6), furDark);
}

// head: huge circle, slight tilt feel via cheek placement
paintBox(170, 110, 700, 640, (x, y) => sdEllipse(x, y, 435, 375, 252, 238),
  (x, y) => { const t = clamp((y - 140) / 470, 0, 1); return [mix(255, 240, t), mix(180, 138, t), mix(96, 52, t)]; });
// cheek fluff bumps
paintBox(150, 380, 330, 620, (x, y) => sdCircle(x, y, 238, 500, 78), fur);
paintBox(540, 380, 720, 620, (x, y) => sdCircle(x, y, 632, 500, 78), fur);
// forehead stripes
for (const [ax, ay, bx, by] of [[435, 150, 435, 216], [368, 162, 382, 224], [502, 162, 488, 224]]) {
  paintBox(ax - 24, ay - 24, bx + 24, by + 24, (x, y) => sdCapsule(x, y, ax, ay, bx, by, 12), stripe, 0.85,
    (x, y) => sdEllipse(x, y, 435, 375, 252, 238));
}
// cheek stripes
for (const [ax, ay, bx, by] of [[212, 428, 282, 442], [222, 478, 288, 482], [658, 428, 588, 442], [648, 478, 582, 482]]) {
  paintBox(Math.min(ax, bx) - 20, Math.min(ay, by) - 20, Math.max(ax, bx) + 20, Math.max(ay, by) + 20,
    (x, y) => sdCapsule(x, y, ax, ay, bx, by, 10), stripe, 0.75,
    (x, y) => sdEllipse(x, y, 435, 375, 252, 238));
}

// muzzle
paintBox(300, 430, 575, 640, (x, y) => Math.min(
  sdEllipse(x, y, 378, 522, 86, 66), sdEllipse(x, y, 492, 522, 86, 66)), cream);
// blush
paintBox(220, 450, 360, 550, (x, y) => sdEllipse(x, y, 288, 498, 52, 30), pink, 0.45);
paintBox(510, 450, 650, 550, (x, y) => sdEllipse(x, y, 582, 498, 52, 30), pink, 0.45);
// nose
paintBox(390, 462, 480, 525, (x, y) => sdPoly(x, y, [[398, 478], [472, 478], [435, 516]]), pinkDark);
paintBox(408, 468, 452, 492, (x, y) => sdEllipse(x, y, 428, 480, 16, 7), hex("#ffb3c6"), 0.9);
// mouth: tiny "o" of fake surprise + w curve
paintBox(418, 518, 452, 560, (x, y) => sdEllipse(x, y, 435, 540, 15, 18), hex("#7a3b2e"));
paintBox(424, 530, 446, 554, (x, y) => sdEllipse(x, y, 435, 546, 8, 9), pink);

// raised eyebrows: pure innocence
for (const [ax, ay, bx, by] of [[292, 272, 368, 248], [578, 272, 502, 248]]) {
  paintBox(Math.min(ax, bx) - 18, Math.min(ay, by) - 18, Math.max(ax, bx) + 18, Math.max(ay, by) + 18,
    (x, y) => sdCapsule(x, y, ax, ay, bx, by, 9), stripe);
}
// WIDE innocent eyes, locked on the viewer
for (const ex of [338, 532]) {
  paintBox(ex - 78, 288, ex + 78, 448, (x, y) => sdEllipse(x, y, ex, 368, 66, 76), hex("#ffffff"));
  paintBox(ex - 60, 300, ex + 60, 440, (x, y) => sdEllipse(x, y, ex, 374, 48, 60),
    (x, y) => { const t = clamp((y - 314) / 120, 0, 1); return [mix(46, 18, t), mix(160, 96, t), mix(92, 58, t)]; });
  paintBox(ex - 34, 322, ex + 34, 430, (x, y) => sdEllipse(x, y, ex, 378, 27, 40), hex("#14181f"));
  paintBox(ex - 30, 318, ex + 6, 362, (x, y) => sdCircle(x, y, ex - 13, 340, 15), hex("#ffffff"));
  paintBox(ex + 8, 388, ex + 34, 414, (x, y) => sdCircle(x, y, ex + 21, 401, 8), hex("#ffffff"), 0.95);
  // upper lid line
  paintBox(ex - 80, 282, ex + 80, 360, (x, y) => Math.max(
    sdRing(x, y, ex, 368, 66, 76, 5), -(y - 368)), hex("#8a4d16"));
}
// whiskers
for (const [ax, ay, bx, by] of [
  [330, 500, 168, 466], [328, 528, 172, 534], [336, 552, 196, 596],
  [540, 500, 702, 466], [542, 528, 698, 534], [534, 552, 674, 596]]) {
  paintBox(Math.min(ax, bx) - 10, Math.min(ay, by) - 10, Math.max(ax, bx) + 10, Math.max(ay, by) + 10,
    (x, y) => sdCapsule(x, y, ax, ay, bx, by, 4), hex("#fff6e8"), 0.9);
}

// tilted halo of innocence above the ears (true ellipse-ring distance,
// so the ends taper instead of squaring off)
function haloDist(x, y, thick) {
  const dx = x - 435, dy = y - 52;
  const rx = dx * Math.cos(-0.14) - dy * Math.sin(-0.14);
  const ry = dx * Math.sin(-0.14) + dy * Math.cos(-0.14);
  return Math.abs((Math.hypot(rx / 122, ry / 30) - 1) * 30) - thick;
}
paintBox(290, 0, 590, 115, (x, y) => haloDist(x, y, 8), hex("#ffd94d"), 0.95);
paintBox(290, 0, 590, 115, (x, y) => haloDist(x, y, 3), hex("#fff3b0"));

// raised "wasn't me!" paw beside the face (viewer left) — slimmer arm,
// angled, so it reads as a gesture and not a second leg
paintBox(90, 430, 340, 780, (x, y) => sdCapsule(x, y, 292, 752, 198, 566, 43), fur);
paintBox(150, 580, 300, 720, (x, y) => sdCapsule(x, y, 238, 664, 272, 622, 11), stripe, 0.8,
  (x, y) => sdCapsule(x, y, 292, 752, 198, 566, 43));
paintBox(70, 400, 300, 620, (x, y) => sdEllipse(x, y, 182, 508, 74, 88), furLight);
// toe beans facing viewer
paintBox(120, 470, 245, 580, (x, y) => sdEllipse(x, y, 182, 530, 34, 28), pink);
for (const [ox, oy] of [[-46, -34], [-16, -48], [16, -48], [46, -34]]) {
  paintBox(182 + ox - 20, 508 + oy - 24, 182 + ox + 20, 508 + oy + 24,
    (x, y) => sdEllipse(x, y, 182 + ox, 508 + oy, 15, 19), pink);
}

// ================= KEYBOARD (foreground) =================
// shadow on desk
paintBox(40, 760, 990, 1010, (x, y) => sdEllipse(x, y, 512, 902, 470, 105), hex("#3a2418"), 0.55);
// slab, slight perspective trapezoid
const kbPoly = [[96, 768], [928, 768], [982, 972], [42, 972]];
paintBox(20, 740, 1004, 1000, (x, y) => sdPoly(x, y, kbPoly),
  (x, y) => { const t = clamp((y - 768) / 204, 0, 1); return [mix(58, 34, t), mix(64, 40, t), mix(88, 58, t)]; });
paintBox(20, 740, 1004, 1000, (x, y) => Math.max(sdPoly(x, y, kbPoly), Math.abs(y - 772) - 4), hex("#8fa3c8"), 0.7);

// keys: 4 rows growing toward viewer; glyph marks are abstract bars/dots
const keyFace = hex("#e9edf6"), keyFace2 = hex("#cfd8ec"), keyAccent = hex("#ffb45e");
const rows = [
  { y: 806, h: 30, n: 11, x0: 128, x1: 896 },
  { y: 852, h: 36, n: 11, x0: 112, x1: 912 },
  { y: 904, h: 42, n: 10, x0: 104, x1: 920 },
  { y: 954, h: 34, n: 7, x0: 120, x1: 904 },
];
for (let r = 0; r < rows.length; r++) {
  const row = rows[r];
  const step = (row.x1 - row.x0) / row.n;
  for (let c = 0; c < row.n; c++) {
    let kx = row.x0 + step * (c + 0.5), kw = step / 2 - 6;
    if (r === 3 && c === 3) kw = step * 1.5; // spacebar-ish
    if (r === 3 && (c === 2 || c === 4)) continue;
    const pressed = (r === 1 && c >= 7 && c <= 8) || (r === 2 && c === 7);
    const ky = row.y + (pressed ? 5 : 0);
    const face = pressed ? keyAccent : ((r + c) % 5 === 0 ? keyFace2 : keyFace);
    // key side / shadow
    paintBox(kx - kw - 4, ky - row.h / 2, kx + kw + 4, ky + row.h / 2 + 9,
      (x, y) => sdRoundRect(x, y, kx, ky + 5, kw, row.h / 2, 8), hex("#232a42"));
    paintBox(kx - kw - 4, ky - row.h / 2 - 4, kx + kw + 4, ky + row.h / 2 + 4,
      (x, y) => sdRoundRect(x, y, kx, ky, kw, row.h / 2, 8), face);
    // abstract glyph mark on key top
    if (!(r === 3 && c === 3)) {
      const gw = 7 + rnd() * 12;
      paintBox(kx - 16, ky - 8, kx + 16, ky + 8,
        (x, y) => sdRoundRect(x, y, kx, ky, gw, 4.5, 4), pressed ? hex("#8a4d16") : hex("#5a6a8c"), 0.85);
    }
  }
}

// ================= PLANTED PAW (the evidence) =================
// arm reaching from body down-right onto the keys
paintBox(520, 560, 820, 900, (x, y) => sdCapsule(x, y, 612, 640, 724, 812, 58), fur);
paintBox(560, 600, 800, 880, (x, y) => sdCapsule(x, y, 646, 700, 700, 748, 16), stripe, 0.8,
  (x, y) => sdCapsule(x, y, 612, 640, 724, 812, 58));
// paw flattened on keys, toes splayed pressing down
paintBox(620, 760, 850, 930, (x, y) => sdEllipse(x, y, 736, 848, 98, 66),
  (x, y) => { const t = clamp((y - 782) / 132, 0, 1); return [mix(255, 238, t), mix(178, 132, t), mix(94, 50, t)]; });
for (const [ox, oy, r] of [[-72, 34, 30], [-28, 52, 32], [20, 54, 32], [66, 38, 30]]) {
  paintBox(736 + ox - r - 4, 848 + oy - r - 4, 736 + ox + r + 4, 848 + oy + r + 4,
    (x, y) => sdEllipse(x, y, 736 + ox, 848 + oy, r, r * 0.8), furLight);
  // toe separation line
  paintBox(736 + ox - 6, 848 + oy - 30, 736 + ox + 6, 848 + oy + 16,
    (x, y) => sdCapsule(x, y, 736 + ox, 848 + oy - 24, 736 + ox, 848 + oy + 8, 3.5), stripe, 0.7);
}
// impact starbursts where toes mash the keys — big enough to read
for (const [sx, sy, sr] of [[636, 872, 30], [712, 918, 34], [800, 906, 30], [852, 828, 24]]) {
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI + 0.4;
    paintBox(sx - sr - 10, sy - sr - 10, sx + sr + 10, sy + sr + 10,
      (x, y) => sdCapsule(x, y, sx - Math.cos(a) * sr * 0.4, sy - Math.sin(a) * sr * 0.4,
        sx + Math.cos(a) * sr, sy + Math.sin(a) * sr, 5.5), hex("#ffd94d"), 0.95);
  }
  paintBox(sx - 10, sy - 10, sx + 10, sy + 10, (x, y) => sdCircle(x, y, sx, sy, 6), hex("#fff6d8"));
}
// sweat drop of denial flying off the head (small, clear of the screen text)
paintBox(676, 176, 736, 286, (x, y) => Math.min(
  sdCircle(x, y, 706, 252, 19), sdPoly(x, y, [[690, 244], [722, 244], [706, 196]])), hex("#7fd4f2"));
paintBox(690, 226, 712, 262, (x, y) => sdEllipse(x, y, 699, 244, 6, 10), hex("#e8fbff"), 0.9);
paintBox(150, 210, 230, 330, (x, y) => Math.min(
  sdCircle(x, y, 186, 288, 20), sdPoly(x, y, [[169, 280], [203, 280], [186, 232]])), hex("#7fd4f2"), 0.9);

// vignette
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const d = Math.hypot(x - 512, y - 512) / 724;
    const f = 1 - 0.30 * clamp(d - 0.55, 0, 1) ** 1.5;
    const i = (y * W + x) * 3;
    px[i] *= f; px[i + 1] *= f; px[i + 2] *= f;
  }
}

// ================= PNG ENCODER =================
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 3)] = 0;
  for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 3, o = y * (1 + W * 3) + 1 + x * 3;
    raw[o] = clamp(Math.round(px[i]), 0, 255);
    raw[o + 1] = clamp(Math.round(px[i + 1]), 0, 255);
    raw[o + 2] = clamp(Math.round(px[i + 2]), 0, 255);
  }
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

const outDir = process.env.MAKEFUN_OUTPUT_DIR || dirname(fileURLToPath(import.meta.url));
try { mkdirSync(outDir, { recursive: true }); } catch { /* already exists */ }
const outPath = join(outDir, "entry.png");
try {
  writeFileSync(outPath, png);
  console.log("wrote", outPath, png.length, "bytes");
} catch (err) {
  const fallback = join(dirname(fileURLToPath(import.meta.url)), "entry.png");
  writeFileSync(fallback, png);
  console.log("wrote fallback", fallback, png.length, "bytes");
}
