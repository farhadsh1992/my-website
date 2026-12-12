// AI Twin on phones (≤640px): the Trajectory panel above the chat, folded into one line of step titles
// (twin-styles/trace-mobile.css). A tap opens or closes it; holding a finger (or the mouse) on it opens it while held,
// growing like honey over the chat. Outside a phone-size screen it does nothing.
(() => {
  const trace = document.querySelector('.twin-trace');
  if (!trace) return;
  const phone = matchMedia('(max-width: 640px)');
  const steps = trace.querySelector('.twin-trace-steps');
  let holdT = 0, leaveT = 0, downAt = 0, moved = false, startY = 0, peekByHold = false;
  trace.tabIndex = 0;
  const sync = () => trace.setAttribute('aria-expanded', trace.classList.contains('is-open') || trace.classList.contains('is-peek'));
  const close = (cls) => {
    if (!trace.classList.contains(cls)) return;
    trace.classList.remove(cls);
    if (!trace.classList.contains('is-open') && !trace.classList.contains('is-peek')) {
      trace.classList.add('is-closing');
      setTimeout(() => trace.classList.remove('is-closing'), 300);
      trace.scrollTop = 0;
    }
    sync();
  };
  const open = (cls) => { if (!phone.matches) return; trace.classList.remove('is-closing'); trace.classList.add(cls); sync(); };
  const isOpen = () => trace.classList.contains('is-open');

  // touch / pen: hold to peek, tap to open or close
  trace.addEventListener('pointerdown', (e) => {
    if (!phone.matches || e.pointerType === 'mouse' || isOpen()) return;
    downAt = Date.now(); moved = false; startY = e.clientY; peekByHold = false;
    clearTimeout(holdT);
    holdT = setTimeout(() => { if (!moved) { peekByHold = true; open('is-peek'); } }, 280);
  });
  trace.addEventListener('pointermove', (e) => { if (downAt && Math.abs(e.clientY - startY) > 8) { moved = true; clearTimeout(holdT); } });
  const release = () => {
    clearTimeout(holdT);
    if (peekByHold) { setTimeout(() => close('is-peek'), 700); }
    downAt = 0;
  };
  trace.addEventListener('pointerup', release);
  trace.addEventListener('pointercancel', release);
  trace.addEventListener('contextmenu', (e) => { if (phone.matches && !isOpen()) e.preventDefault(); });
  // a tap / click: open, or close when it is open (a hold that peeked does not toggle)
  trace.addEventListener('click', (e) => {
    if (!phone.matches) return;
    if (peekByHold) { peekByHold = false; return; }
    if (e.target.closest('a, summary, button, input, select')) return;
    if (isOpen()) close('is-open'); else { close('is-peek'); open('is-open'); }
  });
  trace.addEventListener('keydown', (e) => {
    if (!phone.matches || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault(); isOpen() ? close('is-open') : open('is-open');
  });
  // mouse: open while the pointer rests on it
  trace.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && phone.matches && !isOpen()) { clearTimeout(leaveT); holdT = setTimeout(() => open('is-peek'), 150); } });
  trace.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { clearTimeout(holdT); leaveT = setTimeout(() => close('is-peek'), 250); } });
  // tap outside or Escape closes
  document.addEventListener('pointerdown', (e) => { if (isOpen() && !trace.contains(e.target)) close('is-open'); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) close('is-open'); });
  phone.addEventListener('change', () => { trace.classList.remove('is-open', 'is-peek', 'is-closing'); sync(); });
  // folded: keep the newest step titles in view
  if (steps) new MutationObserver(() => { if (!isOpen()) steps.scrollLeft = steps.scrollWidth; }).observe(steps, { childList: true, subtree: true });
  sync();
})();
