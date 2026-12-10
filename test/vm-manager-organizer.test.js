import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { applyOrganize, arrangeGuests, normalizeOrganizer, emptyOrganizer, ORGANIZER_COLORS, ORGANIZER_LIMITS } from '../src/features/vm-manager/organizer.js';
import { createVmManagerService } from '../src/features/vm-manager/service.js';

const id = n => `vm-${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const guests = [1, 2, 3, 4].map(n => ({ id: id(n), name: 'Guest ' + n }));
const known = guests.map(guest => guest.id);
let counter = 0;
const newId = () => 'group-' + String(++counter).padStart(8, 'a');
const apply = (org, change) => applyOrganize(org, change, { knownGuestIds: known, newId });

test('groups are created with unique names, a colour, and can take a first guest', () => {
  let { organizer, groupId } = apply(emptyOrganizer(), { op: 'createGroup', name: '  Domain   lab ', color: 'teal', guestId: id(1) });
  assert.equal(organizer.groups[0].name, 'Domain lab');
  assert.equal(organizer.groups[0].color, 'teal');
  assert.equal(organizer.assignments[id(1)], groupId);
  assert.throws(() => apply(organizer, { op: 'createGroup', name: 'domain lab' }), /already exists/);
  assert.throws(() => apply(organizer, { op: 'createGroup', name: '' }), /name/);
  assert.throws(() => apply(organizer, { op: 'createGroup', name: 'x'.repeat(ORGANIZER_LIMITS.nameLength + 1) }), /at most/);
  assert.throws(() => apply(organizer, { op: 'createGroup', name: 'Ok', color: 'chartreuse' }), /Unknown colour/);
});

test('rename, recolour, reorder and delete keep machines safe', () => {
  let org = apply(emptyOrganizer(), { op: 'createGroup', name: 'A', color: 'red' }).organizer;
  const b = apply(org, { op: 'createGroup', name: 'B' }); org = b.organizer;
  org = apply(org, { op: 'assign', guestId: id(2), groupId: b.groupId }).organizer;
  org = apply(org, { op: 'renameGroup', groupId: b.groupId, name: 'Linux servers' }).organizer;
  org = apply(org, { op: 'recolorGroup', groupId: b.groupId, color: 'purple' }).organizer;
  org = apply(org, { op: 'moveGroup', groupId: b.groupId, direction: 'up' }).organizer;
  assert.deepEqual(org.groups.map(group => group.name), ['Linux servers', 'A']);
  assert.throws(() => apply(org, { op: 'renameGroup', groupId: b.groupId, name: 'a' }), /already exists/);
  org = apply(org, { op: 'deleteGroup', groupId: b.groupId }).organizer;
  assert.equal(org.groups.length, 1);
  assert.equal(org.assignments[id(2)], undefined, 'a deleted group frees its machines');
});

test('pins and colour codes', () => {
  let org = apply(emptyOrganizer(), { op: 'pin', guestId: id(3), pinned: true }).organizer;
  org = apply(org, { op: 'pin', guestId: id(1), pinned: true }).organizer;
  assert.deepEqual(org.pins, [id(1), id(3)], 'the newest pin comes first');
  org = apply(org, { op: 'pin', guestId: id(1), pinned: false }).organizer;
  assert.deepEqual(org.pins, [id(3)]);
  org = apply(org, { op: 'color', guestId: id(4), color: 'orange' }).organizer;
  assert.equal(org.colors[id(4)], 'orange');
  org = apply(org, { op: 'color', guestId: id(4), color: null }).organizer;
  assert.equal(org.colors[id(4)], undefined);
  assert.throws(() => apply(org, { op: 'pin', guestId: id(9), pinned: true }), /Unknown guest/);
  assert.throws(() => apply(org, { op: 'pin', guestId: id(1), pinned: 'yes' }), /pin or unpin/);
  assert.throws(() => apply(org, { op: 'explode' }), /Unsupported/);
});

test('the list shows pinned first, then groups in order, then machines in no group', () => {
  let org = apply(emptyOrganizer(), { op: 'createGroup', name: 'Lab', color: 'green', guestId: id(2) }).organizer;
  const empty = apply(org, { op: 'createGroup', name: 'Empty' }); org = empty.organizer;
  org = apply(org, { op: 'pin', guestId: id(2), pinned: true }).organizer;
  org = apply(org, { op: 'assign', guestId: id(3), groupId: org.groups[0].id }).organizer;
  const sections = arrangeGuests(guests, org);
  assert.deepEqual(sections.map(section => section.kind + ':' + section.guests.map(guest => guest.name).join(',')), ['pinned:Guest 2', 'group:Guest 3', 'group:', 'ungrouped:Guest 1,Guest 4']);
  assert.equal(sections[0].guests[0].pinned, true);
  assert.deepEqual(arrangeGuests(guests, org, { filter: empty.groupId }).map(section => section.name), ['Empty']);
  assert.deepEqual(arrangeGuests(guests, org, { filter: 'ungrouped' })[0].guests.map(guest => guest.name), ['Guest 1', 'Guest 4']);
  assert.equal(arrangeGuests(guests, org, { collapsed: ['pinned'] })[0].collapsed, true);
});

test('damaged or stale data is repaired, never trusted', () => {
  const org = normalizeOrganizer({ groups: [{ id: 'group-aaaaaaaa', name: 'Ok', color: 'nope' }, { id: 'bad', name: 'x' }, { id: 'group-bbbbbbbb', name: 'ok' }], assignments: { [id(1)]: 'group-aaaaaaaa', [id(9)]: 'group-aaaaaaaa', [id(2)]: 'missing' }, pins: [id(1), id(1), id(9), 'junk'], colors: { [id(1)]: 'blue', [id(2)]: 'plaid' } }, known);
  assert.deepEqual(org.groups, [{ id: 'group-aaaaaaaa', name: 'Ok', color: 'grey' }]);
  assert.deepEqual(org.assignments, { [id(1)]: 'group-aaaaaaaa' });
  assert.deepEqual(org.pins, [id(1)]);
  assert.deepEqual(org.colors, { [id(1)]: 'blue' });
  assert.ok(ORGANIZER_COLORS.every(color => color.en && color.yue), 'every colour has a written name in both languages');
});

test('the service stores the organizer beside the records and drops removed guests', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mfe-vm-org-'));
  await fs.mkdir(path.join(dir, 'virtual-machines'), { recursive: true });
  await fs.writeFile(path.join(dir, 'virtual-machines', 'records.json'), JSON.stringify({ schemaVersion: 1, guests: [{ id: id(1), name: 'One' }, { id: id(2), name: 'Two' }] }));
  const service = createVmManagerService({ platform: 'win32', dataDirectory: dir, runCli: async () => ({}), powershell: async () => '', vault: {} });
  const created = await service.dispatch('organize', { op: 'createGroup', name: 'Lab', color: 'blue', guestId: id(1) });
  await service.dispatch('organize', { op: 'pin', guestId: id(2), pinned: true });
  assert.match(created.groupId, /^group-[a-f0-9]{16}$/);
  const stored = JSON.parse(await fs.readFile(path.join(dir, 'virtual-machines', 'organizer.json'), 'utf8'));
  assert.equal(stored.assignments[id(1)], created.groupId);
  assert.deepEqual(stored.pins, [id(2)]);
  await assert.rejects(service.dispatch('organize', { op: 'pin', guestId: id(1), pinned: true, extra: 1 }), /Unsupported/);
  const read = await service.dispatch('organizer', {});
  assert.equal(read.organizer.groups[0].name, 'Lab');
  assert.equal(read.colors.length, ORGANIZER_COLORS.length);
  await Promise.all([1, 2, 3].map(n => service.dispatch('organize', { op: 'createGroup', name: 'Parallel ' + n })));
  assert.equal((await service.dispatch('organizer', {})).organizer.groups.length, 4, 'quick changes never lose one another');
});
