// CHROME BLEED renderer.
// One WebGL2 canvas per piece. Each motif is a greyscale pattern pat(uv);
// main() samples it along a direction, tinting every sample from a
// blue → cream → orange ramp, so colour only appears where edges split.
// All motion is driven by P (0..1 over one period) with whole-number
// multipliers, so every loop is seamless.

(() => {
  const HEAD = `#version 300 es
precision highp float;
uniform vec2 R;
uniform float P, uDisp, uDens, uWarp, uSize, uSeed;
out vec4 o;
#define TAU 6.28318530718
float h1(float n){ return fract(sin(n*127.1 + uSeed*17.13)*43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)) + uSeed*17.13)*43758.5453); }
float bars(float v){ // crisp stripes that fade to grey when too fine (moiré-safe)
  float k = clamp(fwidth(v)*2.5, .04, 1.);
  return smoothstep(-k, k, cos(TAU*v))*(1. - .6*smoothstep(.3, 1., k));  // too fine → dim, not a grey fill
}
`;

  const MOTIFS = {
    // Horizontal smeared dashes in rows, each row drifting at its own speed.
    dashes: `
float pat(vec2 uv){
  float y = uv.y*uDens; float r = floor(y); float fy = fract(y);
  if (h1(r+13.) < .22) return 0.;
  float sp = floor(h1(r)*5.) - 2.;               // whole number → seamless
  float fr = 2. + h1(r+7.)*7.;
  float x = uv.x + uWarp*.035*sin(TAU*(P + uv.y*.8));
  x += step(.82, h1(r+3.))*uWarp*.08*sin(TAU*P*2. + r);  // tracking tear
  float f = fract(x*fr + sp*P + h1(r+11.));
  float duty = .08 + .22*h1(r+5.);
  float dash = smoothstep(0., .015, f)*(1. - smoothstep(duty*.6, duty+.12, f));
  float th = .12 + .22*h1(r+9.);
  float band = 1. - smoothstep(th, th+.07, abs(fy-.5));
  return dash*band;
}
float crisp(vec2 uv){ return 0.; }
vec2 dir(vec2 uv){ return vec2(1., 0.); }
`,
    // Columns of short horizontal rungs (a ladder per column) that slide,
    // break and throw sparks — the Macro reference.
    columns: `
float pat(vec2 uv){
  float cw = .5625/uDens;
  float c = floor(uv.x/cw); float fx = fract(uv.x/cw);
  float n = floor(h1(c)*3.) - 1.;
  float K = floor(4. + h1(c+1.)*7.);
  float yy = uv.y + n*P;
  float sg = mod(floor(yy*K), K); float sy = fract(yy*K);
  float sp = step(.8, h2(vec2(c+40., sg)));
  float spark = sp*(1. - smoothstep(.1, .2, abs(fx-.5)))*smoothstep(0., .1, sy)*(1. - smoothstep(.3, .45, sy));
  return spark;
}
float crisp(vec2 uv){
  float cw = .5625/uDens;
  float c = floor(uv.x/cw); float fx = fract(uv.x/cw);
  float n = floor(h1(c)*3.) - 1.;
  float K = floor(4. + h1(c+1.)*7.);
  float yy = uv.y + n*P;
  float sg = mod(floor(yy*K), K);
  float F = 70. + floor(h1(c+6.)*3.)*25.;
  float slant = uWarp*(h1(c+8.) - .5)*.25*step(.6, h1(c+9.));
  float rung = smoothstep(.55, .9, bars((yy + (fx - .5)*cw*slant*4.)*F + step(.55, h2(vec2(c, sg)))*.5));
  float on = step(.18, h2(vec2(c+20., sg)));
  float inner = smoothstep(.04, .1, fx)*smoothstep(.04, .1, 1.-fx);
  return rung*on*inner*.9;
}
vec2 dir(vec2 uv){ return vec2(0., 1.); }
`,
    // Falling dot grid that stretches into drips and flames at the edges.
    drips: `
float pat(vec2 uv){
  float rows = floor(uDens/.5625 + .5); float s = 1./rows;
  float c = floor(uv.x/s);
  float k = 1. + floor(h1(c)*2.);
  float yy = uv.y + k*P;
  vec2 cell = vec2(c, mod(floor(yy/s), rows));
  vec2 p = vec2(fract(uv.x/s), fract(yy/s)) - .5;
  float on = step(.52, h2(cell));
  float edge = smoothstep(.2, .5, abs(uv.y));
  vec2 hs = vec2(.16, .2 + .7*edge);
  float d = length(max(abs(p) - hs*.5, 0.));
  float dt = on*(1. - smoothstep(.1, .17, d));
  float fx = abs(fract(uv.x/s) - .5);
  float len = .05 + .12*h1(c+9.)*(.55 + .45*sin(TAU*(P*2. + h1(c+5.))));
  float fl = (1. - smoothstep(.14, .3, fx))*smoothstep(.5-len, .5-len*.2, abs(uv.y));
  return max(dt, fl*(.6 + .4*uWarp));
}
float crisp(vec2 uv){ return 0.; }
vec2 dir(vec2 uv){ return vec2(.12, 1.); }
`,
    // Ray fields converging on the centre in an X, torn into columns (crisp
    // white lines), with sparks that smear along the rays.
    hourglass: `
float lines(vec2 uv){
  float c = floor((uv.x + 1.)*uDens);
  float n = floor(h1(c)*3.) - 1.;
  float y = uv.y + step(.65, h1(c+4.))*uWarp*.05*sin(TAU*(P + h1(c+2.)));
  float x = uv.x;
  float w = uWarp*.12*sin(TAU*(P + length(uv)*1.6));
  float v = abs(x) > abs(y)*.56
    ? (y + w*abs(x))/(abs(x) + .03)*9.
    : (x + w*abs(y))/(abs(y) + .03)*6.;
  return bars(v + n*P*2. + (n == 0. ? P : 0.));
}
float pat(vec2 uv){
  vec2 g = vec2(uv.x*22., mod(uv.y*36. + 36.*P*(uv.x > 0. ? 1. : -1.), 36.));
  vec2 id = floor(g); vec2 f = fract(g) - .5;
  float on = step(.8, h2(id))*smoothstep(.05, .2, length(uv));
  return on*(1. - smoothstep(.12, .22, max(abs(f.x), abs(f.y)*.6)));
}
float crisp(vec2 uv){ return smoothstep(.5, .85, lines(uv))*.88; }
vec2 dir(vec2 uv){ return normalize(uv + vec2(0., 1e-3)); }
`,
    // Wedges inside a circle, swirled, with rays leaking out as a halo.
    fan: `
float blade(float u){ float f = fract(u); return smoothstep(0., .02, f)*(1. - smoothstep(.38, .46, f)); }
float pat(vec2 uv){
  float r = length(uv); float a = atan(uv.y, uv.x)/TAU;
  float R0 = uSize; float N = floor(uDens);
  float rr = min(r, R0)/R0;
  float sw = uWarp*rr*(.3 + .2*sin(TAU*P));
  float u = a*N + sw*N*.12 + P*N;   // one full turn per loop keeps each wedge's identity
  float b = blade(u)*(.55 + .45*h1(mod(floor(u), N)));
  float rid = .72 + .28*smoothstep(-.15, .15, sin(TAU*(rr*6. - P + h1(mod(floor(u), N)))));
  float inside = 1. - smoothstep(R0 - .004, R0 + .004, r);
  float pinch = smoothstep(0., R0*.3, r);
  float core = b*mix(1., rid, step(.01, uWarp))*inside*pinch;
  float halo = b*exp(-(r - R0)/(R0*.55))*.55*(1. - inside);
  float rim = exp(-abs(r - R0)*60.)*.35;
  return core + halo + rim;
}
float crisp(vec2 uv){ return 0.; }
vec2 dir(vec2 uv){ float r = max(length(uv), 1e-3); return vec2(-uv.y, uv.x)/r*min(1., r/uSize); }
`,
  };

  // Colour model (measured from the references): each smeared shape is a
  // full spectral gradient, navy → electric blue → cyan → mint → lime →
  // yellow → orange → red → dark brown. We smear the pattern along dir(),
  // take the coverage (how much signal) and the centroid (where along the
  // smear the signal sits) and look the centroid up in the ramp.
  const MAIN = `
uniform vec3 uRamp[10];
uniform float uWhite;
vec3 ramp(float x){
  float t = clamp(x, 0., 1.)*9.; int i = int(min(floor(t), 8.));
  vec3 a = uRamp[0], b = uRamp[1];
  for (int k = 0; k < 9; k++) if (k == i) { a = uRamp[k]; b = uRamp[k+1]; }
  return mix(a, b, t - float(i));
}
void main(){
  vec2 uv = (gl_FragCoord.xy - .5*R)/R.y;
  vec2 d = dir(uv)*uDisp;
  const int N = 16;
  float cov = 0., cen = 0., gcov = 0., gcen = 0.;
  for (int i = 0; i < N; i++){
    float f = float(i)/float(N-1);
    float w = pat(uv + d*(f - .5));
    float g = pat(uv + d*(f - .5)*3.);
    cov += w; cen += w*f; gcov += g; gcen += g*f;
  }
  float c = cen/max(cov, 1e-4);
  float gc = gcen/max(gcov, 1e-4);
  cov /= float(N); gcov /= float(N);
  // Any signal at all lights the shape at full saturation; the colour runs
  // the whole ramp across it. Signal centred in the smear (dense stripes,
  // solid bodies) burns towards white instead of mint.
  float lit = smoothstep(0., .2, cov)*(.8 + .2*cov);
  float mid = 1. - abs(c - .5)*2.;
  vec3 col = ramp(c)*lit;
  col = mix(col, vec3(1., .98, .94)*lit, uWhite*mid*mid);
  col += ramp(gc)*gcov*.3;
  col = max(col, vec3(crisp(uv)));
  o = vec4(clamp(col, 0., 1.), 1.);
}
`;

  const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  // A renderer owns one WebGL2 context and compiles each motif once, on
  // first use, so switching motifs live is instant afterwards.
  function createRenderer(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
    if (!gl) return null;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const vert = compile(gl, gl.VERTEX_SHADER, VERT);
    const programs = {};

    function program(motif) {
      if (programs[motif]) return programs[motif];
      const prog = gl.createProgram();
      gl.attachShader(prog, vert);
      gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, HEAD + MOTIFS[motif] + MAIN));
      gl.bindAttribLocation(prog, 0, 'p');
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      const U = {};
      for (const n of ['R', 'P', 'uDisp', 'uDens', 'uWarp', 'uSize', 'uSeed', 'uWhite']) U[n] = gl.getUniformLocation(prog, n);
      U.uRamp = gl.getUniformLocation(prog, 'uRamp[0]');
      return (programs[motif] = { prog, U });
    }

    function render(cfg, seconds) {
      const w = canvas.width, h = canvas.height;
      if (!w || !h) return;
      const { prog, U } = program(cfg.motif);
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.viewport(0, 0, w, h);
      gl.uniform2f(U.R, w, h);
      gl.uniform1f(U.P, ((seconds / cfg.period) % 1 + 1) % 1);
      gl.uniform1f(U.uDisp, cfg.disp);
      gl.uniform1f(U.uDens, cfg.dens);
      gl.uniform1f(U.uWarp, cfg.warp);
      gl.uniform1f(U.uSize, cfg.size);
      gl.uniform1f(U.uSeed, cfg.seed);
      gl.uniform1f(U.uWhite, cfg.white ?? 0);
      gl.uniform3fv(U.uRamp, rampFloats(stopsOf(cfg), cfg.flip));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    return { gl, canvas, render };
  }

  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const rampCache = new Map();
  function rampFloats(stops, flip) {
    const key = stops.join() + flip;
    if (!rampCache.has(key)) {
      const list = flip ? [...stops].reverse() : stops;
      rampCache.set(key, new Float32Array(list.flatMap(hex)));
    }
    return rampCache.get(key);
  }
  // A piece's own colours (edited stop by stop) win over its named palette.
  const stopsOf = cfg => cfg.colors || window.PALETTES[cfg.palette] || window.PALETTES.bleed;

  // ---- Page: one figure + canvas + renderer per piece, grouped in rows ----
  const host = document.getElementById('loops');
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const pieces = [];   // { cfg, fig, canvas, r, visible }

  const resizer = new ResizeObserver(entries => {
    for (const e of entries) {
      const c = e.target;
      c.width = Math.round(c.clientWidth * dpr);
      c.height = Math.round(c.clientHeight * dpr);
    }
  });
  const watcher = new IntersectionObserver(entries => {
    for (const e of entries) {
      const p = pieces.find(q => q.canvas === e.target);
      if (p) p.visible = e.isIntersecting;
    }
  });

  function makePiece(cfg) {
    const fig = document.createElement('figure');
    fig.id = cfg.id;
    const canvas = document.createElement('canvas');
    const cap = document.createElement('figcaption');
    fig.append(canvas, cap);
    const r = createRenderer(canvas);
    if (!r) fig.classList.add('nogl');
    const p = { cfg, fig, canvas, cap, r, visible: true };
    resizer.observe(canvas);
    watcher.observe(canvas);
    return p;
  }

  // (Re)build rows from PIECES. Figures are kept, only moved, so contexts
  // and compiled programs survive edits to aspect or row.
  function layout() {
    const rows = new Map();
    for (const cfg of window.PIECES) {
      let p = pieces.find(q => q.cfg.id === cfg.id);
      if (!p) { p = makePiece(cfg); pieces.push(p); }
      p.cfg = cfg;
      p.canvas.style.aspectRatio = `${cfg.aspect[0]} / ${cfg.aspect[1]}`;
      p.cap.textContent = cfg.title;
      if (!rows.has(cfg.row)) rows.set(cfg.row, []);
      rows.get(cfg.row).push(p.fig);
    }
    host.replaceChildren(...[...rows.keys()].sort((a, b) => a - b).map(k => {
      const row = document.createElement('div');
      row.className = 'row';
      row.append(...rows.get(k));
      return row;
    }));
  }
  layout();

  const t0 = performance.now();
  const clock = () => (performance.now() - t0) / 1000;
  function frame() {
    const s = clock();
    for (const p of pieces) if (p.visible && p.r) p.r.render(p.cfg, s);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.CHROME = { pieces, layout, createRenderer, clock, stopsOf, MOTIFS };
})();
