// Teleport from a command palette result to the exact element it names (ui-contract: "Command palette"): open the
// owning surface, select its tab or group, reveal the element, scroll it into view, focus it and highlight it briefly
// without changing unrelated state. A locked element asks for its unlock instead of being reached past the lock.

export const TELEPORT_HIGHLIGHT_MS = 1600;
export const TELEPORT_WAIT_MS = 1200;

const HIGHLIGHT_CSS = '[data-teleport-highlight]{outline:3px solid var(--md-sys-color-tertiary,#7d5260)!important;outline-offset:4px;border-radius:var(--shape-corner-medium,12px);animation:mfe-teleport-pulse var(--motion-long,600ms) var(--motion-emphasized-decelerate,cubic-bezier(.05,.7,.1,1)) 2 both}'
  + '@keyframes mfe-teleport-pulse{0%{box-shadow:0 0 0 0 color-mix(in srgb,var(--md-sys-color-tertiary,#7d5260) 45%,transparent)}100%{box-shadow:0 0 0 14px transparent}}'
  + '@media (prefers-reduced-motion:reduce){[data-teleport-highlight]{animation:none}}'
  + ':root[data-motion=off] [data-teleport-highlight],:root[data-motion=reduced] [data-teleport-highlight],:root[data-low-stimulation=true] [data-teleport-highlight],:host-context([data-motion=off]) [data-teleport-highlight],:host-context([data-motion=reduced]) [data-teleport-highlight],:host-context([data-low-stimulation=true]) [data-teleport-highlight]{animation:none}';

export function prefersReducedMotion(doc = globalThis.document) {
  const root = doc?.documentElement;
  const motion = root?.getAttribute?.('data-motion');
  if (motion === 'off' || motion === 'reduced' || root?.getAttribute?.('data-low-stimulation') === 'true') return true;
  try { return !!doc?.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

/** Resolves a command's target: an element, a function returning one, or a selector searched through open shadow roots. */
export function resolveTeleportTarget(target, doc = globalThis.document) {
  if (!target) return null;
  if (typeof target === 'function') { try { return target() || null; } catch { return null; } }
  if (typeof target === 'object' && target.nodeType === 1) return target;
  if (typeof target !== 'string' || !doc) return null;
  const visit = scope => {
    const direct = scope.querySelector?.(target);
    if (direct) return direct;
    for (const node of scope.querySelectorAll?.('*') || []) if (node.shadowRoot) { const found = visit(node.shadowRoot); if (found) return found; }
    return null;
  };
  try { return visit(doc); } catch { return null; }
}

function ensureHighlightStyle(node) {
  const root = node.getRootNode?.();
  const host = root && root.nodeType === 11 ? root : node.ownerDocument?.head;
  if (!host || host.querySelector?.('style[data-teleport-style]')) return;
  const style = node.ownerDocument.createElement('style');
  style.setAttribute('data-teleport-style', '');
  style.textContent = HIGHLIGHT_CSS;
  host.append(style);
}

/** Opens every collapsed container between the element and the document so it can be seen. */
export function revealAncestors(node) {
  const opened = [];
  for (let current = node; current; current = current.parentNode || current.host) {
    if (current.localName === 'details' && !current.open) { current.open = true; opened.push(current); }
    if (current.getAttribute?.('data-collapsed') === 'true') { current.setAttribute('data-collapsed', 'false'); current.dispatchEvent?.(new Event('toggle', { bubbles: false })); opened.push(current); }
    if (current.hidden === true && current.hasAttribute?.('data-teleport-revealable')) { current.hidden = false; opened.push(current); }
  }
  return opened;
}

const wait = (ms, view) => new Promise(resolve => (view?.setTimeout || setTimeout)(resolve, ms));

/**
 * Teleports to a command's element. Command fields used: reveal() or open() opens the owning surface (tab, group,
 * page); target names the element; locked or isLocked() marks a locked element. Returns {ok, reason, element}.
 */
export async function teleportTo(command, { doc = globalThis.document, admit, waitMs = TELEPORT_WAIT_MS, highlightMs = TELEPORT_HIGHLIGHT_MS } = {}) {
  if (!command) return { ok: false, reason: 'no-command' };
  const view = doc?.defaultView;
  const opener = command.reveal || command.open;
  if (typeof opener === 'function') await opener.call(command);
  if (!command.target) return { ok: typeof opener === 'function', reason: typeof opener === 'function' ? 'surface-only' : 'no-target' };
  let element = resolveTeleportTarget(command.target, doc);
  // A tab switch renders its page asynchronously; wait a bounded time for the element to arrive.
  for (let waited = 0; !element && waited < waitMs; waited += 50) { await wait(50, view); element = resolveTeleportTarget(command.target, doc); }
  if (!element) return { ok: false, reason: 'missing' };
  const locked = command.locked === true || (typeof command.isLocked === 'function' && command.isLocked() === true);
  // The element-lock owner cancels this request and shows its own unlock prompt.
  const admitted = typeof admit === 'function' ? admit(element) : element.dispatchEvent?.(new CustomEvent('mfe-action-request', { bubbles: true, composed: true, cancelable: true, detail: { target: element, reason: 'teleport' } })) !== false;
  if (locked || !admitted) return { ok: false, reason: 'locked', element };
  revealAncestors(element);
  const reduced = prefersReducedMotion(doc);
  try { element.scrollIntoView?.({ block: 'center', inline: 'nearest', behavior: reduced ? 'auto' : 'smooth' }); } catch { element.scrollIntoView?.(); }
  const hadTabIndex = element.hasAttribute?.('tabindex');
  if (!hadTabIndex && element.tabIndex < 0) element.setAttribute?.('tabindex', '-1');
  try { element.focus?.({ preventScroll: true }); } catch { element.focus?.(); }
  ensureHighlightStyle(element);
  element.setAttribute?.('data-teleport-highlight', '');
  (view?.setTimeout || setTimeout)(() => { element.removeAttribute?.('data-teleport-highlight'); }, highlightMs);
  return { ok: true, reason: 'reached', element };
}
