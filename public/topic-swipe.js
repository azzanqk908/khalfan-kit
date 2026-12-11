globalThis.KhalfanTopicSwipe = class {
 constructor({surface: surface, page: page, enabled: enabled, neighbor: neighbor, navigate: navigate}) {
  Object.assign(this, {
   surface: surface,
   page: page,
   enabled: enabled,
   neighbor: neighbor,
   navigate: navigate
  });
  this.gesture = null;
  this.animation = null;
  this.frame = 0;
  this.suppressClickUntil = 0;
  this.reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  surface.addEventListener("pointerdown", e => this.start(e));
  surface.addEventListener("pointermove", e => this.move(e), {
   passive: true
  });
  surface.addEventListener("pointerup", e => this.finish(e));
  surface.addEventListener("pointercancel", () => this.cancel());
  surface.addEventListener("lostpointercapture", e => {
   if (e.target === surface && this.gesture?.id === e.pointerId) this.cancel();
  });
  surface.addEventListener("click", e => {
   if (e.detail && performance.now() < this.suppressClickUntil) {
    e.preventDefault();
    e.stopImmediatePropagation();
   }
  }, true);
  document.addEventListener("pointerdown", e => {
   if (e.isPrimary) this.suppressClickUntil = 0;
   if (this.gesture && e.pointerId !== this.gesture.id) this.cancel();
  }, true);
  document.addEventListener("contextmenu", () => this.cancel(), true);
  document.addEventListener("visibilitychange", () => this.cancel());
  window.addEventListener("resize", () => this.cancel());
  const zoom = () => {
   this.cancel();
   surface.classList.toggle("fn-zoomed", (window.visualViewport?.scale || 1) > 1.01);
  };
  window.visualViewport?.addEventListener("resize", zoom);
  zoom();
 }
 ownsInput(target) {
  for (let n = target; n && n !== this.surface; n = n.parentElement) {
   if (n.matches('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="slider"],[role="spinbutton"],video,audio,canvas,[data-no-topic-swipe]')) return true;
   if (n.scrollWidth > n.clientWidth + 1 && /^(auto|scroll|overlay)$/.test(getComputedStyle(n).overflowX)) return true;
  }
  return false;
 }
 available() {
  return this.enabled() && (window.visualViewport?.scale || 1) <= 1.01 && !document.querySelector("dialog[open],.sheetWrap:not([hidden]),#imageViewer:not([hidden])") && !window.getSelection()?.toString();
 }
 start(e) {
  if (e.pointerType !== "touch" || !e.isPrimary || this.gesture || !this.available()) return;
  if (e.clientX < 20 || e.clientX > window.innerWidth - 20 || this.ownsInput(e.target)) return;
  this.cancel();
  this.gesture = {
   id: e.pointerId,
   x: e.clientX,
   y: e.clientY,
   dx: 0,
   dy: 0,
   at: performance.now(),
   horizontal: false,
   offset: 0,
   threshold: Math.max(48, Math.min(80, this.surface.clientWidth * .18))
  };
 }
 move(e) {
  const g = this.gesture;
  if (!g || g.id !== e.pointerId) return;
  if (!this.available()) return this.cancel();
  g.dx = e.clientX - g.x;
  g.dy = e.clientY - g.y;
  const x = Math.abs(g.dx), y = Math.abs(g.dy);
  if (!g.horizontal) {
   if (Math.max(x, y) < 12) return;
   if (x <= y || performance.now() - g.at > 600) return this.cancel();
   g.horizontal = true;
   this.surface.setPointerCapture(g.id);
  }
  this.suppressClickUntil = performance.now() + 700;
  const next = this.neighbor(g.dx < 0 ? 1 : -1);
  g.offset = next && !this.reducedMotion.matches ? Math.max(-80, Math.min(80, g.dx * .4)) : 0;
  if (!this.frame) this.frame = requestAnimationFrame(() => {
   this.frame = 0;
   if (this.gesture !== g) return;
   if (g.offset) this.page.style.transform = `translate3d(${g.offset}px,0,0)`; else this.page.style.removeProperty("transform");
  });
 }
 finish(e) {
  const g = this.gesture;
  if (!g || g.id !== e.pointerId) return;
  const dx = e.clientX - g.x, dy = e.clientY - g.y;
  const direction = dx < 0 ? 1 : -1;
  const next = g.horizontal && this.available() && Math.abs(dx) >= g.threshold && Math.abs(dx) > Math.abs(dy) ? this.neighbor(direction) : null;
  if (g.horizontal) this.suppressClickUntil = performance.now() + 700;
  this.cancel();
  if (next && this.navigate(next) !== false) this.settle(direction * 32, 200); else this.settle(g.offset, 160);
 }
 settle(from, duration) {
  if (!from || this.reducedMotion.matches || !this.page.animate) return;
  const animation = this.page.animate([ {
   transform: `translate3d(${from}px,0,0)`
  }, {
   transform: "translate3d(0,0,0)"
  } ], {
   duration: duration,
   easing: "cubic-bezier(.22,1,.36,1)"
  });
  this.animation = animation;
  animation.onfinish = () => {
   if (this.animation === animation) this.animation = null;
   animation.cancel();
  };
 }
 cancel() {
  const g = this.gesture;
  this.gesture = null;
  if (g && this.surface.hasPointerCapture(g.id)) this.surface.releasePointerCapture(g.id);
  cancelAnimationFrame(this.frame);
  this.frame = 0;
  this.animation?.cancel();
  this.animation = null;
  this.page.style.removeProperty("transform");
 }
};
