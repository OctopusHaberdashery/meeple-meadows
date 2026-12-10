// Minifolk Meadows — interface, part 8: moving the Creator, confirming where a building goes, ingredients you can
// tap for details, and buying more hens, cows and ducks.
'use strict';

// ---------------------------------------------------------------- the Creator can be moved like anything else
const _creatorBody8 = PANELS.creator.body;
PANELS.creator.body = p => _creatorBody8(p) + `<div class="sec">Building</div><div class="row"><button class="btn sm" data-a="move">${iconImg('move', 'sm')} Move</button></div>
  <p class="s">New Minifolk step out onto the <b>doormat</b> beside it. If that tile is built on they use the next open one, so it can never be shut in.</p>`;

// ---------------------------------------------------------------- choose the spot, see it marked out, then say yes
// (garden plots and paths are still laid with a single tap, since they go down by the dozen)
const needsConfirm = () => (UI.mode === 'place' && !BUILDINGS[UI.placeType].pseudo) || UI.mode === 'move';
const confirmBar = document.createElement('div');
confirmBar.className = 'modebar hidden'; confirmBar.id = 'confirmbar';
$('modebar').parentNode.appendChild(confirmBar);
function pendClear() { UI.pend = null; if (R.ghost && R.ghost.pend) R.ghost = null; }
function canStart(type) {
  const d = BUILDINGS[type];
  return S.coins >= bCost(type) && !(d.max && bCount(type) >= d.max) && !(d.found && !(S.found[type] > 0)) && !(d.tree && !(S.inv[TREE_OF[type].seed] > 0)) && !(type === 'cottage' && cottageWanted() <= 0) && !(type === 'house' && houseWhyNot());
}
const _owt8 = onWorldTap;
onWorldTap = function (sx, sy) {
  if (!needsConfirm()) { _owt8(sx, sy); return; }
  hidePop();
  const w = R.screenToWorld(sx, sy), t = tileAt(w.x, w.y); if (!t) return;
  const placing = UI.mode === 'place', type = placing ? UI.placeType : UI.moving.type, d = BUILDINGS[type];
  const x = t.x - Math.floor((d.w - 1) / 2), y = t.y - Math.floor((d.h - 1) / 2);
  if (!canPlace(type, x, y, placing ? undefined : UI.moving) || (placing && !canStart(type))) {
    // not possible here: the usual message says why, and the spot shows red
    pendClear();
    if (placing) _owt8(sx, sy); else toast('Needs clear ground — and must not block paths', true);
    if (UI.mode) R.ghost = { type, x, y, ok: false };
    return;
  }
  UI.pend = { type, x, y, move: placing ? null : UI.moving };
  R.ghost = { type, x, y, ok: true, pend: true };
  AUDIO.sfx('tap');
};
function pendConfirm() {
  const p = UI.pend; if (!p) return;
  if (p.move) {
    if (moveBuilding(p.move, p.x, p.y)) { pendClear(); setMode(null); } else { pendClear(); toast('That spot is no longer free', true); }
    return;
  }
  const type = p.type, d = BUILDINGS[type];
  if (!place(type, p.x, p.y)) { pendClear(); toast('That spot is no longer free', true); return; }
  pendClear();
  const more = S.coins >= bCost(type) && !(d.max && bCount(type) >= d.max);
  const again = ((d.cat === 'decor' || type === 'barrel' || type === 'crock' || type === 'hive') && more && !(d.found && !(S.found[type] > 0))) || (d.tree && S.inv[TREE_OF[type].seed] > 0 && bCount(type) < d.max);
  if (!again) setMode(null);
}
confirmBar.onclick = e => {
  if (strayClick()) return;
  const el = e.target.closest('[data-a]'); if (!el) return;
  AUDIO.sfx('click');
  if (el.dataset.a === 'yes') pendConfirm(); else if (el.dataset.a === 'no') pendClear(); else setMode(null);
};
const _sm8 = setMode;
setMode = function (m, extra) { UI.pend = null; _sm8(m, extra); };
const _owh8 = onWorldHover;
onWorldHover = function (sx, sy) { if (UI.pend) return; _owh8(sx, sy); };
const _hb8 = handleBack;
handleBack = function () { if (UI.pend) { pendClear(); return true; } return _hb8(); };

