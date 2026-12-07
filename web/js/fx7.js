// Minifolk Meadows — effects, part 7: what v3.0 adds to the picture. Villagers and donkey carts, the plaques that
// show a workshop's improvements, fences and hedges that turn to follow a line, the sundial's shadow, and the
// meadow dressed up for festivals and market day.
'use strict';

// ---------------------------------------------------------------- villagers and carts take their place in the scene
function drawCart(ctx, c, t) {
  const mv = c.moving, ph = c.bob * 9, keys = Object.keys(c.load);
  ctx.save(); ctx.translate(c.x - c.face * 2, c.y + 5); ctx.scale(c.face, 1);
  ell(ctx, -1, 1, 27, 3.4, 'rgba(20,30,10,0.25)');
  // shafts, then the bed of the cart
  ctx.beginPath(); ctx.moveTo(-8, -10); ctx.lineTo(13, -11.5); ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 1.7; ctx.stroke();
  rrect(ctx, -27, -18, 20, 10.5, 1.6); ctx.fillStyle = '#b8864a'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-20.5, -18); ctx.lineTo(-20.5, -7.5); ctx.moveTo(-13.5, -18); ctx.lineTo(-13.5, -7.5); ctx.strokeStyle = rgba(INK, 0.45); ctx.lineWidth = 0.6; ctx.stroke();
  for (let k = 0; k < Math.min(2, keys.length); k++) if (ART.icons[keys[k]]) drawSprite(ctx, ART.icons[keys[k]], -21.5 + k * 8.5, -19 - (keys.length > 2 ? 1 : 0), 0.44);
  if (keys.length > 2) { rrect(ctx, -25, -22, 16, 5, 2); ctx.fillStyle = '#e6d8b0'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.6; ctx.stroke(); }
  // wheel
  const wr = 5.6, wa = mv ? ph * 0.8 : 0;
  ctx.beginPath(); ctx.arc(-17, -4.6, wr, 0, 6.29); ctx.fillStyle = '#9a7848'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.1; ctx.stroke();
  ctx.beginPath(); for (let k = 0; k < 4; k++) { const a = wa + k * Math.PI / 4; ctx.moveTo(-17 - Math.cos(a) * wr, -4.6 - Math.sin(a) * wr); ctx.lineTo(-17 + Math.cos(a) * wr, -4.6 + Math.sin(a) * wr); } ctx.strokeStyle = rgba(INK, 0.7); ctx.lineWidth = 0.6; ctx.stroke();
  ell(ctx, -17, -4.6, 1.5, 1.5, '#5a3a22');
  // the donkey
  const sw = mv ? Math.sin(ph) * 2.2 : 0, up = mv ? Math.abs(Math.sin(ph)) * 0.8 : 0;
  ctx.translate(0, -up);
  ctx.fillStyle = '#857a6e'; ctx.strokeStyle = INK; ctx.lineWidth = 0.7;
  for (const [lx, o] of [[2.4, sw], [5.4, -sw], [13.4, -sw], [16.4, sw]]) { ctx.fillRect(lx - 1.1 + o * 0.5, -7.5, 2.2, 7.5 + up); ctx.strokeRect(lx - 1.1 + o * 0.5, -7.5, 2.2, 7.5 + up); }
  ctx.beginPath(); ctx.moveTo(0.6, -15); ctx.quadraticCurveTo(-2.6 + Math.sin(t * 2 + c.id) * 0.9, -11, -1.4, -6.5); ctx.stroke();
  rrect(ctx, 0, -18, 19.5, 11, 4.6); ctx.fillStyle = '#9c9084'; ctx.fill(); ctx.stroke();
  ell(ctx, 9.5, -8.6, 6.2, 1.5, '#cfc6ba');
  ctx.fillStyle = '#b5573f'; ctx.fillRect(11.5, -18.2, 2.2, 10.8);
  ctx.beginPath(); ctx.moveTo(15, -17); ctx.lineTo(19.5, -25.5); ctx.lineTo(25, -23); ctx.lineTo(19.6, -12.5); ctx.closePath(); ctx.fillStyle = '#9c9084'; ctx.fill(); ctx.stroke();
  for (const ex of [0, 2.6]) { ctx.beginPath(); ctx.moveTo(19.2 + ex, -27.2); ctx.lineTo(17.4 + ex, -35.5); ctx.lineTo(21.4 + ex, -27.6); ctx.closePath(); ctx.fillStyle = ex ? '#9c9084' : '#7d7268'; ctx.fill(); ctx.stroke(); }
  rrect(ctx, 18.2, -28.4, 10.8, 6.8, 3.1); ctx.fillStyle = '#9c9084'; ctx.fill(); ctx.stroke();
  rrect(ctx, 25, -27, 5.2, 5.4, 2.3); ctx.fillStyle = '#e6dfd4'; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(16.2, -18.5); ctx.lineTo(19.8, -26); ctx.strokeStyle = '#4a4038'; ctx.lineWidth = 1.7; ctx.stroke();
  ctx.restore();
}
const _col12 = FX.collect;
FX.collect = function (list, x0, y0, x1, y1) {
  _col12(list, x0, y0, x1, y1);
  const vis = (x, y, m) => x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m * 1.6;
  for (const v of VILL.values()) if (v.S === S && v.vs !== 'home' && vis(v.x, v.y, 60)) list.push({ y: v.y + 6, k: 3, m: v });
  for (const c of CARTS.values()) if (c.S === S && vis(c.x, c.y, 80)) list.push({ y: c.y + 8, k: 6, f: c.draw || (c.draw = (ctx, t) => drawCart(ctx, c, t)) });
};

