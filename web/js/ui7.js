// Minifolk Meadows — interface, part 7: portraits of the 3D Minifolk, restoring ruins, and goals you can tap through
// to see exactly how each thing is made.
'use strict';

// ---------------------------------------------------------------- portraits
minifolkURL = function (col, crop, hat) {
  const k = col + crop + (hat || '');
  if (!mURL[k]) { const c = newCanvas(64, 72), g = c.getContext('2d'); g.translate(32, 67); g.scale(1.95, 1.95); rigStill(g, col, crop, hat, 0.8); mURL[k] = c.toDataURL(); }
  return mURL[k];
};

// ---------------------------------------------------------------- how a thing is made
const recipeFor = id => RECIPES.find(r => r.out[0] === id && recipeUnlocked(r)) || RECIPES.find(r => r.out[0] === id) || null;
const lvlOfCrop = id => { for (let L = 0; L < LEVELS.length; L++) if (LEVELS[L].crop === id) return L; return 0; };
const TAB_NAME = { farm: 'Farm', craft: 'Crafting', animal: 'Animals', trees: 'Trees', water: 'Fishing', core: 'Homestead', decor: 'Decor', wonder: 'Wonders' };
// everything a batch of `id` needs, all the way down to what is grown, caught or gathered: raw[id] += n, at[building] = 1
function rawNeeds(id, n, raw, at, depth) {
  const r = recipeFor(id);
  if (!r || !Object.keys(r.in).length || (depth | 0) > 8) { raw[id] = (raw[id] || 0) + n; if (r) at[r.at] = 1; return; }
  at[r.at] = 1;
  const batches = Math.ceil(n / r.out[1]);
  for (const k in r.in) rawNeeds(k, r.in[k] * batches, raw, at, (depth | 0) + 1);
}
function sourceLine(id) {
  if (CROP[id]) {
    // crops that no level unlocks: the far-meadow three wait for the footbridge, and bee flowers have a level of their own
    const c = CROP[id], L = c.flower ? c.lvl : lvlOfCrop(id); let n = 0; for (const k in S.plots) if (S.plots[k].crop === id) n++;
    if (c.south && !southOpen()) return 'Grows only in the wet ground across the river to the south, ripe in ' + fmtTime(c.grow) + ' · 🔒 lay a Footbridge (Build → Decor) three tiles across the river to reach it';
    return (c.flower ? 'A bee flower, grown in a garden plot' : c.south ? 'Grown in garden plots across the river, ripe in ' + fmtTime(c.grow) : 'Grown in garden plots, ripe in ' + fmtTime(c.grow)) + (cropUnlocked(id) ? (n ? ` · ${n} plot${n > 1 ? 's' : ''} planted` : ' · none planted yet') : ` · 🔒 unlocks at level ${L + 1}`);
  }
  if (FISHMAP[id]) return 'Caught at a Fishing Dock by a Minifolk with the Fish job';
  if (id === 'wood') return 'Left behind when you clear trees and bushes';
  if (id === 'stone') return 'Left behind when you clear rocks';
  if (id === 'fertilizer') return 'Made in a Compost Bin from spent plants';
  if (ITEM[id] && ITEM[id].seed) return 'Bought at the Market (Seeds), or found while clearing woodland';
  return '';
}
function buildingLine(type) {
  const d = BUILDINGS[type], n = bReady(type), site = S.buildings.some(b => b.of === type);
  const state = n ? `<span class="chip ok">You have ${n}</span>` : site ? `<span class="chip">Being built</span>` : !bUnlocked(type) ? `<span class="chip bad">🔒 Level ${d.lvl + 1}</span>` : `<span class="chip bad">Not built yet</span>`;
  const where = d.tree ? 'Build → Trees (needs a seedling)' : 'Build → ' + (TAB_NAME[d.cat] || d.cat) + (d.cost ? ' · ' + fmt(bCost(type)) + ' coins' : '');
  return `<div class="row" style="gap:.4rem;margin:.25rem 0"><img class="bimg" style="width:2.6rem;height:2.6rem" src="${buildingURL(type)}"><div class="grow"><div class="t" style="font-size:.9rem">${d.name} ${state}</div><div class="s">${n ? 'Tap Show to go to it' : where}</div></div>
    <button class="btn sm ${n ? '' : bUnlocked(type) && !site ? 'green' : 'dis'}" data-a="rbld" data-v="${type}">${n ? 'Show' : 'Build'}</button></div>`;
}
// one thing and, indented under it, what goes into it
function recipeTree(id, depth, seen) {
  const r = recipeFor(id), it = ITEM[id], pad = depth ? `margin-left:${Math.min(depth, 4) * 0.9}rem;border-left:2px solid rgba(61,42,31,.25);padding-left:.5rem` : '';
  if (!it) return '';
  let h = `<div style="${pad};margin-top:.35rem"><div class="row" style="gap:.35rem">${iconImg(id)}<div class="grow"><div class="t" style="font-size:.92rem">${it.name}</div>`;
  if (!r || seen[id] || depth > 6) return h + `<div class="s">${sourceLine(id)}</div></div>${CROP[id] && cropUnlocked(id) ? `<button class="btn sm" data-a="rsrc" data-v="${id}">Plant</button>` : ''}</div></div>`;
  const ins = Object.keys(r.in), d = BUILDINGS[r.at];
  h += `<div class="s">${ins.length ? `Made at the <b>${d.name}</b>` : `Comes from the <b>${d.name}</b> on its own`} · ${r.out[1] > 1 ? r.out[1] + ' at a time, ' : ''}${fmtTime(r.t / craftMult())}${recipeUnlocked(r) ? '' : ` · 🔒 level ${r.lvl + 1}`}</div>
    ${ins.length ? `<div class="row wrap" style="margin-top:.15rem">${ins.map(k => `<span class="chip ing" data-a="ing" data-v="${k}">${iconImg(k, 'sm')}${r.in[k]} ${ITEM[k].name}</span>`).join('<span class="s">+</span>')}<span class="s">→</span><span class="chip ok">${iconImg(id, 'sm')}${r.out[1]}</span></div>` : ''}</div></div>`;
  h += buildingLine(r.at);
  seen[id] = 1;
  for (const k of ins) h += recipeTree(k, depth + 1, seen);
  return h + '</div>';
}
PANELS.recipe = {
  valid: p => !!ITEM[p.id],
  head: p => `${iconImg(p.id, 'lg')}<h2>${ITEM[p.id].name}<small>How it's made, and where</small></h2>`,
  sig: p => { const raw = {}, at = {}; rawNeeds(p.id, 1, raw, at); return p.id + S.level + ':' + Object.keys(at).map(t => bReady(t) + (S.buildings.some(b => b.of === t) ? 's' : '')).join() + ':' + (S.inv[p.id] || 0) + ':' + (p.need || 0) + ':' + Math.floor((S.lifetime[p.id] || 0) / 5); },
  body: p => {
    const id = p.id, pr = levelProgress(S.level + 1), part = pr ? pr.parts.find(q => q.id === id) : null, left = p.need != null ? p.need : part ? Math.max(0, part.need - part.have) : 0;
    let h = `<button class="btn sm" data-a="rback" style="margin-bottom:.4rem">‹ ${p.from ? 'Back' : 'Goals'}</button>`;
    if (part) h += `<div class="card sel"><div class="req">${iconImg(id, 'sm')}<span style="width:7rem">For level ${S.level + 2}</span><div class="bar ${part.have >= part.need ? '' : 'gold'}"><i style="width:${(part.have / part.need * 100).toFixed(1)}%"></i></div><span style="width:5.5rem;text-align:right">${fmt(part.have)}/${fmt(part.need)}</span></div></div>`;
    h += `<div class="card"><div class="sec" style="margin-top:0">Recipe</div>${recipeTree(id, 0, {})}</div>`;
    const raw = {}, at = {};
    if (left > 0) {
      rawNeeds(id, left, raw, at);
      const keys = Object.keys(raw);
      if (keys.length > 1 || keys[0] !== id) h += `<div class="card"><div class="sec" style="margin-top:0">For the ${fmt(left)} still to go</div><div class="row wrap">${keys.map(k => `<span class="chip">${iconImg(k, 'sm')}${fmt(raw[k])} ${ITEM[k].name}</span>`).join('')}</div><div class="s" style="margin-top:.2rem">You have: ${keys.map(k => fmt(S.inv[k] || 0) + ' ' + ITEM[k].name.toLowerCase()).join(', ')}.</div></div>`;
    }
    h += `<p class="s">You have <b>${fmt(S.inv[id] || 0)}</b> ${ITEM[id].name.toLowerCase()} in storage.</p>`;
    return h;
  },
  act: (a, v, P) => {
    if (a === 'rback') { if (P.from === 'ruin' && BMAP[P.back]) openPanel('bldg', P.back); else openPanel('goals'); return 'stop'; }
    if (a === 'rsrc') { findSource(v); return 'stop'; }
    if (a === 'rbld') {
      const have = S.buildings.filter(b => b.type === v);
      if (have.length) { const b = have[0], pn = BUILDINGS[v].proc ? 'proc' : v === 'dock' ? 'dock' : v === 'compost' ? 'compost' : 'bldg'; focusB(b); openPanel(pn, b.id); }
      else { openPanel('build', null, BUILDINGS[v].cat); toast('Build a ' + BUILDINGS[v].name + ' here', false, 'hammer'); }
      return 'stop';
    }
  },
};
function openRecipe(id, extra) { openPanel('recipe', id); Object.assign(UI.panel, extra || {}); renderPanel(true); }

