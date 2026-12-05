// Quick access: files a person pins from the file row menu so they can reach them again from Home.
// The list is stored on this computer only (localStorage), per drive session, and holds only what the file list already
// showed: the session id, the file id and its path inside the drive. Nothing is read from or written to the drive.

export const QUICK_ACCESS_KEY = 'mfe.quick-access.v1';
const LIMIT = 50;

const clean = entry => {
  if (!entry || typeof entry !== 'object') return null;
  const sessionId = String(entry.sessionId ?? ''), fileId = String(entry.fileId ?? ''), path = String(entry.path ?? '');
  if (!sessionId || !fileId || sessionId.length > 200 || fileId.length > 400 || path.length > 1024) return null;
  const driveName = String(entry.driveName ?? '').slice(0, 200), driveLetter = String(entry.driveLetter ?? '').slice(0, 3);
  const pinnedAt = Number.isFinite(Number(entry.pinnedAt)) ? Number(entry.pinnedAt) : 0;
  return {sessionId, fileId, path, driveName, driveLetter, pinnedAt};
};
const same = (a, b) => a.sessionId === String(b?.sessionId ?? '') && a.fileId === String(b?.fileId ?? '');

/** A small persisted list with change listeners. `storage` is any Storage-like object (getItem and setItem). */
export function createQuickAccess({storage = globalThis.localStorage, now = () => Date.now()} = {}) {
  const listeners = new Set();
  const read = () => {
    try {
      const value = JSON.parse(storage?.getItem?.(QUICK_ACCESS_KEY) || 'null');
      if (!value || value.version !== 1 || !Array.isArray(value.items)) return [];
      return value.items.map(clean).filter(Boolean).slice(0, LIMIT);
    } catch { return []; }
  };
  let items = read();
  const save = () => {
    try { storage?.setItem?.(QUICK_ACCESS_KEY, JSON.stringify({version: 1, items})); } catch {}
    for (const listener of [...listeners]) { try { listener(list()); } catch {} }
  };
  const list = () => items.map(item => ({...item}));
  return {
    list,
    has: entry => items.some(item => same(item, entry)),
    /** Pins or unpins one file. Returns the new pinned state. */
    set(entry, pinned) {
      const value = clean({...entry, pinnedAt: now()});
      if (!value) throw new Error('This file cannot be pinned.');
      const had = items.some(item => same(item, value));
      if (pinned && !had) items = [value, ...items].slice(0, LIMIT);
      else if (!pinned && had) items = items.filter(item => !same(item, value));
      else return had;
      save();
      return Boolean(pinned);
    },
    /** Updates the stored path when a pinned file was renamed or moved. A pin is only ever removed by the person. */
    reconcile(sessionId, files) {
      if (!Array.isArray(files)) return;
      const byId = new Map(files.map(file => [String(file.id), file]));
      let changed = false;
      items = items.map(item => {
        const file = item.sessionId === String(sessionId) ? byId.get(item.fileId) : null;
        if (file?.path && file.path !== item.path) { changed = true; return {...item, path: String(file.path)}; }
        return item;
      });
      if (changed) save();
    },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); }
  };
}

/** The file name shown for an entry: the last part of its path. */
export const quickAccessName = entry => String(entry?.path || '').split(/[\\/]/).filter(Boolean).at(-1) || String(entry?.fileId || '');
