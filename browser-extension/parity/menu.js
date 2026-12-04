// The filterable menu used by every context menu, dropdown and picker in the extension. Every menu, however short, opens
// with a keyboard-focusable filter field (the shared mfe-search element, which carries its own anchored regex builder and
// keeps its own query, pattern and flags), filters locally without reordering or changing any action, says how many
// items match and says so plainly when nothing matches. Arrow keys move, Enter or Space activates, Left and Right change
// a choice or level, Escape clears the filter and then closes, and focus returns to the opener.
//
// Rows that represent a value carry their live control: a toggle row is a menuitemcheckbox, a choice is a group of
// menuitemradio rows, a level is a slider. Operating them changes the real setting at once and keeps the menu open.
import {el, icon, reducedMotion} from './dom.js';
import {pick} from './text.js';
import {placeOverlay} from './geometry.js';
import {compileMatcher} from './match.js';
import {shortcutLabel, ariaShortcut} from './shortcuts.js';
import {makePanel} from './panel.js';

export const MENU_COPY = Object.freeze({
  filter: ['Filter this menu', '篩選呢個選單'],
  count: (shown, total) => [`${shown} of ${total} items`, `${total} 項之中顯示 ${shown} 項`],
  none: query => [`No item matches “${query}”. Clear the filter to see every item.`, `冇項目符合「${query}」。清除篩選就會見返所有項目。`],
  disabled: ['Not available here', '呢度用唔到'],
});

/** Text a row is filtered by: its label in every language plus its value names, so a search in either language works. */
export function rowText(item) {
  const parts = [...[].concat(item.label || [])];
  for (const option of item.options || []) parts.push(...[].concat(option.label || []));
  if (item.keywords) parts.push(item.keywords);
  return parts.join(' ');
}

/** Pure filter used when the shared search element is not available (tests) and to check the visible set. */
export function filterMenu(items, query) {
  const matcher = compileMatcher(query);
  if (!matcher.ok) return {items: [], invalid: matcher.reason};
  return {items: items.filter(item => item.kind === 'separator' ? false : matcher.test(rowText(item))), invalid: null};
}

let openMenu = null;
export const currentMenu = () => openMenu;
export function closeMenus(reason = 'replaced') { openMenu?.close(reason); }

/**
 * Opens a menu. `items` is an array of {id, kind: 'command'|'toggle'|'choice'|'level'|'swatch'|'separator', label: [en, yue],
 * icon, shortcut (registry id), disabled: [en, yue] reason, run(), get(), set(value), options: [{value, label}], min, max, step}.
 */