// ---------------------------------------------------------------- goals: this level first, and every item opens its recipe
const goalRows = pr => pr.parts.map(p => `<button class="req" data-a="rcp" data-v="${p.id}" style="margin:.2rem 0;width:100%;background:${p.have >= p.need ? '#e4f4d0' : '#fff8e6'};border:1.5px solid rgba(61,42,31,.4);border-radius:.6rem;padding:.3rem .4rem;cursor:pointer;font:inherit;font-size:.78rem;font-weight:800;color:inherit">
  ${iconImg(p.id, 'sm')}<span style="width:6.2rem;text-align:left">${ITEM[p.id].name}</span><div class="bar ${p.have >= p.need ? '' : 'gold'}"><i style="width:${(p.have / p.need * 100).toFixed(1)}%"></i></div><span style="width:5.2rem;text-align:right">${fmt(p.have)}/${fmt(p.need)}</span><span style="font-size:1.1rem;padding-left:.2rem">›</span></button>`).join('');
PANELS.goals.body = () => {
  const card = L => {
    const lv = LEVELS[L], done = L <= S.level, cur = L === S.level + 1, pr = levelProgress(L);
    const title = lv.fair ? 'Grand Harvest Fair' : CROP[lv.crop].name, newB = Object.keys(BUILDINGS).filter(t => BUILDINGS[t].lvl === L && !BUILDINGS[t].site).map(t => BUILDINGS[t].name);
    return `<div class="card ${done || cur ? 'sel' : 'locked'}"><div class="row">${lv.fair ? iconImg('star', 'lg') : iconImg(lv.crop, 'lg')}<div class="grow"><div class="t">${cur ? 'Now: ' : ''}Level ${L + 1}: ${title} ${done ? '✓' : ''}</div>
      ${newB.length ? `<div class="s">Also unlocks: ${newB.join(', ')}</div>` : ''}</div></div>${done || !pr ? '' : '<div style="margin-top:.3rem">' + goalRows(pr) + '</div>'}</div>`;
  };
  const cur = S.level + 1;
  let h = cur < LEVELS.length ? `<p class="s">Bank these to reach the next level. <b>Tap any item</b> to see its recipe and the buildings it needs.</p>` + card(cur) : `<p class="p">Every goal is complete!</p>`;
  h += `<p class="s">Everything your Minifolk carry into storage, harvested or crafted, counts toward goals. Selling doesn't take it back.</p>`;
  if (cur + 1 < LEVELS.length) { h += `<div class="sec">Coming up</div>`; for (let L = cur + 1; L < LEVELS.length; L++) h += card(L); }
  if (S.level >= 1) { h += `<div class="sec">Done</div>`; for (let L = S.level; L >= 1; L--) h += card(L); }
  return h;
};
const _goalsAct7 = PANELS.goals.act;
PANELS.goals.act = (a, v, P, el) => { if (a === 'rcp') { openRecipe(v); return 'stop'; } return _goalsAct7 ? _goalsAct7(a, v, P, el) : undefined; };