// ---------------------------------------------------------------- tap an ingredient for the short version
function ingInfo(id) {
  const it = ITEM[id], r = recipeFor(id), have = fmt(S.inv[id] || 0);
  let h = `<div class="row" style="gap:.4rem">${iconImg(id, 'lg')}<div class="grow"><div class="t">${it.name}</div><div class="s">You have ${have} · sells for ${fmt(sellPrice(id))}</div></div></div>`;
  if (r && Object.keys(r.in).length) {
    const d = BUILDINGS[r.at], n = bReady(r.at);
    h += `<div class="s" style="margin-top:.3rem">Made at the <b>${d.name}</b> ${n ? `<span class="chip ok">you have ${n}</span>` : !bUnlocked(r.at) ? `<span class="chip bad">🔒 level ${d.lvl + 1}</span>` : `<span class="chip bad">not built yet</span>`}</div>
      <div class="s">Takes <b>${fmtTime(r.t / craftMult())}</b>${r.out[1] > 1 ? ' and makes <b>' + r.out[1] + '</b>' : ''}${recipeUnlocked(r) ? '' : ` · recipe unlocks at level ${r.lvl + 1}`}</div>
      <div class="row wrap" style="margin-top:.2rem">${Object.keys(r.in).map(k => `<span class="chip">${iconImg(k, 'sm')}${r.in[k]} ${ITEM[k].name}</span>`).join('')}</div>`;
  } else if (r) h += `<div class="s" style="margin-top:.3rem">Comes from the <b>${BUILDINGS[r.at].name}</b> on its own, every <b>${fmtTime(r.t / craftMult())}</b>${bReady(r.at) ? '' : ' (not built yet)'}</div>`;
  else h += `<div class="s" style="margin-top:.3rem">${sourceLine(id)}</div>`;
  return h + `<div class="row" style="margin-top:.4rem;gap:.3rem"><button class="btn sm green" data-a="full" data-v="${id}">Full recipe</button><span class="grow"></span><button class="btn sm" data-a="x">Close</button></div>`;
}
function ingPop(id, el) {
  if (!ITEM[id]) return;
  const r = el ? el.getBoundingClientRect() : { left: window.innerWidth / 2, width: 0, top: window.innerHeight / 2 }, back = UI.panel ? { type: UI.panel.type, id: UI.panel.id, tab: UI.panel.tab } : null;
  showPop(r.left + r.width / 2, Math.max(190, r.top), ingInfo(id), (a, v) => { hidePop(); if (a === 'full') openRecipe(v, back && back.type !== 'recipe' ? { from: 'panel', backTo: back } : {}); });
  const p = $('pop'); p.style.zIndex = 60; p.style.maxWidth = '17rem';
}
for (const name of ['proc', 'recipes', 'recipe']) {
  const act = PANELS[name].act;
  PANELS[name].act = (a, v, P, el) => {
    if (a === 'ing') { ingPop(v, el); return 'stop'; }
    // back from a recipe opened out of another window
    if (name === 'recipe' && a === 'rback' && P.from === 'panel' && P.backTo && PANELS[P.backTo.type] && (!PANELS[P.backTo.type].valid || PANELS[P.backTo.type].valid(P.backTo))) { openPanel(P.backTo.type, P.backTo.id, P.backTo.tab); return 'stop'; }
    return act ? act(a, v, P, el) : undefined;
  };
}
// the chips that can be tapped look it
const _css8 = document.createElement('style');
_css8.textContent = '.chip.ing{cursor:pointer;box-shadow:0 .1rem 0 rgba(61,42,31,.45)}.chip.ing:active{transform:translateY(.08rem);box-shadow:none}';
document.head.appendChild(_css8);

