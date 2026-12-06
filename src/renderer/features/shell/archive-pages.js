import {localized, text} from '../../../shared/surface/registry.js';
import {icon, withIcon} from '../../icons.js';

/**
 * Lays out the History and Recycle Bin pages as their boards draw them (DrvHistory and DrvRecycle):
 *  - History: a Version timeline card (title, the history facts, the retention controls and a straight timeline of
 *    one dot per saved version), then one list card.
 *  - Recycle Bin: a summary banner (title, purpose and the Recycle Bin facts), then one list card.
 *  - The list card holds the search field and the filter chips, the selection toolbar, an empty or locked message,
 *    the table, and a footer line with the Statistics fold.
 * It moves the page's existing controls; it adds no mutation of its own. The timeline dots only select a version,
 * exactly as the version radio in each row does.
 */
const COPY = {
  timeline: text('Version timeline', '版本時間線'),
  first: text('First', '最早'),
  latest: text('Latest', '最新'),
  selected: text('Selected: {when}.', '已揀：{when}。'),
  latestAt: text('Latest: {when}.', '最新：{when}。'),
  versions: text('{n} saved versions.', '{n} 個已儲存版本。'),
  oneVersion: text('1 saved version.', '1 個已儲存版本。'),
  noVersions: text('No versions yet.', '仲未有版本。'),
  bannerTitle: text('Deleted files wait here', '已刪除嘅檔案喺度等'),
  bannerText: text('Until you remove them for good. Deleting for good asks twice and cannot be undone.', '直到你永久移除。永久刪除會問兩次，而且無法還原。'),
  lockedTitle: text('This drive is locked', '呢個磁碟已鎖上'),
  emptyHistory: text('No saved versions yet', '仲未有已儲存嘅版本'),
  emptyRecycle: text('The Recycle Bin is empty', '資源回收筒係空嘅'),
  noMatch: text('No matching entries', '搵唔到符合項目'),
  loading: text('Loading', '載入中'),
  showingVersions: text('Showing {n} versions · {k} selected', '顯示 {n} 個版本 · 已揀 {k} 個'),
  showingDeleted: text('{n} deleted entries · {k} selected · Saved versions stay in History.', '{n} 個已刪除項目 · 已揀 {k} 個 · 已儲存嘅版本會留喺歷史。')
};
const fill = (value, values) => String(value).replace(/\{(\w+)\}/g, (match, key) => key in values ? String(values[key]) : match);

/** The title and icon of the list's message for the page's current state. Pure, for tests. */
export function archiveMessage(kind, {state, total, shown}) {
  if (state === 'locked') return {icon: 'lock', title: COPY.lockedTitle};
  if (state === 'loading') return {icon: 'progress', title: COPY.loading};
  if (state === 'ready' && total === 0) return {icon: kind === 'history' ? 'history' : 'delete', title: kind === 'history' ? COPY.emptyHistory : COPY.emptyRecycle};
  if (state === 'ready' && shown === 0) return {icon: 'search', title: COPY.noMatch};
  return {icon: 'info', title: null};
}

/** Oldest first, one dot per version; the selected version, or the latest when none is selected, is the large dot. Pure. */
export function timelineDots(records, selectedId) {
  const list = (Array.isArray(records) ? records : []).filter(row => Number.isFinite(Date.parse(row?.timestampUtc)))
    .slice().sort((a, b) => Date.parse(a.timestampUtc) - Date.parse(b.timestampUtc));
  const chosen = list.some(row => row.id === selectedId) ? selectedId : null;
  return list.map((row, index) => ({id: row.id, time: row.timestampUtc, large: chosen ? row.id === chosen : index === list.length - 1, selected: row.id === chosen}));
}

