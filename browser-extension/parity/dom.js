// Small DOM helpers shared by the parity features. Nothing here uses innerHTML: every node is built with createElement and
// text is always set as text. Icons are the filled Material Symbols Rounded set shared with the desktop renderer.
import {icon as symbolIcon} from '../../src/renderer/icons.js';

export function el(doc, tag, props = {}, children = []) {
  const node = doc.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'text') node.textContent = String(value);
    else if (key === 'class') node.className = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else if (key in node && typeof value !== 'string') node[key] = value;
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of [].concat(children)) if (child !== null && child !== undefined && child !== false) node.append(typeof child === 'string' ? doc.createTextNode(child) : child);
  return node;
}

/** A filled Material Symbol marked decorative; controls are named by their words, never by the glyph. */
export function icon(doc, name) {
  try { const svg = symbolIcon(name, {filled: true, doc}); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false'); return svg; }
  catch { return doc.createElement('span'); }
}

/** Whether the person asked for less motion: the operating system, the motion setting or Low stimulation. */
export function reducedMotion(doc = globalThis.document) {
  const root = doc?.documentElement;
  if (root?.dataset?.lowStimulation === 'true' || root?.dataset?.reducedStimulus === 'true' || ['off', 'reduced'].includes(root?.dataset?.motion)) return true;
  try { return Boolean(doc?.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches); } catch { return false; }
}

/** A short highlight on an element that was reached by teleport; a still outline under reduced motion. */
export function highlight(node, doc = node?.ownerDocument) {
  if (!node) return;
  node.setAttribute('data-parity-highlight', reducedMotion(doc) ? 'still' : 'pulse');
  const view = doc?.defaultView || globalThis;
  view.setTimeout?.(() => node.removeAttribute('data-parity-highlight'), 1600);
}

/** The visible accessible name of an element, bounded. */
export function nameOf(node) {
  if (!node) return '';
  const raw = node.getAttribute?.('aria-label') || node.label || node.getAttribute?.('label') || node.getAttribute?.('title') || node.textContent || node.localName || '';
  return String(raw).replace(/\s+/g, ' ').trim().slice(0, 120);
}

/** A stable identity for an element: its id, or a path of ids and positions from the nearest identified ancestor. */
export function elementKey(node) {
  if (!node || node.nodeType !== 1) return '';
  if (node.id) return '#' + node.id;
  const parts = [];
  let current = node;
  while (current && current.nodeType === 1 && !current.id && parts.length < 32) {
    const parent = current.parentElement;
    const index = parent ? [...parent.children].filter(child => child.localName === current.localName).indexOf(current) : 0;
    parts.unshift(current.localName + ':' + index);
    current = parent;
  }
  return (current?.id ? '#' + current.id + '>' : '') + parts.join('>');
}

/** Finds an element by the key produced by elementKey, or null. */
export function findByKey(doc, key) {
  if (!key) return null;
  const [head, ...rest] = key.split('>');
  const anchored = head.startsWith('#');
  let node = anchored ? doc.getElementById(head.slice(1)) : {children: [doc.documentElement]};
  for (const part of anchored ? rest : [head, ...rest]) {
    const [tag, position] = part.split(':');
    node = node ? [...node.children].filter(child => child.localName === tag)[Number(position)] || null : null;
  }
  return node && node.nodeType === 1 ? node : null;
}
