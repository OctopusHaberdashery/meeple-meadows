// Minifolk Meadows — art, part 7: wood and stone, and the five ruins as they look once they are built back up.
'use strict';

ICON_DRAW.wood = function (g) {
  g.translate(16, 17);
  const log = (x, y, r) => {
    g.beginPath(); g.moveTo(x - 9, y - r); g.lineTo(x + 7, y - r); g.arc(x + 7, y, r, -Math.PI / 2, Math.PI / 2); g.lineTo(x - 9, y + r); g.closePath();
    g.fillStyle = lgrad(g, 0, y - r, 0, y + r, ['#b8844a', '#8a5a2e', '#6a4220']); g.fill(); stroke(g, INK, 0.9);
    g.strokeStyle = rgba('#4a2e14', 0.55); g.lineWidth = 0.6; g.beginPath(); g.moveTo(x - 5, y - r * 0.4); g.lineTo(x + 5, y - r * 0.4); g.moveTo(x - 6, y + r * 0.35); g.lineTo(x + 3, y + r * 0.35); g.stroke();
    ell(g, x - 9, y, r * 0.55, r, '#e8c890', INK, 0.8); ell(g, x - 9, y, r * 0.28, r * 0.52, '#d0a468'); ell(g, x - 9, y, r * 0.08, r * 0.18, '#a87a44');
  };
  log(-3, 6, 4.6); log(5, 6.4, 4.2); log(1, -2.4, 4.6);
};
ICON_DRAW.stone = function (g) {
  g.translate(16, 18);
  const rock = (pts, cols) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = lgrad(g, pts[0][0], -12, pts[0][0] + 14, 8, cols); g.fill(); stroke(g, INK, 0.9); };
  rock([[-13, 8], [-12, -1], [-6, -6], [1, -4], [3, 8]], ['#d0cac0', '#a8a297', '#857f75']);
  rock([[2, 8], [4, -2], [9, -5], [14, 1], [13, 8]], ['#c4beb4', '#9a9489', '#787268']);
  rock([[-6, -1], [-3, -11], [4, -13], [9, -7], [7, 0], [-1, 1]], ['#dcd6cc', '#b4aea3', '#8e887e']);
  g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-2, -9.5); g.lineTo(3, -10.6); g.moveTo(-11, 0); g.lineTo(-7, -3.6); g.stroke();
  ell(g, -8, 5, 1.6, 1, '#6aa84a');
};

