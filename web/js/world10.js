// Minifolk Meadows — world, part 10: the village (settler families, their houses, market day) and the donkey carts.
'use strict';

// ---------------------------------------------------------------- the village
// Charm draws settlers. Each Settler's House needs wood and stone as well as coins, and the meadow only takes as
// many families as its Charm will keep. A family has a villager who strolls about by day, and a favourite thing
// to buy. Every third day is market day: the villagers come to the market and buy what you have set out on the
// stall, for more than the usual price. Families also lend a hand at the workshops near their house.
const HOUSE_WOOD = 20, HOUSE_STONE = 10, CHARM_PER_HOUSE = 5;
const VTIERS = [{ n: 0, name: 'Neighbours' }, { n: 3, name: 'Hamlet' }, { n: 6, name: 'Village' }, { n: 10, name: 'Town' }];
const FAMILY_NAMES = ['Appleby', 'Thistledown', 'Meadowsweet', 'Bramblewick', 'Oakhurst', 'Fennimore', 'Willowby', 'Hazelgrove', 'Puddlefoot', 'Cloverley', 'Marigold', 'Tansy', 'Heathcote', 'Burdock', 'Sorrel', 'Larkspur', 'Honeywell', 'Pennyroyal'];
const MARKET_EVERY = 3, MKT_OPEN = 0.3, MKT_CLOSE = 0.7, STALL_BASE = 2, STALL_PREM = 0.25, STALL_PREM_TIER = 0.05;

const village = () => S.village || (S.village = { stall: [], on: false, n: 0, v: 0, tier: 0, best: 0, total: 0, days: 0 });
let _homes = [], _homesFor = null;
const villageHomes = () => _homesFor === S ? _homes : refreshHomes();
function refreshHomes() { _homesFor = S; _homes = S.buildings.filter(b => b.type === 'house' && b.fam); return _homes; }
const housesAllowed = () => Math.min(BUILDINGS.house.max, 1 + Math.floor(CHARM / CHARM_PER_HOUSE));
const villageTier = () => { const n = villageHomes().length; let t = 0; for (let k = 1; k < VTIERS.length; k++) if (n >= VTIERS[k].n) t = k; return t; };
const stallSlots = () => STALL_BASE + villageTier();
const stallPrem = () => STALL_PREM + STALL_PREM_TIER * villageTier();
// why another house can't be started just now ('' when it can)
function houseWhyNot() {
  const have = bCount('house');
  if (have >= BUILDINGS.house.max) return '';
  if (have >= housesAllowed()) return `Another family will come when the meadow has ${have * CHARM_PER_HOUSE} Charm (it has ${CHARM}). Decorations, fences, hedges and fine paths all add to it.`;
  const w = S.inv.wood || 0, s = S.inv.stone || 0;
  if (w < HOUSE_WOOD || s < HOUSE_STONE) return `A house takes ${HOUSE_WOOD} wood and ${HOUSE_STONE} stone (you have ${fmt(w)} and ${fmt(s)}). Clearing land leaves both, and Market → Supplies sells them.`;
  return '';
}
const _place10 = place;
place = function (type, x, y) {
  if (type === 'house' && houseWhyNot()) return false;
  const ok = _place10(type, x, y);
  if (ok && type === 'house') { invTake('wood', HOUSE_WOOD); invTake('stone', HOUSE_STONE); }
  return ok;
};
const _cancelSite10 = cancelSite;
cancelSite = function (b) { const house = b.of === 'house', ok = _cancelSite10(b); if (ok && house) { invAdd('wood', HOUSE_WOOD, false); invAdd('stone', HOUSE_STONE, false); } return ok; };

function newFamily(b) {
  const used = new Set(S.buildings.filter(o => o.fam).map(o => o.fam.name));
  const free = FAMILY_NAMES.filter(n => !used.has(n)), names = free.length ? free : FAMILY_NAMES, name = names[Math.floor(Math.random() * names.length)];
  // they take a liking to something the farm already sells
  const sold = Object.keys(S.soldBy || {}).filter(k => ITEM[k] && k !== 'wood' && k !== 'stone' && sellPrice(k) > 0);
  const taken = new Set(S.buildings.filter(o => o.fam).map(o => o.fam.fav));
  const pool = sold.filter(k => !taken.has(k)), from = pool.length ? pool : sold.length ? sold : ['carrot'];
  const hats = Object.keys(HAT_DRAW);
  return { name, fav: from[Math.floor(Math.random() * from.length)], col: WALK_COL[Math.floor(Math.random() * WALK_COL.length)], hat: Math.random() < 0.7 ? hats[Math.floor(Math.random() * hats.length)] : null, spent: 0 };
}

