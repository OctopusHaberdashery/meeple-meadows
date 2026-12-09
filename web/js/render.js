// Minifolk Meadows — renderer: camera, cached ground + deep-forest chunks, depth-sorted sprites,
// seasons, weather and lighting. Tuned for 10" Android tablets.
'use strict';

const CHUNK = 8;
const FMX = 48, FMT = 110;   // forest-cache margins (canopies overhang their tile)
const R = window.R = {
  ready: false, cv: null, ctx: null, W: 0, H: 0, pr: 1,
  cam: { x: CX * T, y: CY * T, z: 1.1 },
  chunks: {},
  parts: [], amb: [], wx: [], time: 0,
  ghost: null,      // {type, x, y, ok}
  clearMode: false,
  sel: null,        // {kind:'b'|'plot'|'m', id}
  q: { gs: 1, sway: true, lights: true, clouds: true, parts: 1, fireflies: true },
  dayNight: true, vg: null, season: 0,
};

const QUALITY = {
  low:    { gs: 0.7, fs: 0.7, pr: 1,   sway: false, lights: false, clouds: false, parts: 0.35, fireflies: false, art: 1.25, budget: 2 },
  medium: { gs: 1.0, fs: 1.0, pr: 1.5, sway: true,  lights: true,  clouds: false, parts: 0.7,  fireflies: true,  art: 1.6,  budget: 2 },
  high:   { gs: 1.4, fs: 1.25, pr: 2,  sway: true,  lights: true,  clouds: true,  parts: 1,    fireflies: true,  art: 2.0,  budget: 3 },
};

R.init = function (cv) {
  R.cv = cv; R.ctx = cv.getContext('2d', { alpha: false });
  R.resize();
  R.ready = true;
};
R.setQuality = function (name) {
  const q = QUALITY[name] || QUALITY.medium;
  R.q = q;
  ART.S = q.art;
  buildArt();
  R.groundDirtyAll(); sheetWipe(COVER_SHEET);
  R.minifolkSprites = {};
  R.resize();
};
R.resize = function () {
  const dpr = window.devicePixelRatio || 1;
  // R.scale drops below 1 on a device that can't keep up (see watchSpeed in main.js): fewer pixels, same picture
  R.pr = Math.max(0.6, Math.min(dpr, R.q.pr || 1.5) * (R.scale || 1));
  R.W = window.innerWidth; R.H = window.innerHeight;
  R.cv.width = Math.round(R.W * R.pr); R.cv.height = Math.round(R.H * R.pr);
  R.cv.style.width = R.W + 'px'; R.cv.style.height = R.H + 'px';
  // vignette is static: bake it once per size
  const v = R.vg = newCanvas(R.cv.width, R.cv.height), g = v.getContext('2d');
  const gr = g.createRadialGradient(v.width / 2, v.height / 2, Math.min(v.width, v.height) * 0.45, v.width / 2, v.height / 2, Math.max(v.width, v.height) * 0.75);
  gr.addColorStop(0, 'rgba(30,20,10,0)'); gr.addColorStop(1, 'rgba(30,20,10,0.28)');
  g.fillStyle = gr; g.fillRect(0, 0, v.width, v.height);
};
function markStale(cx, cy) { const c = R.chunks[cx + ',' + cy]; if (c) c.stale = true; }
R.groundDirty = function (i) {
  const x = i % MW, y = (i / MW) | 0;
  // blending reaches neighbours; a cleared tile can also turn trees below it into "edge" trees
  const seen = new Set();
  for (let dy = -1; dy <= 3; dy++) for (let dx = -1; dx <= 1; dx++) {
    const k = Math.floor((x + dx) / CHUNK) + ',' + Math.floor((y + dy) / CHUNK);
    if (!seen.has(k)) { seen.add(k); const [a, b] = k.split(','); markStale(+a, +b); }
  }
};
R.groundDirtyAll = function () { R.chunks = {}; };
R.restyleAll = function () { for (const k in R.chunks) R.chunks[k].stale = true; };

R.screenToWorld = function (sx, sy) {
  const z = R.cam.z;
  return { x: (sx - R.W / 2) / z + R.cam.x, y: (sy - R.H / 2) / z + R.cam.y };
};
R.worldToScreen = function (wx, wy) {
  const z = R.cam.z;
  return { x: (wx - R.cam.x) * z + R.W / 2, y: (wy - R.cam.y) * z + R.H / 2 };
};
R.clampCam = function () {
  const c = R.cam;
  c.z = Math.max(0.36, Math.min(3.1, c.z));   // soft limits: FX.cam springs it back inside 0.45 to 2.6
  c.x = Math.max(T * 2, Math.min(MW * T - T * 2, c.x));
  c.y = Math.max(T * 2, Math.min(MH * T - T * 2, c.y));
};

// ---------------------------------------------------------------- tile look helpers
function treeKind(i) {
  const x = i % MW, y = (i / MW) | 0, c = S.cover[i];
  const v = Math.floor(hash2(x, y, S.seed + 5) * 4);
  if (c === COVER.BRUSH) return ['bush', v];
  if (c === COVER.ROCK) return ['rock', v];
  const n = fbm(x * 0.12, y * 0.12, S.seed + 20);
  const fruitOk = hash2(x, y, S.seed + 8) < 0.45;
  const vv = v === 1 && !fruitOk ? (hash2(x, y, S.seed + 9) < 0.5 ? 0 : 2) : v;
  if (n > 0.52) return ['pine', vv];
  if (c === COVER.BIG) return ['bigoak', vv];
  if (hash2(x, y, S.seed + 7) < 0.24) return ['birch', vv];
  return ['oak', vv];
}
function jitter(i, k) { return (hash2(i, k, S.seed + 11) - 0.5); }
const isCov = (x, y) => !inMap(x, y) || S.cover[idx(x, y)] !== COVER.NONE;
// deep trees can never have anything dynamic behind them, so they live in the chunk cache
function isDeep(x, y) {
  for (let dy = 1; dy <= 3; dy++) for (let dx = -1; dx <= 1; dx++) if (!isCov(x + dx, y - dy)) return false;
  return isCov(x - 1, y) && isCov(x + 1, y);
}
function coverPos(i) {
  const [kind, v] = treeKind(i);
  return { kind, v, x: (i % MW) * T + T / 2 + jitter(i, 1) * 8, y: ((i / MW) | 0) * T + T * 0.82 + jitter(i, 2) * 5, big: kind === 'pine' && S.cover[i] === COVER.BIG ? 1.3 : 1 };
}

// ---------------------------------------------------------------- seasonal palettes
const GPAL = [
  { A: '#94d06c', B: '#72b850', C: '#bce47e', F: '#4a7a3a', flowers: ['#ffc8dc', '#ffffff', '#f29ac0', '#f2d23a'], fp: 0.4, tuft: ['#68a84a', '#b8e07a'], litter: ['#f6b8d0', '#fff4f8', '#68b04c'] },
  { A: '#8cc063', B: '#6fae4f', C: '#a6cf6e', F: '#3f6e3a', flowers: ['#ffffff', '#f2d23a', '#e87aa0', '#a87ae8'], fp: 0.22, tuft: ['#5f9a45', '#a8d070'], litter: ['#c8702a', '#8a6a2a', '#d8a040', '#4a7a3a'] },
  { A: '#b6b65c', B: '#8f9842', C: '#d4bc60', F: '#5a5228', flowers: ['#e8902a', '#f2c23a'], fp: 0.08, tuft: ['#9a9a40', '#d8c070'], litter: ['#e8902a', '#d8602a', '#f2b23a', '#b8302a'] },
  { A: '#e8eff4', B: '#cfdce6', C: '#ffffff', F: '#b4c2cc', flowers: [], fp: 0, tuft: ['#a89870', '#c8b890'], litter: ['#ffffff', '#dfe8ef'] },
];
const WATER_PAL = [['#4f9fc4', '#2f6f9a'], ['#4f9fc4', '#2f6f9a'], ['#4a8fb4', '#2a5f88'], ['#a8d4e6', '#7aaed0']];
const SAND = hexRgb('#cdbb86');

