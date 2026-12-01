export const PINS_KEY = 'mfe.local-tools.pins.v1';
const MAX_PINS = 64;

/**
 * The tools a person pinned, kept on this PC. Only plain tool ids are stored, in the order they were pinned. Reading
 * or writing storage can fail (private windows, blocked storage); the page then still works and says nothing false:
 * `persisted` turns false so it can tell the person their pins will not survive a restart.
 */
export function createPinStore({storage = globalThis.localStorage, key = PINS_KEY} = {}) {
  let ids = [], persisted = true;
  const listeners = new Set();
  const valid = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(value);
  try {
    const parsed = JSON.parse(storage?.getItem(key) ?? '[]');
    if (Array.isArray(parsed)) ids = [...new Set(parsed.filter(valid))].slice(0, MAX_PINS);
  } catch { /* an unreadable list starts empty */ }
  function save() {
    try { storage.setItem(key, JSON.stringify(ids)); persisted = true; } catch { persisted = false; }
    for (const listener of listeners) listener([...ids]);
  }
  return {
    list: () => [...ids],
    has: id => ids.includes(id),
    get persisted() { return persisted; },
    /** Pins or unpins one tool. Returns whether it is pinned afterwards. */
    toggle(id) {
      if (!valid(id)) return false;
      if (ids.includes(id)) ids = ids.filter(item => item !== id);
      else if (ids.length < MAX_PINS) ids = [...ids, id];
      save();
      return ids.includes(id);
    },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
  };
}
