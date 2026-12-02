import {createWorkspaceLayoutBook} from './workspace-layouts.js';

const VERSION = 1;
const text = (value, limit = 256) => String(value ?? '').slice(0, limit);
const escapeLiteral = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const copy = value => JSON.parse(JSON.stringify(value));
// Callers must supply non-sensitive messages. This is a best-effort additional
// redaction layer, not a substitute for that boundary.
const notificationText = (value, limit) => text(value, limit).replace(/\b(password|passwd|secret|token|api[_ -]?key|authorization)\b\s*[:=]\s*(?:Bearer\s+[^\s,;]+|"[^"]*"|'[^']*'|[^\s,;]+)/gi, '$1=[redacted]').slice(0, limit);

export function createMatcher(query = '', { regex = false, flags = 'i' } = {}) {
  const pattern = String(query ?? '');
  if (pattern.length > 512) return { valid: false, error: 'Pattern exceeds 512 characters.', test: () => false };
  if (!/^(?:i?u?|u?i?)$/.test(flags)) return { valid: false, error: 'Only i and u flags are supported.', test: () => false };
  try {
    // Synchronous matching deliberately accepts a conservative subset. Full
    // expressions belong in the isolated worker used by the expression editor.
    if (regex) {
      if (/\\(?:[1-9]|k[<{])|\(\?(?!:)/.test(pattern)) throw new Error('Backreferences and lookaround require isolated evaluation.');
      const syntax = pattern.replace(/\\./g, '').replace(/\[(?:\\.|[^\]\\])*\]/g, 'x').replace(/\(\?:/g, '(');
      if (/\)[*+?{]/.test(syntax)) throw new Error('Repeated groups require isolated evaluation.');
      if ((syntax.match(/[*+?]|\{[^}]*\}/g) ?? []).length > 1) throw new Error('Multiple repetitions require isolated evaluation.');
      for (const repetition of syntax.matchAll(/\{(\d+)(?:,(\d*))?\}/g)) {
        if (Number(repetition[1]) > 1000 || (repetition[2] && Number(repetition[2]) > 1000)) throw new Error('Repetition exceeds the safe limit.');
      }
    }
    const expression = new RegExp(regex ? pattern : escapeLiteral(pattern), flags);
    return { valid: true, error: null, test: value => expression.test(text(value, 4096)) };
  } catch (error) {
    return { valid: false, error: error.message, test: () => false };
  }
}

export function buildPattern(tokens = [], { anchorStart = false, anchorEnd = false } = {}) {
  const body = tokens.map(token => {
    if (typeof token === 'string') return escapeLiteral(token);
    if (token?.type === 'literal') return escapeLiteral(String(token.value ?? ''));
    if (token?.type === 'raw') return String(token.value ?? '');
    if (token?.type === 'alternative') return `(?:${(token.values ?? []).map(value => escapeLiteral(String(value))).join('|')})`;
    throw new TypeError('Unsupported pattern token.');
  }).join('');
  return `${anchorStart ? '^' : ''}${body}${anchorEnd ? '$' : ''}`;
}

export function createSurfaceModel({ storage, storageKey = 'surface-state', tabs = [] } = {}) {
  const canonicalTabs = new Map();
  const sanitizeTab = tab => ({ id: text(tab.id, 128), label: canonicalTabs.get(tab.id) ?? text(tab.label), group: text(tab.group, 128), pinned: tab.pinned === true });
  const uniqueTabs = values => {
    const seen = new Set();
    return values.filter(tab => tab && typeof tab.id === 'string' && tab.id && tab.id.length <= 128 && !seen.has(tab.id) && seen.add(tab.id)).slice(0, 100).map(sanitizeTab);
  };
  const validId = id => typeof id === 'string' && id.length > 0 && id.length <= 128;
  const groupColor = value => typeof value === 'string' && /^[a-z]{1,20}$/.test(value) ? { color: value } : {};
  const sanitizeNotification = item => ({ progress: item.progress && Number.isFinite(Number(item.progress.value)) ? {value:Math.max(0,Math.min(100,Number(item.progress.value))),label:notificationText(item.progress.label,256)} : null, recovery: (Array.isArray(item.recovery)?item.recovery:[]).filter(action=>action&&/^[a-zA-Z0-9:_-]{1,128}$/.test(action.id)).slice(0,4).map(action=>({id:action.id,label:notificationText(action.label,256)})), id: item.id, title: notificationText(item.title, 256), message: notificationText(item.message, 4096), level: ['info', 'success', 'warning', 'error'].includes(item.level) ? item.level : 'info', read: item.read === true, createdAt: new Date(item.createdAt).toISOString() });
  const defaults = uniqueTabs(tabs);
  if (!defaults.length) defaults.push({ id: 'home', label: 'Home', group: '', pinned: false });
  let state = { notificationFormat: 2, notificationAudio: false, droppedLegacyNotifications: 0, version: VERSION, tabs: defaults, activeTabId: defaults[0].id, closedTabs: [], closedTabIds: [], offeredTabIds: [], stripTabIds: [], lockedTabIds: [], groups: [], notifications: [] };
  try {
    const raw = storage?.getItem(storageKey);
    if (raw && raw.length <= 2097152) {
      const saved = JSON.parse(raw);
      if (saved.version === VERSION && Array.isArray(saved.tabs)) {
        const restored = uniqueTabs(saved.tabs);
        if (restored.length) {
          state.tabs = restored;
          // Audio requires a new user gesture in each browser session.
          state.activeTabId = restored.some(tab => tab.id === saved.activeTabId) ? saved.activeTabId : restored[0].id;
          state.closedTabs = uniqueTabs(Array.isArray(saved.closedTabs) ? saved.closedTabs : []).filter(tab => !restored.some(open => open.id === tab.id)).slice(-20);
          state.closedTabIds = [...new Set([...(Array.isArray(saved.closedTabIds)?saved.closedTabIds:[]),...state.closedTabs.map(tab=>tab.id)])].filter(id=>validId(id)&&!restored.some(tab=>tab.id===id)).slice(-100);
          // Destinations already offered to this person. A saved state from before this list existed offers everything again once.
          state.offeredTabIds = [...new Set(Array.isArray(saved.offeredTabIds) ? saved.offeredTabIds : [])].filter(validId).slice(-500);
          // Pages the person opened as tabs in the title bar. Every page stays reachable from the navigation tree either way.
          state.stripTabIds = [...new Set(Array.isArray(saved.stripTabIds) ? saved.stripTabIds : [])].filter(id => validId(id) && restored.some(tab => tab.id === id)).slice(0, 100);
          // A locked tab stays where it is and refuses to close until it is unlocked.
          state.lockedTabIds = [...new Set(Array.isArray(saved.lockedTabIds) ? saved.lockedTabIds : [])].filter(id => validId(id) && restored.some(tab => tab.id === id)).slice(0, 100);
          const groupIds = new Set();
          state.groups = (Array.isArray(saved.groups) ? saved.groups : []).filter(group => group && validId(group.id) && !groupIds.has(group.id) && groupIds.add(group.id)).slice(0, 100).map(group => ({ id: group.id, label: text(group.label), collapsed: group.collapsed === true, ...groupColor(group.color) }));
          const notificationIds = new Set();
          state.droppedLegacyNotifications = saved.notificationFormat === 2 ? 0 : (Array.isArray(saved.notifications) ? saved.notifications.length : 0);
          state.notifications = (saved.notificationFormat === 2 && Array.isArray(saved.notifications) ? saved.notifications : []).filter(item => item && validId(item.id) && typeof item.createdAt === 'string' && Number.isFinite(Date.parse(item.createdAt)) && !notificationIds.has(item.id) && notificationIds.add(item.id)).slice(-200).map(sanitizeNotification);
        }
      }
    }
  } catch { /* Invalid or inaccessible storage leaves the safe defaults active. */ }
  for (const tab of [...state.tabs, ...state.closedTabs]) {
    if (tab.group && !state.groups.some(group => group.id === tab.group)) {
      if (state.groups.length < 100) state.groups.push({ id: tab.group, label: tab.group, collapsed: false });
      else tab.group = '';
    }
  }
  let sequence = 0;
  const persist = () => {
    try { storage?.setItem(storageKey, JSON.stringify(state)); } catch { /* State remains usable when storage is full. */ }
  };
  // Persist the format migration before a caller can add a new canonical record.
  persist();
  const tabById = id => state.tabs.find(tab => tab.id === id);
  const ensureGroup = id => {
    if (!id || state.groups.some(group => group.id === id)) return true;
    if (!validId(id) || state.groups.length >= 100) return false;
    state.groups.push({ id, label: id, collapsed: false }); return true;
  };
  const closeTab = id => {
    const index = state.tabs.findIndex(tab => tab.id === id);
    if (index < 0 || state.tabs.length === 1 || state.tabs[index].pinned || state.lockedTabIds.includes(id)) return false;
    state.closedTabs.push(state.tabs.splice(index, 1)[0]);
    state.closedTabIds = [...state.closedTabIds.filter(closed=>closed!==id),id].slice(-100);
    state.stripTabIds = state.stripTabIds.filter(item => item !== id);
    state.closedTabs = state.closedTabs.slice(-20);
    if (state.activeTabId === id) state.activeTabId = state.tabs[Math.min(index, state.tabs.length - 1)].id;
    persist(); return true;
  };
  const closeTabs = ids => Array.isArray(ids) ? [...new Set(ids)].filter(closeTab) : [];
  const matchRows = (rows, query, options, label) => {
    const matcher = createMatcher(query, options);
    return matcher.valid ? copy(rows.filter(row => matcher.test(label(row)))) : [];
  };
  let readDock=null, writeDock=null;
  const layouts = createWorkspaceLayoutBook({storage, key: `${storageKey}:layouts`});
  const canonicalOpenTab = id => canonicalTabs.has(id) && Boolean(tabById(id));
  return {
    getState: () => copy(state),
    getWorkspaceLayouts: () => layouts.names(),
    hasOpenTab: id => Boolean(tabById(id)),
    getDockGroups: () => state.groups.map(({id,label})=>({id,label,ids:state.tabs.filter(tab=>tab.group===id).map(tab=>tab.id)})),
    setWorkspaceDock(read,write){readDock=read;writeDock=write;},
    saveWorkspaceLayout(name) {
      const order = state.tabs.map(tab => tab.id).filter(canonicalOpenTab);
      return layouts.save(name, {order, visible: state.stripTabIds, active: state.activeTabId,dock:readDock?.()});
    },
    restoreWorkspaceLayout(name) {
      const layout = layouts.read(name);
      if (!layout) return false;
      const order = layout.order.filter(canonicalOpenTab);
      if (!order.length) return false;
      const described = new Set(order);
      // Preserve any currently open tabs not in this snapshot, and all closed tabs, groups and permissions.
      state.tabs = [...order.map(tabById), ...state.tabs.filter(tab => !described.has(tab.id))];
      state.stripTabIds = [...layout.visible.filter(id => described.has(id)), ...state.stripTabIds.filter(id => !described.has(id))];
      if (described.has(layout.active)) state.activeTabId = layout.active;
      if(layout.dock)writeDock?.(layout.dock);
      persist();
      return true;
    },
    removeWorkspaceLayout: name => layouts.remove(name),
    registerCanonicalTab(id,label) {
      if(!validId(id)||typeof label!=='string')return false;
      const canonical=text(label);canonicalTabs.set(id,canonical);
      for(const tab of [...state.tabs,...state.closedTabs])if(tab.id===id)tab.label=canonical;
      persist();return true;
    },
    /** Shows pages as tabs in the title bar strip. Opens each page first when needed. Returns the ids now in the strip. */
    addToStrip(ids) {
      for (const id of [...new Set(Array.isArray(ids) ? ids : [ids])]) {
        if (!validId(id) || !tabById(id) || state.stripTabIds.includes(id) || state.stripTabIds.length >= 100) continue;
        state.stripTabIds.push(id);
      }
      persist(); return [...state.stripTabIds];
    },
    /** Removes a page from the title bar strip. The page itself stays open and reachable from the navigation tree. */
    removeFromStrip(id) { if (state.lockedTabIds.includes(id)) return false; const before = state.stripTabIds.length; state.stripTabIds = state.stripTabIds.filter(item => item !== id); if (before === state.stripTabIds.length) return false; persist(); return true; },
    /** Locks or unlocks an open page. A locked page refuses every close route. */
    lockTab(id, locked = true) {
      if (!tabById(id) || state.lockedTabIds.includes(id) === !!locked) return false;
      state.lockedTabIds = locked ? [...state.lockedTabIds, id] : state.lockedTabIds.filter(item => item !== id);
      persist(); return true;
    },
    /** Puts the named open pages into this order, using the places they already take. Other pages keep theirs. */
    orderTabs(ids) {
      const wanted = [...new Set(Array.isArray(ids) ? ids : [])].filter(tabById), places = [];
      state.tabs.forEach((tab, index) => { if (wanted.includes(tab.id)) places.push(index); });
      const rows = wanted.map(tabById);
      if (places.every((place, index) => state.tabs[place] === rows[index])) return false;
      places.forEach((place, index) => { state.tabs[place] = rows[index]; });
      persist(); return true;
    },
    /** Records destinations as offered, so a later load opens only destinations that are new. Returns the newly recorded ids. */
    markTabsOffered(ids) {
      const added = [...new Set(Array.isArray(ids) ? ids : [])].filter(id => validId(id) && !state.offeredTabIds.includes(id));
      if (!added.length) return [];
      state.offeredTabIds = [...state.offeredTabIds, ...added].slice(-500);
      persist(); return added;
    },
    openTab(tab) {
      if (!tab || typeof tab.id !== 'string' || !tab.id || tab.id.length > 128) return null;
      if (!tabById(tab.id)) {
        if (state.tabs.length >= 100) return null;
        if (!ensureGroup(text(tab.group, 128))) return null;
        state.tabs.push(sanitizeTab(tab));
      }
      state.closedTabs = state.closedTabs.filter(closed => closed.id !== tab.id);
      state.closedTabIds = state.closedTabIds.filter(closed=>closed!==tab.id);
      state.activeTabId = tab.id; persist(); return tab.id;
    },
    activateTab(id) { if (!tabById(id)) return false; state.activeTabId = id; persist(); return true; },
    closeTab,
    closeTabs,
    closeOtherTabs(id) { return tabById(id) ? closeTabs(state.tabs.filter(tab => tab.id !== id).map(tab => tab.id)) : []; },
    closeTabsToRight(id) { const index = state.tabs.findIndex(tab => tab.id === id); return index >= 0 ? closeTabs(state.tabs.slice(index + 1).map(tab => tab.id)) : []; },
    moveTab(id, index) { const oldIndex = state.tabs.findIndex(tab => tab.id === id); if (oldIndex < 0 || !Number.isInteger(index)) return false; const [tab] = state.tabs.splice(oldIndex, 1); state.tabs.splice(Math.max(0, Math.min(index, state.tabs.length)), 0, tab); persist(); return true; },
    restoreTab() { if (state.tabs.length >= 100) return null; const tab = state.closedTabs.pop(); if (!tab) return null; state.closedTabIds=state.closedTabIds.filter(id=>id!==tab.id);state.tabs.push(tab); state.activeTabId = tab.id; persist(); return tab.id; },
    pinTab(id, pinned = true) { const tab = tabById(id); if (!tab) return false; tab.pinned = !!pinned; persist(); return true; },
    groupTab(id, group) { const tab = tabById(id); const groupId = text(group, 128); if (!tab || !ensureGroup(groupId)) return false; tab.group = groupId; persist(); return true; },
    createGroup(group) { if (!group || !validId(group.id) || state.groups.some(item => item.id === group.id) || state.groups.length >= 100) return null; state.groups.push({ id: group.id, label: text(group.label), collapsed: group.collapsed === true, ...groupColor(group.color) }); persist(); return group.id; },
    /** Gives a group one of the named colours, or none. */
    colorGroup(id, color) { const group = state.groups.find(item => item.id === id); if (!group) return false; delete group.color; Object.assign(group, groupColor(color)); persist(); return true; },
    renameGroup(id, label) { const group = state.groups.find(item => item.id === id); if (!group) return false; group.label = text(label); persist(); return true; },
    collapseGroup(id, collapsed = true) { const group = state.groups.find(item => item.id === id); if (!group) return false; group.collapsed = !!collapsed; persist(); return true; },
    removeGroup(id, { ungroup = true } = {}) { if (!state.groups.some(group => group.id === id)) return false; const members = [...state.tabs, ...state.closedTabs].filter(tab => tab.group === id); if (members.length && !ungroup) return false; for (const tab of members) tab.group = ''; state.groups = state.groups.filter(group => group.id !== id); persist(); return true; },
    searchTabs: (query, options) => matchRows(state.tabs, query, options, tab => `${tab.label} ${tab.group}`),
    addNotification(input = {}) {
      let id;
      do { id = `notification-${++sequence}`; } while (state.notifications.some(item => item.id === id));
      state.notifications.push(sanitizeNotification({ ...input, id, read: false, createdAt: new Date().toISOString() }));
      state.notifications = state.notifications.slice(-200); persist(); return id;
    },
    setNotificationAudio(enabled) {state.notificationAudio=enabled===true;persist();return state.notificationAudio;},
    updateNotification(id,patch={}) {const index=state.notifications.findIndex(item=>item.id===id);if(index<0)return false;const previous=state.notifications[index];state.notifications[index]=sanitizeNotification({...previous,...patch,id:previous.id,createdAt:previous.createdAt,read:previous.read});persist();return true;},
    readNotifications(ids,read=true) {if(!Array.isArray(ids))return 0;let changed=0;for(const item of state.notifications)if(ids.includes(item.id)){item.read=!!read;changed++;}persist();return changed;},
    dismissNotifications(ids) {if(!Array.isArray(ids))return 0;const count=state.notifications.length;state.notifications=state.notifications.filter(item=>!ids.includes(item.id));persist();return count-state.notifications.length;},
    readNotification(id, read = true) { const item = state.notifications.find(row => row.id === id); if (!item) return false; item.read = !!read; persist(); return true; },
    dismissNotification(id) { const length = state.notifications.length; state.notifications = state.notifications.filter(row => row.id !== id); if (length === state.notifications.length) return false; persist(); return true; },
    filterNotifications(query = '', options = {}) { return matchRows(state.notifications.filter(row => !options.unreadOnly || !row.read), query, options, row => `${row.title} ${row.message} ${row.level}`); },
    exportNotifications(format = 'json') {
      if (format === 'json') return JSON.stringify(state.notifications, null, 2);
      if (format !== 'csv') throw new TypeError('Unsupported export format.');
      const cell = value => `"${String(value).replace(/^\s*[=+@-]/, "'$&").replace(/"/g, '""')}"`;
      const fields = ['id', 'title', 'message', 'level', 'read', 'createdAt', 'progress', 'recovery'];
      return [fields.join(','), ...state.notifications.map(row => fields.map(field => cell(typeof row[field] === 'object' ? JSON.stringify(row[field]) : row[field])).join(','))].join('\r\n');
    }
  };
}