function renderGround(cx, cy) {
  const gs = R.q.gs, size = CHUNK * T, sea = R.season, P = GPAL[sea];
  const GA = hexRgb(P.A), GB = hexRgb(P.B), GC = hexRgb(P.C), FO = hexRgb(P.F);
  const WA = hexRgb(WATER_PAL[sea][0]), WD = hexRgb(WATER_PAL[sea][1]);
  const c = newCanvas(size * gs, size * gs), g = c.getContext('2d');
  c.__gln = 1;                    // a ground picture: too big and too many to share a texture (gl.js)
  const step = 4, n = size / step + 2;
  const lo = newCanvas(n, n), lg = lo.getContext('2d'), id = lg.createImageData(n, n);
  const ox = cx * size - step, oy = cy * size - step;
  // per-tile values sampled once, then blended per pixel
  const tw = CHUNK + 4, base = { x: cx * CHUNK - 2, y: cy * CHUNK - 2 };
  const tf = new Float32Array(tw * tw), tw2 = new Float32Array(tw * tw), ts = new Float32Array(tw * tw);
  for (let y = 0; y < tw; y++) for (let x = 0; x < tw; x++) {
    const X = base.x + x, Y = base.y + y, k = y * tw + x;
    if (!inMap(X, Y)) { tf[k] = 1; continue; }
    const i = idx(X, Y), cv = S.cover[i];
    tf[k] = cv && cv !== COVER.WATER ? 1 : 0; tw2[k] = cv === COVER.WATER || S.floor[i] === FLOOR.BRIDGE ? 1 : 0; ts[k] = S.floor[i] && S.floor[i] !== FLOOR.BRIDGE ? 1 : 0;
  }
  const field = (tx, ty, arr) => {
    const fx = tx - 0.5 - base.x, fy = ty - 0.5 - base.y, x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0;
    const s = (x, y) => arr[Math.max(0, Math.min(tw - 1, y)) * tw + Math.max(0, Math.min(tw - 1, x))];
    return (s(x0, y0) * (1 - ax) + s(x0 + 1, y0) * ax) * (1 - ay) + (s(x0, y0 + 1) * (1 - ax) + s(x0 + 1, y0 + 1) * ax) * ay;
  };
  for (let py = 0; py < n; py++) for (let px = 0; px < n; px++) {
    const tx = (ox + px * step + step / 2) / T, ty = (oy + py * step + step / 2) / T;
    const nz = fbm(tx * 0.35, ty * 0.35, S.seed + 30, 3), nz2 = vnoise(tx * 1.7, ty * 1.7, S.seed + 31);
    let r = GA[0] + (GB[0] - GA[0]) * nz, gg = GA[1] + (GB[1] - GA[1]) * nz, b = GA[2] + (GB[2] - GA[2]) * nz;
    const hl = Math.max(0, nz2 - 0.62) * 1.6;
    r += (GC[0] - r) * hl; gg += (GC[1] - gg) * hl; b += (GC[2] - b) * hl;
    if (ty > MH0) { const far = Math.max(0, Math.min(1, (ty - riverY(Math.max(0, Math.min(MW - 1, tx | 0)), S.seed) - 1.5) / 2.5)) * (0.6 + 0.4 * nz2); r += 16 * far; gg += 5 * far; b -= 12 * far; }    // the far bank is a warmer, heathery green
    const fe = Math.min(1, Math.max(0, (field(tx, ty, tf) - 0.15) * 1.4)) * 0.85;
    r += (FO[0] - r) * fe; gg += (FO[1] - gg) * fe; b += (FO[2] - b) * fe;
    const so = field(tx, ty, ts) * 0.14;
    r += (150 - r) * so; gg += (120 - gg) * so; b += (70 - b) * so;
    const w = field(tx, ty, tw2);
    if (w > 0.25) {
      const sh = Math.min(1, (w - 0.25) * 4);
      if (w < 0.42) { const sd = sea === 3 ? [236, 242, 246] : SAND; r += (sd[0] - r) * sh; gg += (sd[1] - gg) * sh; b += (sd[2] - b) * sh; }
      else { const dp = Math.min(1, (w - 0.42) * 2.2); r = WA[0] + (WD[0] - WA[0]) * dp; gg = WA[1] + (WD[1] - WA[1]) * dp; b = WA[2] + (WD[2] - WA[2]) * dp; }
    }
    const grain = (hash2(px + cx * 999, py + cy * 777, 3) - 0.5) * 8;
    const k = (py * n + px) * 4;
    id.data[k] = r + grain; id.data[k + 1] = gg + grain; id.data[k + 2] = b + grain; id.data[k + 3] = 255;
  }
  lg.putImageData(id, 0, 0);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(lo, 1, 1, n - 2, n - 2, 0, 0, c.width, c.height);
  g.scale(gs, gs);
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (let ty = 0; ty < CHUNK; ty++) for (let tx = 0; tx < CHUNK; tx++) {
    const X = cx * CHUNK + tx, Y = cy * CHUNK + ty; if (!inMap(X, Y)) continue;
    const i = idx(X, Y), x0 = tx * T, y0 = ty * T;
    const r = mulberry(i * 31 + S.seed);
    const cov = S.cover[i], fl = S.floor[i];
    if (cov === COVER.WATER) {
      if (sea === 3) { if (r() < 0.4) { g.strokeStyle = rgba('#ffffff', 0.7); g.lineWidth = 0.8; const lx = x0 + r() * T, ly = y0 + r() * T; g.beginPath(); g.moveTo(lx, ly); g.lineTo(lx + 8, ly + 3); g.lineTo(lx + 12, ly - 2); g.stroke(); } continue; }
      if (r() < 0.25) { const lx = x0 + 10 + r() * 28, ly = y0 + 10 + r() * 28; g.beginPath(); g.arc(lx, ly, 5, 0.4, Math.PI * 2 - 0.1); g.lineTo(lx, ly); g.closePath(); g.fillStyle = sea === 2 ? '#8a9a3a' : '#5aa84a'; g.fill(); g.strokeStyle = rgba('#2a5a2a', 0.7); g.lineWidth = 0.6; g.stroke(); if (sea < 2 && r() < 0.4) { for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28; ell(g, lx + 1 + Math.cos(a) * 1.4, ly - 1 + Math.sin(a) * 1.4, 1.2, 1.2, '#ffd0e0'); } ell(g, lx + 1, ly - 1, 0.8, 0.8, '#f2c23a'); } }
      continue;
    }
    if (isRoad(fl)) { drawRoadTile(g, fl, X, Y, x0, y0, r, sea); continue; }
    if (fl === FLOOR.PLOT) { drawPlotTile(g, X, Y, x0, y0, r); continue; }
    if (cov) {
      for (let k = 0; k < 6; k++) ell(g, x0 + r() * T, y0 + r() * T, 2.2, 1.2, rgba(P.litter[k % P.litter.length], 0.55));
      continue;
    }
    const tufts = (sea === 3 ? 1 : 3) + Math.floor(r() * 4);
    for (let k = 0; k < tufts; k++) {
      const gx = x0 + r() * T, gy = y0 + r() * T, col = P.tuft[r() < 0.5 ? 0 : 1];
      g.strokeStyle = rgba(col, 0.8); g.lineWidth = 1;
      for (let b = -1; b <= 1; b++) { g.beginPath(); g.moveTo(gx + b * 1.5, gy); g.quadraticCurveTo(gx + b * 2, gy - 3, gx + b * 3.2, gy - 5 - r() * 2); g.stroke(); }
    }
    const far = Y >= MH0 && Y > riverY(X, S.seed) + 1, fcols = far ? FAR_FLOWERS : P.flowers;
    if (r() < P.fp * (far ? 3.5 : 1)) { const fx = x0 + 6 + r() * 36, fy = y0 + 6 + r() * 36, col = fcols[Math.floor(r() * fcols.length)]; for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28; ell(g, fx + Math.cos(a) * 1.5, fy + Math.sin(a) * 1.5, 1.2, 1.2, col); } ell(g, fx, fy, 0.8, 0.8, '#f2a23a'); }
    if (sea === 2 && r() < 0.5) for (let k = 0; k < 3; k++) ell(g, x0 + r() * T, y0 + r() * T, 2, 1.1, rgba(P.litter[k % 4], 0.7));
    if (r() < 0.12) ell(g, x0 + r() * T, y0 + r() * T, 2.2, 1.5, sea === 3 ? '#c8d0d8' : '#b8b0a2', rgba(INK, 0.4), 0.5);
    if (sea !== 3 && r() < 0.08) { const cx2 = x0 + 10 + r() * 28, cy2 = y0 + 10 + r() * 28; for (let k = 0; k < 3; k++) { const a = k / 3 * 6.28 + 0.5; ell(g, cx2 + Math.cos(a) * 1.8, cy2 + Math.sin(a) * 1.8, 1.7, 1.7, '#4f9a3a'); } }
  }
  return c;
}
const FAR_FLOWERS = ['#c88ad8', '#e2c2f2', '#b070c8', '#f2d23a', '#ffffff'];
// the other kinds of path, and the footbridge
function drawRoadTile(g, fl, X, Y, x0, y0, r, sea) {
  if (fl === FLOOR.PATH) return drawPathTile(g, X, Y, x0, y0, r, sea);
  const isP = (x, y) => inMap(x, y) && isRoad(S.floor[idx(x, y)]);
  if (fl === FLOOR.BRIDGE) {
    const land = (x, y) => inMap(x, y) && (isRoad(S.floor[idx(x, y)]) || S.cover[idx(x, y)] !== COVER.WATER);
    const ns = land(X, Y - 1) || land(X, Y + 1) || !(land(X - 1, Y) || land(X + 1, Y));      // which way it runs
    g.save(); g.translate(x0 + T / 2, y0 + T / 2); if (!ns) g.rotate(Math.PI / 2);
    g.fillStyle = 'rgba(20,40,60,0.22)'; g.fillRect(-T / 2 + 5, -T / 2 - 1, T - 4, T + 2);
    for (let k = 0; k < 6; k++) { const py = -T / 2 + k * 8; g.fillStyle = shade('#b08a58', (r() - 0.5) * 0.22); g.fillRect(-T / 2 + 5, py, T - 10, 8); g.strokeStyle = rgba(INK, 0.55); g.lineWidth = 0.7; g.strokeRect(-T / 2 + 5, py, T - 10, 8); g.fillStyle = rgba('#3d2a1f', 0.6); g.fillRect(-T / 2 + 8, py + 3.2, 1.4, 1.4); g.fillRect(T / 2 - 9.4, py + 3.2, 1.4, 1.4); }
    for (const sx of [-1, 1]) { g.fillStyle = '#7a5a36'; g.fillRect(sx * (T / 2 - 4.5) - 2.5, -T / 2 - 1, 5, T + 2); g.strokeStyle = INK; g.lineWidth = 0.8; g.strokeRect(sx * (T / 2 - 4.5) - 2.5, -T / 2 - 1, 5, T + 2); g.fillStyle = rgba('#fff', 0.18); g.fillRect(sx * (T / 2 - 4.5) - 1.6, -T / 2, 1.3, T); }
    g.restore();
    return;
  }
  const e = 5, L = isP(X - 1, Y) ? 0 : e, Rr = isP(X + 1, Y) ? 0 : e, U = isP(X, Y - 1) ? 0 : e, D = isP(X, Y + 1) ? 0 : e;
  const x = x0 + L - (L ? 0 : 1), y = y0 + U - (U ? 0 : 1), w = T - L - Rr + (L ? 0 : 1) + (Rr ? 0 : 1), h = T - U - D + (U ? 0 : 1) + (D ? 0 : 1);
  g.save(); rrect(g, x, y, w, h, 6); g.clip();
  if (fl === FLOOR.GRAVEL) {
    g.fillStyle = sea === 3 ? '#e2e4e2' : '#d9cfb8'; g.fillRect(x, y, w, h);
    for (let k = 0; k < 46; k++) ell(g, x + r() * w, y + r() * h, 0.9 + r() * 1.3, 0.7 + r() * 0.8, shade('#c9bda0', (r() - 0.5) * 0.5));
  } else if (fl === FLOOR.BRICK) {
    g.fillStyle = '#e2d2bc'; g.fillRect(x, y, w, h);
    for (let by = 0; by < T; by += 6) for (let bx = -12; bx < T; bx += 12) {
      const off = ((by / 6) & 1) * 6, wx = X * T + bx + off, wy = Y * T + by;
      g.fillStyle = shade('#b5573f', (hash2(wx, wy, 5) - 0.5) * 0.3); g.fillRect(x0 + bx + off + 0.6, y0 + by + 0.6, 10.8, 4.8);
    }
  } else {
    for (let k = 0; k < 6; k++) { const py = y0 + k * 8; g.fillStyle = shade('#b9935e', (hash2(X, Y * 8 + k, 9) - 0.5) * 0.24); g.fillRect(x0, py, T, 8); g.strokeStyle = rgba(INK, 0.45); g.lineWidth = 0.7; g.beginPath(); g.moveTo(x0, py); g.lineTo(x0 + T, py); g.stroke(); g.fillStyle = rgba('#3d2a1f', 0.5); g.fillRect(x0 + 6 + (k % 2) * 3, py + 3.2, 1.3, 1.3); g.fillRect(x0 + T - 8 - (k % 2) * 3, py + 3.2, 1.3, 1.3); }
  }
  g.restore();
  rrect(g, x, y, w, h, 6); g.strokeStyle = rgba(INK, fl === FLOOR.GRAVEL ? 0.28 : 0.5); g.lineWidth = 0.8; g.stroke();
}
function drawPathTile(g, X, Y, x0, y0, r, sea) {
  const isP = (x, y) => inMap(x, y) && isRoad(S.floor[idx(x, y)]);
  const e = 6;
  const L = isP(X - 1, Y) ? 0 : e, Rr = isP(X + 1, Y) ? 0 : e, U = isP(X, Y - 1) ? 0 : e, D = isP(X, Y + 1) ? 0 : e;
  rrect(g, x0 + L - (L ? 0 : 1), y0 + U - (U ? 0 : 1), T - L - Rr + (L ? 0 : 1) + (Rr ? 0 : 1), T - U - D + (U ? 0 : 1) + (D ? 0 : 1), 6);
  g.fillStyle = sea === 3 ? '#d8dde0' : '#c9b48a'; g.fill();
  for (let k = 0; k < 9; k++) {
    const sx = x0 + L + 4 + ((k % 3) + r() * 0.4) * (T - L - Rr - 8) / 3, sy = y0 + U + 4 + (Math.floor(k / 3) + r() * 0.4) * (T - U - D - 8) / 3;
    const w = 7 + r() * 5, h = 5 + r() * 4;
    rrect(g, sx, sy, w, h, 2.5); g.fillStyle = shade('#b8b0a2', (r() - 0.5) * 0.3); g.fill(); g.strokeStyle = rgba(INK, 0.45); g.lineWidth = 0.6; g.stroke();
    g.fillStyle = rgba('#ffffff', sea === 3 ? 0.7 : 0.25); g.fillRect(sx + 1.5, sy + 1, w * 0.5, sea === 3 ? 1.8 : 1);
  }
}
// Touching plots merge into one big bed: soil runs straight across shared edges and a plank
// border frames only the outside of the bed, with posts on the corners.
const isPlotTile = (x, y) => inMap(x, y) && S.floor[idx(x, y)] === FLOOR.PLOT;
// the soil area of a plot tile in world units, plus which sides have a border
function soilRect(X, Y) {
  const B = 6, x0 = X * T, y0 = Y * T, L = isPlotTile(X - 1, Y), Rt = isPlotTile(X + 1, Y), U = isPlotTile(X, Y - 1), D = isPlotTile(X, Y + 1);
  return { x: x0 + (L ? 0 : B), y: y0 + (U ? 0 : B), x1: x0 + T - (Rt ? 0 : B), y1: y0 + T - (D ? 0 : B), L, Rt, U, D };
}
function drawPlotTile(g, X, Y, x0, y0, r) {
  const sr = soilRect(X, Y), { L, Rt, U, D } = sr, B = 6;
  const sx0 = sr.x - X * T + x0, sy0 = sr.y - Y * T + y0, sx1 = sr.x1 - X * T + x0, sy1 = sr.y1 - Y * T + y0;
  // dry earth; one pattern per chunk canvas, lined up to the world grid
  if (!g._soil) g._soil = soilPattern(g, false);
  g.fillStyle = g._soil; g.fillRect(sx0, sy0, sx1 - sx0, sy1 - sy0);
  // shadow the soil just inside each border
  g.fillStyle = 'rgba(30,15,5,0.3)';
  if (!U) g.fillRect(sx0, sy0, sx1 - sx0, 3);
  if (!L) g.fillRect(sx0, sy0, 3, sy1 - sy0);
  g.fillStyle = 'rgba(30,15,5,0.12)';
  if (!U) g.fillRect(sx0, sy0 + 3, sx1 - sx0, 3);
  if (!L) g.fillRect(sx0 + 3, sy0, 3, sy1 - sy0);
  // plank borders on outside edges
  const wood = (x, y, w, h, horiz) => {
    g.fillStyle = horiz ? lgrad(g, 0, y, 0, y + h, ['#c8945a', '#a8743e', '#8a5a2e']) : lgrad(g, x, 0, x + w, 0, ['#c8945a', '#a8743e', '#8a5a2e']);
    g.fillRect(x, y, w, h);
    g.strokeStyle = rgba('#4a2e16', 0.7); g.lineWidth = 0.7;
    // plank joints on a fixed world grid so long borders read as continuous boards
    if (horiz) { for (let jx = Math.ceil(x / 24) * 24; jx < x + w; jx += 24) { g.beginPath(); g.moveTo(jx, y); g.lineTo(jx, y + h); g.stroke(); } }
    else { for (let jy = Math.ceil(y / 24) * 24; jy < y + h; jy += 24) { g.beginPath(); g.moveTo(x, jy); g.lineTo(x + w, jy); g.stroke(); } }
    g.strokeStyle = INK; g.lineWidth = 0.9; g.strokeRect(x, y, w, h);
  };
  if (!U) wood(x0, y0, T, B, true);
  if (!D) wood(x0, y0 + T - B, T, B, true);
  if (!L) wood(x0, y0, B, T, false);
  if (!Rt) wood(x0 + T - B, y0, B, T, false);
  // corner posts: outer corners, plus inner corners where a bed turns (L-shapes)
  const post = (x, y) => { rrect(g, x - 1, y - 1, B + 2, B + 2, 1.5); g.fillStyle = '#7a4e28'; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.9; g.stroke(); ell(g, x + B / 2, y + B / 2, 1.1, 1.1, '#c8945a'); };
  if (!U && !L) post(x0, y0);
  if (!U && !Rt) post(x0 + T - B, y0);
  if (!D && !L) post(x0, y0 + T - B);
  if (!D && !Rt) post(x0 + T - B, y0 + T - B);
  if (U && L && !isPlotTile(X - 1, Y - 1)) post(x0, y0);
  if (U && Rt && !isPlotTile(X + 1, Y - 1)) post(x0 + T - B, y0);
  if (D && L && !isPlotTile(X - 1, Y + 1)) post(x0, y0 + T - B);
  if (D && Rt && !isPlotTile(X + 1, Y + 1)) post(x0 + T - B, y0 + T - B);
}
function renderForest(cx, cy) {
  const fs = R.q.fs, size = CHUNK * T;
  let c = null, g = null;
  for (let ty = 0; ty < CHUNK; ty++) for (let tx = 0; tx < CHUNK; tx++) {
    const X = cx * CHUNK + tx, Y = cy * CHUNK + ty; if (!inMap(X, Y)) continue;
    const i = idx(X, Y), cov = S.cover[i];
    if (!cov || cov === COVER.WATER || !isDeep(X, Y)) continue;
    if (!c) { c = newCanvas((size + FMX * 2) * fs, (size + FMT) * fs); c.__gln = 1; g = c.getContext('2d'); g.scale(fs, fs); g.translate(FMX - cx * size, FMT - cy * size); }
    const p = coverPos(i);
    ell(g, p.x + 4, p.y - 2, (p.kind === 'bush' || p.kind === 'rock' ? 20 : 24) * p.big, 8 * p.big, 'rgba(20,40,15,0.28)');
    drawSprite(g, treeSprite(p.kind, p.v, R.season), p.x, p.y, p.big);
  }
  return c;
}
function chunkAt(cx, cy, canRender) {
  const k = cx + ',' + cy;
  let c = R.chunks[k];
  if ((!c || c.stale) && canRender) { c = R.chunks[k] = { g: renderGround(cx, cy), f: renderForest(cx, cy), stale: false }; R._budget--; }
  return c;
}

