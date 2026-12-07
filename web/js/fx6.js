// Minifolk Meadows — feel, part 6: how a Minifolk is made.
// The twenty seconds the Creator takes are a little show in three acts:
//   1. the chosen produce comes sailing over from the storehouse, one piece after another, and drops down the funnel;
//   2. the Creator stirs: its window swirls in the colour of the crop and coloured puffs rise from the funnel;
//   3. the produce streams out of the glowing door, circles the doormat faster and tighter, and is drawn into a
//      body that builds from the feet up (feet, legs, hips, chest, arms, hands, and last of all the head), then the
//      clothes snap on in a flash, the new Minifolk stretches, and it is the very same Minifolk that then walks away.
'use strict';

const MK_IN = 8, MK_FLY = 1.2, MK_OUT = 7, MK_OUT0 = 12.2, MK_GROW0 = 13.4, MK_GROW1 = 18.8;
const mkLaunch = i => 0.5 + i * 0.75, mkLeave = i => MK_OUT0 + i * 0.3;
const SHOWS = {};
function mkShow(b) {
  let s = SHOWS[b.id];
  if (!s || s.key !== b.next.id) s = SHOWS[b.id] = { key: b.next.id, t: b.t, g: 0, bits: [], seen: false };
  return s;
}
function mkSpots(b) {
  const bx = (b.x + 1) * T, by = (b.y + 2) * T;
  let i = creatorExit(b); if (i < 0) i = idx(b.x, Math.min(MH - 1, b.y + 2));
  // the produce sets out from the nearest storehouse, or from over the trees if there isn't one near
  let src = null, bd = 16 * T;
  for (const o of S.buildings) if (o.type === 'storehouse') { const d = Math.hypot((o.x + 1) * T - bx, (o.y + 1) * T - by); if (d < bd) { bd = d; src = { x: (o.x + 1) * T, y: (o.y + 2) * T - 46 }; } }
  return { bx, by, fx: bx + 30, fy: by - 113, dx: bx, dy: by - 26, wx: bx + 22, wy: by - 40, ex: (i % MW) * T + T / 2, ey: ((i / MW) | 0) * T + T / 2 + 3, src: src || { x: bx - 190, y: by - 230 } };
}
function mkIcon(ctx, crop, x, y, sc, rot, alpha) {
  const ic = ART.icons[crop]; if (!ic) return;
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); if (alpha != null) ctx.globalAlpha = alpha;
  drawSprite(ctx, ic, -16 * sc, -16 * sc, sc);
  ctx.restore();
}
const mkBit = (s, x, y, col, r, max, vx, vy) => { if (s.bits.length < 70) s.bits.push({ x, y, vx: vx || 0, vy: vy == null ? -18 : vy, t: 0, max: max || 1, col, r: r || 2.5 }); };
const mkEase = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);

