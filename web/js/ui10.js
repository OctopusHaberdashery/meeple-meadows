// Minifolk Meadows — UI, part 10: what v3.0 adds to the screens. Skills, friends and family trees; festival days;
// the far bank; landscaping; the farm overview; the village and its market day; the donkey carts.
'use strict';

// ---------------------------------------------------------------- building: a Village tab, and why a spot won't do
PANELS.build.tabs.push(['village', 'Village']);
function pseudoWhyNot(type, x, y) {
  const i = idx(x, y);
  if (y >= MH0 && isSouth(i) && !southOpen()) return 'Nobody has found a way across the river yet';
  if (type === 'bridge') return S.cover[i] !== COVER.WATER ? 'A footbridge goes on water' : 'Start from the bank: a footbridge has to join dry land or the bridge already laid';
  if (type === 'turf') return S.cover[i] !== COVER.WATER ? 'That is not water' : isRiver(x, y) ? 'The river is too strong to fill in' : 'An angler or the ducks are using that water';
  if (type === 'pond') return 'A pond needs open grass, and must not cut anyone off';
  return 'That spot needs clear, empty ground';
}
// a footbridge can't be taken up from under somebody's feet
const _rf10 = removeFloor;
removeFloor = function (i) {
  if (S.floor[i] === FLOOR.BRIDGE && (S.minifolks.some(m => tileOf(m) === i) || WALKERS.some(w => tileOf(w) === i))) { toast('Somebody is standing on it', true); return; }
  _rf10(i);
};

// ---------------------------------------------------------------- Minifolk lives: the panel
const _minifolkSig10 = PANELS.minifolk.sig, _minifolkBody10 = PANELS.minifolk.body, _minifolkAct10 = PANELS.minifolk.act;
PANELS.minifolk.sig = p => { const m = S.minifolks.find(x => x.id === p.id); return _minifolkSig10(p) + ':' + (m ? SKILLS.map(s => skillLevel(m, s.id) + '' + Math.floor(skillFrac(m, s.id) * 8)).join('') + friendsOf(m).map(f => f.id).join() : ''); };
function lifeCard(m) {
  const fav = favOf(m), fr = friendsOf(m);
  const rows = SKILLS.filter(s => s.id === fav || (m.sk && m.sk[s.id] > 20)).map(s => {
    const l = skillLevel(m, s.id), pc = Math.round(skillFrac(m, s.id) * 100), plus = Math.round((SKILL_EACH * l + (s.id === fav ? FAV_BONUS : 0)) * 100);
    return `<div class="row" style="margin-top:.25rem;gap:.5rem"><b style="min-width:5.2rem">${s.name}${s.id === fav ? ' ♥' : ''}</b><div class="grow"><div style="height:.4rem;background:rgba(61,42,31,.16);border-radius:.2rem;overflow:hidden"><i style="display:block;height:100%;width:${l >= SKILL_MAX ? 100 : pc}%;background:${s.id === fav ? '#e0607a' : '#6aa84a'}"></i></div></div><span class="s" style="min-width:6.4rem;text-align:right">${SKILL_RANK[l]}${plus ? ' · +' + plus + '%' : ''}</span></div>`;
  }).join('');
  const names = fr.map(f => `<span class="chip" data-a="mgo" data-v="${f.id}" style="cursor:pointer"><img src="${minifolkURL(f.col, f.crop, f.hat)}" style="width:1.1rem;height:1.25rem;vertical-align:middle"> ${esc(f.name)}</span>`).join('');
  return `<div class="sec">Skills and friends</div><div class="card">${rows}
    <div class="s" style="margin-top:.4rem">Likes <b>${SKILL[fav].does}</b> best: learns it faster and does it ${Math.round(FAV_BONUS * 100)}% quicker.</div>
    <div class="row wrap" style="margin-top:.35rem">${fr.length ? `<span class="s">Friends:</span>${names}<span class="s">Works ${Math.round(FRIEND_BONUS * 100)}% faster with one nearby.</span>` : '<span class="s">No close friends yet. They come from time spent side by side.</span>'}</div></div>`;
}
PANELS.minifolk.body = p => { const m = S.minifolks.find(x => x.id === p.id), h = _minifolkBody10(p), cut = h.indexOf('<div class="sec">Jobs</div>'); return m && cut >= 0 ? h.slice(0, cut) + lifeCard(m) + h.slice(cut) : h; };
PANELS.minifolk.act = (a, v, P, el) => {
  if (a === 'mgo') { const m = S.minifolks.find(x => x.id === +v); if (m) { FX.focus(m.x, m.y); openPanel('minifolk', m.id); } return 'stop'; }
  return _minifolkAct10 ? _minifolkAct10(a, v, P, el) : undefined;
};

