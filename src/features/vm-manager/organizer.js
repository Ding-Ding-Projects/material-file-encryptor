// Keeps a long list of recorded guests manageable: named groups with a label colour, pinned guests and a colour code per
// guest. This is presentation only. It never changes a machine, and a guest's group, pin or colour is dropped as soon as
// the guest is no longer recorded. Colours always carry a written name, so nothing depends on colour alone.

export const ORGANIZER_COLORS = Object.freeze([
  {id: 'red', en: 'Red', yue: '紅', hex: '#E5484D'},
  {id: 'orange', en: 'Orange', yue: '橙', hex: '#F76B15'},
  {id: 'yellow', en: 'Yellow', yue: '黃', hex: '#FFC53D'},
  {id: 'green', en: 'Green', yue: '綠', hex: '#30A46C'},
  {id: 'teal', en: 'Teal', yue: '青', hex: '#12A594'},
  {id: 'blue', en: 'Blue', yue: '藍', hex: '#0090FF'},
  {id: 'purple', en: 'Purple', yue: '紫', hex: '#8E4EC6'},
  {id: 'pink', en: 'Pink', yue: '粉紅', hex: '#D6409F'},
  {id: 'grey', en: 'Grey', yue: '灰', hex: '#8B8D98'}
]);
const COLOR_IDS = new Set(ORGANIZER_COLORS.map(color => color.id));
export const ORGANIZER_LIMITS = Object.freeze({groups: 64, nameLength: 40});
export const ORGANIZE_OPS = Object.freeze(['createGroup', 'renameGroup', 'recolorGroup', 'moveGroup', 'deleteGroup', 'assign', 'pin', 'color']);

const GUEST_ID = /^vm-[a-f0-9-]{36}$/;
const GROUP_ID = /^group-[a-z0-9]{8,32}$/;

export function emptyOrganizer() { return {schemaVersion: 1, groups: [], assignments: {}, pins: [], colors: {}}; }

function cleanName(value) {
  const name = typeof value === 'string' ? value.normalize('NFC').replace(/\s+/g, ' ').trim() : '';
  if (!name) throw new Error('Give the group a name.');
  if ([...name].length > ORGANIZER_LIMITS.nameLength) throw new Error(`A group name can be at most ${ORGANIZER_LIMITS.nameLength} characters.`);
  if (/[\u0000-\u001f\u007f]/.test(name)) throw new Error('A group name cannot contain control characters.');
  return name;
}
function color(value, fallback = null) {
  if (value === null || value === undefined || value === '') return fallback;
  if (!COLOR_IDS.has(value)) throw new Error('Unknown colour.');
  return value;
}
const sameName = (a, b) => a.localeCompare(b, undefined, {sensitivity: 'accent'}) === 0;

/** Repairs whatever was read from disk: unknown fields, broken ids, stale guests and duplicates are dropped. */
export function normalizeOrganizer(data, knownGuestIds = null) {
  const out = emptyOrganizer();
  const known = knownGuestIds ? new Set(knownGuestIds) : null;
  const keep = id => typeof id === 'string' && GUEST_ID.test(id) && (!known || known.has(id));
  for (const group of Array.isArray(data?.groups) ? data.groups : []) {
    if (out.groups.length >= ORGANIZER_LIMITS.groups || !GROUP_ID.test(group?.id ?? '') || out.groups.some(item => item.id === group.id)) continue;
    let name; try { name = cleanName(group.name); } catch { continue; }
    if (out.groups.some(item => sameName(item.name, name))) continue;
    out.groups.push({id: group.id, name, color: COLOR_IDS.has(group.color) ? group.color : 'grey'});
  }
  const groupIds = new Set(out.groups.map(group => group.id));
  for (const [guest, group] of Object.entries(data?.assignments ?? {})) if (keep(guest) && groupIds.has(group)) out.assignments[guest] = group;
  out.pins = [...new Set((Array.isArray(data?.pins) ? data.pins : []).filter(keep))];
  for (const [guest, value] of Object.entries(data?.colors ?? {})) if (keep(guest) && COLOR_IDS.has(value)) out.colors[guest] = value;
  return out;
}

