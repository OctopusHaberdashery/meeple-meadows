// Minifolk Meadows — world, part 9: Minifolk lives (skills that grow with the work, favourite jobs, friends),
// festival days, and what landscaping adds to Charm.
'use strict';

// ---------------------------------------------------------------- skills, favourites, friends
// A Minifolk gets better at the kinds of work it does most. Each has one kind it likes best, which it learns
// faster and does a little quicker. Minifolk who spend time near each other become friends, and work a little
// faster when a friend is close by.
const SKILLS = [
  { id: 'farm', name: 'Farming', does: 'working the beds', tasks: ['harvest', 'plant', 'mend', 'gather'] },
  { id: 'haul', name: 'Carrying', does: 'fetching and carrying', tasks: ['supply', 'deliver', 'collect'] },
  { id: 'water', name: 'Watering', does: 'watering', tasks: ['water', 'fill'] },
  { id: 'fish', name: 'Fishing', does: 'fishing', tasks: ['fish'] },
  { id: 'build', name: 'Building', does: 'building', tasks: ['construct'] },
];
const SKILL = Object.fromEntries(SKILLS.map(s => [s.id, s])), SKILL_OF = {};
SKILLS.forEach(s => s.tasks.forEach(t => SKILL_OF[t] = s.id));
const SKILL_MAX = 5, SKILL_EACH = 0.04, FAV_BONUS = 0.06, FRIEND_BONUS = 0.05, FRIEND_AT = 45, FRIEND_MAX = 3;
const SKILL_RANK = ['New to it', 'Learning', 'Handy', 'Skilled', 'Expert', 'Master'];
const skillNeed = l => Math.round(420 * Math.pow(l, 1.6));          // seconds of that work to reach level l: 7 min, 21, 41, 64, 92
const skillLevel = (m, id) => { const v = (m.sk && m.sk[id]) || 0; let l = 0; while (l < SKILL_MAX && v >= skillNeed(l + 1)) l++; return l; };
const skillFrac = (m, id) => { const l = skillLevel(m, id); if (l >= SKILL_MAX) return 1; const a = l ? skillNeed(l) : 0; return (((m.sk && m.sk[id]) || 0) - a) / (skillNeed(l + 1) - a); };
const FAV_POOL = ['farm', 'farm', 'farm', 'haul', 'haul', 'water', 'build', 'fish'];
const favOf = m => m.fav || (m.fav = FAV_POOL[Math.floor(hash2(m.id, 3, 11) * FAV_POOL.length) % FAV_POOL.length]);
function friendsOf(m) {
  if (!m.fr) return [];
  return Object.keys(m.fr).filter(k => m.fr[k] >= FRIEND_AT).sort((a, b) => m.fr[b] - m.fr[a]).slice(0, FRIEND_MAX).map(k => S.minifolks.find(o => o.id === +k)).filter(Boolean);
}
const LIFE = new WeakMap();                                           // Minifolk -> how much faster it is working just now
const lifeMult = m => LIFE.get(m) || 1;
let _lifeT = 0, _friendT = 0, _pruneT = 0;
const _nearFriend = new WeakSet();
function tickLives(dt) {
  if ((_lifeT += dt) >= 1) {
    const step = _lifeT; _lifeT = 0;
    for (const m of S.minifolks) {
      const k = m.task && SKILL_OF[m.task.type];
      let mult = 1;
      if (k) {
        const sk = m.sk || (m.sk = {}), fav = favOf(m) === k, before = skillLevel(m, k);
        sk[k] = Math.round(((sk[k] || 0) + step * (fav ? 1.5 : 1)) * 10) / 10;
        const now = skillLevel(m, k);
        if (now > before) emit({ t: 'skillup', m: m.id, sk: k, lvl: now });
        mult += SKILL_EACH * now + (fav ? FAV_BONUS : 0);
      }
      if (_nearFriend.has(m)) mult += FRIEND_BONUS;
      LIFE.set(m, mult);
    }
  }
  if ((_friendT += dt) >= 4) {
    _friendT = 0;
    const L = S.minifolks, r1 = (2.2 * T) ** 2, r2 = (3 * T) ** 2, tops = new Map();
    for (const m of L) { _nearFriend.delete(m); tops.set(m, friendsOf(m)); }
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j], d = (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
      if (d > r2) continue;
      if (tops.get(a).includes(b)) { _nearFriend.add(a); if (a.moving === false || !a.task) emote(a, 'heart', 0.02); }
      if (tops.get(b).includes(a)) _nearFriend.add(b);
      if (d > r1) continue;
      const fa = a.fr || (a.fr = {}), fb = b.fr || (b.fr = {});
      fa[b.id] = Math.min(400, (fa[b.id] || 0) + 1); fb[a.id] = Math.min(400, (fb[a.id] || 0) + 1);
      if (fa[b.id] === FRIEND_AT && friendsOf(a).includes(b) && friendsOf(b).includes(a)) emit({ t: 'friends', a: a.id, b: b.id });
    }
    if ((_pruneT += 4) >= 60) {       // forget passing acquaintances and Minifolk who have gone
      _pruneT = 0;
      const alive = new Set(L.map(m => String(m.id)));
      for (const m of L) if (m.fr) {
        for (const k in m.fr) if (!alive.has(k)) delete m.fr[k];
        const ks = Object.keys(m.fr); if (ks.length > 10) ks.sort((p, q) => m.fr[q] - m.fr[p]).slice(8).forEach(k => delete m.fr[k]);
      }
    }
  }
}

