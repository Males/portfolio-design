/* Hero glyph field and decoding full stops.

   Field: a grid of small Onest glyphs behind the hero copy. The glyphs get
   denser near the cursor, from a dot up to a solid square, and a slow
   diagonal wave runs through them. A click sends a ripple. With no cursor
   (phones) a slow ghost wanders through the grid instead, scrolling pushes
   the wave along, and a tap sends a ripple. The field fades to a quarter of
   its strength behind the intro copy so the text stays readable.

   Drawing: the glyphs are rendered once into a small texture, and each frame
   is one WebGL draw call. Browsers that wrap canvas methods for privacy
   (DuckDuckGo, for one) slow down sharply with thousands of 2D canvas calls a
   frame, which starved the page. If WebGL is missing, or the page still runs
   under about 25 frames a second, the field freezes on a still frame.

   Stops: any .stop.g decodes from random glyphs down to the full stop. The
   hero's runs on load, on hovering or tapping the name, and now and then on
   its own; the others run when they scroll into view. The real full stop
   keeps its place and the glyphs are drawn over it, so nothing moves.

   With reduced motion the field is drawn once and the stops stay still. */
(() => {
  const hero = document.querySelector('.hero');
  const cv = hero && hero.querySelector('.hero-field');
  if (!hero || !cv) return;

  const intro = hero.querySelector('.hero-intro');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(hover: none)').matches;
  const GLYPHS = ['\u00b7', ':', '+', '\u00d7', '*', '#', 'BLOCK'];
  const N = GLYPHS.length, BW = 14, BH = 20; /* glyph box, CSS px */

  /* ── WebGL setup ── */
  const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  let prog = null, buf, tex, uRes, uRgb, glyphsReady = false;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  if (gl) {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER,
      'attribute vec2 p;attribute vec2 uv;attribute float a;uniform vec2 res;varying vec2 v;varying float al;' +
      'void main(){v=uv;al=a;vec2 c=p/res*2.0-1.0;gl_Position=vec4(c.x,-c.y,0.0,1.0);}'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER,
      'precision mediump float;uniform sampler2D t;uniform vec3 rgb;varying vec2 v;varying float al;' +
      'void main(){float m=texture2D(t,v).a*al;gl_FragColor=vec4(rgb*m,m);}'));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) prog = null;
  }
  const ok = () => !!(gl && prog && !gl.isContextLost());
  if (ok()) {
    gl.useProgram(prog);
    buf = gl.createBuffer(); tex = gl.createTexture();
    uRes = gl.getUniformLocation(prog, 'res'); uRgb = gl.getUniformLocation(prog, 'rgb');
    const aPos = gl.getAttribLocation(prog, 'p'), aUv = gl.getAttribLocation(prog, 'uv'), aA = gl.getAttribLocation(prog, 'a');
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(aUv); gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 20, 8);
    gl.enableVertexAttribArray(aA); gl.vertexAttribPointer(aA, 1, gl.FLOAT, false, 20, 16);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  /* glyph texture: one row of N glyph boxes, drawn once */
  let atlasDpr = 0;
  const buildAtlas = () => {
    if (!ok()) return;
    atlasDpr = Math.min(2, devicePixelRatio || 1);
    const a = document.createElement('canvas'), w = BW * atlasDpr, h = BH * atlasDpr;
    a.width = w * N; a.height = h;
    const c = a.getContext('2d');
    c.scale(atlasDpr, atlasDpr);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `600 ${innerWidth < 600 ? 12 : 13}px "Onest", sans-serif`;
    GLYPHS.forEach((g, i) => {
      const x = i * BW + BW / 2, y = BH / 2;
      if (g === 'BLOCK') c.fillRect(x - 4, y - 6, 8, 12); else c.fillText(g, x, y);
    });
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, a);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    glyphsReady = true;
  };

  /* ── layout ── */
  let W = 0, H = 0, gap = 28, cols = 0, rows = 0, rgb = [.95, .95, .93], verts = new Float32Array(0);
  let qx0 = 0, qy0 = 0, qx1 = 0, qy1 = 0;
  const size = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    W = hero.offsetWidth; H = hero.offsetHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    gap = W < 600 ? 22 : 28;
    cols = Math.ceil(W / gap); rows = Math.ceil(H / gap);
    verts = new Float32Array(cols * rows * 30);
    rgb = (getComputedStyle(hero).color.match(/\d+/g) || [242, 242, 238]).slice(0, 3).map(n => n / 255);
    const hr = hero.getBoundingClientRect(), ir = intro.getBoundingClientRect();
    qx0 = ir.left - hr.left - 16; qy0 = ir.top - hr.top - 16; qx1 = ir.right - hr.left + 16; qy1 = ir.bottom - hr.top + 16;
    if (atlasDpr && atlasDpr !== dpr) buildAtlas();
    if (!looping) draw(performance.now(), true);
  };

  /* ── input ── */
  const p = { x: -1e4, y: -1e4, sx: -1e4, sy: -1e4, in: false, str: 0 };
  const local = e => { const r = hero.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  hero.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    [p.x, p.y] = local(e);
    if (!p.in) { p.sx = p.x; p.sy = p.y; }
    p.in = true;
  });
  hero.addEventListener('pointerleave', () => { p.in = false; });
  const ripples = [];
  hero.addEventListener('pointerdown', e => {
    if (still || e.target.closest('a')) return;
    const [x, y] = local(e);
    ripples.push({ x, y, t: performance.now() });
    if (ripples.length > 4) ripples.shift();
  });

  /* ── frame ── */
  let sc = 0, last = performance.now(), visible = true, looping = false, still = reduce, slow = 0, frames = 0;
  const gaps = [];
  const t0 = last;

  function draw(now, once) {
    if (!ok() || !glyphsReady || !W) { looping = false; return; }
    const begin = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const t = now - t0, ease = k => 1 - Math.exp(-k * dt);
    sc += (Math.min(1.5, scrollY / Math.max(1, H)) - sc) * ease(6);

    let tx = p.x, ty = p.y, on = p.in;
    if (touch) { tx = W * (.55 + .32 * Math.sin(t * .00021)); ty = H * (.5 + .3 * Math.sin(t * .00029 + 2)); on = !still; }
    p.sx += (tx - p.sx) * ease(touch ? 3 : 9);
    p.sy += (ty - p.sy) * ease(touch ? 3 : 9);
    p.str += ((on ? (touch ? .75 : 1) : 0) - p.str) * ease(4);
    for (let i = ripples.length - 1; i >= 0; i--) if (now - ripples[i].t > 1800) ripples.splice(i, 1);

    const R = 170, phase = (still ? 0 : t * .0009) + sc * 7, gw = 1 / N;
    let o = 0;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = i * gap + gap / 2, y = j * gap + gap / 2;
      const d = Math.hypot(x - p.sx, y - p.sy);
      let f = Math.max(0, 1 - d / R); f = f * f * (3 - 2 * f) * p.str;
      const wave = Math.sin(phase - (x * .6 + y) * .012);
      let rp = 0;
      for (const r of ripples) {
        const age = now - r.t, rd = Math.hypot(x - r.x, y - r.y);
        rp += Math.max(0, 1 - Math.abs(rd - age * .55) / 50) * (1 - age / 1800);
      }
      rp = Math.min(1, rp);
      const ox = Math.max(qx0 - x, 0, x - qx1), oy = Math.max(qy0 - y, 0, y - qy1);
      const m = .25 + .75 * Math.min(1, Math.hypot(ox, oy) / 80);
      const v = Math.max(0, Math.min(.999, .08 + wave * .06 + f * .95 + rp * .7));
      const a = Math.min(1, .18 + f * .5 + rp * .4) * m;
      const u0 = Math.floor(v * N) * gw, u1 = u0 + gw;
      const x0 = x - BW / 2, y0 = y - BH / 2, x1 = x0 + BW, y1 = y0 + BH;
      /* two triangles, each vertex: x, y, u, v, alpha */
      verts[o++] = x0; verts[o++] = y0; verts[o++] = u0; verts[o++] = 0; verts[o++] = a;
      verts[o++] = x1; verts[o++] = y0; verts[o++] = u1; verts[o++] = 0; verts[o++] = a;
      verts[o++] = x0; verts[o++] = y1; verts[o++] = u0; verts[o++] = 1; verts[o++] = a;
      verts[o++] = x0; verts[o++] = y1; verts[o++] = u0; verts[o++] = 1; verts[o++] = a;
      verts[o++] = x1; verts[o++] = y0; verts[o++] = u1; verts[o++] = 0; verts[o++] = a;
      verts[o++] = x1; verts[o++] = y1; verts[o++] = u1; verts[o++] = 1; verts[o++] = a;
    }

    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uRes, W, H); gl.uniform3f(uRgb, rgb[0], rgb[1], rgb[2]);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, o / 5);

    if (once) return;
    /* safety: freeze on the current frame if our own work is heavy, or if the
       page as a whole drops under about 25 frames a second for any reason
       (a privacy shield, no GPU, a slow machine) */
    frames++;
    if (performance.now() - begin > 10) slow++;
    if (frames > 1) gaps.push(dt * 1000);
    if (frames >= 30 && slow / frames > .5) still = true;
    if (gaps.length >= 45) {
      const med = gaps.slice().sort((a, b) => a - b)[22];
      if (med > 40) still = true;
      gaps.length = 0;
    }
    if (!still && visible) requestAnimationFrame(draw); else looping = false;
  }
  const kick = () => {
    if (looping || !ok() || !glyphsReady) return;
    if (still) { draw(performance.now(), true); return; }
    looping = true; last = performance.now(); requestAnimationFrame(draw);
  };

  if (ok()) {
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); looping = false; });
    /* start once the page has loaded and painted its text */
    const begin = () => {
      buildAtlas(); size();
      new ResizeObserver(size).observe(hero);
      matchMedia('(prefers-color-scheme: dark)').addEventListener('change', size);
      new MutationObserver(size).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }).observe(hero);
      kick();
    };
    const fontsIn = document.fonts ? document.fonts.ready : Promise.resolve();
    const afterLoad = () => fontsIn.then(() => requestAnimationFrame(() => requestAnimationFrame(begin)));
    if (document.readyState === 'complete') afterLoad(); else addEventListener('load', afterLoad, { once: true });
  }

  /* ── decoding stops ── */
  const RAMP = ['#', '*', '\u00d7', '+', ':', '\u00b7'];
  const POOL = GLYPHS.slice(0, -1);
  const decode = el => {
    if (reduce || el.dataset.busy) return;
    el.dataset.busy = '1';
    const seq = [];
    for (let i = 0; i < 5; i++) seq.push(POOL[Math.floor(Math.random() * POOL.length)]);
    seq.push(...RAMP);
    let k = 0;
    el.classList.add('dec');
    const tick = () => {
      if (k < seq.length) { el.dataset.g = seq[k++]; setTimeout(tick, k <= 5 ? 45 : 70); }
      else { el.classList.remove('dec'); el.dataset.g = ''; setTimeout(() => delete el.dataset.busy, 900); }
    };
    tick();
  };

  const name = hero.querySelector('.hero-name'), heroStop = name && name.querySelector('.stop.g');
  if (heroStop) {
    name.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') decode(heroStop); });
    name.addEventListener('click', () => decode(heroStop));
    setTimeout(() => decode(heroStop), 700);
    setInterval(() => { if (!document.hidden && scrollY < innerHeight) decode(heroStop); }, 12000);
  }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) decode(e.target); }), { threshold: 1 });
  document.querySelectorAll('.stop.g').forEach(el => { if (el !== heroStop) io.observe(el); });
})();