// ---------------------------------------------------------------- more hens, cows and ducks, and what their houses are fitted with
const _procBody8 = PANELS.proc.body, _procSig8 = PANELS.proc.sig, _procAct8 = PANELS.proc.act;
PANELS.proc.sig = p => {
  const b = BMAP[p.id], H = HERD[b.type], L = SHOP_UP[b.type];
  return _procSig8(p) + (H ? ':' + herdOf(b) + (S.coins >= herdCost(b) ? 'y' : 'n') : '')
    + (L ? ':' + L.map(u => { const g = shopLag(b, u.id); return shopUp(b, u.id) + (S.coins >= shopUpCost(b, u.id) ? 'y' : 'n') + g.list.length + (S.coins >= g.cost ? 'y' : 'n'); }).join('') + (millWind(b) ? 'w' : '') : '') + (SHOP_NAMES[b.type] ? ':h' + houseHelp(b).n : '');
};
// what a workshop has been fitted with, and what it could be
function shopCard(b) {
  const d = BUILDINGS[b.type];
  const rows = SHOP_UP[b.type].map(U => {
    const n = shopUp(b, U.id), full = n >= U.max, c = shopUpCost(b, U.id), pc = Math.round(U.each * 100), lag = n ? shopLag(b, U.id) : { list: [], cost: 0 };
    const what = U.kind === 'fast' ? (n ? `Works <b>${pc * n}% faster</b>.` : 'Works faster.') + (full ? '' : ` Each step adds ${pc}%.`)
      : U.kind === 'more' ? (n ? `<b>${pc * n}%</b> of batches give one extra.` : 'Sometimes gives one extra from a batch.') + (full ? '' : ` Each step adds ${pc}%.`)
      : U.kind === 'thrift' ? (n ? `<b>${pc * n}%</b> of batches use no feed: the grain goes back to storage.` : 'Makes the feed go further: some batches use none.') + (full ? '' : ` Each step adds ${pc}%.`)
      : U.kind === 'feather' ? (n ? `<b>${n} more feather${n === 1 ? '' : 's'}</b> from every batch.` : 'A feather more from every batch.') + (full ? '' : ' Each step adds one.')
      : n && millWind(b) ? 'It has found the wind: grinding <b>twice as fast</b> while it rains.' : 'Turns the cap into the wind: twice as fast while it rains.';
    return `<div class="row" style="margin-top:.35rem"><div class="grow"><div class="t">${U.name} <span class="s">${U.max > 1 ? `${n} of ${U.max}` : n ? 'fitted' : 'not fitted'}</span></div><div class="s">${what}</div>
      ${lag.list.length ? `<div class="s" style="margin-top:.15rem"><span class="lnk ${S.coins < lag.cost ? 'dis' : ''}" data-a="shoplag" data-v="${U.id}" style="text-decoration:underline;cursor:pointer">Do the same for the other ${lag.list.length === 1 ? d.name : lag.list.length + ' ' + d.name + 's'} (${fmt(lag.cost)} coins)</span></div>` : ''}</div>
      ${full ? '' : `<button class="btn sm green ${S.coins < c ? 'dis' : ''}" data-a="shopup" data-v="${U.id}">${iconImg('coin', 'sm')}${fmt(c)}<br>${U.verb}</button>`}</div>`;
  }).join('');
  const hh = SHOP_NAMES[b.type] && bUnlocked('house') ? houseHelp(b) : null;
  const near = !hh ? '' : `<div class="s" style="margin-top:.4rem">🏡 ${hh.n ? `<b>${hh.n} ${hh.n === 1 ? 'family lives' : 'families live'}</b> within ${HOUSE_REACH} tiles and ${hh.n === 1 ? 'lends' : 'lend'} a hand: works <b>${Math.round(hh.speed * 100)}% faster</b>.` : `No family lives within ${HOUSE_REACH} tiles. Each one that does makes it work ${Math.round(HOUSE_HELP * 100)}% faster.`}</div>`;
  return `<div class="card"><div class="t">This ${d.name.toLowerCase()}</div>${rows}${near}</div>`;
}
PANELS.proc.body = p => {
  const b = BMAP[p.id], H = HERD[b.type];
  if (!H) return (SHOP_UP[b.type] ? shopCard(b) : '') + _procBody8(p);
  const n = herdOf(b), full = n >= H.max, c = herdCost(b), pct = Math.round((herdMult(b) - 1) * 100), pond = H.where === 'pond';
  return `<div class="card"><div class="row"><span style="font-size:1.9rem">${H.emoji}</span><div class="grow"><div class="t">${n} ${n === 1 ? H.one : H.many} <span class="s">of ${H.max}</span></div>
    <div class="s">${pct ? `${ITEM[H.out].name} ${H.out === 'milk' ? 'comes' : 'come'} <b>${pct}% faster</b>.` : pond ? `They're out on the pond.` : `They're out in the yard.`} ${full ? (pond ? 'The pond is full.' : 'The yard is full.') : `Each extra ${H.one} adds ${Math.round(H.each * 100)}%.`}</div></div>
    ${full ? '' : `<button class="btn sm green ${S.coins < c ? 'dis' : ''}" data-a="herd">${iconImg('coin', 'sm')}${fmt(c)}<br>Buy a ${H.one}</button>`}</div></div>` + (SHOP_UP[b.type] ? shopCard(b) : '') + _procBody8(p);
};
PANELS.proc.act = (a, v, P, el) => {
  if (a === 'shopup' || a === 'shoplag') { const b = BMAP[P.id]; if (b && (a === 'shopup' ? buyShopUp(b, v) : buyShopLag(b, v))) { AUDIO.sfx('buy'); renderPanel(true); } else AUDIO.sfx('error'); return 'stop'; }
  if (a === 'herd') { const b = BMAP[P.id]; if (b && buyAnimal(b)) { AUDIO.sfx(HERD[b.type].sfx); renderPanel(true); } else AUDIO.sfx('error'); return 'stop'; }
  return _procAct8 ? _procAct8(a, v, P, el) : undefined;
};

