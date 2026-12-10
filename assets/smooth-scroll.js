/* Eased wheel scrolling. Wheel and trackpad input moves a target and the page
   glides towards it, so large blocks like the cover move up and down smoothly.
   Keyboard, scrollbar and touch scrolling are left native. Off for reduced motion. */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const RATE = 5.3;
  let target = scrollY, current = scrollY, last = 0, running = false;

  const maxScroll = () => document.documentElement.scrollHeight - innerHeight;

  const innerCanScroll = (el, dy) => {
    for (let node = el; node && node !== document.body && node.nodeType === 1; node = node.parentElement) {
      if (!/(auto|scroll)/.test(getComputedStyle(node).overflowY) || node.scrollHeight <= node.clientHeight) continue;
      if (dy > 0 ? node.scrollTop + node.clientHeight < node.scrollHeight - 1 : node.scrollTop > 0) return true;
    }
    return false;
  };

  const step = now => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    current += (target - current) * (1 - Math.exp(-RATE * dt));
    if (Math.abs(target - current) < 0.5) current = target;
    scrollTo({ top: current, behavior: 'instant' });
    if (current !== target) requestAnimationFrame(step);
    else running = false;
  };

  addEventListener('wheel', event => {
    if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    if (document.querySelector('dialog[open]') || innerCanScroll(event.target, event.deltaY)) return;
    event.preventDefault();
    if (!running) target = current = scrollY;
    const unit = event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? innerHeight : 1;
    target = Math.max(0, Math.min(maxScroll(), target + event.deltaY * unit));
    if (!running) {
      running = true;
      last = performance.now();
      requestAnimationFrame(step);
    }
  }, { passive: false });

  addEventListener('scroll', () => { if (!running) target = current = scrollY; }, { passive: true });
})();
