/**
 * Saved layouts of the docked workspace. This file holds data rules only and never touches the page: what a readable
 * layout is, where the last and the named layouts are kept, and what happens to one that cannot be read. An
 * unreadable entry is moved aside, never thrown away.
 */
export const DOCK_VERSION = 1;
export const DETAILS_PANEL = 'mfe-details';
export const VIEW_COMPONENT = 'view';
export const NAMED_LIMIT = 24;
const MAX_TEXT = 262144;
const MAX_DEPTH = 12;
const validId = id => typeof id === 'string' && id.length > 0 && id.length <= 128;
const finite = value => typeof value === 'number' && Number.isFinite(value);
// A group's tab strip edge, chosen from its tab menu (Tab dock edge).
const HEADER_EDGES = ['top', 'bottom', 'left', 'right'];
const fail = reason => { throw new TypeError(`Unreadable layout: ${reason}`); };

function readGroup(data, seen, panels) {
  if (!data || typeof data !== 'object' || !validId(data.id) || !Array.isArray(data.views)) fail('group');
  const views = data.views.map(id => {
    if (!validId(id)) fail('panel id');
    if (seen.has(id)) fail('a panel appears twice');
    seen.add(id);
    const title = panels?.[id]?.title;
    return {id, title: typeof title === 'string' ? title.slice(0, 256) : id};
  });
  return {
    group: {id: data.id, views: views.map(view => view.id), ...(views.some(view => view.id === data.activeView) ? {activeView: data.activeView} : {}), ...(HEADER_EDGES.includes(data.headerPosition) && data.headerPosition !== 'top' ? {headerPosition: data.headerPosition} : {})},
    views
  };
}

function readNode(node, depth, seen, panels, out) {
  if (!node || typeof node !== 'object' || depth > MAX_DEPTH) fail('grid');
  const size = finite(node.size) && node.size >= 0 ? node.size : undefined;
  if (node.type === 'leaf') {
    const {group, views} = readGroup(node.data, seen, panels);
    out.push(...views);
    return {type: 'leaf', data: group, ...(size === undefined ? {} : {size}), ...(node.visible === false ? {visible: false} : {})};
  }
  if (node.type !== 'branch' || !Array.isArray(node.data)) fail('grid');
  return {type: 'branch', data: node.data.map(child => readNode(child, depth + 1, seen, panels, out)), ...(size === undefined ? {} : {size})};
}

/**
 * Returns a clean copy holding only what this app writes: the grid, floating groups and the panels they name. Tab
 * groups, pins and locks are left out on purpose, because the tab model owns them. Throws when it cannot be read.
 */
export function readLayout(value) {
  if (!value || typeof value !== 'object' || !value.grid || typeof value.grid !== 'object') fail('no grid');
  if (!['HORIZONTAL', 'VERTICAL'].includes(value.grid.orientation)) fail('orientation');
  const seen = new Set(), views = [];
  const root = readNode(value.grid.root, 0, seen, value.panels, views);
  if (root.type !== 'branch') fail('root');
  const floatingGroups = [];
  for (const floating of Array.isArray(value.floatingGroups) ? value.floatingGroups : []) {
    const position = floating?.position;
    if (!position || !finite(position.width) || !finite(position.height)) fail('floating position');
    const box = {};
    for (const key of ['top', 'left', 'bottom', 'right', 'width', 'height']) if (finite(position[key])) box[key] = position[key];
    if (floating.grid) {
      const grid = {...floating.grid};
      if (!['HORIZONTAL', 'VERTICAL'].includes(grid.orientation)) fail('floating orientation');
      floatingGroups.push({grid: {root: readNode(grid.root, 0, seen, value.panels, views), width: Number(grid.width) || box.width, height: Number(grid.height) || box.height, orientation: grid.orientation}, position: box});
    } else {
      const entry = readGroup(floating.data, seen, value.panels);
      views.push(...entry.views);
      floatingGroups.push({data: entry.group, position: box});
    }
  }
  if (!views.some(view => view.id !== DETAILS_PANEL)) fail('no pages');
  const panels = {};
  for (const view of views) panels[view.id] = {id: view.id, contentComponent: VIEW_COMPONENT, title: view.title};
  return {
    grid: {root, width: finite(value.grid.width) ? value.grid.width : 1000, height: finite(value.grid.height) ? value.grid.height : 700, orientation: value.grid.orientation},
    panels,
    ...(validId(value.activeGroup) ? {activeGroup: value.activeGroup} : {}),
    ...(floatingGroups.length ? {floatingGroups} : {})
  };
}