// ---------------------------------------------------------------- particles & events
function addPart(p) { if (R.parts.length < 400 * R.q.parts + 40) R.parts.push(Object.assign({ life: 0, vx: 0, vy: 0, rot: 0, vr: 0, g: 0 }, p)); }
const tileC = i => ({ x: (i % MW) * T + T / 2, y: ((i / MW) | 0) * T + T / 2 });
R.onEvent = function (e) {
  const pq = R.q.parts;
  switch (e.t) {
    case 'clear': {
      const { x, y } = tileC(e.i);
      const cols = e.kind === COVER.ROCK ? ['#9aa0a6', '#c8c0b0', '#6a9a4a'] : ['#5aa84a', '#3e8a3a', '#a87a4a', '#e8902a'];
      for (let k = 0; k < 26 * pq + 6; k++) addPart({ type: 'chip', x: x + (Math.random() - 0.5) * 20, y: y - 10 - Math.random() * 30, vx: (Math.random() - 0.5) * 140, vy: -60 - Math.random() * 120, g: 320, max: 0.9 + Math.random() * 0.5, col: cols[k % cols.length], size: 2 + Math.random() * 3, vr: (Math.random() - 0.5) * 12 });
      for (let k = 0; k < 6; k++) addPart({ type: 'poof', x: x + (Math.random() - 0.5) * 30, y: y - Math.random() * 20, max: 0.7, size: 10 + Math.random() * 10 });
      AUDIO.sfx(e.kind === COVER.ROCK ? 'rock' : 'chop');
      break;
    }
    case 'build': for (let k = 0; k < 10; k++) addPart({ type: 'poof', x: e.x * T + (Math.random() - 0.5) * 50, y: e.y * T + (Math.random() - 0.5) * 30, max: 0.8, size: 12 + Math.random() * 12 }); AUDIO.sfx('build'); break;
    case 'harvest': {
      const { x, y } = tileC(e.i);
      addPart({ type: 'float', x, y: y - 20, vy: -28, max: 1.2, icon: e.crop, text: '+' + e.n });
      for (let k = 0; k < 8 * pq; k++) addPart({ type: 'chip', x, y: y - 6, vx: (Math.random() - 0.5) * 80, vy: -50 - Math.random() * 60, g: 260, max: 0.6, col: CROP[e.crop].leaf, size: 2, vr: 8 });
      AUDIO.sfx('pop'); break;
    }
    case 'catch': {
      const w = dockWater(BMAP[e.b] || { x: -9, y: -9 }); if (w < 0) break;
      const { x, y } = tileC(w);
      for (let k = 0; k < 10 * pq + 3; k++) addPart({ type: 'drop', x: x + (Math.random() - 0.5) * 14, y: y - 4, vx: (Math.random() - 0.5) * 70, vy: -50 - Math.random() * 50, g: 260, max: 0.6, size: 1.5 });
      addPart({ type: 'float', x: e.m.x, y: e.m.y - 30, vy: -26, max: 1.6, icon: e.fish, text: (e.rec ? '★ ' : '') + (e.cm ? e.cm + 'cm' : '+1') });
      AUDIO.sfx('splash'); break;
    }
    case 'find': {
      const { x, y } = tileC(e.i);
      const icon = e.what === 'coins' ? 'ui_coin' : e.what === 'produce' ? e.id : e.what === 'relic' ? 'ui_relic_' + e.id : e.what === 'lure' ? 'minnow' : e.what === 'hat' ? 'ui_hat_' + e.id : e.what === 'seed' ? e.id : 'ui_star';
      for (let k = 0; k < 14; k++) addPart({ type: 'spark', x: x + (Math.random() - 0.5) * 30, y: y - 10 - Math.random() * 24, max: 1.1, size: 6 });
      addPart({ type: 'float', x: x + 8, y: y - 26, vy: -22, max: 2.2, icon, text: e.n && e.what !== 'lure' ? '+' + fmt(e.n) : '!' });
      AUDIO.sfx('ding'); break;
    }
    case 'fert': { const { x, y } = tileC(e.i); for (let k = 0; k < 7 * pq + 2; k++) addPart({ type: 'chip', x: x + (Math.random() - 0.5) * 24, y: y - 4, vx: (Math.random() - 0.5) * 40, vy: -40 - Math.random() * 30, g: 220, max: 0.6, col: k % 3 ? '#4a3020' : '#7cc24a', size: 1.6 }); break; }
    case 'nibble': { const { x, y } = tileC(e.i); for (let k = 0; k < 8; k++) addPart({ type: 'chip', x: x + (Math.random() - 0.5) * 20, y: y - 4, vx: (Math.random() - 0.5) * 50, vy: -30 - Math.random() * 30, g: 200, max: 0.6, col: CROP[S.plots[e.i] ? S.plots[e.i].crop : 'carrot'].leaf, size: 1.6 }); AUDIO.sfx('pop'); break; }
    case 'stolen': { const { x, y } = tileC(e.i); addPart({ type: 'float', x, y: y - 20, vy: -24, max: 1.4, icon: e.crop, text: '-1' }); break; }
    case 'dropped': addPart({ type: 'float', x: e.x, y: e.y - 14, vy: -20, max: 1.4, icon: e.crop, text: '+1' }); break;
    case 'scare': case 'pounce': for (let k = 0; k < 5; k++) addPart({ type: 'poof', x: e.x + (Math.random() - 0.5) * 16, y: e.y - 4, max: 0.6, size: 7 }); break;
    case 'caught': { const b = BMAP[e.b]; if (b) for (let k = 0; k < 6; k++) addPart({ type: 'spark', x: (b.x + 0.5) * T + (Math.random() - 0.5) * 20, y: (b.y + 1) * T - 60 - Math.random() * 40, max: 0.9, size: 4 }); break; }
    case 'mend': { const { x, y } = tileC(e.i); for (let k = 0; k < 6; k++) addPart({ type: 'spark', x: x + (Math.random() - 0.5) * 24, y: y - 10 - Math.random() * 14, max: 0.8, size: 4 }); break; }
    case 'treegrown': { const b = BMAP[e.b]; if (b) for (let k = 0; k < 10; k++) addPart({ type: 'spark', x: (b.x + 0.5) * T + (Math.random() - 0.5) * 50, y: b.y * T - 30 - Math.random() * 50, max: 1.1, size: 5 }); AUDIO.sfx('ding'); break; }
    case 'spent': { const { x, y } = tileC(e.i); for (let k = 0; k < 6 * pq; k++) addPart({ type: 'chip', x, y, vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 30, g: 200, max: 0.6, col: '#a8884a', size: 2 }); break; }
    case 'plant': { const { x, y } = tileC(e.i); for (let k = 0; k < 5 * pq; k++) addPart({ type: 'chip', x, y, vx: (Math.random() - 0.5) * 50, vy: -30 - Math.random() * 30, g: 200, max: 0.5, col: '#7a5232', size: 1.8 }); break; }
    case 'water': { const { x, y } = tileC(e.i); for (let k = 0; k < 12 * pq + 3; k++) addPart({ type: 'drop', x: x + (Math.random() - 0.5) * 30, y: y - 18 - Math.random() * 6, vx: (Math.random() - 0.5) * 30, vy: 10 + Math.random() * 20, g: 300, max: 0.45, size: 1.4 }); AUDIO.sfx('water'); break; }
    case 'fill': for (let k = 0; k < 8 * pq + 2; k++) addPart({ type: 'drop', x: e.x + (Math.random() - 0.5) * 10, y: e.y - 20, vx: (Math.random() - 0.5) * 60, vy: -60 - Math.random() * 40, g: 300, max: 0.6, size: 1.6 }); AUDIO.sfx('splash'); break;
    case 'ripe': { const { x, y } = tileC(e.i); if (Math.random() < pq) addPart({ type: 'spark', x: x + (Math.random() - 0.5) * 20, y: y - 14, max: 0.8, size: 5 }); break; }
    case 'deposit': AUDIO.sfx('drop'); break;
    case 'crafted': { const b = BMAP[e.b]; if (b) { const d = BUILDINGS[b.type]; for (let k = 0; k < 10; k++) addPart({ type: 'spark', x: (b.x + d.w / 2) * T + (Math.random() - 0.5) * 40, y: b.y * T - Math.random() * 40, max: 1, size: 5 }); } AUDIO.sfx('ding'); break; }
    case 'minifolk': { const m = e.m; for (let k = 0; k < 18; k++) addPart({ type: 'spark', x: m.x + (Math.random() - 0.5) * 40, y: m.y - 10 - Math.random() * 30, max: 1.2, size: 6 }); AUDIO.sfx('minifolk'); break; }
    case 'sold': AUDIO.sfx('coin'); break;
    case 'season': R.season = e.sea; R.restyleAll(); break;
  }
};

// ---------------------------------------------------------------- drawing
function sunInfo() {
  if (!R.dayNight) return { night: 0, dusk: 0 };
  const sun = Math.sin((S.day - 0.25) * Math.PI * 2);
  return { night: Math.min(1, Math.max(0, (0.12 - sun) / 0.5)), dusk: Math.exp(-Math.pow(sun / 0.22, 2)), sun };
}
const ghOpen = b => !!R.sel && ((R.sel.kind === 'b' && R.sel.id === b.id) || (R.sel.kind === 'plot' && S.plots[R.sel.id] && S.plots[R.sel.id].gh === b.id));

