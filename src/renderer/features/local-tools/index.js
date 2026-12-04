import {localized, text} from '../../../shared/surface/registry.js';
import {LOCAL_TOOL_LABELS, LOCAL_TOOL_SUMMARIES, LOCAL_TOOL_KEYWORDS, localToolIds, LOCAL_TOOLS_LABEL} from '../../../shared/surface/local-tools-catalog.js';
import '../../../shared/surface/search.js';
import {withIcon, icon} from '../../icons.js';
import {emptyScene} from '../living-vault/scenes.js';
import {arrangeTools, groupShape, TOOL_GLYPHS, FALLBACK_GLYPH, PIN_ICON} from './groups.js';
import {createPinStore} from './pins.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * The Local tools page as cards grouped by what a person wants to get done. Each group has its own drawn shape, each
 * tool can be pinned (pinned tools gather in a Pinned group first and stay pinned after a restart), and the search
 * with its regex builder filters the same cards. Every registered tool is always on the page: the groups are a
 * presentation, never a filter. All counts come from the tools that are actually registered.
 *   isRegistered(id)   whether a destination exists;   open(id)   opens or focuses that destination;
 *   openInTab(id)      opens it as a title bar tab (falls back to open);   pinStore   optional, for tests;
 *   getLanguage()      'en' | 'yue' | 'bilingual';     subscribeLanguage(listener) returns a disposer.
 * The header action (Open in a new tab) carries data-header-action, so the page header can show it in its action slot.
 */
