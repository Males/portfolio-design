// Live 3D stage over the product screen. The still screenshot shows until the model has loaded,
// then swaps to a plate of the same screen without the shoe, with the live stage on top.
// Positions are in the screen's own 1440px layout and the whole layer is scaled to fit.
(function () {
  var root = document.querySelector('.p3d');
  if (!root) return;

  var SCREEN_W = 1440;
  var STAGE = { x: 0, y: 72, w: 960, h: 720 };
  var TOOLS = { x: 32, y: 772 };
  var BOX = { x: 0.07, y: 0.02, s: 0.86 };
  var PAD = 32, LABEL_L = 172, LABEL_R = 152;
  var RED = 'hue-rotate(160deg) saturate(1.3)';

  var views = {
    main: { label: 'Side', orbit: '30deg 78deg 105%' },
    rear: { label: 'Back', orbit: '150deg 72deg 105%' },
    top: { label: 'Top', orbit: '60deg 40deg 105%' }
  };
  var callouts = [
    { id: 'closure', point: 'closure', attr: 'Closure', value: 'Lace up', kind: 'enriched', side: 'l', slot: 0.2 },
    { id: 'pattern', point: 'stripes', attr: 'Pattern', value: 'Side stripe', kind: 'available', side: 'l', slot: 0.5 },
    { id: 'sole_type', point: 'foam', attr: 'Sole type', value: 'Cushioned', kind: 'enriched', side: 'l', slot: 0.8 },
    { id: 'lace_colour', point: 'laces', attr: 'Lace colour', value: 'Black', kind: 'enriched', side: 'r', slot: 0.2 },
    { id: 'upper', point: 'upper', attr: 'Upper material', value: 'Knit mesh', kind: 'enriched', side: 'r', slot: 0.42 },
    { id: 'toe', point: 'toe', attr: 'Toe shape', value: 'Round', kind: 'available', side: 'r', slot: 0.64 },
    { id: 'sole_colour', point: 'sole', attr: 'Sole colour', value: 'White', kind: 'enriched', side: 'r', slot: 0.86 }
  ];
  var hotspots = {
    upper: ['0.1031m 0.0488m 0.0248m', '0.181 0.850 0.496'],
    closure: ['0.0070m 0.0947m 0.0142m', '0.706 0.666 0.243'],
    laces: ['0.0411m 0.0730m 0.0043m', '0.612 0.779 0.135'],
    foam: ['-0.0819m 0.0120m 0.0379m', '0.020 0.040 0.999'],
    sole: ['0.0936m 0.0164m 0.0497m', '0.215 0.374 0.902'],
    stripes: ['-0.0116m 0.0542m 0.0429m', '0.021 0.358 0.934'],
    toe: ['0.1427m 0.0445m 0.0075m', '0.687 0.666 0.291']
  };

  var still = root.querySelector('.p3d-still');
  var live = document.createElement('div');
  live.className = 'p3d-live';
  live.style.width = SCREEN_W + 'px';
  live.innerHTML =
    '<div class="p3d-box" style="left:' + STAGE.x + 'px;top:' + STAGE.y + 'px;width:' + STAGE.w + 'px;height:' + STAGE.h + 'px">' +
      '<svg class="p3d-leaders" width="' + STAGE.w + '" height="' + STAGE.h + '" viewBox="0 0 ' + STAGE.w + ' ' + STAGE.h + '" aria-hidden="true"></svg>' +
    '</div>' +
    '<div class="p3d-tools" style="left:' + TOOLS.x + 'px;top:' + TOOLS.y + 'px">' +
      '<div class="p3d-seg" role="group" aria-label="View"></div>' +
      '<span class="p3d-hint"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.5-3.5M13 2.5V5h-2.5"/></svg>Drag to turn</span>' +
    '</div>';
  root.appendChild(live);

  var box = live.querySelector('.p3d-box');
  var svg = live.querySelector('.p3d-leaders');
  var mv = document.createElement('model-viewer');
  mv.className = 'p3d-model';
  mv.setAttribute('src', root.dataset.model);
  mv.setAttribute('alt', 'Aero Knit Runner in signal red. Drag to turn it.');
  mv.setAttribute('variant-name', 'midnight');
  mv.setAttribute('camera-orbit', views.main.orbit);
  mv.setAttribute('field-of-view', '24deg');
  mv.setAttribute('environment-image', 'neutral');
  mv.setAttribute('interaction-prompt', 'none');
  mv.setAttribute('camera-controls', '');
  mv.setAttribute('disable-zoom', '');
  mv.setAttribute('disable-pan', '');
  mv.setAttribute('shadow-intensity', '0');
  mv.style.filter = RED;
  Object.keys(hotspots).forEach(function (k) {
    var s = document.createElement('span');
    s.slot = 'hotspot-' + k;
    s.dataset.position = hotspots[k][0];
    s.dataset.normal = hotspots[k][1];
    mv.appendChild(s);
  });
  box.insertBefore(mv, svg);

  var active = null;
  var els = callouts.map(function (c) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'p3d-callout p3d-callout--' + c.side + ' p3d-callout--' + c.kind;
    b.style.top = c.slot * STAGE.h + 'px';
    b.style.width = (c.side === 'l' ? LABEL_L : LABEL_R) + 'px';
    b.style[c.side === 'l' ? 'left' : 'right'] = PAD + 'px';
    b.innerHTML = '<small>' + c.attr + '</small><b>' + c.value + '</b>' + (c.kind === 'available' ? '<em>Not enriched yet</em>' : '');
    var on = function () { active = c.id; draw(); }, off = function () { active = null; draw(); };
    b.addEventListener('mouseenter', on); b.addEventListener('focus', on);
    b.addEventListener('mouseleave', off); b.addEventListener('blur', off);
    box.appendChild(b);
    return b;
  });

  var seg = live.querySelector('.p3d-seg');
  Object.keys(views).forEach(function (id) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = views[id].label;
    b.setAttribute('aria-pressed', id === 'main');
    b.addEventListener('click', function () {
      mv.cameraOrbit = views[id].orbit;
      seg.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
    });
    seg.appendChild(b);
  });

  var pts = {};
  function draw() {
    var html = '';
    callouts.forEach(function (c, i) {
      var p = pts[c.point], el = els[i];
      if (!p) { el.hidden = true; return; }
      el.hidden = false;
      var state = (active === c.id ? ' is-active' : active ? ' is-dim' : '') + (p.facing ? '' : ' is-away');
      el.className = 'p3d-callout p3d-callout--' + c.side + ' p3d-callout--' + c.kind + state;
      var px = (BOX.x + p.x * BOX.s) * STAGE.w, py = (BOX.y + p.y * BOX.s) * STAGE.h;
      var ly = c.slot * STAGE.h;
      var lx = c.side === 'l' ? PAD + LABEL_L + 10 : STAGE.w - PAD - LABEL_R - 10;
      var ex = c.side === 'l' ? Math.min(px - 12, lx + 34) : Math.max(px + 12, lx - 34);
      html += '<g class="p3d-leader p3d-leader--' + c.kind + state + '"><path d="M' + px + ',' + py + ' L' + ex + ',' + ly + ' L' + lx + ',' + ly + '"/>' +
        '<circle class="ring" cx="' + px + '" cy="' + py + '" r="9"/><circle class="dot" cx="' + px + '" cy="' + py + '" r="3.5"/></g>';
    });
    svg.innerHTML = html;
  }

  var raf = 0;
  function update() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(function () {
      if (!mv.loaded || !mv.queryHotspot) return;
      var w = mv.clientWidth, h = mv.clientHeight;
      Object.keys(hotspots).forEach(function (k) {
        var q = mv.queryHotspot('hotspot-' + k);
        if (q) pts[k] = { x: q.canvasPosition.x / w, y: q.canvasPosition.y / h, facing: q.facingCamera };
      });
      draw();
    });
  }
  mv.addEventListener('camera-change', function (e) {
    if (e.detail && e.detail.source === 'user-interaction') seg.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', false); });
    update();
  });

  function fit() { live.style.transform = 'scale(' + root.clientWidth / SCREEN_W + ')'; }
  new ResizeObserver(fit).observe(root);
  fit();

  var plate = new Image();
  plate.src = root.dataset.plate;
  mv.addEventListener('load', function () {
    update();
    var reveal = function () {
      still.src = plate.src;
      requestAnimationFrame(function () { root.classList.add('is-live'); update(); });
    };
    plate.complete ? reveal() : plate.addEventListener('load', reveal);
  });

  import(new URL(root.dataset.viewer, document.baseURI).href);
})();
