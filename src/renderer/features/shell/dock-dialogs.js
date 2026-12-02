import {element} from '../../../shared/surface/registry.js';
import '../../../shared/surface/search.js';
import {layoutPanels, layoutRects} from './dock-layouts.js';
import {dockIcon, PAGE_ICONS} from './dock-icons.js';

const NS = 'http://www.w3.org/2000/svg';
const div = (className, text) => { const node = document.createElement('div'); node.className = className; if (text !== undefined) node.textContent = text; return node; };
const withIcon = (button, name) => { const glyph = dockIcon(name); glyph.setAttribute('slot', 'icon'); button.prepend(glyph); return button; };

/** A small drawing of where the groups of a layout stand. */
export function layoutDrawing(layout, doc = document) {
  const svg = doc.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 92 56'); svg.setAttribute('class', 'dock-mini'); svg.setAttribute('aria-hidden', 'true');
  layoutRects(layout).forEach((rect, index) => {
    const shape = doc.createElementNS(NS, 'rect');
    for (const [key, value] of Object.entries({x: 3 + rect.x * 86 + .75, y: 3 + rect.y * 50 + .75, width: Math.max(2, rect.width * 86 - 1.5), height: Math.max(2, rect.height * 50 - 1.5), rx: 3})) shape.setAttribute(key, String(Math.round(value * 10) / 10));
    shape.setAttribute('class', rect.floating ? 'dock-mini-float' : index === 0 ? 'dock-mini-first' : 'dock-mini-group');
    svg.append(shape);
  });
  return svg;
}

/**
 * The two surfaces of the dock: the open tabs (a dialog on a wide window, a sheet on a narrow one) and the layouts.
 * They draw what they are given and hand every choice back.
 */