// ---------------------------------------------------------------- neighbours lend a hand
// A family living within HOUSE_REACH tiles of a workshop helps out there, and it works faster for each one. The
// reach is counted between the nearest edges of the two buildings, straight or diagonal alike (a square, like
// every other reach in the game).
const HOUSE_REACH = 15, HOUSE_HELP = 0.05, NO_HELP = { n: 0, speed: 0 };
function tilesApart(a, b) {
  const A = BUILDINGS[a.type], B = BUILDINGS[b.type];
  return Math.max(0, a.x - (b.x + B.w - 1), b.x - (a.x + A.w - 1), a.y - (b.y + B.h - 1), b.y - (a.y + A.h - 1));
}
// how many families are in reach of a workshop, and what that does for it (looked at again every two seconds)
function houseHelp(b) {
  if (!SHOP_NAMES[b.type]) return NO_HELP;
  if (b._hhT > S.playTime) return b._hh;
  let n = 0; for (const h of villageHomes()) if (tilesApart(h, b) <= HOUSE_REACH) n++;
  Object.defineProperty(b, '_hh', { value: { n, speed: n * HOUSE_HELP }, writable: true, configurable: true, enumerable: false });
  Object.defineProperty(b, '_hhT', { value: S.playTime + 2, writable: true, configurable: true, enumerable: false });
  return b._hh;
}
// the workshops a house is in reach of
const houseShops = h => S.buildings.filter(b => SHOP_NAMES[b.type] && tilesApart(h, b) <= HOUSE_REACH);

// ---------------------------------------------------------------- market day
const marketToday = () => !!(S.fest && S.fest.d % MARKET_EVERY === MARKET_EVERY - 1 && villageHomes().length);
const marketOpen = () => marketToday() && S.day >= MKT_OPEN && S.day < MKT_CLOSE && S.slot !== -1;
const marketDaysTo = () => { const d = S.fest ? S.fest.d : 0; return (MARKET_EVERY - 1 - d % MARKET_EVERY + MARKET_EVERY) % MARKET_EVERY; };
const stallGoods = () => village().stall.slice(0, stallSlots()).filter(k => ITEM[k]);
function stallToggle(id) {
  const V = village(), at = V.stall.indexOf(id);
  if (at >= 0) { V.stall.splice(at, 1); return true; }
  V.stall = stallGoods();
  if (V.stall.length >= stallSlots()) return false;
  V.stall.push(id); return true;
}
// a villager at the stall: buys a few of one thing, and pays double the premium for the family favourite
function villageBuy(v, b) {
  const V = village(), st = stallGoods().filter(k => (S.inv[k] || 0) >= 1);
  if (!st.length) return 0;
  const fav = b.fam.fav, id = st.includes(fav) ? fav : st[Math.floor(Math.random() * st.length)];
  const n = invTake(id, Math.min(Math.floor(S.inv[id]), 2 + Math.floor(Math.random() * 4) + villageTier() * 2));
  if (!n) return 0;
  const val = Math.round(sellPrice(id) * (1 + stallPrem() * (id === fav ? 2 : 1)) * n);
  S.coins += val; S.stats.sold += n; S.stats.earned += val; S.soldBy[id] = (S.soldBy[id] || 0) + val;
  V.n += n; V.v += val; b.fam.spent = (b.fam.spent || 0) + val;
  v.emo = { k: id === fav ? 'heart' : 'wave', t: 1.8 };
  emit({ t: 'tip', v: val, x: v.x, y: v.y });
  return val;
}

