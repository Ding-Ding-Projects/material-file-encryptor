import { createQuickAdd } from './quick-add.js';
import { POINTERS } from './pointers.js';
export { POINTERS, SWITCH_VALUE_PAIRS } from './pointers.js';
export { QUICK_ADD_COPY } from './copy.js';
export const QUICK_ADD_ACTION_PREFIX = 'quick-add:';

/**
 * Hosts the quick entry as a small card that is opened by a notification action and closes with Escape.
 * The host element is created lazily, so nothing exists until a pointer is actually followed.
 */
export function mountQuickAdd({ doc = globalThis.document, parent = doc?.body, writers, notify, translate = text => text, readCurrent, getOptions } = {}) {
  const quick = createQuickAdd({ doc, writers, notify, t: translate, readCurrent, getOptions });
  let host = null;
  const ensureHost = () => {
    if (host) return host;
    host = doc.createElement('div'); host.id = 'quick-add-host'; host.setAttribute('role', 'region'); host.setAttribute('aria-label', translate('Save'));
    host.className = 'quick-add-host';
    parent?.append(host); return host;
  };
  return {
    /** Handles `quick-add:<pointer id>`. Returns false for any other action id. */
    handleAction(id) {
      if (typeof id !== 'string' || !id.startsWith(QUICK_ADD_ACTION_PREFIX)) return false;
      const pointer = POINTERS.find(item => item.id === id.slice(QUICK_ADD_ACTION_PREFIX.length));
      // An exempt or unknown pointer creates nothing at all, not even the empty host.
      if (!pointer || pointer.exempt || !pointer.kind) return false;
      return Boolean(quick.open(pointer.id, ensureHost()));
    },
    quick, pointers: POINTERS,
    destroy() { host?.remove?.(); host = null; },
  };
}

/**
 * Places the quick entry for one pointer directly after the message element that points at Settings (an empty
 * state, a disabled-feature note, a refusal). The entry writes through the shared writers, so it and the Settings
 * row share one stored key. Returns null for an exempt or unknown pointer, so a caller can mount unconditionally.
 *
 * Optional `registerCommands` receives one palette command that moves focus to the quick entry.
 */
export function mountInlineQuickAdd({ doc = globalThis.document, anchor, pointerId, writers, notify, translate = text => text, readCurrent, getOptions, registerCommands } = {}) {
  if (!anchor?.after) throw new Error('An inline quick entry needs the message element it belongs to.');
  const quick = createQuickAdd({ doc, writers, notify, t: translate, readCurrent, getOptions });
  const built = quick.build(pointerId);
  if (!built) return null;
  built.element.classList?.add?.('quick-add-inline');
  built.element.setAttribute('data-quick-add', pointerId);
  anchor.after(built.element);
  const off = typeof registerCommands === 'function' ? registerCommands([{ id: `quick-add:${pointerId}`, label: { en: `Quick add: ${built.pointer.label}`, yue: `快速加入：${translate(built.pointer.label)}` }, run: () => built.element.querySelector?.('.quick-add-control')?.focus?.() }]) : null;
  return { ...built, destroy() { if (typeof off === 'function') off(); built.element.remove?.(); } };
}
