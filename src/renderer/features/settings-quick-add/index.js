import { createQuickAdd } from './quick-add.js';
import { POINTERS } from './pointers.js';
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
    host.setAttribute('style', 'position:fixed;inset-inline-end:16px;inset-block-end:16px;z-index:50;max-width:min(420px,calc(100vw - 32px));padding:12px 16px;border-radius:12px;background:var(--md-sys-color-surface-container-high,#ece6f0);color:var(--md-sys-color-on-surface,#1d1b20)');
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