export function showMenu({doc = globalThis.document, anchor, point = null, title, items, language = () => 'en', opener = doc.activeElement, kind = 'context', onClose = () => {}} = {}) {
  closeMenus();
  const lang = typeof language === 'function' ? language : () => language;
  const view = doc.defaultView || globalThis;
  const titleText = pick(title, lang());
  const search = el(doc, 'mfe-search', {label: pick(MENU_COPY.filter, lang()), class: 'parity-menu-filter', 'data-compact': ''});
  search.setLanguage?.(lang());
  const list = el(doc, 'div', {role: 'menu', class: 'parity-menu-list', 'aria-label': titleText});
  const count = el(doc, 'p', {class: 'parity-menu-count', role: 'status', 'aria-live': 'polite'});
  const empty = el(doc, 'p', {class: 'parity-menu-empty', hidden: true});
  const header = el(doc, 'header', {class: 'parity-menu-head'}, [el(doc, 'h2', {class: 'parity-menu-title', text: titleText}), search]);
  const card = el(doc, 'section', {class: 'parity-menu parity-surface', role: 'dialog', 'aria-label': titleText, dataset: {kind, motion: reducedMotion(doc) ? 'still' : 'enter'}}, [header, list, count, empty]);
  const rows = items.filter(item => item && (item.kind === 'separator' || item.label)).map(item => renderRow(doc, item, lang, () => refresh()));
  list.append(...rows.map(row => row.node));
  doc.body.append(card);

  const anchorRect = point ? {left: point.x, right: point.x, top: point.y, bottom: point.y} : anchor?.getBoundingClientRect?.() || {left: 16, right: 16, top: 16, bottom: 16};
  const wanted = {width: 340, height: Math.min(520, 120 + rows.length * 44)};
  const place = placeOverlay(anchorRect, wanted, {width: view.innerWidth || 1024, height: view.innerHeight || 768});
  makePanel(card, {id: 'menu-' + kind, storage: null, header, persist: false, fallback: () => ({left: place.left, top: place.top, width: place.width, height: Math.min(wanted.height, place.maxHeight)})});

  let visible = rows;
  async function applyFilter() {
    const filterable = rows.filter(row => row.item.kind !== 'separator');
    let shown;
    if (typeof search.filter === 'function' && view.customElements?.get?.('mfe-search')) {
      const result = await search.filter(filterable.map((row, index) => ({id: String(index), text: rowText(row.item)})));
      if (result === null) return;
      const ids = new Set(result.map(row => row.id));
      shown = filterable.filter((row, index) => ids.has(String(index)));
    } else shown = filterMenu(filterable.map(row => row.item), {query: search.query || ''}).items.map(item => filterable.find(row => row.item === item));
    const query = String(search.query || '').trim();
    for (const row of rows) row.node.hidden = query ? !shown.includes(row) : false;
    visible = rows.filter(row => !row.node.hidden && row.item.kind !== 'separator');
    count.textContent = pick(MENU_COPY.count(visible.length, filterable.length), lang());
    empty.hidden = visible.length > 0;
    if (!visible.length) empty.textContent = pick(MENU_COPY.none(query), lang());
  }
  function refresh() { for (const row of rows) row.update?.(); }
  search.addEventListener('search-change', () => void applyFilter());

  const focusables = () => visible.flatMap(row => row.focusables());
  const move = (current, delta) => { const list2 = focusables(); if (!list2.length) return; const at = list2.indexOf(current); list2[(at + delta + list2.length) % list2.length].focus(); };
  card.addEventListener('keydown', event => {
    const inFilter = event.composedPath?.().includes(search);
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation();
      if (String(search.query || '')) { search.query = ''; if (search.input) search.input.value = ''; search.emitChange?.(); void applyFilter(); search.focus?.(); }
      else close('escape');
      return;
    }
    if (event.key === 'Tab') { event.preventDefault(); if (inFilter) focusables()[0]?.focus(); else search.focus?.(); return; }
    if (inFilter) { if (event.key === 'ArrowDown') { event.preventDefault(); focusables()[0]?.focus(); } return; }
    if (event.key === 'ArrowDown') { event.preventDefault(); move(doc.activeElement, 1); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); move(doc.activeElement, -1); }
    else if (event.key === 'Home') { event.preventDefault(); focusables()[0]?.focus(); }
    else if (event.key === 'End') { event.preventDefault(); focusables().at(-1)?.focus(); }
  });
  const outside = event => { if (!event.composedPath().includes(card) && !event.composedPath().some(node => node?.classList?.contains?.('builder'))) close('outside'); };
  doc.addEventListener('pointerdown', outside, true);

  let closed = false;
  function close(reason) {
    if (closed) return; closed = true;
    doc.removeEventListener('pointerdown', outside, true);
    card.remove();
    if (openMenu?.card === card) openMenu = null;
    if (reason !== 'replaced' && reason !== 'activated-elsewhere') opener?.focus?.();
    onClose(reason);
  }
  openMenu = {card, close, rows, search, filter: applyFilter};
  void applyFilter().then(() => { view.requestAnimationFrame?.(() => search.focus?.()); });
  return openMenu;
}