// ---------------------------------------------------------------- the journal: families
JTABS.push(['family', 'Families']);
function familyHtml() {
  const pairs = S.pairs || [];
  if (!pairs.length) return '<p class="p">No couples yet. When two Minifolk fall in love and are given a cottage, their family is drawn here.</p>';
  const byId = id => S.minifolks.find(m => m.id === id), same = (k, P) => k && ((k[0] === P.a && k[1] === P.b) || (k[0] === P.b && k[1] === P.a));
  const pairOfM = m => pairs.find(P => P.a === m.id || P.b === m.id);
  const face = m => `<span class="chip" data-a="fam" data-v="${m.id}" style="cursor:pointer"><img src="${minifolkURL(m.col, m.crop, m.hat)}" style="width:1.2rem;height:1.4rem;vertical-align:middle"> ${esc(m.name)}</span>`;
  const done = new Set(), line = 'margin-left:.9rem;border-left:2px solid rgba(61,42,31,.25);padding-left:.55rem;margin-top:.3rem';
  const branch = (P, lead) => {
    done.add(P);
    const a = byId(P.a), b = byId(P.b); if (!a || !b) return '';
    const first = lead && lead.id === b.id ? b : a, second = first === a ? b : a;
    let h = `<div class="row wrap">${face(first)}<span style="color:#e0607a">♥</span>${face(second)}</div>`;
    for (const k of S.minifolks.filter(m => same(m.kin, P))) { const KP = pairOfM(k); h += `<div style="${line}">${KP && !done.has(KP) ? branch(KP, k) : face(k)}</div>`; }
    for (const y of (S.kids || []).filter(k => same([k.pa, k.pb], P))) h += `<div style="${line}"><span class="chip">🌱 ${esc(y.name)} <span class="s">growing up</span></span></div>`;
    return h;
  };
  const hasParents = m => m && m.kin && pairs.some(P => same(m.kin, P));
  let h = '', n = 0;
  for (const P of pairs) if (!done.has(P) && !hasParents(byId(P.a)) && !hasParents(byId(P.b))) { const t = branch(P); if (t) { h += `<div class="card">${t}</div>`; n++; } }
  for (const P of pairs) if (!done.has(P)) { const t = branch(P); if (t) h += `<div class="card">${t}</div>`; }
  const born = S.minifolks.filter(m => m.homeborn).length;
  return `<p class="s">${pairs.length} ${pairs.length === 1 ? 'couple' : 'couples'} · ${born} Minifolk born on the meadow. Tap a name to find them.</p>` + h;
}
const _jBody10 = PANELS.journal.body, _jSig10 = PANELS.journal.sig, _jAct10 = PANELS.journal.act;
PANELS.journal.body = p => p.tab === 'family' ? familyHtml() : _jBody10(p);
PANELS.journal.sig = p => p.tab === 'family' ? (S.pairs || []).length + ':' + (S.kids || []).length + ':' + S.minifolks.length : _jSig10(p);
PANELS.journal.act = (a, v, P, el) => {
  if (a === 'fam') { const m = S.minifolks.find(x => x.id === +v); if (m) { FX.focus(m.x, m.y); openPanel('minifolk', m.id); } return 'stop'; }
  return _jAct10 ? _jAct10(a, v, P, el) : undefined;
};

