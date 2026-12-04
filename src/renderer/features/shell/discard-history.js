/**
 * Discarding unsaved work is recorded before the close completes. Pages that hold drafts register here; closing their
 * tab with unsaved work asks first, and a confirmed discard appends a history entry with a copy of the draft, so it
 * can be restored later. The history is append-only: restoring adds a new entry and never edits or removes one.
 * Only the newest entries are kept on this device (a bounded log), and a draft copy is capped in size.
 */
export const DISCARD_KEY = 'mfe.discard-history.v1';
export const DISCARD_LIMIT = 200;
export const DRAFT_LIMIT = 65536;
const validId = id => typeof id === 'string' && id.length > 0 && id.length <= 128;

function readLog(storage) {
  try {
    const raw = storage?.getItem(DISCARD_KEY);
    if (!raw || raw.length > DISCARD_LIMIT * (DRAFT_LIMIT + 1024)) return [];
    const rows = JSON.parse(raw);
    return Array.isArray(rows) ? rows.filter(row => row && validId(row.id) && ['discarded', 'restored'].includes(row.action)) : [];
  } catch { return []; }
}

export function createDiscardHistory({storage = globalThis.localStorage, now = () => new Date().toISOString(), makeId = () => Math.random().toString(36).slice(2, 12)} = {}) {
  const pages = new Map();
  const listeners = new Set();
  const append = row => {
    const rows = [...readLog(storage), row].slice(-DISCARD_LIMIT);
    let saved = true;
    try { storage?.setItem(DISCARD_KEY, JSON.stringify(rows)); } catch { saved = false; }
    for (const listener of [...listeners]) listener(row);
    return {...row, saved};
  };
  const api = {
    /**
     * A page with drafts registers how to read them:
     *   isDirty()         whether there is unsaved work now
     *   snapshot()        {title, draft} plain text of the unsaved work; never include secrets
     *   restore(draft)    puts a restored draft back into the page
     *   discard()         drops the unsaved work (called after the entry is recorded)
     */
    register(pageId, handlers) {
      if (!validId(pageId) || typeof handlers?.isDirty !== 'function') throw new TypeError('A page id and isDirty() are required.');
      pages.set(pageId, handlers);
      return () => { if (pages.get(pageId) === handlers) pages.delete(pageId); };
    },
    isDirty(pageId) { try { return pages.get(pageId)?.isDirty() === true; } catch { return false; } },
    dirtyPages(ids = [...pages.keys()]) { return ids.filter(id => api.isDirty(id)); },
    /** Appends the discard entry first, then discards. Returns the entry. */
    record(pageId, {label = pageId, reason = 'tab closed'} = {}) {
      const handlers = pages.get(pageId);
      let snapshot = {};
      try { snapshot = handlers?.snapshot?.() ?? {}; } catch { snapshot = {}; }
      const draft = typeof snapshot.draft === 'string' ? snapshot.draft.slice(0, DRAFT_LIMIT) : '';
      const entry = append({id: makeId(), action: 'discarded', at: now(), page: pageId, label: String(label).slice(0, 200), title: String(snapshot.title ?? '').slice(0, 200), reason: String(reason).slice(0, 80), draft, truncated: typeof snapshot.draft === 'string' && snapshot.draft.length > DRAFT_LIMIT});
      try { handlers?.discard?.(); } catch { /* the entry is already recorded */ }
      return entry;
    },
    list() { return readLog(storage).slice().reverse(); },
    /** Puts a discarded draft back and appends a "restored" entry. The original entry stays as it was. */
    restore(entryId) {
      const entry = readLog(storage).find(row => row.id === entryId && row.action === 'discarded');
      if (!entry) throw new Error('That discarded draft is no longer in the history.');
      const handlers = pages.get(entry.page);
      if (typeof handlers?.restore !== 'function') throw new Error('Open the page the draft came from, then restore it again.');
      handlers.restore(entry.draft, entry);
      return append({id: makeId(), action: 'restored', at: now(), page: entry.page, label: entry.label, title: entry.title, of: entry.id, draft: ''});
    },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); }
  };
  return api;
}

/**
 * Guards a close: when the page has unsaved work, asks `confirm(label)`; on yes records the discard first and then
 * lets the close go ahead. Resolves true when the close may continue.
 */
export async function guardDiscard(history, pageId, {label, confirm, reason}) {
  if (!history?.isDirty(pageId)) return true;
  if (!await confirm(label)) return false;
  history.record(pageId, {label, reason});
  return true;
}