R.draw = function (dt) {
  const ctx = R.ctx, cam = R.cam, z = cam.z, pr = R.pr;
  R.time += dt;
  FX.cam(dt);
  const t = R.time;
  if (R.season !== seasonIdx()) { R.season = seasonIdx(); R.restyleAll(); sheetWipe(COVER_SHEET); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = R.season === 3 ? '#6a7a80' : '#284a2a'; ctx.fillRect(0, 0, R.cv.width, R.cv.height);
  const k = z * pr;
  ctx.setTransform(k, 0, 0, k, (R.W / 2 - cam.x * z) * pr, (R.H / 2 - cam.y * z) * pr);
  const vw = R.W / z, vh = R.H / z;
  const x0 = cam.x - vw / 2, y0 = cam.y - vh / 2, x1 = x0 + vw, y1 = y0 + vh;

  // ground + cached deep forest. Missing chunks render a few per frame (smooth season changes).
  R._budget = R.q.budget;
  const size = CHUNK * T, ncx = Math.ceil(MW / CHUNK) - 1, ncy = Math.ceil(MH / CHUNK) - 1;
  const cy0 = Math.max(0, Math.floor(y0 / size)), cy1 = Math.min(ncy, Math.floor((y1 + FMT) / size));
  const cx0 = Math.max(0, Math.floor((x0 - FMX) / size)), cx1 = Math.min(ncx, Math.floor((x1 + FMX) / size));
  const vis = [];
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
    const c = chunkAt(cx, cy, R._budget > 0 || !R.chunks[cx + ',' + cy] && R._budget > -6);
    vis.push([cx, cy, c]);
    if (c) ctx.drawImage(c.g, cx * size, cy * size, size + 0.5, size + 0.5);
    else { ctx.fillStyle = GPAL[R.season].B; ctx.fillRect(cx * size, cy * size, size, size); }
  }

  const tx0 = Math.max(0, Math.floor(x0 / T) - 2), ty0 = Math.max(0, Math.floor(y0 / T) - 1);
  const tx1 = Math.min(MW - 1, Math.ceil(x1 / T) + 2), ty1 = Math.min(MH - 1, Math.ceil(y1 / T) + 3);

  // water shimmer
  if (R.season !== 3) {
    const c = stamp('shimmer', 21, 5, 10.5, 3.5, 3, g => { g.lineCap = 'round'; g.lineWidth = 1.4; g.strokeStyle = '#e8fbff'; g.beginPath(); g.moveTo(-9, 0); g.quadraticCurveTo(0, -2, 9, 0); g.stroke(); });
    for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
      if (S.cover[idx(x, y)] !== COVER.WATER) continue;
      const a = (Math.sin(t * 0.8 + hash2(x, y, 1) * 6) + 1) / 2;
      if (a < 0.03) continue;
      const wx = x * T + 10 + hash2(x, y, 2) * 24, wy = y * T + 12 + hash2(x, y, 3) * 24;
      ctx.globalAlpha = 0.35 * a; stampAt(ctx, c, wx, wy, (6 + a * 3) / 9, 1);
    }
    ctx.globalAlpha = 1;
  }
  // watered soil: dark, glossy earth fades in over the dry texture (and back out as it dries)
  if (!R.wetPat) R.wetPat = soilPattern(ctx, true);
  const WA = R.wetA, fade = Math.min(1, dt * 2.5);
  for (const key in S.plots) {
    const p = S.plots[key], i = +key, X = i % MW, Y = (i / MW) | 0;
    const want = p.gh ? 1 : p.wet ? 0.62 + 0.13 * Math.min(3, +p.wet) : 0;
    const a = WA[key] == null ? want : WA[key] + (want - WA[key]) * fade; WA[key] = a;
    if (a < 0.02 || X * T < x0 - T || X * T > x1 || Y * T < y0 - T || Y * T > y1) continue;
    const sr = soilRect(X, Y);
    ctx.globalAlpha = a; ctx.fillStyle = R.wetPat; ctx.fillRect(sr.x, sr.y, sr.x1 - sr.x, sr.y1 - sr.y);
    ctx.fillStyle = 'rgba(20,10,4,0.3)';
    if (!sr.U) ctx.fillRect(sr.x, sr.y, sr.x1 - sr.x, 3);
    if (!sr.L) ctx.fillRect(sr.x, sr.y, 3, sr.y1 - sr.y);
  }
  ctx.globalAlpha = 1;
  FX.ground(ctx, t, dt, tx0, ty0, tx1, ty1, z);

  if (R.clearMode) drawClearHints(ctx, tx0, ty0, tx1, ty1);
  if (R.paintCrop) drawPaintHints(ctx, x0, y0, x1, y1);
  if (R.sel && R.sel.kind === 'plot') { const px = (R.sel.id % MW) * T, py = ((R.sel.id / MW) | 0) * T; selRing(ctx, px + T / 2, py + T / 2, T * 0.62, T * 0.5); }
  if (R.sel && R.sel.kind === 'b' && BMAP[R.sel.id]) { const b = BMAP[R.sel.id], d = BUILDINGS[b.type]; selRing(ctx, (b.x + d.w / 2) * T, (b.y + d.h / 2) * T, d.w * T * 0.62, d.h * T * 0.5); }

  // deep forest layer
  for (const [cx, cy, c] of vis) if (c && c.f) ctx.drawImage(c.f, cx * size - FMX, cy * size - FMT, size + FMX * 2, size + FMT);

  // dynamic drawables, depth sorted
  const list = [];
  for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
    const i = idx(x, y), c = S.cover[i];
    if (c && c !== COVER.WATER) { if (!isDeep(x, y)) list.push({ y: y * T + T * 0.8, k: 0, i }); }
    else if (S.floor[i] === FLOOR.PLOT) list.push({ y: y * T + T * 0.55, k: 1, i });
  }
  for (const b of S.buildings) {
    const d = BUILDINGS[b.type];
    if ((b.x + d.w) * T < x0 - T || b.x * T > x1 + T || (b.y + d.h) * T < y0 - T || b.y * T > y1 + 160) continue;
    list.push({ y: (b.y + d.h) * T - 2, k: 2, b });
  }
  for (const m of S.minifolks) if (m.x > x0 - T && m.x < x1 + T && m.y > y0 - T && m.y < y1 + T * 2) list.push({ y: m.y + 6, k: 3, m });
  for (const p of PESTS) if (p.x > x0 - T && p.x < x1 + T && p.y > y0 - T && p.y < y1 + T * 2) list.push({ y: p.y + 4, k: 4, p });
  for (const b of S.buildings) { const g = GUARD[b.id]; if (g && g.st !== 'home' && HUNTERS[b.type].kind !== 'owl') list.push({ y: g.y + 4, k: 5, b, g }); }
  FX.collect(list, x0, y0, x1, y1);
  list.sort((a, b) => a.y - b.y);
  FX.shadows(ctx, list);

  const wind = Math.sin(t * 0.6) * 0.5 + Math.sin(t * 1.7) * 0.2;
  const sway = R.q.sway && z > 0.7;
  for (const o of list) {
    if (o.k === 0) drawCover(ctx, o.i, t, wind, sway);
    else if (o.k === 1) drawPlot(ctx, o.i, t, wind, sway);
    else if (o.k === 2) drawBuilding(ctx, o.b, t, dt);
    else if (o.k === 3) drawMinifolk(ctx, o.m, t);
    else if (o.k === 4) drawPest(ctx, o.p, t);
    else if (o.k === 5) drawHunter(ctx, o.b, o.g, t);
    else o.f(ctx, t, dt);
  }

  drawFishingLines(ctx);
  for (const b of S.buildings) { const g = GUARD[b.id]; if (g && g.st !== 'home' && HUNTERS[b.type].kind === 'owl') drawHunter(ctx, b, g, t); }
  drawBees(ctx, t, x0, y0, x1, y1);
  drawParticles(ctx, dt);
  drawAmbient(ctx, dt, x0, y0, x1, y1);
  FX.air(ctx, t, dt, x0, y0, x1, y1);
  for (const b of S.buildings) if (BUILDINGS[b.type].proc || b.type === 'creator') drawStatus(ctx, b, t);
  if (R.ghost) drawGhost(ctx);

  // lighting & weather (screen space)
  const sun = sunInfo();
  if (R.q.clouds) drawClouds(ctx, x0, y0, x1, y1, t, sun);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const raining = S.weather && S.weather.rain > 0;
  if (raining) { ctx.fillStyle = 'rgba(40,60,90,0.16)'; ctx.fillRect(0, 0, R.cv.width, R.cv.height); }
  if (sun.dusk > 0.02) { ctx.fillStyle = `rgba(255,140,70,${0.13 * sun.dusk})`; ctx.fillRect(0, 0, R.cv.width, R.cv.height); FX.duskGlow(ctx, sun); }
  if (sun.night > 0.01) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = mix('#ffffff', '#3a4a8f', sun.night * 0.72);
    ctx.fillRect(0, 0, R.cv.width, R.cv.height);
    ctx.globalCompositeOperation = 'source-over';
    if (R.q.lights) drawLights(ctx, sun.night, t);
  }
  drawWeather(ctx, dt, raining);
  ctx.drawImage(R.vg, 0, 0);
  FX.screen(ctx, dt);
};