// ---------------------------------------------------------------- the farm overview
const OV_KINDS = [['farm', 'In the beds'], ['haul', 'Carrying'], ['water', 'Watering'], ['build', 'Building'], ['fish', 'Fishing']];
function overviewData() {
  const D = { doing: {}, idle: [], shops: { work: 0, wait: 0, stuck: [], idle: [], done: 0 }, short: {}, chains: {}, beds: {}, ripe: 0, empty: 0, dry: 0, hurt: 0, plots: 0 };
  for (const m of S.minifolks) { const k = m.task && SKILL_OF[m.task.type]; if (k) D.doing[k] = (D.doing[k] || 0) + 1; else D.idle.push(m); }
  for (const b of S.buildings) {
    const d = BUILDINGS[b.type]; if (!d.proc || d.tree || b.of) continue;
    if (!b.recipe || b.phase === 'idle') { D.shops.idle.push(b); continue; }
    const r = RECIPE[b.recipe], c = D.chains[b.recipe] || (D.chains[b.recipe] = { r, n: 0, work: 0, stuck: 0 });
    c.n++;
    if (b.phase === 'work') { D.shops.work++; c.work++; }
    else if (b.phase === 'done') D.shops.done++;
    else {
      const miss = Object.keys(r.in).filter(k => (b.got[k] || 0) < r.in[k] && !((S.inv[k] || 0) > 0) && !((b.transit[k] || 0) > 0));
      if (miss.length) { D.shops.stuck.push([b, miss]); c.stuck++; for (const k of miss) D.short[k] = (D.short[k] || 0) + 1; } else D.shops.wait++;
    }
  }
  for (const k in S.plots) {
    const p = S.plots[k]; D.plots++;
    D.beds[p.crop] = (D.beds[p.crop] || 0) + 1;
    if (p.st === 2) D.ripe++; else if (p.st === 0) D.empty++;
    if (needsWater(p)) D.dry++;
    if (p.dmg || p.pest) D.hurt++;
  }
  return D;
}
PANELS.overview = {
  head: () => `${iconImg('journal', 'lg')}<h2>Farm overview<small>Who is doing what, what is waiting, and what is running short</small></h2>`,
  sig: () => Math.floor(S.playTime / 2) + ':' + S.buildings.length,
  body: () => {
    const D = overviewData(), f = festNow();
    const num = (n, l) => `<span class="chip"><b>${n}</b>&nbsp;${l}</span>`;
    let h = '';
    // today
    const bits = [];
    if (f) bits.push(`${f.emoji} <b>${f.name}</b> today. ${f.sub}.`); else if (S.fest) bits.push(`Next festival in ${festDaysTo() || 1} ${festDaysTo() <= 1 ? 'day' : 'days'}.`);
    if (typeof villageLine === 'function') { const v = villageLine(); if (v) bits.push(v); }
    bits.push(`Charm ${CHARM}.`);
    h += `<p class="s">${bits.join(' ')}</p>`;
    // Minifolk
    h += `<div class="sec">Minifolk</div><div class="row wrap">${OV_KINDS.filter(([k]) => D.doing[k]).map(([k, l]) => num(D.doing[k], l)).join('')}${num(D.idle.length, 'at a loose end')}</div>`;
    if (D.idle.length) h += `<div class="row wrap" style="margin-top:.3rem">${D.idle.slice(0, 14).map(m => `<span class="chip" data-a="ovm" data-v="${m.id}" style="cursor:pointer"><img src="${minifolkURL(m.col, m.crop, m.hat)}" style="width:1.1rem;height:1.25rem;vertical-align:middle"> ${esc(m.name)}</span>`).join('')}${D.idle.length > 14 ? `<span class="s">and ${D.idle.length - 14} more</span>` : ''}</div>`;
    // workshops
    const sh = D.shops;
    h += `<div class="sec">Workshops</div><div class="row wrap">${num(sh.work, 'working')}${num(sh.wait, 'being stocked')}${num(sh.done, 'waiting to be emptied')}${num(sh.stuck.length, 'stuck')}${num(sh.idle.length, 'with nothing to make')}</div>`;
    const go = (b, why) => `<div class="card"><div class="row"><img class="bimg" style="width:2.2rem;height:2.2rem" src="${buildingURL(b.type)}"><div class="grow"><div class="t">${BUILDINGS[b.type].name}</div><div class="s">${why}</div></div><button class="btn sm" data-a="ovb" data-v="${b.id}">Show</button></div></div>`;
    for (const [b, miss] of sh.stuck.slice(0, 6)) h += go(b, `Making ${ITEM[RECIPE[b.recipe].out[0]].name}, but there is no ${miss.map(k => ITEM[k].name).join(' or ')} in storage.`);
    for (const b of sh.idle.slice(0, 6)) h += go(b, b.recipe ? 'Stopped. Start it again from its panel.' : 'Nothing chosen to make.');
    if (sh.stuck.length + sh.idle.length > 12) h += `<p class="s">and ${sh.stuck.length + sh.idle.length - 12} more.</p>`;
    // running short
    const short = Object.keys(D.short);
    if (short.length) h += `<div class="sec">Running short</div><div class="row wrap">${short.map(k => `<span class="chip ing bad" data-a="ovi" data-v="${k}">${iconImg(k, 'sm')}${ITEM[k].name} <span class="s">· ${D.short[k]} waiting</span></span>`).join('')}</div><p class="s">Tap one to see where it comes from.</p>`;
    // chains
    const ch = Object.values(D.chains);
    if (ch.length) {
      h += `<div class="sec">What is being made</div>`;
      for (const c of ch.sort((a, b) => b.n - a.n)) {
        const out = c.r.out[0];
        h += `<div class="row wrap" style="margin:.2rem 0">${Object.keys(c.r.in).map(k => `<span class="chip ${(S.inv[k] || 0) >= c.r.in[k] ? 'ok' : 'bad'}">${iconImg(k, 'sm')}${fmt(S.inv[k] || 0)}</span>`).join('')}<span class="arrow">➜</span><span class="chip">${iconImg(out, 'sm')}<b>${ITEM[out].name}</b>&nbsp;${fmt(S.inv[out] || 0)}</span><span class="s">${c.n} ${BUILDINGS[c.r.at].name}${c.n > 1 ? 's' : ''}: ${c.work} working${c.stuck ? ', ' + c.stuck + ' stuck' : ''}</span></div>`;
      }
    }
    // beds
    h += `<div class="sec">Beds</div><div class="row wrap">${num(D.plots, 'plots')}${num(D.ripe, 'ripe')}${num(D.empty, 'waiting to be sown')}${hasWell() ? num(D.dry, 'dry') : ''}${D.hurt ? num(D.hurt, 'chewed') : ''}</div>
      <div class="row wrap" style="margin-top:.3rem">${Object.keys(D.beds).sort((a, b) => D.beds[b] - D.beds[a]).map(k => `<span class="chip">${iconImg(k, 'sm')}${D.beds[k]}</span>`).join('')}</div>`;
    return h;
  },
  act: (a, v) => {
    if (a === 'ovm') { const m = S.minifolks.find(x => x.id === +v); if (m) { FX.focus(m.x, m.y); openPanel('minifolk', m.id); } return 'stop'; }
    if (a === 'ovb') { const b = BMAP[+v]; if (b) { focusB(b); openPanel('proc', b.id); } return 'stop'; }
    if (a === 'ovi') { findSource(v); return 'stop'; }
  },
};

