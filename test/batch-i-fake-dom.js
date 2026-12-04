// A very small document for testing light-DOM surfaces without a browser. Only what the batch I surfaces use.
export class FakeNode {
  constructor(tag, doc) { this.tagName = String(tag).toUpperCase(); this.tag = tag; this.ownerDocument = doc; this.children = []; this.attributes = {}; this.dataset = {}; this.listeners = {}; this.hidden = false; this.textContent = ''; this.parent = null; this.style = {}; }
  append(...nodes) { for (const node of nodes) { const child = typeof node === 'string' ? Object.assign(new FakeNode('#text', this.ownerDocument), { textContent: node }) : node; child.parent = this; this.children.push(child); } }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this); this.parent = null; }
  setAttribute(name, value) { this.attributes[name] = String(value); if (name === 'class') this.className = String(value); if (name === 'id') this.id = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  removeAttribute(name) { delete this.attributes[name]; }
  toggleAttribute(name, force) { if (force ?? !(name in this.attributes)) this.attributes[name] = ''; else delete this.attributes[name]; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  removeEventListener(type, fn) { this.listeners[type] = (this.listeners[type] || []).filter(item => item !== fn); }
  dispatch(type, detail = {}) { for (const fn of this.listeners[type] || []) fn({ type, detail, preventDefault() { this.defaultPrevented = true; }, target: this }); }
  click() { this.dispatch('click'); }
  focus() { this.ownerDocument.activeElement = this; }
  getRootNode() { return this.ownerDocument; }
  get text() { return [this.textContent, ...this.children.map(child => child.text)].filter(Boolean).join(' '); }
  all(predicate, out = []) { if (predicate(this)) out.push(this); for (const child of this.children) child.all(predicate, out); return out; }
  find(predicate) { return this.all(predicate)[0] || null; }
  byTag(tag) { return this.all(node => node.tag === tag); }
  byClass(name) { return this.all(node => String(node.className || '').split(/\s+/).includes(name)); }
}
export function fakeDocument() {
  const doc = { activeElement: null, documentElement: null, createElement: tag => new FakeNode(tag, doc), createTextNode: text => Object.assign(new FakeNode('#text', doc), { textContent: text }) };
  doc.documentElement = new FakeNode('html', doc); doc.body = new FakeNode('body', doc);
  return doc;
}
export function memoryStorage() { const map = new Map(); return { getItem: key => map.has(key) ? map.get(key) : null, setItem: (key, value) => map.set(key, String(value)), removeItem: key => map.delete(key) }; }