// ---------------------------------------------------------------- the bar that asks, and a few moments
const _uh8 = updateHud;
updateHud = function () {
  _uh8();
  const p = UI.pend;
  if (!p || !needsConfirm()) { if (p) UI.pend = null; confirmBar.classList.add('hidden'); return; }
  const d = BUILDINGS[p.type], cost = p.move ? 0 : bCost(p.type);
  const h = `${iconImg('hammer')} ${p.move ? 'Move' : d.tree ? 'Plant' : 'Build'} the <b>${d.name}</b> here?${cost ? ` <span class="cost">${iconImg('coin', 'sm')}${fmt(cost)}</span>` : ''}
    <button class="btn sm green" data-a="yes">✓ ${p.move ? 'Move it here' : d.tree ? 'Plant it here' : 'Build here'}</button><button class="btn sm" data-a="no">Somewhere else</button><button class="btn sm" data-a="cancel">Cancel</button>`;
  if (confirmBar.dataset.h !== h) { confirmBar.innerHTML = h; confirmBar.dataset.h = h; }
  confirmBar.classList.remove('hidden'); $('modebar').classList.add('hidden');
};
const _extraEvent8 = onExtraEvent;
onExtraEvent = function (e) {
  if (e.t === 'yardmoved') { const b = BMAP[e.b]; if (b) toast(`The <b>${BUILDINGS[b.type].name}</b> needed room for its new yard, so it has moved a little. Tap it to move it again.`, false); return true; }
  if (e.t === 'animal' || e.t === 'shopup' || e.t === 'thrift') return true;
  return _extraEvent8(e);
};
;(window.__stage = window.__stage || []).push('ui8.js loaded');
