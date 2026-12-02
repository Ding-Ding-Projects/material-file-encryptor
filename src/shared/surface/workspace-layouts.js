import {normalizeDock} from './workspace-dock-state.js';
const MAX_LAYOUTS = 20;
const MAX_TABS = 100;
const MAX_NAME = 64;
const MAX_RAW = 300000;
const validId = value => typeof value === 'string' && /^[a-z0-9:_-]{1,128}$/i.test(value);
const unique = values => [...new Set((Array.isArray(values) ? values : []).filter(validId))].slice(0, MAX_TABS);
const layoutName = value => typeof value === 'string' ? value.trim() : '';

function sanitizeSnapshot(candidate) {
  if (!candidate || typeof candidate !== 'object') return null;
  const order = unique(candidate.order);
  if (!order.length) return null;
  const allowed = new Set(order);
  const active = allowed.has(candidate.active) ? candidate.active : null;
  const visible = unique(candidate.visible).filter(id => allowed.has(id));
  return {order, active, visible,...(candidate.dock&&typeof candidate.dock==='object'?{dock:normalizeDock(candidate.dock)}:{})};
}

/** Stores only layout metadata; it never reads/imports vault data and does not restore a closed tab. */
export function createWorkspaceLayoutBook({storage, key}) {
  let records = [];
  try {
    const raw = storage?.getItem(key);
    if (typeof raw === 'string' && raw.length <= MAX_RAW) {
      const saved = JSON.parse(raw);
      const seen = new Set();
      if (saved?.version === 1 && Array.isArray(saved.records)) {
        records = saved.records.slice(0, MAX_LAYOUTS).flatMap(record => {
          const name = layoutName(record?.name);
          const snapshot = sanitizeSnapshot(record?.snapshot);
          if (!name || name.length > MAX_NAME || /[\u0000-\u001f\u007f]/u.test(name) || seen.has(name) || !snapshot) return [];
          seen.add(name);
          return [{name,snapshot}];
        });
      }
    }
  } catch { /* Corrupt or unavailable preferences must not prevent workspace use. */ }
  function change(next) {
    try {
      if (!storage?.setItem) return 'storage';
      storage.setItem(key, JSON.stringify({version: 1, records: next}));
    } catch { return 'storage'; }
    records = next;
    return 'ok';
  }
  return {
    names: () => records.map(record => record.name),
    save(value, candidate) {
      const name = layoutName(value), snapshot = sanitizeSnapshot(candidate);
      if (!name || name.length > MAX_NAME || /[\u0000-\u001f\u007f]/u.test(name) || !snapshot) return 'invalid';
      if (records.some(record => record.name === name)) return 'exists';
      if (records.length >= MAX_LAYOUTS) return 'limit';
      return change([...records, {name,snapshot}]);
    },
    read(name) {
      const record = records.find(item => item.name === name);
      return record ? sanitizeSnapshot(record.snapshot) : null;
    },
    remove(name) {
      return records.some(item => item.name === name) ? change(records.filter(item => item.name !== name)) : 'missing';
    }
  };
}