// ---------------------------------------------------------------- ruins
const _rURL = {};
LIVE_X.fixb = id => { const b = BMAP[id]; return b && b.fix ? b.fix.p / b.fix.need : 1; };
const _bldgHead7 = PANELS.bldg.head, _bldgBody7 = PANELS.bldg.body, _bldgSig7 = PANELS.bldg.sig, _bldgAct7 = PANELS.bldg.act;
PANELS.bldg.head = p => {
  const b = BMAP[p.id];
  if (!isRuin(b) || !b.restored) return _bldgHead7(p);
  if (!_rURL[b.type]) _rURL[b.type] = restoredSprite(b.type).c.toDataURL();
  return `<img class="bimg" style="width:2.8rem;height:2.8rem" src="${_rURL[b.type]}"><h2>${BUILDINGS[b.type].name.replace(/^(Ruined|Beached) /, '')}<small>Restored</small></h2>`;
};
PANELS.bldg.sig = p => { const b = BMAP[p.id]; if (!b || !isRuin(b)) return _bldgSig7(p); return 'ruin' + (b.restored ? 'r' : b.fix ? 'f' : (b.rq ? Object.keys(b.rq).map(k => Math.min(b.rq[k], S.inv[k] || 0)).join() : '')); };
PANELS.bldg.body = p => {
  const b = BMAP[p.id];
  if (!isRuin(b)) return _bldgBody7(p);
  const L = LANDMARK[b.type];
  let h = _bldgBody7(p);
  if (b.restored) return h.replace(L.perk, restoredPerk(L)).replace('♥ 5 Charm', '♥ 10 Charm') + `<div class="card sel"><div class="t">✨ Built back up</div><div class="s">Restored to how it once stood. Its bonus is doubled for good.</div></div>`;
  if (b.fix) return h + `<div class="card"><div class="t">${iconImg('hammer')} Being rebuilt</div><div class="bar big" style="margin:.35rem 0"><i data-bar="fixb:${b.id}"></i></div><div class="s">Every free Minifolk is lending a hand. When it's done its bonus doubles to <b>${restoredPerk(L)}</b>.</div></div>`;
  if (!b.rq) return h;
  const ok = canRestore(b), n = (b.tier | 0) + 1;
  h += `<div class="card"><div class="t">${iconImg('hammer')} Build it back up</div><div class="s">Bring what it needs and the Minifolk will restore it. Its bonus doubles to <b>${restoredPerk(L)}</b>. (Ruin ${n} of ${LANDMARKS.length}: each one asks for more than the last.)</div>
    <div style="margin-top:.3rem">${Object.keys(b.rq).map(k => { const have = Math.min(b.rq[k], S.inv[k] || 0); return `<button class="req" data-a="rcp" data-v="${k}" style="margin:.2rem 0;width:100%;background:${have >= b.rq[k] ? '#e4f4d0' : '#fff8e6'};border:1.5px solid rgba(61,42,31,.4);border-radius:.6rem;padding:.3rem .4rem;cursor:pointer;font:inherit;font-size:.78rem;font-weight:800;color:inherit">${iconImg(k, 'sm')}<span style="width:6.2rem;text-align:left">${ITEM[k].name}</span><div class="bar ${have >= b.rq[k] ? '' : 'gold'}"><i style="width:${(have / b.rq[k] * 100).toFixed(1)}%"></i></div><span style="width:5.2rem;text-align:right">${fmt(S.inv[k] || 0)}/${fmt(b.rq[k])}</span><span style="font-size:1.1rem;padding-left:.2rem">›</span></button>`; }).join('')}</div>
    <button class="btn wide green ${ok ? '' : 'dis'}" data-a="restore" style="margin-top:.4rem">${iconImg('hammer')} Deliver and rebuild</button></div>`;
  return h;
};
PANELS.bldg.act = (a, v, P, el) => {
  if (a === 'restore') { const b = BMAP[P.id]; if (b && startRestore(b)) { AUDIO.sfx('build'); toast(`The Minifolk have set to work on the <b>${BUILDINGS[b.type].name}</b>.`, false, 'hammer'); renderPanel(true); } return 'stop'; }
  if (a === 'rcp') { const b = BMAP[P.id]; openRecipe(v, { from: 'ruin', back: P.id, need: b && b.rq ? Math.max(0, b.rq[v] - (S.inv[v] || 0)) : 0 }); return 'stop'; }
  return _bldgAct7 ? _bldgAct7(a, v, P, el) : undefined;
};
// a nudge when everything a ruin needs is in storage
const _xa7 = extraAlerts;
extraAlerts = function (items) { _xa7(items); if (S.buildings.some(canRestore)) items.push(`<button class="pill alert good" data-a="ruin"><span style="font-size:1.2rem;padding-left:.3rem">🏚</span><span>Restore</span></button>`); };
const _xac7 = extraAlertClick;
extraAlertClick = function (a) { if (a === 'ruin') { const b = S.buildings.find(canRestore); if (b) { focusB(b); openPanel('bldg', b.id); } } else _xac7(a); };