// ---------------------------------------------------------------- festival days
// Every fourth day is a festival, from one dawn to the next. Nothing is locked behind them: each brings a small
// bonus for the day, a festival order on the board, and a meadow dressed up for it.
const FESTS = [
  { id: 'fair', name: 'Harvest Fair', emoji: '🎪', sub: 'Everything sells for 10% more until tomorrow\'s dawn' },
  { id: 'kite', name: 'Kite Day', emoji: '🪁', sub: 'A fine breeze: crops grow 15% faster until tomorrow\'s dawn' },
  { id: 'lantern', name: 'Lantern Night', emoji: '🏮', sub: 'Lanterns go up at dusk, and everyone stays merry till morning' },
];
const FEST_EVERY = 4;
const festNow = () => S && S.fest && S.fest.cur ? FESTS[S.fest.cur.k] : null;
const festSell = () => { const f = festNow(); return f && f.id === 'fair' ? 1.1 : 1; };
const festGrow = () => { const f = festNow(); return f && f.id === 'kite' ? 1.15 : 1; };
const festDaysTo = () => { const F = S.fest; return F ? FEST_EVERY - 1 - (F.d % FEST_EVERY) : FEST_EVERY; };
function festStart(k) {
  const F = S.fest;
  F.cur = { k, d: F.d }; F.n = (F.n | 0) + 1;
  for (const m of S.minifolks) m.happy = Math.max(m.happy || 0, S.playTime + 240);
  if (typeof hasBoard === 'function' && hasBoard()) {
    const o = newOrder();
    if (o) { o.fest = 1; o.reward = Math.round(o.reward * 1.8); o.t = DAY_LEN; S.orders.push(o); emit({ t: 'order', o }); }
  }
  emit({ t: 'festival', k });
}
function tickFest(dt) {
  const F = S.fest || (S.fest = { d: 0, last: S.day, cur: null, n: 0 });
  const dawn = F.last < 0.2 && S.day >= 0.2 && S.day < 0.6;
  F.last = S.day;
  if (F.cur && F.cur.k === 2 && S.day > 0.74) for (const m of S.minifolks) if (!(m.happy > S.playTime + 30)) m.happy = S.playTime + 120;      // merry all night
  if (!dawn || S.slot === -1) return;
  F.d++;
  if (F.cur) { const was = F.cur.k; F.cur = null; S.orders = S.orders.filter(o => !o.fest); emit({ t: 'festend', k: was }); }
  if (F.d % FEST_EVERY === FEST_EVERY - 1 && S.level >= 1) festStart(F.n % FESTS.length);
}

// ---------------------------------------------------------------- landscaping and Charm
// fences and hedges count a little each (their charm is set in data.js); well-laid paths count too, up to a point
let _pathCharm = 0, _pathCharmT = 0;
const _calcCharm9 = calcCharm;
calcCharm = function () {
  if ((_pathCharmT -= 2) <= 0) { _pathCharmT = 6; let n = 0; for (let i = 0; i < S.floor.length; i++) if (S.floor[i] >= 3) n++; _pathCharm = Math.min(8, n * 0.05); }
  return Math.round((_calcCharm9() + _pathCharm) * 10) / 10 | 0;
};
const landCharm = () => { let c = _pathCharm; for (const b of S.buildings) if (b.type === 'fence' || b.type === 'hedge' || b.type === 'roses' || b.type === 'sundial') c += BUILDINGS[b.type].charm || 1; return Math.round(c * 10) / 10; };

const _ux9 = updateExtras;
updateExtras = function (dt) { _ux9(dt); tickLives(dt); tickFest(dt); };
;(window.__stage = window.__stage || []).push('world9.js loaded');