export function createDockDialogs(dock) {
  const {doc, t, nameOf, store} = dock;
  let switcher = null, layouts = null, opener = null, language = '', generation = 0;
  const make = (className, title) => {
    const dialog = element('md-dialog', {class: `dock-dialog ${className}`, 'aria-label': title});
    dialog.addEventListener('closed', () => { if (opener?.isConnected) opener.focus?.(); opener = null; });
    const head = div('dock-dialog-head'); head.slot = 'headline';
    const heading = document.createElement('span'); heading.textContent = title;
    const close = element('md-icon-button', {class: 'dock-dialog-close', 'aria-label': t('Close', '關閉'), title: t('Close', '關閉'), onclick: () => dialog.close()}); close.append(dockIcon('close'));
    head.append(heading, close);
    doc.body.append(dialog);
    return {dialog, head};
  };
  function retire() { switcher?.dialog.remove(); layouts?.dialog.remove(); switcher = layouts = null; }
  function fresh() { if (language === dock.getLanguage()) return; language = dock.getLanguage(); retire(); }

  /* ---------- open tabs ---------- */
  function buildSwitcher() {
    const {dialog, head} = make('dock-switcher', t('Open tabs', '已開分頁'));
    const body = div('dock-dialog-body'); body.slot = 'content';
    const hint = div('dock-dialog-hint', t('Every page in this window.', '呢個視窗入面嘅所有頁面。'));
    const search = element('mfe-search', {label: t('Search tabs', '搜尋分頁'), scope: 'dock-tabs'}); search.language = dock.getLanguage();
    const count = div('dock-dialog-count'); count.setAttribute('role', 'status');
    const list = div('dock-rows'); list.setAttribute('role', 'list');
    body.append(hint, search, count, list);
    const foot = div('dock-dialog-actions'); foot.slot = 'actions';
    const openLayouts = withIcon(element('md-text-button', {text: t('Layouts', '版面'), onclick: () => { const back = opener; opener = null; dialog.close(); showLayouts(back); }}), 'layouts');
    const add = withIcon(element('md-text-button', {text: t('New tab', '新分頁'), onclick: () => { opener = null; dialog.close(); dock.newTab(); }}), 'add');
    foot.append(add, openLayouts);
    dialog.append(head, body, foot);
    search.addEventListener('search-change', () => paintRows());
    return {dialog, search, count, list};
  }
  async function paintRows() {
    if (!switcher) return;
    const now = ++generation, rows = dock.rows();
    const matches = await switcher.search.filter(rows.map(row => ({id: row.id, text: `${row.name}, ${row.detail}`})));
    if (now !== generation || !switcher) return;
    const shown = matches ? rows.filter(row => matches.some(match => match.id === row.id)) : rows;
    switcher.count.textContent = shown.length === 1 ? t('1 shown', '顯示 1 個') : t(`${shown.length} shown`, `顯示 ${shown.length} 個`);
    switcher.list.replaceChildren(...shown.map((row, index) => {
      const item = div('dock-row'); item.setAttribute('role', 'listitem'); item.dataset.active = String(row.active); item.style.setProperty('--dock-i', String(Math.min(index, 12)));
      // A whole-row target, so the name and its place can use the full width and wrap.
      const go = div('dock-row-go'); go.setAttribute('role', 'button'); go.tabIndex = 0; go.setAttribute('aria-label', `${row.name}, ${row.detail}`);
      const choose = () => { opener = null; switcher.dialog.close(); dock.choose(row.id); };
      go.addEventListener('click', choose); go.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(); } });
      if (row.active) go.setAttribute('aria-current', 'page');
      const badge = div('dock-row-badge'); if (row.color) badge.dataset.color = row.color; badge.append(dockIcon(row.active ? 'check' : (PAGE_ICONS[row.id] || 'page')));
      const words = div('dock-row-words'); words.append(div('dock-row-name', row.name), div('dock-row-detail', row.detail));
      go.append(badge, words); item.append(go);
      if (row.closable) item.append(withIcon(element('md-text-button', {class: 'dock-row-close', text: t('Close', '關閉'), 'aria-label': t(`Close ${dock.nameIn(row.id, 'en')}`, `關閉${dock.nameIn(row.id, 'yue')}`), onclick: () => { dock.close(row.id); paintRows(); }}), 'close'));
      return item;
    }));
    if (!shown.length) switcher.list.append(div('dock-rows-empty', t('No open tab matches.', '冇已開分頁符合。')));
  }
  function showSwitcher(from) {
    fresh(); switcher ??= buildSwitcher();
    opener = from ?? null;
    switcher.dialog.show(); paintRows();
    (doc.defaultView.requestAnimationFrame ?? setTimeout)(() => switcher?.search.shadowRoot?.querySelector?.('md-outlined-text-field')?.focus?.());
  }

  /* ---------- layouts ---------- */
  const summary = layout => {
    const rects = layoutRects(layout), docked = rects.filter(rect => !rect.floating).length, floating = rects.length - docked, pages = layoutPanels(layout).length;
    const parts = [docked === 1 ? t('1 docked group', '1 個停靠組') : t(`${docked} docked groups`, `${docked} 個停靠組`)];
    if (floating) parts.push(t(`${floating} floating`, `${floating} 個浮動`));
    parts.push(pages === 1 ? t('1 tab', '1 個分頁') : t(`${pages} tabs`, `${pages} 個分頁`));
    return parts.join(', ');
  };
  function buildLayouts() {
    const {dialog, head} = make('dock-layouts', t('Layouts', '版面'));
    const body = div('dock-dialog-body'); body.slot = 'content';
    const now = div('dock-layout-now'), list = div('dock-rows'); list.setAttribute('role', 'list');
    const name = element('md-outlined-text-field', {class: 'dock-layout-name', label: t('Name for this layout', '呢個版面嘅名'), maxLength: 80});
    const save = withIcon(element('md-filled-button', {text: t('Save this layout', '儲存呢個版面'), onclick: () => { if (dock.save(String(name.value ?? '').trim()).ok) name.value = ''; paintLayouts(); }}), 'save');
    const form = div('dock-layout-form'); form.append(name, save);
    const note = div('dock-layout-note'); note.setAttribute('role', 'status');
    body.append(now, form, note, div('dock-layout-title', t('Saved layouts', '已儲存嘅版面')), list);
    const foot = div('dock-dialog-actions'); foot.slot = 'actions';
    const undo = withIcon(element('md-text-button', {class: 'dock-layout-undo', text: t('Undo', '復原'), onclick: () => { dock.undo(); paintLayouts(); }}), 'undo');
    const reset = withIcon(element('md-outlined-button', {class: 'dock-layout-reset', text: t('Reset layout', '重設版面'), onclick: () => { dock.reset(); paintLayouts(); }}), 'reset');
    foot.append(undo, reset);
    dialog.append(head, body, foot);
    return {dialog, now, list, note, undo};
  }
  function paintLayouts() {
    if (!layouts) return;
    let current = null;
    try { current = dock.current(); } catch { /* nothing to draw until the dock has a page */ }
    const words = div('dock-row-words'); words.append(div('dock-row-name', t('Now', '而家')), div('dock-row-detail', current ? summary(current) : ''));
    layouts.now.replaceChildren(...(current ? [layoutDrawing(current, doc)] : []), words);
    layouts.undo.disabled = !dock.canUndo();
    const kept = store.unreadable().length;
    layouts.note.hidden = !kept;
    layouts.note.textContent = kept === 1 ? t('1 saved layout could not be read. It is kept aside on this PC.', '有 1 個已儲存版面讀唔到，已經另外保留喺呢部電腦。') : t(`${kept} saved layouts could not be read. They are kept aside on this PC.`, `有 ${kept} 個已儲存版面讀唔到，已經另外保留喺呢部電腦。`);
    const rows = store.list();
    layouts.list.replaceChildren(...rows.map((row, index) => {
      const item = div('dock-row dock-layout-row'); item.setAttribute('role', 'listitem'); item.style.setProperty('--dock-i', String(index));
      const text = div('dock-row-words'); text.append(div('dock-row-name', row.name), div('dock-row-detail', summary(row.layout)));
      const restore = withIcon(element('md-filled-tonal-button', {class: 'dock-layout-restore', text: t('Restore', '還原'), 'aria-label': t(`Restore ${row.name}`, `還原${row.name}`), onclick: () => { if (dock.restore(row.name)) paintLayouts(); }}), 'open');
      const remove = element('md-icon-button', {class: 'dock-layout-remove', 'aria-label': t(`Remove saved layout ${row.name}`, `移除已儲存版面「${row.name}」`), title: t(`Remove saved layout ${row.name}`, `移除已儲存版面「${row.name}」`), onclick: () => { dock.remove(row.name); paintLayouts(); }}); remove.append(dockIcon('trash'));
      item.append(layoutDrawing(row.layout, doc), text, restore, remove);
      return item;
    }));
    if (!rows.length) layouts.list.append(div('dock-rows-empty', t('No layout is saved yet. Arrange the pages, name the layout and save it.', '仲未儲存過版面。擺好頁面，改個名再儲存。')));
  }
  function showLayouts(from) { fresh(); layouts ??= buildLayouts(); opener = from ?? null; layouts.dialog.show(); paintLayouts(); }

  return {
    openSwitcher: showSwitcher, openLayouts: showLayouts, nameOf,
    refresh() { if (switcher?.dialog.open) paintRows(); if (layouts?.dialog.open) paintLayouts(); },
    destroy: retire
  };
}