function renderRow(doc, item, lang, refresh) {
  if (item.kind === 'separator') return {item, node: el(doc, 'div', {role: 'separator', class: 'parity-menu-separator'}), focusables: () => [], update() {}};
  const label = el(doc, 'span', {class: 'parity-menu-label', text: pick(item.label, lang())});
  const keys = item.shortcut ? shortcutLabel(item.shortcut) : '';
  // The shortcut is announced once, through aria-keyshortcuts; the visible text is hidden from assistive technology.
  const keyText = keys ? el(doc, 'kbd', {class: 'parity-menu-keys', 'aria-hidden': 'true', text: keys}) : null;
  const ariaKeys = item.shortcut ? ariaShortcut(item.shortcut) : '';
  const reason = item.disabled ? (typeof item.disabled === 'function' ? item.disabled() : item.disabled) : null;
  const common = (node) => {
    node.tabIndex = -1;
    if (ariaKeys) node.setAttribute('aria-keyshortcuts', ariaKeys);
    if (reason) { node.setAttribute('aria-disabled', 'true'); node.title = pick(reason, lang()); }
    if (item.destructive) node.dataset.destructive = 'true';
    return node;
  };
  const leading = item.icon ? icon(doc, item.icon) : el(doc, 'span', {class: 'parity-menu-icon-space', 'aria-hidden': 'true'});
  if (item.kind === 'toggle') {
    const visual = el(doc, 'md-switch', {'aria-hidden': 'true', tabindex: '-1', inert: true, icons: true});
    const node = common(el(doc, 'div', {role: 'menuitemcheckbox', class: 'parity-menu-item'}, [leading, label, keyText, visual]));
    const update = () => { const on = Boolean(item.get?.()); node.setAttribute('aria-checked', String(on)); visual.selected = on; };
    const toggle = () => { if (reason) return; item.set?.(!item.get?.()); refresh(); };
    node.addEventListener('click', toggle);
    node.addEventListener('keydown', event => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); toggle(); } });
    update();
    return {item, node, focusables: () => [node], update};
  }
  if (item.kind === 'choice') {
    const radios = (item.options || []).map(option => {
      const radio = common(el(doc, 'div', {role: 'menuitemradio', class: 'parity-menu-choice', text: pick(option.label, lang())}));
      const choose = () => { if (reason) return; item.set?.(option.value); refresh(); radio.focus(); };
      radio.addEventListener('click', choose);
      radio.addEventListener('keydown', event => {
        if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); choose(); }
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); const all = radios.map(row => row.radio), at = all.indexOf(radio), next = all[(at + (event.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length]; next.click(); }
      });
      return {radio, option};
    });
    const group = el(doc, 'div', {class: 'parity-menu-choices', role: 'group', 'aria-label': pick(item.label, lang())}, radios.map(row => row.radio));
    const node = el(doc, 'div', {class: 'parity-menu-item parity-menu-row', role: 'none'}, [leading, label, group]);
    const update = () => { const value = item.get?.(); for (const {radio, option} of radios) radio.setAttribute('aria-checked', String(option.value === value)); };
    update();
    return {item, node, focusables: () => [radios.find(row => row.radio.getAttribute('aria-checked') === 'true')?.radio || radios[0]?.radio].filter(Boolean), update};
  }
  if (item.kind === 'level') {
    const min = item.min ?? 1, max = item.max ?? 5, step = item.step ?? 1;
    const value = el(doc, 'span', {class: 'parity-menu-value', 'aria-hidden': 'true'});
    const slider = common(el(doc, 'div', {role: 'slider', class: 'parity-menu-slider', 'aria-label': pick(item.label, lang()), 'aria-valuemin': String(min), 'aria-valuemax': String(max)}));
    const bar = el(doc, 'span', {class: 'parity-menu-slider-fill', 'aria-hidden': 'true'});
    slider.append(bar);
    const update = () => { const current = Number(item.get?.() ?? min); slider.setAttribute('aria-valuenow', String(current)); value.textContent = String(current); bar.style.inlineSize = ((current - min) / (max - min || 1) * 100) + '%'; };
    const change = delta => { if (reason) return; const next = Math.max(min, Math.min(max, Number(item.get?.() ?? min) + delta)); item.set?.(next); refresh(); };
    slider.addEventListener('keydown', event => {
      if (event.key === 'ArrowRight' || event.key === 'PageUp') { event.preventDefault(); change(step); }
      if (event.key === 'ArrowLeft' || event.key === 'PageDown') { event.preventDefault(); change(-step); }
      if (event.key === 'Home') { event.preventDefault(); change(min - max); }
      if (event.key === 'End') { event.preventDefault(); change(max - min); }
    });
    slider.addEventListener('click', event => { const rect = slider.getBoundingClientRect(); const ratio = rect.width ? (event.clientX - rect.left) / rect.width : 0; if (!reason) { item.set?.(Math.round(min + ratio * (max - min))); refresh(); } });
    const node = el(doc, 'div', {class: 'parity-menu-item parity-menu-row', role: 'none'}, [leading, label, slider, value]);
    update();
    return {item, node, focusables: () => [slider], update};
  }
  const node = common(el(doc, 'div', {role: 'menuitem', class: 'parity-menu-item'}, [leading, label, item.kind === 'swatch' ? el(doc, 'span', {class: 'parity-menu-swatch', 'aria-hidden': 'true'}) : null, keyText]));
  if (item.kind === 'swatch') node.querySelector('.parity-menu-swatch').style.background = String(item.get?.() || 'transparent');
  const activate = () => { if (reason) return; closeMenus('activated'); item.run?.(); };
  node.addEventListener('click', activate);
  node.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); activate(); } });
  return {item, node, focusables: () => [node], update() {}};
}
