import {localized, text} from '../../../shared/surface/registry.js';
import {storageRing, shortBytes} from '../home-dashboard/storage-ring.js';
import {emptyScene} from '../living-vault/scenes.js';

/**
 * Side panels drawn only from numbers the app really holds: the files kept offline (Offline), the version rows of the
 * open drive (History), and the deleted rows (Recycle Bin). Nothing here is estimated: a figure with no source is left
 * out, and the version rows carry no "kind" (save, backup, restore), so the history chips filter by what the rows do
 * say: file or folder, readable or not.
 */
const pair = (en, yue) => text(en, yue);

export const ARCHIVE_FILTERS = Object.freeze([
  ['all', pair('All', '全部')],
  ['files', pair('Files', '檔案')],
  ['folders', pair('Folders', '資料夾')],
  ['unreadable', pair('Not readable', '讀唔到')]
]);

/** Files marked kept offline, from the file list the page already shows. */
export function summarizeOffline(files) {
  const kept = (Array.isArray(files) ? files : []).filter(file => file?.offline === true);
  const bytes = kept.reduce((sum, file) => sum + (Number.isFinite(Number(file.size)) && Number(file.size) > 0 ? Number(file.size) : 0), 0);
  return {count: kept.length, bytes};
}

/** Count, total size of the files, the oldest row and how many rows can no longer be read. */
export function summarizeArchive(rows) {
  const list = Array.isArray(rows) ? rows : [];
  let bytes = 0, oldest = null, unreadable = 0;
  for (const row of list) {
    if (!row?.isDirectory && Number.isFinite(Number(row?.length)) && Number(row.length) > 0) bytes += Number(row.length);
    const time = Date.parse(row?.timestampUtc);
    if (Number.isFinite(time) && (oldest === null || time < oldest)) oldest = time;
    if (row?.isAvailable === false) unreadable++;
  }
  return {count: list.length, bytes, oldest, unreadable};
}

export function acceptsRow(filter, row) {
  if (filter === 'files') return !row?.isDirectory;
  if (filter === 'folders') return Boolean(row?.isDirectory);
  if (filter === 'unreadable') return row?.isAvailable === false;
  return true;
}

