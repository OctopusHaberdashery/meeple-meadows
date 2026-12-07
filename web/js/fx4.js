// Minifolk Meadows — feel, part 4: ruins rising back into shape, and what a restored one does afterwards.
'use strict';

const _db9 = drawBuilding;
drawBuilding = function (ctx, b, t, dt) {
  if (!isRuin(b) || (!b.restored && !b.fix)) { _db9(ctx, b, t, dt); return; }
  const bx = (b.x + 1) * T, by = (b.y + 2) * T, key = 'b_' + b.type;
  if (b.fix) {
    // the old shape, with the new one rising through it from the ground up, behind scaffolding
    _db9(ctx, b, t, dt);
    const f = Math.min(1, b.fix.p / b.fix.need), s = restoredSprite(b.type), cut = by + 4 - 112 * f;
    ctx.save(); ctx.beginPath(); ctx.rect(bx - s.ax, cut, s.w, by + 8 - cut); ctx.clip(); drawSprite(ctx, s, bx, by); ctx.restore();
    for (const x of [-44, 44]) woodBeam(ctx, bx + x, by + 2, bx + x, by - 86, 1.5, '#b8884a');
    for (let k = 1; k <= 3; k++) { const y = by - k * 26; if (y > cut - 16) woodBeam(ctx, bx - 47, y, bx + 47, y + (k % 2 ? 2 : -2), 1.4, k % 2 ? '#c89858' : '#b8884a'); }
    if (Math.random() < 0.08 * R.q.parts) addPart({ type: 'poof', x: bx + (Math.random() - 0.5) * 70, y: cut + 4, max: 0.6, size: 4 });
    return;
  }
  const keep = buildingSprite(b.type);
  ART.sprites[key] = restoredSprite(b.type);
  try { _db9(ctx, b, t, dt); } finally { ART.sprites[key] = keep; }
  const night = sunInfo().night, pq = R.q.parts;
  switch (b.type) {
    case 'lm_cottage':
      if (Math.random() < 0.04 * pq) addPart({ type: 'smoke', x: bx + 28, y: by - 96, vy: -14, vx: 4, max: 3, size: 5 });
      if (night > 0.05) { ctx.globalAlpha = night * 0.5; ell(ctx, bx + 3, by - 28, 13, 11, '#ffd870'); ctx.globalAlpha = 1; }
      break;
    case 'lm_stones': {
      const k = 0.5 + 0.5 * Math.sin(t * 1.6 + b.id);
      ctx.globalAlpha = 0.18 + 0.2 * k + night * 0.2; ell(ctx, bx, by - 12, 11 + k * 3, 5 + k, '#aef4fb'); ctx.globalAlpha = 1;
      if (Math.random() < 0.05 * pq) addPart({ type: 'spark', x: bx + (Math.random() - 0.5) * 70, y: by - 10 - Math.random() * 50, vy: -14, max: 1.2, size: 3 + Math.random() * 2 });
      break;
    }
    case 'lm_boat': if (night > 0.05) { ctx.globalAlpha = night * 0.55; ell(ctx, bx + 34, by - 27, 9, 9, '#ffe48a'); ctx.globalAlpha = 1; } break;
    case 'lm_tree': if (night > 0.05) { ctx.globalAlpha = night * 0.5; for (const [x, y] of [[-30, -64], [28, -66], [-6, -86], [12, -70], [0, -46]]) ell(ctx, bx + x, by + y, 7, 7, '#ffe48a'); ctx.globalAlpha = 1; } break;
    case 'lm_shrine': flame(ctx, bx - 3, by - 23.5, t + 1, 0.26); flame(ctx, bx + 3, by - 23.5, t + 2, 0.26); break;
  }
};
const _oe9 = R.onEvent;
R.onEvent = function (e) {
  switch (e.t) {
    case 'mat': { const x = (e.i % MW) * T + T / 2, y = ((e.i / MW) | 0) * T + T / 2; addPart({ type: 'float', x: x + 10, y: y - 6, vy: -26, max: 1.2, icon: e.id, text: '+' + e.n }); break; }
    case 'fixstart': FX.pop('b' + e.b, 'bounce', 0.6, 0.12); break;
    case 'restored': {
      const b = BMAP[e.b]; if (!b) break;
      const bx = (b.x + 1) * T, by = (b.y + 2) * T;
      FX.pop('b' + b.id, 'bounce', 0.9, 0.2); dustRing(bx, by, 110, 16);
      for (let k = 0; k < 26; k++) addPart({ type: 'spark', x: bx + (Math.random() - 0.5) * 100, y: by - 10 - Math.random() * 90, max: 1.2 + Math.random() * 0.6, size: 5 + Math.random() * 3 });
      break;
    }
  }
  _oe9(e);
};
;(window.__stage = window.__stage || []).push('fx4.js loaded');
