// A small light-DOM stand-in for the extension's reminder, update progress, quick entry and explainer modules, plus a
// loader that imports those modules with vendor/features.js pointed at the desktop source, as the staged bundle does.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL, fileURLToPath} from 'node:url';

const parse = selector => selector.split(',').map(part => part.trim().split(/\s+/).map(compound => {
  const out = {tag: null, id: null, classes: [], attrs: []};
  const re = /(^[a-zA-Z][\w-]*)|#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:([\^$]?=)([^\]]*))?\]/g;
  let match;
  while ((match = re.exec(compound))) {
    if (match[1]) out.tag = match[1].toLowerCase(); else if (match[2]) out.id = match[2]; else if (match[3]) out.classes.push(match[3]);
    else out.attrs.push({name: match[4], op: match[5] || null, value: (match[6] || '').replace(/^["']|["']$/g, '')});
  }
  return out;
}));
const one = (node, c) => {
  if (!node || node.nodeType !== 1) return false;
  if (c.tag && node.localName !== c.tag) return false;
  if (c.id && node.id !== c.id) return false;
  for (const name of c.classes) if (!node.classList.contains(name)) return false;
  for (const {name, op, value} of c.attrs) {
    const actual = name === 'id' ? node.id || null : node.getAttribute(name);
    if (actual === null) return false;
    if (op === '=' && actual !== value) return false;
    if (op === '^=' && !actual.startsWith(value)) return false;
    if (op === '$=' && !actual.endsWith(value)) return false;
  }
  return true;
};
const matchChain = (node, chain) => {
  if (!one(node, chain[chain.length - 1])) return false;
  let index = chain.length - 2, cursor = node.parentNode;
  while (index >= 0 && cursor) { if (one(cursor, chain[index])) index -= 1; cursor = cursor.parentNode; }
  return index < 0;
};

class Node {
  constructor(doc, tag, nodeType = 1) { this.ownerDocument = doc; this.localName = String(tag).toLowerCase(); this.tagName = this.localName.toUpperCase(); this.nodeType = nodeType; this.childNodes = []; this.parentNode = null; this.attributes = new Map(); this.listeners = {}; this.style = {setProperty: (k, v) => { this.style[k] = v; }}; this.dataset = new Proxy({}, {set: (t, k, v) => { t[k] = String(v); this.attributes.set('data-' + String(k).replace(/[A-Z]/g, c => '-' + c.toLowerCase()), String(v)); return true; }}); this._text = ''; this.rect = {left: 0, top: 0, right: 100, bottom: 40, width: 100, height: 40}; }
  get id() { return this.attributes.get('id') || ''; } set id(v) { this.attributes.set('id', String(v)); }
  get className() { return this.attributes.get('class') || ''; } set className(v) { this.attributes.set('class', String(v)); }
  get classList() { const self = this; return {contains: name => self.className.split(/\s+/).includes(name), add: (...names) => { self.className = [...new Set([...self.className.split(/\s+/).filter(Boolean), ...names])].join(' '); }, remove: (...names) => { self.className = self.className.split(/\s+/).filter(n => n && !names.includes(n)).join(' '); }}; }
  get hidden() { return this.attributes.has('hidden'); } set hidden(v) { if (v) this.attributes.set('hidden', ''); else this.attributes.delete('hidden'); }
  get disabled() { return this.attributes.has('disabled'); } set disabled(v) { if (v) this.attributes.set('disabled', ''); else this.attributes.delete('disabled'); this.ownerDocument._notify(this); }
  get textContent() { return this.nodeType === 3 ? this._text : this.childNodes.map(n => n.textContent).join(''); }
  set textContent(v) { if (this.nodeType === 3) { this._text = String(v); return; } this.childNodes = []; if (v !== '' && v !== null && v !== undefined) this.append(String(v)); this.ownerDocument._notify(this); }
  get children() { return this.childNodes.filter(n => n.nodeType === 1); }
  get firstChild() { return this.childNodes[0] || null; }
  get isConnected() { let n = this; while (n.parentNode) n = n.parentNode; return n === this.ownerDocument.documentElement; }
  setAttribute(name, value) { this.attributes.set(name, String(value)); this.ownerDocument._notify(this); }
  getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; }
  hasAttribute(name) { return this.attributes.has(name); }
  removeAttribute(name) { this.attributes.delete(name); this.ownerDocument._notify(this); }
  append(...nodes) { for (const node of nodes) { const child = typeof node === 'string' ? Object.assign(new Node(this.ownerDocument, '#text', 3), {_text: node}) : node; child.parentNode?.removeChild(child); child.parentNode = this; this.childNodes.push(child); } this.ownerDocument._notify(this); }
  prepend(...nodes) { const rest = this.childNodes; this.childNodes = []; this.append(...nodes); for (const n of rest) { this.childNodes.push(n); } }
  removeChild(child) { this.childNodes = this.childNodes.filter(n => n !== child); child.parentNode = null; }
  replaceChildren(...nodes) { for (const n of this.childNodes) n.parentNode = null; this.childNodes = []; this.append(...nodes); }
  remove() { this.parentNode?.removeChild(this); }
  after(node) { const parent = this.parentNode; node.parentNode?.removeChild(node); const index = parent.childNodes.indexOf(this); node.parentNode = parent; parent.childNodes.splice(index + 1, 0, node); }
  contains(node) { for (let n = node; n; n = n.parentNode) if (n === this) return true; return false; }
  matches(selector) { return parse(selector).some(chain => matchChain(this, chain)); }
  closest(selector) { for (let n = this; n && n.nodeType === 1; n = n.parentNode) if (n.matches(selector)) return n; return null; }
  descendants(out = []) { for (const n of this.childNodes) if (n.nodeType === 1) { out.push(n); n.descendants(out); } return out; }
  querySelectorAll(selector) { const chains = parse(selector); return this.descendants().filter(n => chains.some(chain => matchChain(n, chain))); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  removeEventListener(type, fn) { this.listeners[type] = (this.listeners[type] || []).filter(f => f !== fn); }
  dispatchEvent(event) { event.target ??= this; for (let n = this; n; n = n.parentNode) for (const fn of n.listeners?.[event.type] || []) fn(event); for (const fn of this.ownerDocument.listeners[event.type] || []) fn(event); }
  click() { if (!this.disabled) this.dispatchEvent({type: 'click', preventDefault() {}}); }
  focus() { this.ownerDocument.activeElement = this; this.dispatchEvent({type: 'focusin', preventDefault() {}}); }
  getBoundingClientRect() { return this.rect; }
  get offsetWidth() { return 300; } get offsetHeight() { return 120; }
}

export function extensionDocument() {
  const observers = [];
  const doc = {listeners: {}, activeElement: null, hidden: false, _notify(node) { for (const o of observers) o.queue(node); },
    createElement: tag => new Node(doc, tag), createElementNS: (ns, tag) => new Node(doc, tag),
    getElementById: id => doc.documentElement.querySelectorAll('#' + id)[0] || null,
    querySelector: s => doc.documentElement.querySelector(s), querySelectorAll: s => doc.documentElement.querySelectorAll(s),
    addEventListener(type, fn) { (doc.listeners[type] ||= []).push(fn); }, removeEventListener(type, fn) { doc.listeners[type] = (doc.listeners[type] || []).filter(f => f !== fn); }};
  doc.documentElement = new Node(doc, 'html'); doc.body = new Node(doc, 'body'); doc.documentElement.append(doc.body);
  class MutationObserver { constructor(fn) { this.fn = fn; this.root = null; observers.push(this); } observe(root) { this.root = root; } disconnect() { this.root = null; } queue(node) { if (this.root && this.root.contains(node) && !this.busy) { this.busy = true; try { this.fn([]); } finally { this.busy = false; } } } }
  const timers = [];
  doc.defaultView = {MutationObserver, innerWidth: 1280, innerHeight: 800, matchMedia: () => ({matches: false}), addEventListener() {},
    setTimeout: (fn, ms) => { timers.push({fn, ms}); return timers.length; }, clearTimeout() {}, setInterval: () => 0, clearInterval() {}};
  doc.timers = timers;
  doc.make = (tag, attrs = {}, parent = doc.body) => { const node = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) if (k === 'text') node.textContent = v; else node.setAttribute(k, v); parent.append(node); return node; };
  return doc;
}

export function memoryStorage(initial = {}) { const map = new Map(Object.entries(initial)); return {getItem: k => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: k => map.delete(k), dump: () => Object.fromEntries(map)}; }

/** Copies the extension modules to a temporary folder and points vendor/features.js at the desktop source entry. */
export async function loadExtensionFeatures(t) {
  const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'extension-features-'));
  t.after(() => fs.rm(dir, {recursive: true, force: true}));
  await fs.mkdir(path.join(dir, 'vendor'));
  for (const name of await fs.readdir(path.join(root, 'browser-extension'))) if (name.endsWith('.js')) await fs.copyFile(path.join(root, 'browser-extension', name), path.join(dir, name));
  await fs.writeFile(path.join(dir, 'vendor/features.js'), `export * from ${JSON.stringify(pathToFileURL(path.join(root, 'scripts/browser-extension-features-entry.js')).href)};\n`);
  await fs.writeFile(path.join(dir, 'vendor/provenance.js'), 'export default {schemaVersion:1,version:"0.1.0",sourceCommit:"' + 'a'.repeat(40) + '",sourceModified:false};\n');
  const load = name => import(pathToFileURL(path.join(dir, name)).href);
  return {dir, load};
}
