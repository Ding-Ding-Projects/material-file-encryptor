/** Milliseconds after an activation at which the active tab is checked again, once dockview has stopped scrolling. */
export const SETTLE_DELAYS = Object.freeze([250, 600]);

/**
 * How far a tab strip must scroll so its active tab is wholly visible, with a small margin: positive scrolls right,
 * negative scrolls left, 0 when the tab already fits. A tab wider than the strip is aligned to its start.
 */
export function tabOverhang(tab, strip, margin = 4) {
  if (tab.left < strip.left || tab.width >= strip.width) return Math.floor(tab.left - strip.left - (tab.width >= strip.width ? 0 : margin));
  if (tab.right > strip.right) return Math.ceil(tab.right - strip.right + margin);
  return 0;
}
