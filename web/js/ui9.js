// Minifolk Meadows — interface, part 9: moving a homestead from one device to another.
// A save is turned into a block of text (squeezed small where the device can do that) which can be copied,
// shared or kept as a file, and read back in on any other copy of the game: iPhone, iPad, Android or a browser.
'use strict';

const appVer = () => { const el = document.querySelector('.ver'); return el ? el.textContent.replace(/^v/, '').trim() : '0'; };
const verNum = v => String(v).split('.').reduce((a, n, i) => a + (parseInt(n, 10) || 0) / Math.pow(1000, i), 0);
function b64of(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); }
function bytesOf(str) { const bin = atob(str), out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
// MM1:<version>:<gzip, base64>!   or   MM0:<version>:<plain, base64>! where the device can't squeeze.
// The ! marks the end, so anything a mail or message app adds after it is ignored and a cut-off copy is noticed.
async function saveToCode(json) {
  if (window.CompressionStream) {
    try { const buf = new Uint8Array(await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); return 'MM1:' + appVer() + ':' + b64of(buf) + '!'; } catch (e) { }
  }
  return 'MM0:' + appVer() + ':' + b64of(new TextEncoder().encode(json)) + '!';
}
// -> { d, ver } or throws an Error whose message can be shown as it is
async function codeToSave(text) {
  text = String(text || '').replace(/^﻿/, '').trim();
  if (!text) throw new Error('There\'s nothing to read yet. Paste the text from your other device first.');
  let json, ver = '0';
  if (text[0] === '{') json = text;
  else {
    const m = /MM([01]):([\d.]+):([A-Za-z0-9+/=\s]+)!/.exec(text);      // found anywhere, so a greeting in front or a signature behind doesn't matter
    if (!m) throw new Error(/MM[01]:[\d.]+:/.test(text) ? 'The end of the text is missing (it should finish with an exclamation mark). Copy it again, all of it; if it was cut short on the way, send it by email or as a file instead.' : 'That doesn\'t look like a Minifolk Meadows save. It should start with MM1: or MM0:.');
    ver = m[2];
    let bytes; try { bytes = bytesOf(m[3].replace(/\s+/g, '')); } catch (e) { throw new Error('Part of the text is missing or was changed on the way. Try copying it again, all of it.'); }
    if (m[1] === '1') {
      if (!window.DecompressionStream) throw new Error('This device is too old to read a squeezed save. On the other device, choose "Plain text" and send that instead.');
      try { json = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); } catch (e) { throw new Error('Part of the text is missing or was changed on the way. Try copying it again, all of it.'); }
    } else json = new TextDecoder().decode(bytes);
  }
  let d; try { d = JSON.parse(renamed(json)); } catch (e) { throw new Error('Part of the text is missing or was changed on the way. Try copying it again, all of it.'); }
  if (!d || typeof d.level !== 'number' || !Array.isArray(d.minifolks) || !Array.isArray(d.buildings) || typeof d.cover !== 'string' || (d.cover.length !== MW * MH && d.cover.length !== MW * MH0) || typeof d.floor !== 'string' || !d.plots || !d.inv || !d.stats) throw new Error('That text isn\'t a complete Minifolk Meadows save.');
  if (verNum(ver) > verNum(appVer()) || d.buildings.some(b => !BUILDINGS[b.type]) || d.minifolks.some(m => m.crop !== 'founder' && !CROP[m.crop])) throw new Error(`That save comes from a newer version of the game (${ver}) than this one (${appVer()}). Update this device first, then bring it in.`);
  return { d, ver };
}
function writeSlot(slot, d) {
  d.slot = slot; d.savedAt = Date.now();
  const json = JSON.stringify(d); let ok = false;
  try { if (window.AndroidBridge && AndroidBridge.backup) { AndroidBridge.backup(slot, json); ok = true; } } catch (e) { }
  try { localStorage.setItem(SAVE_KEY(slot), json); ok = true; } catch (e) { }
  return ok;
}
const saveLine = d => `Level ${d.level + 1} · ${d.minifolks.length} Minifolk · ${fmt(d.coins)} coins · played ${fmtTime(d.playTime)}`;
const TA_STYLE = 'width:100%;height:7.5rem;font:.72rem/1.25 monospace;border:2px solid var(--ink);border-radius:.6rem;padding:.4rem;background:#fffdf4;color:#3d2a1f;resize:none;user-select:text;-webkit-user-select:text;-webkit-touch-callout:default;word-break:break-all';

