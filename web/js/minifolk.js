// Minifolk Meadows — Minifolk as little 3D figures.
// A Minifolk is a jointed model: feet, shins, thighs, hips, a chest, upper arms, forearms, hands and a head, each a
// rounded solid placed in three dimensions (x to its right, y the way it faces, z up). The model is turned to face
// wherever the Minifolk is heading, its parts are drawn back to front, and its limbs are posed every frame: a walk
// cycle with planted feet, bending knees, swinging arms and counter-turning shoulders for each walking style, plus
// poses for working, carrying, sitting, cheering and the rest.
'use strict';

const RIG_KY = 0.42, RIG_B = 20 / 17.5;           // how far a step towards the camera moves down the screen; ball sprite overdraw
const R_FOOT = 1.7, R_HIP = 7.6, R_HW = 2.2, R_LEG = 3.9, R_SH = 7.2, R_SW = 4.6, R_ARM1 = 3.2, R_ARM2 = 3.1;
const R_SHZ = R_HIP + R_SH;                      // shoulder height when standing straight
const RIG_TAU = Math.PI * 2;

// ---------------------------------------------------------------- shaded solids
// Every rounded solid, head, hat and piece of clothing is painted once onto the shared sheet (see art.js), and a
// figure is put together from pieces of it: forty Minifolk of seventeen separate little pictures each were seven
// hundred jobs a frame for the graphics chip, and that was what made the game slow on a tablet.
// Turned pieces (limbs, mirrored heads) are placed by setting the whole transform at once, worked out from the one
// the figure started with: two calls a limb instead of five.
let _M = null, _dirty = false;
function rigBase(ctx) { _M = ctx.getTransform ? ctx.getTransform() : null; _dirty = false; }
function flat(ctx) { if (_dirty) { const M = _M; ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f); _dirty = false; } }
function limbBlit(ctx, s, x0, y0, x1, y1, r) {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, M = _M;
  if (M) {
    const c = len > 1e-6 ? dx / len : 1, sn = len > 1e-6 ? dy / len : 0;
    ctx.setTransform(M.a * c + M.c * sn, M.b * c + M.d * sn, M.c * c - M.a * sn, M.d * c - M.b * sn, M.a * mx + M.c * my + M.e, M.b * mx + M.d * my + M.f);
    _dirty = true;
    ctx.drawImage(s.c, s.x, s.y, s.w, s.h, -len / 2 - r, -r, len + r * 2, r * 2);
  } else { ctx.save(); ctx.translate(mx, my); ctx.rotate(Math.atan2(dy, dx)); ctx.drawImage(s.c, s.x, s.y, s.w, s.h, -len / 2 - r, -r, len + r * 2, r * 2); ctx.restore(); }
}
// a piece centred on (x, y), mirrored left to right when flip is negative
function flipBlit(ctx, s, x, y, flip, ox, oy, w, h) {
  if (flip >= 0) { flat(ctx); ctx.drawImage(s.c, s.x, s.y, s.w, s.h, x + ox, y + oy, w, h); return; }
  const M = _M;
  if (M) { ctx.setTransform(-M.a, -M.b, M.c, M.d, M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f); _dirty = true; ctx.drawImage(s.c, s.x, s.y, s.w, s.h, ox, oy, w, h); }
  else { ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1); ctx.drawImage(s.c, s.x, s.y, s.w, s.h, ox, oy, w, h); ctx.restore(); }
}
const _balls = {}, _rigPal = {}, _headSpr = {}, _headCell = {}, _decal = {};
const DS = 6;      // sheet pixels per unit for flat pieces of clothing
function decal(key, wU, hU, paint) { return _decal[key] || (_decal[key] = sheetCell(wU * DS, hU * DS, g => { g.scale(DS, DS); g.lineCap = 'round'; g.lineJoin = 'round'; paint(g); })); }
function ballSprite(col, tube) {
  const key = col + (tube ? 't' : 's'); const c = _balls[key]; if (c) return c;
  return _balls[key] = sheetCell(40, 40, g => ballPaint(g, col, tube));
}
function ballPaint(g, col, tube) {
  const N = 40, r = 17.5, h = N / 2;
  g.beginPath(); g.arc(h, h, r + 1.7, 0, RIG_TAU); g.fillStyle = shade(col, -0.7); g.fill();                    // ink edge
  g.beginPath(); g.arc(h, h, r, 0, RIG_TAU);
  const gr = tube ? g.createRadialGradient(h - r * 0.22, h - r * 0.3, r * 0.1, h, h, r) : g.createRadialGradient(h - r * 0.4, h - r * 0.44, r * 0.06, h, h, r * 1.04);
  gr.addColorStop(0, shade(col, tube ? 0.3 : 0.46)); gr.addColorStop(0.42, col); gr.addColorStop(0.86, shade(col, -0.3)); gr.addColorStop(1, shade(col, -0.46));
  g.fillStyle = gr; g.fill();
  if (!tube) {
    g.save(); g.translate(h - r * 0.42, h - r * 0.5); g.rotate(-0.7); g.beginPath(); g.ellipse(0, 0, r * 0.24, r * 0.13, 0, 0, RIG_TAU); g.fillStyle = 'rgba(255,255,255,0.6)'; g.fill(); g.restore();
    g.beginPath(); g.arc(h, h, r * 0.9, 0.25, 1.35); g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = r * 0.1; g.stroke();        // light bounced up off the grass
  }
}
// ---------------------------------------------------------------- clothes
// Every Minifolk is dressed. The main garment is always in the Minifolk's own colour, so a tomato Minifolk is still red
// at a glance; the cut and the trousers come from the colour too, so a Minifolk and its portrait always match.
// 0 dungarees over a short-sleeved shirt · 1 shirt, trousers and belt · 2 work apron · 3 long jumper and scarf · 4 waistcoat over shirtsleeves
const TROUSERS = ['#4a6a9a', '#6a5238', '#5a6a44', '#5a5a66'], DENIM = ['#4a6a9a', '#3f5f8a', '#557a62', '#7a5a3a'], SCARF = ['#e8463a', '#f2c23a', '#fff3d8', '#4f8ad8'];
const CREAM = '#f4ecd8', BOOT = '#4a3424';
function rigPal(col) {
  let p = _rigPal[col]; if (p) return p;
  let hsh = 0; for (let i = 0; i < col.length; i++) hsh = (hsh * 31 + col.charCodeAt(i)) >>> 0;
  const fit = hsh % 5, v = (hsh >>> 3) % 4, skin = shade(col, 0.36), legs = fit === 0 ? DENIM[v] : fit === 3 ? (v % 2 ? '#5a4a3a' : '#4a4a58') : TROUSERS[v];
  const sleeve = fit === 4 ? CREAM : col, fore = fit === 0 || fit === 2 ? skin : sleeve;
  p = _rigPal[col] = { fit, v, legsCol: legs, dark: shade(legs, -0.5), accent: SCARF[v],
    body: ballSprite(col, 0), pelvis: ballSprite(fit === 3 ? shade(col, -0.08) : legs, 0), head: ballSprite(skin, 0), hand: ballSprite(skin, 0), foot: ballSprite(fit === 3 ? '#6a4a30' : BOOT, 0),
    arm1: ballSprite(shade(sleeve, -0.05), 1), arm2: ballSprite(shade(fore, -0.04), 1), thigh: ballSprite(shade(legs, -0.06), 1), shin: ballSprite(shade(legs, -0.12), 1) };
  return p;
}
// what is sewn or tied on over the chest: bib and straps, belt, apron, scarf, waistcoat front.
// Each is a flat piece cut once onto the shared sheet and laid on at the width the turn of the body gives it.
const INK6 = 'rgba(61,42,31,0.6)';
function patchPaint(g, x, y, w, h, r, fill, edge) { rrect(g, x, y, w, h, Math.min(r, w / 2)); g.fillStyle = fill; g.fill(); g.strokeStyle = edge; g.lineWidth = 0.45; g.stroke(); }
function dotPaint(g, x, y, col) { g.beginPath(); g.arc(x, y, 0.55, 0, RIG_TAU); g.fillStyle = col; g.fill(); }
const strapCell = (col, edge) => decal('strap' + col, 2, 1.5, g => { g.fillStyle = edge; g.fillRect(-1, 0, 4, 1.5); g.fillStyle = col; g.fillRect(-1, 0.3, 4, 0.9); });
const bibCell = (col, edge, studs, pocket) => decal('bib' + col + (studs ? 's' : '') + (pocket ? 'p' : ''), 5.9, 7.1, g => {
  g.translate(0.25, 0.25); patchPaint(g, 0, 0, 5.4, 6.6, 1.1, col, edge);
  if (studs) { dotPaint(g, 2.7 - 2.7 * 0.62, 0.9, '#f2c23a'); dotPaint(g, 2.7 + 2.7 * 0.62, 0.9, '#f2c23a'); }
  if (pocket) { g.strokeStyle = edge; g.lineWidth = 0.35; g.strokeRect(2.7 - 2.7 * 0.45, 2.6, 2.7 * 0.9, 2); }
});
function paintOutfit(ctx, pal, rx) {
  const cx = vX(J.che), cy = vY(J.che), front = _sy > -0.12, wS = Math.max(0.22, Math.abs(_sy)), px = cx + 3.3 * _cy * (front ? 1 : -1), fit = pal.fit;
  if (fit === 0 || fit === 2) {
    const col = fit === 0 ? pal.legsCol : CREAM, edge = pal.edge0 || (pal.edge0 = shade(col, -0.5)), w = 2.7 * wS, sx0 = vX(J.sh[0]) * 0.75 + cx * 0.25, sy0 = vY(J.sh[0]) + 0.6, sx1 = vX(J.sh[1]) * 0.75 + cx * 0.25, sy1 = vY(J.sh[1]) + 0.6, strap = strapCell(col, edge);
    if (front) {
      limbBlit(ctx, strap, px - w * 0.8, cy - 2.6, sx0, sy0, 0.75); limbBlit(ctx, strap, px + w * 0.8, cy - 2.6, sx1, sy1, 0.75);
      const k = w / 2.7; flat(ctx); blit(ctx, bibCell(col, edge, fit === 0, fit === 0 && wS > 0.5), px - 2.95 * k, cy - 3.25, 5.9 * k, 7.1);
    } else { limbBlit(ctx, strap, sx0, sy0, px + 1.6 * wS, cy + 3.2, 0.75); limbBlit(ctx, strap, sx1, sy1, px - 1.6 * wS, cy + 3.2, 0.75); }      // from behind: the straps cross
  } else if (fit === 1 || fit === 4) {
    flat(ctx);
    if (fit === 4 && front) blit(ctx, decal('placket', 2.3, 9.1, g => { g.translate(0.25, 0.25); patchPaint(g, 0, 0, 1.8, 8.6, 0.8, CREAM, 'rgba(61,42,31,0.5)'); dotPaint(g, 0.9, 2.8, '#8a6a42'); dotPaint(g, 0.9, 5.2, '#8a6a42'); }), px - 1.15 * wS, cy - 4.45, 2.3 * wS, 9.1);
    // a belt where shirt meets trousers
    const k = rx * 0.93 / 4.2;
    blit(ctx, decal('belt', 8.2, 3.34, g => { g.translate(4.1, -2.06); g.beginPath(); g.ellipse(0, 0, 4.2, 4.7, 0, 0.2 * Math.PI, 0.8 * Math.PI); g.strokeStyle = '#3a2618'; g.lineWidth = 1.2; g.stroke(); }), cx - 4.1 * k, cy + 2.26, 8.2 * k, 3.34);
    if (front) blit(ctx, decal('buckle', 2.1, 2, g => { g.translate(0.25, 0.25); patchPaint(g, 0, 0, 1.6, 1.5, 0.3, '#f2c23a', '#3a2618'); }), px * 0.6 + cx * 0.4 - 1.05, cy + 3.85, 2.1, 2);
  } else if (fit === 3) {
    // a scarf, with one end hanging down in front
    const ny = cy - 4.5, acc = pal.accent, k = rx * 0.62 / 2.8, kh = rx * 0.95 / 4.3;
    flat(ctx);
    blit(ctx, decal('scarf' + acc, 6.1, 3.5, g => { g.beginPath(); g.ellipse(3.05, 1.75, 2.8, 1.5, 0, 0, RIG_TAU); g.fillStyle = acc; g.fill(); g.strokeStyle = INK6; g.lineWidth = 0.45; g.stroke(); }), cx - 3.05 * k, ny - 1.75, 6.1 * k, 3.5);
    if (front) blit(ctx, decal('tail' + acc, 2.3, 4.9, g => { g.translate(0.25, 0.25); patchPaint(g, 0, 0, 1.8, 4.4, 0.6, acc, INK6); }), px * 0.7 + cx * 0.3 - 1.15, ny - 0.25, 2.3, 4.9);
    blit(ctx, decal('hem', 8.26, 3.13, g => { g.translate(4.13, -1.97); g.beginPath(); g.ellipse(0, 0, 4.3, 4.6, 0, 0.18 * Math.PI, 0.82 * Math.PI); g.strokeStyle = 'rgba(61,42,31,0.35)'; g.lineWidth = 0.8; g.stroke(); }), cx - 4.13 * kh, cy + 2.57, 8.26 * kh, 3.13);     // the jumper's hem
  }
}
// the skirt of an apron, in front of the legs
function paintApron(ctx) {
  const x = vX(J.pel) + 2.6 * _cy, y = vY(J.pel), w = 3.6 * Math.max(0.3, _sy), k = w / 3.6, pocket = w > 2;
  flat(ctx);
  blit(ctx, decal(pocket ? 'skirtp' : 'skirt', 7.7, 6.9, g => {
    g.translate(3.85, 2.45);
    g.beginPath(); g.moveTo(-3.6 * 0.85, -2.2); g.lineTo(3.6 * 0.85, -2.2); g.lineTo(3.6, 3.6); g.quadraticCurveTo(0, 4.8, -3.6, 3.6); g.closePath();
    g.fillStyle = CREAM; g.fill(); g.strokeStyle = shade(CREAM, -0.5); g.lineWidth = 0.45; g.stroke();
    if (pocket) g.strokeRect(-3.6 * 0.4, -0.4, 3.6 * 0.8, 2.2);
  }), x - 3.85 * k, y - 2.45, 7.7 * k, 6.9);
}
// the shadow a figure stands on
const shadowCell = () => decal('shadow', 18.4, 7.4, g => { g.beginPath(); g.ellipse(9.2, 3.7, 9, 3.5, 0, 0, RIG_TAU); g.fillStyle = 'rgba(20,30,10,0.3)'; g.fill(); });
// the produce a Minifolk was made from is still its head, rounded off with light and shade and an ink edge
function headSprite(crop) {
  if (_headSpr[crop]) return _headSpr[crop];
  const S3 = 3, raw = makeSprite(36, 36, 2, 2, g => drawIcon(g, crop), { S: S3, sticker: false, grain: false }), c = raw.c, g = c.getContext('2d');
  g.globalCompositeOperation = 'source-atop';
  const gr = g.createLinearGradient(c.width * 0.2, c.height * 0.12, c.width * 0.85, c.height * 0.9);
  gr.addColorStop(0, 'rgba(255,255,255,0.26)'); gr.addColorStop(0.45, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(30,14,6,0.3)');
  g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-over';
  return _headSpr[crop] = { c: stickerize(c, 0.9 * S3, '#3d2a1f'), w: raw.w, h: raw.h };
}
// the same head, and any hat, as pieces of the shared sheet
function headCell(crop) { return _headCell[crop] || (_headCell[crop] = (hs => sheetCell(72, 72, g => g.drawImage(hs.c, 0, 0, 72, 72)))(headSprite(crop))); }
function hatCell(s) { return s._cell || (s._cell = sheetCell(s.c.width, s.c.height, g => g.drawImage(s.c, 0, 0))); }

// ---------------------------------------------------------------- walking styles
// cad: radians of the cycle per second (two steps to a cycle). stride/lift: how far each foot reaches and rises.
// arm: swing in radians; elbow: how bent the arm is carried; bounce, lean, twist, sway: the body's own movement.
const GAIT3 = {
  walk:     { cad: 12.5, stride: 4.3, lift: 2.4, arm: 0.8, elbow: 0.4, bounce: 1.0, lean: 0.14, twist: 0.24, sway: 0.5, out: 1.0 },
  twirl:    { cad: 12.5, stride: 4.3, lift: 2.6, arm: 0.5, elbow: 0.2, bounce: 1.1, lean: 0.06, twist: 0.2, sway: 0.5, out: 2.6 },
  moonwalk: { cad: 8.5,  stride: 4.6, lift: 0.3, arm: 0.3, elbow: 0.1, bounce: 0.15, lean: -0.1, twist: 0.1, sway: 0.25, out: 1.3 },
  waddle:   { cad: 7.5,  stride: 2.2, lift: 1.3, arm: 0.1, elbow: 0, bounce: 0.6, lean: 0.03, twist: 0.05, sway: 1.7, out: 3.3, wide: 1 },
  march:    { cad: 13,   stride: 3.7, lift: 5.0, arm: 1.25, elbow: 0, bounce: 0.6, lean: 0, twist: 0.05, sway: 0.2, out: 0.9 },
  tiptoe:   { cad: 15,   stride: 1.9, lift: 1.3, arm: 0.1, elbow: 0, bounce: 0.45, lean: 0.2, twist: 0.1, sway: 0.7, out: 0.8, toes: 0.9, sneak: 1 },
  skip:     { cad: 7,    stride: 2.4, lift: 3.8, arm: 1.1, elbow: 0.5, bounce: 0.4, lean: 0.08, twist: 0.2, sway: 0.3, out: 1.2 },
  hop:      { cad: 9,    stride: 0, lift: 0, arm: 0, elbow: 0, bounce: 0, lean: 0.06, twist: 0, sway: 0, out: 1.2 },
  slide:    { cad: 3,    stride: 0, lift: 0, arm: 0, elbow: 0, bounce: 0, lean: 0, twist: 0, sway: 0, out: 1 },
  float:    { cad: 2.2,  stride: 0, lift: 0, arm: 0, elbow: 0, bounce: 0, lean: 0.12, twist: 0, sway: 0, out: 1 },
};
// the whole-body part of a pose: how high off the ground, tilt, squash. Other files add cheers, hops and bends to this.
gaitPose = function (m) {
  const mv = m.moving, B = m.bob || 0, P = { fr: -1, bob: 0, tilt: 0, face: m.face, sx: 1, lift: 0, shadow: 1, sq: 1, spin: 0 };
  if (m.gait === 'float') { P.lift = (mv ? 7 : 6) + Math.sin(B * 2.2) * (mv ? 2 : 1.5); P.shadow = mv ? 0.55 : 0.6; return P; }
  if (!mv) return P;
  switch (m.gait) {
    case 'waddle': P.tilt = Math.sin(B * 7.5) * 0.17; break;
    case 'skip': P.bob = Math.max(0, Math.sin(B * 7)) * 5.5; break;
    case 'hop': { const h = Math.abs(Math.sin(B * 9)); P.bob = h * 6; P.sq = h < 0.2 ? 0.9 : 1.04; break; }
    case 'twirl': { const ph = (B * 0.45) % 1; if (ph < 0.24) P.spin = ph / 0.24 * RIG_TAU; break; }
    case 'tiptoe': P.lift = 0.6; break;
  }
  return P;
};

// ---------------------------------------------------------------- the skeleton
const J = { pel: [0, 0, 0], che: [0, 0, 0], head: [0, 0, 0], hip: [[0, 0, 0], [0, 0, 0]], knee: [[0, 0, 0], [0, 0, 0]], foot: [[0, 0, 0], [0, 0, 0]], sh: [[0, 0, 0], [0, 0, 0]], el: [[0, 0, 0], [0, 0, 0]], hand: [[0, 0, 0], [0, 0, 0]], yawAdd: 0, tool: -1 };
// two bones from A to B: find the joint between them, bending towards (hx, hy, hz). B is pulled in if out of reach.
function ik2(A, B, l1, l2, hx, hy, hz, out) {
  let dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], d = Math.hypot(dx, dy, dz) || 0.001;
  const mx = l1 + l2 - 0.03;
  if (d > mx) { const k = mx / d; dx *= k; dy *= k; dz *= k; B[0] = A[0] + dx; B[1] = A[1] + dy; B[2] = A[2] + dz; d = mx; }
  const ux = dx / d, uy = dy / d, uz = dz / d, a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const dot = hx * ux + hy * uy + hz * uz; let px = hx - dot * ux, py = hy - dot * uy, pz = hz - dot * uz; const pl = Math.hypot(px, py, pz) || 1;
  out[0] = A[0] + ux * a + px / pl * h; out[1] = A[1] + uy * a + py / pl * h; out[2] = A[2] + uz * a + pz / pl * h;
}
const set3 = (v, x, y, z) => { v[0] = x; v[1] = y; v[2] = z; };
// what is this Minifolk doing with its body?
function rigMode(m, P) {
  const t = m.task, still = !m.moving, arrived = still && !(m.path && m.path.length);
  if (t && t.type === 'rest' && t.kind === 'sit' && arrived) return 'sit';
  const fx = typeof FX !== 'undefined' ? FX : null;
  if (still && fx && fx.cheer && fx.cheer[m.id] != null) return 'cheer';
  if (still && fx && fx.stretch && fx.stretch[m.id] != null) return 'stretch';
  if (m.moving) return 'walk';
  if (t && arrived) {
    if (t.type === 'construct') return 'hammer';
    if (t.type === 'fish') return 'rod';
    if (t.type === 'water' || t.type === 'fill') return 'can';
    if (t.type === 'gather') return m.act > 0 ? 'pick' : 'idle';
    if ((t.type === 'harvest' || t.type === 'plant' || t.type === 'mend') && m.act > 0) return 'reach';
    if ((t.type === 'deliver' || t.type === 'collect' || t.type === 'supply') && m.act > 0) return 'give';
  }
  if (m.goal && m.act > 0) return 'pick';
  if (m.walker && m.band && m.st === 'play') return 'play';
  return 'idle';
}
// pose every joint, in the model's own space
function rigSolve(m, P, mode, yaw) {
  const B = m.bob || 0, G = GAIT3[m.gait] || GAIT3.walk, air = P.bob > 1.2;
  let pz = R_HIP, sx = 0, lean = 0, tw = 0, chz = 0;
  const F = J.foot, H = J.hand, SH = J.sh;
  let hintLx = 0, hintLy = 1, hintLz = 0.25, armSet = false;
  J.yawAdd = 0; J.tool = -1;
  set3(F[0], -R_HW - 0.3, 0, R_FOOT); set3(F[1], R_HW + 0.3, 0, R_FOOT);
  const hang = (s, a, out, bend) => { const k = s > 0 ? 1 : 0; set3(H[k], s * (R_SW + (out || 1)), 5.7 * Math.sin(a) + (bend || 0) * 2.3, R_SH - 5.7 * Math.cos(a) + (bend || 0) * 2.0); };   // relative z fixed up below
  if (mode === 'walk') {
    const g = m.gait, ph = B * G.cad * (m.kid ? 1.15 : 1);
    if (g === 'hop') {
      const h = Math.abs(Math.sin(B * 9));
      pz -= h < 0.2 ? 1.7 * (1 - h / 0.2) : 0;
      for (let k = 0; k < 2; k++) { const s = k ? 1 : -1; set3(F[k], s * (R_HW - 0.2), 0.6 + h * 0.8, R_FOOT + (air ? 1.5 * h : 0)); hang(s, -0.5 + 1.9 * h, 1.3, 0.3); }
    } else if (g === 'slide') {
      J.yawAdd = 1.05; pz -= 1.3;                               // side on, knees soft, arms out for balance
      set3(F[0], -3.3, 0.3, R_FOOT); set3(F[1], 3.3, -0.3, R_FOOT);
      for (let k = 0; k < 2; k++) { const s = k ? 1 : -1; set3(H[k], s * (R_SW + 4.6), 0.2, R_SHZ - 1.3 - 1.1 + 0.7 * Math.sin(B * 3 + s)); }
      armSet = true; sx = Math.sin(B * 3) * 0.5;
    } else if (g === 'float') {
      for (let k = 0; k < 2; k++) { const s = k ? 1 : -1; set3(F[k], s * (R_HW - 0.4), -1.9 + 0.5 * Math.sin(B * 2 + s), pz - 7.3 + 0.3 * Math.sin(B * 2.4 + k)); set3(H[k], s * (R_SW + 3.2), -0.6, R_SHZ - 4.6 + 0.5 * Math.sin(B * 2.2 + k)); }
      armSet = true; lean = G.lean;
    } else if (g === 'skip') {
      const f = Math.max(0, Math.sin(B * 7)), lead = (Math.floor(B * 7 / RIG_TAU) & 1) ? 1 : 0, c = Math.cos(B * 7);
      for (let k = 0; k < 2; k++) { const s = k ? 1 : -1, L = k === lead; set3(F[k], s * R_HW, L ? 2.4 * (0.4 + 0.6 * f) + (f ? 0 : c * 1.2) : -1.4 - 1.6 * f - (f ? 0 : c * 1.2), R_FOOT + (L ? 3.8 * f : 0.7 * f)); hang(s, (L ? -1 : 1) * (0.25 + 0.95 * f), G.out, G.elbow); }
      lean = G.lean; tw = 0.2 * (lead ? 1 : -1) * f;
    } else {
      // an ordinary walk cycle: each foot is planted while it travels back, then lifts and swings through
      pz += -0.55 + G.bounce * Math.abs(Math.sin(ph)) * 0.95;
      sx = -G.sway * Math.sin(ph); lean = G.lean; tw = G.twist * Math.cos(ph);
      for (let k = 0; k < 2; k++) {
        const s = k ? 1 : -1, p = ph + (k ? Math.PI : 0), c = Math.cos(p), sn = Math.sin(p);
        set3(F[k], sx + s * (R_HW + (G.wide || 0)), G.stride * c, R_FOOT + (sn < 0 ? -G.lift * sn : 0) + (G.toes || 0));
        if (G.sneak) set3(H[k], s * (R_SW - 1.4), 3.6, R_SHZ - 0.8 + 0.5 * Math.sin(p * 2));       // hands held up, mouse-like
        else hang(s, -G.arm * c, G.out, G.elbow);
      }
      if (G.sneak) armSet = true;
      if (g === 'march') { hintLz = 0.9; }
    }
  } else if (mode === 'sit') {
    pz = 2.7;
    for (let k = 0; k < 2; k++) { const s = k ? 1 : -1; set3(F[k], s * (R_HW + 0.3), 4.4, -3.1 + 0.5 * Math.sin(B * 1.6 + k * 2)); set3(H[k], s * 2.7, 3.2, pz + 1.5); }
    hintLz = 1.2; armSet = true;
  } else if (mode === 'cheer') {
    for (let k = 0; k < 2; k++) { const s = k ? 1 : -1; if (air) set3(F[k], s * (R_HW + 1.3), 0.6, R_FOOT + 2.3); set3(H[k], s * (R_SW + 3.2 + Math.sin(B * 16 + k) * 0.6), 0.6, R_SHZ + 5.5); }
    armSet = true;
  } else if (mode === 'stretch') {
    pz += 0.9; sx = Math.sin(B * 2.4) * 0.6;
    for (let k = 0; k < 2; k++) { const s = k ? 1 : -1; set3(H[k], s * (R_SW + 1.1) + sx * 2, 0.3, R_SHZ + 0.9 + 6.1); }
    armSet = true;
  } else if (mode === 'reach' || mode === 'pick') {
    // down to the plant at its feet, hands working
    pz -= mode === 'reach' ? 1.9 : 1.2; lean = mode === 'reach' ? 0.52 : 0.1;
    for (let k = 0; k < 2; k++) { const s = k ? 1 : -1; set3(H[k], s * 1.8, mode === 'reach' ? 5.4 : 4.6, (mode === 'reach' ? 4.4 : 6) + 1.5 * Math.sin(B * 14 + k * Math.PI)); }
    armSet = true;
  } else if (mode === 'give') {
    lean = 0.12;
    for (let k = 0; k < 2; k++) { const s = k ? 1 : -1; set3(H[k], s * 2.3, 4.6, 12 + 0.8 * Math.sin(B * 10 + k)); }
    armSet = true;
  } else if (mode === 'play') {
    for (let k = 0; k < 2; k++) { const s = k ? 1 : -1; set3(H[k], s * 2.6, 3.8 + Math.sin(B * 8 + k * 2) * 0.7, 12.6 + Math.sin(B * 8 + k * 3) * 1.1); }
    armSet = true; sx = Math.sin(B * 4) * 0.5;
  } else {
    // standing: breathing, a slow shift of weight, arms at rest
    sx = Math.sin(B * 0.9) * 0.35; chz = Math.sin(B * 2) * 0.22;
    for (let k = 0; k < 2; k++) { const s = k ? 1 : -1; hang(s, 0.06 * Math.sin(B * 1.6 + k * 2), 1.1, 0.06); }
    if (mode === 'hammer' || mode === 'rod' || mode === 'can') lean = 0.3;
  }
  // hips, chest, shoulders, head follow from the pelvis
  const l2 = lean * lean;
  set3(J.pel, sx, lean * 0.3, pz + 0.3);
  set3(J.che, sx * 0.6, lean * 4.2, pz + 4.2 + chz - l2 * 0.8);
  set3(J.head, sx * 0.4, lean * 12.4, pz + 12.6 + chz - l2 * 4.2);
  for (let k = 0; k < 2; k++) {
    const s = k ? 1 : -1;
    set3(J.hip[k], sx + s * R_HW, 0, pz);
    set3(SH[k], sx * 0.5 + s * R_SW * Math.cos(tw), lean * 7.6 + s * R_SW * Math.sin(tw), pz + R_SH + chz - l2 * 1.6);
    if (!armSet) { H[k][0] += sx * 0.5; H[k][1] += SH[k][1]; H[k][2] += SH[k][2] - R_SH; }       // hanging arms were given relative to a level shoulder
  }
  // things held: these are given as seen on screen, so that the tool drawn there sits in the hand
  const view = (k, vx, vd, z) => { const c = Math.cos(yaw), s = Math.sin(yaw); set3(H[k], -vx * s + vd * c, vx * c + vd * s, z); };
  const near = m.face > 0 ? 1 : 0;
  if (mode === 'hammer') { J.tool = near; view(near, m.face * 7, 1.6, 14.3 + 1.1 * Math.abs(Math.sin((m.act || 0) * 6.5))); }
  else if (mode === 'rod') { J.tool = near; view(near, m.face * 4.6, 1.6, 11.6); view(1 - near, m.face * 3.2, 2.6, 10.2); }
  else if (mode === 'can') { J.tool = near; view(near, m.face * 6.2, 1.6, 10.6 - (m.act > 0 ? 1 : 0)); }
  else if (mode === 'walk' && m.task && m.task.type === 'construct') { J.tool = near; set3(H[near], SH[near][0] * 0.7, SH[near][1] + 1.2, SH[near][2] + 5.4); }       // a plank on one shoulder
  if ((mode === 'walk' || mode === 'idle') && m.hand && m.hand.length) for (let k = 0; k < 2; k++) set3(H[k], (k ? 1 : -1) * (R_SW + 0.9), SH[k][1] + 1.9, SH[k][2] + 5.2);    // steadying the stack on its head
  for (let k = 0; k < 2; k++) {
    const s = k ? 1 : -1, up = H[k][2] > SH[k][2];
    ik2(J.hip[k], F[k], R_LEG, R_LEG, hintLx, hintLy, hintLz, J.knee[k]);
    ik2(SH[k], H[k], R_ARM1, R_ARM2, up ? s : s * 0.5, up ? -0.3 : -1, up ? -0.5 : -0.2, J.el[k]);
  }
}