// ---------------------------------------------------------------- villagers
const VILL = new Map();                 // house id -> the villager who lives there (not saved: they start the day at home)
const tileXY = i => [(i % MW) * T + T / 2, ((i / MW) | 0) * T + T / 2];
function villagerOf(b) {
  let v = VILL.get(b.id);
  if (v && v.S !== S) v = null;
  if (!v) {
    const at = accessTiles(b).filter(walkable)[0]; if (at == null) return null;
    v = makeWalker(at, [], false, 0);
    v.col = b.fam.col; v.hat = b.fam.hat; v.villager = b.id; v.vs = 'home'; v.vt = 4 + Math.random() * 30; v.S = S;
    VILL.set(b.id, v);
  }
  return v;
}
function planOuting(v, b) {
  const start = accessTiles(b).filter(walkable)[0];
  if (start == null) { v.vt = 20; return; }
  let goal = null; v.buy = false;
  const mk = S.buildings.find(o => o.type === 'market');
  if (mk && marketOpen() && Math.random() < 0.9) { goal = mk; v.buy = true; }
  else {
    const nice = S.buildings.filter(o => o !== b && !o.of && (BUILDINGS[o.type].cat === 'decor' || BUILDINGS[o.type].charm || o.type === 'market'));
    if (nice.length) goal = nice[Math.floor(Math.random() * nice.length)];
  }
  if (!goal) { v.vt = 30; return; }
  const set = new Set(accessTiles(goal).filter(walkable)); if (!set.size) { v.vt = 20; return; }
  const r = bfs(start, i => set.has(i), 70);
  if (!r) { v.vt = 25; return; }
  [v.x, v.y] = tileXY(start);
  v.path = r.path; v.vs = 'go'; v.goal = goal.id;
}
function sendHome(v, b) {
  const set = new Set(accessTiles(b).filter(walkable)), at = tileOf(v);
  const r = set.size && walkable(at) ? bfs(at, i => set.has(i), 90) : null;
  if (!r) { v.vs = 'home'; v.vt = 20; v.moving = false; return; }
  v.path = r.path; v.vs = 'back';
}
function tickVillagers(dt) {
  const day = S.day > 0.27 && S.day < 0.74, open = marketOpen();
  for (const b of villageHomes()) {
    const v = villagerOf(b); if (!v) continue;
    v.bob += dt;
    if (v.emo && (v.emo.t -= dt) <= 0) v.emo = null;
    if (v.vs === 'home') { v.moving = false; if ((v.vt -= dt) <= 0 && day) planOuting(v, b); continue; }
    if (v.vs === 'stay') {
      v.moving = false;
      if ((v.vt -= dt) > 0) continue;
      if (v.buy && open) villageBuy(v, b);
      sendHome(v, b);
      continue;
    }
    if (!v.path.length) {
      if (v.vs === 'go') {
        v.vs = 'stay'; v.vt = 2.5 + Math.random() * 3;
        const g = BMAP[v.goal]; if (g) { v.face = (g.x + BUILDINGS[g.type].w / 2) * T >= v.x ? 1 : -1; if (!v.buy) v.emo = { k: 'heart', t: 2 }; }
      } else { v.vs = 'home'; v.moving = false; v.vt = open ? 5 + Math.random() * 10 : 25 + Math.random() * 50; }
      continue;
    }
    if (!walkable(v.path[0])) { sendHome(v, b); continue; }         // the way has been built over
    lookAhead(v, dt);
    const wx = v.x, wy = v.y, wf = tileOf(v), moved = stepAlong(v, 1.7 * T * dt), wn = tileOf(v);
    if (wn !== wf && !walkable(wn)) { v.x = wx; v.y = wy; v.vs = 'home'; v.vt = 15; continue; }
    treadOn(v, moved);
    v.moving = true;
  }
}
let _villT = 0;
function tickVillage(dt) {
  tickVillagers(dt);
  if ((_villT -= dt) > 0) return;
  _villT = 1;
  for (const b of S.buildings) if (b.type === 'house' && !b.fam) { b.fam = newFamily(b); emit({ t: 'settled', b: b.id }); }
  const homes = refreshHomes();
  for (const id of VILL.keys()) if (!homes.some(b => b.id === id)) VILL.delete(id);
  if (S.slot === -1) return;
  const V = village(), tier = villageTier();
  if (tier > (V.tier | 0)) { V.tier = tier; emit({ t: 'vtier', tier }); } else if (tier < (V.tier | 0)) V.tier = tier;
  const open = marketOpen();
  if (open && !V.on) { V.on = true; V.n = 0; V.v = 0; emit({ t: 'mktopen' }); }
  else if (!open && V.on) { V.on = false; V.days = (V.days | 0) + 1; V.total = (V.total || 0) + V.v; V.best = Math.max(V.best || 0, V.v); emit({ t: 'mktclose', n: V.n, v: V.v }); }
}