export function mountBoardPanels({doc = document, getLanguage = () => 'en', formatDate = value => String(value), formatBytes = shortBytes, onFilter = () => {}} = {}) {
  const make = (tag, props = {}, children = []) => { const node = doc.createElement(tag); for (const [key, value] of Object.entries(props)) { if (key === 'text') node.textContent = value; else if (key === 'class') node.className = value; else node.setAttribute(key, value); } node.append(...children); return node; };
  const say = (en, yue) => localized(pair(en, yue), getLanguage());
  const facts = rows => make('dl', {class: 'side-facts'}, rows.filter(Boolean).map(([label, value]) => make('div', {}, [make('dt', {text: label}), make('dd', {text: value})])));
  const head = (title, purpose) => make('header', {class: 'side-head'}, [make('h2', {text: title}), make('p', {text: purpose})]);
  const state = {offline: null, offlineFacts: {locked: false, reported: null, complete: true}, history: {rows: [], filter: 'all'}, recycle: {rows: [], filter: 'all'}, space: null, view: ''};

  // ----- Offline: a card at the top of the details pane while the Offline page is open -----
  const inspector = doc.getElementById('inspector');
  const offline = make('section', {id: 'offline-panel', class: 'inspector-section board-side offline-side', 'aria-labelledby': 'offline-panel-title', hidden: ''});
  inspector?.prepend(offline);
  function drawOffline() {
    offline.hidden = state.view !== 'offline';
    if (offline.hidden) return;
    const summary = summarizeOffline(state.offline), {locked, reported, complete} = state.offlineFacts;
    // A locked drive shows no cached figures, and a partly loaded list never passes for the whole drive.
    const count = locked ? '—' : reported !== null ? String(reported) : complete ? String(summary.count) : summary.count + '+';
    const size = locked ? '—' : complete || reported === summary.count ? formatBytes(summary.bytes) : '—';
    const title = make('h2', {id: 'offline-panel-title', text: say('Kept on this PC', '留喺呢部電腦')});
    const ring = storageRing(doc, state.space, {label: state.space ? `${say('Disk holding the storage', '存放加密資料嘅磁碟')}: ${shortBytes(state.space.usedBytes)} / ${shortBytes(state.space.totalBytes)}` : ''});
    const big = make('p', {class: 'side-big'}, [make('strong', {text: size}), make('span', {text: say('kept offline', '已保留離線')})]);
    offline.replaceChildren(make('header', {class: 'side-head'}, [title, make('p', {text: say('They open without the storage folder.', '冇儲存資料夾都開得到。')})]),
      make('div', {class: 'side-figure'}, [...(ring ? [ring] : []), big]),
      facts([[say('Files', '檔案'), count], state.space ? [say('Disk used', '磁碟已用'), `${shortBytes(state.space.usedBytes)} / ${shortBytes(state.space.totalBytes)}`] : null]),
      make('p', {class: 'side-note', text: say('Offline copies stay encrypted. They are removed when the drive is deleted.', '離線副本保持加密，刪除磁碟時會一齊移除。')}));
  }

  // ----- History and Recycle Bin: a panel beside the list -----
  const panels = {};
  // A page laid out as its board (archive-pages.js) gives hosts for the chips and the facts in place of the side
  // panel; the side panel is then removed.
  function hostArchive(kind, hosts) { const old = panels[kind]; if (old?.aside) { old.aside.remove(); old.scene?.remove(); } panels[kind] = {...(old || {}), aside: null, scene: null, hosts}; drawArchive(kind); }
  function mountArchive(kind, {actions = null, stats = null} = {}) {
    const view = doc.getElementById('view-' + kind);
    if (!view || panels[kind]) return;
    const body = make('div', {class: 'side-body'});
    const aside = make('aside', {id: kind + '-side', class: 'board-side archive-side', 'aria-label': kind === 'history' ? say('File history', '檔案歷史') : say('Recycle Bin', '資源回收筒')});
    aside.append(body);
    view.append(aside);
    // A drawn scene stands above the list's message while the list has no rows (CSS shows it only then).
    const message = doc.getElementById(kind + '-message');
    let scene = null;
    if (message && typeof emptyScene === 'function') { scene = make('div', {class: 'archive-scene', 'aria-hidden': 'true'}); scene.append(emptyScene(doc, kind)); message.before(scene); }
    panels[kind] = {aside, body, actions, stats, scene};
    if (actions) actions.classList.add('side-actions');
    if (stats) stats.classList.add('side-stats');
    drawArchive(kind);
  }
  function chips(kind) {
    const group = make('div', {class: 'side-chips', role: 'group', 'aria-label': say('Show', '顯示')});
    for (const [id, label] of ARCHIVE_FILTERS) {
      const chip = make('md-filter-chip', {label: localized(label, getLanguage()), 'data-filter': id});
      chip.selected = state[kind].filter === id;
      if (chip.selected) chip.setAttribute('selected', '');
      chip.addEventListener('click', () => { state[kind].filter = id; for (const other of group.children) other.selected = other.dataset.filter === id; onFilter(kind, id); });
      group.append(chip);
    }
    return group;
  }
  function drawArchive(kind) {
    const panel = panels[kind];
    if (!panel) return;
    const summary = summarizeArchive(state[kind].rows);
    if (panel.hosts) {
      panel.hosts.chips.replaceChildren(chips(kind));
      panel.hosts.facts.replaceChildren(kind === 'history'
        ? facts([[say('Versions kept', '保留嘅版本'), String(summary.count)], summary.oldest !== null ? [say('Oldest version', '最舊版本'), formatDate(new Date(summary.oldest).toISOString())] : null, [say('Space used by history', '歷史佔用'), formatBytes(summary.bytes)], summary.unreadable ? [say('Not readable', '讀唔到'), String(summary.unreadable)] : null])
        : facts([[say('Items', '項目'), String(summary.count)], [say('Size held', '佔用空間'), formatBytes(summary.bytes)], [say('Oldest', '最舊'), summary.oldest !== null ? formatDate(new Date(summary.oldest).toISOString()) : say('None', '冇')]]));
      return;
    }
    const parts = [];
    if (kind === 'history') {
      parts.push(head(say('File history', '檔案歷史'), say('Every save is a version you can open or restore.', '每次儲存都係一個可以開啟或還原嘅版本。')), chips(kind),
        facts([[say('Versions kept', '保留嘅版本'), String(summary.count)], summary.oldest !== null ? [say('Oldest version', '最舊版本'), formatDate(new Date(summary.oldest).toISOString())] : null, [say('Space used by history', '歷史佔用'), formatBytes(summary.bytes)], summary.unreadable ? [say('Not readable', '讀唔到'), String(summary.unreadable)] : null]));
    } else {
      parts.push(head(say('Deleted files wait here', '已刪除嘅檔案喺度等'), say('Until you remove them for good.', '直到你永久移除。')), chips(kind),
        facts([[say('Items', '項目'), String(summary.count)], [say('Space held', '佔用空間'), formatBytes(summary.bytes)], summary.oldest !== null ? [say('Oldest', '最舊'), formatDate(new Date(summary.oldest).toISOString())] : null]));
    }
    if (panel.actions) parts.push(make('div', {class: 'side-section'}, [panel.actions]));
    if (panel.stats) parts.push(make('div', {class: 'side-section'}, [panel.stats]));
    if (kind === 'recycle') parts.push(make('p', {class: 'side-note warn', text: say('Deleting for good asks twice and cannot be undone.', '永久刪除會問兩次，而且無法還原。')}));
    panel.body.replaceChildren(...parts);
  }

  return {
    mountArchive, hostArchive,
    /** The rows the list shows for the chip chosen in a panel. */
    filterRows: (kind, rows) => (state[kind] ? rows.filter(row => acceptsRow(state[kind].filter, row)) : rows),
    updateOffline({view, files, space, locked = false, reported = null, complete = true}) { state.view = view; state.offline = files; state.space = space || null; state.offlineFacts = {locked: locked === true, reported: Number.isSafeInteger(reported) && reported >= 0 ? reported : null, complete: complete !== false}; drawOffline(); },
    updateArchive(kind, rows) { if (!state[kind]) return; state[kind].rows = Array.isArray(rows) ? rows : []; drawArchive(kind); },
    setLanguage() { drawOffline(); drawArchive('history'); drawArchive('recycle'); },
    destroy() { offline.remove(); for (const panel of Object.values(panels)) { panel.aside?.remove(); panel.scene?.remove(); } }
  };
}