// ---------------------------------------------------------------- painting it
const _parts = []; for (let i = 0; i < 24; i++) _parts.push({ d: 0, k: 0, a: null, b: null, r: 0, rx: 0, ry: 0, img: null });
let _np = 0, _cy = 1, _sy = 0;
const vX = p => p[1] * _cy - p[0] * _sy, vD = p => p[1] * _sy + p[0] * _cy, vY = p => (p[1] * _sy + p[0] * _cy) * RIG_KY - p[2];
// RIG_GROW below 1 shows a figure still being put together: each part has a moment (th) at which it pops into place
let RIG_GROW = 1, _pth = 0;
const growScale = th => { if (RIG_GROW >= 1) return 1; const u = (RIG_GROW - th) / 0.07; return u <= 0 ? 0 : u >= 1 ? 1 : u + 0.28 * Math.sin(u * Math.PI); };
function pBall(p, rx, ry, img, bias, ox) { const q = _parts[_np++]; q.th = _pth; q.k = 0; q.a = p; q.rx = rx; q.ry = ry; q.img = img; q.d = vD(p) + (bias || 0); q.r = ox || 0; }
function pLimb(a, b, r, img, bias) { const q = _parts[_np++]; q.th = _pth; q.k = 1; q.a = a; q.b = b; q.r = r; q.img = img; q.d = (vD(a) + vD(b)) / 2 + (bias || 0); }
// draw the solved model at the origin of ctx, turned to yaw
function rigPaint(ctx, m, yaw, headScale) {
  const pal = rigPal(m.col);
  _cy = Math.cos(yaw); _sy = Math.sin(yaw); _np = 0;
  const side = Math.abs(_sy), flip = _cy < 0 ? -1 : 1;
  for (let k = 0; k < 2; k++) {
    _pth = 0.02 + k * 0.03; pBall(J.foot[k], 1.8 + 0.9 * Math.abs(_cy), 1.7, pal.foot, 0.1, 1.0 * _cy);
    _pth = 0.11 + k * 0.03; pLimb(J.knee[k], J.foot[k], 1.6, pal.shin, 0); _pth = 0.2 + k * 0.03; pLimb(J.hip[k], J.knee[k], 1.9, pal.thigh, 0);
    _pth = 0.56 + k * 0.03; pLimb(J.sh[k], J.el[k], 1.6, pal.arm1, 0.3 * (k ? 1 : -1) * _cy); _pth = 0.64 + k * 0.03; pLimb(J.el[k], J.hand[k], 1.4, pal.arm2, 0.3 * (k ? 1 : -1) * _cy);
    _pth = 0.72 + k * 0.03; pBall(J.hand[k], 1.8, 1.8, pal.hand, 0.5 * (k ? 1 : -1) * _cy + 0.2, 0);
  }
  _pth = 0.3; pBall(J.pel, Math.hypot(4.2 * side, 3.5 * _cy), 3.2, pal.pelvis, 0, 0);
  const chestRx = Math.hypot(5.0 * side, 3.9 * _cy);
  _pth = 0.42; pBall(J.che, chestRx, 5.2, pal.body, 0.05, 0);
  const oq = _parts[_np++]; oq.k = 3; oq.th = 0.92; oq.d = vD(J.che) + 0.06;
  if (pal.fit === 2 && _sy > 0.1) { const aq = _parts[_np++]; aq.k = 4; aq.th = 0.92; aq.d = vD(J.pel) + 5; }
  const hp = _parts[_np++]; hp.k = 2; hp.th = 0.82; hp.a = J.head; hp.d = vD(J.head) + 0.4;
  _pth = 0;
  for (let i = 1; i < _np; i++) { const q = _parts[i]; let j = i - 1; while (j >= 0 && _parts[j].d > q.d) { _parts[j + 1] = _parts[j]; j--; } _parts[j + 1] = q; }
  rigBase(ctx);
  for (let i = 0; i < _np; i++) {
    const q = _parts[i], gs = growScale(q.th);
    if (gs <= 0) continue;
    if (q.k === 0) { const x = vX(q.a) + q.r, y = vY(q.a), rx = q.rx * RIG_B * gs, ry = q.ry * RIG_B * gs, s = q.img; if (_dirty) flat(ctx); ctx.drawImage(s.c, s.x, s.y, s.w, s.h, x - rx, y - ry, rx * 2, ry * 2); }
    else if (q.k === 1) limbBlit(ctx, q.img, vX(q.a), vY(q.a), vX(q.b), vY(q.b), q.r * RIG_B * gs);
    else if (q.k === 3) paintOutfit(ctx, pal, chestRx);
    else if (q.k === 4) paintApron(ctx);
    else {
      const x = vX(J.head), y = vY(J.head), hs = (headScale || 1) * gs, produce = m.crop !== 'founder' && !!ICON_DRAW[m.crop];
      if (produce) { const k = 0.44 * hs * 36; flipBlit(ctx, headCell(m.crop), x, y - 0.6, flip, -k / 2, -k / 2, k, k); }
      else { const r = 5.2 * hs * RIG_B; flat(ctx); blit(ctx, pal.head, x - r, y - r, r * 2, r * 2); }
      if (m.hat && HAT_DRAW[m.hat]) { const h = hatSprite(m.hat); flipBlit(ctx, hatCell(h), x, y - (produce ? 2.4 : 0.6) * hs, flip, -h.ax * hs, -h.ay * hs, h.w * hs, h.h * hs); }
    }
  }
  flat(ctx);
}
// which way the model is turned: the way it is walking, or three-quarters towards the camera when it stands
const _rigS = new WeakMap();
function rigYaw(m, P, mode) {
  let want;
  if (mode === 'walk') { const L = lookOf(m); want = L.a + (m.gait === 'moonwalk' ? Math.PI : 0); }
  else if (mode === 'sit') want = Math.PI / 2;
  else { const a = mode === 'hammer' || mode === 'rod' || mode === 'can' ? 0.25 : 0.66; want = m.face > 0 ? a : Math.PI - a; }
  if (mode === 'rod' && m.task && BMAP[m.task.b]) { const p = dockStand(BMAP[m.task.b]); if (p.dy) want = p.dy > 0 ? (m.face > 0 ? 1.0 : Math.PI - 1.0) : (m.face > 0 ? -0.6 : Math.PI + 0.6); }      // turned to the water
  let st = _rigS.get(m); const now = window.R && R.time || 0;
  if (!st) { st = { yaw: want, t: now }; _rigS.set(m, st); }
  const dt = Math.max(0, Math.min(0.1, now - st.t)); st.t = now;
  let d = (want - st.yaw) % RIG_TAU; if (d > Math.PI) d -= RIG_TAU; if (d < -Math.PI) d += RIG_TAU;
  st.yaw += dt >= 0.1 ? d : d * Math.min(1, dt * 13);
  return st.yaw + (P.spin || 0);
}
// a Minifolk standing still, for portraits and icons
function rigStill(ctx, col, crop, hat, yaw, kid) {
  const m = { col, crop, hat, face: 1, bob: 1.1, moving: false, act: 0, hand: [], task: null, path: [], gait: 'walk', kid: kid ? 1 : 0 }, P = { bob: 0, lift: 0, spin: 0 };
  rigSolve(m, P, 'idle', yaw); rigPaint(ctx, m, yaw, kid ? 1.2 : 1);
}

