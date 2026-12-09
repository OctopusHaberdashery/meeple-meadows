// Minifolk Meadows — world, part 8: flocks and herds that can be added to and improved, yards for the coop and barn, the Creator's
// way out, and the angler's place on the dock.
'use strict';

// ---------------------------------------------------------------- flocks and herds
// A coop starts with two hens, a barn with one cow and a duck house with three ducks. More can be bought there;
// every extra animal makes the building work faster.
const HERD = {
  coop: { one: 'hen', many: 'hens', start: 2, max: 6, cost: 400, grow: 1.7, each: 0.3, out: 'eggs', emoji: '🐔', sfx: 'cluck', where: 'yard' },
  barn: { one: 'cow', many: 'cows', start: 1, max: 4, cost: 2500, grow: 1.7, each: 0.4, out: 'milk', emoji: '🐄', sfx: 'moo', where: 'yard' },
  duckhouse: { one: 'duck', many: 'ducks', start: 3, max: 6, cost: 1500, grow: 1.7, each: 0.3, out: 'duckeggs', emoji: '🦆', sfx: 'quack', where: 'pond' },
};
const YARD = { coop: 1, barn: 1 };      // the two with a fenced yard beside the house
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

// ---------------------------------------------------------------- workshop improvements
// Every workshop can be fitted out on its own (b.up = { id: level }). One improvement makes it work faster, one
// sometimes gives an extra unit from a batch, and the windmill has a weathercock besides, which turns the cap
// into the wind so it races while it rains.
const SHOP_NAMES = {
  mill: ['Longer sails', 'Lengthen', 'Finer millstones', 'Dress the stones'],
  pot: ['Fireside bellows', 'Fit them', 'Bigger ladle', 'Carve one'],
  crock: ['Lively starter', 'Stir it in', 'Heavier weights', 'Add a stone'],
  oven: ['Firebrick lining', 'Line it', 'Second shelf', 'Build it'],
  kettle: ['Copper coil', 'Fit it', 'Long skimmer', 'Make one'],
  dryer: ['Sunny tilt', 'Tilt it', 'Extra racks', 'Add a rack'],
  juicer: ['Longer lever', 'Fit it', 'Fine strainer', 'Weave one'],
  barrel: ['Lively yeast', 'Pitch it', 'Tight hoops', 'Tighten them'],
  press: ['Greased screw', 'Grease it', 'Press cloths', 'Sew a set'],
  loom: ['Flying shuttle', 'Fit it', 'Wider beam', 'Widen it'],
  teahouse: ['Bigger samovar', 'Bring it in', 'Second teapot', 'Add a pot'],
  still: ['Taller column', 'Raise it', 'Cooling worm', 'Coil it'],
  smokehouse: ['Draught flue', 'Open it up', 'More hooks', 'Hang them'],
  sushi: ['Sharper knives', 'Hone them', 'Bamboo mats', 'Roll out'],
  chandlery: ['Double boiler', 'Set it up', 'Dipping frame', 'Build it'],
};
const SHOP_UP = {};
for (const t in SHOP_NAMES) {
  const N = SHOP_NAMES[t], c = BUILDINGS[t].cost, mill = t === 'mill';
  SHOP_UP[t] = [
    { id: mill ? 'sails' : 'fast', kind: 'fast', name: N[0], verb: N[1], max: 3, cost: mill ? 1500 : Math.round(c * 1.2 / 50) * 50, grow: 2.5, each: mill ? 0.25 : 0.2 },
    { id: mill ? 'stones' : 'more', kind: 'more', name: N[2], verb: N[3], max: 3, cost: mill ? 4000 : Math.round(c * 3 / 100) * 100, grow: 2.5, each: mill ? 0.2 : 0.15 },
  ];
  if (mill) SHOP_UP[t].push({ id: 'cock', kind: 'wind', name: 'Weathercock', verb: 'Put one up', max: 1, cost: 6000, grow: 1, each: 1 });
}
// The coop, barn and duck house can be improved the same way. Their speed comes from the size of the flock, so
// theirs are different: one gives a chance of an extra egg or pail, one makes the feed go further (the batch's
// grain goes back to storage), and the ducks can be given somewhere to preen, for a feather more from every batch.
SHOP_UP.coop = [
  { id: 'nests', kind: 'more', name: 'Straw nest boxes', verb: 'Line them', max: 3, cost: 2000, grow: 2.5, each: 0.15 },
  { id: 'feed', kind: 'thrift', name: 'Feed hopper', verb: 'Fit one', max: 3, cost: 1500, grow: 2.5, each: 0.2 },
];
SHOP_UP.barn = [
  { id: 'pails', kind: 'more', name: 'Bigger pails', verb: 'Buy a set', max: 3, cost: 8000, grow: 2.5, each: 0.15 },
  { id: 'feed', kind: 'thrift', name: 'Hay rack', verb: 'Build one', max: 3, cost: 6000, grow: 2.5, each: 0.2 },
];
SHOP_UP.duckhouse = [
  { id: 'nests', kind: 'more', name: 'Reed nests', verb: 'Weave them', max: 3, cost: 5000, grow: 2.5, each: 0.15 },
  { id: 'preen', kind: 'feather', name: 'Preening stones', verb: 'Set them out', max: 2, cost: 4000, grow: 2.5, each: 1 },
];
const MILL_UP = SHOP_UP.mill;
const shopUpDef = (b, id) => { const L = SHOP_UP[b.type]; return L ? L.find(u => u.id === id) : null; };
const shopUp = (b, id) => { const U = shopUpDef(b, id); return U && b.up ? Math.max(0, Math.min(U.max, b.up[id] | 0)) : 0; };
const shopUpCost = (b, id, lvl) => { const U = shopUpDef(b, id); return Math.round(U.cost * Math.pow(U.grow, lvl == null ? shopUp(b, id) : lvl)); };
const shopUpTotal = b => { let n = 0; if (b.up && SHOP_UP[b.type]) for (const U of SHOP_UP[b.type]) n += shopUp(b, U.id); return n; };
const millUp = shopUp, millUpCost = shopUpCost;
const millWind = b => b.type === 'mill' && shopUp(b, 'cock') > 0 && !!S.weather && S.weather.rain > 0;      // a weathercock in the rain
function shopMult(b) {
  let m = 1;
  for (const U of SHOP_UP[b.type]) if (U.kind === 'fast') m *= 1 + U.each * shopUp(b, U.id);
  return m * (millWind(b) ? 2 : 1);
}
function shopExtra(b) {
  let n = 0;
  for (const U of SHOP_UP[b.type]) if (U.kind === 'more' && Math.random() < U.each * shopUp(b, U.id)) n++;
  return n;
}
const millMult = shopMult, millExtra = shopExtra;
// what else a finished batch leaves behind at the coop, barn or duck house
function animalBatch(b) {
  const L = SHOP_UP[b.type], r = RECIPE[b.recipe];
  if (L && r) for (const U of L) if (U.kind === 'thrift' && Math.random() < U.each * shopUp(b, U.id)) {
    for (const k in r.in) invAdd(k, r.in[k], false);       // handed back, not grown: it does not count towards a level
    emit({ t: 'thrift', b: b.id });
  }
  if (b.type === 'duckhouse') {
    const n = (Math.random() < 0.6 ? (Math.random() < 0.3 ? 2 : 1) : 0) + shopUp(b, 'preen');
    if (n) invAdd('feathers', n);
  }
}
function buyShopUp(b, id) {
  const U = shopUpDef(b, id); if (!U || shopUp(b, id) >= U.max) return false;
  const c = shopUpCost(b, id); if (S.coins < c) return false;
  S.coins -= c; (b.up || (b.up = {}))[id] = shopUp(b, id) + 1;
  emit({ t: 'shopup', b: b.id, up: id });
  return true;
}
const buyMillUp = (b, id) => b.type === 'mill' && buyShopUp(b, id);
// the others of its kind that are behind this one in an improvement, and what it costs to bring them level
function shopLag(b, id) {
  const n = shopUp(b, id); let cost = 0; const list = [];
  for (const o of S.buildings) if (o.type === b.type && o !== b && shopUp(o, id) < n) { for (let l = shopUp(o, id); l < n; l++) cost += shopUpCost(o, id, l); list.push(o); }
  return { list, cost };
}
function buyShopLag(b, id) {
  const L = shopLag(b, id); if (!L.list.length || S.coins < L.cost) return false;
  const n = shopUp(b, id);
  for (const o of L.list) while (shopUp(o, id) < n) if (!buyShopUp(o, id)) return true;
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
    for (let yy = 0; yy < d.h; yy++) for (let xx = 0; xx < d.w; xx++) { const i = idx(b.x + xx, b.y + yy); if (isRoad(S.floor[i])) S.floor[i] = FLOOR.GRASS; }
  }
  rebuildOcc();
  for (const m of S.minifolks) { if (m.task && m.task.b === b.id) dropTask(m); m.path = []; }
  return !spot ? 'stuck' : Math.max(Math.abs(b.x - ox), Math.abs(b.y - oy)) >= 2 ? 'moved' : 'fits';
}
let _yardT = 0;
function ensure8(dt) {
  if ((_yardT -= dt) > 0) return;
  _yardT = 3;
  for (const b of S.buildings) if (YARD[b.type] && !b.yard) {
    const r = fitYard(b);
    if (r === 'stuck') continue;
    b.yard = 1;
    if (r === 'moved') emit({ t: 'yardmoved', b: b.id });
    if (window.R && R.ready) R.groundDirtyAll();
  }
}
// ones built from now on are laid out with their yard from the start
const _ab8 = addBuilding;
addBuilding = function (type, x, y, free) { const b = _ab8(type, x, y, free); if (YARD[type]) b.yard = 1; return b; };
const _fs8 = finishSite;
finishSite = function (b) { const roomy = !!b.of && b.type === siteType(BUILDINGS[b.of]); _fs8(b); if (YARD[b.type] && roomy) b.yard = 1; };

// ---------------------------------------------------------------- the Minifolk Creator's way out
// new Minifolk step out onto the first open tile beside it, starting below its left-hand side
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