/** Every panel a readable layout names, in reading order. */
export const layoutPanels = layout => Object.keys(layout?.panels ?? {});

/** Rectangles, as fractions of the whole, for a small drawing of a layout. Floating groups come last. */
export function layoutRects(layout) {
  const rects = [];
  const visit = (node, x, y, width, height, horizontal) => {
    if (node.type === 'leaf') { if (node.visible !== false && node.data.views.length) rects.push({x, y, width, height, floating: false}); return; }
    const sizes = node.data.map(child => child.visible === false ? 0 : (child.size > 0 ? child.size : 1));
    const total = sizes.reduce((sum, size) => sum + size, 0) || 1;
    let offset = 0;
    node.data.forEach((child, index) => {
      const part = sizes[index] / total;
      if (horizontal) visit(child, x + offset * width, y, part * width, height, false);
      else visit(child, x, y + offset * height, width, part * height, true);
      offset += part;
    });
  };
  visit(layout.grid.root, 0, 0, 1, 1, layout.grid.orientation === 'HORIZONTAL');
  const {width, height} = layout.grid;
  for (const {position} of layout.floatingGroups ?? []) {
    const w = Math.min(1, position.width / width), h = Math.min(1, position.height / height);
    const x = finite(position.left) ? position.left / width : 1 - w - (position.right ?? 0) / width;
    const y = finite(position.top) ? position.top / height : 1 - h - (position.bottom ?? 0) / height;
    rects.push({x: Math.max(0, Math.min(1 - w, x)), y: Math.max(0, Math.min(1 - h, y)), width: w, height: h, floating: true});
  }
  return rects;
}

/**
 * Keeps one person's last layout and named layouts. `storage` follows the Web Storage shape; a store that throws or is
 * missing leaves the workspace usable and simply forgets. `lastProblem` says why an entry was set aside, if one was.
 */
