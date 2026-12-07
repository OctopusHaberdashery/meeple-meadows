// Minifolk Meadows — art, part 9: the wetland crops and their goods, landscaping pieces, the village.
'use strict';

// ---------------------------------------------------------------- icons
ICON_DRAW.watercress = function (g) {
  g.translate(16, 18);
  const pts = [[-7, -3], [-2, -8], [4, -7], [8, -2], [-5, 3], [1, 0], [6, 4], [-1, 6]];
  for (const [x, y] of pts) { g.beginPath(); g.moveTo(0, 9); g.quadraticCurveTo(x * 0.4, 5, x, y); stroke(g, '#7fb85a', 0.9); }
  pts.forEach(([x, y], k) => { blob(g, x, y, 3.6 - (k % 3) * 0.4, k % 2 ? '#5aa83a' : '#6fc04a', 0.3, -0.25); g.beginPath(); g.arc(x, y, 3.6 - (k % 3) * 0.4, 0, 6.29); stroke(g, rgba(INK, 0.75), 0.6); });
};
ICON_DRAW.reed = function (g) {
  g.translate(16, 28);
  [[-6, -22, -0.12], [0, -25, 0.02], [6, -20, 0.14]].forEach(([x, top, lean]) => {
    g.beginPath(); g.moveTo(x * 0.5, 0); g.quadraticCurveTo(x * 0.8, top * 0.5, x, top); stroke(g, '#7a9a4a', 1.4);
    g.save(); g.translate(x, top + 7); g.rotate(lean); rrect(g, -2, -6, 4, 11, 2); g.fillStyle = lgrad(g, -2, 0, 2, 0, ['#8a5a32', '#6a4226', '#4a2c18']); g.fill(); stroke(g, INK, 0.7); g.restore();
  });
  leaf(g, -2, 0, -1.95, 16, 2.2, '#8aaa52', false); leaf(g, 2, 0, -1.15, 14, 2, '#7a9a4a', false);
};
ICON_DRAW.cloudberry = function (g) {
  g.translate(16, 17);
  leaf(g, -1, -6, -2.5, 9, 4.5, '#5a8a3a'); leaf(g, 1, -6, -0.65, 9, 4.5, '#6a9a44');
  const d = [[-4, -1], [4, -1], [0, -4], [-5, 4], [5, 4], [0, 2], [0, 7.5], [-3, 7], [3, 7]];
  for (const [x, y] of d) { blob(g, x, y + 1, 3.6, '#f2a83a', 0.45, -0.3); g.beginPath(); g.arc(x, y + 1, 3.6, 0, 6.29); stroke(g, rgba('#8a4a10', 0.8), 0.6); }
  ell(g, -2, -1, 1.2, 0.8, 'rgba(255,255,255,0.65)');
};
ICON_DRAW.reedmat = function (g) {
  g.translate(16, 16); g.rotate(-0.18);
  rrect(g, -12, -8, 22, 17, 1.5); g.fillStyle = '#d2b878'; g.fill(); stroke(g, INK, 0.9);
  g.strokeStyle = rgba('#7a5a2a', 0.7); g.lineWidth = 0.7;
  for (let y = -6; y < 9; y += 2.4) { g.beginPath(); g.moveTo(-12, y); g.lineTo(10, y); g.stroke(); }
  g.strokeStyle = rgba('#5a8a3a', 0.9); g.lineWidth = 1.1;
  for (let x = -8; x < 9; x += 5.5) { g.beginPath(); g.moveTo(x, -8); g.lineTo(x, 9); g.stroke(); }
  ell(g, 11.5, 0.5, 3.2, 8.6, '#c2a660', INK, 0.9); g.beginPath(); g.arc(11.5, 0.5, 1.6, 0, 6.29); stroke(g, rgba('#7a5a2a', 0.8), 0.7);
};