export function arrangeArchivePage({doc = document, kind, getLanguage = () => 'en', formatDate = String, filters, stats, bulk, onSelectVersion = () => {}}) {
  const view = doc.getElementById('view-' + kind);
  if (!view || view.dataset.boardLayout) return null;
  view.dataset.boardLayout = 'true';
  const say = (copy, values = {}) => fill(localized(copy, getLanguage()), values);
  const make = (tag, className, children = []) => { const node = doc.createElement(tag); if (className) node.className = className; node.append(...children); return node; };
  const table = view.querySelector('mfe-data-table'), message = doc.getElementById(kind + '-message'), actions = doc.getElementById(kind + '-actions');
  const searchHost = doc.getElementById(kind + '-search-host'), bulkHost = view.querySelector('.bulk-host'), scene = view.querySelector('.archive-scene');

  // The list card: search and chips, selection toolbar, message, table, footer.
  const chips = make('div', 'archive-chips');
  const searchRow = make('div', 'archive-search-row', [searchHost, chips]);
  searchHost?.querySelector('mfe-search')?.setAttribute('data-pill', '');
  searchHost?.querySelector('mfe-search')?.render?.();
  const toolbar = make('div', 'archive-toolbar', [bulkHost].filter(Boolean));
  if (kind === 'recycle' && actions) toolbar.append(...actions.children);
  const tile = make('span', 'archive-message-tile'), heading = make('h2', 'archive-message-title');
  const status = make('div', 'archive-message', [tile, heading, message].filter(Boolean));
  const footText = make('p', 'archive-foot-text');
  const foot = make('div', 'archive-foot', [footText, ...(stats?.root ? [stats.root] : [])]);
  const list = make('section', 'archive-card archive-list-card', [searchRow, toolbar, status, ...(table ? [table] : []), foot]);
  list.setAttribute('aria-label', kind === 'history' ? say(text('History', '歷史')) : say(text('Recycle Bin', '資源回收筒')));
  if (scene) scene.hidden = true;
  if (filters?.root) filters.root.hidden = true;

  // The top card: the facts land in `facts`, the chips in `chips` (board-panels draws both).
  const facts = make('div', 'archive-facts');
  let top, dots = null, dotNote = null;
  if (kind === 'history') {
    const timeline = view.querySelector('.history-timeline');
    const head = make('div', 'archive-card-head');
    const title = make('h2', 'archive-card-title'); title.textContent = say(COPY.timeline);
    const note = make('span', 'archive-note');
    head.append(title, note, facts, ...(actions ? [actions] : []));
    dots = make('div', 'archive-dots'); dots.setAttribute('role', 'listbox'); dots.setAttribute('aria-label', say(COPY.timeline));
    const ends = make('div', 'archive-dot-labels'), first = make('span'), latest = make('span');
    dotNote = make('span');
    ends.append(first, dotNote, latest);
    top = make('section', 'archive-card archive-timeline-card', [head, dots, ends, ...(timeline ? [timeline] : [])]);
    top.id = 'history-side';
    top.setAttribute('aria-label', say(COPY.timeline));
    const details = view.querySelector('[data-history-details]');
    if (details) top.append(details);
    top.refreshCopy = () => { title.textContent = say(COPY.timeline); first.textContent = say(COPY.first); latest.textContent = say(COPY.latest); };
    top.note = note;
  } else {
    const glyph = icon('delete', {filled: true}); glyph.classList.add('archive-banner-icon');
    const words = make('div', 'archive-banner-words');
    const title = make('h2'), purpose = make('p');
    words.append(title, purpose);
    top = make('section', 'archive-banner', [glyph, words, facts]);
    top.id = 'recycle-side';
    top.setAttribute('aria-label', say(COPY.bannerTitle));
    top.refreshCopy = () => { title.textContent = say(COPY.bannerTitle); purpose.textContent = say(COPY.bannerText); };
  }
  top.refreshCopy();
  const header = view.querySelector('.page-header');
  if (header) header.after(top, list); else view.prepend(top, list);
  // Old side panels the cards replace.
  doc.getElementById(kind + '-side')?.closest('aside')?.remove();
  view.classList.add('board-archive');

  let lastRecords = [], lastSelected = null;
  function drawDots(records, selectedId) {
    if (!dots) return;
    lastRecords = records; lastSelected = selectedId;
    const points = timelineDots(records, selectedId);
    dots.replaceChildren(make('span', 'archive-dot-line'), ...points.map(point => {
      const dot = make('button', 'archive-dot' + (point.large ? ' is-large' : ''));
      dot.type = 'button'; dot.setAttribute('role', 'option');
      dot.setAttribute('aria-selected', String(point.selected));
      dot.setAttribute('aria-label', formatDate(point.time));
      dot.tabIndex = point.large ? 0 : -1;
      dot.addEventListener('click', () => onSelectVersion(point.id));
      dot.addEventListener('keydown', event => {
        const index = points.findIndex(row => row.id === point.id);
        const next = event.key === 'ArrowRight' ? index + 1 : event.key === 'ArrowLeft' ? index - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? points.length - 1 : null;
        if (next === null || !points[next]) return;
        event.preventDefault(); onSelectVersion(points[next].id); dots.querySelectorAll('.archive-dot')[next]?.focus();
      });
      return dot;
    }));
    const large = points.find(point => point.large);
    dotNote.textContent = large ? say(points.some(point => point.selected) ? COPY.selected : COPY.latestAt, {when: formatDate(large.time)}) : '';
    top.note.textContent = points.length ? (points.length === 1 ? say(COPY.oneVersion) : say(COPY.versions, {n: points.length})) : say(COPY.noVersions);
  }

  function update({state = view.dataset.archiveState || '', total = 0, shown = 0, selected = 0} = {}) {
    const info = archiveMessage(kind, {state, total, shown});
    const hasText = Boolean(message && !message.hidden && message.textContent);
    status.hidden = !hasText;
    tile.replaceChildren(icon(info.icon));
    heading.textContent = info.title ? say(info.title) : '';
    heading.hidden = !info.title;
    view.dataset.archiveRows = String(shown);
    footText.textContent = say(kind === 'history' ? COPY.showingVersions : COPY.showingDeleted, {n: state === 'ready' ? shown : 0, k: selected});
  }

  return {
    chipsHost: chips, factsHost: facts, update, drawDots,
    setLanguage() { top.refreshCopy(); drawDots(lastRecords, lastSelected); update(); },
    destroy() { delete view.dataset.boardLayout; }
  };
}

/** Puts icons on the selection toolbar's action buttons, as the board draws them. */
export function iconArchiveActions(root) {
  for (const [selector, name] of [['#restore-recycled', 'restore'], ['#empty-recycle', 'delete'], ['[data-archive-action=export]', 'export'], ['[data-archive-action=restore]', 'restore']]) {
    const node = root.querySelector(selector);
    if (node && !node.querySelector('[slot=icon]')) withIcon(node, name);
  }
}
