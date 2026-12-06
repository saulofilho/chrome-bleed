// CHROME BLEED editor.
// "Edit" opens a side panel; click any loop to select it and change its
// parameters live. Edits are saved in localStorage, can be copied as a
// pieces.js snippet, and any loop can be exported as a seamless GIF.

(() => {
  const { pieces, layout, createRenderer, stopsOf, MOTIFS } = window.CHROME;
  const STORE = 'chrome-bleed/v1';
  const clone = o => JSON.parse(JSON.stringify(o));
  const DEFAULTS = clone(window.PIECES);

  // ---- persistence ----
  function save() { localStorage.setItem(STORE, JSON.stringify(window.PIECES)); }
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE));
      if (Array.isArray(saved) && saved.length) {
        window.PIECES.splice(0, window.PIECES.length, ...saved);
        return true;
      }
    } catch (_) { /* ignore broken storage */ }
    return false;
  }
  if (load()) layout();

  // ---- field schema ----
  const DENS = { dashes: [6, 60], columns: [3, 20], drips: [5, 30], hourglass: [3, 24], fan: [4, 48] };
  const ASPECTS = ['16:9', '9:16', '4:5', '1:1', '3:2', '2:3'];
  const RANGES = [
    { key: 'disp',   label: 'Smear',   min: 0,    max: 0.3,  step: 0.002, hint: 'how far the spectrum stretches' },
    { key: 'dens',   label: 'Density', min: 3,    max: 60,   step: 1,     hint: 'rows, columns, dots or wedges' },
    { key: 'warp',   label: 'Warp',    min: 0,    max: 2,    step: 0.01,  hint: 'bend, swirl, tearing' },
    { key: 'white',  label: 'White',   min: 0,    max: 1,    step: 0.01,  hint: 'solid signal burns to white' },
    { key: 'size',   label: 'Circle',  min: 0.05, max: 0.48, step: 0.005, hint: 'radius', only: 'fan' },
    { key: 'period', label: 'Loop',    min: 2,    max: 30,   step: 1,     hint: 'seconds', unit: 's' },
    { key: 'seed',   label: 'Seed',    min: 0,    max: 100,  step: 0.1,   hint: 'random layout' },
  ];

  // ---- DOM ----
  const $ = s => document.querySelector(s);
  const panel = $('#panel');
  const toggle = $('#edit-toggle');
  let sel = null;   // selected cfg

  function h(tag, attrs = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k in el && k !== 'list') el[k] = v;
      else el.setAttribute(k, v);
    }
    el.append(...kids.flat().filter(k => k != null));
    return el;
  }

  function open(on) {
    document.body.classList.toggle('editing', on);
    panel.hidden = !on;
    toggle.textContent = on ? 'Done' : 'Edit';
    toggle.setAttribute('aria-pressed', on);
    if (on && !sel) select(window.PIECES[0]);
    if (!on) markSelected(null);
  }

  function markSelected(cfg) {
    for (const p of pieces) p.fig.classList.toggle('selected', !!cfg && p.cfg.id === cfg.id);
  }

  function select(cfg) {
    sel = cfg;
    markSelected(cfg);
    render();
  }

  function changed(key) {
    save();
    if (key === 'aspect' || key === 'row' || key === 'title') layout();
    markSelected(sel);
  }

  function rangeRow(f) {
    const cfg = sel;
    const [min, max] = f.key === 'dens' ? DENS[cfg.motif] : [f.min, f.max];
    const out = h('output', {}, fmt(cfg[f.key], f));
    const input = h('input', {
      type: 'range', min, max, step: f.step, value: cfg[f.key],
      oninput: e => { cfg[f.key] = +e.target.value; out.textContent = fmt(cfg[f.key], f); },
      onchange: () => changed(f.key),
    });
    return h('label', { className: 'field', title: f.hint },
      h('span', { className: 'name' }, f.label), input, out);
  }
  const fmt = (v, f) => (f.step >= 1 ? String(Math.round(v)) : (+v).toFixed(f.step < 0.01 ? 3 : 2)) + (f.unit || '');

  function colorsRow() {
    const cfg = sel;
    const stops = [...stopsOf(cfg)];
    const strip = h('div', { className: 'ramp' });
    const paint = () => { strip.style.background = `linear-gradient(90deg, ${(cfg.flip ? [...stops].reverse() : stops).join(',')})`; };
    paint();
    const swatches = stops.map((c, i) => h('input', {
      type: 'color', value: c, title: `Stop ${i + 1}`,
      oninput: e => { stops[i] = e.target.value; cfg.colors = [...stops]; paint(); },
      onchange: () => { changed('colors'); render(); },
    }));
    return h('div', { className: 'colors' }, strip, h('div', { className: 'swatches' }, swatches));
  }

  function render() {
    const cfg = sel;
    if (!cfg) return;
    const isCustom = !!cfg.colors;

    panel.replaceChildren(
      h('header', {},
        h('input', { className: 'title', value: cfg.title, 'aria-label': 'Title',
          oninput: e => { cfg.title = e.target.value; }, onchange: () => changed('title') }),
        h('button', { className: 'x', title: 'Close editor', onclick: () => open(false) }, '×')),

      h('p', { className: 'tip' }, 'Click any loop to edit it.'),

      h('section', {},
        h('label', { className: 'field' }, h('span', { className: 'name' }, 'Motif'),
          h('select', { onchange: e => {
            cfg.motif = e.target.value;
            const [a, b] = DENS[cfg.motif];
            cfg.dens = Math.min(b, Math.max(a, cfg.dens));
            if (cfg.motif === 'fan' && !cfg.size) cfg.size = 0.3;
            changed('motif'); render();
          } }, Object.keys(MOTIFS).map(m => h('option', { value: m, selected: m === cfg.motif }, m)))),
        h('label', { className: 'field' }, h('span', { className: 'name' }, 'Aspect'),
          h('select', { onchange: e => { cfg.aspect = e.target.value.split(':').map(Number); changed('aspect'); } },
            ASPECTS.map(a => h('option', { value: a, selected: a === cfg.aspect.join(':') }, a)))),
        h('label', { className: 'field', title: 'loops with the same row sit side by side' },
          h('span', { className: 'name' }, 'Row'),
          h('input', { type: 'number', min: 0, max: 20, value: cfg.row,
            onchange: e => { cfg.row = Math.max(0, Math.round(+e.target.value)); changed('row'); } })),
      ),

      h('section', {}, RANGES.filter(f => !f.only || f.only === cfg.motif).map(rangeRow),
        h('button', { className: 'small', onclick: () => { cfg.seed = Math.round(Math.random() * 1000) / 10; changed('seed'); render(); } }, 'Shuffle seed')),

      h('section', {},
        h('label', { className: 'field' }, h('span', { className: 'name' }, 'Palette'),
          h('select', { onchange: e => { cfg.palette = e.target.value; delete cfg.colors; changed('palette'); render(); } },
            Object.keys(window.PALETTES).map(k => h('option', { value: k, selected: !isCustom && k === cfg.palette }, k)),
            isCustom ? h('option', { value: '', selected: true, disabled: true }, 'custom') : null)),
        h('label', { className: 'field check' }, h('span', { className: 'name' }, 'Flip'),
          h('input', { type: 'checkbox', checked: !!cfg.flip, onchange: e => { cfg.flip = e.target.checked; changed('flip'); render(); } }),
          h('output', {}, 'warm side first')),
        colorsRow(),
      ),

      h('section', { className: 'export' },
        h('div', { className: 'field' }, h('span', { className: 'name' }, 'GIF'),
          h('select', { id: 'gif-w', title: 'width in pixels' }, [320, 480, 640].map(w => h('option', { value: w, selected: w === 480 }, `${w}px`))),
          h('select', { id: 'gif-fps', title: 'frames per second' }, [20, 25].map(f => h('option', { value: f, selected: f === 25 }, `${f} fps`)))),
        h('button', { id: 'gif-go', onclick: () => exportGIF(cfg, +$('#gif-w').value, +$('#gif-fps').value) }, 'Export GIF'),
        h('p', { id: 'gif-status', className: 'tip' }, `${cfg.period}s seamless loop`),
      ),

      h('section', { className: 'actions' },
        h('button', { className: 'small', onclick: duplicate }, 'Duplicate'),
        h('button', { className: 'small', onclick: remove }, 'Delete'),
        h('button', { className: 'small', onclick: resetPiece }, 'Reset loop'),
        h('button', { className: 'small', onclick: resetAll }, 'Reset all'),
        h('button', { className: 'small', onclick: copyConfig }, 'Copy config'),
      ),
    );
  }

  // ---- actions ----
  function duplicate() {
    const copy = clone(sel);
    let n = 2; while (window.PIECES.some(p => p.id === `${sel.id}-${n}`)) n++;
    copy.id = `${sel.id}-${n}`;
    copy.title = `${sel.title} ${n}`;
    copy.seed = Math.round(Math.random() * 1000) / 10;
    window.PIECES.splice(window.PIECES.indexOf(sel) + 1, 0, copy);
    layout(); save(); select(copy);
  }

  function remove() {
    if (window.PIECES.length <= 1) return;
    if (!confirm(`Delete "${sel.title}"? Reset all brings the original six back.`)) return;
    const i = window.PIECES.indexOf(sel);
    window.PIECES.splice(i, 1);
    const p = pieces.findIndex(q => q.cfg === sel);
    if (p >= 0) { pieces[p].fig.remove(); pieces.splice(p, 1); }
    layout(); save(); select(window.PIECES[Math.max(0, i - 1)]);
  }

  function resetPiece() {
    const d = DEFAULTS.find(p => p.id === sel.id);
    if (!d) return;
    for (const k of Object.keys(sel)) delete sel[k];
    Object.assign(sel, clone(d));
    layout(); save(); select(sel);
  }

  function resetAll() {
    if (!confirm('Reset every loop to the original six? Your edits will be lost.')) return;
    localStorage.removeItem(STORE);
    for (const p of [...pieces]) if (!DEFAULTS.some(d => d.id === p.cfg.id)) { p.fig.remove(); pieces.splice(pieces.indexOf(p), 1); }
    window.PIECES.splice(0, window.PIECES.length, ...clone(DEFAULTS));
    layout(); select(window.PIECES[0]);
  }

  async function copyConfig() {
    const lines = window.PIECES.map(p => '  ' + JSON.stringify(p).replace(/"(\w+)":/g, '$1: ').replace(/,(?=\w+: )/g, ', ') + ',');
    const text = `window.PIECES = [\n${lines.join('\n')}\n];\n`;
    try { await navigator.clipboard.writeText(text); status('Config copied — paste it over window.PIECES in pieces.js'); }
    catch (_) {
      // Clipboard refused (permissions, http): show the text, selected, to copy by hand.
      panel.querySelector('textarea.config')?.remove();
      const box = h('textarea', { className: 'config', readOnly: true, rows: 8, value: text, 'aria-label': 'Config' });
      panel.querySelector('.actions').after(box);
      box.focus(); box.select();
      status('Clipboard blocked — the config is selected below, copy it by hand');
    }
  }

  const status = msg => { const s = $('#gif-status'); if (s) s.textContent = msg; };

  // ---- GIF export ----
  // Renders the loop offscreen frame by frame (exactly one period, so the
  // GIF is seamless), builds a 256-colour palette by median cut from a few
  // frames, and encodes GIF89a with LZW. No libraries.

  async function exportGIF(cfg, width, fps) {
    const btn = $('#gif-go');
    if (btn.disabled) return;
    btn.disabled = true;
    try {
      const w = width, hgt = Math.round(width * cfg.aspect[1] / cfg.aspect[0] / 2) * 2;
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = hgt;
      const r = createRenderer(canvas);
      const n = Math.round(cfg.period * fps);
      const grab = i => {
        r.render(cfg, i / fps);
        const px = new Uint8Array(w * hgt * 4);
        r.gl.readPixels(0, 0, w, hgt, r.gl.RGBA, r.gl.UNSIGNED_BYTE, px);
        return px;
      };

      status('Building palette…');
      await tick();
      const samples = [];
      for (let k = 0; k < 8; k++) samples.push(grab(Math.floor(k * n / 8)));
      const pal = medianCut(samples, 255);
      pal.unshift([0, 0, 0]);
      const lut = makeLUT(pal);

      const gif = new GifWriter(w, hgt, pal, Math.round(100 / fps));
      for (let i = 0; i < n; i++) {
        const px = grab(i);
        const idx = new Uint8Array(w * hgt);
        for (let y = 0; y < hgt; y++) {
          const src = (hgt - 1 - y) * w * 4, dst = y * w;   // readPixels is bottom-up
          for (let x = 0; x < w; x++) {
            const j = src + x * 4;
            idx[dst + x] = lut(px[j], px[j + 1], px[j + 2]);
          }
        }
        gif.frame(idx);
        if (i % 5 === 0) { status(`Frame ${i + 1} / ${n}`); await tick(); }
      }
      const blob = new Blob([gif.end()], { type: 'image/gif' });
      r.gl.getExtension('WEBGL_lose_context')?.loseContext();

      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `chrome-bleed-${cfg.id}.gif`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      status(`Saved ${a.download} — ${(blob.size / 1048576).toFixed(1)} MB, ${n} frames`);
      window.CHROME.lastGif = { name: a.download, size: blob.size, frames: n, w, h: hgt };
    } catch (err) {
      console.error(err);
      status('Export failed: ' + err.message);
    } finally {
      btn.disabled = false;
    }
  }
  const tick = () => new Promise(r => setTimeout(r, 0));

  function medianCut(frames, count) {
    const pts = [];
    for (const px of frames) for (let i = 0; i < px.length; i += 4 * 7) {
      if (px[i] + px[i + 1] + px[i + 2] < 12) continue;   // black has its own slot
      pts.push([px[i], px[i + 1], px[i + 2]]);
    }
    if (!pts.length) return [[255, 255, 255]];
    let boxes = [pts];
    while (boxes.length < count) {
      let best = -1, bestRange = 0, axis = 0;
      boxes.forEach((b, i) => {
        if (b.length < 2) return;
        for (let c = 0; c < 3; c++) {
          let lo = 255, hi = 0;
          for (const p of b) { if (p[c] < lo) lo = p[c]; if (p[c] > hi) hi = p[c]; }
          if (hi - lo > bestRange) { bestRange = hi - lo; best = i; axis = c; }
        }
      });
      if (best < 0 || bestRange < 2) break;
      const b = boxes[best].sort((p, q) => p[axis] - q[axis]);
      const mid = b.length >> 1;
      boxes.splice(best, 1, b.slice(0, mid), b.slice(mid));
    }
    return boxes.map(b => {
      const s = [0, 0, 0];
      for (const p of b) { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; }
      return s.map(v => Math.round(v / b.length));
    });
  }

  function makeLUT(pal) {
    const cache = new Int16Array(32768).fill(-1);
    return (r, g, b) => {
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      let v = cache[key];
      if (v < 0) {
        let best = 0, bd = Infinity;
        for (let i = 0; i < pal.length; i++) {
          const p = pal[i], dr = p[0] - r, dg = p[1] - g, db = p[2] - b;
          const d = dr * dr * 3 + dg * dg * 4 + db * db * 2;
          if (d < bd) { bd = d; best = i; }
        }
        v = cache[key] = best;
      }
      return v;
    };
  }

  class Bytes {
    constructor() { this.buf = new Uint8Array(1 << 20); this.n = 0; }
    grow(k) { if (this.n + k > this.buf.length) { const b = new Uint8Array(Math.max(this.buf.length * 2, this.n + k)); b.set(this.buf); this.buf = b; } }
    byte(v) { this.grow(1); this.buf[this.n++] = v; }
    u16(v) { this.byte(v & 255); this.byte(v >> 8); }
    str(s) { for (const c of s) this.byte(c.charCodeAt(0)); }
    bytes(a, from = 0, to = a.length) { this.grow(to - from); this.buf.set(a.subarray ? a.subarray(from, to) : a.slice(from, to), this.n); this.n += to - from; }
  }

  class GifWriter {
    constructor(w, h, pal, delayCs) {
      this.w = w; this.h = h; this.delay = delayCs;
      const o = this.o = new Bytes();
      o.str('GIF89a'); o.u16(w); o.u16(h);
      o.byte(0xf7); o.byte(0); o.byte(0);                       // global table, 8 bits
      for (let i = 0; i < 256; i++) { const c = pal[i] || [0, 0, 0]; o.byte(c[0]); o.byte(c[1]); o.byte(c[2]); }
      o.byte(0x21); o.byte(0xff); o.byte(11); o.str('NETSCAPE2.0'); o.byte(3); o.byte(1); o.u16(0); o.byte(0);  // loop forever
    }
    frame(idx) {
      const o = this.o;
      o.byte(0x21); o.byte(0xf9); o.byte(4); o.byte(0x04); o.u16(this.delay); o.byte(0); o.byte(0);
      o.byte(0x2c); o.u16(0); o.u16(0); o.u16(this.w); o.u16(this.h); o.byte(0);
      lzw(idx, 8, o);
    }
    end() { this.o.byte(0x3b); return this.o.buf.slice(0, this.o.n); }
  }

  // Variable-width LZW, as in the GIF89a spec (same scheme as ASCII///LAB).
  function lzw(px, minCode, o) {
    const clear = 1 << minCode, eoi = clear + 1;
    let size = minCode + 1, next = eoi + 1, dict = new Map();
    const out = new Bytes();
    let cur = 0, nb = 0;
    const emit = c => { cur |= c << nb; nb += size; while (nb >= 8) { out.byte(cur & 255); cur >>>= 8; nb -= 8; } };
    emit(clear);
    let prefix = px[0];
    for (let i = 1; i < px.length; i++) {
      const k = px[i], key = (prefix << 8) | k, hit = dict.get(key);
      if (hit !== undefined) { prefix = hit; continue; }
      emit(prefix);
      if (next === 4096) { emit(clear); dict = new Map(); size = minCode + 1; next = eoi + 1; }
      else { if (next >= (1 << size)) size++; dict.set(key, next++); }
      prefix = k;
    }
    emit(prefix); emit(eoi);
    if (nb > 0) out.byte(cur & 255);
    o.byte(minCode);
    for (let i = 0; i < out.n; i += 255) {
      const len = Math.min(255, out.n - i);
      o.byte(len); o.bytes(out.buf, i, i + len);
    }
    o.byte(0);
  }

  // ---- wiring ----
  toggle.addEventListener('click', () => open(panel.hidden));
  document.getElementById('loops').addEventListener('click', e => {
    if (!document.body.classList.contains('editing')) return;
    const fig = e.target.closest('figure');
    const cfg = fig && window.PIECES.find(p => p.id === fig.id);
    if (cfg) select(cfg);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) open(false); });
  if (location.hash === '#edit') open(true);

  window.CHROME.editor = { open, select, exportGIF, save };
})();
