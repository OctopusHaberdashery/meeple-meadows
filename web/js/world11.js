// Minifolk Meadows — world, part 11: the river to the south and the land across it.
// The map is 32 rows taller than it used to be. The old rows keep their numbers, so everything a save remembers
// by tile still points at the same place; a save from before simply has the new rows added on the end.
'use strict';

const SOUTH = { x: 32, y: 65, r: 6.5 };            // the middle of the far meadow and how wide its clearing is
// the river winds from one edge of the map to the other, three tiles wide
function riverY(x, seed) { const s = ((seed | 0) % 997) / 997 * 6.28; return 51 + Math.round(Math.sin(x * 0.19 + s) * 1.3 + Math.sin(x * 0.071 + s * 2.3) * 0.9); }
const isRiver = (x, y) => y >= MH0 && Math.abs(y - riverY(x, S.seed)) <= 1;
const isSouth = i => ((i / MW) | 0) > riverY(i % MW, S.seed) + 1;      // a tile on the far side
const southOpen = () => !!(S && S.south && S.south.open);

// lay out the river and the far bank on rows MH0 and below of d (a game being made or loaded)
function genSouth(d) {
  const seed = d.seed || 1, rnd = mulberry(seed + 777), ponds = [];
  for (let k = 0; k < 3; k++) { const a = rnd() * 6.28, r = 9 + rnd() * 7; ponds.push([SOUTH.x + Math.cos(a) * r * 1.5, SOUTH.y + 2 + Math.sin(a) * r * 0.6, 1.3 + rnd() * 1.5]); }
  for (let y = MH0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const i = idx(x, y), ry = riverY(x, seed);
    let c;
    if (Math.abs(y - ry) <= 1) c = COVER.WATER;
    else if (y < ry) c = hash2(x, y, seed + 21) < 0.3 ? COVER.BRUSH : COVER.TREE;           // the near bank
    else {
      const warp = (fbm(x * 0.17, y * 0.17, seed + 5) - 0.5) * 3.4;
      const dd = Math.hypot((x - SOUTH.x + 0.5) / 1.6, y - SOUTH.y) + warp, h = hash2(x, y, seed + 23);
      const lane = Math.abs(x - SOUTH.x) <= 1 && y < SOUTH.y;                                 // an easier way down from the water
      if (dd < SOUTH.r) c = COVER.NONE;
      else if (lane || dd < SOUTH.r + 2.6) c = h < 0.7 ? COVER.BRUSH : h < 0.85 ? COVER.NONE : COVER.TREE;
      else c = fbm(x * 0.25 + 90, y * 0.25, seed + 29) > 0.68 && h < 0.55 ? COVER.ROCK : h < 0.3 ? COVER.BRUSH : h < 0.42 ? COVER.BIG : COVER.TREE;
      if (y - ry === 2 && c !== COVER.NONE) c = COVER.BRUSH;                                  // thickets along the water
      for (const [px, py, pr] of ponds) {
        const pd = Math.hypot((x + 0.5 - px) / 1.2, y + 0.5 - py) + (fbm(x * 0.5, y * 0.5, seed + 6) - 0.5) * 1.2;
        if (pd < pr && dd > SOUTH.r - 1 && y - ry > 3 && y < MH - 2) c = COVER.WATER;
      }
    }
    d.cover[i] = c; d.floor[i] = 0;
  }
}
// a save from before the river: add the new rows
function growMap(d) {
  if (d.cover.length >= MW * MH) return;
  const c = new Uint8Array(MW * MH), f = new Uint8Array(MW * MH);
  c.set(d.cover.subarray(0, Math.min(d.cover.length, MW * MH0))); f.set(d.floor.subarray(0, Math.min(d.floor.length, MW * MH0)));
  d.cover = c; d.floor = f;
  genSouth(d);
  d.south = d.south || {};
}
const _ng11 = newGame;
newGame = function (slot) { const s = _ng11(slot); genSouth(S); S.south = {}; rebuildOcc(); return s; };

// is there a way on foot from the homestead to the far side?
let _southT = 0;
function southCheck() {
  if (!S.south) S.south = {};
  if (S.south.open) return true;
  const mk = S.buildings.find(b => b.type === 'market' || b.type === 'storehouse'); if (!mk) return false;
  const from = accessTiles(mk).filter(walkable); if (!from.length) return false;
  if (!bfs(from[0], i => isSouth(i))) return false;
  S.south.open = true; emit({ t: 'southopen' });
  return true;
}
function tickSouth(dt) {
  if ((_southT -= dt) > 0) return;
  _southT = 5;
  if (!southOpen()) { let any = false; for (let x = 0; x < MW && !any; x++) any = S.floor[idx(x, riverY(x, S.seed))] === FLOOR.BRIDGE; if (any) southCheck(); }
}

// ---------------------------------------------------------------- bridges, ponds
const _nb4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// a footbridge goes on water, next to dry land or to bridge already laid
function bridgeOk(i) {
  if (S.cover[i] !== COVER.WATER) return false;
  const x = i % MW, y = (i / MW) | 0;
  if (S.buildings.some(b => (b.type === 'dock' || b.type === 'duckhouse') && dockWater(b) === i)) return false;
  return _nb4.some(([dx, dy]) => { if (!inMap(x + dx, y + dy)) return false; const n = idx(x + dx, y + dy); return S.floor[n] === FLOOR.BRIDGE || (S.cover[n] === COVER.NONE && !OCC[n]); });
}
// only still water can be filled in, and not the spot an angler or a duck house uses
function turfOk(i) {
  if (S.cover[i] !== COVER.WATER) return false;
  const x = i % MW, y = (i / MW) | 0;
  if (isRiver(x, y)) return false;
  return !S.buildings.some(b => (b.type === 'dock' || b.type === 'duckhouse') && dockWater(b) === i);
}

// ---------------------------------------------------------------- rules of the far side
const _cc11 = clearCost;
clearCost = function (i) {
  if (i < MW * MH0 || !isSouth(i)) return _cc11(i);
  const c = S.cover[i]; if (!c || c === COVER.WATER) return 0;
  const x = i % MW, y = (i / MW) | 0, d = Math.max(0, Math.hypot((x - SOUTH.x) / 1.6, y - SOUTH.y) - SOUTH.r - 1);
  return Math.round(COVER_COST[c] * 3 * Math.pow(1 + d / 6, 1.5));
};
const _cl11 = canClear;
canClear = function (i) { return i >= MW * MH0 && isSouth(i) && !southOpen() ? false : _cl11(i); };
const _cp11 = canPlace;
canPlace = function (type, x, y, moving) { return inMap(x, y) && y >= MH0 && isSouth(idx(x, y)) && !southOpen() ? false : _cp11(type, x, y, moving); };
// the three wetland crops only take in the ground across the river
const southCropOk = (crop, i) => !(CROP[crop] && CROP[crop].south) || (i >= MW * MH0 && isSouth(i));
const _mp11 = makePlot;
makePlot = function (i, crop, planted, gh) { return _mp11(i, southCropOk(crop, i) ? crop : 'carrot', planted, gh); };
const _spc11 = setPlotCrop;
setPlotCrop = function (i, crop, fromPlan, planSeason) { if (!southCropOk(crop, i)) { emit({ t: 'southonly', crop }); return false; } return _spc11(i, crop, fromPlan, planSeason); };

const _ux11 = updateExtras;
updateExtras = function (dt) { _ux11(dt); tickSouth(dt); };
;(window.__stage = window.__stage || []).push('world11.js loaded');