// ---------------------------------------------------------------- the window
function openTransfer() {
  const rows = [1, 2, 3].map(s => { const inf = slotInfo(s); return inf ? `<div class="card slot">${iconImg(inf.crop, 'lg')}<div class="grow"><div class="t">Homestead ${s}</div><div class="s">${inf.text}</div></div><button class="btn sm green" data-a="out" data-v="${s}">Send</button></div>` : ''; }).join('');
  modal(`<h2>Move a homestead</h2><p class="p">Take a homestead from one device to another: iPhone, iPad, Android or a browser, in any direction.</p>
    <div class="sec" style="text-align:left">Send one from this device</div>${rows || '<p class="s">There are no homesteads on this device yet.</p>'}
    <div class="sec" style="text-align:left">Bring one in to this device</div>
    <div class="card slot">${iconImg('scroll', 'lg')}<div class="grow"><div class="t">From another device</div><div class="s">Paste the text, or choose the file, that the other device made.</div></div><button class="btn sm green" data-a="in">Bring in</button></div>
    <div class="btns"><button class="btn" data-a="back">Back</button></div>`, (a, v) => {
    if (a === 'back') closeModal(); else if (a === 'out') openSend(+v, false); else if (a === 'in') openBring('');
  });
}
async function openSend(slot, plain) {
  const d = readSlot(slot); if (!d) { openTransfer(); return; }
  const json = JSON.stringify(d), code = plain ? 'MM0:' + appVer() + ':' + b64of(new TextEncoder().encode(json)) + '!' : await saveToCode(json);
  const canShare = !!(window.AndroidBridge && AndroidBridge.shareText) || !!navigator.share, apk = !!window.AndroidBridge;
  modal(`<h2>Send Homestead ${slot}</h2><p class="s">${saveLine(d)}</p>
    <p class="p" style="font-size:.86rem">This text is the whole homestead. Get it to your other device however you like (email it to yourself, a shared note, a cloud drive). Then open Minifolk Meadows there, choose <b>Move a save</b> on the title screen, then <b>Bring in</b>.</p>
    <textarea id="xferOut" readonly style="${TA_STYLE}">${code}</textarea>
    <div class="s">${fmt(code.length)} characters${code.startsWith('MM1') ? `. <span data-a="plain" style="text-decoration:underline;cursor:pointer">Plain text instead</span> (bigger, for very old devices)` : ''}</div>
    <div class="btns" style="flex-wrap:wrap">${canShare ? `<button class="btn green" data-a="share">Share…</button>` : ''}<button class="btn ${canShare ? '' : 'green'}" data-a="copy">Copy</button>${apk ? '' : `<button class="btn" data-a="file">Save as a file</button>`}<button class="btn" data-a="back">Back</button></div>`, async a => {
    if (a === 'back') { openTransfer(); return; }
    if (a === 'plain') { openSend(slot, true); return; }
    const ta = $('xferOut');
    if (a === 'copy') {
      let ok = false;
      try { if (window.AndroidBridge && AndroidBridge.copyText) ok = AndroidBridge.copyText(code); } catch (e) { }
      if (!ok) try { await navigator.clipboard.writeText(code); ok = true; } catch (e) { }
      if (!ok) try { ta.focus(); ta.select(); ta.setSelectionRange(0, code.length); ok = document.execCommand('copy'); } catch (e) { }
      toast(ok ? 'Copied. Paste it into an email or note to yourself.' : 'Couldn\'t copy by itself. Press and hold the text, choose Select All, then Copy.', !ok, 'scroll');
    } else if (a === 'share') {
      try {
        if (window.AndroidBridge && AndroidBridge.shareText) { AndroidBridge.shareText(code); return; }
        const file = new File([code], `minifolk-meadows-homestead-${slot}.txt`, { type: 'text/plain' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: 'Minifolk Meadows save' });
        else await navigator.share({ title: 'Minifolk Meadows save', text: code });
      } catch (e) { if (e && e.name !== 'AbortError') toast('Sharing didn\'t work here. Use Copy instead.', true); }
    } else if (a === 'file') {
      try { const url = URL.createObjectURL(new Blob([code], { type: 'text/plain' })), el = document.createElement('a'); el.href = url; el.download = `minifolk-meadows-homestead-${slot}.txt`; document.body.appendChild(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); toast('Saved as a file in your downloads.', false, 'scroll'); }
      catch (e) { toast('Couldn\'t save a file here. Use Copy instead.', true); }
    }
  });
}
function openBring(text, problem) {
  modal(`<h2>Bring a homestead in</h2><p class="p" style="font-size:.86rem">Paste the text from your other device below, or choose the file it saved.</p>
    ${problem ? `<div class="card" style="background:#f8d0c8;border-color:#b03a2a"><div class="s" style="color:#6a1a10"><b>${esc(problem)}</b></div></div>` : ''}
    <textarea id="xferIn" placeholder="Press and hold here, then Paste" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" style="${TA_STYLE}">${esc(text || '')}</textarea>
    <input type="file" id="xferFile" accept=".txt,text/plain,application/json,*/*" style="display:none">
    <div class="btns" style="flex-wrap:wrap"><button class="btn" data-a="paste">Paste</button><button class="btn" data-a="pick">Choose file</button><button class="btn green" data-a="go">Bring it in</button><button class="btn" data-a="back">Back</button></div>`, async a => {
    const ta = $('xferIn');
    if (a === 'back') { openTransfer(); return; }
    if (a === 'pick') { $('xferFile').click(); return; }
    if (a === 'paste') {
      let t = '';
      try { if (window.AndroidBridge && AndroidBridge.pasteText) t = AndroidBridge.pasteText(); } catch (e) { }
      if (!t) try { t = await navigator.clipboard.readText(); } catch (e) { }
      if (t) ta.value = t; else { ta.focus(); toast('Press and hold in the box, then choose Paste.', false, 'scroll'); }
      return;
    }
    if (a === 'go') {
      const raw = ta.value;
      try { const r = await codeToSave(raw); chooseSlot(r.d, raw); } catch (e) { openBring(raw.length > 200000 ? '' : raw, e.message || 'That couldn\'t be read.'); }
    }
  });
  const f = $('xferFile');
  f.onchange = () => { const file = f.files && f.files[0]; if (!file) return; const rd = new FileReader(); rd.onload = () => { $('xferIn').value = String(rd.result || ''); toast('File read. Now choose Bring it in.', false, 'scroll'); }; rd.onerror = () => toast('That file couldn\'t be read.', true); rd.readAsText(file); };
}
function chooseSlot(d, raw) {
  const rows = [1, 2, 3].map(s => { const inf = slotInfo(s); return `<div class="card slot">${inf ? iconImg(inf.crop, 'lg') : iconImg('soil', 'lg')}<div class="grow"><div class="t">Homestead ${s}</div><div class="s">${inf ? inf.text : 'Empty meadow'}</div></div><button class="btn sm ${inf ? 'red' : 'green'}" data-a="put" data-v="${s}">${inf ? 'Replace' : 'Put it here'}</button></div>`; }).join('');
  modal(`<h2>Where should it go?</h2><div class="card sel"><div class="t">The homestead you're bringing in</div><div class="s">${saveLine(d)}</div></div>${rows}<div class="btns"><button class="btn" data-a="back">Back</button></div>`, (a, v) => {
    if (a === 'back') { openBring(raw); return; }
    const s = +v, put = () => {
      if (!writeSlot(s, d)) { toast('It couldn\'t be saved on this device.', true); return; }
      SET.lastSlot = s; saveSettings(); closeModal(); buildTitleMenu();
      toast(`Homestead ${s} is here. Press <b>Continue</b> to play it.`, false, 'scroll'); AUDIO.sfx('ding');
    };
    if (!readSlot(s)) { put(); return; }
    modal(`<h2>Replace Homestead ${s}?</h2><p class="p">The homestead that's in this slot now will be gone for good.</p><div class="btns"><button class="btn" data-a="no">Cancel</button><button class="btn red" data-a="yes">Replace it</button></div>`, b => { if (b === 'yes') put(); else chooseSlot(d, raw); });
  });
}

// ---------------------------------------------------------------- a button for it on the title screen
const _btm9 = buildTitleMenu;
buildTitleMenu = function () {
  _btm9();
  const menu = $('mainMenu'), before = menu.querySelector('[data-a="settings"]'), btn = document.createElement('button');
  btn.className = 'btn'; btn.dataset.a = 'transfer'; btn.textContent = 'Move a save';
  menu.insertBefore(btn, before);
  const inner = menu.onclick;
  menu.onclick = e => { const el = e.target.closest('[data-a]'); if (el && el.dataset.a === 'transfer') { AUDIO.unlock(); AUDIO.sfx('click'); openTransfer(); return; } inner(e); };
};
;(window.__stage = window.__stage || []).push('ui9.js loaded');