function selRing(ctx, x, y, rx, ry) {
  ctx.save();
  ctx.setLineDash([6, 5]); ctx.lineDashOffset = -R.time * 20;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,248,220,0.95)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();
}
// planting mode: dashed outline on every plot, a check on plots already growing the chosen crop
function drawPaintHints(ctx, x0, y0, x1, y1) {
  ctx.save(); ctx.setLineDash([5, 4]); ctx.lineDashOffset = -R.time * 12; ctx.lineWidth = 2;
  for (const key in S.plots) {
    const i = +key, px = (i % MW) * T, py = ((i / MW) | 0) * T;
    if (px < x0 - T || px > x1 || py < y0 - T || py > y1) continue;
    const same = S.plots[key].crop === R.paintCrop;
    rrect(ctx, px + 3, py + 3, T - 6, T - 6, 6); ctx.strokeStyle = same ? 'rgba(160,240,120,0.95)' : 'rgba(255,248,220,0.85)'; ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const key in S.plots) {
    if (S.plots[key].crop !== R.paintCrop) continue;
    const i = +key, px = (i % MW) * T, py = ((i / MW) | 0) * T;
    if (px < x0 - T || px > x1 || py < y0 - T || py > y1) continue;
    ctx.beginPath(); ctx.arc(px + T - 9, py + 9, 6.5, 0, Math.PI * 2); ctx.fillStyle = '#5aa335'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px + T - 12, py + 9); ctx.lineTo(px + T - 9.5, py + 11.5); ctx.lineTo(px + T - 5.5, py + 6.5); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8; ctx.stroke();
  }
  ctx.restore();
}
function drawClearHints(ctx, tx0, ty0, tx1, ty1) {
  ctx.save();
  for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
    const i = idx(x, y); if (!canClear(i)) continue;
    const ok = S.coins >= clearCost(i), px = x * T + T / 2, py = y * T + T / 2;
    ctx.beginPath(); ctx.ellipse(px, py + 6, 20, 13, 0, 0, Math.PI * 2);
    ctx.fillStyle = ok ? 'rgba(255,240,170,0.35)' : 'rgba(200,60,40,0.25)'; ctx.fill();
    ctx.setLineDash([4, 3]); ctx.strokeStyle = ok ? 'rgba(255,250,220,0.9)' : 'rgba(255,180,160,0.7)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();
}
function drawCoverLabels(ctx, tx0, ty0, tx1, ty1) {
  ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
    const i = idx(x, y); if (!canClear(i)) continue;
    const c = clearCost(i), ok = S.coins >= c, px = x * T + T / 2, py = y * T + T * 0.8;
    const s = fmt(c), w = ctx.measureText(s).width + 16;
    rrect(ctx, px - w / 2, py - 8, w, 16, 8); ctx.fillStyle = ok ? 'rgba(255,248,225,0.95)' : 'rgba(80,40,30,0.85)'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke();
    drawSprite(ctx, ART.icons.ui_coin, px - w / 2 + 2, py - 6, 0.38);
    ctx.fillStyle = ok ? '#4a3020' : '#ffd0c0'; ctx.fillText(s, px + 4, py + 0.5);
  }
}
function drawCover(ctx, i, t, wind, sway) {
  const p = coverPos(i), s = treeSprite(p.kind, p.v, R.season), b = p.big;
  // the tree and its shade both come off the season's shared sheet
  let c = s._cv; if (!c || c.gen !== COVER_SHEET.gen) c = s._cv = sheetCell(s.c.width, s.c.height, g => g.drawImage(s.c, 0, 0), COVER_SHEET);
  shadeBlit(ctx, COVER_SHEET, 'rgba(20,40,15,0.28)', p.x + 4, p.y - 2, (p.kind === 'bush' || p.kind === 'rock' ? 20 : 24) * b, 8 * b);
  if (sway && p.kind !== 'rock') {
    const sw = (windAt(p.x, p.y, t) + Math.sin(t * 1.3 + i * 0.7) * 0.25) * (p.kind === 'bush' ? 0.03 : 0.045);
    ctx.save(); ctx.translate(p.x, p.y); ctx.transform(1, 0, sw, 1, 0, 0); ctx.drawImage(c.c, c.x, c.y, c.w, c.h, -s.ax * b, -s.ay * b, s.w * b, s.h * b); ctx.restore();
  } else ctx.drawImage(c.c, c.x, c.y, c.w, c.h, p.x - s.ax * b, p.y - s.ay * b, s.w * b, s.h * b);
}
function drawPlot(ctx, i, t, wind, sway) {
  const p = S.plots[i]; if (!p) return;
  const x = (i % MW) * T + T / 2, y = ((i / MW) | 0) * T + T / 2;
  const live = plotInSeason(p);
  if (p.st === 0) { ctx.globalAlpha = live ? 0.75 : 0.35; drawSprite(ctx, ART.icons[p.crop], x - 8, y - 8, 0.5); ctx.globalAlpha = 1; return; }
  const f = p.t / growTarget(p);
  // a living plant regrowing its next harvest stays full-sized rather than restarting as a seedling
  const stage = plantFrame(p);   // see art6.js: a picture for every moment from seed to harvest
  const s = plantSprite(p.crop, stage);
  if (!live) ctx.globalAlpha = 0.55;
  if (p.dmg) ctx.globalAlpha = 0.6;
  if (sway && live && stage >= 4) {
    const sw = (windAt(x, y, t) * 0.085 + Math.sin(t * 2 + i) * 0.02);
    ctx.save(); ctx.translate(x, y + 18); ctx.transform(1, 0, sw, 1, 0, 0); drawSprite(ctx, s, 0, -18); ctx.restore();
  } else drawSprite(ctx, s, x, y);
  ctx.globalAlpha = 1;
  if (!live) { // dormant until its season comes back
    ctx.beginPath(); ctx.arc(x + 13, y - 13, 7, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,250,235,0.92)'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.fillStyle = '#6a4a32'; ctx.fillRect(x + 10, y - 16.5, 2, 7); ctx.fillRect(x + 14, y - 16.5, 2, 7);
  } else if (p.dmg) {
    // chewed: crumbs on the soil and a little nibbled-leaf sign
    [[-8, 12], [6, 14], [11, 6], [-3, 16]].forEach(([dx, dy]) => ell(ctx, x + dx, y + dy, 1.4, 0.9, '#c8b088'));
    ctx.beginPath(); ctx.arc(x + 13, y - 13, 7, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,240,225,0.95)'; ctx.fill(); ctx.strokeStyle = '#c8602a'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(x + 13, y - 13, 6, 0, Math.PI * 2); ctx.clip();
    leaf(ctx, x + 9, y - 10, -0.8, 8, 3.2, '#5aa335'); ell(ctx, x + 15.5, y - 15.5, 2.4, 2.4, 'rgba(255,240,225,1)'); ell(ctx, x + 13, y - 18, 1.8, 1.8, 'rgba(255,240,225,1)'); ctx.restore();
  } else if (p.st === 2) {
    ctx.globalAlpha = 0.6 * (0.5 + 0.5 * Math.sin(t * 4 + i)); drawSprite(ctx, ART.icons.ui_star, x + 10, y - 26, 0.28); ctx.globalAlpha = 1;
  }
}
function drawBuilding(ctx, b, t, dt) {
  const d = BUILDINGS[b.type];
  const bx = (b.x + d.w / 2) * T, by = (b.y + d.h) * T;
  if (b.type === 'greenhouse') { drawSprite(ctx, greenhouseSprite(ghOpen(b)), bx, by); return; }
  if (b.type === 'dock') drawPier(ctx, b);
  if (BUILDINGS[b.type].tree) { drawOrchardTree(ctx, b, bx, by, t); return; }
  const s = buildingSprite(b.type);
  const working = b.phase === 'work' || (b.type === 'creator' && b.queue.length);
  shadeBlit(ctx, SHEET, 'rgba(20,40,15,0.24)', bx + 3, by - d.h * T * 0.4, d.w * T * 0.5, d.h * T * 0.3);
  drawSprite(ctx, s, bx, by);
  const pq = R.q.parts;
  switch (b.type) {
    case 'mill': {
      const up = b.up || 0, wind = up && millWind(b);
      b._rot = (b._rot || 0) + (working ? 2.6 * (1 + 0.15 * millUp(b, 'sails')) * (wind ? 1.6 : 1) : 0.35) * dt;
      if (up && up.cock) drawVane(ctx, bx, by - 107, wind ? Math.sin(t * 9) * 0.12 : Math.sin(t * 0.7 + b.x * 7 + b.y * 3) * 0.5);
      drawSails(ctx, bx, by - 86, b._rot, 1 + 0.08 * millUp(b, 'sails'));
      break;
    }
    case 'pot':
      flame(ctx, bx, by - 30, t, working ? 1.2 : 0.55);
      if (working) {
        const col = (GOOD[RECIPE[b.recipe].out[0]].icon.c) || '#c8a050';
        ctx.beginPath(); ctx.ellipse(bx, by - 60, 25, 6, 0, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
        for (let k = 0; k < 4; k++) { const ph = (t * 1.5 + k * 0.6) % 1; ell(ctx, bx - 14 + k * 9, by - 60, 2 + ph * 2.5, 1 + ph, rgba(shade(col, 0.4), 1 - ph)); }
        if (Math.random() < 0.08 * pq) addPart({ type: 'steam', x: bx + (Math.random() - 0.5) * 30, y: by - 66, vy: -18, vx: (Math.random() - 0.5) * 6, max: 2, size: 6 });
      }
      break;
    case 'kettle':
      flame(ctx, bx - 8, by - 12, t, working ? 0.8 : 0.3);
      if (Math.random() < 0.03 * pq) addPart({ type: 'smoke', x: bx + 9, y: by - 94, vy: -16, vx: 5, max: 3, size: 6 });
      if (working && Math.random() < 0.08 * pq) addPart({ type: 'steam', x: bx - 10 + (Math.random() - 0.5) * 16, y: by - 74, vy: -16, max: 1.6, size: 5 });
      break;
    case 'oven':
      flame(ctx, bx - 5, by - 12, t, working ? 0.9 : 0.35);
      if (Math.random() < (working ? 0.06 : 0.02) * pq) addPart({ type: 'smoke', x: bx + 12, y: by - 88, vy: -16, vx: 4, max: 3, size: 6 });
      break;
    case 'teahouse':
      if (working && Math.random() < 0.06 * pq) addPart({ type: 'steam', x: bx + (Math.random() - 0.5) * 8, y: by - 112, vy: -14, max: 1.6, size: 4 });
      break;
    case 'still':
      flame(ctx, bx - 18, by - 12, t, working ? 0.8 : 0.25);
      if (working) {
        if (Math.random() < 0.06 * pq) addPart({ type: 'steam', x: bx + 29 + (Math.random() - 0.5) * 16, y: by - 66, vy: -14, max: 1.8, size: 5 });
        const ph = (t * 1.3) % 1; ell(ctx, bx + 46, by - 20 + ph * 6, 1.1, 1.6, rgba('#d8f0ff', 1 - ph));
      }
      break;
    case 'juicer': case 'press':
      if (working) { const ph = (t * 1.6) % 1; ell(ctx, bx + (b.type === 'juicer' ? 22 : -4), by - (b.type === 'juicer' ? 20 : 26) + ph * 6, 1.2, 1.7, rgba(b.type === 'press' ? '#f2d24a' : '#f8a040', 1 - ph)); }
      break;
    case 'loom':
      if (working) { const sx = Math.sin(t * 4) * 18; rrect(ctx, bx + sx - 4, by - 44, 8, 3, 1.5); ctx.fillStyle = '#c8945a'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.6; ctx.stroke(); }
      break;
    case 'barrel': case 'crock': case 'dryer':
      if (working) { const ph = (t * 0.7 + b.id) % 1; ell(ctx, bx + 8, by - (b.type === 'barrel' ? 52 : 62) - ph * 10, 1.8, 1.8, rgba('#fffaf0', 0.8 * (1 - ph))); }
      break;
    case 'coop':
      for (let k = 0; k < 3; k++) {
        const ph = t * 0.32 + k * 2.3 + b.id, hx = bx - 26 + k * 24 + Math.sin(ph) * 9, hy = by - 5 + Math.cos(ph * 0.7) * 3;
        drawHen(ctx, hx, hy, Math.cos(ph) > 0 ? 1 : -1, Math.sin(t * 3 + k * 1.7) > 0.3, k === 1 ? '#c8783a' : '#fbf6ec');
      }
      break;
    case 'barn': {
      const ph = t * 0.12 + b.id;
      drawCow(ctx, bx - 22 + Math.sin(ph) * 8, by - 2, Math.cos(ph) > 0 ? 1 : -1, t + b.id);
      break;
    }
    case 'duckhouse': {
      const w = dockWater(b);
      if (w >= 0) { const c = tileC(w), n = herdOf(b) - 1; for (let k = 0; k < n; k++) { const ph = t * (0.4 - (k > 1 ? 0.04 * (k - 1) : 0)) + (n > 2 ? k * 2.4 : k * 3) + b.id; drawDuck(ctx, c.x + Math.sin(ph) * (k > 1 ? 18 : 14), c.y + 4 + Math.cos(ph * 0.8 + (k > 1 ? k : 0)) * 6 - (k % 3) * 4 + (k > 2 ? 6 : 0), Math.cos(ph) > 0 ? 1 : -1, t + k, true); } }
      const ph = t * 0.5 + b.id; drawDuck(ctx, bx - 16 + Math.sin(ph) * 6, by - 3, Math.cos(ph) > 0 ? 1 : -1, t, false);
      break;
    }
    case 'owlbox': case 'doghouse': case 'cattree': {
      const g = GUARD[b.id];
      if (!g || g.st === 'home') { const h = guardHome(b); drawHunter(ctx, b, g || { x: h.x, y: h.y, st: 'home', face: 1 }, t); }
      break;
    }
    case 'compost':
      if (S.compost && S.compost.mat >= COMPOST_PER && Math.random() < 0.04 * pq) addPart({ type: 'steam', x: bx + (Math.random() - 0.5) * 16, y: by - 38, vy: -10, max: 1.8, size: 4 });
      break;
    case 'fountain':
      for (let k = 0; k < 8; k++) {
        const ph = (t * 0.9 + k / 8) % 1, ang = k / 8 * Math.PI * 2, dx = Math.cos(ang) * 22 * ph, dy = Math.sin(ang) * 8 * ph;
        ell(ctx, bx + dx, by - 68 + dy - Math.sin(ph * Math.PI) * 10 + ph * 34, 1.2, 1.6, rgba('#d8f0ff', 0.9 * (1 - ph * 0.6)));
      }
      for (let k = 0; k < 2; k++) { const ph = (t * 0.5 + k * 0.5) % 1; ctx.beginPath(); ctx.ellipse(bx, by - 30, 10 + ph * 22, 3.6 + ph * 7, 0, 0, Math.PI * 2); ctx.strokeStyle = rgba('#e8fbff', 0.5 * (1 - ph)); ctx.lineWidth = 1; ctx.stroke(); }
      break;
    case 'noticeboard': {
      const n = S.orders ? S.orders.length : 0, ready = n && S.orders.some(canFill);
      if (n) {
        const y = by - 82 + Math.sin(t * 4) * (ready ? 2 : 0);
        ctx.beginPath(); ctx.arc(bx + 14, y, 7.5, 0, Math.PI * 2); ctx.fillStyle = ready ? '#5aa335' : '#e8a02a'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ready ? '✓' : String(n), bx + 14, y + 0.5);
      }
      break;
    }
    case 'creator':
      if (working) {
        const a = 0.5 + 0.5 * Math.sin(t * 5);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const gr = ctx.createRadialGradient(bx, by - 26, 2, bx, by - 26, 34); gr.addColorStop(0, `rgba(255,220,120,${0.55 * a})`); gr.addColorStop(1, 'rgba(255,200,80,0)');
        ctx.fillStyle = gr; ctx.fillRect(bx - 40, by - 70, 80, 80); ctx.restore();
        if (Math.random() < 0.15 * pq) addPart({ type: 'spark', x: bx + 30 + (Math.random() - 0.5) * 8, y: by - 112, vy: -30, max: 1, size: 4 });
      }
      break;
  }
}
// a planted tree grows from a sapling; grown trees show what they're giving (a sap bucket, acorns...)
function drawOrchardTree(ctx, b, bx, by, t) {
  const tr = TREE_OF[b.type], a = Math.min(1, (b.age || 0) / TREE_GROW), sc = 0.28 + 0.72 * (a * a * (3 - 2 * a));
  shadeBlit(ctx, SHEET, 'rgba(20,40,15,0.26)', bx + 3, by - 8, 18 * sc + 4, 6 * sc + 2);
  drawSprite(ctx, orchardSprite(b.type), bx, by - 6, sc);
  if (a < 1) return;
  const ty = by - 12;
  if (tr.prod === 'maplesap' || tr.prod === 'birchsap') {
    ctx.fillStyle = '#7a8288'; ctx.fillRect(bx + 3, ty - 12, 5, 1.6);
    rrect(ctx, bx + 4, ty - 10, 7, 8, 1.5); ctx.fillStyle = '#a8b0b8'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.7; ctx.stroke();
    const ph = (t * 0.8 + b.id) % 1; ell(ctx, bx + 7.4, ty - 10 + ph * 3, 0.8, 1.1, rgba(tr.prod === 'maplesap' ? '#e8b870' : '#e8f4ff', 1 - ph));
  } else if (tr.prod === 'resin') {
    ell(ctx, bx + 3.5, ty - 8, 1.6, 2.4, '#f2a828', INK, 0.4);
  } else if (tr.prod === 'acorns') {
    [[-10, 2], [8, 3], [12, -1]].forEach(([dx, dy]) => { ell(ctx, bx + dx, by - 6 + dy, 1.8, 2.2, '#b07838', INK, 0.4); ell(ctx, bx + dx, by - 7.6 + dy, 2, 1, '#7a5a32'); });
  } else if (tr.prod === 'withies') {
    ctx.save(); ctx.translate(bx + 12, by - 8); ctx.rotate(-0.4); for (let k = 0; k < 4; k++) { ctx.fillStyle = k % 2 ? '#9a7a4a' : '#b8945a'; ctx.fillRect(-7, -k * 1.4, 14, 1.2); } ctx.restore();
  }
}
// fishing line + bobber, drawn after everything so the pier can't hide them;
// the bobber sits just past the end of the pier
function drawFishingLines(ctx) {
  for (const m of S.minifolks) {
    const t = m.task; if (!t || t.type !== 'fish' || m.path.length || !BMAP[t.b]) continue;
    const b = BMAP[t.b], w = dockWater(b); if (w < 0) continue;
    const dx = (w % MW) - b.x, dy = ((w / MW) | 0) - b.y, near = t.bite && t.bite - (t.t || 0) < 0.9;
    const fx = (w % MW) * T + T / 2 + dx * T * 0.75 + (dy ? (m.id % 3 - 1) * 9 : 0);
    const fy = ((w / MW) | 0) * T + T / 2 + dy * T * 0.75 + (dx ? (m.id % 3 - 1) * 9 : 0) + (near ? 2.5 : Math.sin(R.time * 3 + m.id) * 1.2);
    const rx = m.x + m.face * 16, ry = m.y - 28;
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.quadraticCurveTo((rx + fx) / 2, Math.max(ry, fy) + 10, fx, fy);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(fx, fy + 1.5, 4.5 + (near ? 2.5 : 0) + Math.sin(R.time * 2 + m.id) * 0.6, 1.8, 0, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(230,250,255,0.7)'; ctx.lineWidth = 0.9; ctx.stroke();
    ell(ctx, fx, fy - 1, 2.6, 2.6, '#e8463a', INK, 0.7); ctx.fillStyle = '#fbf8f0'; ctx.fillRect(fx - 2.6, fy - 1, 5.2, 1.8);
  }
}
// planks reaching from the dock tile out over its water tile
function drawPier(ctx, b) {
  const w = dockWater(b); if (w < 0) return;
  const wx = (w % MW) * T, wy = ((w / MW) | 0) * T, dx = (w % MW) - b.x, dy = ((w / MW) | 0) - b.y;
  const x = dx ? (dx > 0 ? wx - 4 : wx + T * 0.35) : b.x * T + 6, y = dy ? (dy > 0 ? wy - 10 : wy + T * 0.3) : b.y * T + 10;
  const W = dx ? T * 0.65 : T - 12, H = dy ? T * 0.7 : T - 18;
  ctx.fillStyle = 'rgba(20,40,60,0.25)'; ctx.fillRect(x + 3, y + 5, W, H);
  ctx.fillStyle = '#5a3a22'; [[x + 2, y + H - 2], [x + W - 6, y + H - 2]].forEach(([px, py]) => ctx.fillRect(px, py, 4, 8));
  for (let i = 0; i < (dy ? H : W) / 5; i++) {
    ctx.fillStyle = i % 2 ? '#b07a42' : '#a8703a';
    if (dy) ctx.fillRect(x, y + i * 5, W, 5); else ctx.fillRect(x + i * 5, y, 5, H);
  }
  ctx.strokeStyle = INK; ctx.lineWidth = 0.9; ctx.strokeRect(x, y, W, H);
}
// a weathercock on a windmill's cap: an arrow that swings on its post (sw is how far it has turned away; it is drawn narrower as it turns)
function drawVane(ctx, x, y, sw) {
  const post = stamp('vanepost', 8, 16, 4, 15, 2.5, g => { g.fillStyle = INK; g.fillRect(-1, -14, 2, 15); ell(g, 0, -14, 1.8, 1.8, '#e8c040', INK, 0.7); });
  const arrow = stamp('vane', 30, 18, 15, 12, 2.5, g => {
    g.beginPath(); g.moveTo(-12, 0); g.lineTo(12, 0); stroke(g, INK, 1.6);
    g.beginPath(); g.moveTo(13.5, 0); g.lineTo(8, -3.4); g.lineTo(8, 3.4); g.closePath(); g.fillStyle = '#e8c040'; g.fill(); stroke(g, INK, 0.8);
    g.beginPath(); g.moveTo(-13, -4); g.lineTo(-7, 0); g.lineTo(-13, 4); g.closePath(); g.fillStyle = '#e8c040'; g.fill(); stroke(g, INK, 0.8);
    // the cockerel standing on the arrow
    g.beginPath(); g.moveTo(-5, -1); g.quadraticCurveTo(-8, -6, -6, -10); g.quadraticCurveTo(-3, -6, 0, -5); g.quadraticCurveTo(2, -6, 2, -9); g.lineTo(4.5, -8.2); g.lineTo(3.4, -6.6); g.quadraticCurveTo(4.5, -2, 1, -1); g.closePath(); g.fillStyle = '#e8c040'; g.fill(); stroke(g, INK, 0.8);
    ell(g, 2.6, -10, 1.1, 0.9, '#d8452a');
  });
  stampAt(ctx, post, x, y);
  stampAt(ctx, arrow, x, y - 14, Math.max(0.25, Math.cos(sw * 2.6)), 1);
}
function drawSails(ctx, x, y, rot, k = 1) {
  const c = stamp('sails', 104, 104, 52, 52, 2.5, g => {
    for (let k = 0; k < 4; k++) {
      g.save(); g.rotate(k * Math.PI / 2);
      g.fillStyle = '#6a4228'; g.fillRect(-1.6, -50, 3.2, 50);
      g.beginPath(); g.rect(2, -48, 13, 38); g.fillStyle = 'rgba(250,240,215,0.95)'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke();
      g.strokeStyle = 'rgba(106,66,40,0.8)'; g.lineWidth = 0.8;
      for (let yy = -44; yy < -10; yy += 6.5) { g.beginPath(); g.moveTo(2, yy); g.lineTo(15, yy); g.stroke(); }
      g.beginPath(); g.moveTo(8.5, -48); g.lineTo(8.5, -10); g.stroke();
      g.restore();
    }
    ell(g, 0, 0, 4.5, 4.5, '#5a3a22', INK, 1);
  });
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); stampAt(ctx, c, 0, 0, k); ctx.restore();
}
// a flame is three tongues, one inside the next; each is a picture for every lean of its tip (q, in half units)
const FLAME_COL = ['#ff7a1a', '#ffb02a', '#fff2a0'], _flame = [];
function flameCell(k, q) {
  const h = 14 - k * 4, w = 7 - k * 2;
  return _flame[k * 9 + q + 4] = stamp('flame' + k + '_' + q, w * 2 + 5, h + 1, w + 2.5, h + 0.5, 3, g => {
    g.beginPath(); g.moveTo(-w, 0); g.quadraticCurveTo(-w, -h * 0.6, q / 2, -h); g.quadraticCurveTo(w, -h * 0.6, w, 0); g.closePath(); g.fillStyle = FLAME_COL[k]; g.fill();
  });
}
function flame(ctx, x, y, t, s) {
  if (s <= 0) return;
  for (let k = 0; k < 3; k++) {
    const q = Math.round(Math.sin(t * 9 + k) * 4);
    stampAt(ctx, _flame[k * 9 + q + 4] || flameCell(k, q), x, y, s, s * (Math.sin(t * 13 + k * 2) * 0.15 + 0.85));
  }
}
// each Minifolk has its own way of getting about (m.gait): the walk cycle, bounce, lean and lift change with it
function gaitPose(m) {
  const mv = m.moving, B = m.bob, TAU = Math.PI * 2, F = MINIFOLK_RUN_FRAMES;
  const cyc = rate => Math.floor(B * rate / TAU * F) % F;
  const P = { fr: mv ? cyc(11) : -1, bob: mv ? Math.abs(Math.sin(B * 11)) * 3.2 : (m.act > 0 ? Math.abs(Math.sin(B * 14)) * 2 : Math.sin(B * 2) * 0.6),
    tilt: mv ? Math.sin(B * 11) * 0.09 : 0, face: m.face, sx: 1, lift: 0, shadow: 1, sq: mv ? 1 + Math.sin(B * 22) * 0.03 : 1 };
  if (!mv) { if (m.gait === 'float') { P.lift = 6 + Math.sin(B * 2.2) * 1.5; P.shadow = 0.6; } return P; }
  switch (m.gait) {
    case 'moonwalk': P.face = -m.face; P.fr = (F - P.fr) % F; P.tilt *= -0.4; P.bob *= 0.35; break;
    case 'slide': P.fr = -1; P.bob = 0; P.sq = 1; P.tilt = 0.16 * m.face; break;
    case 'waddle': P.fr = cyc(6); P.tilt = Math.sin(B * 6) * 0.3; P.bob = Math.abs(Math.sin(B * 6)) * 1.4; break;
    case 'skip': P.bob = Math.abs(Math.sin(B * 7)) * 8; P.fr = P.bob > 3 ? 1 : cyc(7); P.tilt = Math.sin(B * 7) * 0.06; break;
    case 'float': P.fr = -1; P.bob = 0; P.sq = 1; P.lift = 7 + Math.sin(B * 2.2) * 2; P.tilt = 0.06 * m.face; P.shadow = 0.55; break;
    case 'hop': { const h = Math.abs(Math.sin(B * 9)); P.fr = -1; P.bob = h * 6; P.sq = h < 0.2 ? 0.86 : 1.06; P.tilt = 0; break; }
    case 'twirl': { const ph = (B * 0.45) % 1; if (ph < 0.22) { const c = Math.cos(ph / 0.22 * TAU); P.sx = c < 0 ? Math.min(-0.15, c) : Math.max(0.15, c); } break; }
    case 'march': P.fr = cyc(16); P.tilt = 0; P.bob = Math.abs(Math.sin(B * 16)) * 1.8; P.sq = 1; break;
    case 'tiptoe': P.fr = cyc(8); P.lift = 1.6; P.bob = Math.abs(Math.sin(B * 8)) * 1.1; P.tilt = Math.sin(B * 4) * 0.12; break;
  }
  return P;
}
function drawMinifolk(ctx, m, t) {
  const P = gaitPose(m), headless = m.crop !== 'founder' && !!ART.icons[m.crop], key = m.col + P.fr + (headless ? 'h' : '');
  let spr = R.minifolkSprites[key];
  if (!spr) spr = R.minifolkSprites[key] = minifolkSprite(m.col, null, P.fr, headless);
  const bob = P.bob + P.lift;
  ell(ctx, m.x, m.y + 2, (9 - P.bob * 0.5) * P.shadow, 3.5 * P.shadow, 'rgba(20,30,10,' + (0.3 * P.shadow).toFixed(2) + ')');
  if (m.gait === 'slide' && m.moving && Math.random() < 0.06 * R.q.parts) addPart({ type: 'poof', x: m.x - m.face * 8, y: m.y + 1, max: 0.5, size: 4 });
  ctx.save(); ctx.translate(m.x, m.y + 2 - bob); ctx.rotate(P.tilt);
  ctx.scale(P.face * P.sx / P.sq, P.sq);
  drawSprite(ctx, spr, 0, 0);
  // the produce they were made from is their head
  if (headless) drawProduceHead(ctx, m.crop);
  if (m.hat && HAT_DRAW[m.hat]) drawSprite(ctx, hatSprite(m.hat), 0, -17.6 - (headless ? 2 : 0));
  ctx.scale(1 / (P.face * P.sx), 1);
  const fishing = m.task && m.task.type === 'fish' && !m.path.length && BMAP[m.task.b];
  if (fishing) {
    ctx.save(); ctx.scale(m.face, 1);
    ctx.beginPath(); ctx.moveTo(4, -12); ctx.lineTo(16, -30); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, -12); ctx.lineTo(16, -30); ctx.strokeStyle = '#c8945a'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
  }
  // watering can in hand while on watering duty
  if (m.task && (m.task.type === 'water' || m.task.type === 'fill')) {
    ctx.save(); ctx.translate(9, -10); if (m.task.type === 'water' && m.act > 0) ctx.rotate(0.6);
    drawSprite(ctx, ART.icons.ui_can, -6, -6, 0.4); ctx.restore();
  }
  ctx.restore();
  if (m.hand.length) {
    const n = Math.min(m.hand.length, 4), top = m.hat ? 46 : 42;
    for (let k = 0; k < n; k++) drawSprite(ctx, ART.icons[m.hand[k]], m.x - 9 + (k % 2) * 4, m.y - top - bob - k * 5, 0.42);
    if (m.hand.length > 4) { ctx.font = 'bold 8px sans-serif'; ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeText('×' + m.hand.length, m.x + 10, m.y - top - 4 - bob); ctx.fillText('×' + m.hand.length, m.x + 10, m.y - top - 4 - bob); }
  }
  if (m.emo) drawEmote(ctx, m.x + 10, m.y - 28 - bob, m.emo.k, Math.max(0, Math.min(1, m.emo.t * 2, (2.4 - m.emo.t) * 5)));
  if (R.sel && R.sel.kind === 'm' && R.sel.id === m.id) {
    selRing(ctx, m.x, m.y + 2, 14, 6);
    ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.strokeText(m.name, m.x, m.y - 52 - bob); ctx.fillStyle = '#fffaf0'; ctx.fillText(m.name, m.x, m.y - 52 - bob);
  }
}
// ---------------------------------------------------------------- critters
function drawPest(ctx, p, t) {
  if (p.st === 'carried') return;   // drawn with whatever carries it
  const mv = p.st !== 'eat';
  if (p.kind === 'mouse') drawMouse(ctx, p.x, p.y, p.face, t + p.id, mv, !mv);
  else { drawSquirrel(ctx, p.x, p.y, p.face, t + p.id, mv); if (p.carry && ART.icons[p.carry]) drawSprite(ctx, ART.icons[p.carry], p.x + p.face * 4 - 5, p.y - 14, 0.32); }
}
function drawHunter(ctx, b, g, t) {
  const H = HUNTERS[b.type], st = g.st, out = st !== 'home';
  const prey = st === 'carry' ? pestById(g.prey) : null;
  if (H.kind === 'owl') {
    drawOwl(ctx, g.x, g.y, t + b.id, out, g.face);
    if (prey) drawMouse(ctx, g.x, g.y + 9, g.face, t, false, false);
  } else if (H.kind === 'dog') drawDog(ctx, g.x, g.y, g.face, t + b.id, out ? 'run' : 'lie');
  else { drawCat(ctx, g.x, g.y, g.face, t + b.id, out ? 'run' : 'sit'); if (prey) { ctx.save(); ctx.translate(g.x + g.face * 7, g.y - 5); ctx.scale(0.7, 0.7); drawMouse(ctx, 0, 0, g.face, t, false, false); ctx.restore(); } }
  if (g.bark > 0) drawEmote(ctx, g.x + 6, g.y - (H.kind === 'owl' ? 12 : 14), 'wow', Math.min(1, g.bark * 2));
}
// bees fly out from each hive to nearby flowers (or crops), dab about, and come home with pollen
function drawBees(ctx, t, x0, y0, x1, y1) {
  for (const b of S.buildings) {
    if (b.type !== 'hive') continue;
    const hx = (b.x + 0.5) * T, hy = (b.y + 1) * T - 30;
    if (hx < x0 - T * 6 || hx > x1 + T * 6 || hy < y0 - T * 6 || hy > y1 + T * 6) continue;
    if (!b._beeT || b._beeT < R.time) {
      const fl = [], crops = [];
      for (let y = b.y - 4; y <= b.y + 4; y++) for (let x = b.x - 4; x <= b.x + 4; x++) {
        if (!inMap(x, y)) continue; const i = idx(x, y), p = S.plots[i];
        if (p && p.st >= 1) (CROP[p.crop].flower && p.st === 3 ? fl : crops).push(i);
        const o = OCC[i]; if (o && BMAP[o] && BMAP[o].type === 'flowers') fl.push(i);
      }
      Object.defineProperty(b, '_bees', { value: fl.length ? fl.concat(fl, crops) : crops, writable: true, configurable: true, enumerable: false });
      Object.defineProperty(b, '_beeT', { value: R.time + 4, writable: true, configurable: true, enumerable: false });
    }
    const tg = b._bees, n = 3 + Math.min(6, Math.floor(tg.length / 2));
    for (let k = 0; k < 2; k++) drawBee(ctx, hx + Math.cos(t * 1.9 + k * 3) * 13, hy - 4 + Math.sin(t * 2.7 + k * 2) * 8, t + k);
    if (!tg.length) continue;
    for (let k = 0; k < n; k++) {
      const per = 7 + (k % 3), c = (t + k * 2.3) / per, cyc = Math.floor(c), ph = c - cyc;
      const dst = tileC(tg[Math.floor(hash2(b.id * 31 + k, cyc, 5) * tg.length) % tg.length]), dx = dst.x + (hash2(k, cyc, 6) - 0.5) * 20, dy = dst.y - 8 + (hash2(k, cyc, 7) - 0.5) * 12;
      let x, y, pol = false;
      if (ph < 0.35) { const f = ph / 0.35; x = hx + (dx - hx) * f; y = hy + (dy - hy) * f - Math.sin(f * Math.PI) * 18; }
      else if (ph < 0.62) { const f = (ph - 0.35) / 0.27; x = dx + Math.cos(f * 14 + k) * 4; y = dy + Math.sin(f * 11 + k) * 2.5; pol = f > 0.5; }
      else { const f = (ph - 0.62) / 0.38; x = dx + (hx - dx) * f; y = dy + (hy - dy) * f - Math.sin(f * Math.PI) * 14; pol = true; }
      drawPollenBee(ctx, x + Math.sin(t * 9 + k) * 1.2, y, t + k, pol);
    }
  }
}
// the disc behind a building's icon, with n 32nds of a ring round it (col 1 green, 2 amber), and the other bubbles
const _stCell = [];
function statusCell(col, n) {
  return _stCell[col * 33 + n] = stamp('status' + col + '_' + n, 34, 34, 17, 17, 2.5, g => {
    g.beginPath(); g.arc(0, 0, 14, 0, Math.PI * 2); g.fillStyle = 'rgba(255,250,235,0.95)'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
    if (col && n) { g.beginPath(); g.arc(0, 0, 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * n / 32); g.strokeStyle = col === 1 ? '#5aa335' : '#e8a02a'; g.lineWidth = 3.5; g.stroke(); }
  });
}
const idleCell = () => stamp('stIdle', 22, 22, 11, 11, 3, g => {
  rrect(g, -10, -10, 20, 20, 10); g.fillStyle = '#fffaf0'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke();
  g.fillStyle = '#6a4a2a'; g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Z', 0, 1);
});
const missCell = () => stamp('stMiss', 32, 28, 19, 13.5, 3, g => {
  g.beginPath(); g.moveTo(-8, 7); g.lineTo(-17, 13); g.lineTo(-3, 10); g.closePath(); g.fillStyle = '#fff6f0'; g.fill(); g.strokeStyle = '#c8302a'; g.lineWidth = 1.6; g.stroke();
  rrect(g, -12, -12, 24, 22, 8); g.fillStyle = '#fff6f0'; g.fill(); g.stroke();
});
const bangCell = () => stamp('stBang', 13, 13, 6.5, 6.5, 3, g => {
  g.beginPath(); g.arc(0, 0, 5.5, 0, Math.PI * 2); g.fillStyle = '#e8463a'; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.8; g.stroke();
  g.fillStyle = '#fff'; g.font = 'bold 8px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 0, 0.4);
});
function drawStatus(ctx, b, t) {
  const d = BUILDINGS[b.type];
  const x = (b.x + d.w / 2) * T, top = (b.y + d.h) * T - (d.w === 1 ? 74 : 124) - (b.up && b.up.cock ? 20 : 0);   // clear of a mill's weathercock
  let icon = null, frac = 0, mode = '';
  if (b.type === 'creator') { if (!b.queue.length) return; icon = b.queue[0]; frac = b.t / 20; mode = 'work'; }
  else if (!treeGrown(b)) { icon = TREE_OF[b.type].seed; frac = (b.age || 0) / TREE_GROW; mode = 'work'; }
  else if (!b.recipe) mode = 'idle';
  else {
    const r = RECIPE[b.recipe]; icon = r.out[0];
    if (b.phase === 'work') { frac = b.t / r.t; mode = 'work'; }
    else if (b.phase === 'done') mode = 'done';
    else if (b.phase === 'gather') { mode = 'gather'; let have = 0, need = 0; for (const k in r.in) { need += r.in[k]; have += Math.min(r.in[k], b.got[k] || 0); } frac = have / need; }
    else mode = 'paused';
  }
  const y = top + (mode === 'done' ? Math.sin(t * 5) * 3 : 0);
  if (mode === 'idle') {
    ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t * 3);
    stampAt(ctx, idleCell(), x, y);
    ctx.globalAlpha = 1; return;
  }
  const col = mode === 'work' || mode === 'done' ? 1 : mode === 'gather' ? 2 : 0;
  const n = mode === 'done' ? 32 : col ? Math.max(0, Math.min(32, Math.round(frac * 32) || 0)) : 0;
  stampAt(ctx, _stCell[col * 33 + n] || statusCell(col, n), x, y);
  if (icon) { ctx.globalAlpha = mode === 'gather' || mode === 'paused' ? 0.55 : 1; drawSprite(ctx, ART.icons[icon], x - 10, y - 10, 0.62); ctx.globalAlpha = 1; }
  if (mode === 'gather') {
    const miss = missingOf(b);
    if (miss.length) {
      // a speech bubble with the missing ingredient; it wobbles once the building has been stuck a while
      const stuck = (b.stuckT || 0) > STUCK_AFTER, qx = x + 24, qy = y - 16 + (stuck ? Math.sin(t * 5) * 1.5 : 0);
      stampAt(ctx, missCell(), qx, qy);
      drawSprite(ctx, ART.icons[miss[0]], qx - 9, qy - 10, 0.56);
      stampAt(ctx, bangCell(), qx + 10, qy - 10);
    }
  }
}
function drawGhost(ctx) {
  const gh = R.ghost, d = BUILDINGS[gh.type];
  ctx.fillStyle = gh.ok ? 'rgba(120,230,120,0.35)' : 'rgba(240,80,60,0.35)';
  ctx.strokeStyle = gh.ok ? 'rgba(230,255,230,0.95)' : 'rgba(255,200,190,0.95)';
  ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
  rrect(ctx, gh.x * T + 2, gh.y * T + 2, d.w * T - 4, d.h * T - 4, 6); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
  if (!BUILDINGS[gh.type].pseudo) {
    ctx.globalAlpha = 0.75;
    drawSprite(ctx, gh.type === 'greenhouse' ? greenhouseSprite(false) : buildingSprite(gh.type), (gh.x + d.w / 2) * T, (gh.y + d.h) * T);
    ctx.globalAlpha = 1;
  }
}
function drawParticles(ctx, dt) {
  const ps = R.parts;
  for (let k = ps.length - 1; k >= 0; k--) {
    const p = ps[k];
    p.life += dt; if (p.life >= p.max) { ps[k] = ps[ps.length - 1]; ps.pop(); continue; }
    p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    const f = p.life / p.max;
    switch (p.type) {
      case 'chip': ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = 1 - f * f; ctx.fillStyle = p.col; ctx.fillRect(-p.size, -p.size / 2, p.size * 2, p.size); ctx.restore(); break;
      case 'drop': ctx.globalAlpha = 1 - f; shadeBlit(ctx, SHEET, '#8ad0f8', p.x, p.y, p.size * 0.8, p.size * 1.3); break;
      case 'poof': ctx.globalAlpha = (1 - f) * 0.7; shadeBlit(ctx, SHEET, '#fbf3df', p.x, p.y - f * 10, p.size * (0.6 + f), p.size * (0.5 + f * 0.8)); break;
      case 'spark': {
        ctx.globalAlpha = 1 - f; const s = p.size * (1 - Math.abs(f - 0.3));
        const n = ((p.life * 3 / (Math.PI / 2) * 8) | 0) & 7;      // a four-pointed star looks the same every quarter turn: eight pictures cover the spin
        stampAt(ctx, stamp('spark' + n, 2.2, 2.2, 1.1, 1.1, 24, g => { g.fillStyle = '#fff6b0'; g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 0.3 : 1, a = i / 8 * Math.PI * 2 + n / 8 * Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); }), p.x, p.y, s);
        break;
      }
      case 'float': {
        ctx.globalAlpha = f < 0.7 ? 1 : (1 - f) / 0.3;
        drawSprite(ctx, ART.icons[p.icon], p.x - 2, p.y - 8, 0.5);
        ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.strokeText(p.text, p.x - 2, p.y); ctx.fillStyle = '#fffaf0'; ctx.fillText(p.text, p.x - 2, p.y);
        p.vy *= 0.97; break;
      }
      case 'steam': ctx.globalAlpha = (1 - f) * 0.5; shadeBlit(ctx, SHEET, '#ffffff', p.x + Math.sin(p.life * 3) * 3, p.y, p.size * (0.6 + f), p.size * (0.6 + f)); break;
      case 'smoke': ctx.globalAlpha = (1 - f) * 0.45; shadeBlit(ctx, SHEET, '#c8c0b8', p.x + Math.sin(p.life * 2) * 4, p.y, p.size * (0.6 + f * 1.4), p.size * (0.6 + f * 1.4)); break;
      case 'gleaf': {
        ctx.save(); ctx.translate(p.x, p.y + Math.sin(p.life * 5 + p.size) * 6); ctx.rotate(p.life * 6 + p.size); ctx.globalAlpha = f > 0.8 ? (1 - f) * 5 : Math.min(1, f * 6);
        shadeBlit(ctx, SHEET, p.col, 0, 0, 3.2, 1.6); ctx.restore(); break;
      }
      case 'ring': { ctx.globalAlpha = (1 - f) * 0.9; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * (0.3 + f), p.size * (0.3 + f) * 0.5, 0, 0, Math.PI * 2); ctx.strokeStyle = p.col || '#fff6b0'; ctx.lineWidth = 2.2 * (1 - f) + 0.4; ctx.stroke(); break; }
      case 'text': {
        ctx.globalAlpha = f < 0.7 ? 1 : (1 - f) / 0.3; const s = 1 + Math.sin(Math.min(1, f * 5) * Math.PI) * 0.35;
        ctx.font = 'bold ' + (p.size * s).toFixed(1) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.col || '#ffe48a'; ctx.fillText(p.text, p.x, p.y); p.vy *= 0.96; break;
      }
      case 'leaf': {
        p.vx = Math.sin(p.life * 2.5 + p.size) * 18;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(p.life * 3) * 1.2); ctx.globalAlpha = f > 0.8 ? (1 - f) * 5 : 1;
        ctx.beginPath(); ctx.ellipse(0, 0, 3, 1.6, 0, 0, Math.PI * 2); ctx.fillStyle = p.col; ctx.fill(); ctx.restore(); break;
      }
    }
    ctx.globalAlpha = 1;
  }
}
// butterflies by day, fireflies at night, seasonal falling leaves and petals
const wingCell = (col, side) => stamp('wing' + col + side, 8, 8, 4, 4, 3, g => { g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 0.5; g.beginPath(); g.ellipse(0, 0, 3, 3.2, side * 0.3, 0, Math.PI * 2); g.fill(); g.stroke(); });
function drawAmbient(ctx, dt, x0, y0, x1, y1) {
  const sun = sunInfo(), A = R.amb, sea = R.season;
  const wantB = sea === 3 ? 0 : Math.round(8 * R.q.parts * (1 - sun.night)), wantF = R.q.fireflies && sea === 1 || sea === 0 && R.q.fireflies ? Math.round(30 * sun.night) : 0;
  let nb = 0, nf = 0; for (const a of A) a.k === 'b' ? nb++ : nf++;
  const rx = () => x0 + Math.random() * (x1 - x0), ry = () => y0 + Math.random() * (y1 - y0);
  if (nb < wantB) A.push({ k: 'b', x: rx(), y: ry(), a: Math.random() * 6, col: ['#f2c23a', '#ffffff', '#e87aa0', '#7ab8e8', '#f08a3a'][(Math.random() * 5) | 0], life: 0, max: 20 + Math.random() * 20 });
  if (nf < wantF) A.push({ k: 'f', x: rx(), y: ry(), a: Math.random() * 6, life: 0, max: 8 + Math.random() * 10 });
  if (sea !== 3 && Math.random() < (sea === 2 ? 0.6 : sea === 0 ? 0.35 : 0.12) * R.q.parts * dt * 10) {
    const tx = Math.floor(rx() / T), ty = Math.floor(ry() / T);
    if (inMap(tx, ty) && (S.cover[idx(tx, ty)] === COVER.TREE || S.cover[idx(tx, ty)] === COVER.BIG)) {
      const cols = sea === 0 ? ['#f6b8d0', '#fff4f8', '#f29ac0'] : sea === 2 ? ['#e8902a', '#d8602a', '#f2b23a', '#b8302a'] : ['#7cc25a', '#5aa84a'];
      addPart({ type: 'leaf', x: tx * T + T / 2 + (Math.random() - 0.5) * 30, y: ty * T - 30, vy: 14, max: 3.5, col: cols[(Math.random() * cols.length) | 0], size: Math.random() * 6 });
    }
  }
  for (let k = A.length - 1; k >= 0; k--) {
    const a = A[k]; a.life += dt;
    if (a.life > a.max || (a.k === 'b' && (sun.night > 0.6 || sea === 3)) || (a.k === 'f' && sun.night < 0.3)) { A.splice(k, 1); continue; }
    a.a += (Math.random() - 0.5) * dt * 4;
    // butterflies scatter when a Minifolk runs past
    if (a.k === 'b') { for (const m of S.minifolks) if (m.moving && Math.abs(m.x - a.x) < 30 && Math.abs(m.y - 14 - a.y) < 30) { a.a = Math.atan2(a.y - (m.y - 14), a.x - m.x); a.flee = 0.7; break; } if (a.flee > 0) a.flee -= dt; }
    const sp = a.k === 'b' ? (a.flee > 0 ? 90 : 26) : 10;
    a.x += Math.cos(a.a) * sp * dt; a.y += Math.sin(a.a) * sp * dt;
    const fade = Math.min(1, a.life, a.max - a.life);
    if (a.k === 'b') {
      const flap = Math.abs(Math.sin(a.life * 16));
      ctx.globalAlpha = fade;
      const sx = (2.6 * flap + 0.4) / 3;
      stampAt(ctx, wingCell(a.col, -1), a.x - 2.4 * flap, a.y - 18, sx, 1); stampAt(ctx, wingCell(a.col, 1), a.x + 2.4 * flap, a.y - 18, sx, 1);
      ctx.fillStyle = INK; ctx.fillRect(a.x - 0.4, a.y - 20, 0.8, 4);
      ctx.globalAlpha = 1;
    } else a.glow = fade * (0.5 + 0.5 * Math.sin(a.life * 4 + a.a));
  }
}
// rain streaks and snowflakes, in screen space
function drawWeather(ctx, dt, raining) {
  const W = R.cv.width, H = R.cv.height, P = R.wx, sc = R.pr;
  const snow = R.season === 3;
  const want = raining ? Math.round(160 * R.q.parts + 30) : snow ? Math.round(90 * R.q.parts + 15) : 0;
  while (P.length < want) P.push({ x: Math.random() * W, y: Math.random() * H, v: 0.6 + Math.random() * 0.6, ph: Math.random() * 6 });
  if (P.length > want) P.length = want;
  if (!P.length) return;
  if (raining) {
    ctx.strokeStyle = 'rgba(200,225,255,0.55)'; ctx.lineWidth = 1.2 * sc; ctx.beginPath();
    for (const p of P) {
      p.y += 900 * p.v * dt * sc; p.x -= 120 * p.v * dt * sc;
      if (p.y > H) { p.y = -20; p.x = Math.random() * (W + 100); }
      ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 4 * sc, p.y - 16 * sc * p.v);
    }
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (const p of P) {
      p.ph += dt; p.y += 40 * p.v * dt * sc; p.x += Math.sin(p.ph) * 14 * dt * sc;
      if (p.y > H) { p.y = -6; p.x = Math.random() * W; }
      ctx.beginPath(); ctx.arc(p.x, p.y, (1 + p.v * 1.4) * sc, 0, Math.PI * 2); ctx.fill();
    }
  }
}
function drawClouds(ctx, x0, y0, x1, y1, t, sun) {
  ctx.save();
  ctx.globalAlpha = 0.22 * (1 - sun.night);
  for (let k = 0; k < 6; k++) {
    const span = MW * T + 800;
    const cx = ((k * 977 + t * 14) % span) - 400, cy = (k * 613) % (MH * T);
    if (cx < x0 - 300 || cx > x1 + 300 || cy < y0 - 300 || cy > y1 + 300) continue;
    for (let j = 0; j < 5; j++) {
      const px = cx + j * 60 - 120, py = cy + Math.sin(j * 2 + k) * 30, g = ctx.createRadialGradient(px, py, 0, px, py, 120);
      g.addColorStop(0, 'rgba(20,35,50,0.5)'); g.addColorStop(1, 'rgba(20,35,50,0)');
      ctx.fillStyle = g; ctx.fillRect(px - 120, py - 120, 240, 240);
    }
  }
  ctx.restore();
}
// a soft round glow of one colour, painted once and stretched to each lamp, fire and firefly
const glowCell = col => stamp('glow' + col, 2, 2, 1, 1, 64, g => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, rgba(col, 1)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); });
function drawLights(ctx, night, t) {
  ctx.globalCompositeOperation = 'lighter';
  const L = (wx, wy, r, col, a) => {
    const p = R.worldToScreen(wx, wy), rr = r * R.cam.z * R.pr, px = p.x * R.pr, py = p.y * R.pr;
    if (px < -rr || py < -rr || px > R.cv.width + rr || py > R.cv.height + rr) return;
    ctx.globalAlpha = Math.max(0, Math.min(1, a * night)); stampAt(ctx, glowCell(col), px, py, rr);
  };
  for (const b of S.buildings) {
    const d = BUILDINGS[b.type], bx = (b.x + d.w / 2) * T, by = (b.y + d.h) * T;
    const fl = 0.9 + Math.sin(t * 9 + b.id) * 0.1;
    switch (b.type) {
      case 'lantern': L(bx + 8, by - 41, 90, '#ffc860', 0.55 * fl * lanternOn(b, night) / Math.max(0.05, night)); break;
      case 'storehouse': L(bx, by - 60, 60, '#ffc860', 0.3); break;
      case 'creator': L(bx, by - 26, 80, '#ffd070', 0.45 * fl); break;
      case 'market': L(bx, by - 40, 70, '#ffb860', 0.3); break;
      case 'pot': L(bx, by - 30, 110, '#ff9a40', (b.phase === 'work' ? 0.6 : 0.35) * fl); break;
      case 'kettle': L(bx - 8, by - 14, 80, '#ff9a40', 0.4 * fl); break;
      case 'oven': L(bx - 5, by - 20, 90, '#ff9a40', 0.45 * fl); break;
      case 'still': L(bx - 18, by - 14, 80, '#ff9a40', 0.4 * fl); break;
      case 'teahouse': L(bx - 40, by - 45, 50, '#ff7a60', 0.4 * fl); L(bx + 40, by - 45, 50, '#ff7a60', 0.4 * fl); break;
      case 'mill': L(bx, by - 56, 50, '#ffc860', 0.3); break;
      case 'greenhouse': L(bx, by - 100, 140, '#c8ffb0', 0.2); break;
    }
  }
  for (const a of R.amb) if (a.k === 'f' && a.glow) L(a.x, a.y - 14, 16, '#d8ff70', a.glow);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
R.drawCoverLabels = drawCoverLabels;
R.minifolkSprites = {};
R.wetA = {};
;(window.__stage = window.__stage || []).push('render.js loaded');
