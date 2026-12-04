// Small helpers shared by the website feature modules: element creation, paired English and Cantonese copy, Material
// buttons with filled Material Symbols, downloads and the reduced-motion check. Nothing here touches the network.
import {icon} from '../../../src/renderer/icons.js';
import {reducedMotionRequested} from '../../../src/shared/surface/reduced-motion.js';

/** Creates an element. `text` sets textContent, `class` the class name, `on*` functions become listeners. */
export function make(doc, tag, props = {}, children = []) {
  const node = doc.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'text') node.textContent = value;
    else if (key === 'class') node.className = value;
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, String(value));
  }
  node.append(...children.filter(child => child !== null && child !== undefined && child !== false));
  return node;
}

/** One language mode: English, Hong Kong Cantonese, or both side by side. */
export function pickText(language, en, yue) {
  if (language === 'yue') return yue;
  if (language === 'bilingual') return en === yue ? en : `${en} · ${yue}`;
  return en;
}

/** Reads the visitor's site language from the root element, falling back to English. */
export function siteLanguage(doc = globalThis.document) {
  const value = doc?.documentElement?.dataset?.language;
  return value === 'yue' || value === 'bilingual' ? value : 'en';
}

/** A filled Material Symbol, decorative. */
export function symbolIcon(doc, name, slot) {
  const svg = icon(name, {filled: true, doc});
  svg.setAttribute('aria-hidden', 'true');
  if (slot) svg.setAttribute('slot', slot);
  return svg;
}

/** A Material Web button: kind is filled, filled-tonal, outlined or text. */
export function mdButton(doc, kind, label, iconName, onClick, props = {}) {
  const button = make(doc, `md-${kind}-button`, {type: 'button', ...props});
  if (iconName) button.append(symbolIcon(doc, iconName, 'icon'));
  button.append(doc.createTextNode(label));
  if (onClick) button.addEventListener('click', onClick);
  return button;
}

/** A Material Web icon button with an accessible name. */
export function mdIconButton(doc, label, iconName, onClick, props = {}) {
  const button = make(doc, 'md-icon-button', {type: 'button', 'aria-label': label, title: label, ...props});
  button.append(symbolIcon(doc, iconName));
  if (onClick) button.addEventListener('click', onClick);
  return button;
}

/** Sets a button's label while keeping its icon. */
export function setButtonLabel(button, label) {
  for (const node of [...button.childNodes]) if (node.nodeType === 3) node.remove();
  button.append(button.ownerDocument.createTextNode(label));
  if (button.localName === 'md-icon-button') { button.setAttribute('aria-label', label); button.title = label; }
}

/** A Material switch with a visible label. Returns {row, input}. */
export function mdSwitch(doc, label, selected, onChange, id) {
  const input = make(doc, 'md-switch', {id, 'aria-label': label});
  input.selected = selected === true;
  input.addEventListener('change', () => onChange(input.selected === true));
  const text = make(doc, 'span', {class: 'site-feature-switch-label', text: label});
  const row = make(doc, 'label', {class: 'site-feature-switch'}, [text, input]);
  return {row, input, text};
}

/** Saves a Blob through the browser's own download, which never overwrites an existing file. */
export function downloadBlob(doc, name, blob) {
  const url = URL.createObjectURL(blob);
  const link = make(doc, 'a', {href: url, download: name});
  doc.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export const reducedMotion = (doc = globalThis.document) => reducedMotionRequested(doc);

/** Guarded JSON storage: blocked storage falls back to memory for this page only. */
export function jsonStore(storage, key, fallback) {
  let memory = null;
  return {
    read() {
      try { const raw = storage?.getItem(key); if (raw) return {...fallback, ...JSON.parse(raw)}; } catch { /* use memory */ }
      return {...fallback, ...(memory || {})};
    },
    write(value) { memory = value; try { storage?.setItem(key, JSON.stringify(value)); return true; } catch { return false; } },
    clear() { memory = null; try { storage?.removeItem(key); } catch { /* nothing stored */ } },
  };
}

/** Listens for the site's language change event and returns a remover. */
export function onLanguage(win, handler) {
  const listener = event => handler(event.detail?.language);
  win?.addEventListener?.('site-language', listener);
  return () => win?.removeEventListener?.('site-language', listener);
}