// ---------------------------------------------------------------- pills at the side
const _xa10 = extraAlerts, _xac10 = extraAlertClick;
extraAlerts = function (items) {
  _xa10(items);
  const f = festNow();
  if (f) items.push(`<button class="pill alert good" data-a="fest"><span style="font-size:1.2rem;padding-left:.3rem">${f.emoji}</span><span>${f.name.split(' ')[0]}</span></button>`);
  if (typeof villageAlerts === 'function') villageAlerts(items);
  items.push(`<button class="pill alert" data-a="overview"><span style="font-size:1.2rem;padding-left:.3rem">📋</span><span>Overview</span></button>`);
};
extraAlertClick = function (a) {
  if (a === 'overview') openPanel('overview');
  else if (a === 'fest') { const f = festNow(); if (f) toast(`${f.emoji} <b>${f.name}</b>: ${f.sub}.`); }
  else if (typeof villageAlertClick === 'function' && villageAlertClick(a)) return;
  else _xac10(a);
};

// ---------------------------------------------------------------- things that happen
const _extraEvent10 = onExtraEvent;
onExtraEvent = function (e) {
  switch (e.t) {
    case 'skillup': {
      const m = S.minifolks.find(x => x.id === e.m); if (!m) return true;
      emote(m, 'wow'); AUDIO.sfx('twinkle');
      if (e.lvl === 3 || e.lvl === SKILL_MAX) toast(`<b>${esc(m.name)}</b> is now ${e.lvl === SKILL_MAX ? 'a master' : 'skilled'} at ${SKILL[e.sk].does}.`);
      return true;
    }
    case 'friends': {
      const a = S.minifolks.find(x => x.id === e.a), b = S.minifolks.find(x => x.id === e.b); if (!a || !b) return true;
      emote(a, 'heart'); emote(b, 'heart');
      S.stats.friends = (S.stats.friends | 0) + 1;
      if (S.stats.friends <= 3) toast(`<b>${esc(a.name)}</b> and <b>${esc(b.name)}</b> have become friends. Friends work a little faster side by side.`);
      return true;
    }
    case 'festival': { const f = FESTS[e.k]; celebrate({ title: f.name, sub: f.sub, emoji: f.emoji, conf: 90, sfx: 'level' }); return true; }
    case 'festend': toast(`The ${FESTS[e.k].name} is over. The next festival is in ${FEST_EVERY} days.`); return true;
    case 'southopen': celebrate({ title: 'The far bank is open', sub: 'New land to clear, and three crops that grow nowhere else', emoji: '🌉', conf: 120, sfx: 'level' }); return true;
    case 'southonly': toast(`<b>${CROP[e.crop].name}</b> only grows in the wet ground across the river.`, true); return true;
  }
  return _extraEvent10(e);
};
// ---------------------------------------------------------------- the village
const _buildSig10 = PANELS.build.sig, _buildBody10 = PANELS.build.body;
PANELS.build.sig = p => _buildSig10(p) + (p.tab === 'village' ? ':' + (houseWhyNot() ? 0 : 1) + housesAllowed() + villageHomes().length + (S.inv.wood | 0) + ':' + (S.inv.stone | 0) : '');
PANELS.build.body = p => {
  if (p.tab !== 'village') return _buildBody10(p);
  const n = villageHomes().length;
  return `<div class="card" style="background:#f3f7e6"><div class="row"><div class="grow"><div class="t">${n ? VTIERS[villageTier()].name + ': ' + n + (n === 1 ? ' family' : ' families') : 'Nobody has settled here yet'}</div>
    <div class="s">The meadow's Charm (${CHARM}) will keep ${housesAllowed()} of ${BUILDINGS.house.max} families. Every third day is market day, when they buy from your stall.</div></div><button class="btn sm" data-a="open" data-v="village">The village</button></div></div>` + _buildBody10(p);
};
const vPic = (f, w) => `<img src="${minifolkURL(f.col, 'founder', f.hat)}" style="width:${w}rem;height:${(w * 1.13).toFixed(2)}rem">`;
const stallPrice = (id, fav) => sellPrice(id) * (1 + stallPrem() * (fav ? 2 : 1));
function marketLine() {
  if (!villageHomes().length) return '';
  if (marketOpen()) return `🧺 <b>Market day</b>: the stall is open until late afternoon.`;
  if (marketToday()) return S.day < MKT_OPEN ? '🧺 <b>Market day</b> today: the stall opens in the morning.' : '🧺 Market day is over for today.';
  const d = marketDaysTo(); return `Next market day ${d <= 1 ? 'tomorrow' : 'in ' + d + ' days'}.`;
}
const villageLine = () => { const n = villageHomes().length; return n ? `${VTIERS[villageTier()].name} of ${n} ${n === 1 ? 'family' : 'families'}. ${marketLine()}` : ''; };
PANELS.village = {
  head: () => `<img class="bimg" style="width:2.8rem;height:2.8rem" src="${buildingURL('house')}"><h2>${villageHomes().length ? VTIERS[villageTier()].name : 'The village'}<small>${villageHomes().length} of ${BUILDINGS.house.max} families · Charm ${CHARM}</small></h2>`,
  sig: () => { const V = village(); return villageHomes().length + ':' + villageTier() + ':' + V.stall.join() + ':' + V.n + ':' + (marketOpen() ? 1 : 0) + (marketToday() ? 1 : 0) + ':' + housesAllowed() + ':' + Object.keys(S.inv).filter(k => S.inv[k] >= 1).length + ':' + Math.floor(S.playTime / 5); },
  body: () => {
    const V = village(), homes = villageHomes(), tier = villageTier(), slots = stallSlots(), goods = stallGoods();
    let h = '';
    if (!homes.length) {
      h += `<p class="p">A pretty, well-kept meadow draws people who want to live by it. Build a <b>Settler's House</b> (Build → Village) and a family will move in. They buy from your stall on market days, and lend a hand at every workshop within ${HOUSE_REACH} tiles of their house, which then works ${Math.round(HOUSE_HELP * 100)}% faster.</p>
        <p class="s">Each house takes ${HOUSE_WOOD} wood and ${HOUSE_STONE} stone as well as coins. The first family comes for the asking; each one after that wants ${CHARM_PER_HOUSE} more Charm.</p>`;
      return h + `<button class="btn" data-a="vbuild">${iconImg('hammer')} Build → Village</button>`;
    }
    const next = VTIERS[tier + 1];
    h += `<p class="s">${next ? `${next.n - homes.length} more ${next.n - homes.length === 1 ? 'family' : 'families'} and this becomes a <b>${next.name}</b>: one more place on the stall, and the villagers pay ${Math.round(STALL_PREM_TIER * 100)}% more.` : 'A proper town, as big as the meadow can hold.'}
      ${bCount('house') < BUILDINGS.house.max ? (bCount('house') >= housesAllowed() ? ` The next family is waiting for <b>${bCount('house') * CHARM_PER_HOUSE} Charm</b> (now ${CHARM}).` : ' There is room for another family now.') : ''}</p>`;
    // market day
    h += `<div class="sec">Market day</div><div class="card"><div class="t">${marketLine()}</div>
      <div class="s">Every third day the villagers come to the market and buy from your stall, straight out of storage, for <b>${Math.round(stallPrem() * 100)}% more</b> than the usual price. A family pays <b>${Math.round(stallPrem() * 200)}% more</b> for its favourite.</div>
      ${V.on || (marketToday() && V.n) ? `<div class="s" style="margin-top:.3rem">Sold today: <b>${fmt(V.n)}</b> for ${iconImg('coin', 'sm')}<b>${fmt(V.v)}</b></div>` : ''}${V.days ? `<div class="s">${V.days} market ${V.days === 1 ? 'day' : 'days'} so far · best ${iconImg('coin', 'sm')}${fmt(V.best)} · all told ${iconImg('coin', 'sm')}${fmt(V.total)}</div>` : ''}</div>`;
    // the stall
    h += `<div class="sec">Your stall (${goods.length}/${slots})</div><div class="row wrap">`;
    for (const k of goods) h += `<span class="chip ing ${(S.inv[k] || 0) >= 1 ? 'ok' : 'bad'}" data-a="stall" data-v="${k}" style="cursor:pointer">${iconImg(k, 'sm')}${ITEM[k].name} <span class="s">${fmt(Math.floor(S.inv[k] || 0))} · ${iconImg('coin', 'sm')}${fmt(stallPrice(k))}</span> ✕</span>`;
    for (let k = goods.length; k < slots; k++) h += `<span class="chip" style="opacity:.55">empty place</span>`;
    h += `</div>`;
    const favs = new Set(homes.map(b => b.fam.fav));
    const can = Object.keys(S.inv).filter(k => ITEM[k] && S.inv[k] >= 1 && !goods.includes(k) && k !== 'wood' && k !== 'stone' && sellPrice(k) > 0).sort((a, b) => (favs.has(b) - favs.has(a)) || sellPrice(b) - sellPrice(a)).slice(0, 30);
    if (goods.length < slots) h += can.length ? `<p class="s" style="margin:.35rem 0 .2rem">Tap something from storage to set it out (♥ is somebody's favourite):</p><div class="row wrap">${can.map(k => `<span class="chip" data-a="stall" data-v="${k}" style="cursor:pointer">${iconImg(k, 'sm')}${ITEM[k].name}${favs.has(k) ? ' <span style="color:#e0607a">♥</span>' : ''} <span class="s">${fmt(Math.floor(S.inv[k]))}</span></span>`).join('')}</div>` : `<p class="s">There is nothing in storage to set out.</p>`;
    else h += `<p class="s" style="margin-top:.3rem">Tap something on the stall to take it off.</p>`;
    // families
    h += `<div class="sec">Families</div>`;
    for (const b of homes) { const f = b.fam; h += `<div class="card"><div class="row">${vPic(f, 2)}<div class="grow"><div class="t">The ${esc(f.name)}s</div><div class="s">Fond of ${iconImg(f.fav, 'sm')}<b>${ITEM[f.fav] ? ITEM[f.fav].name : f.fav}</b>${f.spent ? ' · spent ' + fmt(f.spent) + ' coins at your stall' : ''}</div></div><button class="btn sm" data-a="vfind" data-v="${b.id}">Show</button></div></div>`; }
    return h;
  },
  act: (a, v) => {
    if (a === 'stall') { if (!stallToggle(v)) { toast('The stall is full. Tap something on it to take it off first.', true); AUDIO.sfx('error'); } else AUDIO.sfx('tap'); renderPanel(true); return 'stop'; }
    if (a === 'vfind') { const b = BMAP[+v]; if (b) { focusB(b); openPanel('bldg', b.id); } return 'stop'; }
    if (a === 'vbuild') { openPanel('build', null, 'village'); return 'stop'; }
  },
};
// the house and the stable, when tapped
const CART_WHY = { noroad: 'There is no path at the stable door. Lay any kind of path beside it.', nostore: 'Its paths do not reach a storehouse. Join them up, or lay a path to a storehouse wall.', noshop: 'Its paths do not reach a workshop with something to make.', nowork: 'Nothing to carry just now.' };
const _bldgBody10 = PANELS.bldg.body, _bldgSig10 = PANELS.bldg.sig, _bldgAct10 = PANELS.bldg.act, _bldgHead10 = PANELS.bldg.head;
PANELS.bldg.head = p => { const b = BMAP[p.id]; return b && b.type === 'house' && b.fam ? `<img class="bimg" style="width:2.8rem;height:2.8rem" src="${buildingURL('house')}"><h2>The ${esc(b.fam.name)}s' house</h2>` : _bldgHead10(p); };
PANELS.bldg.sig = p => {
  const b = BMAP[p.id]; if (!b) return _bldgSig10(p);
  if (b.type === 'house') return 'house' + (b.fam ? b.fam.fav + (b.fam.spent | 0) : '') + (marketToday() ? 1 : 0) + ':' + houseShops(b).length;
  if (b.type === 'stable') { const c = CARTS.get(b.id); return 'stable' + (c ? c.st + c.why + c.stops.length + cartLoad(c) : '') + (b.hauled | 0); }
  return _bldgSig10(p);
};
PANELS.bldg.body = p => {
  const b = BMAP[p.id], tail = `<div class="sec">Building</div><div class="row"><button class="btn sm" data-a="move">${iconImg('move', 'sm')} Move</button><button class="btn sm red" data-a="demolish">${iconImg('trash', 'sm')} Demolish</button></div>`;
  if (b.type === 'house') {
    const f = b.fam, ns = houseShops(b).length, pc = Math.round(HOUSE_HELP * 100);
    const help = `<div class="card"><div class="t">🔨 ${ns ? `Lending a hand at ${ns} workshop${ns === 1 ? '' : 's'}` : 'No workshop near enough to help at'}</div><div class="s">${ns ? `Each workshop within ${HOUSE_REACH} tiles of this house works <b>${pc}% faster</b>, and faster again for every other family in reach of it.` : `A workshop within ${HOUSE_REACH} tiles of this house would work ${pc}% faster. Move the house, or build one nearer.`}</div></div>`;
    if (!f) return `<p class="p">A family is on its way.</p>` + tail;
    return `<div class="card" style="background:#f3f7e6"><div class="row">${vPic(f, 3)}<div class="grow"><div class="t">The ${esc(f.name)} family</div><div class="s">Fond of ${iconImg(f.fav, 'sm')}<b>${ITEM[f.fav] ? ITEM[f.fav].name : f.fav}</b>, and will pay ${Math.round(stallPrem() * 200)}% over the odds for it on market day.</div>${f.spent ? `<div class="s">Spent ${iconImg('coin', 'sm')}${fmt(f.spent)} at your stall so far.</div>` : ''}</div></div>
      <div class="row" style="margin-top:.3rem"><span class="s grow">${marketLine()}</span><button class="btn sm" data-a="open" data-v="village">The village</button></div></div>` + help + tail;
  }
  if (b.type === 'stable') {
    const c = CARTS.get(b.id), load = c ? Object.keys(c.load).filter(k => c.load[k] > 0) : [];
    let st = 'Harnessing up.';
    if (c) st = c.st === 'idle' ? (CART_WHY[c.why] || 'Waiting at the stable.') : c.stops.length && c.stops[0].home ? 'On the way home.' : 'Out on its round.';
    return `<p class="p">${BUILDINGS.stable.desc}</p><div class="card"><div class="t">🫏 ${st}</div>
      ${load.length ? `<div class="row wrap" style="margin-top:.3rem"><span class="s">On the cart:</span>${load.map(k => `<span class="chip">${iconImg(k, 'sm')}${fmt(c.load[k])}</span>`).join('')}</div>` : ''}
      <div class="s" style="margin-top:.3rem">Carries up to ${CART_CAP} things a round: out from a storehouse with what the workshops are waiting for, and back with what they have made. It keeps to paths, of any kind, and crosses footbridges.</div>
      ${b.hauled ? `<div class="s">Carried so far: <b>${fmt(b.hauled)}</b> in ${fmt(b.rounds | 0)} ${b.rounds === 1 ? 'round' : 'rounds'}.</div>` : ''}</div>` + tail;
  }
  return _bldgBody10(p);
};
function villageAlerts(items) {
  if (marketOpen()) items.push(`<button class="pill alert good" data-a="village"><span style="font-size:1.2rem;padding-left:.3rem">🧺</span><span>${stallGoods().some(k => S.inv[k] >= 1) ? 'Market day' : 'Set out stall'}</span></button>`);
}
function villageAlertClick(a) { if (a === 'village') { openPanel('village'); return true; } return false; }

