// Minifolk Meadows — art, part 8: everything that stands on the ground, modelled in depth.
// The buildings, trees, rocks, plants, Wonders and ruins are all drawn by the same designs as before, but instead
// of being cut out as paper stickers each one is now built up into a solid: a height is worked out for every
// point of it (every outlined part is raised and rounded on its own, and the whole thing is rounded at its
// edges), and that surface is then lit from the upper left with highlights, shaded undersides and a dark edge.
// Settings → Look switches between this and the paper cut-outs.
'use strict';

const look3d = () => !(typeof SET !== 'undefined' && SET && SET.look === 'paper');
let RELIEF_SOFT = 0;       // > 0 while something natural (a tree, a rock, a bush) is being made: rounder, softer
let RELIEF_FINE = 0;       // > 0 while something slight (a crop, a sapling) is being made: thin stems and leaves keep their colour

// distance from every point to the nearest zero, in place (two sweeps, straight steps 1, diagonal steps 1.414)
function reliefDist(D, w, h) {
  const B = 1.41421;
  for (let x = 0; x < w; x++) { if (D[x] > 1) D[x] = 1; const j = (h - 1) * w + x; if (D[j] > 1) D[j] = 1; }
  for (let y = 0; y < h; y++) { const i = y * w; if (D[i] > 1) D[i] = 1; if (D[i + w - 1] > 1) D[i + w - 1] = 1; }
  for (let y = 1; y < h; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) {
    let v = D[i]; if (v === 0) continue;
    const a = D[i - 1] + 1, b = D[i - w] + 1, c = D[i - w - 1] + B, e = D[i - w + 1] + B;
    if (a < v) v = a; if (b < v) v = b; if (c < v) v = c; if (e < v) v = e;
    D[i] = v;
  }
  for (let y = h - 2; y >= 0; y--) for (let x = w - 2, i = y * w + w - 2; x > 0; x--, i--) {
    let v = D[i]; if (v === 0) continue;
    const a = D[i + 1] + 1, b = D[i + w] + 1, c = D[i + w + 1] + B, e = D[i + w - 1] + B;
    if (a < v) v = a; if (b < v) v = b; if (c < v) v = c; if (e < v) v = e;
    D[i] = v;
  }
}
const _prof = new Float32Array(257);
for (let i = 0; i <= 256; i++) { const x = i / 256; _prof[i] = Math.sqrt(1 - (1 - x) * (1 - x)); }       // a quarter-round edge
// The three working surfaces are kept and reused: a fresh set for every picture was megabytes of litter a second
// while a farm's crops were growing.
let _rfN = 0, _rfE = null, _rfI = null, _rfH = null;
// turn a flat drawing into a lit solid. S: pixels per world unit. kind: 0 built things, 1 round natural things, 2 slight things.
// The drawing is read from c and the solid written to out (c itself if none is given).
function relief3d(c, S, kind, out) {
  const soft = kind === 1, fine = kind === 2;
  const w = c.width, h = c.height, N = w * h, g = c.getContext('2d');
  if (w < 3 || h < 3) { if (out && out !== c) out.getContext('2d').drawImage(c, 0, 0); return out || c; }
  if (N > _rfN) { _rfN = Math.ceil(N * 1.25); _rfE = new Float32Array(_rfN); _rfI = new Float32Array(_rfN); _rfH = new Float32Array(_rfN); }
  const img = g.getImageData(0, 0, w, h), d = img.data, De = _rfE, Di = _rfI, H = _rfH;
  De.fill(0, 0, N); Di.fill(0, 0, N); H.fill(0, 0, N);
  for (let i = 0, p = 0; i < N; i++, p += 4) {
    if (d[p + 3] < 56) continue;                                         // outside: both stay 0
    De[i] = 1e6;
    const r = d[p], gg = d[p + 1], b = d[p + 2], dr = r - 61, dg = gg - 42, db = b - 31;
    Di[i] = dr * dr + dg * dg + db * db < 1500 || r + gg + b < 100 ? 0 : 1e6;      // the ink lines between parts become grooves
  }
  reliefDist(De, w, h); reliefDist(Di, w, h);
  const RE = (fine ? 2.4 : soft ? 7 : 4.6) * S, RI = (fine ? 1.7 : soft ? 3.6 : 2.8) * S, R0 = 18 * S, kE = (fine ? 0.7 : soft ? 0.6 : 0.36) * RE, kI = 0.8 * RI, k0 = soft ? 0.3 * R0 : 0;
  for (let i = 0; i < N; i++) {
    const e = De[i]; if (e === 0) continue;
    const a = e >= RE ? 1 : _prof[(e / RE * 256) | 0], q = Di[i], b = q >= RI ? 1 : _prof[(q / RI * 256) | 0];
    H[i] = kE * a + kI * b + (k0 ? k0 * (e >= R0 ? 1 : _prof[(e / R0 * 256) | 0]) : 0);
  }
  // light from the upper left, a little towards the viewer
  const lx = -0.46, ly = -0.6, lz = 0.655, hl = Math.hypot(lx, ly, lz + 1), hx = lx / hl, hy = ly / hl, hz = (lz + 1) / hl, rimW = Math.max(1, (fine ? 0.5 : 0.85) * S), rim0 = fine ? 0.8 : 0.58, up = fine ? 0.62 : 0.5, down = fine ? 0.8 : 1.0, gain = fine ? 1.06 : 1;
  for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) {
    const e = De[i]; if (e === 0) continue;
    const gx = (H[i + 1] - H[i - 1]) * 0.5, gy = (H[i + w] - H[i - w]) * 0.5, inv = 1 / Math.sqrt(gx * gx + gy * gy + 1), nx = -gx * inv, ny = -gy * inv;
    const lit = nx * lx + ny * ly + inv * lz - lz;
    let f = (lit >= 0 ? 1 + lit * up : 1 + lit * down) * gain;
    if (e < rimW) f *= rim0 + (1 - rim0) * e / rimW;
    let sp = nx * hx + ny * hy + inv * hz; sp = sp > 0.93 ? (sp - 0.93) * 3.4 : 0; sp *= sp;
    const p = i * 4, add = 255 * (sp + (lit > 0 ? lit * 0.2 : 0));
    let r = d[p] * f + add, gg = d[p + 1] * f + add, b = d[p + 2] * f + add * 0.9;
    d[p] = r > 255 ? 255 : r; d[p + 1] = gg > 255 ? 255 : gg; d[p + 2] = b > 255 ? 255 : b;
  }
  (out || c).getContext('2d').putImageData(img, 0, 0);
  return out || c;
}
// every sprite made from here on is a solid, except interface icons and anything that asks to be left plain
let _scr = null, _scrBusy = false;
const _ms8 = makeSprite;
makeSprite = function (w, h, ax, ay, draw, opt = {}) {
  if (!look3d() || opt.sticker === false || (w === 32 && h === 32 && !ax && !ay)) return _ms8(w, h, ax, ay, draw, opt);
  const S = opt.S || ART.S, pad = 4, c = newCanvas((w + pad * 2) * S, (h + pad * 2) * S);
  // The flat drawing is made on a scratch canvas held in ordinary memory, because its pixels have to be read to be
  // shaded: reading a picture back from the graphics chip stalls a phone for a moment every time. The finished
  // solid is then handed to the sprite's own canvas in one piece.
  const own = _scrBusy, sc = own ? document.createElement('canvas') : (_scr || (_scr = document.createElement('canvas')));
  _scrBusy = true;
  try {
    sc.width = c.width; sc.height = c.height;
    const g = sc.getContext('2d', { willReadFrequently: true });
    g.scale(S, S); g.translate(ax + pad, ay + pad);
    g.lineJoin = 'round'; g.lineCap = 'round';
    draw(g);
    relief3d(sc, S, RELIEF_FINE > 0 ? 2 : RELIEF_SOFT > 0 ? 1 : 0, c);
  } finally { if (!own) _scrBusy = false; else { sc.width = 0; sc.height = 0; } }
  return { c, w: w + pad * 2, h: h + pad * 2, ax: ax + pad, ay: ay + pad };
};
for (const name of ['treeSprite', 'bushSprite', 'orchardSprite']) {
  const f = window[name]; if (typeof f !== 'function') continue;
  window[name] = function () { RELIEF_SOFT++; try { return f.apply(this, arguments); } finally { RELIEF_SOFT--; } };
}
for (const name of ['plantSprite', 'saplingSprite', 'acornSprite', 'hatSprite']) {
  const f = window[name]; if (typeof f !== 'function') continue;
  window[name] = function () { RELIEF_FINE++; try { return f.apply(this, arguments); } finally { RELIEF_FINE--; } };
}
// a soft patch of shade on the soil under each plant of a bed
function plantShadows(s, spots, r) {
  const S = s.c.width / s.w, g = s.c.getContext('2d');
  g.save(); g.globalCompositeOperation = 'destination-over'; g.fillStyle = 'rgba(30,18,8,0.3)';
  for (const [x, y] of spots) { g.beginPath(); g.ellipse((s.ax + x + r * 0.25) * S, (s.ay + y + 0.8) * S, r * S, r * 0.42 * S, 0, 0, Math.PI * 2); g.fill(); }
  g.restore();
}
;(window.__stage = window.__stage || []).push('art8.js loaded');
