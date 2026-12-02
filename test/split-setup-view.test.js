import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.HTMLElement = class {};
globalThis.document = { createElement: () => ({ attributes: {}, children: [], setAttribute() {}, append() {}, addEventListener() {} }) };
const { cheapLfsLocation, githubVerified, planPreviewRows, SPLIT_SETUP_STYLE } = await import('../src/renderer/features/split-storage/split-setup-view.js');

test('the Cheap LFS card binds to the first share location of that kind and never to a mirror', () => {
  const draft = { locations: [{ id: 'main', kind: 'folder' }, { id: 'm', kind: 'cheaplfs', role: 'mirror' }, { id: 'a', kind: 'cheaplfs', role: 'share' }, { id: 'b', kind: 'cheaplfs', role: 'share' }] };
  assert.equal(cheapLfsLocation(draft).id, 'a');
  assert.equal(cheapLfsLocation({ locations: [{ id: 'm', kind: 'cheaplfs', role: 'mirror' }] }), null);
  assert.equal(cheapLfsLocation(null), null);
});

test('Save is allowed only for a verified sign-in that may write release files', () => {
  assert.equal(githubVerified({ state: 'signed-in', canUpload: true }), true);
  assert.equal(githubVerified({ state: 'signed-in', canUpload: null }), true);
  assert.equal(githubVerified({ state: 'signed-in', canUpload: false }), false);
  for (const state of ['idle', 'waiting', 'failed', 'unavailable', 'signed-out']) assert.equal(githubVerified({ state }), false, state);
  assert.equal(githubVerified(null), false);
});

test('plan rows come from the real plan and the places, mirrors excluded', () => {
  const text = { moves: 'Parts', bytes: 'Data', bytesValue: '2.0 GiB', risk: 'Risk', name: loc => loc.label };
  const rows = planPreviewRows({ movesPending: 3, unavailableCount: 2 }, [{ id: 'main', kind: 'folder', label: 'Main', storedParts: 20 }, { id: 'h', kind: 'registry', label: 'Hub', storedParts: 8 }, { id: 'm', role: 'mirror', kind: 'folder', label: 'Mirror' }], new Map([['main', 60], ['h', 40]]), text);
  assert.deepEqual(rows.map(row => row.value), ['3', '2.0 GiB', '2', '60% · 20', '40% · 8']);
  assert.equal(rows[2].warn, true); assert.equal(rows[3].icon, 'place'); assert.equal(rows[4].icon, 'cloud');
  assert.equal(planPreviewRows({ movesPending: 0, unavailableCount: 0 }, [], new Map(), text)[2].warn, false);
});

test('the setup look uses motion tokens and has every still state', () => {
  assert.doesNotMatch(SPLIT_SETUP_STYLE, /cubic-bezier|#[0-9a-f]{3,8}\b/i);
  for (const marker of ['prefers-reduced-motion', 'data-motion=off', 'data-low-stimulation', 'forced-colors', ':hover']) assert.ok(SPLIT_SETUP_STYLE.includes(marker), marker);
});
