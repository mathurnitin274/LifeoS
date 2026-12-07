/**
 * A quiet custom cursor: a precise dot plus a trailing ring that grows over
 * controls and disappears over text fields. Progressive enhancement — the
 * native cursor stays unless this initialises, and it never engages on touch
 * or when the user prefers reduced motion.
 */

const INTERACTIVE = 'a, button, [role="button"], input[type="submit"], input[type="checkbox"], input[type="radio"], .task__check, .navlink';
const TEXT = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), textarea, select, [contenteditable=""], [contenteditable="true"]';

let dot = null;
let ring = null;
let raf = 0;
let x = 0;
let y = 0;
let rx = 0;
let ry = 0;
let started = false;
let visible = false;

function flush() {
  raf = 0;
  rx += (x - rx) * 0.16;
  ry += (y - ry) * 0.16;

  dot.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;

  if (Math.abs(x - rx) > 0.4 || Math.abs(y - ry) > 0.4) {
    raf = requestAnimationFrame(flush);
  }
}

function onMove(e) {
  const target = e.target;
  const interactive = target?.closest?.(INTERACTIVE);
  const isText = target?.closest?.(TEXT);

  x = e.clientX;
  y = e.clientY;

  if (!started) {
    rx = x;
    ry = y;
    started = true;
  }

  if (!visible) {
    visible = true;
    dot.classList.add('is-visible');
    ring.classList.add('is-visible');
  }

  const hover = Boolean(interactive) && !isText;
  ring.classList.toggle('is-hover', hover);
  dot.classList.toggle('is-hover', hover);
  ring.classList.toggle('is-text', Boolean(isText));
  dot.classList.toggle('is-text', Boolean(isText));

  if (!raf) raf = requestAnimationFrame(flush);
}

function onDown() {
  ring.classList.add('is-down');
}

function onUp() {
  ring.classList.remove('is-down');
}

function onLeave() {
  visible = false;
  dot.classList.remove('is-visible');
  ring.classList.remove('is-visible');
}

function onBlur() {
  onLeave();
}

export function initCursor() {
  if (dot) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  dot = document.createElement('div');
  dot.className = 'cursor-dot';
  ring = document.createElement('div');
  ring.className = 'cursor-ring';
  document.body.append(dot, ring);
  document.documentElement.classList.add('cursor-ready');

  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });
  window.addEventListener('pointerup', onUp, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);
  window.addEventListener('blur', onBlur);
}

export function destroyCursor() {
  window.removeEventListener('pointermove', onMove);
  window.removeEventListener('pointerdown', onDown);
  window.removeEventListener('pointerup', onUp);
  document.documentElement.removeEventListener('pointerleave', onLeave);
  window.removeEventListener('blur', onBlur);
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  dot?.remove();
  ring?.remove();
  dot = null;
  ring = null;
  started = false;
  visible = false;
  document.documentElement.classList.remove('cursor-ready');
}