// Minifolk Meadows — world, part 7: wood and stone from clearing the land, and ruins that are built back up.
'use strict';

function ensure7() {
  if (S.mat7 == null) {
    S.mat7 = 1;
    // an older homestead gets the woodpile it would have had from everything already cleared
    const c = S.stats.cleared | 0;
    if (c > 0 && S.playTime > 30) { const w = Math.min(1500, Math.round(c * 1.2)), st = Math.min(200, Math.round(c * 0.25)); invAdd('wood', w, false); invAdd('stone', st, false); S.matGift = [w, st]; }
  }
  if (S.stats.restored == null) S.stats.restored = 0;
}

// ---------------------------------------------------------------- materials: what clearing leaves behind
const MAT_DROP = [null, ['wood', 0, 1], ['wood', 2, 3], ['wood', 5, 7], ['stone', 6, 8], null];      // by cover: brush, tree, big tree, rock
const _dc7 = doClear;
doClear = function (i) {
  const kind = S.cover[i];
  if (!_dc7(i)) return false;
  const d = MAT_DROP[kind];
  if (d) { const n = d[1] + ((Math.random() * (d[2] - d[1] + 1)) | 0); if (n > 0) { invAdd(d[0], n); emit({ t: 'mat', i, id: d[0], n }); } }
  return true;
};

// ---------------------------------------------------------------- ruins: every landmark can be built back up
// The first one anybody restores is cheap: wood and stone. Each one after that asks for more, and for things
// the farm has to grow and then make: beets, then jam, and so on. A restored landmark gives its bonus twice over.
const RESTORE_TIERS = [
  { wood: 20, stone: 20 },
  { wood: 40, stone: 30, sugarbeet: 60 },
  { wood: 60, stone: 40, strawberry: 80, jam: 12 },
  { wood: 80, stone: 50, tomato: 120, jam: 20, kimchi: 10 },
  { wood: 100, stone: 60, apple: 150, applepie: 16, beer: 20 },
];
const isRuin = b => !!LANDMARK[b.type];
const ruins = () => S.buildings.filter(isRuin);
function restoreReq(tier) {
  const src = RESTORE_TIERS[Math.min(tier, RESTORE_TIERS.length - 1)], req = {};
  for (const k in src) if (ITEM[k]) req[k] = src[k];
  return req;
}
// each ruin gets its place in the queue, and its list, when it is first seen
function ensureRuins() {
  const L = ruins(); let n = 0;
  for (const b of L) if (b.tier != null) n++;
  for (const b of L) if (b.tier == null) { b.tier = n++; b.rq = restoreReq(b.tier); }
}
const canRestore = b => isRuin(b) && !b.restored && !b.fix && !!b.rq && Object.keys(b.rq).every(k => (S.inv[k] || 0) >= b.rq[k]);
function startRestore(b) {
  if (!canRestore(b)) return false;
  for (const k in b.rq) invTake(k, b.rq[k]);
  b.fix = { p: 0, need: 130 + 60 * b.tier, idle: 0 };
  emit({ t: 'fixstart', b: b.id });
  return true;
}
function finishRestore(b) {
  const who = releaseBuilders(b, true);
  delete b.fix; b.restored = 1;
  S.stats.restored = (S.stats.restored || 0) + 1;
  recalcJB();
  emit({ t: 'restored', b: b.id, type: b.type, who });
}
const restoredPerk = L => L.perk.replace(/\d+/g, n => String(n * 2));
// the bonus counts a second time, and a restored place is twice as charming
const _rj7 = recalcJB;
recalcJB = function () { _rj7(); if (S) for (const b of S.buildings) if (b.restored && BONUS5[b.type]) { const d = BONUS5[b.type]; for (const k in d) JB[k] = (JB[k] || 0) + d[k]; } };
const _cc7 = calcCharm;
calcCharm = function () { let c = _cc7(); for (const b of S.buildings) if (b.restored) c += 5; return c; };

// free hands rebuild it, the same way they put up a new building
const _ts7 = tickSites;
tickSites = function (dt) {
  _ts7(dt);
  let n = 0;
  for (const b of S.buildings) if (b.fix) {
    n++;
    // nobody can get to it: it slowly finishes itself
    if ((b.fix.idle = (b.fix.idle || 0) + dt) > 25) { b.fix.p += dt * 0.6; if (b.fix.p >= b.fix.need) { finishRestore(b); break; } }
  }
  SITES_OPEN += n;
};
const _pb7 = pickBuild;
pickBuild = function (m) {
  if (_pb7(m)) return true;
  for (const b of S.buildings) if (b.fix && (SITE_N[b.id] || 0) < 6) {
    const acc = accessTiles(b).filter(walkable); if (!acc.length) continue;
    const spot = acc[(Math.random() * acc.length) | 0];
    if (!goTo(m, new Set([spot]))) continue;
    m.task = { type: 'construct', b: b.id, spot, sw: Math.random() * 0.4, ox: (Math.random() - 0.5) * 22, oy: (Math.random() - 0.5) * 14 };
    SITE_N[b.id] = (SITE_N[b.id] || 0) + 1;
    return true;
  }
  return false;
};
const _ar7 = arrive4;
arrive4 = function (m, t, dt) {
  const b = t.type === 'construct' ? BMAP[t.b] : null;
  if (!b || !b.fix) { _ar7(m, t, dt); return; }
  const w = mWork(m), tx = (t.spot % MW) * T + T / 2 + t.ox, ty = ((t.spot / MW) | 0) * T + T / 2 + t.oy;
  m.face = (b.x + 1) * T >= m.x ? 1 : -1;
  m.x += (tx - m.x) * Math.min(1, dt * 5); m.y += (ty - m.y) * Math.min(1, dt * 5);
  m.act += dt * w; b.fix.p += dt * w; b.fix.idle = 0;
  mRec(m, 'b', dt);
  if ((t.sw -= dt * w) <= 0) { t.sw = 0.46 + Math.random() * 0.1; emit({ t: 'hammer', b: b.id, x: m.x, y: m.y, face: m.face, dig: false }); }
  if (b.fix.p >= b.fix.need) finishRestore(b);
};

// ---------------------------------------------------------------- Wonders are founded on timber and stone
const _ss7 = startSite;
startSite = function (type, x, y, cost) {
  const b = _ss7(type, x, y, cost);
  if (BUILDINGS[type].wonder && b.con && b.con.req) {
    const k = WONDER[type].tier;
    b.con.req[0] = Object.assign({ wood: 40 * k, stone: 10 * k }, b.con.req[0]);
    b.con.req[1] = Object.assign({ wood: 20 * k, stone: 20 * k }, b.con.req[1]);
  }
  return b;
};

const _ux7 = updateExtras;
updateExtras = function (dt) { ensure7(); _ux7(dt); ensureRuins(); };
;(window.__stage = window.__stage || []).push('world7.js loaded');
