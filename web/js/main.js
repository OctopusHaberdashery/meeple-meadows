// Meeple Meadows — boot, main loop, game lifecycle.
'use strict';

const DEV = /[?&]dev=(\d+)/.exec(location.search);
const DEV_SPEED = DEV ? +DEV[1] : 1;
let lastFrame = 0, acc = 0, autosaveT = 0, running = true, fpsT = 0, fpsN = 0, workT = 0, titleT = 0;

function startGame(slot, fresh, opts) {
  closeModal(); closePanel(); setMode(null);
  if (fresh || !loadGame(slot)) newGame(slot);
  // a legacy meadow: a permanent bonus for each Fair won, and the hats come along
  if (fresh && opts && opts.legacy) { S.legacy = opts.legacy; S.hats = Array.from(new Set(S.hats.concat(opts.hats || []))); }
  SET.lastSlot = slot; saveSettings();
  UI.inGame = true; UI.paused = false; UI.lastHud = {};
  R.parts = []; R.amb = []; R.wetA = {}; R.groundDirtyAll();
  // centre camera on homestead
  R.cam.x = (CX - 0.5) * T; R.cam.y = CY * T; R.cam.z = Math.min(1.5, Math.max(0.9, Math.min(R.W, R.H) / (T * 9)));
  $('title').classList.add('hidden'); $('hud').classList.remove('hidden');
  document.querySelector('.ver').classList.add('hidden');
  buildHud();
  saveGame();
  speedHold = 10; slowT = 0; slowN = 0; slowRuns = 0; stepFps = 0;
}
function toTitle() {
  UI.inGame = false; closePanel(); setMode(null);
  $('hud').classList.add('hidden'); $('title').classList.remove('hidden');
  document.querySelector('.ver').classList.remove('hidden');
  demoWorld();
  buildTitleMenu();
}
function demoWorld() {
  newGame(-1);
  // give the demo some life: a few extra plots, meeples, a creator and a mill
  for (let k = 0; k < 6; k++) makePlot(idx(CX - 4 + k % 3, CY + 2 + Math.floor(k / 3)), k < 3 ? 'wheat' : 'strawberry', true);
  addBuilding('creator', CX - 4, CY - 4, true);
  addBuilding('mill', CX + 4, CY - 1, true);
  addBuilding('lantern', CX - 1, CY - 3, true);
  rebuildOcc();
  for (const c of ['wheat', 'strawberry', 'potato']) { const m = makeMeeple(c, CX * T, (CY + 1) * T); S.meeples.push(m); }
  for (const k in S.plots) { S.plots[k].t = Math.random() * 30; }
  R.cam.x = (CX - 0.5) * T; R.cam.y = (CY + 0.5) * T; R.cam.z = Math.max(1.0, Math.min(R.W, R.H) / (T * 8));
  R.groundDirtyAll();
}

// Keeping it smooth. The game watches its own frame rate. An iPad that can't hold High quality steps down to Medium,
// once. Any device that still can't keep up gets a slightly softer picture instead of a jerky one: the meadow is
// drawn with fewer pixels (the buttons and text stay sharp), a step at a time, until it runs smoothly. A step that
// doesn't make it any faster is taken back, and what worked is remembered for next time.
let slowT = 0, slowN = 0, slowRuns = 0, stepFps = 0, stepBy = 0.85, stepStuck = false, speedHold = 0;
function watchSpeed(dt) {
  if (UI.paused || dt > 0.2) return;
  if (speedHold > 0) { speedHold -= dt; return; }      // the first seconds of a game are busy painting the meadow: don't judge by them
  slowT += dt; slowN++;
  if (slowT < 4) return;
  const fps = slowN / slowT; slowT = 0; slowN = 0;
  if (stepFps) {      // the window after a step: did it help?
    if (fps < stepFps * (stepBy < 0.8 ? 1.12 : 1.05)) { R.scale = Math.min(1, (R.scale || 1) / stepBy); stepStuck = true; SET.resScale = R.scale; saveSettings(); R.resize(); }
    stepFps = 0; slowRuns = 0; return;
  }
  if (fps >= (SET.fps === 30 ? 22 : 43)) { slowRuns = 0; return; }
  if (++slowRuns < 2) return;
  slowRuns = 0;
  if (SET.qualityAuto && SET.quality === 'high') {
    SET.quality = 'medium'; SET.qualityAuto = false; saveSettings();
    R.setQuality('medium'); for (const k in bURL) delete bURL[k]; for (const k in mURL) delete mURL[k];
    toast('Switched to Medium quality to keep things smooth. You can change it back in Settings.');
    return;
  }
  if (SET.autoRes === false || stepStuck || (R.scale || 1) <= 0.56) return;
  // a long way short of smooth: take a big step, so that whether fewer pixels help at all shows up clearly
  const was = R.scale || 1, to = Math.max(0.55, was * (fps < (SET.fps === 30 ? 17 : 34) ? 0.7 : 0.85));
  stepFps = fps; stepBy = to / was; R.scale = to; SET.resScale = R.scale; saveSettings(); R.resize();
}