// ---------------------------------------------------------------- the ruins, restored
const RESTORED_DRAW = {
  // the cottage: walls made whole, a new roof, a light in the window
  lm_cottage(g) {
    stoneWall(g, 20, -90, 17, 86, '#aaa192'); g.fillStyle = '#8a8274'; g.fillRect(17, -94, 23, 5); g.strokeStyle = INK; g.lineWidth = 0.9; g.strokeRect(20, -90, 17, 86); g.strokeRect(17, -94, 23, 5);
    stoneWall(g, -38, -46, 60, 42, '#bab2a2'); g.strokeStyle = INK; g.lineWidth = 1; g.strokeRect(-38, -46, 60, 42);
    g.beginPath(); g.moveTo(-45, -44); g.lineTo(-8, -76); g.lineTo(29, -44); g.closePath(); g.fillStyle = lgrad(g, 0, -76, 0, -44, ['#c8684a', '#a84a34', '#883826']); g.fill(); stroke(g, INK, 1.1);
    g.strokeStyle = rgba('#5a2416', 0.5); g.lineWidth = 0.7; for (let y = -70; y < -44; y += 6) { g.beginPath(); g.moveTo(-8 - (y + 76) * 1.16, y); g.lineTo(-8 + (y + 76) * 1.16, y); g.stroke(); }
    g.beginPath(); g.moveTo(-45, -44); g.lineTo(-8, -76); g.lineTo(29, -44); stroke(g, '#fff3d8', 1.6);
    rrect(g, -25, -32, 14, 28, 6); g.fillStyle = lgrad(g, -25, 0, -11, 0, ['#6aa8c8', '#4a88a8', '#346a88']); g.fill(); stroke(g, INK, 0.9); ell(g, -14, -17, 1, 1, '#f2c23a', INK, 0.3);
    g.fillStyle = '#fff3d8'; g.fillRect(-4, -35, 14, 13); g.strokeStyle = INK; g.lineWidth = 0.8; g.strokeRect(-4, -35, 14, 13);
    g.fillStyle = lgrad(g, -3, -34, 9, -23, ['#fff0b0', '#ffd870']); g.fillRect(-2.6, -33.6, 11.2, 10.2); g.beginPath(); g.moveTo(3, -33.6); g.lineTo(3, -23.4); g.moveTo(-2.6, -28.5); g.lineTo(8.6, -28.5); stroke(g, '#fff3d8', 1.1);
    g.fillStyle = '#8a5a32'; g.fillRect(-5, -22, 16, 3); g.strokeRect(-5, -22, 16, 3);
    for (let i = 0; i < 4; i++) { leaf(g, -3 + i * 4, -22, -Math.PI / 2 + (i - 1.5) * 0.3, 3.4, 1.3, '#5aa335', false); ell(g, -3 + i * 4, -25.6, 1.4, 1.4, i % 2 ? '#e8463a' : '#f2c23a', rgba(INK, 0.5), 0.3); }
    ivy(g, [[24, -70, 0.6], [30, -52, 1.1], [23, -36, 0.4]]);
    [[-44, -2, 5, 3.2], [42, -1, 4.4, 3]].forEach(([x, y, a, b]) => ell(g, x, y, a, b, '#a39a8a', INK, 0.7));
    g.fillStyle = '#c8c0b0'; rrect(g, -27, -5, 18, 3.6, 1); g.fill(); stroke(g, INK, 0.7);
  },
  // the stones: set upright again around an altar, their carvings alight
  lm_stones(g) {
    ell(g, 0, -4, 46, 13, '#7cc25a'); ell(g, 0, -4, 30, 8, '#96dc74');
    [[-31, -8, 13, 50], [-10, -15, 14, 66], [13, -12, 12, 58], [33, -6, 12, 46]].forEach(([x, y, w, h], k) => {
      g.save(); g.translate(x, y);
      rrect(g, -w / 2, -h, w, h, 5); g.fillStyle = lgrad(g, -w / 2, -h, w / 2, 0, ['#d6d0c6', '#aaa498', '#8a8479']); g.fill(); stroke(g, INK, 1);
      g.strokeStyle = 'rgba(160,240,250,0.5)'; g.lineWidth = 3; g.beginPath();
      const rune = () => { if (k % 2) { g.moveTo(2.8, -h * 0.55); g.arc(0, -h * 0.55, 2.8, 0, Math.PI * 2); g.moveTo(0, -h * 0.55 - 5); g.lineTo(0, -h * 0.55 + 6); } else { g.moveTo(-2.6, -h * 0.66); g.lineTo(2.6, -h * 0.56); g.lineTo(-2.6, -h * 0.46); g.lineTo(2.6, -h * 0.36); } };
      rune(); g.stroke(); g.strokeStyle = '#d8fbff'; g.lineWidth = 1.2; g.beginPath(); rune(); g.stroke();
      g.restore();
    });
    rrect(g, -9, -10, 18, 9, 2); g.fillStyle = lgrad(g, -9, -10, 9, 0, ['#d6d0c6', '#9a9488']); g.fill(); stroke(g, INK, 0.9);
    ell(g, 0, -10, 6, 2, '#8ae8f0', INK, 0.5); ell(g, 0, -10.4, 3, 1, '#e8fdff');
    [[-22, 3, '#f29ac0'], [-14, 5, '#fff'], [18, 4, '#f2c23a'], [26, 2, '#f29ac0'], [4, 6, '#fff']].forEach(([x, y, c]) => { leaf(g, x, y, -1.6, 3, 1.2, '#5aa335', false); ell(g, x, y - 3, 1.5, 1.5, c, rgba(INK, 0.5), 0.3); });
  },
  // the rowboat: caulked, painted and rigged, tied up at a little jetty
  lm_boat(g) {
    for (let k = 0; k < 5; k++) { const x = -46 + k * 5 + (k > 2 ? 70 : 0); g.beginPath(); g.moveTo(x, 2); g.quadraticCurveTo(x + 2, -14, x + (k % 2 ? 4 : -3), -26 - (k % 3) * 5); stroke(g, '#5a9a3a', 1.6); ell(g, x + (k % 2 ? 4 : -3), -27 - (k % 3) * 5, 1.5, 4, '#7a5a32', INK, 0.4); }
    g.fillStyle = '#9a7248'; for (const x of [-46, -34]) { g.fillRect(x, -8, 3, 14); g.strokeStyle = INK; g.lineWidth = 0.6; g.strokeRect(x, -8, 3, 14); } planks(g, -50, -9, 24, 5, '#b8884a', false); g.strokeRect(-50, -9, 24, 5);
    g.beginPath(); g.moveTo(-38, -22); g.quadraticCurveTo(-32, 2, -8, 4); g.lineTo(22, 4); g.quadraticCurveTo(40, 0, 46, -24); g.closePath();
    g.fillStyle = lgrad(g, 0, -24, 0, 4, ['#5a9ac8', '#3a74a4', '#2a5a84']); g.fill(); stroke(g, INK, 1.1);
    g.beginPath(); g.moveTo(-35, -13); g.quadraticCurveTo(2, -7, 43, -14); stroke(g, '#fff3d8', 2.2);
    g.beginPath(); g.moveTo(-38, -22); g.lineTo(46, -24); stroke(g, INK, 4); g.beginPath(); g.moveTo(-38, -22); g.lineTo(46, -24); stroke(g, '#f2d49a', 2.4);
    g.fillStyle = '#8a5a30'; g.fillRect(-12, -22, 22, 3.4); g.strokeStyle = INK; g.lineWidth = 0.7; g.strokeRect(-12, -22, 22, 3.4);
    g.beginPath(); g.moveTo(15, -22); g.lineTo(15, -84); stroke(g, INK, 3.4); g.beginPath(); g.moveTo(15, -22); g.lineTo(15, -84); stroke(g, '#b8884a', 2);
    g.beginPath(); g.moveTo(17, -82); g.quadraticCurveTo(46, -62, 44, -30); g.lineTo(17, -30); g.closePath(); g.fillStyle = lgrad(g, 17, 0, 46, 0, ['#fffaf0', '#e8dcc0']); g.fill(); stroke(g, INK, 0.9);
    g.save(); g.clip(); g.fillStyle = '#e8463a'; g.fillRect(14, -62, 40, 8); g.restore();
    g.beginPath(); g.moveTo(13, -78); g.lineTo(-10, -32); g.lineTo(13, -32); g.closePath(); g.fillStyle = '#f4ecd8'; g.fill(); stroke(g, INK, 0.8);
    g.beginPath(); g.moveTo(15, -84); g.lineTo(24, -88); g.lineTo(15, -92); g.closePath(); g.fillStyle = '#f2c23a'; g.fill(); stroke(g, INK, 0.6);
    g.beginPath(); g.moveTo(-36, -18); g.quadraticCurveTo(-42, -10, -44, -8); stroke(g, '#e8dcc0', 1.1);
    ell(g, 34, -27, 2.2, 2.6, '#ffe48a', INK, 0.5);
  },
  // the hollow oak: a proper front door, a lit window, lanterns in the branches
  lm_tree(g) {
    BUILD_DRAW.lm_tree(g);
    g.beginPath(); g.moveTo(-9, 0); g.lineTo(-9, -19); g.quadraticCurveTo(0, -32, 9, -19); g.lineTo(9, 0); g.closePath(); g.fillStyle = lgrad(g, -9, 0, 9, 0, ['#5ab87a', '#3f9a5e', '#2c7a48']); g.fill(); stroke(g, INK, 0.9);
    g.beginPath(); g.moveTo(0, -27); g.lineTo(0, 0); stroke(g, rgba('#1c4a2c', 0.5), 0.6); ell(g, 5, -11, 1.2, 1.2, '#f2c23a', INK, 0.3);
    g.fillStyle = '#c8c0b0'; rrect(g, -12, -2, 24, 4, 1.2); g.fill(); stroke(g, INK, 0.7);
    ell(g, 0, -46, 6.4, 6.4, '#8a5a30', INK, 1); ell(g, 0, -46, 4.8, 4.8, '#ffd870'); g.fillStyle = '#8a5a30'; g.fillRect(-0.6, -51, 1.2, 10); g.fillRect(-5, -46.6, 10, 1.2);
    ell(g, -14, -60, 3.6, 3.6, '#8a5a30', INK, 0.8); ell(g, -14, -60, 2.5, 2.5, '#ffd870');
    [[-30, -64], [28, -66], [-6, -86], [12, -70]].forEach(([x, y]) => { g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x, y - 2); stroke(g, INK, 0.6); rrect(g, x - 2.2, y - 2.6, 4.4, 5.4, 1.2); g.fillStyle = '#ffe48a'; g.fill(); stroke(g, INK, 0.6); g.fillStyle = '#6a4a2a'; g.fillRect(x - 2.6, y - 3.4, 5.2, 1.2); });
    g.beginPath(); g.moveTo(-22, -34); g.quadraticCurveTo(0, -26, 22, -34); stroke(g, '#6a4a2a', 0.6);
    for (let i = 0; i < 6; i++) { const x = -18 + i * 7.2, y = -32.6 + Math.abs(i - 2.5) * -0.9 + 2; g.beginPath(); g.moveTo(x - 2, y); g.lineTo(x + 2, y); g.lineTo(x, y + 4.4); g.closePath(); g.fillStyle = ['#e8463a', '#f2c23a', '#4f8ad8'][i % 3]; g.fill(); stroke(g, INK, 0.4); }
  },
  // the shrine: scrubbed clean, re-roofed, candles lit and garlanded
  lm_shrine(g) {
    stoneWall(g, -30, -8, 60, 10, '#b6aea2'); stoneWall(g, -22, -16, 44, 9, '#beb6aa'); g.strokeStyle = INK; g.lineWidth = 0.9; g.strokeRect(-30, -8, 60, 10); g.strokeRect(-22, -16, 44, 9);
    stoneWall(g, -11, -52, 22, 37, '#c8c0b2'); g.strokeRect(-11, -52, 22, 37);
    g.beginPath(); g.moveTo(-24, -52); g.lineTo(0, -80); g.lineTo(24, -52); g.closePath(); g.fillStyle = lgrad(g, 0, -80, 0, -52, ['#6aa0d8', '#3f74b4', '#2c5a94']); g.fill(); stroke(g, INK, 1);
    g.strokeStyle = rgba('#1c3a6a', 0.5); g.lineWidth = 0.7; for (let y = -74; y < -52; y += 5.5) { g.beginPath(); g.moveTo((y + 80) * -0.86, y); g.lineTo((y + 80) * 0.86, y); g.stroke(); }
    g.beginPath(); g.moveTo(-24, -52); g.lineTo(0, -80); g.lineTo(24, -52); stroke(g, '#f2c23a', 1.4);
    g.beginPath(); g.moveTo(-6, -17); g.lineTo(-6, -36); g.quadraticCurveTo(0, -44, 6, -36); g.lineTo(6, -17); g.closePath(); g.fillStyle = lgrad(g, 0, -44, 0, -17, ['#5a4030', '#3a2a20']); g.fill(); stroke(g, INK, 0.8);
    ell(g, 0, -24, 5, 8, 'rgba(255,216,112,0.35)');
    for (const x of [-3, 0, 3]) { g.fillStyle = '#f6f0e0'; g.fillRect(x - 0.9, -24 + Math.abs(x) * 0.5, 1.8, 7 - Math.abs(x) * 0.5); g.strokeStyle = INK; g.lineWidth = 0.35; g.strokeRect(x - 0.9, -24 + Math.abs(x) * 0.5, 1.8, 7 - Math.abs(x) * 0.5); }
    g.beginPath(); g.ellipse(-16, -18, 5.4, 2.6, 0, 0, Math.PI); g.fillStyle = '#e8b83a'; g.fill(); stroke(g, INK, 0.7); for (const [x, y] of [[-18, -18.6], [-15.5, -19.2], [-13.4, -18.5]]) ell(g, x, y, 1.5, 1, '#ffe48a', INK, 0.35);
    g.beginPath(); g.moveTo(15, -30); g.lineTo(15, -18); stroke(g, INK, 0.8); g.beginPath(); g.moveTo(11, -18); g.quadraticCurveTo(15, -30, 19, -18); g.closePath(); g.fillStyle = '#f2c23a'; g.fill(); stroke(g, INK, 0.7);
    g.beginPath(); g.moveTo(-11, -50); g.quadraticCurveTo(0, -42, 11, -50); stroke(g, '#5aa335', 1.4);
    for (let i = 0; i < 6; i++) { const x = -9 + i * 3.6, y = -49.4 + (1 - Math.pow((i - 2.5) / 2.5, 2)) * 3.6; ell(g, x, y, 1.5, 1.5, ['#f29ac0', '#fff', '#f2c23a'][i % 3], rgba(INK, 0.5), 0.3); }
    ell(g, 0, -81, 2.8, 2.8, '#f2c23a', INK, 0.6); ell(g, -0.8, -81.8, 0.9, 0.7, '#fff6c8');
  },
};
function restoredSprite(type) {
  const key = 'b_' + type + '_r';
  if (ART.sprites[key]) return ART.sprites[key];
  const def = BUILDINGS[type], W = def.w * T, Hh = Math.max(124, def.h * T + 64);
  return ART.sprites[key] = makeSprite(W + 20, Hh, (W + 20) / 2, Hh - 6, g => RESTORED_DRAW[type](g), { edge: 1.6 });
}
;(window.__stage = window.__stage || []).push('art7.js loaded');