// ---------------------------------------------------------------- Market → Supplies: timber and stone by the cartload, for when the land runs short
const SUPPLY = [['wood', 10, 150], ['stone', 10, 250]];
PANELS.market.tabs.push(['supplies', 'Supplies']);
const _mktBody7 = PANELS.market.body, _mktSig7 = PANELS.market.sig, _mktAct7 = PANELS.market.act;
PANELS.market.sig = p => p.tab === 'supplies' ? SUPPLY.map(q => (S.inv[q[0]] || 0) + (S.coins >= q[2] ? 'y' : 'n')).join() : _mktSig7(p);
PANELS.market.body = p => {
  if (p.tab !== 'supplies') return _mktBody7(p);
  let h = `<p class="s">Clearing trees and bushes leaves <b>wood</b>, and clearing rocks leaves <b>stone</b>. If the land can't spare any more, a carter will bring some, at a price. Ruins and Wonders are built from them.</p>`;
  for (const [id, n, c] of SUPPLY) h += `<div class="card"><div class="row">${iconImg(id, 'lg')}<div class="grow"><div class="t">${n} ${ITEM[id].name}</div><div class="s">You have ${fmt(S.inv[id] || 0)}</div></div><button class="btn sm green ${S.coins < c ? 'dis' : ''}" data-a="buysup" data-v="${id}">${iconImg('coin', 'sm')}${fmt(c)}</button></div></div>`;
  return h;
};
PANELS.market.act = (a, v, P, el) => {
  if (a === 'buysup') { const q = SUPPLY.find(x => x[0] === v); if (q && S.coins >= q[2]) { S.coins -= q[2]; invAdd(q[0], q[1], false); AUDIO.sfx('buy'); renderPanel(true); } return 'stop'; }
  return _mktAct7 ? _mktAct7(a, v, P, el) : undefined;
};