// ---------------------------------------------------------------- the speed test (in Settings)
// Where does this device's time go? The test draws the meadow for a couple of seconds at a time with one part left out, and counts
// the frames: whatever makes the biggest difference by its absence is what the device finds hard. Three made-up pictures at the end
// (lots of small ones, a few huge ones, lots of drawn shapes) show which kind of work it is slow at. Nothing is changed or saved.
let speedTesting = false;
async function speedTest() {
  if (speedTesting || !UI.inGame || !S || !R.ready) return;
  speedTesting = true; running = false;
  const note = document.createElement('div');
  note.style.cssText = 'position:fixed;left:50%;top:16%;transform:translateX(-50%);z-index:999;background:#fffaf0;border:2px solid #3d2a1f;border-radius:12px;padding:10px 16px;font:bold 15px sans-serif;color:#3d2a1f;pointer-events:none;white-space:nowrap';
  document.body.appendChild(note);
  const DT = 1 / 60, none = function () { };
  const drain = () => { while (EV.length) { const e = EV.shift(); R.onEvent(e); onGameEvent(e); } };
  const measure = (secs, body) => new Promise(res => {
    let t0 = 0, tA = 0, n = 0;
    const f = now => {
      if (document.hidden) { res(0); return; }
      if (!tA) tA = now;
      try { body(n); } catch (e) { res(-1); return; }
      if (now - tA >= 350) { if (!t0) t0 = now; else n++; }
      if (t0 && now - t0 >= secs * 1000) res(n / ((now - t0) / 1000)); else requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  const get = k => k.startsWith('FX.') ? FX[k.slice(3)] : window[k], put = (k, v) => { if (k.startsWith('FX.')) FX[k.slice(3)] = v; else window[k] = v; };
  const draw = () => { R._dt = DT; R.draw(DT); };
  const W = R.cv.width, H = R.cv.height, ctx = R.ctx;
  const blank = n => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = n & 1 ? '#7ab648' : '#78b446'; ctx.fillRect(0, 0, W, H); };
  let tu = 0, td = 0, tn = 0;
  // made-up pictures to draw from: lots of little canvases, a few ground-sized ones
  const mk = (n, px) => { const a = []; for (let i = 0; i < n; i++) { const c = newCanvas(px, px), g = c.getContext('2d'); g.fillStyle = 'hsl(' + (i * 37 % 360) + ',55%,50%)'; g.fillRect(2, 2, px - 4, px - 4); a.push(c); } return a; };
  const small = mk(200, 128), mid = mk(40, 384);
  const everything = () => { const a = performance.now(); update(DT); drain(); const b = performance.now(); draw(); tu += b - a; td += performance.now() - b; tn++; };
  const cases = [
    ['Everything', everything],
    ['Nothing drawn', () => { update(DT); drain(); }],
    ['Blank picture', blank],
    ['Ground only', ['drawCover', 'drawPlot', 'drawBuilding', 'drawMeeple', 'drawBees', 'drawParticles', 'drawAmbient', 'drawStatus', 'FX.ground', 'FX.air', 'FX.shadows', 'FX.collect']],
    ['No trees', ['drawCover']],
    ['No crops', ['drawPlot']],
    ['No buildings', ['drawBuilding', 'drawStatus']],
    ['No Meeples', ['drawMeeple']],
    ['No animals or visitors', ['FX.collect']],
    ['No grass, prints, paths', ['FX.ground']],
    ['No bees, birds, sparkles', ['drawBees', 'drawParticles', 'drawAmbient', 'FX.air']],
    ['No shadows or shading', ['FX.shadows', 'FX.screen', 'vg']],
    ['Half as sharp', 'half'],
    ['3,000 small pictures', n => { blank(n); const c = SHEET.c || R.vg; for (let i = 0; i < 3000; i++) ctx.drawImage(c, 1 + (i % 40) * 20, 1 + (i % 7) * 20, 16, 16, (i * 37 + n * 3) % W, (i * 53) % H, 16, 16); }],
    ['6 screen-sized pictures', n => { blank(n); for (let i = 0; i < 6; i++) ctx.drawImage(R.vg, -8 - i, -8 - (n & 3), W + 16, H + 16); }],
    ['300 drawn shapes', n => { blank(n); ctx.lineCap = 'round'; ctx.lineWidth = 2; ctx.strokeStyle = '#2e6a2a'; for (let i = 0; i < 300; i++) { const x = (i * 37 + n * 2) % W, y = (i * 53) % H; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 6 + (n & 7), y - 14, x + 16, y - 20); ctx.stroke(); } }],
    ['200 from one big sheet', n => { blank(n); const c = SHEET.c || R.vg; for (let i = 0; i < 200; i++) ctx.drawImage(c, (i % 15) * 130, (i % 5) * 130, 128, 128, (i * 61 + n) % (W - 64), (i * 97) % (H - 64), 64, 64); }],
    ['200 from 200 small canvases', n => { blank(n); for (let i = 0; i < 200; i++) ctx.drawImage(small[i], (i * 61 + n) % (W - 64), (i * 97) % (H - 64), 64, 64); }],
    ['200 from one small canvas', n => { blank(n); for (let i = 0; i < 200; i++) ctx.drawImage(small[0], (i * 61 + n) % (W - 64), (i * 97) % (H - 64), 64, 64); }],
    ['40 from 40 ground-sized', n => { blank(n); for (let i = 0; i < 40; i++) ctx.drawImage(mid[i], (i * 61 + n) % (W - 200), (i * 97) % (H - 200), 200, 200); }],
  ];
  if (BIG_SHEETS) cases.push(['Buildings, crops the old way', 'old']);
  cases.push(['Everything, again', () => { update(DT); drain(); draw(); }]);
  const out = [];
  try {
    for (let i = 0; i < cases.length; i++) {
      const [label, what] = cases[i];
      note.textContent = 'Speed test ' + (i + 1) + ' of ' + cases.length + '…';
      let fps;
      if (typeof what === 'function') fps = await measure(1.7, what);
      else if (what === 'old') { ATLAS_CTX = null; try { fps = await measure(1.7, draw); } finally { ATLAS_CTX = R.ctx; } }
      else if (what === 'half') { const sc = R.scale; R.scale = (sc || 1) * 0.5; R.resize(); try { fps = await measure(1.7, draw); } finally { R.scale = sc; R.resize(); } }
      else {
        const keep = {}, vg = R.vg;
        for (const k of what) { if (k === 'vg') { R.vg = newCanvas(1, 1); R.vg.getContext('2d'); } else { keep[k] = get(k); put(k, none); } }
        try { fps = await measure(1.7, draw); } finally { for (const k in keep) put(k, keep[k]); R.vg = vg; }
      }
      out.push([label, fps]);
      if (document.hidden) break;
    }
  } finally {
    note.remove(); speedTesting = false; running = true; lastFrame = performance.now(); acc = 0; slowT = 0; slowN = 0; speedHold = 5;
  }
  let gpu = 'unknown';
  try { const c = document.createElement('canvas'), gl = c.getContext('webgl') || c.getContext('experimental-webgl'); if (gl) { const e = gl.getExtension('WEBGL_debug_renderer_info'); gpu = String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); const l = gl.getExtension('WEBGL_lose_context'); if (l) l.loseContext(); } else gpu = 'no WebGL'; } catch (e) { }
  const ua = navigator.userAgent, dev = (ua.match(/\(([^)]+)\)/) || [])[1] || '', chrome = (ua.match(/(Chrome|Version)\/[\d.]+/g) || []).join(' ');
  const ver = (document.querySelector('.ver') || {}).textContent || '';
  let plots = 0; for (const k in S.plots) plots++;
  const lines = ['Meeple Meadows ' + ver + ' speed test (frames a second)'];
  for (const [label, fps] of out) lines.push(label + ': ' + (fps < 0 ? 'failed' : fps.toFixed(1)) + (label === 'Everything' && tn ? ' (game ' + (tu / tn).toFixed(1) + ' ms, drawing ' + (td / tn).toFixed(1) + ' ms)' : ''));
  lines.push('Picture ' + W + 'x' + H + ', screen ' + window.innerWidth + 'x' + window.innerHeight + ' x' + (window.devicePixelRatio || 1).toFixed(2) + ', ' + SET.quality + (R.scale < 0.99 ? ' ' + Math.round(R.scale * 100) + '%' : '') + ', zoom ' + R.cam.z.toFixed(2));
  lines.push(S.meeples.length + ' Meeples, ' + S.buildings.length + ' buildings, ' + plots + ' plots, day ' + (S.day % 1).toFixed(2) + (S.weather && S.weather.rain > 0 ? ', rain' : '') + (BIG_SHEETS ? ', big sheets' : ''));
  lines.push(dev); lines.push(chrome); lines.push(gpu);
  const text = lines.join('\n');
  const canShare = !!(window.AndroidBridge && AndroidBridge.shareText) || !!navigator.share;
  modal(`<h2>Speed test</h2><p class="s">Frames a second with each part of the picture left out in turn. The bigger the jump over "Everything", the harder that part is for this device.</p>
    <textarea id="spdOut" readonly style="${TA_STYLE};height:27rem">${text}</textarea>
    <div class="btns" style="flex-wrap:wrap">${canShare ? '<button class="btn green" data-a="share">Share…</button>' : ''}<button class="btn" data-a="copy">Copy</button><button class="btn" data-a="done">Done</button></div>`, async a => {
    if (a === 'done') { closeModal(); return; }
    if (a === 'copy') {
      let ok = false;
      try { if (window.AndroidBridge && AndroidBridge.copyText) ok = AndroidBridge.copyText(text); } catch (e) { }
      if (!ok) try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { }
      if (!ok) try { const ta = $('spdOut'); ta.focus(); ta.select(); ok = document.execCommand('copy'); } catch (e) { }
      toast(ok ? 'Copied.' : 'Couldn\'t copy by itself. Press and hold the text, choose Select All, then Copy.', !ok);
    } else if (a === 'share') {
      try { if (window.AndroidBridge && AndroidBridge.shareText) AndroidBridge.shareText(text); else await navigator.share({ title: 'Meeple Meadows speed test', text }); }
      catch (e) { if (e && e.name !== 'AbortError') toast('Sharing didn\'t work here. Use Copy instead.', true); }
    }
  });
}
function frame(now) {
  requestAnimationFrame(frame);
  if (!running) { lastFrame = now; return; }
  const cap = SET.fps ? 1000 / SET.fps : 0;
  if (cap && now - lastFrame < cap - 2) return;
  let dt = Math.min(0.25, (now - lastFrame) / 1000);
  lastFrame = now;
  if (!S) return;
  const work0 = performance.now();
  // the world holds its breath for a moment before a level-up fanfare
  if (UI.hush > 0) UI.hush -= dt;
  const simulate = !(UI.inGame && UI.paused) && !(UI.inGame && UI.hush > 0);
  if (simulate) {
    acc += dt * (UI.inGame ? DEV_SPEED : 1);
    let steps = 0;
    while (acc > 0 && steps < 400) { const s = Math.min(0.05, acc); update(s); acc -= s; steps++; }
    acc = Math.max(0, acc);
  }
  while (EV.length) { const e = EV.shift(); if (R.ready) R.onEvent(e); if (UI.inGame) onGameEvent(e); }
  if (!UI.inGame) { titleT += dt; R.cam.x = (CX - 0.5) * T + Math.sin(titleT * 0.05) * T * 3; }
  R._dt = dt;
  R.draw(dt);
  if (UI.inGame) {
    if (R.clearMode && SET.costLabels && R.cam.z > 0.55) {
      // cost labels drawn on top, in world space
      const ctx = R.ctx, z = R.cam.z, k = z * R.pr;
      ctx.setTransform(k, 0, 0, k, (R.W / 2 - R.cam.x * z) * R.pr, (R.H / 2 - R.cam.y * z) * R.pr);
      const vw = R.W / z, vh = R.H / z, x0 = R.cam.x - vw / 2, y0 = R.cam.y - vh / 2;
      R.drawCoverLabels(ctx, Math.max(0, Math.floor(x0 / T)), Math.max(0, Math.floor(y0 / T)), Math.min(MW - 1, Math.ceil((x0 + vw) / T)), Math.min(MH - 1, Math.ceil((y0 + vh) / T)));
    }
    updateHud();
    watchSpeed(dt);
    autosaveT += dt;
    if (autosaveT > SET.autosave) { autosaveT = 0; saveGame(); }
  }
  const sun = R.dayNight ? Math.sin((S.day - 0.25) * Math.PI * 2) : 1;
  AUDIO.tick(sun < -0.05);
  fpsT += dt; fpsN++; workT += performance.now() - work0;
  if (fpsT > 0.5) {
    // frames a second, how long the game itself spends on a frame, how many Meeples, and the picture's sharpness if it has been turned down
    if (SET.showFps) $('fps').textContent = Math.round(fpsN / fpsT) + ' fps · ' + (workT / fpsN).toFixed(1) + ' ms · ' + S.meeples.length + ' meeples' + ((R.scale || 1) < 0.99 ? ' · ' + Math.round(R.scale * 100) + '% sharp' : '');
    fpsT = 0; fpsN = 0; workT = 0;
  }
}
setInterval(() => { if (UI.inGame && UI.panel) renderPanel(false); }, 250);