// ---------------------------------------------------------------- in the world
drawMinifolk = function (ctx, m, t) {
  const P = gaitPose(m), bob = P.bob + P.lift, mode = rigMode(m, P), yaw0 = rigYaw(m, P, mode);
  const shx = (9 - Math.min(4, bob) * 0.5) * P.shadow * (9.2 / 9), shy = 3.5 * P.shadow * (3.7 / 3.5);
  if (P.shadow < 0.99) { ctx.globalAlpha = Math.max(0, P.shadow); blit(ctx, shadowCell(), m.x - shx, m.y + 2 - shy, shx * 2, shy * 2); ctx.globalAlpha = 1; }
  else blit(ctx, shadowCell(), m.x - shx, m.y + 2 - shy, shx * 2, shy * 2);
  if (m.gait === 'slide' && m.moving && Math.random() < 0.06 * R.q.parts) addPart({ type: 'poof', x: m.x - Math.cos(yaw0) * 8, y: m.y + 1, max: 0.5, size: 4 });
  rigSolve(m, P, mode, yaw0 + 0);
  const yaw = yaw0 + J.yawAdd;
  if (J.yawAdd) rigSolve(m, P, mode, yaw);
  ctx.save(); ctx.translate(m.x, m.y + 2 - bob); if (P.tilt) ctx.rotate(P.tilt); if (P.sq !== 1) ctx.scale(1 / P.sq, P.sq);
  rigPaint(ctx, m, yaw, m.kid ? 1.2 : 1);
  // what it is holding goes in its hand
  if (J.tool >= 0) {
    const hx = vX(J.hand[J.tool]), hy = vY(J.hand[J.tool]);
    if (mode === 'rod') { ctx.beginPath(); ctx.moveTo(hx - m.face * 2, hy + 2); ctx.lineTo(m.face * 16, -30); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke(); ctx.beginPath(); ctx.moveTo(hx - m.face * 2, hy + 2); ctx.lineTo(m.face * 16, -30); ctx.strokeStyle = '#c8945a'; ctx.lineWidth = 1.2; ctx.stroke(); }
    else if (mode === 'can') { ctx.save(); ctx.translate(hx + m.face * 1.5, hy + 1); ctx.scale(m.face, 1); if (m.task.type === 'water' && m.act > 0) ctx.rotate(0.6); drawSprite(ctx, ART.icons.ui_can, -6, -6, 0.4); ctx.restore(); }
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
};
// anything that still asks for the old flat sprite (the visitor by the Market) gets a picture of the model
minifolkSprite = function (col) {
  return makeSprite(30, 34, 15, 31, g => rigStill(g, col, 'founder', null, 0.72), { sticker: false, grain: false, S: Math.max(2, ART.S) });
};
UI_ICON.minifolk = function (g) { g.translate(16, 29.5); g.scale(1.0, 1.0); rigStill(g, '#e8a04a', 'founder', null, 0.9); };
;(window.__stage = window.__stage || []).push('minifolk.js loaded');
