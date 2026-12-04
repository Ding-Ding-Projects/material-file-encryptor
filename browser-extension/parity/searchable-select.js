// Every dropdown in the extension opens as a searchable list: the Material select keeps its field, label, value and
// validation, but opening it shows the shared filterable menu (filter field plus anchored regex builder, result count,
// honest no-match message). Choosing an option sets the select's value and fires input and change exactly as the
// select itself would, so the owning code path does the rest. Selects added later are picked up automatically.
import {showMenu} from './menu.js';
import {nameOf} from './dom.js';

const SELECTOR = 'md-outlined-select,md-filled-select';
const OPEN_KEYS = new Set(['Enter', ' ', 'ArrowDown', 'ArrowUp']);

/** The choices of a Material select as menu options. */
export function selectOptions(select) {
  return [...select.querySelectorAll('md-select-option')].map(option => {
    const text = (option.querySelector('[slot=headline]')?.textContent || option.textContent || '').trim();
    return {value: String(option.value ?? ''), label: [text, text], disabled: option.disabled === true};
  });
}

/** Sets a select's value through the same events a person's choice produces. Returns whether it changed. */
export function chooseValue(select, value) {
  if (String(select.value) === String(value)) return false;
  select.value = value;
  const View = select.ownerDocument?.defaultView || globalThis;
  for (const type of ['input', 'change']) select.dispatchEvent(new View.Event(type, {bubbles: true, composed: true}));
  return true;
}

export function openSearchableSelect(select, {language = () => 'en'} = {}) {
  if (select.disabled) return null;
  const doc = select.ownerDocument;
  const options = selectOptions(select);
  const title = nameOf(select);
  return showMenu({doc, anchor: select, title: [title, title], language, opener: select, kind: 'select',
    items: options.map(option => ({id: 'option-' + option.value, kind: 'command', label: option.label, icon: String(select.value) === option.value ? 'check' : null, disabled: option.disabled ? ['Not available', '用唔到'] : null, run: () => { chooseValue(select, option.value); select.focus?.(); }}))});
}

export function enhanceSelects(doc, {language} = {}) {
  const done = new WeakSet();
  function enhance(select) {
    if (done.has(select)) return;
    done.add(select);
    select.dataset.searchable = 'true';
    select.setAttribute('aria-haspopup', 'dialog');
    const open = event => { event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation?.(); openSearchableSelect(select, {language}); };
    select.addEventListener('click', open, true);
    select.addEventListener('keydown', event => { if ((OPEN_KEYS.has(event.key) && !event.ctrlKey && !event.metaKey) || (event.altKey && event.key === 'ArrowDown')) open(event); }, true);
  }
  for (const select of doc.querySelectorAll(SELECTOR)) enhance(select);
  const View = doc.defaultView || globalThis;
  if (typeof View.MutationObserver === 'function') {
    const observer = new View.MutationObserver(records => { for (const record of records) for (const node of record.addedNodes) { if (node.nodeType !== 1) continue; if (node.matches?.(SELECTOR)) enhance(node); for (const inner of node.querySelectorAll?.(SELECTOR) || []) enhance(inner); } });
    observer.observe(doc.body, {childList: true, subtree: true});
  }
  return {enhance};
}