// ---------------------------------------------------------------- how the wetland crops grow
GRASSY.reed = 1;
GROW.reed = function (g, v, ripe) {
  const n = 2 + Math.round(gPh(v, 0.14, 0.5) * 4), h = 6 + 21 * gSm(gPh(v, 0.14, 0.7)), head = ripe ? 1 : gPh(v, 0.62, 0.92);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 3.2, lean = (hash2(i, 3, 61) - 0.5) * 0.5, hh = h * (0.78 + hash2(i, 4, 61) * 0.22), tx = x + lean * hh * 0.5;
    leaf(g, x, 0, -Math.PI / 2 + lean * 1.6 + (i % 2 ? 0.5 : -0.5), hh * 0.7, 1.5, i % 2 ? '#86a850' : '#7a9a4a', false);
    g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + lean * 2, -hh * 0.5, tx, -hh); stroke(g, '#7a9a4a', 1);
    if (head > 0 && i % 2 === 0) { const L = 2 + 4.5 * gSm(head); g.save(); g.translate(tx, -hh + 1); g.rotate(lean * 0.6); rrect(g, -1.5, -L, 3, L + 1.5, 1.5); g.fillStyle = mix('#9aa85a', '#6a4226', ripe ? 1 : gSm(gPh(v, 0.8, 1))); g.fill(); stroke(g, rgba(INK, 0.8), 0.45); g.restore(); }
  }
};
GROW.watercress = function (g, v, ripe) {
  const s = gFol(v), n = 4 + Math.round(13 * s);
  for (let i = 0; i < n; i++) {
    const x = (hash2(i, 1, 47) - 0.5) * 19 * (0.3 + 0.7 * s), y = -0.5 - hash2(i, 2, 47) * 6.5 * s, r = 1 + 1.7 * s * (0.7 + hash2(i, 3, 47) * 0.3);
    g.beginPath(); g.moveTo(x * 0.5, 0.5); g.lineTo(x, y); stroke(g, '#86c060', 0.45);
    ell(g, x, y, r, r * 0.85, i % 3 ? '#5aa83a' : '#6fc04a', rgba(INK, 0.55), 0.35);
  }
  const fl = ripe ? 1 : gPh(v, 0.74, 0.96);
  if (fl > 0) for (let i = 0; i < 5; i++) gFlower(g, (hash2(i, 4, 47) - 0.5) * 15, -5 - hash2(i, 5, 47) * 4, 1.5, '#ffffff', '#f2e060', fl, 4);
};
GROW.cloudberry = function (g, v, ripe) {
  const s = gFol(v), n = 3 + Math.round(s * 4);
  for (let i = 0; i < n; i++) {
    const a = gFan(i, n, 0.7 + 0.6 * s), L = 2.5 + 5.5 * s, x = Math.cos(a) * L, y = -1 + Math.sin(a) * L;
    g.beginPath(); g.moveTo(0, -0.5); g.lineTo(x, y); stroke(g, '#6a8a44', 0.6);
    for (let k = -2; k <= 2; k++) leaf(g, x, y, a + k * 0.55, 1.4 + 2.6 * s, 0.9 + 1.3 * s, k % 2 ? '#5a8a3a' : '#689a44', false);      // a five-lobed leaf
  }
  const o = { p: '#ffffff', m: '#f2e060', fs: 2.3, r: 2.7, g: '#d8e0a0', mid: '#e8604a', c: '#f2a83a', draw(g2, x, y, r, col, rp) {
    for (const [dx, dy] of [[-0.55, -0.3], [0.55, -0.3], [0, -0.75], [-0.35, 0.5], [0.4, 0.5], [0, 0.05]]) { blob(g2, x + dx * r, y + dy * r, r * 0.52, col, 0.4, -0.3); g2.beginPath(); g2.arc(x + dx * r, y + dy * r, r * 0.52, 0, TAU6); stroke(g2, rgba('#7a3a10', 0.7), 0.3); }
  } };
  [[-4.4, -8], [4.2, -7.2], [0, -10.5]].forEach(([x, y], k) => { const up = gSm(gPh(v, 0.4, 0.6)); if (up > 0) { g.beginPath(); g.moveTo(x * 0.3, -1); g.lineTo(x, y * up + 1.5); stroke(g, '#7a9a4a', 0.5); } gSet(g, x, y * up, gK(v, k, 3), ripe, o); });
};

