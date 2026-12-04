// A small DOM stand-in for the menu, palette and panel tests. It supports what those modules touch: attributes,
// classes, children, simple selectors (tag names, .class, [attr], comma lists), events, focus and clicks.
export class FakeNode {
  constructor(tag, doc) {
    this.localName = String(tag).toLowerCase(); this.nodeType = 1; this.ownerDocument = doc; this.attributes = new Map();
    this.children = []; this.parentNode = null; this.listeners = new Map(); this.textContent = ''; this.dataset = {};
    const classes = new Set(); this.classes = classes;
    this.classList = { add: (...names) => names.forEach(name => classes.add(name)), remove: (...names) => names.forEach(name => classes.delete(name)), contains: name => classes.has(name), toggle: (name, force) => { const on = force ?? !classes.has(name); if (on) classes.add(name); else classes.delete(name); return on; } };
    const style = {}; style.setProperty = (key, value) => { style[key] = value; }; this.style = style;
    this.isConnected = true; this.focused = 0;
  }
  set className(value) { this.classes.clear(); for (const name of String(value).split(/\s+/).filter(Boolean)) this.classes.add(name); }
  get className() { return [...this.classes].join(' '); }
  get firstChild() { return this.children[0] || null; }
  append(...nodes) { for (const node of nodes) { if (node && typeof node === 'object') { node.parentNode = this; this.children.push(node); } } }
  remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(child => child !== this); this.parentNode = null; }
  setAttribute(key, value) { this.attributes.set(key, String(value)); }
  getAttribute(key) { return this.attributes.has(key) ? this.attributes.get(key) : null; }
  hasAttribute(key) { return this.attributes.has(key); }
  removeAttribute(key) { this.attributes.delete(key); }
  toggleAttribute(key, force) { const on = force ?? !this.attributes.has(key); if (on) this.attributes.set(key, ''); else this.attributes.delete(key); return on; }
  addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, []); this.listeners.get(type).push(fn); }
  removeEventListener(type, fn) { this.listeners.set(type, (this.listeners.get(type) || []).filter(item => item !== fn)); }
  dispatchEvent(event) { try { if (!event.target) event.target = this; } catch {} for (const fn of this.listeners.get(event.type) || []) fn.call(this, event); return !event.defaultPrevented; }
  click() { this.dispatchEvent({ type: 'click', stopPropagation() {}, preventDefault() { this.defaultPrevented = true; } }); }
  focus() { this.focused++; if (this.ownerDocument) this.ownerDocument.activeElement = this; }
  contains(node) { for (let current = node; current; current = current.parentNode) if (current === this) return true; return false; }
  closest(selector) { for (let current = this; current && current.nodeType === 1; current = current.parentNode) if (matches(current, selector)) return current; return null; }
  matches(selector) { return matches(this, selector); }
  getRootNode() { let node = this; while (node.parentNode) node = node.parentNode; return node; }
  querySelectorAll(selector) { const out = []; const walk = node => { for (const child of node.children || []) { if (matches(child, selector)) out.push(child); walk(child); } }; walk(this); return out; }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  getBoundingClientRect() { return this.rect || { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; }
}
export function matches(node, selector) {
  return String(selector).split(',').map(part => part.trim()).some(part => {
    if (!part) return false;
    const attr = /^([a-z0-9-]*)\[([a-z-]+)(?:=([^\]]+))?\]$/i.exec(part);
    if (attr) return (!attr[1] || node.localName === attr[1]) && node.hasAttribute?.(attr[2]) && (attr[3] === undefined || node.getAttribute(attr[2]) === attr[3].replace(/^['"]|['"]$/g, ''));
    const cls = /^([a-z0-9-]*)\.([a-z0-9-]+)$/i.exec(part);
    if (cls) return (!cls[1] || node.localName === cls[1]) && node.classList?.contains(cls[2]);
    return node.localName === part.toLowerCase();
  });
}
export function fakeDocument() {
  const listeners = new Map();
  const doc = {
    activeElement: null,
    createElement: tag => new FakeNode(tag, doc),
    createElementNS: (_ns, tag) => new FakeNode(tag, doc),
    addEventListener(type, fn) { if (!listeners.has(type)) listeners.set(type, []); listeners.get(type).push(fn); },
    removeEventListener(type, fn) { listeners.set(type, (listeners.get(type) || []).filter(item => item !== fn)); },
    fire(type, event) { for (const fn of listeners.get(type) || []) fn(event); },
    listeners,
    documentElement: null, head: null, body: null,
    defaultView: { innerWidth: 1200, innerHeight: 800, setTimeout: (fn, ms) => setTimeout(fn, ms), addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false }) },
    getSelection: () => ''
  };
  doc.documentElement = new FakeNode('html', doc); doc.head = new FakeNode('head', doc); doc.body = new FakeNode('body', doc);
  doc.documentElement.append(doc.head, doc.body);
  doc.querySelector = selector => doc.documentElement.querySelector(selector);
  doc.querySelectorAll = selector => doc.documentElement.querySelectorAll(selector);
  return doc;
}
/** Installs the globals the surface modules read at import time. */
export function installSurfaceGlobals(doc) {
  globalThis.HTMLElement ??= class {};
  globalThis.Element = FakeNode;
  if (!globalThis.customElements) { const defined = new Map(); globalThis.customElements = { get: id => defined.get(id), define: (id, type) => defined.set(id, type) }; }
  globalThis.document = doc;
  globalThis.CustomEvent ??= class CustomEvent { constructor(type, options = {}) { this.type = type; Object.assign(this, options); } preventDefault() { this.defaultPrevented = true; } };
  globalThis.Event ??= class Event { constructor(type, options = {}) { this.type = type; Object.assign(this, options); } };
  return doc;
}