// lifecycle: pause everything when the app is hidden — no offline progress
function appPause() { if (UI.inGame) saveGame(); running = false; AUDIO.suspend(); }
function appResume() { running = true; lastFrame = performance.now(); acc = 0; AUDIO.resume(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) appPause(); else appResume(); });
window.addEventListener('pagehide', appPause);
window.onAppPause = appPause;
window.onAppResume = appResume;
window.addEventListener('resize', () => { if (R.ready) R.resize(); });

// ---------------------------------------------------------------- iPad, iPhone and other browsers
// What the Android wrapper does for the APK, the web app has to ask the browser for.
const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const IS_IPAD = IS_IOS && !/iPhone|iPod/.test(navigator.userAgent);
// Keep the screen on while the game is in front: it only runs while it is on screen.
let wakeLock = null;
function keepAwake() {
  if (!navigator.wakeLock) return;
  if (!SET.keepAwake || document.hidden) { if (wakeLock) { const l = wakeLock; wakeLock = null; try { l.release(); } catch (e) { } } return; }
  if (wakeLock) return;
  try {
    navigator.wakeLock.request('screen').then(l => {
      if (wakeLock || !SET.keepAwake) { l.release(); return; }
      wakeLock = l; l.addEventListener('release', () => { if (wakeLock === l) wakeLock = null; });
    }).catch(() => { });
  } catch (e) { }
}
document.addEventListener('visibilitychange', keepAwake);
document.addEventListener('pointerup', keepAwake, { capture: true });      // the lock is dropped whenever the app is left: take it again on the next tap
// Turning the tablet, Split View and Stage Manager: Safari sometimes reports the old size for a moment.
function refit() { if (R.ready && (window.innerWidth !== R.W || window.innerHeight !== R.H)) R.resize(); }
window.addEventListener('orientationchange', () => { setTimeout(refit, 120); setTimeout(refit, 500); });
if (window.visualViewport) window.visualViewport.addEventListener('resize', refit);
// A long press or a second mouse button brings up a browser menu, and Safari zooms the whole page on a pinch, unless told not to.
document.addEventListener('contextmenu', e => e.preventDefault());
// A pinch on a trackpad (iPad with a keyboard case) arrives as these gesture events with no fingers down.
let padZoom = null;
document.addEventListener('gesturestart', e => { e.preventDefault(); padZoom = PTR.size === 0 && UI.inGame && !modalOpen() ? R.cam.z : null; }, { passive: false });
document.addEventListener('gesturechange', e => { e.preventDefault(); if (padZoom === null || PTR.size) { padZoom = null; return; } padZoomTo(padZoom * e.scale, e.clientX, e.clientY, false); }, { passive: false });
document.addEventListener('gestureend', e => { e.preventDefault(); if (padZoom !== null && !PTR.size) padZoomTo(padZoom * e.scale, e.clientX, e.clientY, true); padZoom = null; }, { passive: false });
function padZoomTo(z, sx, sy) {
  const before = R.screenToWorld(sx, sy);
  R.cam.z = z; R.clampCam();
  const after = R.screenToWorld(sx, sy);
  R.cam.x += before.x - after.x; R.cam.y += before.y - after.y; R.clampCam();
}