// Settings → Look was switched: pictures made from the old sprites are thrown away
function lookChanged() { for (const k in _rURL) delete _rURL[k]; }

// ---------------------------------------------------------------- moments
const _uh7 = updateHud;
updateHud = function () {
  _uh7();
  if (S.matGift && UI.inGame && !modalOpen()) { const g = S.matGift; delete S.matGift; toast(`🪵 Stacked by the barn from all the land you've cleared: <b>${fmt(g[0])} wood</b> and <b>${fmt(g[1])} stone</b>.`, false); }
};
const _extraEvent7 = onExtraEvent;
onExtraEvent = function (e) {
  if (e.t === 'restored') {
    const b = BMAP[e.b], L = LANDMARK[e.type]; if (!b || !L) return true;
    FX.focus((b.x + 1) * T, (b.y + 1) * T - 20, { z: Math.max(R.cam.z, 1.4), go: 0.6, hold: 2, back: true });
    if (UI.panel && UI.panel.type === 'bldg' && UI.panel.id === b.id) closePanel();
    celebrate({ title: L.name.replace(/^(Ruined|Beached) /, '') + ' restored!', sub: 'Its bonus is doubled: ' + restoredPerk(L), emoji: '✨', big: true });
    saveGame();
    return true;
  }
  if (e.t === 'mat') return true;
  return _extraEvent7(e);
};
;(window.__stage = window.__stage || []).push('ui7.js loaded');
