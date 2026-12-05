// Meeple Meadows — feel, part 5: animals as 3D models, yards with hens and cows in them, the Creator's doormat,
// and the outline of a building waiting to be confirmed.
'use strict';

// ---------------------------------------------------------------- solids for animals
// Like the Meeples, every animal is put together from rounded solids placed in three dimensions (x to its right,
// y the way it faces, z up), turned to its heading and painted back to front.
const C3 = { n: 0, c: 1, s: 0, P: [] };
for (let i = 0; i < 48; i++) C3.P.push({ k: 0, x: 0, y: 0, x1: 0, y1: 0, rx: 0, ry: 0, img: null, d: 0 });
function c3begin(yaw) { C3.n = 0; C3.c = Math.cos(yaw); C3.s = Math.sin(yaw); }
function c3ball(x, y, z, L, W, H, col, bias) {
  const q = C3.P[C3.n++], c = C3.c, s = C3.s;
  q.k = 0; q.x = y * c - x * s; q.d = y * s + x * c; q.y = q.d * RIG_KY - z; q.rx = Math.hypot(L * c, W * s); q.ry = H; q.img = ballSprite(col, 0); q.d += bias || 0;
}
function c3limb(x0, y0, z0, x1, y1, z1, r, col, bias) {
  const q = C3.P[C3.n++], c = C3.c, s = C3.s, d0 = y0 * s + x0 * c, d1 = y1 * s + x1 * c;
  q.k = 1; q.x = y0 * c - x0 * s; q.y = d0 * RIG_KY - z0; q.x1 = y1 * c - x1 * s; q.y1 = d1 * RIG_KY - z1; q.rx = r; q.img = ballSprite(col, 1); q.d = (d0 + d1) / 2 + (bias || 0);
}
function c3paint(ctx) {
  const P = C3.P, n = C3.n;
  for (let i = 1; i < n; i++) { const q = P[i]; let j = i - 1; while (j >= 0 && P[j].d > q.d) { P[j + 1] = P[j]; j--; } P[j + 1] = q; }
  for (let i = 0; i < n; i++) {
    const q = P[i];
    if (q.k === 0) { const rx = q.rx * RIG_B, ry = q.ry * RIG_B; ctx.drawImage(q.img, q.x - rx, q.y - ry, rx * 2, ry * 2); }
    else { const len = Math.hypot(q.x1 - q.x, q.y1 - q.y), r = q.rx * RIG_B; ctx.save(); ctx.translate((q.x + q.x1) / 2, (q.y + q.y1) / 2); ctx.rotate(Math.atan2(q.y1 - q.y, q.x1 - q.x)); ctx.drawImage(q.img, -len / 2 - r, -r, len + r * 2, r * 2); ctx.restore(); }
  }
}
const yawOf = face => face > 0 ? 0.5 : Math.PI - 0.5;
const shadow3 = (ctx, rx, ry) => ell(ctx, 0, 0.6, rx, ry, 'rgba(20,30,10,0.26)');
const DARK = '#2a1c14';

