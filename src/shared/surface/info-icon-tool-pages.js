import {createInfoIconController} from './info-icon-controller.js';
import {toolPageInventory, TOOL_PAGES} from '../local-ux/info-icon-tool-pages.js';

/**
 * Information icons for one desktop tool page (type generator, Base64 toolkit, sketch board, virtual disks, server
 * manager, live charts, update progress). Those pages build their controls in code, mostly without ids, and rename
 * them when the language changes, so a plain CSS selector cannot find them. A control is found, in order, by:
 *
 *  1. its `data-info-key` attribute, when the page sets one;
 *  2. its accessible name (`aria-label`) in English, Cantonese or the bilingual "English · Cantonese" form;
 *  3. for a field inside a wrapping <label>, the text of that label;
 *  4. for a button, radio, heading or legend, its own text.
 *
 * Elements inside a guidance panel or a practice sandbox are never matched, so an icon never binds to its own
 * sample. The page is observed, so controls drawn later (a server row, a disk list) get their icons when they appear.
 */
const BUTTON_LIKE = new Set(['button', 'md-filled-button', 'md-outlined-button', 'md-text-button', 'md-filled-tonal-button', 'md-icon-button', 'h3', 'legend', 'summary']);
const FIELD_LIKE = new Set(['input', 'select', 'textarea', 'md-checkbox', 'md-switch', 'md-outlined-text-field', 'md-outlined-select']);

const tagOf = node => String(node?.localName || node?.tagName || '').toLowerCase();
const clean = text => String(text ?? '').replace(/\s+/g, ' ').trim();

/** The names a control may be shown under in any language mode. */
export function namesFor(labels) {
  const [en, yue] = labels;
  return new Set([en, yue, `${en} · ${yue}`, `${en} / ${yue}`].filter(Boolean).map(clean));
}

/** The visible or accessible name this matcher reads from one element, or ''. */
export function controlName(node) {
  if (!node || node.closest?.('mfe-control-guidance,[data-guidance-sandbox]')) return '';
  const aria = node.getAttribute?.('aria-label');
  if (aria) return clean(aria);
  const tag = tagOf(node), role = node.getAttribute?.('role');
  if (FIELD_LIKE.has(tag)) {
    const label = node.closest?.('label');
    return label ? clean(label.textContent) : '';
  }
  if (BUTTON_LIKE.has(tag) || role === 'button' || role === 'radio') return clean(node.textContent);
  return '';
}

function candidates(scope) {
  return [...(scope.querySelectorAll?.('*') || [])].filter(node => tagOf(node) !== 'label' && tagOf(node) !== 'mfe-control-guidance');
}

/** Every element in `scope` that is this descriptor's control. */
export function toolPageQueryAll(scope, descriptor) {
  const keyed = [...(scope.querySelectorAll?.(descriptor.selector) || [])];
  if (keyed.length) return keyed;
  if (!descriptor.match) return [];
  const names = namesFor(descriptor.match.labels);
  return candidates(scope).filter(node => names.has(controlName(node)));
}

/** The first matching element, in the `(scope, selector)` shape the mount expects; `selector` is looked up by row. */
export function createToolPageQuery(inventory) {
  const bySelector = new Map(inventory.descriptors.map(row => [row.selector, row]));
  return (scope, selector) => {
    const row = bySelector.get(selector);
    return row ? toolPageQueryAll(scope, row)[0] || null : scope.querySelector?.(selector) || null;
  };
}

/**
 * Mounts the icons of one tool page inside its root and keeps them current.
 * Returns the controller: call setLanguage(language) after a language change and destroy() when the page unmounts.
 */
export function mountToolPageInfoIcons(root, {page, t = value => value, getLanguage = () => 'en', registerCommands, openHelp, presentation = 'icon', onReport, ObserverImpl, schedule, cancel} = {}) {
  if (!TOOL_PAGES.includes(page)) return null;
  const inventory = toolPageInventory(page);
  return createInfoIconController(root, {
    inventory, t, getLanguage, registerCommands, openHelp, presentation, observe: true,
    query: createToolPageQuery(inventory), queryAll: toolPageQueryAll,
    ...(onReport ? {onReport} : {}), ...(ObserverImpl ? {ObserverImpl} : {}), ...(schedule ? {schedule} : {}), ...(cancel ? {cancel} : {})
  });
}

export {TOOL_PAGES};
