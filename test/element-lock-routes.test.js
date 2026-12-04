import test from 'node:test';
import assert from 'node:assert/strict';
import {LOCK_POLICIES,LockController} from '../src/renderer/features/access/locks.js';
import {lockInventory,guardLockedRoute,labelLockedResults,INPUT_ROUTES} from '../src/renderer/features/access/lock-routes.js';
import {LOCK_POLICY_CATALOG,wizardSteps,validateStep,sessionFor,placeBeside,describeLockTarget,groupSecret,generateSecret,createLockWizardModel} from '../src/renderer/features/access/lock-wizard-model.js';
import {totp} from '../src/renderer/features/access/crypto.js';

const shipped = {LOCK_POLICIES, LockController, guardLockedRoute};

test('the hand-written inventory covers all six policies and every guarded route, and is green on the shipped code', async () => {
  const rows = lockInventory();
  assert.deepEqual(rows.filter(row => row.kind === 'policy').map(row => row.id), Object.keys(LOCK_POLICIES).map(id => 'policy:' + id));
  assert.equal(Object.keys(LOCK_POLICIES).length, 6);
  for (const row of rows) assert.equal(await row.check(), true, row.id);
});

test('negative regression: removing each mechanism turns exactly its row red, restoring it turns green', async () => {
  const sabotage = {
    'route:disabled-wrapper': {...shipped, LockController: class extends LockController { intercept() { return () => {}; } }},
    'route:protected-action': {...shipped, LockController: class extends LockController { run(_id, callback, ...args) { return callback(...args); } }},
    'route:keypad-and-manual-pin': {...shipped, LockController: class extends LockController { async unlock() { return false; } }},
    'route:shared-attempt-budget': {...shipped, LockController: class extends LockController { async unlock(id, credentials) { const ok = await super.unlock(id, credentials); this.attempts.delete(id); return ok; } }},
    'route:shortcut-and-palette': {...shipped, guardLockedRoute: ({action}) => ({ran: true, result: action()})},
    'route:per-element-isolation': {...shipped, LockController: class extends LockController { async unlock(id, credentials) { const ok = await super.unlock(id, credentials); if (ok) for (const other of this.records.keys()) this.sessions.set(other, Infinity); return ok; } }},
  };
  for (const policy of Object.keys(LOCK_POLICIES)) {
    const reduced = {...LOCK_POLICIES}; delete reduced[policy];
    sabotage['policy:' + policy] = {...shipped, LOCK_POLICIES: reduced};
  }
  for (const [id, impl] of Object.entries(sabotage)) {
    const red = lockInventory(impl).find(row => row.id === id);
    assert.equal(await red.check(), false, id + ' should fail with its mechanism removed');
    const green = lockInventory().find(row => row.id === id);
    assert.equal(await green.check(), true, id + ' should pass when restored');
  }
});

test('guardLockedRoute refuses every route while locked and runs once unlocked', async () => {
  const now = 60000, controller = new LockController({now: () => now});
  await controller.set('el', 'pin', {pin: '1234'});
  for (const route of INPUT_ROUTES) {
    let ran = false, prompted = null;
    const outcome = guardLockedRoute({controller, ids: ['el'], route, action: () => { ran = true; }, openUnlock: id => { prompted = id; }});
    assert.deepEqual([outcome.ran, ran, prompted], [false, false, 'el'], route);
  }
  assert.throws(() => guardLockedRoute({controller, ids: ['el'], route: 'telepathy', action() {}}), /Unknown input route/);
  await controller.unlock('el', {pin: '1234'});
  assert.equal(guardLockedRoute({controller, ids: ['el'], route: 'palette', action: () => 7}).result, 7);
});

test('locked results stay visible and labelled, and hiding them reports how many were hidden', async () => {
  const controller = new LockController({now: () => 1}); await controller.set('a', 'password', {password: 'x'});
  const results = [{id: 'one', lockIds: ['a']}, {id: 'two'}];
  const shown = labelLockedResults(results, controller);
  assert.equal(shown.results.length, 2); assert.equal(shown.results[0].locked, true); assert.equal(shown.results[0].requiresUnlock, 'a');
  const hidden = labelLockedResults(results, controller, {hideLocked: true});
  assert.deepEqual([hidden.results.map(r => r.id), hidden.hidden], [['two'], 1]);
});

