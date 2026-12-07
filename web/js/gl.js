// Minifolk Meadows — a second drawing engine, behind a switch in Settings (off unless the player turns it on).
//
// The classic engine draws every picture through the browser's 2D canvas. This one hands the same pictures to the
// graphics chip itself (WebGL): it stands in for the 2D canvas, so none of the drawing code elsewhere knows the
// difference. A frame is almost all "copy this piece of a sheet there" and "fill this rectangle", and those go to
// the chip in big batches, with the three shared sheets joined into one texture so a run of them is one job.
// The few things a frame draws as shapes or text are painted on a small scratch canvas and sent across as a picture.
//
// It has not been measured on the tablets it is meant for, which is why it is a switch and not the default. If it
// fails to start, throws while drawing, or the chip gives up on it, the game goes back to the classic engine.
'use strict';

const GLX = { on: false, can: !!window.WebGLRenderingContext, failed: '', frames: 0, jobs: 0, slow: 0, lost: false, ctx: null };
(function () {
  const BOOT_KEY = 'minifolk_meadows_gl_boot', FAIL_KEY = 'minifolk_meadows_gl_fail';
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { } };
  GLX.failed = lsGet(FAIL_KEY) || '';
  GLX.note = () => GLX.on ? 'The new engine is on. It draws with the graphics chip in a different way and is still on trial: if the picture looks wrong or the game runs slower, switch back to Classic. Switching restarts the game (it saves first).'
    : (GLX.failed ? 'The new engine was switched off: ' + GLX.failed + ' ' : '') + 'New draws the meadow with the graphics chip in a different way. It may be quicker on some tablets and slower on others, so try it and run the speed test both ways. Switching restarts the game (it saves first).';
  GLX.changed = function () { lsSet(BOOT_KEY, null); lsSet(FAIL_KEY, null); try { if (UI.inGame) saveGame(); } catch (e) { } location.reload(); };
  let gone = false;
  function giveUp(why) {
    if (gone) return; gone = true;
    try { SET.engine = 'classic'; saveSettings(); } catch (e) { }
    lsSet(FAIL_KEY, why); lsSet(BOOT_KEY, null);
    try { if (typeof UI !== 'undefined' && UI.inGame) saveGame(); } catch (e) { }
    location.reload();
  }
  GLX.giveUp = giveUp;

  // ---------------------------------------------------------------- colours
  const colCache = new Map();
  let probe = null;
  function parseColor(s) {
    if (s.charCodeAt(0) === 35) {
      const n = s.length;
      if (n === 7) return [parseInt(s.substr(1, 2), 16) / 255, parseInt(s.substr(3, 2), 16) / 255, parseInt(s.substr(5, 2), 16) / 255, 1];
      if (n === 4) return [parseInt(s[1], 16) / 15, parseInt(s[2], 16) / 15, parseInt(s[3], 16) / 15, 1];
      if (n === 9) return [parseInt(s.substr(1, 2), 16) / 255, parseInt(s.substr(3, 2), 16) / 255, parseInt(s.substr(5, 2), 16) / 255, parseInt(s.substr(7, 2), 16) / 255];
      if (n === 5) return [parseInt(s[1], 16) / 15, parseInt(s[2], 16) / 15, parseInt(s[3], 16) / 15, parseInt(s[4], 16) / 15];
    } else if (s.charCodeAt(0) === 114 && s.indexOf('%') < 0) {       // rgb( … ) and rgba( … )
      const m = s.match(/-?[\d.]+(?:e-?\d+)?/g);
      if (m && m.length >= 3) return [Math.min(255, Math.max(0, +m[0])) / 255, Math.min(255, Math.max(0, +m[1])) / 255, Math.min(255, Math.max(0, +m[2])) / 255, m.length > 3 ? Math.min(1, Math.max(0, +m[3])) : 1];
    }
    // anything else (a colour name, hsl): let the browser work it out
    if (!probe) { const c = document.createElement('canvas'); c.width = c.height = 1; probe = c.getContext('2d', { willReadFrequently: true }); }
    probe.clearRect(0, 0, 1, 1); probe.fillStyle = '#000'; probe.fillStyle = s; probe.fillRect(0, 0, 1, 1);
    const d = probe.getImageData(0, 0, 1, 1).data;
    return [d[0] / 255, d[1] / 255, d[2] / 255, d[3] / 255];
  }
  function color(s) { let c = colCache.get(s); if (!c) { if (colCache.size > 6000) colCache.clear(); c = parseColor(s); colCache.set(s, c); } return c; }

  // a gradient that remembers how it was made, so it can be painted on the scratch canvas or baked into a texture
  let M = null;                         // a spare 2D canvas for measuring text and making gradients
  const spare = () => M || (M = document.createElement('canvas').getContext('2d'));
  class Grad {
    constructor(kind, args) { this.kind = kind; this.args = args; this.stops = []; this._real = null; }
    addColorStop(o, c) { this.stops.push(o, c); this._real = null; }
    make(g, dx, dy) {
      const a = this.args, r = this.kind === 'l' ? g.createLinearGradient(a[0] - dx, a[1] - dy, a[2] - dx, a[3] - dy) : g.createRadialGradient(a[0] - dx, a[1] - dy, a[2], a[3] - dx, a[4] - dy, a[5]);
      for (let i = 0; i < this.stops.length; i += 2) r.addColorStop(this.stops[i], this.stops[i + 1]);
      return r;
    }
    real() { return this._real || (this._real = this.make(spare(), 0, 0)); }
  }

  // a repeating pattern (the dark of watered soil): its tile goes to the chip once, as a texture that repeats
  class Pat {
    constructor(img, rep) { this.img = img; this.rep = rep || 'repeat'; this._real = null; this._t = null; this.m = null; }
    setTransform(m) { this.m = m || null; if (this._real && this._real.setTransform) this._real.setTransform(m); }
    real() {
      if (!this._real) { this._real = spare().createPattern(this.img, this.rep); if (this.m && this._real.setTransform) this._real.setTransform(this.m); }
      return this._real;
    }
  }
  const styleOf = v => typeof v === 'string' ? v : v && v.real ? v.real() : v;
  const pot = n => { let p = 1; while (p < n && p < 1024) p *= 2; return p; };

  // every canvas keeps a count of how often it has been drawn on, so a texture made from it knows when it is stale
  function watchCanvases() {
    const P = CanvasRenderingContext2D.prototype;
    for (const m of ['fillRect', 'clearRect', 'strokeRect', 'fill', 'stroke', 'drawImage', 'fillText', 'strokeText', 'putImageData']) {
      const o = P[m];
      P[m] = function () { const c = this.canvas; c.__v = (c.__v | 0) + 1; return o.apply(this, arguments); };
    }
  }
  // a shared sheet only ever gains new cells, so only those need sending again
  const _sheetCell = sheetCell, _sheetWipe = sheetWipe;
  sheetCell = function (w, h, paint, sh) {
    const cell = _sheetCell(w, h, paint, sh), s = sh || SHEET, c = s.c;
    if (c && cell.c === c) { c.__gls = 1; if (GLX.on) { (c.__gld || (c.__gld = [])).push(cell.x - 1, cell.y - 1, cell.w + 2, cell.h + 2); c.__vs = c.__v | 0; } }
    return cell;
  };
  sheetWipe = function (sh) { _sheetWipe(sh); if (sh.c) sh.c.__glw = 1; };

  // ---------------------------------------------------------------- the engine
  function makeGL(cv) {
    const opts = { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' };
    const gl = cv.getContext('webgl', opts) || cv.getContext('experimental-webgl', opts);
    if (!gl) return null;
    const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    if (!hp || !hp.precision) throw new Error('the graphics chip is not exact enough for it');

    const MAXQ = 2000, VS = 9, V = new Float32Array(MAXQ * 4 * VS), I = new Uint16Array(MAXQ * 6);
    for (let q = 0, i = 0, v = 0; q < MAXQ; q++, v += 4) { I[i++] = v; I[i++] = v + 1; I[i++] = v + 2; I[i++] = v + 2; I[i++] = v + 1; I[i++] = v + 3; }
    let W = 0, H = 0, gen = 0, uRes = null, white = null, maxTex = 0, atlas = null, packGen = 0;
    let flushWhy = 'other';
    let nq = 0, batchTex = null, boundTex = null, blend = -1, scis = null, compStr = null, live = false, jobs = 0, slow = 0;
    const texes = new Set(), gradTex = new Map();

    function initGL() {
      gen++;
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('shader: ' + gl.getShaderInfoLog(s)); return s; };
      const vs = sh(gl.VERTEX_SHADER, 'attribute vec2 a_p; attribute vec2 a_uv; attribute vec4 a_c; attribute float a_t; uniform vec2 u_r; varying highp vec2 v_uv; varying lowp vec4 v_c; varying lowp float v_t;' +
        'void main() { v_uv = a_uv; v_c = a_c; v_t = a_t; gl_Position = vec4(a_p.x * u_r.x - 1.0, 1.0 - a_p.y * u_r.y, 0.0, 1.0); }');
      const fs = sh(gl.FRAGMENT_SHADER, 'precision highp float; uniform sampler2D u_s; varying highp vec2 v_uv; varying lowp vec4 v_c; varying lowp float v_t;' +
        'void main() { gl_FragColor = mix(vec4(1.0), texture2D(u_s, v_uv), v_t) * v_c; }');
      const prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('link: ' + gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, V.byteLength, gl.STREAM_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
      const st = VS * 4, at = (name, n, off) => { const l = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, st, off); };
      at('a_p', 2, 0); at('a_uv', 2, 8); at('a_c', 4, 16); at('a_t', 1, 32);
      uRes = gl.getUniformLocation(prog, 'u_r');
      gl.uniform1i(gl.getUniformLocation(prog, 'u_s'), 0);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); gl.enable(gl.BLEND);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.activeTexture(gl.TEXTURE0);
      maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) | 0;
      nq = 0; batchTex = null; boundTex = null; blend = -1; scis = null; compStr = null; atlas = null; packGen++; W = H = 0;
      texes.clear(); gradTex.clear();
      white = newTex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    }
    function bind(t) { if (boundTex !== t) { gl.bindTexture(gl.TEXTURE_2D, t); boundTex = t; } }
    function newTex(w, h) {
      const t = gl.createTexture(); bind(t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      return t;
    }
    function flush() {
      if (!nq) return;
      if (GLX.why) GLX.why[flushWhy] = (GLX.why[flushWhy] || 0) + 1;
      flushWhy = 'other';
      bind(batchTex || white);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, V.subarray(0, nq * 4 * VS));
      gl.drawElements(gl.TRIANGLES, nq * 6, gl.UNSIGNED_SHORT, 0);
      nq = 0; batchTex = null; jobs++;
    }
    function setBlend(m) {
      if (m === blend) return;
      flush(); blend = m;
      if (m === 1) gl.blendFunc(gl.ONE, gl.ONE); else if (m === 2) gl.blendFunc(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    function setScissor(c) {
      if (c === scis) return;
      flush(); scis = c;
      if (!c) { gl.disable(gl.SCISSOR_TEST); return; }
      const x0 = Math.max(0, Math.floor(c.x0)), y0 = Math.max(0, Math.floor(c.y0)), x1 = Math.min(W, Math.ceil(c.x1)), y1 = Math.min(H, Math.ceil(c.y1));
      gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, H - y1, Math.max(0, x1 - x0), Math.max(0, y1 - y0));
    }
    // one four-cornered piece: corners in the order top-left, top-right, bottom-left, bottom-right
    function quad(tex, x0, y0, x1, y1, x2, y2, x3, y3, u0, v0, u1, v1, r, g, b, a) {
      if (nq === MAXQ) flush();
      let t = 0;
      if (tex) { if (batchTex !== tex) { if (batchTex) { flushWhy = 'texture'; flush(); } batchTex = tex; } t = 1; }
      let o = nq * 36;
      V[o++] = x0; V[o++] = y0; V[o++] = u0; V[o++] = v0; V[o++] = r; V[o++] = g; V[o++] = b; V[o++] = a; V[o++] = t;
      V[o++] = x1; V[o++] = y1; V[o++] = u1; V[o++] = v0; V[o++] = r; V[o++] = g; V[o++] = b; V[o++] = a; V[o++] = t;
      V[o++] = x2; V[o++] = y2; V[o++] = u0; V[o++] = v1; V[o++] = r; V[o++] = g; V[o++] = b; V[o++] = a; V[o++] = t;
      V[o++] = x3; V[o++] = y3; V[o++] = u1; V[o++] = v1; V[o++] = r; V[o++] = g; V[o++] = b; V[o++] = a; V[o] = t;
      nq++;
    }

    // ---- textures made from the game's own canvases
    // One big texture holds the shared sheets down its left half and every small picture, packed in rows, in its
    // right half, so nearly everything a frame draws comes from the same texture and goes to the chip as one job.
    const AT = 4096, SHELF_W = 2048, SMALL = 512;
    function atlasPage() { if (!atlas && maxTex >= AT) atlas = { tex: newTex(AT, AT), next: 0, shelves: [], sy: 0, born: GLX.frames }; return atlas; }
    function pack(w, h) {
      const A = atlasPage(); if (!A) return null;
      let best = null;
      for (const s of A.shelves) if (s.h >= h && s.h <= h * 1.35 && s.x + w <= SHELF_W && (!best || s.h < best.h)) best = s;
      if (!best) { if (A.sy + h > AT) return null; best = { y: A.sy, h, x: 0 }; A.shelves.push(best); A.sy += h; }
      const x = SHELF_W + best.x; best.x += w;
      return { x, y: best.y };
    }
    const rec = (tex, ox, oy, tw, th, sheet, own, img) => ({ tex, ox, oy, tw, th, w: 0, h: 0, sheet, own, fresh: true, gen, pg: packGen, v: -1, used: 0, img });
    function makeRec(img) {
      const w = img.width, h = img.height;
      if (img.__gls && w === 2048) { const A = atlasPage(); if (A && A.next + h <= AT) { const r = rec(A.tex, 0, A.next, AT, AT, true, false, img); A.next += h; return r; } }
      else if (!img.__gls && !img.__gln && w <= SMALL && h <= SMALL) {
        let p = pack(w + 2, h + 2);
        if (!p && atlas && GLX.frames - atlas.born > 3600) {      // full, and it has been a while: start the packing afresh
          flush(); gl.deleteTexture(atlas.tex); if (boundTex === atlas.tex) boundTex = null;
          atlas = null; packGen++; p = pack(w + 2, h + 2);
        }
        if (p) return rec(atlas.tex, p.x + 1, p.y + 1, AT, AT, false, false, img);
      }
      const r = rec(newTex(), 0, 0, 1, 1, !!img.__gls, true, img);
      texes.add(r);
      return r;
    }
    function sendAll(r, img) {
      if (!r.fresh && nq && batchTex === r.tex) flush();
      bind(r.tex);
      if (r.own) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); r.tw = img.width; r.th = img.height; }
      else gl.texSubImage2D(gl.TEXTURE_2D, 0, r.ox, r.oy, gl.RGBA, gl.UNSIGNED_BYTE, img);
      r.w = img.width; r.h = img.height; r.fresh = false; r.v = img.__v | 0;
      if (r.sheet) { if (img.__gld) img.__gld.length = 0; img.__glw = 0; img.__vs = img.__v | 0; }
    }
    function texOf(img) {
      let r = img.__glt;
      if (!r || r.gen !== gen || (!r.own && (r.pg !== packGen || (!r.sheet && !r.fresh && (r.w !== img.width || r.h !== img.height))))) r = img.__glt = makeRec(img);
      r.used = GLX.frames;
      const v = img.__v | 0;
      if (r.sheet) {
        const d = img.__gld;
        if (r.fresh || img.__glw || r.w !== img.width || r.h !== img.height || v !== (img.__vs | 0) || (d && d.length > 96)) sendAll(r, img);
        else if (d && d.length) {
          const g2 = img.getContext('2d');
          bind(r.tex);
          for (let i = 0; i < d.length; i += 4) {
            const x = Math.max(0, d[i]), y = Math.max(0, d[i + 1]), w = Math.min(img.width - x, d[i + 2]), h = Math.min(img.height - y, d[i + 3]);
            if (w > 0 && h > 0) gl.texSubImage2D(gl.TEXTURE_2D, 0, r.ox + x, r.oy + y, gl.RGBA, gl.UNSIGNED_BYTE, g2.getImageData(x, y, w, h));
          }
          d.length = 0;
        }
      } else if (r.fresh || r.v !== v || r.w !== img.width || r.h !== img.height) sendAll(r, img);
      return r;
    }
    function sweep() {
      for (const r of texes) if (GLX.frames - r.used > 900) { gl.deleteTexture(r.tex); texes.delete(r); if (r.img.__glt === r) r.img.__glt = null; if (boundTex === r.tex) boundTex = null; }
    }

    // ---- the scratch canvases, for whatever a frame draws as shapes or text
    const SIZES = [[128, 64], [256, 128], [512, 256], [1024, 512], [0, 0]], SC = [];
    function scratch(i) {
      let s = SC[i];
      const w = SIZES[i][0] || W, h = SIZES[i][1] || H;
      if (!s || s.w !== w || s.h !== h) { const c = document.createElement('canvas'); c.width = w; c.height = h; s = SC[i] = { c, g: c.getContext('2d', { willReadFrequently: true }), w, h, tex: null, gen: -1, font: '' }; }
      return s;
    }
    const grp = { s: null, gx: 0, gy: 0, x0: 0, y0: 0, x1: 0, y1: 0, blend: 0 };
    function flushGroup() {
      const s = grp.s; if (!s) return;
      grp.s = null;
      flush();
      const ux = grp.x0 - grp.gx, uy = grp.y0 - grp.gy, uw = grp.x1 - grp.x0, uh = grp.y1 - grp.y0;
      if (!s.tex || s.gen !== gen) { s.tex = newTex(s.w, s.h); s.gen = gen; }
      bind(s.tex);
      if (uw * uh * 2 < s.w * s.h) gl.texSubImage2D(gl.TEXTURE_2D, 0, ux, uy, gl.RGBA, gl.UNSIGNED_BYTE, s.g.getImageData(ux, uy, uw, uh));
      else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, s.c);
      setBlend(grp.blend); setScissor(null); compStr = null;
      quad(s.tex, grp.x0, grp.y0, grp.x1, grp.y0, grp.x0, grp.y1, grp.x1, grp.y1, ux / s.w, uy / s.h, (ux + uw) / s.w, (uy + uh) / s.h, 1, 1, 1, 1);
      flush();
      s.g.setTransform(1, 0, 0, 1, 0, 0); s.g.clearRect(ux, uy, uw, uh);
      slow++;
    }
    // somewhere to paint a shape or some text that covers the given part of the screen; null if it is out of sight
    function fbOpen(ctx, bx0, by0, bx1, by1) {
      if (GLX.lost) return null;
      if (!live) touch();
      const cl = ctx._clip;
      if (cl) { if (cl.x0 > bx0) bx0 = cl.x0; if (cl.y0 > by0) by0 = cl.y0; if (cl.x1 < bx1) bx1 = cl.x1; if (cl.y1 < by1) by1 = cl.y1; }
      bx0 = Math.max(0, Math.floor(bx0)); by0 = Math.max(0, Math.floor(by0)); bx1 = Math.min(W, Math.ceil(bx1)); by1 = Math.min(H, Math.ceil(by1));
      if (bx1 <= bx0 || by1 <= by0) return null;
      const comp = ctx.globalCompositeOperation, bl = comp === 'lighter' ? 1 : comp === 'multiply' ? 2 : 0;
      if (grp.s) {
        if (bl === grp.blend && bx0 >= grp.gx && by0 >= grp.gy && bx1 <= grp.gx + grp.s.w && by1 <= grp.gy + grp.s.h) {
          if (bx0 < grp.x0) grp.x0 = bx0; if (by0 < grp.y0) grp.y0 = by0; if (bx1 > grp.x1) grp.x1 = bx1; if (by1 > grp.y1) grp.y1 = by1;
          return grp.s.g;
        }
        flushGroup();
      }
      const bw = bx1 - bx0, bh = by1 - by0;
      let i = 0; while (i < 4 && (SIZES[i][0] < bw + 6 || SIZES[i][1] < bh + 6 || SIZES[i][0] > W || SIZES[i][1] > H)) i++;
      const s = scratch(i);
      grp.s = s; grp.blend = bl;
      grp.gx = i === 4 ? 0 : Math.max(0, Math.min(W - s.w, Math.floor(bx0 - (s.w - bw) / 2)));
      grp.gy = i === 4 ? 0 : Math.max(0, Math.min(H - s.h, Math.floor(by0 - (s.h - bh) / 2)));
      grp.x0 = bx0; grp.y0 = by0; grp.x1 = bx1; grp.y1 = by1;
      return s.g;
    }
    function replay(g, P) {
      for (let i = 0, n = P.length; i < n;) {
        switch (P[i]) {
          case 0: g.moveTo(P[i + 1], P[i + 2]); i += 3; break;
          case 1: g.lineTo(P[i + 1], P[i + 2]); i += 3; break;
          case 2: g.quadraticCurveTo(P[i + 1], P[i + 2], P[i + 3], P[i + 4]); i += 5; break;
          case 3: g.bezierCurveTo(P[i + 1], P[i + 2], P[i + 3], P[i + 4], P[i + 5], P[i + 6]); i += 7; break;
          default: g.closePath(); i++;
        }
      }
    }
    // the scratch canvas, lined up with the screen and cut to whatever clip is in force; returns whether to restore after
    function lineUp(g, ctx) {
      g.setTransform(1, 0, 0, 1, -grp.gx, -grp.gy);
      let c = ctx._clip; if (!c) return false;
      g.save();
      for (; c; c = c.prev) { g.beginPath(); replay(g, c.cmds); g.clip(); }
      return true;
    }

    // ---- start and end of a frame
    function touch() {
      live = true;
      if (cv.width !== W || cv.height !== H) { W = cv.width; H = cv.height; gl.viewport(0, 0, W, H); gl.uniform2f(uRes, 2 / W, 2 / H); scis = null; gl.disable(gl.SCISSOR_TEST); }
      if (window.queueMicrotask) queueMicrotask(endFrame); else Promise.resolve().then(endFrame);
    }
    function endFrame() {
      if (!live) return;
      flushGroup(); flush();
      live = false;
      GLX.jobs = jobs; GLX.slow = slow; jobs = 0; slow = 0;
      if (++GLX.frames === 90) lsSet(BOOT_KEY, null);          // it has started and is drawing: safe to keep
      if (GLX.frames % 300 === 0) sweep();
    }
    // before anything goes to the chip: is it in sight, and does the batch have to be broken first?
    function pre(ctx, bx0, by0, bx1, by1) {
      if (bx1 < 0 || by1 < 0 || bx0 > W || by0 > H || GLX.lost) return false;
      if (grp.s && bx0 < grp.x1 && bx1 > grp.x0 && by0 < grp.y1 && by1 > grp.y0) flushGroup();
      const comp = ctx.globalCompositeOperation;
      if (comp !== compStr) { compStr = comp; setBlend(comp === 'lighter' ? 1 : comp === 'multiply' ? 2 : 0); }
      if (ctx._clip !== scis) setScissor(ctx._clip);
      return true;
    }

    // ---- the path being built (in screen dots, as the canvas itself keeps it)
    let P = [], px0 = 1e9, py0 = 1e9, px1 = -1e9, py1 = -1e9, cur = false, curved = false, ux = 0, uy = 0, sux = 0, suy = 0;
    const textM = new Map();
    const ctx = {
      isGL: true, canvas: cv, gl,
      globalAlpha: 1, globalCompositeOperation: 'source-over', fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', miterLimit: 10,
      lineDashOffset: 0, font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic', imageSmoothingEnabled: true, imageSmoothingQuality: 'low',
      shadowBlur: 0, shadowColor: 'rgba(0,0,0,0)', shadowOffsetX: 0, shadowOffsetY: 0, filter: 'none', direction: 'ltr',
      _a: 1, _b: 0, _c: 0, _d: 1, _e: 0, _f: 0, _clip: null, _dash: [], _stack: [], _sp: 0,
      flush() { endFrame(); },
      frameStart() { this._sp = 0; this._clip = null; this.globalAlpha = 1; this.globalCompositeOperation = 'source-over'; this._dash = []; },

      save() {
        let s = this._stack[this._sp]; if (!s) s = this._stack[this._sp] = {};
        this._sp++;
        s.a = this._a; s.b = this._b; s.c = this._c; s.d = this._d; s.e = this._e; s.f = this._f; s.al = this.globalAlpha; s.co = this.globalCompositeOperation; s.fs = this.fillStyle; s.ss = this.strokeStyle;
        s.lw = this.lineWidth; s.lc = this.lineCap; s.lj = this.lineJoin; s.ml = this.miterLimit; s.ld = this._dash; s.lo = this.lineDashOffset; s.fo = this.font; s.ta = this.textAlign; s.tb = this.textBaseline; s.cl = this._clip;
      },
      restore() {
        if (!this._sp) return;
        const s = this._stack[--this._sp];
        this._a = s.a; this._b = s.b; this._c = s.c; this._d = s.d; this._e = s.e; this._f = s.f; this.globalAlpha = s.al; this.globalCompositeOperation = s.co; this.fillStyle = s.fs; this.strokeStyle = s.ss;
        this.lineWidth = s.lw; this.lineCap = s.lc; this.lineJoin = s.lj; this.miterLimit = s.ml; this._dash = s.ld; this.lineDashOffset = s.lo; this.font = s.fo; this.textAlign = s.ta; this.textBaseline = s.tb; this._clip = s.cl;
      },
      translate(x, y) { this._e += this._a * x + this._c * y; this._f += this._b * x + this._d * y; },
      scale(x, y) { this._a *= x; this._b *= x; this._c *= y; this._d *= y; },
      rotate(r) { const co = Math.cos(r), si = Math.sin(r), a = this._a, b = this._b, c = this._c, d = this._d; this._a = a * co + c * si; this._b = b * co + d * si; this._c = c * co - a * si; this._d = d * co - b * si; },
      transform(a2, b2, c2, d2, e2, f2) {
        const a = this._a, b = this._b, c = this._c, d = this._d;
        this._a = a * a2 + c * b2; this._b = b * a2 + d * b2; this._c = a * c2 + c * d2; this._d = b * c2 + d * d2; this._e += a * e2 + c * f2; this._f += b * e2 + d * f2;
      },
      setTransform(a, b, c, d, e, f) {
        if (a === undefined) { a = 1; b = 0; c = 0; d = 1; e = 0; f = 0; } else if (typeof a === 'object') { f = a.f; e = a.e; d = a.d; c = a.c; b = a.b; a = a.a; }
        this._a = a; this._b = b; this._c = c; this._d = d; this._e = e; this._f = f;
      },
      resetTransform() { this._a = 1; this._b = 0; this._c = 0; this._d = 1; this._e = 0; this._f = 0; },
      getTransform() { return new DOMMatrix([this._a, this._b, this._c, this._d, this._e, this._f]); },
      setLineDash(d) { this._dash = d ? Array.from(d) : []; },
      getLineDash() { return this._dash.slice(); },
      createLinearGradient(x0, y0, x1, y1) { return new Grad('l', [x0, y0, x1, y1]); },
      createRadialGradient(x0, y0, r0, x1, y1, r1) { return new Grad('r', [x0, y0, r0, x1, y1, r1]); },
      createPattern(img, rep) { return new Pat(img, rep); },
      measureText(t) { const g = spare(); g.font = this.font; return g.measureText(t); },
      getImageData(x, y, w, h) { return new ImageData(Math.max(1, w | 0), Math.max(1, h | 0)); },

      drawImage(img, a1, a2, a3, a4, a5, a6, a7, a8) {
        const iw = img.width, ih = img.height, al = this.globalAlpha;
        if (!iw || !ih || !(al > 0)) return;
        let sx = 0, sy = 0, sw = iw, sh = ih, dx = a1, dy = a2, dw = iw, dh = ih;
        if (a7 !== undefined) { sx = a1; sy = a2; sw = a3; sh = a4; dx = a5; dy = a6; dw = a7; dh = a8; } else if (a3 !== undefined) { dw = a3; dh = a4; }
        if (!live) touch();
        const A = this._a, B = this._b, C = this._c, D = this._d, E = this._e, F = this._f, X = dx + dw, Y = dy + dh;
        const x0 = A * dx + C * dy + E, y0 = B * dx + D * dy + F, x1 = A * X + C * dy + E, y1 = B * X + D * dy + F, x2 = A * dx + C * Y + E, y2 = B * dx + D * Y + F, x3 = A * X + C * Y + E, y3 = B * X + D * Y + F;
        if (!pre(this, Math.min(x0, x1, x2, x3), Math.min(y0, y1, y2, y3), Math.max(x0, x1, x2, x3), Math.max(y0, y1, y2, y3))) return;
        if (iw > maxTex || ih > maxTex) return;
        const r = texOf(img), a = al > 1 ? 1 : al;
        quad(r.tex, x0, y0, x1, y1, x2, y2, x3, y3, (sx + r.ox) / r.tw, (sy + r.oy) / r.th, (sx + sw + r.ox) / r.tw, (sy + sh + r.oy) / r.th, a, a, a, a);
      },
      fillRect(x, y, w, h) {
        const fs = this.fillStyle, ga = this.globalAlpha;
        if (!(ga > 0)) return;
        if (!live) touch();
        const A = this._a, B = this._b, C = this._c, D = this._d, E = this._e, F = this._f, X = x + w, Y = y + h;
        const x0 = A * x + C * y + E, y0 = B * x + D * y + F, x1 = A * X + C * y + E, y1 = B * X + D * y + F, x2 = A * x + C * Y + E, y2 = B * x + D * Y + F, x3 = A * X + C * Y + E, y3 = B * X + D * Y + F;
        if (typeof fs === 'string') {
          const c = color(fs), a = c[3] * (ga > 1 ? 1 : ga);
          if (!(a > 0)) return;
          if (!pre(this, Math.min(x0, x1, x2, x3), Math.min(y0, y1, y2, y3), Math.max(x0, x1, x2, x3), Math.max(y0, y1, y2, y3))) return;
          quad(null, x0, y0, x1, y1, x2, y2, x3, y3, 0, 0, 0, 0, c[0] * a, c[1] * a, c[2] * a, a);
        } else if (fs instanceof Grad && w > 0 && h > 0) {
          if (grp.s && grp.s === SC[0]) flushGroup();
          if (!pre(this, Math.min(x0, x1, x2, x3), Math.min(y0, y1, y2, y3), Math.max(x0, x1, x2, x3), Math.max(y0, y1, y2, y3))) return;
          // a gradient is baked into a small texture, kept by its shape relative to the rectangle, and stretched to fit
          const N = 96, ar = fs.args, rel = fs.kind === 'l' ? [ar[0] - x, ar[1] - y, ar[2] - x, ar[3] - y] : [ar[0] - x, ar[1] - y, ar[2], ar[3] - x, ar[4] - y, ar[5]];
          const key = fs.kind + rel.map(v => v.toFixed(1)).join() + '|' + fs.stops.join() + '|' + w.toFixed(1) + '|' + h.toFixed(1);
          let t = gradTex.get(key);
          if (!t) {
            let old = null;
            if (gradTex.size >= 24) { let ok = null; for (const [k2, v2] of gradTex) if (!old || v2.used < old.used) { old = v2; ok = k2; } gradTex.delete(ok); }
            const s = scratch(0), g = s.g;
            g.setTransform(N / w, 0, 0, 64 / h, 0, 0); g.clearRect(0, 0, w, h); g.globalAlpha = 1; g.fillStyle = fs.make(g, x, y); g.fillRect(0, 0, w, h);
            t = { tex: old ? old.tex : newTex(N, 64), used: 0 };
            if (nq && batchTex === t.tex) flush();
            bind(t.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, g.getImageData(0, 0, N, 64));
            g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, s.w, s.h);
            gradTex.set(key, t);
          }
          t.used = GLX.frames;
          const a = ga > 1 ? 1 : ga;
          quad(t.tex, x0, y0, x1, y1, x2, y2, x3, y3, 0.5 / N, 0.5 / 64, 1 - 0.5 / N, 1 - 0.5 / 64, a, a, a, a);
        } else if (fs instanceof Pat && fs.rep === 'repeat' && fs.img.width && fs.img.height && !(fs.m && (fs.m.b || fs.m.c || !fs.m.a || !fs.m.d))) {
          if (!pre(this, Math.min(x0, x1, x2, x3), Math.min(y0, y1, y2, y3), Math.max(x0, x1, x2, x3), Math.max(y0, y1, y2, y3))) return;
          let t = fs._t;
          if (!t || t.gen !== gen) {
            const im = fs.img, c = document.createElement('canvas'); c.width = pot(im.width); c.height = pot(im.height);
            c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
            const tex = newTex();
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
            t = fs._t = { tex, gen, iw: im.width, ih: im.height };
          }
          const a = ga > 1 ? 1 : ga;
          const pm = fs.m, sx = pm ? pm.a : 1, sy = pm ? pm.d : 1, px = pm ? pm.e : 0, py = pm ? pm.f : 0;
          quad(t.tex, x0, y0, x1, y1, x2, y2, x3, y3, (x - px) / sx / t.iw, (y - py) / sy / t.ih, (X - px) / sx / t.iw, (Y - py) / sy / t.ih, a, a, a, a);
        } else this._rectPath(x, y, w, h, 0);
      },
      clearRect(x, y, w, h) { const fs = this.fillStyle, ga = this.globalAlpha, co = this.globalCompositeOperation; this.fillStyle = '#000000'; this.globalAlpha = 1; this.globalCompositeOperation = 'source-over'; this.fillRect(x, y, w, h); this.fillStyle = fs; this.globalAlpha = ga; this.globalCompositeOperation = co; },
      strokeRect(x, y, w, h) { this._rectPath(x, y, w, h, 1); },
      _rectPath(x, y, w, h, mode) {
        const k = [P, px0, py0, px1, py1, cur, curved, ux, uy, sux, suy];
        P = []; this.beginPath(); this.rect(x, y, w, h);
        if (mode) this.stroke(); else this.fill();
        P = k[0]; px0 = k[1]; py0 = k[2]; px1 = k[3]; py1 = k[4]; cur = k[5]; curved = k[6]; ux = k[7]; uy = k[8]; sux = k[9]; suy = k[10];
      },

      beginPath() { P.length = 0; px0 = py0 = 1e9; px1 = py1 = -1e9; cur = false; curved = false; },
      _pt(x, y) {
        const X = this._a * x + this._c * y + this._e, Y = this._b * x + this._d * y + this._f;
        if (X < px0) px0 = X; if (X > px1) px1 = X; if (Y < py0) py0 = Y; if (Y > py1) py1 = Y;
        P.push(X, Y);
      },
      moveTo(x, y) { P.push(0); this._pt(x, y); ux = sux = x; uy = suy = y; cur = true; },
      lineTo(x, y) { if (!cur) { this.moveTo(x, y); return; } P.push(1); this._pt(x, y); ux = x; uy = y; },
      quadraticCurveTo(cx, cy, x, y) { if (!cur) this.moveTo(cx, cy); P.push(2); this._pt(cx, cy); this._pt(x, y); ux = x; uy = y; curved = true; },
      bezierCurveTo(c1x, c1y, c2x, c2y, x, y) { if (!cur) this.moveTo(c1x, c1y); P.push(3); this._pt(c1x, c1y); this._pt(c2x, c2y); this._pt(x, y); ux = x; uy = y; curved = true; },
      closePath() { if (!cur) return; P.push(4); ux = sux; uy = suy; },
      rect(x, y, w, h) { this.moveTo(x, y); this.lineTo(x + w, y); this.lineTo(x + w, y + h); this.lineTo(x, y + h); this.closePath(); },
      arc(x, y, r, a0, a1, ccw) { this.ellipse(x, y, r, r, 0, a0, a1, ccw); },
      ellipse(x, y, rx, ry, rot, a0, a1, ccw) {
        const TAU = Math.PI * 2;
        let da = a1 - a0;
        if (!ccw) { if (da >= TAU) da = TAU; else { da %= TAU; if (da < 0) da += TAU; } } else { if (da <= -TAU) da = -TAU; else { da %= TAU; if (da > 0) da -= TAU; } }
        const cr = Math.cos(rot || 0), sr = Math.sin(rot || 0);
        const X = (ex, ey) => x + ex * rx * cr - ey * ry * sr, Y = (ex, ey) => y + ex * rx * sr + ey * ry * cr;
        const c0 = Math.cos(a0), s0 = Math.sin(a0);
        if (cur) this.lineTo(X(c0, s0), Y(c0, s0)); else this.moveTo(X(c0, s0), Y(c0, s0));
        if (da === 0) return;
        const n = Math.max(1, Math.ceil(Math.abs(da) / (Math.PI / 2) - 1e-9)), st = da / n, k = 4 / 3 * Math.tan(st / 4);
        for (let i = 0; i < n; i++) {
          const a = a0 + i * st, b = a + st, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
          const e1x = ca - k * sa, e1y = sa + k * ca, e2x = cb + k * sb, e2y = sb - k * cb;
          this.bezierCurveTo(X(e1x, e1y), Y(e1x, e1y), X(e2x, e2y), Y(e2x, e2y), X(cb, sb), Y(cb, sb));
        }
      },
      arcTo(x1, y1, x2, y2, r) {
        if (!cur) { this.moveTo(x1, y1); return; }
        const dx0 = ux - x1, dy0 = uy - y1, dx2 = x2 - x1, dy2 = y2 - y1, l0 = Math.hypot(dx0, dy0), l2 = Math.hypot(dx2, dy2);
        if (l0 < 1e-9 || l2 < 1e-9 || !(r > 0)) { this.lineTo(x1, y1); return; }
        const cosT = (dx0 * dx2 + dy0 * dy2) / (l0 * l2);
        if (Math.abs(cosT) > 0.999999) { this.lineTo(x1, y1); return; }
        const th = Math.acos(cosT), dist = r / Math.tan(th / 2), ax = dx0 / l0, ay = dy0 / l0, bx = dx2 / l2, by = dy2 / l2;
        const t0x = x1 + ax * dist, t0y = y1 + ay * dist, t2x = x1 + bx * dist, t2y = y1 + by * dist;
        const bl = Math.hypot(ax + bx, ay + by), cd = r / Math.sin(th / 2), cx = x1 + (ax + bx) / bl * cd, cy = y1 + (ay + by) / bl * cd;
        const a0 = Math.atan2(t0y - cy, t0x - cx), a1 = Math.atan2(t2y - cy, t2x - cx);
        let da = a1 - a0; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
        this.lineTo(t0x, t0y);
        this.ellipse(cx, cy, r, r, 0, a0, a0 + da, da < 0);
      },
      roundRect(x, y, w, h, r) {
        r = Math.min(Array.isArray(r) ? +r[0] || 0 : +r || 0, Math.abs(w) / 2, Math.abs(h) / 2);
        this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
      },
      clip() {
        const p = this._clip;
        let x0 = px0, y0 = py0, x1 = px1, y1 = py1;
        if (p) { x0 = Math.max(x0, p.x0); y0 = Math.max(y0, p.y0); x1 = Math.min(x1, p.x1); y1 = Math.min(y1, p.y1); }
        this._clip = { cmds: P.slice(), x0, y0, x1, y1, prev: p };
      },
      fill(rule) {
        if (!P.length || !(this.globalAlpha > 0)) return;
        const g = fbOpen(this, px0 - 1.5, py0 - 1.5, px1 + 1.5, py1 + 1.5); if (!g) return;
        const back = lineUp(g, this);
        g.beginPath(); replay(g, P);
        g.setTransform(this._a, this._b, this._c, this._d, this._e - grp.gx, this._f - grp.gy);
        g.globalAlpha = this.globalAlpha; g.fillStyle = styleOf(this.fillStyle);
        if (typeof rule === 'string') g.fill(rule); else g.fill();
        if (back) g.restore();
      },
      stroke() {
        if (!P.length || !(this.globalAlpha > 0)) return;
        const ss = this.strokeStyle, sc = Math.sqrt(Math.abs(this._a * this._d - this._b * this._c)), dw = this.lineWidth * sc;
        if (typeof ss === 'string' && !curved && !this._dash.length && dw <= 2.6) {
          // thin straight lines (rain, mostly) go to the chip as slivers
          if (!live) touch();
          const c = color(ss), a = c[3] * Math.min(1, this.globalAlpha); if (!(a > 0)) return;
          if (!pre(this, px0 - dw, py0 - dw, px1 + dw, py1 + dw)) return;
          const hw = Math.max(0.5, dw / 2), r = c[0] * a, gg = c[1] * a, b = c[2] * a;
          let lx = 0, ly = 0, mx = 0, my = 0;
          for (let i = 0, n = P.length; i < n;) {
            const t = P[i];
            if (t === 0) { lx = mx = P[i + 1]; ly = my = P[i + 2]; i += 3; continue; }
            const x = t === 1 ? P[i + 1] : mx, y = t === 1 ? P[i + 2] : my;
            i += t === 1 ? 3 : 1;
            const ddx = x - lx, ddy = y - ly, len = Math.hypot(ddx, ddy);
            if (len > 0.01 && Math.max(lx, x) > -2 && Math.min(lx, x) < W + 2 && Math.max(ly, y) > -2 && Math.min(ly, y) < H + 2) { const nx = -ddy / len * hw, ny = ddx / len * hw; quad(null, lx + nx, ly + ny, x + nx, y + ny, lx - nx, ly - ny, x - nx, y - ny, 0, 0, 0, 0, r, gg, b, a); }
            lx = x; ly = y;
          }
          return;
        }
        const pad = dw * (this.lineJoin === 'miter' ? 2 : 0.7) + 2;
        const g = fbOpen(this, px0 - pad, py0 - pad, px1 + pad, py1 + pad); if (!g) return;
        const back = lineUp(g, this);
        g.beginPath(); replay(g, P);
        g.setTransform(this._a, this._b, this._c, this._d, this._e - grp.gx, this._f - grp.gy);
        g.globalAlpha = this.globalAlpha; g.strokeStyle = styleOf(ss);
        g.lineWidth = this.lineWidth; g.lineCap = this.lineCap; g.lineJoin = this.lineJoin; g.miterLimit = this.miterLimit; g.setLineDash(this._dash); g.lineDashOffset = this.lineDashOffset;
        g.stroke();
        if (back) g.restore();
      },
      fillText(t, x, y, mw) { this._text(0, t, x, y, mw); },
      strokeText(t, x, y, mw) { this._text(1, t, x, y, mw); },
      _text(mode, text, x, y, mw) {
        if (!(this.globalAlpha > 0)) return;
        text = String(text);
        const key = this.font + '\n' + this.textAlign + this.textBaseline + '\n' + text;
        let m = textM.get(key);
        if (!m) {
          const g = spare(); g.font = this.font; g.textAlign = this.textAlign; g.textBaseline = this.textBaseline;
          const tm = g.measureText(text), size = parseFloat(this.font) || parseFloat((this.font.match(/([\d.]+)px/) || [])[1]) || 12;
          m = tm.actualBoundingBoxAscent !== undefined ? { l: tm.actualBoundingBoxLeft, r: tm.actualBoundingBoxRight, a: tm.actualBoundingBoxAscent, d: tm.actualBoundingBoxDescent } : { l: tm.width, r: tm.width, a: size, d: size };
          if (textM.size > 3000) textM.clear();
          textM.set(key, m);
        }
        const pad = 2.5 + (mode ? this.lineWidth : 0), X0 = x - m.l - pad, Y0 = y - m.a - pad, X1 = x + m.r + pad, Y1 = y + m.d + pad;
        const A = this._a, B = this._b, C = this._c, D = this._d, E = this._e, F = this._f;
        const x0 = A * X0 + C * Y0 + E, y0 = B * X0 + D * Y0 + F, x1 = A * X1 + C * Y0 + E, y1 = B * X1 + D * Y0 + F, x2 = A * X0 + C * Y1 + E, y2 = B * X0 + D * Y1 + F, x3 = A * X1 + C * Y1 + E, y3 = B * X1 + D * Y1 + F;
        const g = fbOpen(this, Math.min(x0, x1, x2, x3), Math.min(y0, y1, y2, y3), Math.max(x0, x1, x2, x3), Math.max(y0, y1, y2, y3)); if (!g) return;
        const back = lineUp(g, this), s = grp.s;
        g.setTransform(A, B, C, D, E - grp.gx, F - grp.gy);
        if (back || s.font !== this.font) { g.font = this.font; s.font = back ? '' : this.font; }
        g.textAlign = this.textAlign; g.textBaseline = this.textBaseline; g.globalAlpha = this.globalAlpha;
        if (mode) { g.strokeStyle = styleOf(this.strokeStyle); g.lineWidth = this.lineWidth; g.lineJoin = this.lineJoin; g.miterLimit = this.miterLimit; g.setLineDash(this._dash); if (mw !== undefined) g.strokeText(text, x, y, mw); else g.strokeText(text, x, y); }
        else { g.fillStyle = styleOf(this.fillStyle); if (mw !== undefined) g.fillText(text, x, y, mw); else g.fillText(text, x, y); }
        if (back) g.restore();
      },
    };
    initGL();
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); GLX.lost = true; });
    cv.addEventListener('webglcontextrestored', () => { try { initGL(); GLX.lost = false; } catch (err) { giveUp('the graphics chip dropped the picture and would not take it back.'); } });
    return ctx;
  }

  // ---------------------------------------------------------------- switching it in when the game starts
  const _init = R.init;
  R.init = function (cv) {
    let want = false;
    try { want = SET.engine === 'gl' && GLX.can; } catch (e) { }
    if (want && lsGet(BOOT_KEY) === 'starting') {
      // the last start with it never got as far as drawing
      want = false; SET.engine = 'classic'; saveSettings();
      GLX.failed = 'it did not finish starting last time.'; lsSet(FAIL_KEY, GLX.failed); lsSet(BOOT_KEY, null);
    }
    if (want) {
      lsSet(BOOT_KEY, 'starting');
      let ctx = null, err = '';
      try { ctx = makeGL(cv); if (!ctx) err = 'this device would not start it.'; } catch (e) { err = 'this device would not start it (' + String(e && e.message || e).slice(0, 80) + ').'; ctx = null; }
      if (ctx) {
        GLX.on = true; GLX.ctx = ctx; GLX.failed = ''; lsSet(FAIL_KEY, null);
        watchCanvases();
        const real = cv.getContext;
        cv.getContext = function (type, o) { return type === '2d' ? ctx : real.call(cv, type, o); };
      } else {
        SET.engine = 'classic'; saveSettings(); GLX.failed = err; lsSet(FAIL_KEY, err); lsSet(BOOT_KEY, null);
        // a canvas that has been asked for WebGL can't go back to 2D: give the game a fresh one in its place
        const fresh = cv.cloneNode(false);
        if (cv.parentNode) cv.parentNode.replaceChild(fresh, cv);
        cv = fresh;
      }
    }
    return _init.call(this, cv);
  };
  const _draw = R.draw;
  let errs = 0;
  R.draw = function (dt) {
    if (!GLX.on) return _draw.call(R, dt);
    GLX.ctx.frameStart();
    try { _draw.call(R, dt); errs = 0; }
    catch (e) { console.error(e); if (++errs >= 3) giveUp('it ran into trouble while drawing (' + String(e && e.message || e).slice(0, 80) + ').'); }
  };
  // a postcard is a copy of the picture, and this engine's picture is only there to copy straight after it is drawn
  if (typeof snapPostcard === 'function') {
    const _snap = snapPostcard;
    snapPostcard = function () { if (GLX.on) { try { R.draw(0); GLX.ctx.flush(); } catch (e) { } } return _snap.apply(this, arguments); };
  }
})();
;(window.__stage = window.__stage || []).push('gl.js loaded');
