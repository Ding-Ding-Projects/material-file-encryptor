import test from 'node:test';
import assert from 'node:assert/strict';
import { mountHomeDashboard } from '../src/renderer/features/home-dashboard/index.js';

class Node {
  constructor(tag, ownerDocument) { this.tag = tag; this.ownerDocument = ownerDocument; this.children = []; this.attributes = {}; this.listeners = {}; this.dataset = {}; this.style = { setProperty() {} }; this.disabled = false; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  addEventListener(name, fn) { (this.listeners[name] ??= []).push(fn); }
  click() { for (const listener of this.listeners.click ?? []) listener({ currentTarget: this }); }
  find(predicate) { return [ ...(predicate(this) ? [this] : []), ...this.children.flatMap(child => child?.find?.(predicate) ?? []) ]; }
}
function fixture() {
  const doc = { createElement(tag) { return new Node(tag, doc); }, createElementNS(_ns, tag) { return new Node(tag, doc); }, createTextNode(text) { return { textContent: text }; }, dispatchEvent() {} };
  const root = new Node('root', doc), removed = [];
  const home = mountHomeDashboard(root, { hooks: { removeDrive: id => removed.push(id) } });
  const buttons = () => root.find(node => node.className === 'home-drive-remove');
  return { home, buttons, removed };
}

test('Home removes any drive through the existing removal hook', () => {
  const f = fixture();
  const sessions = [
    { sessionId: 'main', driveName: 'First', driveLetter: 'D:', storageDir: 'C:\\one', locked: true, mounted: false },
    { sessionId: 'second', driveName: 'Second', driveLetter: 'E:', storageDir: 'C:\\two', locked: true, mounted: false },
    { sessionId: 'open', driveName: 'Open', driveLetter: 'F:', locked: false, mounted: true },
    { sessionId: 'recovery', driveName: 'Recovery', locked: true, mounted: false, recoveryRequired: true },
  ];
  f.home.render({ state: { sessionId: 'main', sessions } });
  const buttons = f.buttons();
  assert.equal(buttons.length, 4);
  assert.match(buttons[1].attributes['aria-label'], /Remove from list: E: Second/);
  buttons[1].click(); buttons[2].click(); buttons[3].click();
  // Removing never deletes files: an open drive is locked first and a recovering drive is forgotten.
  assert.deepEqual(f.removed, ['second', 'open', 'recovery']);
  assert.equal(buttons[2].disabled, false); assert.equal(buttons[3].disabled, false);
});

test('Home keeps removal available while a drive is busy and refuses it once the drive is gone', () => {
  const f = fixture();
  const main = { sessionId: 'main', driveName: 'First', storageDir: 'C:\\one', locked: true, mounted: false };
  const render = () => f.home.render({ state: { sessionId: 'main', sessions: [main] } });
  render(); assert.equal(f.buttons()[0].disabled, false);
  main.operation = 'mounting'; render(); assert.equal(f.buttons()[0].disabled, false);
  main.operation = null; main.storageDir = ''; render(); assert.equal(f.buttons()[0].disabled, true);
  assert.equal(f.buttons()[0].title, 'There is no drive here to remove');
});

test('Home labels the removal action in Cantonese', () => {
  const f = fixture();
  const session = { sessionId: 'second', driveName: 'Archive', driveLetter: 'E:', locked: true, mounted: false };
  f.home.render({ language: 'yue', state: { sessionId: 'second', sessions: [session] } });
  assert.match(f.buttons()[0].attributes['aria-label'], /由清單移除: E: Archive/);
});