// ---------------------------------------------------------------- landscaping
// a flat patch of ground for the things that are laid, dug or filled rather than built
function swatch(g, paint) { g.save(); g.translate(0, -22); g.transform(1, 0, 0, 0.62, 0, 0); g.beginPath(); rrect(g, -20, -20, 40, 40, 5); g.save(); g.clip(); paint(g); g.restore(); rrect(g, -20, -20, 40, 40, 5); stroke(g, INK, 1.2); g.restore(); }
Object.assign(BUILD_DRAW, {
  gravel(g) { swatch(g, g2 => { g2.fillStyle = '#d9cfb8'; g2.fillRect(-20, -20, 40, 40); const r = mulberry(8); for (let k = 0; k < 60; k++) ell(g2, -20 + r() * 40, -20 + r() * 40, 1 + r() * 1.3, 0.8 + r() * 0.8, shade('#c9bda0', (r() - 0.5) * 0.5)); }); },
  brick(g) { swatch(g, g2 => { g2.fillStyle = '#e2d2bc'; g2.fillRect(-20, -20, 40, 40); for (let by = 0; by < 40; by += 6) for (let bx = -12; bx < 40; bx += 12) { g2.fillStyle = shade('#b5573f', (hash2(bx, by, 5) - 0.5) * 0.3); g2.fillRect(-20 + bx + ((by / 6) & 1) * 6 + 0.6, -20 + by + 0.6, 10.8, 4.8); } }); },
  board(g) { swatch(g, g2 => { for (let k = 0; k < 5; k++) { g2.fillStyle = shade('#b9935e', (hash2(k, 2, 9) - 0.5) * 0.24); g2.fillRect(-20, -20 + k * 8, 40, 8); g2.strokeStyle = rgba(INK, 0.5); g2.lineWidth = 0.7; g2.strokeRect(-20, -20 + k * 8, 40, 8); } }); },
  bridge(g) {
    swatch(g, g2 => { g2.fillStyle = '#5a9ac8'; g2.fillRect(-20, -20, 40, 40); for (let k = 0; k < 5; k++) { g2.fillStyle = shade('#b08a58', (hash2(k, 4, 9) - 0.5) * 0.22); g2.fillRect(-12, -20 + k * 8, 24, 8); g2.strokeStyle = rgba(INK, 0.55); g2.lineWidth = 0.7; g2.strokeRect(-12, -20 + k * 8, 24, 8); } g2.fillStyle = '#7a5a36'; g2.fillRect(-15, -20, 4, 40); g2.fillRect(11, -20, 4, 40); });
  },
  pond(g) { swatch(g, g2 => { g2.fillStyle = '#7ab648'; g2.fillRect(-20, -20, 40, 40); ell(g2, 0, 0, 16, 15, '#e2d2a0'); ell(g2, 0, 0, 13.5, 12.5, '#5a9ac8'); ell(g2, 2, 2, 8, 7, '#4a86b8'); g2.beginPath(); g2.arc(-4, -3, 4, 0.4, 6); g2.lineTo(-4, -3); g2.closePath(); g2.fillStyle = '#5aa84a'; g2.fill(); }); },
  turf(g) { swatch(g, g2 => { g2.fillStyle = '#5a9ac8'; g2.fillRect(-20, -20, 40, 40); g2.beginPath(); g2.moveTo(-20, 20); g2.lineTo(-20, -6); g2.quadraticCurveTo(0, -16, 20, 4); g2.lineTo(20, 20); g2.closePath(); g2.fillStyle = '#7ab648'; g2.fill(); stroke(g2, '#e2d2a0', 2); }); },
  fence(g) {
    for (const y of [-19, -10]) { g.fillStyle = '#efe6d2'; g.fillRect(-24, y, 48, 3); g.strokeStyle = INK; g.lineWidth = 0.7; g.strokeRect(-24, y, 48, 3); }
    for (let k = 0; k < 6; k++) { const x = -22 + k * 8.2; g.beginPath(); g.moveTo(x, -4); g.lineTo(x, -24); g.lineTo(x + 2.2, -27.5); g.lineTo(x + 4.4, -24); g.lineTo(x + 4.4, -4); g.closePath(); g.fillStyle = lgrad(g, x, 0, x + 4.4, 0, ['#ffffff', '#f2ead8', '#d8ccb4']); g.fill(); stroke(g, INK, 0.8); }
  },
  hedge(g) {
    rrect(g, -23, -34, 46, 30, 9); g.fillStyle = lgrad(g, 0, -34, 0, -4, ['#5fae4a', '#458f3a', '#2f6e2c']); g.fill(); stroke(g, INK, 1);
    const r = mulberry(21);
    for (let k = 0; k < 34; k++) { const x = -20 + r() * 40, y = -31 + r() * 24; leaf(g, x, y, r() * 6.28, 3.6, 1.8, r() < 0.5 ? '#6fc058' : '#3f8636', false); }
  },
  roses(g) {
    g.strokeStyle = '#8a6a42'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-12, -4); g.lineTo(-3, -52); g.moveTo(12, -4); g.lineTo(3, -52); g.moveTo(-9, -20); g.lineTo(9, -20); g.moveTo(-6, -36); g.lineTo(6, -36); g.stroke();
    ell(g, 0, -53, 2.6, 2.6, '#8a6a42', INK, 0.7);
    const r = mulberry(33);
    for (let k = 0; k < 26; k++) { const y = -6 - r() * 42, w = 13 * (1 - (-y - 6) / 60), x = (r() - 0.5) * 2 * w; leaf(g, x, y, r() * 6.28, 4.6, 2.3, r() < 0.5 ? '#4a9a3e' : '#3a7e32', false); }
    for (let k = 0; k < 11; k++) { const y = -8 - r() * 40, w = 12 * (1 - (-y - 6) / 62), x = (r() - 0.5) * 2 * w, c = k % 3 ? '#e03a5a' : '#f6a0b4'; blob(g, x, y, 2.9, c, 0.35, -0.3); g.beginPath(); g.arc(x, y, 2.9, 0, 6.29); stroke(g, rgba(INK, 0.7), 0.5); g.beginPath(); g.arc(x, y, 1.3, 0.5, 4.6); stroke(g, shade(c, -0.35), 0.5); }
  },
  sundial(g) {
    ell(g, 0, -6, 13, 5, '#a8a094', INK, 0.9);
    g.beginPath(); g.moveTo(-6, -8); g.lineTo(-4.5, -28); g.lineTo(4.5, -28); g.lineTo(6, -8); g.closePath(); g.fillStyle = lgrad(g, -6, 0, 6, 0, ['#d2cabb', '#b8b0a2', '#8e867a']); g.fill(); stroke(g, INK, 0.9);
    ell(g, 0, -29, 13, 5.2, '#cfc8ba', INK, 0.9); ell(g, 0, -29.6, 10.5, 3.9, '#e6e0d2');
    g.strokeStyle = rgba(INK, 0.55); g.lineWidth = 0.6; for (let k = 0; k < 9; k++) { const a = Math.PI + k / 8 * Math.PI; g.beginPath(); g.moveTo(Math.cos(a) * 8.2, -29.6 + Math.sin(a) * 3); g.lineTo(Math.cos(a) * 10, -29.6 + Math.sin(a) * 3.7); g.stroke(); }
    g.beginPath(); g.moveTo(0, -29.6); g.lineTo(0, -41); g.lineTo(6, -29.6); g.closePath(); g.fillStyle = '#c8a040'; g.fill(); stroke(g, INK, 0.8);
  },
  house(g) {
    // walls: plaster over a stone footing, with dark timbers
    g.beginPath(); g.rect(-34, -52, 68, 44); g.fillStyle = lgrad(g, -34, 0, 34, 0, ['#f8eeda', '#efe2c6', '#d6c5a2']); g.fill(); stroke(g, INK, 1);
    stoneWall(g, -34, -18, 68, 10, '#a8a094');
    g.strokeStyle = '#6a4630'; g.lineWidth = 2.6; g.beginPath(); for (const x of [-33, -11, 11, 33]) { g.moveTo(x, -52); g.lineTo(x, -18); } g.moveTo(-34, -35); g.lineTo(34, -35); g.moveTo(-33, -35); g.lineTo(-11, -19); g.moveTo(33, -35); g.lineTo(11, -19); g.stroke();
    // chimney behind the roof
    g.fillStyle = '#a4573f'; g.fillRect(14, -98, 10, 20); g.strokeStyle = INK; g.lineWidth = 0.9; g.strokeRect(14, -98, 10, 20); g.fillStyle = '#7a3f2c'; g.fillRect(12.5, -100, 13, 3.5); g.strokeRect(12.5, -100, 13, 3.5);
    // slate roof
    g.beginPath(); g.moveTo(-41, -50); g.lineTo(-24, -86); g.lineTo(24, -86); g.lineTo(41, -50); g.closePath(); g.fillStyle = lgrad(g, 0, -86, 0, -50, ['#7486a0', '#5a6a84', '#465670']); g.fill(); stroke(g, INK, 1);
    g.strokeStyle = rgba('#1a2434', 0.5); g.lineWidth = 0.6;
    for (let i = 1; i < 6; i++) { const y = -86 + i * 6, half = 24 + i * 2.85; g.beginPath(); g.moveTo(-half, y); g.lineTo(half, y); g.stroke(); for (let x = -half + (i % 2) * 4 + 3; x < half; x += 8) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 6); g.stroke(); } }
    g.beginPath(); g.moveTo(-24, -86); g.lineTo(24, -86); stroke(g, '#3a465a', 2.2);
    // door
    rrect(g, -6.5, -38, 13, 30, 2.5); g.fillStyle = lgrad(g, -6, 0, 6, 0, ['#4f8a6a', '#3f7458', '#2f5a44']); g.fill(); stroke(g, INK, 0.9);
    ell(g, 3.4, -22, 1, 1, '#e8c040', INK, 0.4); g.fillStyle = '#b8b0a2'; g.fillRect(-9, -8.5, 18, 3); g.strokeStyle = INK; g.lineWidth = 0.7; g.strokeRect(-9, -8.5, 18, 3);
    // windows with flower boxes
    for (const x of [-27.5, 16.5]) {
      g.fillStyle = '#fbf3df'; g.fillRect(x, -47, 11, 10); g.fillStyle = '#9fd0e8'; g.fillRect(x + 1.2, -45.8, 8.6, 7.6); g.strokeStyle = INK; g.lineWidth = 0.7; g.strokeRect(x, -47, 11, 10);
      g.beginPath(); g.moveTo(x + 5.5, -47); g.lineTo(x + 5.5, -37); stroke(g, '#fbf3df', 1.1);
      g.fillStyle = '#8a5a32'; g.fillRect(x - 1, -37, 13, 3.2); g.strokeRect(x - 1, -37, 13, 3.2);
      for (let k = 0; k < 4; k++) blob(g, x + 1 + k * 3.1, -38.2, 1.7, k % 2 ? '#e8344a' : '#f2c23a', 0.4, -0.2);
    }
    // a water butt and a bush
    rrect(g, 36, -24, 9, 16, 2); g.fillStyle = '#8a6a42'; g.fill(); stroke(g, INK, 0.8); g.fillStyle = '#5a5a62'; g.fillRect(36, -19, 9, 1.6); g.fillRect(36, -12, 9, 1.6);
    blob(g, -41, -11, 7, '#4f9a3e', 0.3, -0.3); g.beginPath(); g.arc(-41, -11, 7, 0, 6.29); stroke(g, INK, 0.8);
  },
  stable(g) {
    // an open-fronted timber shed
    planks(g, -38, -50, 76, 42, '#a8763f');
    g.fillStyle = '#3a2618'; g.fillRect(-30, -42, 34, 34); g.strokeStyle = INK; g.lineWidth = 0.9; g.strokeRect(-30, -42, 34, 34);
    g.fillStyle = lgrad(g, 0, -42, 0, -8, [rgba('#000', 0.55), rgba('#000', 0.1)]); g.fillRect(-30, -42, 34, 34);
    // straw on the floor, a half door, a hay rack
    for (let k = 0; k < 16; k++) { g.beginPath(); g.moveTo(-28 + k * 2, -8); g.lineTo(-27 + k * 2.1, -13 - (k % 3)); stroke(g, '#e9c25a', 0.8); }
    planks(g, -30, -24, 15, 16, '#8a5c30'); g.beginPath(); g.moveTo(-30, -24); g.lineTo(-15, -8); stroke(g, rgba('#3a2010', 0.7), 1);
    planks(g, 10, -40, 24, 12, '#c8a050', false); for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(11 + k * 2.6, -40); g.lineTo(11.6 + k * 2.6, -45 - (k % 3) * 1.5); stroke(g, '#e9c25a', 0.9); }
    // roof
    g.beginPath(); g.moveTo(-44, -48); g.lineTo(-36, -70); g.lineTo(40, -76); g.lineTo(44, -50); g.closePath(); g.fillStyle = lgrad(g, 0, -76, 0, -48, ['#9a5a3a', '#7a4230', '#5a2e22']); g.fill(); stroke(g, INK, 1);
    g.strokeStyle = rgba('#2a1008', 0.5); g.lineWidth = 0.6; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(-42 + i * 1.6, -48 - i * 5.6); g.lineTo(42.6 - i, -50 - i * 6.6); g.stroke(); }
    // a trough, and a spare wheel leaning on the wall
    planks(g, 12, -16, 24, 8, '#8a6a42', false); g.fillStyle = '#5a9ac8'; g.fillRect(14, -15, 20, 2.4);
    g.beginPath(); g.arc(-40, -16, 9, 0, 6.29); stroke(g, INK, 4.4); g.beginPath(); g.arc(-40, -16, 9, 0, 6.29); stroke(g, '#8a6a42', 2.8);
    g.strokeStyle = '#8a6a42'; g.lineWidth = 1.4; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4; g.beginPath(); g.moveTo(-40 - Math.cos(a) * 8, -16 - Math.sin(a) * 8); g.lineTo(-40 + Math.cos(a) * 8, -16 + Math.sin(a) * 8); g.stroke(); }
    ell(g, -40, -16, 2, 2, '#5a3a22', INK, 0.6);
  },
});
;(window.__stage = window.__stage || []).push('art9.js loaded');
