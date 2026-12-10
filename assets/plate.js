(function () {
  // Fit or bleed. A plate bleeds when its image is taller than the space the plate gives it.
  function classify(fig) {
    var stage = fig.querySelector('.plate-stage');
    var img = stage && stage.querySelector('img');
    if (!img || !img.naturalWidth) return;
    var cs = getComputedStyle(stage);
    var w = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var h = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    var fixed = cs.aspectRatio && cs.aspectRatio !== 'auto';
    var tall = fixed && img.naturalHeight / img.naturalWidth > h / w;
    fig.classList.toggle('is-bleed', !!tall);
    fig.classList.toggle('is-fit', !tall);
  }
  // A row of plates takes the lower median shape of its images, so most fit whole and only taller outliers bleed.
  function sizeRow(row) {
    if (row.dataset.ar === 'fixed') return;
    var imgs = [].slice.call(row.querySelectorAll('.plate:not(.is-full) img'));
    if (imgs.length < 2 || imgs.some(function (i) { return !i.naturalWidth; })) return;
    var r = imgs.map(function (i) { return i.naturalHeight / i.naturalWidth; }).sort(function (a, b) { return a - b; });
    var mid = r[Math.floor((r.length - 1) / 2)];
    mid = Math.min(Math.max(mid * 1.08, 0.62), 1.3);
    row.style.setProperty('--ar', '1 / ' + mid.toFixed(3));
  }
  function all() {
    document.querySelectorAll('.plates').forEach(sizeRow);
    document.querySelectorAll('.plate').forEach(classify);
  }
  document.querySelectorAll('.plate img').forEach(function (img) {
    img.loading = img.loading || 'lazy';
    if (!img.complete) img.addEventListener('load', all);
  });
  addEventListener('resize', all);
  all();

  // Viewer
  var dlg = document.createElement('dialog');
  dlg.className = 'plate-viewer';
  dlg.innerHTML = '<div class="plate-viewer-frame"><img alt=""></div><div class="plate-viewer-bar"><span></span><span><a target="_blank" rel="noopener">Open original</a> &nbsp; <button type="button">Close</button></span></div>';
  document.body.appendChild(dlg);
  var vImg = dlg.querySelector('img'), vCap = dlg.querySelector('.plate-viewer-bar span'), vLink = dlg.querySelector('a'), vFrame = dlg.querySelector('.plate-viewer-frame');
  dlg.querySelector('button').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });

  document.addEventListener('click', function (e) {
    var a = e.target.closest('.plate-stage');
    if (!a || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    var src = a.getAttribute('href') || a.querySelector('img').src;
    var img = a.querySelector('img');
    vImg.src = src; vImg.alt = img.alt; vLink.href = src;
    var cap = a.parentElement.querySelector('figcaption strong');
    vCap.textContent = cap ? cap.textContent : '';
    vFrame.classList.toggle('plate-viewer-tall', img.naturalHeight / img.naturalWidth > 1.4);
    dlg.showModal();
  });
})();