// ---------------------------------------------------------------- donkey carts
// Each stable keeps one donkey and cart. It only goes where a path leads (any kind of path, footbridges too): out
// from the stable to a storehouse, round the workshops on its roads with what they are waiting for, bringing away
// what they have finished, and back to the storehouse. One cartload is many Minifolk-loads.
const CART_CAP = 40, CART_SPEED = 2.5, CART_STOPS = 6;
const CARTS = new Map();                // stable id -> its cart (not saved; anything on board is in the stable's b.cargo)
const roadOk = i => isRoad(S.floor[i]) && S.cover[i] === COVER.NONE && !OCC[i];
const roadBy = b => accessTiles(b).filter(roadOk);
const _rq = new Int32Array(MW * MH), _rprev = new Int32Array(MW * MH), _rmark = new Int32Array(MW * MH);
let _rgen = 0;
const _rdx = [1, -1, 0, 0], _rdy = [0, 0, 1, -1];
// along road tiles only, from one tile to the nearest of a set; null when there is no way
function roadPath(from, goal) {
  _rgen++; let h = 0, n = 0;
  _rq[n++] = from; _rmark[from] = _rgen; _rprev[from] = -1;
  while (h < n) {
    const cur = _rq[h++];
    if (goal.has(cur)) { const path = []; let k = cur; while (k !== from) { path.push(k); k = _rprev[k]; } return path.reverse(); }
    const cx = cur % MW, cy = (cur / MW) | 0;
    for (let d = 0; d < 4; d++) {
      const nx = cx + _rdx[d], ny = cy + _rdy[d];
      if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) continue;
      const t = ny * MW + nx;
      if (_rmark[t] === _rgen || !roadOk(t)) continue;
      _rmark[t] = _rgen; _rprev[t] = cur; _rq[n++] = t;
    }
  }
  return null;
}
// every road tile that can be reached from a set of starting tiles
function roadNet(starts) {
  _rgen++; let h = 0, n = 0; const net = new Set();
  for (const s of starts) { _rq[n++] = s; _rmark[s] = _rgen; net.add(s); }
  while (h < n) {
    const cur = _rq[h++], cx = cur % MW, cy = (cur / MW) | 0;
    for (let d = 0; d < 4; d++) {
      const nx = cx + _rdx[d], ny = cy + _rdy[d];
      if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) continue;
      const t = ny * MW + nx;
      if (_rmark[t] === _rgen || !roadOk(t)) continue;
      _rmark[t] = _rgen; _rq[n++] = t; net.add(t);
    }
  }
  return net;
}
const cartLoad = c => { let n = 0; for (const k in c.load) n += c.load[k]; return n; };
const cartPark = (c, st) => { c.x = (st.x + 1) * T; c.y = (st.y + 2) * T + T / 2; };
function cartOf(b) {
  let c = CARTS.get(b.id);
  if (c && c.S !== S) c = null;
  if (!c) {
    if (!b.cargo) b.cargo = {};
    c = { id: -5000 - b.id, home: b.id, x: 0, y: 0, st: 'idle', t: 1 + Math.random() * 2, path: [], stops: [], drops: [], load: b.cargo, face: 1, moving: false, bob: 0, why: '', S, out: false };
    cartPark(c, b);
    CARTS.set(b.id, c);
  }
  return c;
}
// let go of everything the cart had promised: what it meant to deliver, and what it meant to fetch
function cartRelease(c) {
  for (const d of c.drops) if (!d.done) { const b = BMAP[d.b]; if (b && b.transit) b.transit[d.k] = Math.max(0, (b.transit[d.k] || 0) - d.n); }
  for (const s of c.stops) if (s.pick) { const b = BMAP[s.b]; if (b && b.claim === c.id) b.claim = 0; }
  c.drops = []; c.stops = [];
}
function cartUnload(c) { let n = 0; for (const k in c.load) { if (c.load[k] > 0) { invAdd(k, c.load[k], false); n += c.load[k]; } delete c.load[k]; } return n; }
function planCart(c, st) {
  c.why = '';
  const starts = roadBy(st);
  if (!starts.length) { c.why = 'noroad'; return false; }
  const net = roadNet(starts), onNet = b => accessTiles(b).some(i => net.has(i));
  const stores = S.buildings.filter(b => b.type === 'storehouse' && onNet(b));
  if (!stores.length) { c.why = 'nostore'; return false; }
  const shops = S.buildings.filter(b => BUILDINGS[b.type].proc && !BUILDINGS[b.type].tree && !b.of && b.recipe && onNet(b));
  if (!shops.length) { c.why = 'noshop'; return false; }
  // what to take out, and what to bring back
  const stock = {}, drops = [], visit = new Map();
  let room = CART_CAP;
  for (const b of shops) {
    if (visit.size >= CART_STOPS) break;
    if (b.phase === 'gather') {
      const need = needOf(b);
      for (const k in need) {
        if (room <= 0) break;
        const have = Math.floor((S.inv[k] || 0) - (stock[k] || 0)), n = Math.min(need[k], have, room);
        if (n <= 0) continue;
        stock[k] = (stock[k] || 0) + n; room -= n;
        b.transit[k] = (b.transit[k] || 0) + n;
        drops.push({ b: b.id, k, n, done: false });
        if (!visit.has(b.id)) visit.set(b.id, { b: b.id, pick: false });
      }
    } else if (b.phase === 'done' && !b.claim && b.out > 0) { b.claim = c.id; visit.set(b.id, { b: b.id, pick: true }); }
  }
  if (!visit.size) { c.why = 'nowork'; return false; }
  // the round: storehouse, then the workshops nearest-first, then a storehouse again
  const mid = b => [(b.x + BUILDINGS[b.type].w / 2) * T, (b.y + BUILDINGS[b.type].h / 2) * T];
  const near = (x, y, list) => { let best = null, bd = 1e18; for (const b of list) { const [bx, by] = mid(b), d = (bx - x) ** 2 + (by - y) ** 2; if (d < bd) { bd = d; best = b; } } return best; };
  let px = c.x, py = c.y;
  const stops = [];
  if (drops.length) { const s0 = near(px, py, stores); stops.push({ b: s0.id, load: true }); const p = mid(s0); px = p[0]; py = p[1]; }
  const left = [...visit.values()].map(v => ({ v, b: BMAP[v.b] }));
  while (left.length) { const nb = near(px, py, left.map(l => l.b)), at = left.findIndex(l => l.b === nb); stops.push(left[at].v); left.splice(at, 1); const p = mid(nb); px = p[0]; py = p[1]; }
  stops.push({ b: near(px, py, stores).id, unload: true });
  stops.push({ b: st.id, home: true });
  c.stops = stops; c.drops = drops; c.out = true;
  return cartNext(c);
}
// set off for the next stop; false when there is no road to it any more
function cartNext(c) {
  while (c.stops.length) {
    const s = c.stops[0], b = BMAP[s.b];
    if (!b) { c.stops.shift(); continue; }
    const goal = new Set(roadBy(b)), at = tileOf(c);
    if (goal.has(at)) { c.path = []; c.st = 'go'; return true; }
    const home = BMAP[c.home], from = roadOk(at) ? at : home ? roadBy(home)[0] : undefined;
    const p = from != null && goal.size ? (goal.has(from) ? [] : roadPath(from, goal)) : null;
    if (p) { c.path = roadOk(at) ? p : [from].concat(p); c.st = 'go'; return true; }
    // no way there: give up on that stop
    if (s.pick && b.claim === c.id) b.claim = 0;
    if (s.home || s.unload) break;
    c.stops.shift();
  }
  // nowhere left to go by road: the round is abandoned and the donkey is led home
  cartRelease(c); cartUnload(c);
  const st = BMAP[c.home];
  if (st) cartPark(c, st);
  c.st = 'idle'; c.t = 4; c.moving = false; c.out = false; c.path = [];
  return false;
}
function cartServe(c, st) {
  const s = c.stops.shift(), b = s && BMAP[s.b];
  if (!s) { cartNext(c); return; }
  if (s.load) {
    for (const d of c.drops) {
      const got = invTake(d.k, d.n), t = BMAP[d.b];
      if (t && t.transit && got < d.n) t.transit[d.k] = Math.max(0, (t.transit[d.k] || 0) - (d.n - got));
      d.n = got;
      if (got) c.load[d.k] = (c.load[d.k] || 0) + got;
    }
    c.drops = c.drops.filter(d => d.n > 0);
    emit({ t: 'cart', k: 'load', x: c.x, y: c.y });
  } else if (s.unload) {
    const n = cartUnload(c);
    if (n) emit({ t: 'cart', k: 'unload', x: c.x, y: c.y, n });
  } else if (s.home) {
    cartUnload(c);
    c.st = 'idle'; c.t = 2.5; c.moving = false; c.out = false; c.drops = []; c.path = []; st.rounds = (st.rounds | 0) + 1;
    cartPark(c, st);
    return;
  } else if (b) {
    // hand over what this workshop was waiting for
    for (const d of c.drops) if (d.b === b.id && !d.done) {
      d.done = true;
      if (b.transit) b.transit[d.k] = Math.max(0, (b.transit[d.k] || 0) - d.n);
      if (b.phase === 'gather' && b.recipe) {
        const r = RECIPE[b.recipe], give = Math.min(d.n, c.load[d.k] || 0, Math.max(0, (r.in[d.k] || 0) - (b.got[d.k] || 0)));
        if (give > 0) { b.got[d.k] = (b.got[d.k] || 0) + give; c.load[d.k] -= give; if (c.load[d.k] <= 0) delete c.load[d.k]; st.hauled = (st.hauled | 0) + give; emit({ t: 'supply', b: b.id, item: d.k }); }
      }
    }
    // and take away what it has made
    if (b.phase === 'done' && (b.claim === c.id || !b.claim) && b.out > 0) {
      const out = RECIPE[b.recipe].out[0], n = Math.min(b.out, Math.max(0, CART_CAP - cartLoad(c)));
      if (n > 0) {
        c.load[out] = (c.load[out] || 0) + n; b.out -= n; st.hauled = (st.hauled | 0) + n;
        if (b.out <= 0) { b.out = 0; if (b.repeat) { b.phase = 'gather'; b.got = {}; b.transit = {}; } else b.phase = 'idle'; }
        emit({ t: 'cart', k: 'pick', x: c.x, y: c.y });
      }
    }
    if (b.claim === c.id) b.claim = 0;
  }
  cartNext(c);
}
function tickCarts(dt) {
  let any = false;
  for (const st of S.buildings) {
    if (st.type !== 'stable') continue;
    any = true;
    const c = cartOf(st);
    c.bob += dt;
    if (c.st === 'idle') { c.moving = false; if ((c.t -= dt) <= 0) { c.t = 3; planCart(c, st); } continue; }
    if (c.st === 'serve') { c.moving = false; if ((c.t -= dt) <= 0) cartServe(c, st); continue; }
    // on the road
    if (!c.path.length) { c.st = 'serve'; c.t = 1.1; c.moving = false; continue; }
    if (!roadOk(c.path[0])) { cartNext(c); continue; }        // the road was taken up ahead: find another way
    let dist = CART_SPEED * T * dt;
    c.moving = true;
    while (dist > 0 && c.path.length) {
      const [tx, ty] = tileXY(c.path[0]), dx = tx - c.x, dy = ty - c.y, d = Math.hypot(dx, dy);
      if (Math.abs(dx) > 0.5) c.face = dx > 0 ? 1 : -1;
      if (d <= dist) { c.x = tx; c.y = ty; dist -= d; c.path.shift(); } else { c.x += dx / d * dist; c.y += dy / d * dist; dist = 0; }
    }
  }
  if (CARTS.size && !any) CARTS.clear();
  else if (CARTS.size) for (const id of CARTS.keys()) if (!BMAP[id] || BMAP[id].type !== 'stable') CARTS.delete(id);
}
// a stable being pulled down gives back whatever its cart was carrying or had promised
const _demolish10 = demolish;
demolish = function (b) {
  if (b.type === 'stable') {
    const c = CARTS.get(b.id);
    if (c) { cartRelease(c); cartUnload(c); CARTS.delete(b.id); } else if (b.cargo) for (const k in b.cargo) invAdd(k, b.cargo[k], false);
    b.cargo = {};
  }
  if (b.type === 'house') VILL.delete(b.id);
  return _demolish10(b);
};
// a cart is not saved in mid-round: what was on board goes back into storage when the game is opened again
const _loadGame10 = loadGame;
loadGame = function (slot) {
  const ok = _loadGame10(slot);
  if (ok) {
    for (const b of S.buildings) if (b.cargo) { for (const k in b.cargo) if (b.cargo[k] > 0 && ITEM[k]) invAdd(k, b.cargo[k], false); b.cargo = {}; }
    CARTS.clear(); VILL.clear(); _homesFor = null;
  }
  return ok;
};

const _ux10 = updateExtras;
updateExtras = function (dt) { _ux10(dt); tickVillage(dt); tickCarts(dt); };
;(window.__stage = window.__stage || []).push('world10.js loaded');
