// The lock wizard has no policy select any more: it is the anchored step wizard beside the element. These tests keep
// the old guarantees (an unknown or missing policy can never create a lock, each factor appears only for its policy)
// against the new wizard mounted through the real access surface.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createAccessDocument} from './helpers/local-access-dom.js';
import {mountAccess} from '../src/renderer/features/access/index.js';

function fixture() {
  const document = createAccessDocument(), container = document.createElement('main'); document.body.append(container);
  const records = new Map(), messages = [];
  const access = mountAccess(container, {storage: {getItem: () => null, setItem() {}}, credentialStore: {get: async key => records.get(key), set: async (key, value) => records.set(key, value), delete: async key => records.delete(key)}, notify: value => messages.push(value), dataPath: 'C:\\Users\\Example\\AppData\\Roaming\\Material File Encryptor'});
  const origin = document.createElement('md-text-button'); origin.setAttribute('aria-label', 'Export drive'); document.body.append(origin);
  const wizard = () => document.body.querySelector('[data-access-wizard]');
  const press = label => wizard().querySelectorAll('*').find(node => /^MD-(FILLED|OUTLINED|TEXT)-BUTTON$/.test(node.tagName) && node.textContent === label).click();
  const field = label => wizard().querySelectorAll('md-outlined-text-field').find(node => node.getAttribute('aria-label') === label);
  const type = async (label, value) => { const node = field(label); node.value = value; await node.dispatchEvent({type: 'input', target: node}); };
  const choose = async value => { const radio = wizard().querySelectorAll('md-radio').find(node => node.getAttribute('value') === value); radio.checked = true; await radio.dispatchEvent({type: 'change', target: radio}); };
  const error = () => wizard().querySelectorAll('p').find(node => node.getAttribute('role') === 'alert').textContent;
  return {document, access, records, messages, origin, wizard, press, field, type, choose, error};
}

test('the wizard opens beside the element, names it and asks for no identifier', () => {
  const f = fixture(); try {
    f.access.openLockWizard('synthetic-target', f.origin);
    const panel = f.wizard();
    assert.ok(panel); assert.equal(panel.getAttribute('aria-modal'), 'false'); assert.equal(panel.parentNode, f.document.body);
    assert.match(panel.textContent, /Export drive · button/);
    assert.equal(panel.querySelectorAll('md-outlined-text-field').some(node => /identifier/i.test(node.getAttribute('aria-label') || '')), false);
    assert.equal(panel.querySelectorAll('md-radio').length, 6);
  } finally { f.access.destroy(); }
});

test('an unchosen policy cannot advance and nothing is created', async () => {
  const f = fixture(); try {
    f.access.openLockWizard('synthetic-target', f.origin);
    await f.press('Next');
    assert.equal(f.error(), 'Select a valid lock policy.');
    assert.equal(f.records.size, 0);
    assert.match(f.wizard().textContent, /Step 1 of 1/);
  } finally { f.access.destroy(); }
});

test('a PIN lock walks policy, PIN, duration and disclosure, then stores only a verifier', async () => {
  const f = fixture(); try {
    f.access.openLockWizard('synthetic-target', f.origin);
    await f.choose('pin'); await f.press('Next');
    assert.match(f.wizard().textContent, /Step 2 of 4/);
    assert.ok(f.wizard().querySelector('[aria-label="PIN keypad"]'));
    await f.type('PIN', '1234'); await f.type('PIN again', '9999'); await f.press('Next');
    assert.equal(f.error(), 'The two PIN entries do not match.');
    await f.type('PIN again', '1234'); await f.press('Next');
    await f.choose('minutes'); await f.type('Minutes', '5'); await f.press('Next');
    await f.press('Create lock');
    assert.equal(f.error(), 'Confirm the disclosure first.');
    assert.match(f.wizard().textContent, /just for fun/);
    assert.match(f.wizard().textContent, /AppData\\Roaming\\Material File Encryptor/);
    const check = f.wizard().querySelector('md-checkbox'); check.checked = true; await check.dispatchEvent({type: 'change'});
    await f.press('Create lock');
    const record = f.records.get('element-lock:synthetic-target');
    assert.equal(record.policy, 'pin'); assert.equal(record.duration, 5); assert.equal(record.sessionMode, 'timed');
    assert.equal(JSON.stringify(record).includes('1234'), false);
    assert.equal(f.wizard(), null);
    assert.equal(f.document.activeElement, f.origin);
  } finally { f.access.destroy(); }
});

test('changing the policy discards factors collected for the previous one', async () => {
  const f = fixture(); try {
    const handle = f.access.openLockWizard('synthetic-target', f.origin);
    await f.choose('pin-password'); await f.press('Next');
    await f.type('PIN', '1234');
    assert.equal(handle.model.values.pin, '1234');
    await f.press('Back'); await f.choose('password');
    assert.equal(handle.model.values.pin, undefined);
    assert.deepEqual(handle.model.steps(), ['policy', 'factor:password', 'duration', 'confirm']);
  } finally { f.access.destroy(); }
});

test('reopening for another element starts empty and cancel returns focus', async () => {
  const f = fixture(); try {
    const first = f.access.openLockWizard('first', f.origin);
    await f.choose('password'); await f.press('Next'); await f.type('Password', 'synthetic only');
    const other = f.document.createElement('md-outlined-button'); other.textContent = 'Second'; f.document.body.append(other);
    const second = f.access.openLockWizard('second', other);
    assert.equal(first.model.values.password, undefined);
    assert.equal(second.model.values.policy, '');
    assert.equal(f.document.body.querySelectorAll('[data-access-wizard]').length, 1);
    await f.press('Cancel');
    assert.equal(f.wizard(), null);
    assert.equal(f.document.activeElement, other);
    assert.equal(f.records.size, 0);
  } finally { f.access.destroy(); }
});