// ---------------------------------------------------------------- buildings
const FLAGS = ['#e8463a', '#f2c23a', '#4f8ab0', '#6aa84a', '#b05a9a'];
const buntingStamp = () => stamp('bunting', 92, 21, 46, 2, 3, g => {
  g.beginPath(); g.moveTo(-44, 0); g.quadraticCurveTo(0, 12, 44, 0); stroke(g, '#6a4a2a', 0.8);
  for (let k = 0; k < 9; k++) { const u = (k + 0.5) / 9, x = -44 + 88 * u, y = 2 * u * (1 - u) * 12; g.beginPath(); g.moveTo(x - 3.8, y - 0.4); g.lineTo(x + 3.8, y - 0.4); g.lineTo(x, y + 8.4); g.closePath(); g.fillStyle = FLAGS[k % FLAGS.length]; g.fill(); stroke(g, INK, 0.5); }
});
const pipStamp = (n, full) => stamp('pips' + n + (full ? 'f' : ''), 5 + n * 4.4, 8, 0, 0, 4, g => {
  rrect(g, 0.4, 0.4, 4.2 + n * 4.4, 7.2, 2.2); g.fillStyle = full ? '#f4d870' : '#6a4630'; g.fill(); stroke(g, INK, 0.7);
  for (let k = 0; k < n; k++) ell(g, 4.7 + k * 4.4, 4, 1.55, 1.55, full ? '#fff6c8' : '#f2c23a', full ? '#a8782a' : '#3a2010', 0.4);
});
const fenceNS = () => stamp('fenceNS', 12, T + 30, 6, T + 28, 3, g => {
  g.fillStyle = 'rgba(20,30,10,0.16)'; g.fillRect(1, -T + 2, 4, T - 3);
  g.fillStyle = '#e6dcc6'; g.fillRect(-1.6, -T - 12, 3.2, T + 4); g.strokeStyle = rgba(INK, 0.6); g.lineWidth = 0.5; g.strokeRect(-1.6, -T - 12, 3.2, T + 4);
  for (let k = 0; k < 6; k++) { const y = -T + 5 + k * (T - 9) / 5; g.beginPath(); g.moveTo(-3.2, y); g.lineTo(-3.2, y - 19.5); g.lineTo(0, y - 23.5); g.lineTo(3.2, y - 19.5); g.lineTo(3.2, y); g.closePath(); g.fillStyle = lgrad(g, -3.2, 0, 3.2, 0, ['#ffffff', '#f2ead8', '#d8ccb4']); g.fill(); stroke(g, INK, 0.8); }
});
const hedgeNS = () => stamp('hedgeNS', 30, T + 24, 15, T + 22, 3, g => {
  rrect(g, -13, -T - 18, 26, T + 14, 9); g.fillStyle = lgrad(g, 0, -T - 18, 0, -4, ['#5fae4a', '#458f3a', '#2f6e2c']); g.fill(); stroke(g, INK, 1);
  const r = mulberry(22);
  for (let k = 0; k < 40; k++) { const x = -10 + r() * 20, y = -T - 14 + r() * (T + 6); leaf(g, x, y, r() * 6.28, 3.6, 1.8, r() < 0.5 ? '#6fc058' : '#3f8636', false); }
});
const _sameAt = (b, dx, dy) => { const x = b.x + dx, y = b.y + dy; if (!inMap(x, y)) return false; const o = BMAP[OCC[idx(x, y)]]; return !!o && o.type === b.type; };
const runsNS = b => (_sameAt(b, 0, -1) || _sameAt(b, 0, 1)) && !_sameAt(b, -1, 0) && !_sameAt(b, 1, 0);
const dressedUp = () => !!(festNow() || marketToday());
let _dress = false, _dressT = -9, _night12 = 0;
const _db12 = drawBuilding;
drawBuilding = function (ctx, b, t, dt) {
  const type = b.type;
  if ((type === 'fence' || type === 'hedge') && runsNS(b)) { stampAt(ctx, type === 'fence' ? fenceNS() : hedgeNS(), (b.x + 0.5) * T, (b.y + 1) * T); return; }
  _db12(ctx, b, t, dt);
  if (b.of) return;
  const d = BUILDINGS[type], bx = (b.x + d.w / 2) * T, by = (b.y + d.h) * T;
  if (R.time - _dressT > 1) { _dressT = R.time; _dress = dressedUp(); _night12 = sunInfo().night; }
  if (b.up && SHOP_UP[type]) {
    const n = shopUpTotal(b);
    if (n > 0) { const max = SHOP_UP[type].reduce((a, u) => a + u.max, 0); stampAt(ctx, pipStamp(Math.min(n, 8), n >= max), bx - d.w * T / 2 + 3, by - 12); }
  }
  switch (type) {
    case 'sundial':
      if (_night12 < 0.5) { const a = Math.PI * (1 + (S.day - 0.25) / 0.5); ctx.beginPath(); ctx.moveTo(bx, by - 29.6); ctx.lineTo(bx + Math.cos(a) * 9.5, by - 29.6 + Math.sin(a) * 3.5); ctx.strokeStyle = `rgba(40,30,20,${0.5 * (1 - _night12 * 2)})`; ctx.lineWidth = 1.3; ctx.stroke(); }
      break;
    case 'market':
      if (_dress) stampAt(ctx, buntingStamp(), bx, by - 96);
      if (marketToday()) {       // a pennant goes up on market day
        const px = bx + 37, py = by - 70, w = Math.sin(t * 5 + b.id) * 2.5;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 44); ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(px, py - 44); ctx.quadraticCurveTo(px + 9, py - 43 + w, px + 20, py - 38 + w); ctx.quadraticCurveTo(px + 9, py - 35 + w * 0.5, px, py - 32); ctx.closePath(); ctx.fillStyle = marketOpen() ? '#e8463a' : '#b8a890'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.7; ctx.stroke();
      }
      break;
    case 'storehouse': if (_dress) stampAt(ctx, buntingStamp(), bx, by - 60); break;
    case 'house':
      if (_dress) stampAt(ctx, buntingStamp(), bx, by - 51, 0.8);
      if (Math.random() < 0.025 * R.q.parts && (_night12 > 0.3 || S.day < 0.36)) addPart({ type: 'smoke', x: bx + 19, y: by - 100, vy: -14, vx: 4, max: 3, size: 5 });
      break;
  }
};

