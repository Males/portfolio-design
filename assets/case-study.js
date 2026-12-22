(function () {
  // A zoomed area is never shown more than twice its size on the page, or past the crop's own pixels.
  var MAX_ZOOM = 2, CROP_DENSITY = 2;
  var dlg = document.querySelector('dialog.cs-zoom');
  if (!dlg) return;
  var img = dlg.querySelector('.cs-zoom-img img');
  var group = null, cur = 0;

  function fit() {
    var area = group.areas[cur], pad = window.innerWidth < 900 ? 32 : 80;
    var onPage = group.frame.clientWidth * area.box[2] / 100;
    var w = Math.min(onPage * MAX_ZOOM, img.naturalWidth / CROP_DENSITY || onPage * MAX_ZOOM, window.innerWidth - 48 - pad);
    img.style.width = Math.round(w) + 'px';
    dlg.style.width = Math.min(Math.max(w + pad, 560), window.innerWidth - 48) + 'px';
  }
  function show(g, i) {
    group = g; cur = (i + g.areas.length) % g.areas.length;
    var a = g.areas[cur];
    img.onload = fit; img.src = a.img; img.alt = a.alt;
    if (img.complete) fit();
    dlg.querySelector('.cs-zoom-k').textContent = (cur + 1) + ' · ' + a.k;
    dlg.querySelector('.cs-zoom-title').textContent = a.title;
    dlg.querySelector('.cs-zoom-copy').innerHTML = a.body;
    dlg.querySelector('.cs-zoom-count').textContent = (cur + 1) + ' of ' + g.areas.length;
    if (!dlg.open) dlg.showModal();
  }
  dlg.querySelector('[data-prev]').onclick = function () { show(group, cur - 1); };
  dlg.querySelector('[data-next]').onclick = function () { show(group, cur + 1); };
  dlg.querySelector('[data-close]').onclick = function () { dlg.close(); };
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') show(group, cur + 1);
    if (e.key === 'ArrowLeft') show(group, cur - 1);
  });

  document.querySelectorAll('.cs-explore').forEach(function (el) {
    var g = { frame: el.querySelector('.cs-shot-frame'), areas: [] };
    el.querySelectorAll('.cs-areas > li').forEach(function (li, i) {
      var a = {
        k: li.dataset.k, img: li.dataset.img, alt: li.dataset.alt,
        box: li.dataset.box.split(',').map(Number),
        title: li.querySelector('.cs-area-title').textContent,
        body: li.querySelector('.cs-area-body').innerHTML
      };
      g.areas.push(a);
      var hs = document.createElement('button');
      hs.type = 'button'; hs.className = 'cs-hs' + (li.dataset.pin === 'end' ? ' is-pin-end' : '');
      hs.setAttribute('aria-label', (i + 1) + '. ' + a.title);
      hs.style.cssText = 'left:' + a.box[0] + '%;top:' + a.box[1] + '%;width:' + a.box[2] + '%;height:' + a.box[3] + '%';
      hs.innerHTML = '<span class="cs-n" aria-hidden="true">' + (i + 1) + '</span>';
      hs.onclick = function () { show(g, i); };
      g.frame.appendChild(hs);
      var btn = li.querySelector('button');
      btn.onclick = function () { show(g, i); };
      ['mouseenter', 'focus'].forEach(function (ev) { btn.addEventListener(ev, function () { hs.classList.add('is-on'); }); });
      ['mouseleave', 'blur'].forEach(function (ev) { btn.addEventListener(ev, function () { hs.classList.remove('is-on'); }); });
    });
  });
})();
