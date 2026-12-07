/* Pointer-driven 3D tilt for display surfaces.
 *
 * One listener, one rAF loop: the pointer picks the nearest card/stat/task,
 * targets a small rotation, and eases toward it. Writing to CSS custom
 * properties keeps the transform on the compositor-friendly CSS side while
 * the eased values stay in JS. No React re-renders, so it stays cheap on
 * long lists.
 *
 * Requires the transform rule in styles/depth.css.
 */

const SELECTOR = '.card, .stat, .task';
const EASE = 0.16;
const MAX_LIFT = 10;

let active = null;
let inside = false;
let raf = 0;

const current = { rx: 0, ry: 0, lx: 50, ly: 30, lz: 0 };
const target = { rx: 0, ry: 0, lx: 50, ly: 30, lz: 0 };

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function maxTilt(el, axis) {
  const explicit = el.dataset.tilt;
  if (explicit) {
    const parts = explicit.split(/\s+/).map(Number);
    return (axis === 'x' ? parts[0] : parts[1]) || (axis === 'x' ? 4 : 5);
  }
  if (el.classList.contains('task')) return 2.2;
  return axis === 'x' ? 4.2 : 5.4;
}

function write() {
  const s = active.style;
  s.setProperty('--rx', `${current.rx.toFixed(3)}deg`);
  s.setProperty('--ry', `${current.ry.toFixed(3)}deg`);
  s.setProperty('--lx', `${current.lx.toFixed(2)}%`);
  s.setProperty('--ly', `${current.ly.toFixed(2)}%`);
  s.setProperty('--lz', `${current.lz.toFixed(2)}px`);
}

function settle() {
  const d = Math.max(
    Math.abs(target.rx - current.rx),
    Math.abs(target.ry - current.ry),
    Math.abs(target.lx - current.lx),
    Math.abs(target.ly - current.ly),
    Math.abs(target.lz - current.lz),
  );
  if (d < 0.03) {
    current.rx = current.ry = current.lz = 0;
    current.lx = 50;
    current.ly = 30;
    if (active) write();
    active = null;
    inside = false;
    raf = 0;
    return true;
  }
  return false;
}

function flush() {
  if (!active) {
    raf = 0;
    return;
  }

  current.rx += (target.rx - current.rx) * EASE;
  current.ry += (target.ry - current.ry) * EASE;
  current.lx += (target.lx - current.lx) * EASE;
  current.ly += (target.ly - current.ly) * EASE;
  current.lz += (target.lz - current.lz) * EASE;

  write();

  if (!inside || settle()) return;
  raf = requestAnimationFrame(flush);
}

function frame() {
  if (raf) cancelAnimationFrame(raf);
  raf = requestAnimationFrame(flush);
}

function select(el) {
  if (active === el) return;
  active = el;
  current.rx = current.ry = current.lz = 0;
  current.lx = 50;
  current.ly = 30;
  write();
}

function onMove(e) {
  if (!finePointer.matches || reducedMotion.matches) return;

  const el = e.target.closest?.(SELECTOR);
  if (!el) {
    if (active) {
      inside = false;
      target.rx = target.ry = target.lz = 0;
      frame();
    }
    return;
  }

  if (active !== el) {
    select(el);
    inside = true;
  }

  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return;

  const px = (e.clientX - r.left) / r.width;
  const py = (e.clientY - r.top) / r.height;
  const x = (px - 0.5) * 2; // -1..1
  const y = (py - 0.5) * 2;

  target.rx = -y * maxTilt(el, 'x');
  target.ry = x * maxTilt(el, 'y');
  target.lx = px * 100;
  target.ly = py * 100;
  target.lz = MAX_LIFT;

  if (!raf) raf = requestAnimationFrame(flush);
}

function onLeave() {
  if (!active) return;
  inside = false;
  target.rx = target.ry = target.lz = 0;
  frame();
}

function onBlur() {
  if (!active) return;
  inside = false;
  target.rx = target.ry = target.lz = 0;
  frame();
}

export function initTilt() {
  if (!finePointer.matches || reducedMotion.matches) return;
  document.addEventListener('pointermove', onMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);
  document.addEventListener('pointerleave', onLeave, { passive: true });
  window.addEventListener('blur', onBlur);
  window.addEventListener('scroll', onLeave, { passive: true });
}

export function destroyTilt() {
  document.removeEventListener('pointermove', onMove);
  document.documentElement.removeEventListener('pointerleave', onLeave);
  document.removeEventListener('pointerleave', onLeave);
  window.removeEventListener('blur', onBlur);
  window.removeEventListener('scroll', onLeave);
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  active = null;
  inside = false;
}