import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// A small element model: attributes, children, listeners and focus. Enough to drive the segmented group for real.
class FakeNode {
  constructor(tag) { this.localName = tag; this.attributes = new Map(); this.children = []; this.listeners = new Map(); this.dataset = {}; this.className = ''; this.textContent = ''; this.isConnected = true; }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; }
  removeAttribute(name) { this.attributes.delete(name); }
  hasAttribute(name) { return this.attributes.has(name); }
  append(...nodes) { this.children.push(...nodes); }
  addEventListener(type, fn) { (this.listeners.get(type) || this.listeners.set(type, []).get(type)).push(fn); }
  removeEventListener(type, fn) { this.listeners.set(type, (this.listeners.get(type) || []).filter(item => item !== fn)); }
  dispatchEvent(event) { event.currentTarget = this; for (const fn of this.listeners.get(event.type) || []) fn(event); return true; }
  focus() { globalThis.document.activeElement = this; }
}
const fakeDocument = {
  activeElement: null,
  createElement: tag => new FakeNode(tag),
  createElementNS: (_ns, tag) => new FakeNode(tag),
  defaultView: {Event: class { constructor(type, init = {}) { this.type = type; Object.assign(this, init); } }, requestAnimationFrame: fn => fn(), getComputedStyle: () => ({direction: 'ltr'})}
};
globalThis.document = fakeDocument;
const {mountSegmentedChoice} = await import('../src/renderer/features/personalization/segmented-choice.js');

function mount(value = 'comfortable') {
  const control = new FakeNode('md-outlined-select');
  control.value = value;
  const changes = [];
  control.addEventListener('change', () => changes.push(control.value));
  const group = mountSegmentedChoice(fakeDocument, {control, label: 'Density', options: [['compact', 'Compact'], ['comfortable', 'Comfortable'], ['spacious', 'Spacious']]});
  return {control, group, changes};
}
const key = (node, name) => { let prevented = false; node.dispatchEvent({type: 'keydown', key: name, preventDefault() { prevented = true; }, stopPropagation() {}}); return prevented; };

test('the group is a labelled radio group whose checked segment matches the select', () => {
  const {group} = mount('comfortable');
  assert.equal(group.root.getAttribute('role'), 'radiogroup');
  assert.equal(group.root.getAttribute('aria-label'), 'Density');
  assert.deepEqual(group.buttons.map(item => item.getAttribute('role')), ['radio', 'radio', 'radio']);
  assert.deepEqual(group.buttons.map(item => item.getAttribute('aria-checked')), ['false', 'true', 'false']);
  assert.deepEqual(group.buttons.map(item => item.tabIndex), [-1, 0, -1], 'one tab stop, on the checked segment');
});

test('clicking a segment sets the select and fires its change event once', () => {
  const {control, group, changes} = mount('comfortable');
  group.buttons[2].dispatchEvent({type: 'click'});
  assert.equal(control.value, 'spacious');
  assert.deepEqual(changes, ['spacious']);
  assert.equal(group.buttons[2].getAttribute('aria-checked'), 'true');
  group.buttons[2].dispatchEvent({type: 'click'});
  assert.deepEqual(changes, ['spacious'], 'choosing the current value changes nothing');
});

test('arrows, Home and End move the choice with wrapping; Space and Enter choose', () => {
  const {control, group} = mount('compact');
  assert.equal(key(group.buttons[0], 'ArrowLeft'), true);
  assert.equal(control.value, 'spacious');
  assert.equal(fakeDocument.activeElement, group.buttons[2]);
  key(group.buttons[2], 'Home');
  assert.equal(control.value, 'compact');
  key(group.buttons[0], 'End');
  assert.equal(control.value, 'spacious');
  key(group.buttons[2], 'ArrowRight');
  assert.equal(control.value, 'compact');
  control.value = 'compact';
  key(group.buttons[1], 'Enter');
  assert.equal(control.value, 'comfortable');
  assert.equal(key(group.buttons[1], 'a'), false, 'other keys are left alone');
});

test('a change made through the select is reflected, and a disabled select cannot be changed', () => {
  const {control, group, changes} = mount('compact');
  control.value = 'spacious';
  control.dispatchEvent({type: 'change'});
  assert.equal(group.buttons[2].getAttribute('aria-checked'), 'true');
  control.disabled = true;
  group.sync();
  group.buttons[0].dispatchEvent({type: 'click'});
  assert.equal(control.value, 'spacious');
  assert.equal(group.root.getAttribute('aria-disabled'), 'true');
  assert.deepEqual(changes, ['spacious']);
});

test('Personalization shows Look, Density and Motion as segmented groups over their selects, and cards open with an icon head', () => {
  const source = fs.readFileSync(new URL('../src/renderer/features/personalization/index.js', import.meta.url), 'utf8');
  const heads = fs.readFileSync(new URL('../src/renderer/features/personalization/section-heads.js', import.meta.url), 'utf8');
  assert.match(heads, /SEGMENTED_FIELDS = new Set\(\['Look', 'Density', 'Motion'\]\)/);
  assert.match(source, /SEGMENTED_FIELDS\.has\(label\)/);
  assert.match(source, /mountSegmentedChoice\(doc,\{control/);
  assert.match(source, /class:'local-ux-card-head'/);
  for (const line of heads.matchAll(/^\s+'([^']+\.)': '([^']+)'/gm)) assert.match(line[2], /[㐀-鿿]/u, `Cantonese for ${line[1]}`);
});