const stage = s => window.__stage.push(s);
async function boot() {
  const bar = p => { const el = $('loading'); if (el && el.firstChild) el.firstChild.textContent = 'Planting seeds… ' + Math.round(p * 100) + '%'; window.__artPct = Math.round(p * 100); };
  stage('boot start');
  loadSettings(); stage('settings');
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { }      // ask the browser not to clear saves
  ART.S = (QUALITY[SET.quality] || QUALITY.medium).art;
  R.q = QUALITY[SET.quality] || QUALITY.medium;
  // start one step sharper than last time ended up, in case that was a passing slowness
  R.scale = SET.autoRes !== false && SET.resScale > 0 && SET.resScale < 1 ? Math.min(1, SET.resScale / 0.85) : 1;
  await buildArtAsync(p => bar(p * 0.9)); stage('art built');
  bar(0.95); await yieldNow();
  R.init($('game')); stage('renderer ' + R.W + 'x' + R.H);
  setupInput(); stage('input');
  applySettings(); stage('settings applied');
  toTitle(); stage('title');
  $('loading').remove();
  window.__booted = true;
  $('title').classList.remove('hidden');
  lastFrame = performance.now();
  requestAnimationFrame(frame);
}
// Start as soon as the scripts are in (they sit at the end of <body>), not on window 'load',
// which some Android WebViews never deliver for local files.
let _bootStarted = false;
function startBoot(why) {
  if (_bootStarted) return; _bootStarted = true; stage('start via ' + why);
  boot().catch(e => window.__bootError && window.__bootError(e));
}
if (document.readyState !== 'loading') setTimeout(() => startBoot('ready'), 0);
document.addEventListener('DOMContentLoaded', () => startBoot('domcontentloaded'));
window.addEventListener('load', () => startBoot('load'));
setTimeout(() => startBoot('fallback'), 300);
;(window.__stage = window.__stage || []).push('main.js loaded');