// ---------------------------------------------------------------- the animals
const HEN_COL = [['#fbf6ea', '#e6dcc8'], ['#c8843a', '#a0642a'], ['#ecc98e', '#cfa868'], ['#5a4a42', '#3e322c']];
function hen3d(ctx, x, y, yaw, ph, kind, peck, walk) {
  const C = HEN_COL[kind % HEN_COL.length], st = walk ? Math.sin(ph) : 0, bz = walk ? Math.abs(Math.cos(ph)) * 0.4 : 0, hd = peck || 0;
  ctx.save(); ctx.translate(x, y); shadow3(ctx, 4, 1.3); c3begin(yaw);
  for (const s of [-1, 1]) c3limb(s * 1, 0.2, 2.4, s * 1, 0.2 + s * st * 1.4, 0.4 + (s * st > 0 ? 0.6 : 0), 0.45, '#e8902a');
  c3ball(0, 0, 4.3 + bz, 3.3, 2.6, 2.8, C[0]);
  c3ball(0, -3.1, 5.9 + bz, 1.5, 1.3, 1.9, C[1]);
  for (const s of [-1, 1]) c3ball(s * 2.2, -0.3, 4.6 + bz, 2.1, 0.7, 1.7, C[1], 0.05);
  const hy = 2.7 + hd * 1.7 + st * 0.3, hz = 7.5 + bz - hd * 4.6;
  c3limb(0, 1.6, 5.6 + bz, 0, hy - 0.6, hz - 0.6, 1.2, C[0]);
  c3ball(0, hy, hz, 1.7, 1.6, 1.7, C[0], 0.1);
  c3ball(0, hy - 0.1, hz + 1.7, 0.9, 0.5, 0.8, '#d8362a', 0.12);
  c3ball(0, hy + 1.8, hz - 0.2, 0.9, 0.6, 0.55, '#f2a82a', 0.2);
  c3ball(0, hy + 1.2, hz - 1.3, 0.5, 0.5, 0.6, '#d8362a', 0.15);
  for (const s of [-1, 1]) c3ball(s * 0.95, hy + 0.9, hz + 0.3, 0.35, 0.35, 0.4, DARK, 0.3);
  c3paint(ctx); ctx.restore();
}
const COW_COL = [['#fbf6ee', '#3a2a22'], ['#b9814a', '#8a5a30'], ['#f3ead8', '#a8703a']];
function cow3d(ctx, x, y, yaw, ph, kind, graze, walk) {
  const C = COW_COL[kind % COW_COL.length], w = walk ? 1 : 0, gz = graze || 0;
  ctx.save(); ctx.translate(x, y); shadow3(ctx, 10, 2.6); c3begin(yaw);
  for (const f of [1, -1]) for (const s of [-1, 1]) {
    const p = ph + ((f > 0) === (s > 0) ? 0 : Math.PI), sw = Math.sin(p) * 1.7 * w, up = Math.cos(p) > 0 ? 0.6 * w : 0;
    c3limb(s * 2.6, f * 5.6, 5.6, s * 2.6, f * 5.6 + sw, 1.2 + up, 1.25, C[0]);
    c3ball(s * 2.6, f * 5.6 + sw, 0.9 + up, 1.4, 1.3, 1, DARK, 0.05);
  }
  c3ball(0, 0, 9, 9, 4.6, 4.9, C[0]);
  c3ball(3.4, 2.6, 10.2, 2.8, 1.6, 2.4, C[1], 1.2); c3ball(-3.4, -2.4, 9.6, 3, 1.6, 2.6, C[1], 1.2); c3ball(3.2, -4.6, 8.4, 2.2, 1.5, 2, C[1], 1.2); c3ball(-3.2, 4.2, 10.4, 2, 1.5, 1.8, C[1], 1.2); c3ball(0, -1, 13.2, 3, 2.6, 1, C[1], 3);
  c3ball(0, -4.4, 4.6, 1.8, 1.8, 1.5, '#f2b0b0');
  c3limb(0, -8.6, 11, 0, -10.2, 5.4 + Math.sin(ph * 0.5) * 0.6, 0.55, C[0]); c3ball(0, -10.3, 4.8, 0.9, 0.9, 1.1, C[1]);
  const hy = 10.4 + gz * 1.4, hz = 11 - gz * 6.8;
  c3limb(0, 7.2, 10.2, 0, hy - 1.4, hz + 0.2, 2.3, C[0]);
  c3ball(0, hy, hz, 3.2, 2.6, 2.8, C[0], 0.2);
  c3ball(0, hy + 2.7, hz - 1, 1.8, 1.9, 1.6, '#f2b8b0', 0.4);
  for (const s of [-1, 1]) { c3ball(s * 3, hy - 0.6, hz + 1.3, 0.8, 1.5, 0.9, C[1], 0.25); c3ball(s * 1.6, hy - 0.2, hz + 2.9, 0.5, 0.5, 0.9, '#f4ecd0', 0.3); c3ball(s * 1.5, hy + 1.8, hz + 0.7, 0.42, 0.42, 0.5, DARK, 0.5); }
  c3paint(ctx); ctx.restore();
}
function dog3d(ctx, x, y, yaw, t, mode) {
  const run = mode === 'run', lie = mode === 'lie', ph = t * 22, bz = lie ? -2.6 : run ? Math.abs(Math.sin(ph)) * 0.8 : 0, wag = Math.sin(t * (run ? 20 : 9)) * 1.6;
  const B = '#c8915a', E = '#8a5a30';
  ctx.save(); ctx.translate(x, y); shadow3(ctx, 8, 1.9); c3begin(yaw);
  for (const f of [1, -1]) for (const s of [-1, 1]) {
    if (lie) { c3limb(s * 1.9, f * 3.6, 1.6, s * 1.9, f * 3.6 + (f > 0 ? 3.4 : -2.6), 0.7, 1.05, B); continue; }
    const p = ph + (f > 0 ? 0 : Math.PI * 0.9), sw = run ? Math.sin(p) * 2.6 : 0;
    c3limb(s * 1.9, f * 3.8, 4.4 + bz, s * 1.9, f * 3.8 + sw, 0.7 + (run && Math.cos(p) > 0 ? 1 : 0), 1.05, B);
  }
  c3ball(0, 0, 5.2 + bz, 6, 3, 3.1, B);
  c3limb(0, -5.6, 6.2 + bz, wag, -7.6, 9.4 + bz, 0.8, E);
  const hy = 6.6, hz = (lie ? 4.4 : 8) + bz * 0.4;
  c3ball(0, hy, hz, 2.8, 2.6, 2.6, B, 0.2);
  c3ball(0, hy + 2.7, hz - 0.7, 1.7, 1.4, 1.3, '#e8c8a0', 0.4); c3ball(0, hy + 4.1, hz - 0.4, 0.7, 0.7, 0.6, DARK, 0.6);
  for (const s of [-1, 1]) { c3ball(s * 2.4, hy - 0.5, hz + 0.6, 1, 1.4, 1.8, E, 0.25); c3ball(s * 1.3, hy + 2, hz + 0.9, 0.4, 0.4, 0.45, DARK, 0.5); }
  c3paint(ctx); ctx.restore();
}
function cat3d(ctx, x, y, yaw, t, mode) {
  const run = mode === 'run', sit = mode === 'sit', ph = t * 24, bz = run ? Math.abs(Math.sin(ph)) * 0.7 : 0;
  const B = '#8e8a94', E = '#6a6670';
  ctx.save(); ctx.translate(x, y); shadow3(ctx, 6.2, 1.5); c3begin(yaw);
  if (sit) {
    for (const s of [-1, 1]) c3limb(s * 1.2, 1.8, 4, s * 1.2, 2.2, 0.6, 0.85, B);
    c3ball(0, -0.6, 3.6, 3, 2.6, 3.4, B);
    c3limb(0, -2.6, 1.4, 2.6 + Math.sin(t * 2) * 0.8, -3.4, 1, 0.8, E);
  } else {
    for (const f of [1, -1]) for (const s of [-1, 1]) { const p = ph + (f > 0 ? 0 : Math.PI * 0.9), sw = run ? Math.sin(p) * 2.3 : 0; c3limb(s * 1.5, f * 3, 3.8 + bz, s * 1.5, f * 3 + sw, 0.6 + (run && Math.cos(p) > 0 ? 0.9 : 0), 0.85, B); }
    c3ball(0, 0, 4.4 + bz, 5, 2.4, 2.6, B);
    c3limb(0, -4.6, 5 + bz, 0, -6.6, 9 + bz + Math.sin(t * 5) * 0.6, 0.75, E);
  }
  const hy = sit ? 1.6 : 5.2, hz = (sit ? 8.2 : 6.6) + bz * 0.5;
  c3ball(0, hy, hz, 2.4, 2.4, 2.2, B, 0.2);
  c3ball(0, hy + 2, hz - 0.5, 0.9, 1, 0.7, '#f4ecec', 0.4); c3ball(0, hy + 2.7, hz - 0.2, 0.4, 0.4, 0.35, '#e89aa0', 0.6);
  for (const s of [-1, 1]) { c3ball(s * 1.5, hy - 0.2, hz + 2.1, 0.8, 0.8, 1.1, E, 0.25); c3ball(s * 1.1, hy + 1.8, hz + 0.5, 0.36, 0.36, 0.42, '#d8e86a', 0.5); }
  c3paint(ctx); ctx.restore();
}
function mouse3d(ctx, x, y, yaw, t, moving, eating) {
  const ph = t * 30, st = moving ? Math.sin(ph) : 0, nib = eating ? Math.abs(Math.sin(t * 12)) * 0.6 : 0, B = '#a8988a';
  ctx.save(); ctx.translate(x, y); shadow3(ctx, 4.4, 1.2); c3begin(yaw);
  for (const f of [1, -1]) for (const s of [-1, 1]) c3ball(s * 1.3, f * 1.6 + st * f * 0.6, 0.6, 0.7, 0.6, 0.6, '#e8b8b0');
  c3ball(0, eating ? -0.6 : 0, eating ? 2.6 : 2, eating ? 2.2 : 3, 1.9, eating ? 2.5 : 1.9, B);
  c3limb(0, -2.6, 1.4, Math.sin(t * 6) * 1.2, -6.4, 1.2, 0.35, '#e8b8b0');
  const hy = eating ? 1.6 : 2.9, hz = (eating ? 4.4 : 2.5) - nib;
  c3ball(0, hy, hz, 1.6, 1.5, 1.5, B, 0.2); c3ball(0, hy + 1.6, hz - 0.3, 0.5, 0.5, 0.45, '#e89aa0', 0.5);
  for (const s of [-1, 1]) { c3ball(s * 1.3, hy - 0.5, hz + 1.3, 0.5, 1, 1.05, '#e8b8b0', 0.25); c3ball(s * 0.8, hy + 0.9, hz + 0.4, 0.3, 0.3, 0.34, DARK, 0.5); }
  c3paint(ctx); ctx.restore();
}
function squirrel3d(ctx, x, y, yaw, t, moving) {
  const hop = moving ? Math.abs(Math.sin(t * 14)) * 2.4 : 0, fl = Math.sin(t * 5) * 0.5, B = '#b8683a', T2 = '#d08a50';
  ctx.save(); ctx.translate(x, y); shadow3(ctx, 5, 1.4); c3begin(yaw);
  for (const f of [1, -1]) for (const s of [-1, 1]) c3ball(s * 1.4, f * 1.8, 0.7 + hop * 0.5, 0.8, 0.7, 0.7, '#8a4a28');
  c3ball(0, 0, 3 + hop, 3.2, 2.2, 2.6, B); c3ball(0, 1, 2.6 + hop, 1.8, 1.5, 1.7, '#f0dcc0', 0.6);
  c3ball(0, -3.2, 4 + hop, 2, 2, 2.2, T2); c3ball(0, -4.4 + fl * 0.4, 6.6 + hop, 2.2, 2.2, 2.4, T2); c3ball(0, -3.4 + fl, 9 + hop, 2, 2, 2.1, T2);
  const hy = 3, hz = 5.4 + hop;
  c3ball(0, hy, hz, 1.9, 1.8, 1.8, B, 0.2); c3ball(0, hy + 1.8, hz - 0.3, 0.5, 0.5, 0.45, DARK, 0.5);
  for (const s of [-1, 1]) { c3ball(s * 1.2, hy - 0.4, hz + 1.7, 0.6, 0.6, 1, B, 0.25); c3ball(s * 0.9, hy + 1.1, hz + 0.4, 0.32, 0.32, 0.38, DARK, 0.5); }
  c3paint(ctx); ctx.restore();
}
function owl3d(ctx, x, y, yaw, t, flying) {
  const B = '#8a6a4a', W = '#6a4e36', fz = flying ? Math.sin(t * 16) : 0;
  ctx.save(); ctx.translate(x, y); c3begin(flying ? yaw : (Math.cos(yaw) > 0 ? 1.15 : Math.PI - 1.15));
  c3ball(0, 0, 4.4, 3, 3.4, 4.2, B); c3ball(0, 1.6, 4, 1.8, 2.4, 3, '#d8c098', 0.5);
  for (const s of [-1, 1]) {
    if (flying) { c3limb(s * 2.6, 0, 6, s * 8.6, -0.6, 6.4 + fz * 3.6, 1.7, W); c3ball(s * 9.4, -0.8, 6.4 + fz * 4.2, 1.6, 2.2, 1.2, W); }
    else c3ball(s * 3, -0.4, 4.4, 1.4, 1.2, 3.4, W, 0.1);
    c3ball(s * 1.3, 0.2, 0.3, 0.8, 0.7, 0.5, '#f2a82a');
  }
  const hz = 9.4;
  c3ball(0, 0.4, hz, 3, 3.2, 2.8, B, 0.3);
  for (const s of [-1, 1]) { c3ball(s * 1.35, 2.2, hz + 0.2, 1.3, 1.3, 1.35, '#f0e4c8', 0.6); c3ball(s * 1.35, 3.1, hz + 0.2, 0.75, 0.75, 0.8, '#f2c23a', 0.8); c3ball(s * 1.35, 3.6, hz + 0.2, 0.36, 0.36, 0.4, DARK, 1); c3ball(s * 2.1, -0.2, hz + 2.6, 0.6, 0.6, 1, W, 0.35); }
  c3ball(0, 3.3, hz - 0.9, 0.5, 0.5, 0.6, '#f2a82a', 0.9);
  c3paint(ctx); ctx.restore();
}
function duck3d(ctx, x, y, yaw, t, swim) {
  const B = '#fbf8f0', bob = swim ? Math.sin(t * 2.4) * 0.5 : Math.abs(Math.sin(t * 10)) * 0.4, st = swim ? 0 : Math.sin(t * 10), z0 = swim ? 1.2 : 3.2;
  ctx.save(); ctx.translate(x, y);
  if (swim) { ctx.beginPath(); ctx.ellipse(0, 0, 7 + Math.sin(t * 2) * 0.6, 2, 0, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(230,250,255,0.6)'; ctx.lineWidth = 0.8; ctx.stroke(); } else shadow3(ctx, 5, 1.3);
  c3begin(yaw);
  if (!swim) for (const s of [-1, 1]) { c3limb(s * 1, 0, 2, s * 1, s * st * 1.2, 0.4, 0.45, '#f2902a'); c3ball(s * 1, s * st * 1.2 + 0.6, 0.3, 1, 0.8, 0.4, '#f2902a'); }
  c3ball(0, 0, z0 + bob, 4.2, 3, 2.7, B);
  c3ball(0, -3.6, z0 + 1.6 + bob, 1.4, 1.2, 1.4, '#e8e0d0');
  for (const s of [-1, 1]) c3ball(s * 2.5, -0.4, z0 + 0.5 + bob, 2.6, 0.8, 1.7, '#ece4d4', 0.05);
  const hy = 3.2, hz = z0 + 4 + bob;
  c3limb(0, 2.4, z0 + 1.2 + bob, 0, hy - 0.3, hz - 0.8, 1.15, B);
  c3ball(0, hy, hz, 1.9, 1.8, 1.8, B, 0.2);
  c3ball(0, hy + 2.3, hz - 0.5, 1.5, 1.1, 0.6, '#f2902a', 0.5);
  for (const s of [-1, 1]) c3ball(s * 1.1, hy + 0.9, hz + 0.4, 0.34, 0.34, 0.4, DARK, 0.5);
  c3paint(ctx); ctx.restore();
}
function bird3d(ctx, x, y, yaw, flap, col, peck) {
  const D = shade(col, -0.25), fz = flap == null ? 0 : Math.sin(flap), hd = peck ? 1 : 0;
  ctx.save(); ctx.translate(x, y); c3begin(yaw);
  if (flap == null) for (const s of [-1, 1]) c3limb(s * 0.7, 0, 1.4, s * 0.7, 0.3, 0.2, 0.3, '#8a5a30');
  c3ball(0, 0, 2.6, 2.6, 1.9, 2, col);
  c3limb(0, -2, 2.8, 0, -5, flap == null ? 3 : 2.4, 0.7, D);
  for (const s of [-1, 1]) { if (flap == null) c3ball(s * 1.6, -0.3, 2.8, 1.8, 0.5, 1.3, D, 0.05); else { c3limb(s * 1.4, 0, 3, s * 5.4, -0.4, 3.2 + fz * 3, 1, D); } }
  const hy = 2.2 + hd * 1, hz = 4.6 - hd * 2.6;
  c3ball(0, hy, hz, 1.5, 1.4, 1.4, col, 0.2); c3ball(0, hy + 1.6, hz - 0.2, 0.8, 0.45, 0.4, '#f2a82a', 0.5);
  for (const s of [-1, 1]) c3ball(s * 0.85, hy + 0.7, hz + 0.3, 0.28, 0.28, 0.32, DARK, 0.5);
  c3paint(ctx); ctx.restore();
}
function bee3d(ctx, x, y, t) {
  const w = Math.sin(t * 60);
  ctx.save(); ctx.translate(x, y);
  ctx.globalAlpha = 0.6; ell(ctx, -1, -2.4 - w * 0.5, 1.8, 1.1, '#eef8ff'); ell(ctx, 1, -2.4 + w * 0.5, 1.8, 1.1, '#eef8ff'); ctx.globalAlpha = 1;
  c3begin(0.5);
  c3ball(0, -1.2, 0, 1.4, 1.2, 1.2, '#3a2a1a'); c3ball(0, 0, 0, 1.3, 1.3, 1.3, '#f8c020', 0.1); c3ball(0, 1.2, 0.1, 1, 1, 1, '#3a2a1a', 0.2);
  c3paint(ctx); ctx.restore();
}
// everything that used to be drawn flat now calls its model
drawMouse = function (ctx, x, y, face, t, moving, eating) { mouse3d(ctx, x, y, yawOf(face), t, moving, eating); };
drawSquirrel = function (ctx, x, y, face, t, moving) { squirrel3d(ctx, x, y, yawOf(face), t, moving); };
drawOwl = function (ctx, x, y, t, flying, face) { owl3d(ctx, x, y, yawOf(face == null ? 1 : face), t, flying); };
drawDog = function (ctx, x, y, face, t, mode) { dog3d(ctx, x, y, yawOf(face), t, mode); };
drawCat = function (ctx, x, y, face, t, mode) { cat3d(ctx, x, y, yawOf(face), t, mode); };
drawDuck = function (ctx, x, y, face, t, swim) { duck3d(ctx, x, y, yawOf(face), t, swim); };
drawBird = function (ctx, x, y, face, flap, col, peck) { bird3d(ctx, x, y, yawOf(face), flap, col, peck); };
drawBee = function (ctx, x, y, t) { bee3d(ctx, x, y, t); };
// the flat hens and cow that used to potter about outside the coop and barn have moved into the yards (below)
drawHen = function () {};
drawCow = function () {};

// ---------------------------------------------------------------- yards: the coop and the barn
// The house stands at the left of its plot and the rest is a fenced yard. [x0, x1] is the yard across the sprite
// (0 = middle of the plot), door is where the animals go in and out.
const PEN = { coop: { x0: 18, x1: 66, door: [17, -34], shift: -24, speed: 15, m: 6 }, barn: { x0: -4, x1: 90, door: [-5, -36], shift: -48, speed: 8, m: 13 } };
const PEN_Y0 = -58, PEN_Y1 = -10;
function fencePost(g, x, y, h) { g.fillStyle = '#b8884a'; g.fillRect(x - 1.5, y - h, 3, h); g.strokeStyle = INK; g.lineWidth = 0.7; g.strokeRect(x - 1.5, y - h, 3, h); }
function fenceRun(g, x0, x1, y, h) {
  for (const k of [0.38, 0.78]) { g.beginPath(); g.moveTo(x0, y - h * k); g.lineTo(x1, y - h * k); stroke(g, INK, 3); g.beginPath(); g.moveTo(x0, y - h * k); g.lineTo(x1, y - h * k); stroke(g, '#d0a060', 1.8); }
  const n = Math.max(2, Math.round((x1 - x0) / 14));
  for (let i = 0; i <= n; i++) fencePost(g, x0 + (x1 - x0) * i / n, y, h);
}
for (const type of ['coop', 'barn']) {
  const old = BUILD_DRAW[type], P = PEN[type];
  BUILD_DRAW[type] = function (g) {
    // the back and side fences first, then the house in front of them
    fenceRun(g, P.x0, P.x1, PEN_Y0 - 2, 11);
    for (const x of [P.x1]) { for (const k of [0.38, 0.78]) { g.beginPath(); g.moveTo(x, PEN_Y0 - 2 - 11 * k); g.lineTo(x, PEN_Y1 + 2 - 11 * k); stroke(g, INK, 3); g.beginPath(); g.moveTo(x, PEN_Y0 - 2 - 11 * k); g.lineTo(x, PEN_Y1 + 2 - 11 * k); stroke(g, '#d0a060', 1.8); } for (let i = 1; i < 3; i++) fencePost(g, x, PEN_Y0 - 2 + (PEN_Y1 - PEN_Y0 + 4) * i / 3, 11); }
    if (type === 'coop') {     // a feed trough and a nest box
      rrect(g, P.x0 + 22, PEN_Y0 + 6, 20, 5, 1.5); g.fillStyle = '#9a6a3a'; g.fill(); stroke(g, INK, 0.8); g.fillStyle = '#e8c860'; g.fillRect(P.x0 + 24, PEN_Y0 + 7, 16, 2);
    } else {                   // a water trough and a bale of hay
      rrect(g, P.x0 + 56, PEN_Y0 + 4, 26, 8, 2); g.fillStyle = '#8a6238'; g.fill(); stroke(g, INK, 0.9); g.fillStyle = '#7ac0e0'; g.fillRect(P.x0 + 58, PEN_Y0 + 5.4, 22, 3);
      rrect(g, P.x0 + 20, PEN_Y0 + 1, 18, 12, 2); g.fillStyle = lgrad(g, 0, PEN_Y0 + 1, 0, PEN_Y0 + 13, ['#f2d870', '#d8b040']); g.fill(); stroke(g, INK, 0.9); g.beginPath(); g.moveTo(P.x0 + 26, PEN_Y0 + 1); g.lineTo(P.x0 + 26, PEN_Y0 + 13); g.moveTo(P.x0 + 32, PEN_Y0 + 1); g.lineTo(P.x0 + 32, PEN_Y0 + 13); stroke(g, '#a8782a', 0.8);
    }
    g.save(); g.translate(P.shift, 0); old(g); g.restore();
    // the way through from the house into the yard
    const d = P.door, dh = type === 'coop' ? 9 : 17, dw = type === 'coop' ? 7 : 10;
    g.beginPath(); g.moveTo(d[0] - dw / 2, d[1] + 8); g.lineTo(d[0] - dw / 2, d[1] + 8 - dh + 3); g.quadraticCurveTo(d[0], d[1] + 8 - dh - 2, d[0] + dw / 2, d[1] + 8 - dh + 3); g.lineTo(d[0] + dw / 2, d[1] + 8); g.closePath(); g.fillStyle = '#3a2a20'; g.fill(); stroke(g, INK, 0.9);
  };
}
function penFront(type) {
  const key = 'penfront_' + type, P = PEN[type];
  if (!ART.sprites[key]) ART.sprites[key] = makeSprite(P.x1 - P.x0 + 8, 16, 4 - P.x0, 14, g => fenceRun(g, P.x0, P.x1, 0, 11), { edge: 1.2 });
  return ART.sprites[key];
}
// who is out in each yard just now (not saved: they sort themselves out again after loading)
const PENS = {};
function penTick(b, dt, night) {
  const P = PEN[b.type], n = herdOf(b), A = PENS[b.id] || (PENS[b.id] = []);
  const rx = () => P.x0 + P.m + Math.random() * (P.x1 - P.x0 - P.m * 2), ry = () => PEN_Y0 + 6 + P.m * 0.5 + Math.random() * (PEN_Y1 - PEN_Y0 - 8 - P.m);
  while (A.length < n) A.push({ x: rx(), y: ry(), tx: 0, ty: 0, st: 'idle', t: Math.random() * 3, ph: Math.random() * 6, yaw: Math.random() * 6, kind: A.length + b.id, act: 0 });
  A.length = n;
  const sp = P.speed * (b.phase === 'work' ? 1.2 : 1);
  for (const a of A) {
    a.t -= dt;
    if (a.st === 'in') { if (a.t <= 0 && !night) { a.st = 'walk'; a.x = P.door[0] + P.m * 0.6; a.y = P.door[1] + 8; a.tx = rx(); a.ty = ry(); } continue; }
    if (a.st === 'walk' || a.st === 'home') {
      const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy);
      if (d < 1.2) { if (a.st === 'home') { a.st = 'in'; a.t = 5 + Math.random() * 9; } else { a.st = Math.random() < 0.55 ? 'peck' : 'idle'; a.t = 1.5 + Math.random() * 3.5; } continue; }
      a.x += dx / d * sp * dt; a.y += dy / d * sp * dt * 0.7; a.ph += dt * (b.type === 'coop' ? 16 : 7);
      let want = Math.atan2(dy, dx), dd = (want - a.yaw) % (Math.PI * 2); if (dd > Math.PI) dd -= Math.PI * 2; if (dd < -Math.PI) dd += Math.PI * 2; a.yaw += dd * Math.min(1, dt * 8);
      continue;
    }
    a.act = a.st === 'peck' ? Math.min(1, a.act + dt * 4) : Math.max(0, a.act - dt * 4);
    if (a.t > 0) continue;
    if (night || Math.random() < 0.16) { a.st = 'home'; a.tx = P.door[0] + P.m * 0.6; a.ty = P.door[1] + 8; }
    else { a.st = 'walk'; a.tx = rx(); a.ty = ry(); }
  }
  return A;
}
const _db10 = drawBuilding;
drawBuilding = function (ctx, b, t, dt) {
  const P = PEN[b.type];
  if (!P || b.of) { _db10(ctx, b, t, dt); return; }
  const d = BUILDINGS[b.type], bx = (b.x + d.w / 2) * T, by = (b.y + d.h) * T;
  // trodden ground inside the fence
  rrect(ctx, bx + P.x0 - 2, by + PEN_Y0 - 4, P.x1 - P.x0 + 4, PEN_Y1 - PEN_Y0 + 8, 7); ctx.fillStyle = b.type === 'coop' ? 'rgba(196,168,112,0.75)' : 'rgba(150,176,96,0.6)'; ctx.fill();
  _db10(ctx, b, t, dt);
  const A = penTick(b, Math.min(0.1, dt || 0.016), sunInfo().night > 0.6).filter(a => a.st !== 'in').sort((p, q) => p.y - q.y);
  for (const a of A) {
    const walking = a.st === 'walk' || a.st === 'home', peck = a.st === 'peck' ? a.act * (b.type === 'coop' ? 0.5 + 0.5 * Math.abs(Math.sin(t * 9 + a.kind)) : 1) : a.act;
    if (b.type === 'coop') hen3d(ctx, bx + a.x, by + a.y, a.yaw, a.ph, a.kind, peck, walking); else cow3d(ctx, bx + a.x, by + a.y, a.yaw, a.ph, a.kind, peck, walking);
  }
  drawSprite(ctx, penFront(b.type), bx, by + PEN_Y1 + 4);
};

// ---------------------------------------------------------------- the Creator's doormat
function drawExitMat(ctx, i, t, strong) {
  const x = (i % MW) * T + T / 2, y = ((i / MW) | 0) * T + T / 2;
  if (strong) { const k = 0.5 + 0.5 * Math.sin(t * 4); ctx.globalAlpha = 0.35 + 0.3 * k; rrect(ctx, x - T / 2 + 3, y - T / 2 + 3, T - 6, T - 6, 8); ctx.fillStyle = '#9ae87a'; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(240,255,230,0.95)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.lineDashOffset = -t * 12; ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0; }
  rrect(ctx, x - 13, y - 9, 26, 15, 3); ctx.fillStyle = '#c89a5a'; ctx.fill(); ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.strokeStyle = 'rgba(122,82,48,0.6)'; ctx.lineWidth = 0.7; ctx.strokeRect(x - 10.5, y - 6.5, 21, 10);
  for (const [dx, dy] of [[-4, -3.5], [3.5, 0.5]]) { ell(ctx, x + dx, y + dy, 2.1, 2.8, '#6a4528'); ell(ctx, x + dx, y + dy - 3.6, 1.2, 1, '#6a4528'); }
  if (strong) { ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.strokeText('Way out', x, y + 17); ctx.fillStyle = '#fffaf0'; ctx.fillText('Way out', x, y + 17); }
}
const _gr10 = FX.ground;
FX.ground = function (ctx, t, dt, tx0, ty0, tx1, ty1, z) {
  _gr10(ctx, t, dt, tx0, ty0, tx1, ty1, z);
  const busy = UI.mode === 'place' || UI.mode === 'move';
  for (const b of S.buildings) if (b.type === 'creator') {
    if (UI.moving === b && R.ghost) continue;
    const i = creatorExit(b); if (i < 0) continue;
    drawExitMat(ctx, i, t, busy || (R.sel && R.sel.kind === 'b' && R.sel.id === b.id));
  }
};

// ---------------------------------------------------------------- where the building will go
const _dg10 = drawGhost;
drawGhost = function (ctx) {
  _dg10(ctx);
  const gh = R.ghost, d = BUILDINGS[gh.type], t = R.time;
  if (gh.type === 'creator') {      // show where its Meeples would step out
    const shut = {}; for (let yy = 0; yy < d.h; yy++) for (let xx = 0; xx < d.w; xx++) shut[idx(gh.x + xx, gh.y + yy)] = 1;
    const i = creatorExit({ type: 'creator', x: gh.x, y: gh.y }, shut); if (i >= 0) drawExitMat(ctx, i, t, true);
  }
  if (!gh.pend) return;
  // chosen, waiting for a yes: a bold frame with corner marks, marching
  const x = gh.x * T, y = gh.y * T, w = d.w * T, h = d.h * T, c = gh.ok ? '#eaffe0' : '#ffd8d0';
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.setLineDash([10, 6]); ctx.lineDashOffset = -t * 18; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2); ctx.setLineDash([]); ctx.lineDashOffset = 0;
  ctx.fillStyle = c; for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke(); }
};

// ---------------------------------------------------------------- the angler is drawn on top of the dock's planks
const _col10 = FX.collect;
FX.collect = function (list, x0, y0, x1, y1) {
  _col10(list, x0, y0, x1, y1);
  for (const o of list) if (o.k === 3 && o.m.task && o.m.task.type === 'fish' && !o.m.path.length) { const b = BMAP[o.m.task.b]; if (b) o.y = Math.max(o.y, (b.y + 1) * T - 1); }
};
;(window.__stage = window.__stage || []).push('fx5.js loaded');
