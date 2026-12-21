/* Hero glyph field and decoding full stops.

   Field: a grid of small Onest glyphs on a canvas behind the hero copy. The
   glyphs get denser near the cursor, from a dot up to a solid square, and a
   slow diagonal wave runs through them. A click sends a ripple. With no
   cursor (phones) a slow ghost wanders through the grid instead, scrolling
   pushes the wave along, and a tap sends a ripple. The field fades to a
   quarter of its strength behind the intro copy so the text stays readable.

   Stops: any .stop.g decodes from random glyphs down to the full stop. The
   hero's runs on load, on hovering or tapping the name, and now and then on
   its own; the others run when they scroll into view. The real full stop
   keeps its place and the glyphs are drawn over it, so nothing moves.

   With reduced motion the field is drawn once and the stops stay still. */
(() => {
  const hero = document.querySelector('.hero');
  const cv = hero && hero.querySelector('.hero-field');
  if (!hero || !cv) return;

  const ctx = cv.getContext('2d');
  const intro = hero.querySelector('.hero-intro');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(hover: none)').matches;
  const GLYPHS = ['\u00b7', ':', '+', '\u00d7', '*', '#', 'BLOCK'];

  let W = 0, H = 0, dpr = 1, gap = 28, cols = 0, rows = 0, rgb = '242,242,238';
  const size = () => {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = hero.offsetWidth; H = hero.offsetHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    gap = W < 600 ? 22 : 28;
    cols = Math.ceil(W / gap); rows = Math.ceil(H / gap);
    rgb = (getComputedStyle(hero).color.match(/\d+/g) || [242, 242, 238]).slice(0, 3).join(',');
    if (reduce) draw(performance.now());
  };

  /* input */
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
    if (reduce || e.target.closest('a')) return;
    const [x, y] = local(e);
    ripples.push({ x, y, t: performance.now() });
    if (ripples.length > 4) ripples.shift();
  });

  let sc = 0, last = performance.now(), visible = true, looping = false;
  const kick = () => { if (looping || reduce) return; looping = true; last = performance.now(); requestAnimationFrame(draw); };
  const t0 = last;

  function draw(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const t = now - t0, ease = k => 1 - Math.exp(-k * dt);
    sc += (Math.min(1.5, scrollY / Math.max(1, H)) - sc) * ease(6);

    let tx = p.x, ty = p.y, on = p.in;
    if (touch) { tx = W * (.55 + .32 * Math.sin(t * .00021)); ty = H * (.5 + .3 * Math.sin(t * .00029 + 2)); on = !reduce; }
    p.sx += (tx - p.sx) * ease(touch ? 3 : 9);
    p.sy += (ty - p.sy) * ease(touch ? 3 : 9);
    p.str += ((on ? (touch ? .75 : 1) : 0) - p.str) * ease(4);
    for (let i = ripples.length - 1; i >= 0; i--) if (now - ripples[i].t > 1800) ripples.splice(i, 1);

    /* quiet zone behind the intro copy */
    const hr = hero.getBoundingClientRect(), ir = intro.getBoundingClientRect();
    const qx0 = ir.left - hr.left - 16, qy0 = ir.top - hr.top - 16, qx1 = ir.right - hr.left + 16, qy1 = ir.bottom - hr.top + 16;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.font = `600 ${W < 600 ? 12 : 13}px "Onest", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const R = 170, phase = (reduce ? 0 : t * .0009) + sc * 7;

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
      ctx.fillStyle = `rgba(${rgb},${(Math.min(1, .18 + f * .5 + rp * .4) * m).toFixed(3)})`;
      const g = GLYPHS[Math.floor(v * GLYPHS.length)];
      if (g === 'BLOCK') ctx.fillRect(x - 4, y - 6, 8, 12); else ctx.fillText(g, x, y);
    }

    if (!reduce && visible) requestAnimationFrame(draw); else looping = false;
  }

  new ResizeObserver(size).observe(hero);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', size);
  new MutationObserver(size).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (!reduce) {
    /* only animate while the hero is on screen */
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) kick();
    }).observe(hero);
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(kick);
  }

  /* decoding stops */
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
