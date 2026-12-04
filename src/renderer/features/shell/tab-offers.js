/**
 * Every tab starts open. The docked strip remembers which pages it has ever offered, so:
 *   - a fresh install opens every page, in page order;
 *   - after an update, only pages the strip has never offered open, once;
 *   - a tab the person closed stays closed across restarts and updates;
 *   - "Open every tab" reopens the rest without touching pins, groups or the active tab.
 * This file holds the rules only. It never touches the page or the dock.
 */
export const OFFERED_LIMIT = 500;
const HOME = 'home';
const validId = id => typeof id === 'string' && id.length > 0 && id.length <= 128;

/** Reads a saved offered list. Anything unreadable is `null`, which means "no record yet". */
export function readOffered(raw) {
  if (raw === null || raw === undefined) return null;
  try {
    const value = typeof raw === 'string' ? JSON.parse(raw) : raw;
    const ids = Array.isArray(value) ? value : Array.isArray(value?.ids) ? value.ids : null;
    if (!ids) return null;
    return [...new Set(ids.filter(validId))].slice(-OFFERED_LIMIT);
  } catch { return null; }
}

/**
 * Decides which pages join the strip now.
 *   pageOrder   page ids in page order (the tab model's order)
 *   strip       ids already in the strip
 *   offered     the saved offered list, or null when there is no record
 *   closed      ids the person closed
 *   migrating   true when an earlier version already showed a strip but kept no offered record. The pages that
 *               version showed, and the ones the person closed, count as offered; every other page is new to the strip.
 * Returns {add, offered, changed}. `add` keeps page order.
 */
export function planStripOffers({pageOrder = [], strip = [], offered = null, closed = [], migrating = false} = {}) {
  const pages = [...new Set(pageOrder.filter(id => validId(id) && id !== HOME))];
  const inStrip = new Set(strip), isClosed = new Set(closed);
  const known = offered === null ? (migrating ? [...strip, ...closed] : []) : [...offered];
  const seen = new Set(known);
  const add = pages.filter(id => !seen.has(id) && !inStrip.has(id) && !isClosed.has(id));
  const next = [...known];
  for (const id of pages) if (!seen.has(id)) { seen.add(id); next.push(id); }
  const trimmed = [...new Set(next.filter(validId))].slice(-OFFERED_LIMIT);
  const changed = offered === null || trimmed.length !== offered.length || trimmed.some((id, index) => id !== offered[index]);
  return {add, offered: trimmed, changed};
}

/** Pages Open every tab would bring back: every page that is closed or not in the strip, in page order. */
export function closedPages({pageOrder = [], strip = [], closed = []} = {}) {
  const inStrip = new Set(strip), order = pageOrder.filter(id => validId(id) && id !== HOME);
  const missing = order.filter(id => !inStrip.has(id));
  for (const id of closed) if (validId(id) && id !== HOME && !missing.includes(id)) missing.push(id);
  return missing;
}

/** Keeps the offered list for one person beside their dock layout. */
export function createOfferStore({storage, person = 'default'} = {}) {
  const key = `mfe.dock.v1:${String(person).slice(0, 128)}:offered`;
  return {
    key,
    read() { try { return readOffered(storage?.getItem(key) ?? null); } catch { return null; } },
    write(ids) { try { storage?.setItem(key, JSON.stringify({version: 1, ids: readOffered(ids) ?? []})); return true; } catch { return false; } }
  };
}