// ---------------------------------------------------------------- acts one and two, and everything in the air
const _air11 = FX.air;
FX.air = function (ctx, t, dt, x0, y0, x1, y1) {
  _air11(ctx, t, dt, x0, y0, x1, y1);
  for (const b of S.buildings) {
    if (b.type !== 'creator' || !b.queue || !b.queue.length || !b.next) continue;
    const P = mkSpots(b);
    if (P.bx < x0 - 260 || P.bx > x1 + 260 || P.by < y0 - 80 || P.by > y1 + 300) continue;
    const s = mkShow(b), crop = b.next.crop, col = CROP[crop] ? CROP[crop].col : '#f2c23a', bt = b.t, was = s.t > bt ? 0 : s.t;
    s.t = bt; s.seen = true;
    // act one: over the hedge and down the funnel
    for (let i = 0; i < MK_IN; i++) {
      const u = (bt - mkLaunch(i)) / MK_FLY;
      if (was < mkLaunch(i) + MK_FLY && bt >= mkLaunch(i) + MK_FLY) {      // it has just dropped in
        for (let k = 0; k < 5; k++) mkBit(s, P.fx + (Math.random() - 0.5) * 8, P.fy, k % 2 ? '#fff6c0' : col, 2, 0.5, (Math.random() - 0.5) * 30, -26 - Math.random() * 20);
        FX.pop('b' + b.id, 'bounce', 0.3, 0.05); if (onView(P.fx, P.fy)) AUDIO.sfx('plink');
      }
      if (u <= 0 || u >= 1) continue;
      const e = mkEase(u), mx = (P.src.x + P.fx) / 2 + (i % 2 ? 26 : -26), my = Math.min(P.src.y, P.fy) - 60 - (i % 3) * 16, a = 1 - e;
      const x = a * a * P.src.x + 2 * a * e * mx + e * e * P.fx, y = a * a * P.src.y + 2 * a * e * my + e * e * P.fy;
      ell(ctx, x, y + 46 * (1 - Math.abs(e - 0.5) * 0.6), 4, 1.6, 'rgba(20,30,10,0.14)');
      mkIcon(ctx, crop, x, y, 0.5 * (1 - 0.35 * e * e), u * 5 * (i % 2 ? 1 : -1), Math.min(1, u * 6));
    }
    // act two: the window swirls and the funnel puffs
    const mix = mkEase((bt - 5.5) / 1.5) * (1 - mkEase((bt - 13) / 1.2));
    if (mix > 0.01) {
      ctx.save(); ctx.beginPath(); ctx.ellipse(P.wx, P.wy, 4.1, 5.1, 0, 0, Math.PI * 2); ctx.clip();
      ctx.globalAlpha = mix; ctx.fillStyle = '#fff6d8'; ctx.fillRect(P.wx - 6, P.wy - 7, 12, 14);
      ctx.translate(P.wx, P.wy); ctx.rotate(t * 5);
      for (let k = 0; k < 3; k++) { ctx.rotate(Math.PI * 2 / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(4, -1.5, 5.5, -6); ctx.quadraticCurveTo(1.5, -4, 0, 0); ctx.fillStyle = k % 2 ? shade(col, 0.3) : col; ctx.fill(); }
      ctx.restore();
      if (Math.random() < dt * 7 * mix) mkBit(s, P.fx + (Math.random() - 0.5) * 6, P.fy - 2, Math.random() < 0.3 ? '#fff6c0' : col, 2.5 + Math.random() * 2.5, 1.5, (Math.random() - 0.5) * 8 + 5, -20);
    }
    // act three, from outside: the door blazes while the produce pours out of it
    const door = mkEase((bt - 11.6) / 1) * (1 - mkEase((bt - 19) / 0.9));
    if (door > 0.01) {
      const k = 0.75 + 0.25 * Math.sin(t * 9), gr = ctx.createRadialGradient(P.dx, P.dy, 2, P.dx, P.dy, 30);
      gr.addColorStop(0, `rgba(255,246,190,${(0.75 * door * k).toFixed(3)})`); gr.addColorStop(1, 'rgba(255,220,120,0)');
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gr; ctx.fillRect(P.dx - 32, P.dy - 32, 64, 64); ctx.restore();
    }
    // sparks and puffs
    for (let i = s.bits.length - 1; i >= 0; i--) {
      const q = s.bits[i]; q.t += dt; if (q.t >= q.max) { s.bits.splice(i, 1); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 14 * dt;
      const f = q.t / q.max; ctx.globalAlpha = (1 - f) * 0.9; ell(ctx, q.x, q.y, q.r * (0.6 + f * 0.8), q.r * (0.6 + f * 0.8), q.col);
    }
    ctx.globalAlpha = 1;
  }
};

// ---------------------------------------------------------------- act three: the body takes shape on the doormat
const MK_STEPS = [[0.03, 2], [0.12, 6], [0.21, 9], [0.3, 11], [0.42, 15], [0.57, 17], [0.73, 13], [0.82, 23], [0.92, 14]];      // when each part arrives, and how high it is
function drawMaking(ctx, t, dt) {
  const b = this.b; if (!b.next) return;
  const P = mkSpots(b), s = mkShow(b), m = b.next, crop = m.crop, col = CROP[crop] ? CROP[crop].col : '#f2c23a', bt = b.t;
  const g = mkEase((bt - MK_GROW0) / (MK_GROW1 - MK_GROW0)), done = bt >= MK_GROW1, x = P.ex, y = P.ey;
  // the ring on the ground
  const ring = mkEase((bt - MK_OUT0) / 0.8) * (1 - mkEase((bt - 19.2) / 0.7));
  if (ring > 0.01) {
    ctx.save(); ctx.globalAlpha = ring * 0.5; ell(ctx, x, y + 2, 17, 6.4, col); ctx.globalAlpha = ring * 0.8; ell(ctx, x, y + 2, 11, 4.2, '#fff6c0');
    ctx.globalAlpha = ring; ctx.strokeStyle = '#fffbe0'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 5]); ctx.lineDashOffset = -t * 30; ctx.beginPath(); ctx.ellipse(x, y + 2, 19, 7.2, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
    ctx.restore();
  }
  // the pieces of produce: out of the door, round and round, and into the body one by one
  const spin = 2.2 * (bt - MK_OUT0) + 5.5 * g * g * (bt - MK_GROW0), R0 = 17 * (1 - 0.7 * g);
  const piece = (i, front) => {
    const lt = bt - mkLeave(i); if (lt <= 0 || g >= (i + 1) / (MK_OUT + 0.6)) return;
    const a = i * Math.PI * 2 / MK_OUT + spin, sn = Math.sin(a); if ((sn >= 0) !== front) return;
    const ox = x + Math.cos(a) * R0, oy = y - 9 - 15 * g * (i / MK_OUT) + sn * R0 * 0.36, u = mkEase(lt / 0.7);
    const px = P.dx + (ox - P.dx) * u, py = P.dy + (oy - P.dy) * u - Math.sin(u * Math.PI) * 16;
    mkIcon(ctx, crop, px, py, (0.42 - 0.14 * g) * (0.86 + 0.14 * sn), a * 0.6, 1);
  };
  for (let i = 0; i < MK_OUT; i++) piece(i, false);
  if (g > 0) {
    // the figure itself, as far as it has got
    const P0 = { bob: 0, lift: 0, tilt: 0, sq: 1, spin: 0 }, yaw = 0.66, keep = m.bob, mode = done && bt > 18.95 && bt < 19.75 ? 'stretch' : 'idle';
    m.bob = bt * 1.2; m.moving = false;
    ell(ctx, x, y + 2, 9 * Math.min(1, g * 3), 3.5 * Math.min(1, g * 3), 'rgba(20,30,10,0.3)');
    ctx.save(); ctx.translate(x, y + 2);
    rigSolve(m, P0, mode, yaw);
    RIG_GROW = done ? 1 : Math.min(0.999, g); try { rigPaint(ctx, m, yaw, 1); } finally { RIG_GROW = 1; }
    if (!done) {      // still warm from the making
      const gr = ctx.createRadialGradient(0, -12, 1, 0, -12, 22); gr.addColorStop(0, `rgba(255,236,150,${(0.42 * (1 - g * 0.6)).toFixed(3)})`); gr.addColorStop(1, 'rgba(255,220,120,0)');
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gr; ctx.fillRect(-24, -36, 48, 44); ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    m.bob = keep;
    // a sparkle and a small sound as each part arrives
    for (const [th, h] of MK_STEPS) if (s.g < th && g >= th) {
      for (let k = 0; k < 6; k++) mkBit(s, x + (Math.random() - 0.5) * 16, y - h + (Math.random() - 0.5) * 5, k % 2 ? '#fff6c0' : col, 1.8, 0.55, (Math.random() - 0.5) * 34, -10 - Math.random() * 22);
      if (onView(x, y)) AUDIO.sfx(th > 0.8 ? 'pop' : 'tink');
    }
    if (s.g < 1 && g >= 1) { for (let k = 0; k < 16; k++) mkBit(s, x + (Math.random() - 0.5) * 22, y - 4 - Math.random() * 26, k % 3 ? '#fffbe0' : col, 2.2, 0.9, (Math.random() - 0.5) * 60, -30 - Math.random() * 30); if (onView(x, y)) AUDIO.sfx('twinkle'); }
  }
  s.g = g;
  for (let i = 0; i < MK_OUT; i++) piece(i, true);
  // the flash as the clothes go on
  const fl = (bt - MK_GROW1) / 0.55;
  if (fl > 0 && fl < 1) { ctx.save(); ctx.globalAlpha = (1 - fl) * 0.9; ctx.strokeStyle = '#fffbe0'; ctx.lineWidth = 3 * (1 - fl) + 0.6; ctx.beginPath(); ctx.ellipse(x, y - 12, 8 + fl * 26, 12 + fl * 22, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
}
const _col11 = FX.collect;
FX.collect = function (list, x0, y0, x1, y1) {
  _col11(list, x0, y0, x1, y1);
  for (const b of S.buildings) if (b.type === 'creator' && b.queue && b.queue.length && b.next && b.t >= MK_OUT0) {
    const P = mkSpots(b);
    if (P.ex > x0 - 60 && P.ex < x1 + 60 && P.ey > y0 - 60 && P.ey < y1 + 80) list.push({ y: P.ey + 7, k: 6, f: drawMaking, b });
  }
};
// the Minifolk that steps off the mat is the one that was just put together: no popping into being a second time
const _oe11 = R.onEvent;
R.onEvent = function (e) {
  _oe11(e);
  if (e.t !== 'minifolk' || !e.m) return;
  let shown = false;
  for (const id in SHOWS) if (SHOWS[id].key === e.m.id) { shown = SHOWS[id].seen; delete SHOWS[id]; }
  if (shown) { delete FX.born[e.m.id]; FX.cheer[e.m.id] = R.time + 1.5; }
};
;(window.__stage = window.__stage || []).push('fx6.js loaded');
