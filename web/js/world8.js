// Meeple Meadows — world, part 8: flocks and herds that can be added to, yards for the coop and barn, the Creator's
// way out, and the angler's place on the dock.
'use strict';

// ---------------------------------------------------------------- flocks and herds
// A coop starts with two hens and a barn with one cow. More can be bought there; every extra animal makes the
// building work faster.
const HERD = {
  coop: { one: 'hen', many: 'hens', start: 2, max: 6, cost: 400, grow: 1.7, each: 0.3, out: 'eggs' },
  barn: { one: 'cow', many: 'cows', start: 1, max: 4, cost: 2500, grow: 1.7, each: 0.4, out: 'milk' },
};
const herdOf = b => { const H = HERD[b.type]; return H ? Math.max(H.start, Math.min(H.max, b.herd | 0)) : 0; };
const herdMult = b => { const H = HERD[b.type]; return H ? 1 + H.each * (herdOf(b) - H.start) : 1; };
const herdCost = b => { const H = HERD[b.type]; return Math.round(H.cost * Math.pow(H.grow, herdOf(b) - H.start)); };
function buyAnimal(b) {
  const H = HERD[b.type]; if (!H || herdOf(b) >= H.max) return false;
  const c = herdCost(b); if (S.coins < c) return false;
  S.coins -= c; b.herd = herdOf(b) + 1;
  emit({ t: 'animal', b: b.id });
  return true;
}

// ---------------------------------------------------------------- windmill improvements
// Each windmill is fitted out on its own (b.up = { sails, stones, cock }). Longer sails turn the stones faster,
// finer millstones sometimes give an extra sack, and a weathercock turns the cap into the wind so the mill
// races while it rains.
const MILL_UP = [
  { id: 'sails', name: 'Longer sails', verb: 'Lengthen', max: 3, cost: 1500, grow: 2.5, each: 0.25 },
  { id: 'stones', name: 'Finer millstones', verb: 'Dress the stones', max: 3, cost: 4000, grow: 2.5, each: 0.2 },
  { id: 'cock', name: 'Weathercock', verb: 'Put one up', max: 1, cost: 6000, grow: 1, each: 1 },
];
const MILL_UP_OF = Object.fromEntries(MILL_UP.map(u => [u.id, u]));
const millUp = (b, id) => { const U = MILL_UP_OF[id]; return U && b.up ? Math.max(0, Math.min(U.max, b.up[id] | 0)) : 0; };
const millUpCost = (b, id) => { const U = MILL_UP_OF[id]; return Math.round(U.cost * Math.pow(U.grow, millUp(b, id))); };
const millWind = b => millUp(b, 'cock') > 0 && !!S.weather && S.weather.rain > 0;      // a weathercock in the rain
const millMult = b => (1 + MILL_UP_OF.sails.each * millUp(b, 'sails')) * (millWind(b) ? 2 : 1);
const millExtra = b => Math.random() < MILL_UP_OF.stones.each * millUp(b, 'stones') ? 1 : 0;
function buyMillUp(b, id) {
  const U = MILL_UP_OF[id]; if (!U || b.type !== 'mill' || millUp(b, id) >= U.max) return false;
  const c = millUpCost(b, id); if (S.coins < c) return false;
  S.coins -= c; (b.up || (b.up = {}))[id] = millUp(b, id) + 1;
  emit({ t: 'millup', b: b.id, up: id });
  return true;
}

// ---------------------------------------------------------------- room for a yard
// The coop and barn are wider than they used to be. One that was built before is widened where it stands if
// the ground beside it is free; if not it is moved to the nearest spot with room.
function fitYard(b) {
  const d = BUILDINGS[b.type], all = S.buildings, ox = b.x, oy = b.y;
  // look at the land as it is without this building
  S.buildings = all.filter(o => o !== b); rebuildOcc();
  let spot = null;
  for (let dx = 0; dx > -d.w && !spot; dx--) if (canPlace(b.type, ox + dx, oy)) spot = [ox + dx, oy];
  for (let r = 1; r < 26 && !spot; r++) for (let dy = -r; dy <= r && !spot; dy++) for (let dx = -r; dx <= r && !spot; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    if (inMap(ox + dx, oy + dy) && canPlace(b.type, ox + dx, oy + dy)) spot = [ox + dx, oy + dy];
  }
  S.buildings = all;
  if (spot) {
    b.x = spot[0]; b.y = spot[1];
    for (let yy = 0; yy < d.h; yy++) for (let xx = 0; xx < d.w; xx++) { const i = idx(b.x + xx, b.y + yy); if (S.floor[i] === FLOOR.PATH) S.floor[i] = FLOOR.GRASS; }
  }
  rebuildOcc();
  for (const m of S.meeples) { if (m.task && m.task.b === b.id) dropTask(m); m.path = []; }
  return !spot ? 'stuck' : Math.max(Math.abs(b.x - ox), Math.abs(b.y - oy)) >= 2 ? 'moved' : 'fits';
}
let _yardT = 0;
function ensure8(dt) {
  if ((_yardT -= dt) > 0) return;
  _yardT = 3;
  for (const b of S.buildings) if (HERD[b.type] && !b.yard) {
    const r = fitYard(b);
    if (r === 'stuck') continue;
    b.yard = 1;
    if (r === 'moved') emit({ t: 'yardmoved', b: b.id });
    if (window.R && R.ready) R.groundDirtyAll();
  }
}
// ones built from now on are laid out with their yard from the start
const _ab8 = addBuilding;
addBuilding = function (type, x, y, free) { const b = _ab8(type, x, y, free); if (HERD[type]) b.yard = 1; return b; };
const _fs8 = finishSite;
finishSite = function (b) { const roomy = !!b.of && b.type === siteType(BUILDINGS[b.of]); _fs8(b); if (HERD[b.type] && roomy) b.yard = 1; };

// ---------------------------------------------------------------- the Meeple Creator's way out
// new Meeples step out onto the first open tile beside it, starting below its left-hand side
function creatorExit(b, shut) {
  const acc = accessTiles(b), ok = i => walkable(i) && !(shut && shut[i]);
  for (const i of acc) if (ok(i)) return i;
  return -1;
}

// ---------------------------------------------------------------- the angler stands on the dock, not beside it
function dockStand(b) {
  const w = dockWater(b), cx = (b.x + 0.5) * T, by = (b.y + 1) * T;
  if (w < 0) return { x: cx, y: by - 22 };
  const dx = (w % MW) - b.x, dy = ((w / MW) | 0) - b.y;
  return { x: cx + dx * 11, y: by - 24 + dy * 8, dx, dy };
}
const _arr8 = arrive;
arrive = function (m, dt) {
  _arr8(m, dt);
  const t = m.task;
  if (!t || t.type !== 'fish' || m.path.length) return;
  const b = BMAP[t.b]; if (!b) return;
  // the last few steps out along the planks
  const p = dockStand(b), dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy);
  if (d > 0.8) { const st = Math.min(d, mSpeed(m) * T * 0.5 * dt); m.x += dx / d * st; m.y += dy / d * st; m.moving = d > 3; if (m.moving) lookOf(m).a = Math.atan2(dy, dx); }
  if (p.dx) m.face = p.dx;
};

const _ux8 = updateExtras;
updateExtras = function (dt) { _ux8(dt); ensure8(dt); };
;(window.__stage = window.__stage || []).push('world8.js loaded');