export function mountLocalTools(host, {isRegistered = () => true, open = () => {}, openInTab = open, getLanguage = () => 'en', subscribeLanguage = () => () => {}, pinStore = createPinStore()} = {}) {
  const doc = host.ownerDocument;
  const language = () => getLanguage() || 'en';
  const t = (en, yue) => localized(text(en, yue), language());
  let grouping = 'category', selected = null, generation = 0, alive = true, matchedIds = null, entering = true, announcement = '';
  const el = (tag, props = {}, children = []) => { const node = doc.createElement(tag); for (const [key, value] of Object.entries(props)) { if (key === 'text') node.textContent = value; else if (key === 'class') node.className = value; else node.setAttribute(key, value); } node.append(...children); return node; };
  const glyph = (paths, className, box = '0 0 24 24') => {
    const svg = doc.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', box); svg.setAttribute('class', className); svg.setAttribute('aria-hidden', 'true');
    for (const d of paths) { const path = doc.createElementNS(SVG_NS, 'path'); path.setAttribute('d', d); svg.append(path); }
    return svg;
  };
  // Tool and pin icons are Material Symbols Rounded, filled, from the shared icon set.
  const symbolGlyph = (name, className) => { const svg = icon(name, {doc, filled: true}); svg.setAttribute('class', `icon ${className}`); svg.setAttribute('aria-hidden', 'true'); return svg; };

  const root = el('section', {class: 'local-tools'});
  const toolbar = el('div', {class: 'v2-toolbar local-tools-toolbar', role: 'toolbar'});
  const search = doc.createElement('mfe-search');
  search.setAttribute('scope', 'local-tools'); search.setAttribute('data-compact', '');
  search.language = language();
  const groupLabel = el('span', {class: 'local-tools-group-label'});
  const groupChoice = el('div', {class: 'segmented', role: 'radiogroup'});
  const openTab = withIcon(el('md-filled-tonal-button', {id: 'local-tools-open-tab', type: 'button', 'data-header-action': ''}), 'open');
  toolbar.append(el('div', {class: 'local-tools-search'}, [search]), groupLabel, groupChoice, openTab);
  const board = el('div', {class: 'local-tools-board'});
  const status = el('p', {class: 'local-tools-status', role: 'status', 'aria-live': 'polite'});
  root.append(toolbar, el('div', {class: 'local-tools-main'}, [board, status]));
  host.replaceChildren(root);

  const ids = () => localToolIds(isRegistered);
  const total = () => ids().length;
  const entry = id => ({id, label: LOCAL_TOOL_LABELS[id] || text(id, id), summary: LOCAL_TOOL_SUMMARIES[id] || text('Open this tool.', '打開呢個工具。')});
  const searchText = id => { const item = entry(id); return [item.label.en, item.label.yue, item.summary.en, item.summary.yue, LOCAL_TOOL_KEYWORDS[id] || ''].join(' '); };
  const visible = () => ids().filter(id => !matchedIds || matchedIds.has(id));
  const nameOf = id => localized(entry(id).label, language());

  function renderChrome() {
    root.setAttribute('aria-label', localized(LOCAL_TOOLS_LABEL, language()));
    toolbar.setAttribute('aria-label', t('Local tools commands', '本機工具指令'));
    search.setAttribute('label', t('Search tools', '搜尋工具'));
    search.language = language(); search.setLanguage?.(language());
    groupLabel.textContent = t('Group by', '分組方式');
    groupChoice.setAttribute('aria-label', t('Group by', '分組方式'));
    groupChoice.replaceChildren(...[['category', t('Task', '用途')], ['name', t('Name', '名稱')]].map(([id, label]) => {
      const button = el('button', {type: 'button', role: 'radio', 'aria-checked': String(grouping === id), 'data-grouping': id, text: label});
      button.addEventListener('click', () => { if (grouping === id) return; grouping = id; entering = true; renderChrome(); renderBoard(); });
      return button;
    }));
    openTab.replaceChildren(el('span', {text: t('Open in a new tab', '喺新分頁開啟')}));
    openTab.disabled = !selected;
  }

  function card(id, index) {
    const item = entry(id), label = localized(item.label, language()), pinned = pinStore.has(id);
    const open_ = el('button', {type: 'button', class: 'tool-open', 'data-tool': id, tabindex: id === selected ? '0' : '-1', 'aria-current': String(id === selected)});
    open_.append(el('span', {class: 'tool-icon', 'aria-hidden': 'true'}, [symbolGlyph(TOOL_GLYPHS[id] || FALLBACK_GLYPH, 'tool-glyph')]), el('span', {class: 'tool-copy'}, [el('span', {class: 'tool-name', text: label}), el('span', {class: 'tool-summary', text: localized(item.summary, language())})]));
    open_.addEventListener('click', () => { select(id); open(id); });
    open_.addEventListener('focus', () => { if (selected !== id) select(id); });
    open_.addEventListener('keydown', event => keydown(event, id));
    const pin = el('md-icon-button', {class: 'tool-pin', type: 'button', 'data-pin': id, 'data-pinned': String(pinned), 'aria-pressed': String(pinned), 'aria-label': pinned ? t('Unpin {name}', '取消釘選{name}').replaceAll('{name}', label) : t('Pin {name}', '釘選{name}').replaceAll('{name}', label)}, [symbolGlyph(PIN_ICON, 'tool-pin-glyph')]);
    pin.addEventListener('click', () => togglePin(id, label));
    const li = el('li', {class: 'tool-card', 'data-tool': id, 'data-pinned': String(pinned)}, [open_, pin]);
    li.style.setProperty('--tool-i', String(Math.min(index, 11)));
    return li;
  }
  function group(info, startIndex, {tile = true} = {}) {
    const headingId = `tools-group-${info.id}`;
    const section = el('section', {class: 'tool-group', 'data-group': info.id, 'data-tile': String(tile)});
    if (tile) {
      section.setAttribute('aria-labelledby', headingId);
      const shape = glyph([groupShape(info.shape)], 'tool-shape', '0 0 48 48');
      section.append(el('div', {class: 'tool-group-tile'}, [shape, el('h2', {id: headingId, text: localized(info.label, language())}), el('span', {class: 'tool-group-count', text: String(info.ids.length)})]));
    } else section.setAttribute('aria-label', t('All tools', '所有工具'));
    section.append(el('ul', {class: 'tool-cards'}, info.ids.map((id, index) => card(id, startIndex + index))));
    return section;
  }
  function renderBoard() {
    const shown = visible();
    if (!shown.includes(selected)) selected = shown[0] ?? null;
    board.classList.toggle('is-entering', entering); entering = false;
    board.replaceChildren();
    if (!shown.length) {
      board.append(el('div', {class: 'local-tools-empty'}, [emptyScene(doc, 'calm'), el('p', {text: t('No tools match. Change the search.', '冇符合嘅工具。請更改搜尋。')})]));
    } else if (grouping === 'category') {
      let index = 0;
      for (const info of arrangeTools(shown, pinStore.list())) { board.append(group(info, index)); index += info.ids.length; }
    } else {
      const pinned = pinStore.list();
      const sorted = [...shown].sort((a, b) => (pinned.includes(b) - pinned.includes(a)) || nameOf(a).localeCompare(nameOf(b), language() === 'yue' ? 'zh-HK' : 'en'));
      board.append(group({id: 'all', ids: sorted}, 0, {tile: false}));
    }
    const count = shown.length;
    const base = count ? t(`${count} of ${total()} tools`, `${total()} 個工具入面嘅 ${count} 個`) : '';
    const kept = pinStore.persisted ? '' : ' ' + t('Pins are kept only until the app closes.', '釘選只會保留到程式關閉為止。');
    status.textContent = [base, announcement].filter(Boolean).join('. ') + kept;
    announcement = '';
    openTab.disabled = !selected;
  }
  function select(id) {
    selected = id;
    for (const node of board.querySelectorAll('.tool-open')) { const on = node.dataset.tool === id; node.setAttribute('aria-current', String(on)); node.tabIndex = on ? 0 : -1; }
    openTab.disabled = !id;
  }
  function togglePin(id, label) {
    const nowPinned = pinStore.toggle(id);
    announcement = nowPinned ? t('Pinned {name}', '已釘選{name}').replaceAll('{name}', label) : t('Unpinned {name}', '已取消釘選{name}').replaceAll('{name}', label);
    renderBoard();
    board.querySelector(`.tool-pin[data-pin="${id}"]`)?.focus?.();
  }
  function keydown(event, id) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const buttons = [...board.querySelectorAll('.tool-open')], index = buttons.findIndex(node => node.dataset.tool === id);
    const move = {ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, Home: -index, End: buttons.length - 1 - index}[event.key];
    if (move === undefined) return;
    event.preventDefault();
    buttons[Math.max(0, Math.min(buttons.length - 1, index + move))]?.focus();
  }
  openTab.addEventListener('click', () => { if (selected) openInTab(selected); });

  async function applyFilter() {
    const request = ++generation;
    if (!search.query) matchedIds = null;
    else {
      const outcome = await search.filter(ids().map(id => ({id, text: searchText(id)})), {reportOutcome: true});
      if (!alive || request !== generation || outcome.outcome === 'superseded') return;
      matchedIds = new Set((outcome.rows || []).map(item => item.id));
    }
    renderBoard();
  }

  search.addEventListener('search-change', () => { void applyFilter(); });
  renderChrome(); renderBoard(); void applyFilter();
  const stop = subscribeLanguage(() => { renderChrome(); renderBoard(); });
  // The page header may now claim the action; it listens for this event.
  const View = doc.defaultView?.CustomEvent;
  if (View) doc.dispatchEvent(new View('mfe:header-action'));

  return {
    refresh() { renderChrome(); void applyFilter(); },
    focusFirst() { (board.querySelector('.tool-open[tabindex="0"]') || board.querySelector('.tool-open'))?.focus(); },
    count: total,
    destroy() { alive = false; generation++; stop?.(); openTab.remove(); host.replaceChildren(); },
  };
}
