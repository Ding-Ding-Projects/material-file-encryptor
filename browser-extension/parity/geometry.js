// Pure placement and panel-layout arithmetic for overlays. An overlay stays inside the viewport, never covers the control
// it is anchored to, and scrolls when it does not fit. Panels keep a persisted size and position that is always pulled
// back inside the viewport so a dragged panel can be grabbed again.

export const MARGIN = 8;

/**
 * Places an overlay of the wanted size next to an anchor rectangle. Prefers below, then above, then the inline end, then
 * the inline start; the side with most room wins when none fits, and the height is capped to that room so the content
 * scrolls instead of being cut off.
 */
export function placeOverlay(anchor, wanted, viewport) {
  const vw = Math.max(0, viewport.width), vh = Math.max(0, viewport.height);
  const width = Math.min(wanted.width, vw - MARGIN * 2), height = wanted.height;
  const room = {below: vh - anchor.bottom - MARGIN * 2, above: anchor.top - MARGIN * 2, end: vw - anchor.right - MARGIN * 2, start: anchor.left - MARGIN * 2};
  const clampX = x => Math.max(MARGIN, Math.min(x, vw - width - MARGIN));
  const clampY = (y, h) => Math.max(MARGIN, Math.min(y, vh - h - MARGIN));
  if (room.below >= height) return {left: clampX(anchor.left), top: anchor.bottom + MARGIN, width, maxHeight: room.below, side: 'below'};
  if (room.above >= height) return {left: clampX(anchor.left), top: anchor.top - MARGIN - height, width, maxHeight: room.above, side: 'above'};
  if (room.end >= width) { const h = Math.min(height, vh - MARGIN * 2); return {left: anchor.right + MARGIN, top: clampY(anchor.top, h), width, maxHeight: vh - MARGIN * 2, side: 'end'}; }
  if (room.start >= width) { const h = Math.min(height, vh - MARGIN * 2); return {left: anchor.left - MARGIN - width, top: clampY(anchor.top, h), width, maxHeight: vh - MARGIN * 2, side: 'start'}; }
  if (room.below >= room.above) return {left: clampX(anchor.left), top: anchor.bottom + MARGIN, width, maxHeight: Math.max(48, room.below), side: 'below'};
  const cap = Math.max(48, room.above);
  return {left: clampX(anchor.left), top: Math.max(MARGIN, anchor.top - MARGIN - Math.min(height, cap)), width, maxHeight: cap, side: 'above'};
}

/** True when two rectangles overlap. Used by tests and by the placement check after layout. */
export const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

export const PANEL_MIN = Object.freeze({width: 240, height: 160});

/** Clamps a stored panel layout so it is valid, at least the minimum size and reachable inside the viewport. */
export function normalizeLayout(value, viewport, fallback) {
  const base = value && typeof value === 'object' ? value : {};
  const number = (input, alt) => (Number.isFinite(input) ? input : alt);
  const width = Math.max(PANEL_MIN.width, Math.min(number(base.width, fallback.width), viewport.width - MARGIN * 2));
  const height = Math.max(PANEL_MIN.height, Math.min(number(base.height, fallback.height), viewport.height - MARGIN * 2));
  // At least 48 px of the header stays on screen so the panel can always be grabbed back.
  const left = Math.max(MARGIN - width + 48, Math.min(number(base.left, fallback.left), viewport.width - 48));
  const top = Math.max(MARGIN, Math.min(number(base.top, fallback.top), viewport.height - 48));
  return {left: Math.round(left), top: Math.round(top), width: Math.round(width), height: Math.round(height)};
}

/** One keyboard step: Alt+Arrow moves by 16 px, Alt+Shift+Arrow resizes by 16 px. */
export function keyboardStep(layout, key, {resize = false, step = 16} = {}) {
  const dx = key === 'ArrowLeft' ? -step : key === 'ArrowRight' ? step : 0, dy = key === 'ArrowUp' ? -step : key === 'ArrowDown' ? step : 0;
  return resize ? {...layout, width: layout.width + dx, height: layout.height + dy} : {...layout, left: layout.left + dx, top: layout.top + dy};
}

/** Applies a pointer drag on one edge or corner ("n", "se", "w" …) or the header ("move"). */
export function dragLayout(layout, edge, dx, dy) {
  if (edge === 'move') return {...layout, left: layout.left + dx, top: layout.top + dy};
  const next = {...layout};
  if (edge.includes('e')) next.width = layout.width + dx;
  if (edge.includes('s')) next.height = layout.height + dy;
  if (edge.includes('w')) { next.width = layout.width - dx; next.left = layout.left + dx; }
  if (edge.includes('n')) { next.height = layout.height - dy; next.top = layout.top + dy; }
  if (next.width < PANEL_MIN.width) { if (edge.includes('w')) next.left -= PANEL_MIN.width - next.width; next.width = PANEL_MIN.width; }
  if (next.height < PANEL_MIN.height) { if (edge.includes('n')) next.top -= PANEL_MIN.height - next.height; next.height = PANEL_MIN.height; }
  return next;
}