export function createDockStore({storage, person = 'default', now = () => new Date().toISOString()} = {}) {
  const base = `mfe.dock.v1:${String(person).slice(0, 128)}`;
  const keys = {last: base, named: `${base}:layouts`, aside: `${base}:unreadable`};
  const getItem = key => { try { return storage?.getItem(key) ?? null; } catch { return null; } };
  const put = (key, value) => { try { storage?.setItem(key, value); return true; } catch { return false; } };
  let problem = null;
  const setAside = (kind, raw, error) => {
    let kept = [];
    try { const saved = JSON.parse(getItem(keys.aside) || '[]'); if (Array.isArray(saved)) kept = saved; } catch { /* the aside list itself was unreadable; start a new one */ }
    kept.push({kind, at: now(), reason: String(error?.message ?? error).slice(0, 200), raw: String(raw).slice(0, MAX_TEXT)});
    put(keys.aside, JSON.stringify(kept.slice(-5)));
    problem = {kind, reason: String(error?.message ?? error)};
  };
  const parseLast = () => {
    const raw = getItem(keys.last);
    if (raw === null) return {seeded: false, layout: null, detailsClosed: false};
    try {
      if (raw.length > MAX_TEXT) fail('too large');
      const saved = JSON.parse(raw);
      if (saved?.version !== DOCK_VERSION) fail('version');
      return {seeded: saved.seeded === true, layout: saved.layout ? readLayout(saved.layout) : null, detailsClosed: saved.detailsClosed === true};
    } catch (error) {
      setAside('last', raw, error);
      try { storage?.removeItem?.(keys.last); } catch { /* the copy set aside is what matters */ }
      return {seeded: true, layout: null, detailsClosed: false};
    }
  };
  const readNamed = () => {
    const raw = getItem(keys.named);
    if (raw === null) return [];
    let rows;
    try { rows = JSON.parse(raw); if (!Array.isArray(rows)) fail('list'); }
    catch (error) { setAside('named', raw, error); put(keys.named, '[]'); return []; }
    const out = [], lost = [];
    for (const row of rows) {
      try {
        const name = typeof row?.name === 'string' ? row.name.trim().slice(0, 80) : '';
        if (!name) fail('name');
        out.push({name, savedAt: String(row.savedAt ?? ''), layout: readLayout(row.layout)});
      } catch (error) { lost.push(row); setAside('named', JSON.stringify(row) ?? 'null', error); }
    }
    if (lost.length) put(keys.named, JSON.stringify(out));
    return out;
  };
  return {
    keys,
    get problem() { return problem; },
    clearProblem() { problem = null; },
    /** Reports a layout the dock itself could not build, with the text that was tried. */
    reportUnusable(layout, error) { setAside('last', JSON.stringify(layout), error); },
    readLast: parseLast,
    writeLast({layout, seeded = true, detailsClosed = false}) { return put(keys.last, JSON.stringify({version: DOCK_VERSION, savedAt: now(), seeded, detailsClosed, layout})); },
    list: readNamed,
    get(name) { return readNamed().find(row => row.name === name) ?? null; },
    /** Saves under a name. The same name is replaced; a full list refuses instead of dropping someone's layout. */
    save(name, layout) {
      const clean = String(name ?? '').trim().slice(0, 80);
      if (!clean) return {ok: false, reason: 'name'};
      const rows = readNamed(), index = rows.findIndex(row => row.name === clean);
      if (index < 0 && rows.length >= NAMED_LIMIT) return {ok: false, reason: 'full'};
      const entry = {name: clean, savedAt: now(), layout: readLayout(layout)};
      if (index < 0) rows.push(entry); else rows[index] = entry;
      return put(keys.named, JSON.stringify(rows)) ? {ok: true, name: clean, replaced: index >= 0} : {ok: false, reason: 'storage'};
    },
    remove(name) {
      const rows = readNamed(), kept = rows.filter(row => row.name !== name);
      return kept.length !== rows.length && put(keys.named, JSON.stringify(kept));
    },
    unreadable() { try { const rows = JSON.parse(getItem(keys.aside) || '[]'); return Array.isArray(rows) ? rows : []; } catch { return []; } }
  };
}

/** Where a dragged tab lands inside a group: the outer quarter of each side splits, the middle joins the group. */
export function dropCell(x, y, width, height) {
  const fx = width > 0 ? x / width : .5, fy = height > 0 ? y / height : .5;
  if (fy < .22) return 'top';
  if (fy > .78) return 'bottom';
  if (fx < .25) return 'left';
  if (fx > .75) return 'right';
  return 'center';
}

/**
 * Which pages the dock should show. The tab model stays the source of truth: the pages a person keeps as tabs, plus
 * the page that is open now, which shows as a passing tab until another page replaces it.
 */
export function wantedPanels(state) {
  const open = new Set(state.tabs.map(tab => tab.id));
  const kept = (state.stripTabIds ?? []).filter(id => open.has(id));
  const ids = state.tabs.map(tab => tab.id).filter(id => kept.includes(id));
  const passing = open.has(state.activeTabId) && !ids.includes(state.activeTabId) ? state.activeTabId : null;
  return {ids: passing ? [...ids, passing] : ids, passing};
}

/** The pages a first docked start shows as tabs, and the ones that start together in a named group. */
export const FIRST_TABS = Object.freeze(['drive', 'offline', 'history', 'recycle']);
export const FIRST_GROUP = Object.freeze(['storage', 'split-storage', 'shared']);
