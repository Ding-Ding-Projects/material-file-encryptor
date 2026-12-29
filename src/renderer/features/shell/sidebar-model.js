const STORAGE_KEY = 'mfe.sidebar.v1';
const MAX_LENGTH = 256 * 1024;
const CUSTOM_ID = /^custom-[1-9]\d{0,8}$/;

function validName(value) {
  if (typeof value !== 'string') return null;
  const name = value.trim();
  return name && name.length <= 48 && !/[\p{Cc}\u2028\u2029\u202a-\u202e\u2066-\u2069]/u.test(name)
    ? name : null;
}

function copyGroups(groups) {
  return groups.map(({id, name, entries}) => ({id, name, entries: [...entries]}));
}

// The current catalogue owns entry identities. A saved layout only controls placement and names.
function reconcile(defaults, saved) {
  const builtinIds = new Set(defaults.map(group => group.id));
  const remaining = new Set(defaults.flatMap(group => group.entries));
  const groups = new Map();
  for (const group of saved) {
    const id = group?.id;
    if (typeof id !== 'string' || groups.has(id) || !Array.isArray(group.entries)) continue;
    const name = validName(group.name);
    if (!builtinIds.has(id) && !(CUSTOM_ID.test(id) && name)) continue;
    groups.set(id, {id, name, entries: group.entries.filter(entry => remaining.delete(entry))});
  }

  // Restore missing tools in catalogue order. Leave deliberately removed empty categories absent.
  for (const {id, name, entries} of defaults) {
    const missing = entries.filter(entry => remaining.delete(entry));
    if (!missing.length) continue;
    if (!groups.has(id)) groups.set(id, {id, name, entries: []});
    groups.get(id).entries.push(...missing);
  }
  return [...groups.values()];
}

export function loadSidebar(defaults, storage) {
  try {
    const raw = (storage ?? globalThis.localStorage).getItem(STORAGE_KEY);
    if (raw && raw.length <= MAX_LENGTH) {
      const saved = JSON.parse(raw);
      if (Array.isArray(saved)) return reconcile(defaults, saved);
    }
  } catch {
    // A blocked storage getter or damaged JSON must not prevent navigation.
  }
  return copyGroups(defaults);
}

export function saveSidebar(groups, storage) {
  const raw = JSON.stringify(groups);
  if (raw.length > MAX_LENGTH) throw new RangeError('Sidebar layout is too large');
  (storage ?? globalThis.localStorage).setItem(STORAGE_KEY, raw);
}

export function moveGroup(groups, id, delta) {
  const index = groups.findIndex(group => group.id === id);
  const target = index + delta;
  if (index < 0 || !Number.isInteger(delta) || !delta || target < 0 || target >= groups.length) return groups;
  const next = [...groups];
  next.splice(target, 0, ...next.splice(index, 1));
  return next;
}

// The insertion index is relative to the destination after removing the entry.
export function moveEntry(groups, entryId, targetGroupId, targetIndex) {
  const source = groups.findIndex(group => group.entries.includes(entryId));
  const target = groups.findIndex(group => group.id === targetGroupId);
  if (source < 0 || target < 0 || !Number.isInteger(targetIndex)) return groups;
  const index = groups[source].entries.indexOf(entryId);
  const limit = groups[target].entries.length - (source === target ? 1 : 0);
  if (targetIndex < 0 || targetIndex > limit || (source === target && index === targetIndex)) return groups;
  const next = copyGroups(groups);
  next[source].entries.splice(index, 1);
  next[target].entries.splice(targetIndex, 0, entryId);
  return next;
}

export function addGroup(groups, value) {
  const name = validName(value);
  if (!name) return groups;
  const ids = new Set(groups.map(group => group.id));
  let index = 1;
  while (ids.has('custom-' + index)) index++;
  return [...groups, {id: 'custom-' + index, name, entries: []}];
}

export function renameGroup(groups, id, value) {
  const name = validName(value);
  const current = groups.find(group => group.id === id);
  if (!name || !current || current.name === name) return groups;
  return groups.map(group => group === current ? {...group, name} : group);
}

export function removeGroup(groups, id) {
  const current = groups.find(group => group.id === id);
  if (!current || current.entries.length) return groups;
  return groups.filter(group => group !== current);
}