// ---------------------------------------------------------------- festival skies
const KITE_COL = [['#e8463a', '#f2c23a'], ['#4f8ab0', '#fffaf0'], ['#6aa84a', '#f2c23a'], ['#b05a9a', '#fffaf0'], ['#f29a3a', '#4f8ab0']];
const kiteStamp = k => stamp('kite' + k, 22, 46, 11, 15, 3, g => {
  const [a, c] = KITE_COL[k];
  g.beginPath(); g.moveTo(0, 13); g.quadraticCurveTo(5, 19, -1, 24); g.quadraticCurveTo(-5, 27, 1, 30); stroke(g, '#6a4a2a', 0.6);
  for (const [x, y] of [[2.6, 18.5], [-2.2, 24.6], [0.4, 29.6]]) { g.beginPath(); g.moveTo(x - 2.6, y - 1.6); g.lineTo(x + 2.6, y + 1.6); g.lineTo(x + 2.6, y - 1.6); g.lineTo(x - 2.6, y + 1.6); g.closePath(); g.fillStyle = c; g.fill(); stroke(g, INK, 0.4); }
  g.beginPath(); g.moveTo(0, -14); g.lineTo(9.5, -3); g.lineTo(0, 13); g.lineTo(-9.5, -3); g.closePath(); g.fillStyle = a; g.fill();
  g.beginPath(); g.moveTo(0, -14); g.lineTo(9.5, -3); g.lineTo(0, -3); g.closePath(); g.fillStyle = c; g.fill();
  g.beginPath(); g.moveTo(0, -3); g.lineTo(0, 13); g.lineTo(-9.5, -3); g.closePath(); g.fillStyle = shade(a, -0.18); g.fill();
  g.beginPath(); g.moveTo(0, -14); g.lineTo(9.5, -3); g.lineTo(0, 13); g.lineTo(-9.5, -3); g.closePath(); stroke(g, INK, 0.8);
  g.beginPath(); g.moveTo(0, -14); g.lineTo(0, 13); g.moveTo(-9.5, -3); g.lineTo(9.5, -3); stroke(g, rgba(INK, 0.5), 0.5);
});
const lanternStamp = () => stamp('skylantern', 14, 18, 7, 9, 4, g => {
  g.beginPath(); g.moveTo(-4.4, -7); g.quadraticCurveTo(-6.6, 0, -3.6, 6); g.lineTo(3.6, 6); g.quadraticCurveTo(6.6, 0, 4.4, -7); g.closePath();
  g.fillStyle = lgrad(g, 0, -7, 0, 6, ['#ffd27a', '#ffb24a', '#f2823a']); g.fill(); stroke(g, rgba('#7a3a10', 0.8), 0.6);
  ell(g, 0, 3.4, 2.6, 2.2, 'rgba(255,250,210,0.85)');
  g.fillStyle = '#7a4a2a'; g.fillRect(-3.6, 5.6, 7.2, 1.4);
});
// where the sky lanterns are just now: [x, y, how bright]; they rise from about the market and the houses
const _lan = [];
function lanternSpots(t) {
  _lan.length = 0;
  const mk = S.buildings.find(b => b.type === 'market'); if (!mk) return _lan;
  const homes = villageHomes(), N = 16;
  for (let k = 0; k < N; k++) {
    const from = homes.length && k % 3 === 0 ? homes[(k / 3 | 0) % homes.length] : mk;
    const ph = (t / 46 + hash2(k, 9, 3)) % 1, sx = (from.x + 1) * T + (hash2(k, 7, 3) - 0.5) * (from === mk ? 900 : 160), sy = (from.y + 1) * T + (hash2(k, 8, 3) - 0.5) * (from === mk ? 520 : 100);
    _lan.push([sx + Math.sin(t * 0.4 + k) * 9 + ph * 46, sy - 16 - ph * 430, Math.min(1, ph * 9, (1 - ph) * 4)]);
  }
  return _lan;
}
const _air12 = FX.air;
FX.air = function (ctx, t, dt, x0, y0, x1, y1) {
  _air12(ctx, t, dt, x0, y0, x1, y1);
  const f = festNow(); if (!f) return;
  if (f.id === 'kite') {
    const sun = sunInfo(); if (sun.night > 0.6) return;
    const mk = S.buildings.find(b => b.type === 'market'); if (!mk) return;
    const kids = S.kids || [];
    ctx.globalAlpha = 1 - sun.night;
    for (let k = 0; k < 5; k++) {
      const kid = kids[k], ax = kid ? kid.x : (mk.x + 1) * T + (hash2(k, 1, 5) - 0.5) * 820, ay = kid ? kid.y - 12 : (mk.y + 1) * T + (hash2(k, 2, 5) - 0.5) * 460;
      const kx = ax + 70 + Math.sin(t * 0.5 + k * 1.7) * 30 + k * 6, ky = ay - 190 - k * 16 + Math.cos(t * 0.7 + k * 2.1) * 14;
      if (kx < x0 - 160 || kx > x1 + 160 || ky > y1 + 260 || ay < y0 - 60) continue;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(ax + 50, ay - 40, kx, ky + 6); ctx.strokeStyle = 'rgba(255,250,240,0.7)'; ctx.lineWidth = 0.6; ctx.stroke();
      ctx.save(); ctx.translate(kx, ky); ctx.rotate(0.5 + Math.sin(t * 1.3 + k) * 0.16); stampAt(ctx, kiteStamp(k), 0, 0); ctx.restore();
    }
    ctx.globalAlpha = 1;
  } else if (f.id === 'lantern') {
    const night = sunInfo().night; if (night < 0.08) return;
    const s = lanternStamp();
    for (const [x, y, a] of lanternSpots(t)) { if (x < x0 - 20 || x > x1 + 20 || y < y0 - 20 || y > y1 + 20) continue; ctx.globalAlpha = a * Math.min(1, night * 2.5); stampAt(ctx, s, x, y); }
    ctx.globalAlpha = 1;
  }
};
// lit windows in the village at night, and the glow of the sky lanterns
const _dl12 = drawLights;
drawLights = function (ctx, night, t) {
  _dl12(ctx, night, t);
  const f = festNow(), lan = !!f && f.id === 'lantern', homes = villageHomes();
  if (!lan && !homes.length) return;
  ctx.globalCompositeOperation = 'lighter';
  const L = (wx, wy, r, col, a) => {
    const p = R.worldToScreen(wx, wy), rr = r * R.cam.z * R.pr, px = p.x * R.pr, py = p.y * R.pr;
    if (px < -rr || py < -rr || px > R.cv.width + rr || py > R.cv.height + rr) return;
    ctx.globalAlpha = Math.max(0, Math.min(1, a * night)); stampAt(ctx, glowCell(col), px, py, rr);
  };
  for (const b of homes) { const bx = (b.x + 1) * T, by = (b.y + 2) * T; L(bx - 22, by - 42, 30, '#ffc860', 0.42); L(bx + 22, by - 42, 30, '#ffc860', 0.42); }
  if (lan) for (const [x, y, a] of lanternSpots(t)) L(x, y, 36, '#ffb050', 0.6 * a);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
};

// ---------------------------------------------------------------- things that happen
const _oe12 = R.onEvent;
R.onEvent = function (e) {
  _oe12(e);
  switch (e.t) {
    case 'settled': FX.pop('b' + e.b, 'bounce', 0.5, 0.08); break;
    case 'shopup': FX.pop('b' + e.b, 'bounce', 0.4, 0.07); break;
    case 'cart': if (e.k === 'unload' && e.n) addPart({ type: 'float', x: e.x, y: e.y - 30, vy: -22, max: 1.5, icon: 'ui_barn', text: '+' + fmt(e.n) }); break;
  }
};
;(window.__stage = window.__stage || []).push('fx7.js loaded');