/** Applies one change and returns a new organizer; the input is never modified. */
export function applyOrganize(current, change, {knownGuestIds, newId}) {
  const next = normalizeOrganizer(structuredClone(current), knownGuestIds);
  const guest = id => { if (!knownGuestIds.includes(id)) throw new Error('Unknown guest.'); return id; };
  const group = id => { const found = next.groups.find(item => item.id === id); if (!found) throw new Error('Unknown group.'); return found; };
  switch (change?.op) {
    case 'createGroup': {
      if (next.groups.length >= ORGANIZER_LIMITS.groups) throw new Error(`You can have at most ${ORGANIZER_LIMITS.groups} groups.`);
      const name = cleanName(change.name);
      if (next.groups.some(item => sameName(item.name, name))) throw new Error('A group with that name already exists.');
      const created = {id: newId(), name, color: color(change.color, 'blue')};
      if (!GROUP_ID.test(created.id)) throw new Error('Could not create a group id.');
      next.groups.push(created);
      if (change.guestId) next.assignments[guest(change.guestId)] = created.id;
      return {organizer: next, groupId: created.id};
    }
    case 'renameGroup': {
      const target = group(change.groupId), name = cleanName(change.name);
      if (next.groups.some(item => item.id !== target.id && sameName(item.name, name))) throw new Error('A group with that name already exists.');
      target.name = name; return {organizer: next};
    }
    case 'recolorGroup': { const target = group(change.groupId), value = color(change.color); if (!value) throw new Error('Choose a colour.'); target.color = value; return {organizer: next}; }
    case 'moveGroup': {
      const from = next.groups.findIndex(item => item.id === change.groupId);
      if (from < 0) throw new Error('Unknown group.');
      const to = Math.max(0, Math.min(next.groups.length - 1, from + (change.direction === 'up' ? -1 : change.direction === 'down' ? 1 : NaN)));
      if (Number.isNaN(to)) throw new Error('Move a group up or down.');
      const [moved] = next.groups.splice(from, 1); next.groups.splice(to, 0, moved); return {organizer: next};
    }
    case 'deleteGroup': {
      group(change.groupId);
      next.groups = next.groups.filter(item => item.id !== change.groupId);
      for (const [id, value] of Object.entries(next.assignments)) if (value === change.groupId) delete next.assignments[id];
      return {organizer: next};
    }
    case 'assign': {
      const id = guest(change.guestId);
      if (change.groupId === null || change.groupId === '') delete next.assignments[id]; else next.assignments[id] = group(change.groupId).id;
      return {organizer: next};
    }
    case 'pin': {
      const id = guest(change.guestId);
      next.pins = next.pins.filter(item => item !== id);
      if (change.pinned === true) next.pins.unshift(id); else if (change.pinned !== false) throw new Error('Say whether to pin or unpin.');
      return {organizer: next};
    }
    case 'color': {
      const id = guest(change.guestId), value = color(change.color);
      if (value) next.colors[id] = value; else delete next.colors[id];
      return {organizer: next};
    }
    default: throw new Error('Unsupported organizer change.');
  }
}

/**
 * Lays the guests out: pinned ones first (in pin order), then each group in its order, then the guests in no group. A pinned
 * guest is shown only under Pinned. `filter` keeps only guests in one group ('ungrouped', 'pinned' or a group id).
 */
export function arrangeGuests(guests, organizer, {filter = 'all', collapsed = []} = {}) {
  const org = normalizeOrganizer(organizer, guests.map(guest => guest.id));
  const byId = new Map(guests.map(guest => [guest.id, guest]));
  const pinned = new Set(org.pins);
  const decorate = guest => ({...guest, pinned: pinned.has(guest.id), color: org.colors[guest.id] ?? null, groupId: org.assignments[guest.id] ?? null});
  const sections = [];
  const add = (section, members) => { if (members.length || section.kind === 'group') sections.push({...section, collapsed: collapsed.includes(section.id), guests: members.map(decorate)}); };
  if (filter === 'all' || filter === 'pinned') add({id: 'pinned', kind: 'pinned'}, org.pins.map(id => byId.get(id)).filter(Boolean));
  for (const group of org.groups) if (filter === 'all' || filter === group.id) add({id: group.id, kind: 'group', name: group.name, color: group.color}, guests.filter(guest => org.assignments[guest.id] === group.id && !pinned.has(guest.id)));
  if (filter === 'all' || filter === 'ungrouped') add({id: 'ungrouped', kind: 'ungrouped'}, guests.filter(guest => !org.assignments[guest.id] && !pinned.has(guest.id)));
  return sections;
}