const _extraEvent10b = onExtraEvent;
onExtraEvent = function (e) {
  switch (e.t) {
    case 'settled': {
      const b = BMAP[e.b]; if (!b || !b.fam) return true;
      const first = villageHomes().length <= 1 && !(S.stats.settled | 0);
      S.stats.settled = (S.stats.settled | 0) + 1;
      AUDIO.sfx('twinkle');
      if (first) celebrate({ title: 'Your first settlers', sub: `The ${b.fam.name} family have moved in. Every third day is market day.`, emoji: '🏡', conf: 80, sfx: 'level' });
      else toast(`🏡 The <b>${esc(b.fam.name)}</b> family have moved in. They are fond of ${iconImg(b.fam.fav, 'sm')}<b>${ITEM[b.fam.fav] ? ITEM[b.fam.fav].name : ''}</b>.`);
      return true;
    }
    case 'vtier': celebrate({ title: `Your meadow has a ${VTIERS[e.tier].name}`, sub: `One more place on the market stall, and the villagers now pay ${Math.round(stallPrem() * 100)}% over the usual price`, emoji: e.tier === 3 ? '🏘' : '🏡', conf: 140, sfx: 'level' }); return true;
    case 'mktopen': toast(stallGoods().length ? '🧺 <b>Market day!</b> The villagers are on their way to your stall.' : '🧺 <b>Market day!</b> Your stall is empty: tap the Market day pill to set something out.'); AUDIO.sfx('chirp'); return true;
    case 'mktclose': if (e.n) toast(`🧺 Market day is over. The villagers bought <b>${fmt(e.n)}</b> things for ${iconImg('coin', 'sm')}<b>${fmt(e.v)}</b>.`); else toast('🧺 Market day is over. Nothing was sold from the stall this time.'); return true;
    case 'cart': return true;
  }
  return _extraEvent10b(e);
};
;(window.__stage = window.__stage || []).push('ui10.js loaded');