test('wizard model: six policies in contract order, ordered factor steps and session mapping', async () => {
  assert.deepEqual(LOCK_POLICY_CATALOG.map(p => p.id), ['pin', 'password', 'pin-password', 'password-totp', 'pin-totp', 'password-pin-totp']);
  assert.deepEqual(wizardSteps('password-pin-totp'), ['policy', 'factor:password', 'factor:pin', 'factor:totp', 'duration', 'confirm']);
  assert.deepEqual(wizardSteps('__proto__'), ['policy']);
  assert.deepEqual(sessionFor('once'), {duration: 0, sessionMode: 'once'});
  assert.deepEqual(sessionFor('until-close'), {duration: 0, sessionMode: 'timed'});
  assert.deepEqual(sessionFor('minutes', 30), {duration: 30, sessionMode: 'timed'});
  for (const bad of [0, 1441, 2.5, 'x']) assert.throws(() => sessionFor('minutes', bad));
  assert.equal(await validateStep('factor:pin', {pin: '123', pinConfirm: '123'}), 'Use a PIN of 4 to 12 digits.');
  assert.equal(await validateStep('factor:password', {password: 'a', passwordConfirm: 'b'}), 'The two password entries do not match.');
  const entry = {secret: generateSecret(), algorithm: 'SHA1', digits: 6, period: 30}, at = 1700000000000;
  assert.equal(await validateStep('factor:totp', {totp: entry, code: '000000'}, {now: () => at}) === null, await totp(entry, at) === '000000');
  assert.equal(await validateStep('factor:totp', {totp: entry, code: await totp(entry, at)}, {now: () => at}), null);
  assert.equal(await validateStep('confirm', {acknowledged: false}), 'Confirm the disclosure first.');
});

test('wizard model credentials revalidate every step and clear wipes everything', async () => {
  const model = createLockWizardModel();
  model.set({policy: 'pin-password', pin: '1234', pinConfirm: '1234', password: 'p', passwordConfirm: 'p', duration: 'once', acknowledged: true});
  const out = await model.credentials();
  assert.deepEqual(out, {policy: 'pin-password', credentials: {pin: '1234', password: 'p'}, duration: 0, sessionMode: 'once'});
  model.set({pinConfirm: '9999'}); await assert.rejects(model.credentials(), /PIN entries/);
  model.clear(); assert.equal(model.values.pin, undefined); assert.equal(model.values.policy, '');
});

test('placement keeps the wizard beside the anchor and inside the viewport for every corner and size', () => {
  const viewport = {width: 1280, height: 800}, panel = {width: 400, height: 500};
  assert.equal(placeBeside({left: 100, right: 200, top: 100, bottom: 140}, panel, viewport).side, 'right');
  assert.equal(placeBeside({left: 1000, right: 1200, top: 100, bottom: 140}, panel, viewport).side, 'left');
  for (const width of [320, 800, 1920]) for (const height of [480, 900]) for (const x of [0, width / 2, width - 10]) for (const y of [0, height / 2, height - 10]) {
    const place = placeBeside({left: x, right: x + 10, top: y, bottom: y + 10}, panel, {width, height});
    assert.ok(place.left >= 12 && place.left + place.width <= width - 12 + 0.001, `x ${width}x${height} ${x},${y}`);
    assert.ok(place.top >= 12, `y ${width}x${height} ${x},${y}`);
  }
  assert.equal(placeBeside(null, panel, viewport).side, 'none');
});

test('the target is named from what a person sees, and secrets are grouped for reading', () => {
  const node = (tag, attrs = {}, text = '') => ({nodeType: 1, tagName: tag.toUpperCase(), textContent: text, getAttribute: name => attrs[name] ?? null, ownerDocument: {getElementById: () => ({textContent: 'Labelled name'})}});
  assert.deepEqual(describeLockTarget(node('md-filled-button', {'aria-label': 'Export drive'})), {name: 'Export drive', kind: 'button'});
  assert.deepEqual(describeLockTarget(node('md-primary-tab', {}, '  Settings\n tab ')), {name: 'Settings tab', kind: 'tab'});
  assert.deepEqual(describeLockTarget(node('div', {'aria-labelledby': 'x'})), {name: 'Labelled name', kind: 'element'});
  assert.equal(groupSecret('ABCDEFGHIJKL'), 'ABCD EFGH IJKL');
  assert.match(generateSecret(), /^[A-Z2-7]{32}$/);
});
