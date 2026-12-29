import {openContextMenu} from '../../../shared/surface/overlay.js';
import {splitFilePath, shortWhen, listWhen, fileKindIcon} from './file-row-text.js';
import {announceDrive,driveAvatar} from '../living-vault/identity.js';
import {emptyScene} from '../living-vault/scenes.js';
import {createDriveSearch} from './drive-search.js';
import {openDriveFolderMenu} from './drive-folders.js';
import {text} from '../../../shared/surface/registry.js';
import {control} from '../../../shared/surface/controls.js';
import {icon} from '../../icons.js';
import {SHELL_COPY} from './copy.js';
import {statusBarState, detailsPaneState} from '../storage-maintenance/auto-backup/model.js';
import {applyViewportClasses, effectiveWidth} from './viewport.js';
import {buildFolderTree, flattenFolderTree, ancestorFolders, fileInFolder, relativeName, breadcrumbs, sortFiles, SORT_KEYS} from './folder-tree.js';

const PART_CELL_LIMIT = 96;
const VERSION_LIMIT = 5;
const SORT_LABELS = {name: ['Name', '名稱'], availability: ['Availability', '可用狀態'], size: ['Size', '大小'], modified: ['Modified', '修改時間'], added: ['Added to drive', '加入磁碟時間'], parts: ['Parts', '部份']};
const AVAILABILITY_FILTERS = [['all', 'All files'], ['offline', 'Available offline'], ['storage', 'Encrypted storage only']];

/** "M:" for a stored drive letter such as "M:\\" or "M". */
export function driveLetterLabel(value) {
  const letter = String(value ?? '').replace(/[:\\/]+$/, '');
  return /^[A-Za-z]$/.test(letter) ? `${letter.toUpperCase()}:` : '';
}

/** The visual state of a drive tab, from one session summary. */
export function sessionTabState(session) {
  if (session?.recoveryRequired) return 'recovery';
  if (session?.operation) return 'busy';
  if (session?.locked) return 'locked';
  return session?.mounted ? 'mounted' : 'unlocked';
}

/** Builds the part map: one cell per encrypted part, capped so a huge file never floods the pane. */
export function partMapShape(partCount) {
  const count = Number.isFinite(Number(partCount)) ? Math.max(0, Math.floor(Number(partCount))) : 0;
  return {count, shown: Math.min(count, PART_CELL_LIMIT), truncated: count > PART_CELL_LIMIT};
}

/**
 * The workspace chrome: drive tabs in the title bar, the folder tree, breadcrumb and filters, the inspector,
 * the transfers strip and the status bar. It renders from the same state the file table already uses and holds
 * no vault data of its own beyond what is needed to draw the current frame.
 */
const BACKUP_POLL_MS = 5000;

export function mountWorkspaceChrome({doc = document, translate, getLanguage, hooks}) {
  const $ = id => doc.getElementById(id);
  const t = (source, values) => translate(source, values ? {values} : undefined);
  const copyFor = source => SHELL_COPY[source] || source;
  const scope = {folder: '', availability: 'all', sort: {key: 'name', direction: 'asc'}};
  const expanded = new Set();
  let snapshot = {state: null, files: [], selected: null, busy: false, hasMore: false};
  let treeSignature = '', versionsToken = 0, backupToken = 0, backupKey = '', backupText = '';
  let treeSection = null, treeHost = null, treeTitle = null;
  let autoBackupStatus = null, disposed = false;
  const disposers = [];
  const listen = (target, type, handler, options) => {
    if (!target) return;
    target.addEventListener(type, handler, options);
    disposers.push(() => target.removeEventListener(type, handler, options));
  };

  // The toolbar dropdowns, as the Dropdowns board draws them: 256px wide, each with its own filter label, an icon on
  // every command row, a check on the chosen row of a choice list, and live controls (the sort order) that keep it open.
  const DROPDOWN_WIDTH = 256;
  const menu = (anchor, event, entries, {search} = {}) => openContextMenu({
    anchor, event, target: anchor, language: getLanguage(), width: DROPDOWN_WIDTH,
    ...(search ? {searchLabel: {en: search, yue: copyFor(search)}} : {}),
    items: entries.map(entry => ({id: entry.id, label: entry.literal ? {en: entry.label, yue: entry.label} : text(entry.label, entry.yue ?? copyFor(entry.label)), disabled: entry.disabled, run: entry.run,
      ...(entry.icon ? {icon: entry.icon} : {}), ...(typeof entry.checked === 'boolean' ? {checked: entry.checked} : {}),
      ...(entry.section !== undefined ? {section: entry.section} : {}), ...(entry.control ? {control: entry.control} : {}), ...(entry.info ? {info: entry.info} : {})}))
  });
  const scopeChanged = () => { renderBreadcrumb(); renderFilterLabel(); renderSortHeaders(); renderTreeSelection(); hooks.onScopeChange(); };

  /* ---------- drive tabs ---------- */
  const tabsHost = $('drive-tabs');
  function renderTabs() {
    if (!tabsHost) return;
    const {state} = snapshot;
    const sessions = state?.sessions?.length ? state.sessions : state ? [{sessionId: state.sessionId, driveName: state.driveName, driveLetter: state.driveLetter, locked: state.locked, mounted: state.mounted}] : [];
    const signature = JSON.stringify([state?.sessionId, getLanguage(), hooks.appearanceVersion?.() ?? 0, sessions.map(s => [s.sessionId, s.driveName, s.driveLetter, s.locked, s.mounted, Boolean(s.operation), Boolean(s.recoveryRequired)])]);
    if (tabsHost.dataset.signature !== signature) {
      tabsHost.dataset.signature = signature;
      tabsHost.setAttribute('aria-label', t('Drives'));
      const fragment = doc.createDocumentFragment();
      sessions.forEach((session, index) => {
        const tab = doc.createElement('div');
        const active = session.sessionId === state?.sessionId;
        tab.className = 'drive-tab';
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        tab.dataset.sessionId = session.sessionId;
        tab.dataset.state = sessionTabState(session);
        const name = session.driveName || `${t('Vault')} ${index + 1}`;
        const letter = driveLetterLabel(session.driveLetter);
        const status = t(session.recoveryRequired ? 'Recovery required' : session.operation ? 'Working…' : session.locked ? 'Locked' : session.mounted ? 'Mounted' : 'Unlocked · not mounted');
        tab.setAttribute('aria-label', [letter, name, status].filter(Boolean).join(' · '));
        tab.title = tab.getAttribute('aria-label');
        const dot = doc.createElement('span'); dot.className = 'drive-tab-dot'; dot.setAttribute('aria-hidden', 'true');
        const label = doc.createElement('span'); label.className = 'drive-tab-name';
        if (letter) { const strong = doc.createElement('strong'); strong.textContent = letter; label.append(strong, ' '); }
        label.append(name);
        tab.append(driveAvatar(doc, session, {appearance: hooks.driveAppearance?.(session.sessionId)}), dot, label);
        fragment.append(tab);
      });
      tabsHost.replaceChildren(fragment);
      renderTreeDrives(sessions);
      announceDrive(doc, sessions.find(session => session.sessionId === state?.sessionId) || null);
      renderSwitcher(sessions);
    }
    const remove = $('drive-tab-remove');
    const removeSource = $('remove-vault-session');
    if (remove && removeSource) remove.hidden = removeSource.disabled !== false;
  }
  /* ---------- drives in the navigation tree and the title bar drive switcher ---------- */
  const switcher = $('drive-switcher');
  let treeDrives = null, driveSearch = null;
  const sessionName = (session, index) => session.driveName || `${t('Vault')} ${index + 1}`;
  const sessionStatus = session => t(session.recoveryRequired ? 'Recovery required' : session.operation ? 'Working…' : session.locked ? 'Locked' : session.mounted ? 'Mounted' : 'Unlocked · not mounted');
  function renderTreeDrives(sessions) {
    if (!treeSection) return;
    if (!treeDrives) { treeDrives = doc.createElement('div'); treeDrives.className = 'tree-drives'; treeDrives.setAttribute('role', 'group'); treeDrives.setAttribute('aria-label', t('Drives')); treeSection.prepend(treeDrives); }
    const {state} = snapshot;
    const fragment = doc.createDocumentFragment();
    sessions.forEach((session, index) => {
      const active = session.sessionId === state?.sessionId;
      const row = doc.createElement('div');
      row.className = 'tree-drive'; row.setAttribute('role', 'button'); row.tabIndex = 0;
      row.dataset.sessionId = session.sessionId; row.dataset.state = sessionTabState(session);
      if (active) row.setAttribute('aria-current', 'true');
      const letter = driveLetterLabel(session.driveLetter), name = sessionName(session, index), status = sessionStatus(session);
      row.setAttribute('aria-label', [letter, name, status].filter(Boolean).join(' · '));
      row.title = row.getAttribute('aria-label');
      const label = doc.createElement('span'); label.className = 'tree-drive-name';
      if (letter) { const strong = doc.createElement('strong'); strong.textContent = letter; label.append(strong, ' '); }
      label.append(name);
      const badge = doc.createElement('span'); badge.className = 'tree-drive-state'; if (session.locked) badge.append(icon('lock')); badge.setAttribute('aria-hidden', 'true');
      // The state in words sits under the name, so it never depends on colour or a small mark alone.
      const words = doc.createElement('span'); words.className = 'tree-drive-status'; words.setAttribute('aria-hidden', 'true'); words.textContent = status; label.append(words);
      // A drive's own icon replaces the generic one, and its banner sits behind the row.
      const art = hooks.driveAppearance?.(session.sessionId);
      const mark = driveAvatar(doc, session, {appearance: art});
      if (art?.banner) { row.classList.add('has-banner'); row.style.setProperty('--drive-banner', `url("${art.banner}")`); }
      row.append(mark, label, badge);
      fragment.append(row);
      if (hooks.openFolder || hooks.removeDrive) {
        // One cell holds this drive's buttons so the two-column list keeps its shape.
        const actions = doc.createElement('div'); actions.className = 'tree-drive-folders'; actions.dataset.sessionId = session.sessionId;
        if (hooks.openFolder) {
          const folders = doc.createElement('md-icon-button'); folders.type = 'button';
          folders.setAttribute('aria-haspopup', 'menu'); folders.setAttribute('aria-label', `${t('Open a drive folder')}: ${[letter, name].filter(Boolean).join(' ')}`); folders.title = t('Open a drive folder');
          folders.append(icon('folder'));
          folders.addEventListener('click', event => openDriveFolderMenu({anchor: folders, event, language: getLanguage(), sessionId: session.sessionId, open: hooks.openFolder}));
          actions.append(folders);
        }
        if (hooks.removeDrive) {
          // Removing never deletes files, so it is always offered; an unlocked drive is locked first.
        const removable = (session.sessionId !== 'main' || Boolean(state?.storageDir));
          const remove = doc.createElement('md-icon-button'); remove.type = 'button';
          remove.setAttribute('aria-label', `${t('Remove from list')}: ${[letter, name].filter(Boolean).join(' ')}`); remove.title = t(removable ? 'Remove from list' : 'Lock the drive to remove it from the list.');
          remove.disabled = !removable; remove.append(icon('delete'));
          remove.addEventListener('click', () => { if (!remove.disabled) hooks.removeDrive(session.sessionId); });
          actions.append(remove);
        }
        fragment.append(actions);
      }
    });
    treeDrives.replaceChildren(fragment);
    // A long list is searched, never shown in part by accident: the open drive always stays.
    driveSearch = driveSearch || createDriveSearch({doc, host: treeSection, before: treeDrives, t, getLanguage});
    driveSearch.update({sessions, open: state?.sessionId, container: treeDrives, describe: {name: sessionName, letter: session => driveLetterLabel(session.driveLetter), status: sessionStatus}});
    // The open drive's folders sit right under its row.
    const current = treeDrives.querySelector('[aria-current=true]');
    if (treeHost) { if (current) (current.nextElementSibling?.matches('.tree-drive-folders') ? current.nextElementSibling : current).after(treeHost); else treeDrives.after(treeHost); }
  }
  function renderSwitcher(sessions) {
    if (!switcher) return;
    const {state} = snapshot;
    const index = sessions.findIndex(session => session.sessionId === state?.sessionId);
    const session = sessions[index];
    const nameNode = switcher.querySelector('.drive-switcher-name');
    const letter = driveLetterLabel(session?.driveLetter);
    const label = session ? [letter, sessionName(session, index)].filter(Boolean).join(' ') : t('Drives');
    if (nameNode) nameNode.textContent = label;
    switcher.setAttribute('aria-label', `${t('Switch drive')}: ${label}`);
  }
  const showDriveView = () => doc.querySelector('mfe-navigation-rail')?.onActivate?.('drive');
  listen(switcher, 'click', event => {
    const {state} = snapshot;
    const sessions = state?.sessions?.length ? state.sessions : state ? [{sessionId: state.sessionId, driveName: state.driveName, driveLetter: state.driveLetter, locked: state.locked, mounted: state.mounted}] : [];
    menu(switcher, event, [
      ...sessions.map((session, index) => ({id: `drive:${session.sessionId}`, checked: session.sessionId === state?.sessionId, section: 0, label: [driveLetterLabel(session.driveLetter), sessionName(session, index), '·', sessionStatus(session)].filter(Boolean).join(' '), yue: [driveLetterLabel(session.driveLetter), sessionName(session, index), '·', sessionStatus(session)].filter(Boolean).join(' '), run: () => { if (session.sessionId !== state?.sessionId) hooks.selectSession(session.sessionId); showDriveView(); }})),
      {id: 'drive:add', label: 'Add a drive', icon: 'add', section: 1, run: () => hooks.addSession()}
    ], {search: 'Filter drives'});
  });
  listen(tabsHost, 'click', event => {
    const tab = event.target.closest?.('[role=tab]');
    if (tab && tab.dataset.sessionId !== snapshot.state?.sessionId) hooks.selectSession(tab.dataset.sessionId);
  });
  listen(tabsHost, 'keydown', event => {
    const tab = event.target.closest?.('[role=tab]');
    if (!tab) return;
    const tabs = [...tabsHost.querySelectorAll('[role=tab]')];
    const index = tabs.indexOf(tab);
    const move = {ArrowRight: 1, ArrowLeft: -1}[event.key];
    if (move) { event.preventDefault(); const next = tabs[(index + move + tabs.length) % tabs.length]; next.tabIndex = 0; tab.tabIndex = -1; next.focus(); }
    else if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); (event.key === 'Home' ? tabs[0] : tabs.at(-1))?.focus(); }
    else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); tab.click(); }
  });
  const addButton = $('drive-tab-add');
  if (addButton) {
    addButton.setAttribute('title', t('Add a drive'));
    addButton.setAttribute('aria-label', t('Open or create a drive'));
    listen(addButton, 'click', () => hooks.addSession());
    const remove = control('md-icon-button', {id: 'drive-tab-remove', class: 'drive-tab-remove', hidden: true, 'aria-label': t('Remove this locked drive from the list'), title: t('Remove this locked drive from the list'), 'data-icon': 'close'});
    addButton.after(remove);
    listen(remove, 'click', () => hooks.removeSession());
    remove.replaceChildren(icon('close'));
  }

  /* ---------- folder tree ---------- */
  function mountTree() {
    const sidebar = doc.querySelector('.sidebar');
    if (!sidebar || treeSection) return;
    treeSection = doc.createElement('section'); treeSection.className = 'folder-pane'; treeSection.setAttribute('aria-labelledby', 'folder-pane-title');
    treeTitle = doc.createElement('p'); treeTitle.id = 'folder-pane-title'; treeTitle.className = 'pane-label';
    treeHost = doc.createElement('div'); treeHost.id = 'folder-tree'; treeHost.className = 'folder-tree'; treeHost.setAttribute('role', 'tree');
    treeSection.append(treeTitle, treeHost);
    // The drives and their folders live inside the navigation tree when it is there.
    const rail = doc.querySelector('mfe-navigation-rail');
    if (rail) { treeSection.slot = 'drives'; rail.append(treeSection); } else sidebar.prepend(treeSection);
    listen(treeSection, 'keydown', event => { const row = event.target.closest?.('.tree-drive'); if (row && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); row.click(); } });
    listen(treeSection, 'click', event => {
      const row = event.target.closest?.('.tree-drive');
      if (!row) return;
      if (row.dataset.sessionId !== snapshot.state?.sessionId) hooks.selectSession(row.dataset.sessionId);
      showDriveView();
    });
    listen(treeHost, 'click', event => {
      const row = event.target.closest?.('[role=treeitem]');
      if (!row) return;
      const path = row.dataset.path;
      if (event.target.closest('.tree-caret') && row.dataset.hasChildren === 'true') toggleFolder(path);
      else selectFolder(path);
    });
    listen(treeHost, 'keydown', event => {
      const row = event.target.closest?.('[role=treeitem]');
      if (!row) return;
      const rows = [...treeHost.querySelectorAll('[role=treeitem]')];
      const index = rows.indexOf(row);
      const focusRow = target => { if (!target) return; rows.forEach(item => { item.tabIndex = -1; }); target.tabIndex = 0; target.focus(); };
      if (event.key === 'ArrowDown') { event.preventDefault(); focusRow(rows[index + 1]); }
      else if (event.key === 'ArrowUp') { event.preventDefault(); focusRow(rows[index - 1]); }
      else if (event.key === 'ArrowRight' && row.dataset.hasChildren === 'true' && row.getAttribute('aria-expanded') === 'false') { event.preventDefault(); toggleFolder(row.dataset.path); }
      else if (event.key === 'ArrowLeft' && row.getAttribute('aria-expanded') === 'true') { event.preventDefault(); toggleFolder(row.dataset.path); }
      else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectFolder(row.dataset.path); }
    });
  }
  function toggleFolder(path) {
    if (expanded.has(path)) expanded.delete(path); else expanded.add(path);
    treeSignature = '';
    renderTree();
    queueMicrotask(() => treeHost?.querySelector(`[data-path="${CSS.escape(path)}"]`)?.focus());
  }
  function selectFolder(path) {
    scope.folder = path;
    for (const ancestor of ancestorFolders(path + '/x')) expanded.add(ancestor);
    treeSignature = '';
    scopeChanged();
    renderTree();
    queueMicrotask(() => treeHost?.querySelector(`[data-path="${CSS.escape(path)}"]`)?.focus());
  }
  function renderTree() {
    if (!treeHost) return;
    const {state, files} = snapshot;
    const unlocked = Boolean(state) && !state.locked;
    const signature = JSON.stringify([unlocked, scope.folder, [...expanded], getLanguage(), files.map(file => file.path)]);
    if (signature === treeSignature) return;
    treeSignature = signature;
    const letter = driveLetterLabel(state?.driveLetter);
    treeTitle.textContent = [letter, state?.driveName].filter(Boolean).join(' ') || t('FOLDERS');
    if (!unlocked) {
      const note = doc.createElement('p'); note.className = 'muted tree-note'; note.textContent = t('Folders appear after unlock. Nothing readable is stored on this PC while locked.');
      treeHost.replaceChildren(note);
      return;
    }
    const tree = buildFolderTree(files);
    const rows = [{path: '', name: t('All files'), depth: 0, count: tree.count, hasChildren: false, expanded: false}, ...flattenFolderTree(tree, expanded)];
    const fragment = doc.createDocumentFragment();
    rows.forEach((row, index) => {
      const item = doc.createElement('div');
      item.className = 'tree-row'; item.setAttribute('role', 'treeitem'); item.dataset.path = row.path; item.dataset.hasChildren = String(row.hasChildren);
      item.setAttribute('aria-level', String(row.depth + 1)); item.setAttribute('aria-selected', String(row.path === scope.folder));
      if (row.hasChildren) item.setAttribute('aria-expanded', String(row.expanded));
      item.tabIndex = row.path === scope.folder || (index === 0 && !scope.folder) ? 0 : -1;
      item.style.setProperty('--tree-depth', String(Math.max(0, row.depth - 1)));
      item.title = row.path || row.name;
      const caret = doc.createElement('span'); caret.className = 'tree-caret'; caret.setAttribute('aria-hidden', 'true'); if (row.hasChildren) caret.replaceChildren(icon(row.expanded ? 'expand' : 'right', {doc})); else caret.replaceChildren();
      const name = doc.createElement('span'); name.className = 'tree-name'; name.textContent = row.name;
      const count = doc.createElement('span'); count.className = 'tree-count'; count.textContent = String(row.count);
      item.append(caret, name, count);
      fragment.append(item);
    });
    treeHost.replaceChildren(fragment);
  }
  function renderTreeSelection() {
    if (!treeHost) return;
    for (const item of treeHost.querySelectorAll('[role=treeitem]')) item.setAttribute('aria-selected', String(item.dataset.path === scope.folder));
  }

  /* ---------- breadcrumb and filter ---------- */
  function renderBreadcrumb() {
    const host = $('breadcrumb');
    if (!host) return;
    const state = snapshot.state;
    const root = [driveLetterLabel(state?.driveLetter), state?.driveName].filter(Boolean).join(' ') || t('All files');
    const fragment = doc.createDocumentFragment();
    const add = (label, path, current) => {
      if (fragment.childNodes.length) { const sep = doc.createElement('span'); sep.className = 'crumb-sep'; sep.setAttribute('aria-hidden', 'true'); sep.textContent = '›'; fragment.append(sep); }
      const crumb = doc.createElement(current ? 'strong' : 'a');
      crumb.className = 'crumb'; crumb.textContent = label;
      if (current) crumb.setAttribute('aria-current', 'page');
      else { crumb.href = '#'; crumb.dataset.path = path; crumb.title = t('Navigate to this folder'); }
      fragment.append(crumb);
    };
    const trail = breadcrumbs(scope.folder);
    add(root, '', trail.length === 0);
    trail.forEach((crumb, index) => add(crumb.name, crumb.path, index === trail.length - 1));
    host.replaceChildren(fragment);
  }
  listen($('breadcrumb'), 'click', event => {
    const crumb = event.target.closest?.('a[data-path]');
    if (!crumb) return;
    event.preventDefault();
    selectFolder(crumb.dataset.path);
  });
  function renderFilterLabel() {
    const label = $('filter-label');
    const [, name] = AVAILABILITY_FILTERS.find(([id]) => id === scope.availability) || AVAILABILITY_FILTERS[0];
    if (label) label.textContent = scope.availability === 'all' ? t('Filter') : t('Filter: {name}', {name: t(name)});
    $('filter-button')?.toggleAttribute('data-active', scope.availability !== 'all');
  }
  listen($('filter-button'), 'click', event => menu($('filter-button'), event, AVAILABILITY_FILTERS.map(([id, label]) => ({
    id, label, checked: scope.availability === id, run: () => { scope.availability = id; scopeChanged(); }
  })), {search: 'Filter availability'}));

  /* ---------- sortable headers ---------- */
  function renderSortHeaders() {
    for (const header of doc.querySelectorAll('#view-drive th[data-sort]')) {
      const key = header.dataset.sort;
      const active = key === scope.sort.key;
      header.setAttribute('aria-sort', active ? (scope.sort.direction === 'asc' ? 'ascending' : 'descending') : 'none');
      header.title = t('Sort by {column}', {column: t(header.dataset.sourceLabel || header.textContent.replace(/[▴▾]/g, '').trim())});
      header.dataset.direction = active ? scope.sort.direction : '';
    }
  }
  function sortBy(key) {
    if (!SORT_KEYS.includes(key)) return;
    scope.sort = scope.sort.key === key ? {key, direction: scope.sort.direction === 'asc' ? 'desc' : 'asc'} : {key, direction: key === 'modified' || key === 'added' || key === 'size' ? 'desc' : 'asc'};
    scopeChanged();
  }
  // Narrow windows hide the column headers, so the same sort choices live in a menu.
  // The chosen column is checked; Order is a live choice that flips the direction and keeps the menu open.
  const sortOrder = {type: 'choice', wide: true, options: [{value: 'asc', label: {en: 'Ascending', yue: '由細到大'}}, {value: 'desc', label: {en: 'Descending', yue: '由大到細'}}],
    get: () => scope.sort.direction, set: value => { if (value !== 'asc' && value !== 'desc') return; scope.sort = {...scope.sort, direction: value}; scopeChanged(); }};
  listen($('sort-button'), 'click', event => menu($('sort-button'), event, [
    ...SORT_KEYS.map(key => ({id: key, label: SORT_LABELS[key][0], yue: SORT_LABELS[key][1], checked: scope.sort.key === key, section: 0, run: () => { if (scope.sort.key !== key) sortBy(key); }})),
    {id: 'sort-order', label: 'Order', yue: '次序', icon: 'sort', section: 1, control: sortOrder, info: {en: 'Ascending puts A, the smallest and the oldest first.', yue: '由細到大會將 A、最細同最舊嘅擺先。'}}
  ], {search: 'Filter sort options'}));
  const headerRow = doc.querySelector('#view-drive thead tr');
  listen(headerRow, 'click', event => { const header = event.target.closest?.('th[data-sort]'); if (header) sortBy(header.dataset.sort); });
  listen(headerRow, 'keydown', event => { const header = event.target.closest?.('th[data-sort]'); if (header && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); sortBy(header.dataset.sort); } });

  /* ---------- commands: New, Copy path, More, backup, inspector toggle ---------- */
  listen($('new-button'), 'click', event => menu($('new-button'), event, [
    {id: 'create', label: 'Create a drive', icon: 'add', run: () => $('create-button').click()},
    {id: 'unlock', label: 'Unlock existing drive', icon: 'lock_open', run: () => $('unlock-button').click()},
    {id: 'import', label: 'Import files', icon: 'upload', disabled: Boolean($('import-button').disabled), run: () => $('import-button').click()}
  ], {search: 'Filter New'}));
  listen($('copy-path-button'), 'click', async () => {
    const file = snapshot.selected;
    if (!file) return;
    try { await hooks.copyText(String(file.path)); hooks.toast('Path copied.'); } catch { hooks.toast('Path could not be copied.'); }
  });
  listen($('backup-now-button'), 'click', () => doc.defaultView.dispatchEvent(new CustomEvent('mfe:open-cloud-backup', {detail: {sessionId: snapshot.state?.sessionId ?? null}})));
  listen($('inspector-backup-settings'), 'click', () => hooks.openView('storage'));
  const commandBar = $('command-bar');
  const commandButtons = () => [...doc.querySelectorAll('#command-bar .file-actions > :is(md-text-button,md-outlined-button,md-filled-button)')].filter(button => button.id !== 'more-button');
  const hiddenCommands = () => commandButtons().filter(button => !button.hidden && button.dataset.overflow === 'true');
  // The information icon in front of a command travels with it.
  const guideOf = button => (button.previousElementSibling?.localName === 'mfe-control-guidance' ? button.previousElementSibling : null);
  // Attributes are written only when they change: every write is a DOM mutation that other observers react to.
  const setOverflow = (button, value) => { for (const node of [button, guideOf(button)]) { if (!node) continue; if (value) { if (node.dataset.overflow !== 'true') node.dataset.overflow = 'true'; } else if (node.dataset.overflow !== undefined) delete node.dataset.overflow; } };
  let overflowKey = null, barWidth = null;
  /**
   * Fits the commands to the bar: while they do not fit, the least important visible command moves into the More menu.
   * Higher priority numbers leave first; equal priorities leave from the end of the bar.
   */
  function renderOverflow() {
    const more = $('more-button');
    const bar = doc.querySelector('#command-bar .file-actions');
    if (!more || !bar) return;
    const buttons = commandButtons();
    // Fitting forces several layouts. State updates arrive often and rarely change the bar, so skip when its width,
    // its visible commands and their labels are what they were last time.
    // The width comes from the resize observer, so an unchanged bar costs no layout read at all.
    const key = [barWidth, t('More commands'), ...buttons.map(button => `${button.id}:${button.hidden ? 0 : 1}:${button.textContent.length}`)].join('|');
    if (key === overflowKey) return;
    overflowKey = key;
    for (const button of buttons) {
      if (button.id === 'force-lock-button' && button.dataset.priority !== '4') button.dataset.priority = '4';
      if (button.id === 'file-details-button' && button.dataset.priority !== '3') button.dataset.priority = '3';
      setOverflow(button, false);
    }
    if (more.getAttribute('aria-label') !== t('More commands')) more.setAttribute('aria-label', t('More commands'));
    more.hidden = false;
    const shown = buttons.filter(button => !button.hidden);
    const order = shown.map((button, index) => ({button, index, priority: Number(button.dataset.priority ?? 2)})).sort((a, b) => b.priority - a.priority || b.index - a.index);
    let guard = order.length;
    for (const entry of order) {
      // The bar keeps the eight commands the app window design shows; less frequent ones (priority 3 and up) always
      // live in the More menu, and the rest move there only when the bar is too narrow.
      if (entry.priority >= 3) { setOverflow(entry.button, true); continue; }
      if (bar.scrollWidth <= bar.clientWidth + 1 || guard-- <= 0) break;
      setOverflow(entry.button, true);
    }
    more.hidden = hiddenCommands().length === 0;
  }
  listen($('more-button'), 'click', event => {
    // Each row keeps the icon its toolbar button shows.
    const entries = hiddenCommands().map(button => ({id: button.id, label: button.textContent.trim().replace(/\s+/g, ' '), literal: true, icon: button.querySelector('[data-icon]')?.dataset.icon, disabled: button.disabled, run: () => button.click()}));
    menu($('more-button'), event, entries, {search: 'Filter commands'});
  });
  if (commandBar && typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(entries => { const width = entries.at(-1)?.contentRect?.width; barWidth = Number.isFinite(width) ? Math.round(width) : null; renderOverflow(); });
    observer.observe(commandBar);
    disposers.push(() => observer.disconnect());
  }

  /* ---------- inspector ---------- */
  const inspector = $('inspector');
  function setInspectorOpen(open) {
    if (!inspector) return;
    inspector.toggleAttribute('data-open', open);
    $('inspector-toggle')?.setAttribute('aria-expanded', String(open));
  }
  listen($('inspector-toggle'), 'click', () => setInspectorOpen(!inspector.hasAttribute('data-open')));
  listen(doc, 'keydown', event => { if (event.key === 'Escape' && inspector?.hasAttribute('data-open') && !doc.querySelector('mfe-dialog[open],md-dialog[open],dialog[open]')) { setInspectorOpen(false); $('inspector-toggle')?.focus(); } });
  // The Details group shows what the selected file is; its actions stay in the command bar, its More menu and the file's
  // own menu, as the app window design arranges them.
  // A narrow window shows Details as a sheet with its own Close button; the docked group closes from its tab instead.
  const sectionTitle = $('inspector-title');
  if (sectionTitle && !$('inspector-close')) {
    const close = control('md-icon-button', {id: 'inspector-close', class: 'inspector-close', 'aria-label': t('Close details'), 'data-icon': 'close'});
    close.replaceChildren(icon('close'));
    listen(close, 'click', () => { setInspectorOpen(false); $('inspector-toggle')?.focus(); });
    sectionTitle.parentElement.prepend(close);
  }
  const formatDate = value => { const date = new Date(value); return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat(getLanguage() === 'yue' ? 'zh-HK' : 'en', {month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'}).format(date); };
  function renderInspector() {
    const file = snapshot.selected;
    const name = $('inspector-name'), meta = $('inspector-meta');
    if (!name) return;
    // As the app window design draws it: the file's kind on a tonal tile, its name, then size, parts and availability.
    const shown = file ? splitFilePath(relativeName(file, '')) : null;
    name.textContent = file ? shown.name : t('Select a file to see its details.');
    name.title = file ? relativeName(file, '') : '';
    const mark = $('inspector-file-mark');
    if (mark) { const kind = file ? fileKindIcon(shown.name) : 'file'; if (mark.dataset.kind !== kind) { mark.dataset.kind = kind; mark.replaceChildren(icon(kind, {filled: true})); } mark.hidden = !file; }
    const sizeText = file && Number.isFinite(file.size) ? hooks.formatBytes(file.size) : '';
    const partsText = file && Number.isFinite(file.partCount) ? (file.partCount === 1 ? t('1 part') : t('{count} parts', {count: file.partCount})) : '';
    meta.textContent = file ? [shown.folder, sizeText, partsText, t(file.offline ? 'Offline' : 'Online')].filter(Boolean).join(' · ') : '';
    const partsSection = $('inspector-parts-section'), grid = $('inspector-parts'), label = $('inspector-parts-label'), note = $('inspector-parts-note');
    const shape = partMapShape(file?.partCount);
    partsSection.hidden = shape.count === 0;
    const partsKey = `${file?.id}|${shape.count}|${shape.shown}|${file?.offline}`;
    if (grid.dataset.key !== partsKey) {
      grid.dataset.key = partsKey;
      // One square per encrypted part: filled while its encrypted copy is kept on this PC, outlined while it is only in storage.
      const fragment = doc.createDocumentFragment();
      for (let index = 0; index < shape.shown; index++) { const cell = doc.createElement('span'); cell.className = file?.offline ? 'part-cell is-kept' : 'part-cell'; fragment.append(cell); }
      grid.replaceChildren(fragment);
    }
    if (note) note.textContent = shape.count ? t(file?.offline ? 'All on this PC' : 'In the cloud') : '';
    const description = shape.truncated ? t('{count} encrypted parts (first {shown} shown)', {count: shape.count, shown: shape.shown}) : shape.count === 1 ? t('1 encrypted part, authenticated before every read') : t('{count} encrypted parts, authenticated before every read', {count: shape.count});
    const kept = t(file?.offline ? 'Filled parts are kept on this PC.' : 'Outlined parts are held in storage only.');
    grid.setAttribute('role', 'img'); grid.setAttribute('aria-label', shape.count ? description + '. ' + kept : '');
    label.textContent = shape.count ? description + '. ' + kept : '';
    renderVersions(file);
  }
  async function renderVersions(file) {
    const list = $('inspector-versions'), empty = $('inspector-versions-empty');
    const token = ++versionsToken;
    if (!file) { list.replaceChildren(); empty.hidden = false; empty.textContent = t('Select a file to see its versions.'); return; }
    empty.hidden = false; empty.textContent = t('Loading versions…');
    try {
      const rows = await hooks.listVersions(file.id);
      if (token !== versionsToken) return;
      const items = (Array.isArray(rows) ? rows : []).slice(0, VERSION_LIMIT);
      const fragment = doc.createDocumentFragment();
      // Each version as the app window design lists it: a history mark, when it was saved and what it is, and for every
      // earlier version a Restore button that goes through the same confirmed restore as File details.
      const complete = (Array.isArray(rows) ? rows.length : 0) <= VERSION_LIMIT;
      items.forEach((version, index) => {
        const item = doc.createElement('li'); item.className = 'version-item'; item.dataset.current = String(index === 0);
        const mark = icon('history'); mark.classList.add('version-mark');
        const body = doc.createElement('span'); body.className = 'version-text';
        const stamp = version.timestampUtc || version.modified || version.createdAt;
        const when = doc.createElement('span'); when.className = 'version-when'; when.textContent = listWhen(stamp, {language: getLanguage(), withTime: true}) || formatDate(stamp) || t('Version');
        const what = doc.createElement('span'); what.className = 'version-note';
        what.textContent = version.label ? String(version.label) : t(index === 0 ? 'Current version' : complete && index === items.length - 1 ? 'First version' : 'Earlier version');
        body.title = [String(version.id ?? ''), Number.isFinite(version.length) ? hooks.formatBytes(version.length) : ''].filter(Boolean).join(' · ');
        body.append(when, what);
        item.append(mark, body);
        if (index > 0 && hooks.restoreVersion && version.isAvailable !== false) {
          const restore = control('md-icon-button', {class: 'version-restore', 'aria-label': t('Restore version from {when}', {when: when.textContent}), title: t('Restore version from {when}', {when: when.textContent})});
          restore.append(icon('history'));
          restore.addEventListener('click', () => { Promise.resolve(hooks.restoreVersion(version.id)).catch(error => hooks.toast?.(String(error?.message || error))); });
          item.append(restore);
        }
        fragment.append(item);
      });
      list.replaceChildren(fragment);
      empty.hidden = items.length > 0; empty.textContent = t('No saved versions for this file yet.');
    } catch {
      if (token !== versionsToken) return;
      list.replaceChildren(); empty.hidden = false; empty.textContent = t('Versions could not be loaded.');
    }
  }
  async function renderBackup() {
    const host = $('inspector-backup');
    const state = snapshot.state;
    if (!host) return;
    // Automatic backup covers most drives; its live state wins over the older per-drive destination.
    const automatic = state ? detailsPaneState(autoBackupStatus, state.sessionId) : null;
    if (automatic) {
      backupKey = ''; backupToken++;
      backupText = backupLine(automatic);
      host.dataset.tone = automatic.tone;
      if (host.textContent !== backupText) host.textContent = backupText;
      return;
    }
    host.dataset.tone = '';
    const key = state?.sessionId + '|' + (state?.sync?.lastSync ?? '') + '|' + getLanguage();
    if (key === backupKey) { host.textContent = backupText; return; }
    backupKey = key;
    const token = ++backupToken;
    host.textContent = '';
    try {
      const status = await hooks.backupStatus();
      if (token !== backupToken) return;
      if (!status || status.configured !== true) backupText = t('Cloud backup is not set up for this drive.');
      else {
        const target = status.configuration?.repository || status.configuration?.reference || status.configuration?.image || '';
        backupText = [target, t(String(status.state))].filter(Boolean).join(' · ');
      }
    } catch {
      if (token !== backupToken) return;
      backupText = t('Cloud backup status is unavailable.');
    }
    host.textContent = backupText;
  }

  /* ---------- status bar ---------- */
  /** One automatic backup state as text; in bilingual mode each language renders its own relative time. */
  function backupLine(line) {
    const render = language => {
      const ago = !line.ago ? '' : line.ago.key === 'date'
        ? new Date(line.ago.time).toLocaleString(language === 'yue' ? 'zh-HK' : 'en', {month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'})
        : translate(line.ago.key, {language, values: {count: line.ago.count}});
      return translate(line.key, {language, values: {percent: line.percent, done: line.done, total: line.total, ago}});
    };
    const language = getLanguage();
    if (language === 'bilingual') { const en = render('en'), yue = render('yue'); return en === yue ? en : `${en} · ${yue}`; }
    return render(language === 'yue' || language === 'zh-HK' ? 'yue' : 'en');
  }
  async function refreshBackupStatus() {
    if (!hooks.autoBackupStatus) return;
    try { autoBackupStatus = await hooks.autoBackupStatus(); } catch { autoBackupStatus = null; }
    if (!disposed) { renderStatus(); void renderBackup(); }
  }
  if (hooks.autoBackupStatus) {
    const view = doc.defaultView;
    const timer = view.setInterval(() => { if (!doc.hidden) void refreshBackupStatus(); }, BACKUP_POLL_MS);
    disposers.push(() => view.clearInterval(timer));
    void refreshBackupStatus();
  }
  /** "Synced 2 minutes ago", from the last synchronization time. */
  function syncedAgo(value) {
    const time = Date.parse(value);
    if (!Number.isFinite(time)) return t('Synchronized');
    const minutes = Math.max(0, Math.round((Date.now() - time) / 60000));
    const language = getLanguage() === 'yue' ? 'zh-HK' : 'en';
    const relative = new Intl.RelativeTimeFormat(language, {numeric: 'auto'});
    const ago = minutes < 60 ? relative.format(-minutes, 'minute') : minutes < 1440 ? relative.format(-Math.round(minutes / 60), 'hour') : relative.format(-Math.round(minutes / 1440), 'day');
    return t('Synced {ago}', {ago});
  }
  function renderStatus() {
    const {state, files} = snapshot;
    const mountedLetter = driveLetterLabel(state?.driveLetter);
    const set = (id, value) => { const node = $(id); if (node && node.textContent !== value) node.textContent = value; };
    // As the app window design writes the bar: "Unlocked · E: mounted" as one lead item, then the drive's items, the space
    // they use and the selection, or "Not mounted" for a locked drive.
    const mounted = Boolean(state?.mounted && !state.locked && mountedLetter);
    set('status-mounted', mounted ? ` · ${t('{mounted} mounted', {mounted: mountedLetter})}` : '');
    const lead = $('status-mounted')?.parentElement;
    if (lead?.classList.contains('status-lead')) { const glyph = lead.querySelector('.status-icon'); const name = state && !state.locked ? 'lock_open' : 'lock'; if (glyph && glyph.dataset.icon !== name) { glyph.dataset.icon = name; glyph.replaceChildren(icon(name, {filled: true})); } lead.dataset.state = state && !state.locked ? 'unlocked' : 'locked'; }
    const total = files.reduce((sum, file) => sum + (Number(file.size) || 0), 0);
    set('mounted-usage', mounted ? t('{size} used', {size: hooks.formatBytes(total) || '0 B'}) : '');
    // Items are what the drive's top level lists: its files and its folders.
    const items = new Set(files.map(file => { const parts = String(file.path ?? '').split(/[\/]/).filter(Boolean); return parts.length > 1 ? 'folder:' + parts[0] : 'file:' + file.id; })).size;
    const count = snapshot.selectedCount ?? (snapshot.selected ? 1 : 0);
    const counted = snapshot.hasMore ? t('{count} items (more available)', {count: items}) : items === 1 ? t('1 item') : t('{count} items', {count: items});
    set('status-used', state && !state.locked ? [counted, t('{size} used', {size: hooks.formatBytes(total) || '0 B'}), count ? t('{count} selected', {count}) : ''].filter(Boolean).join(' · ') : state ? t('Not mounted') : '');
    const sync = state?.sync;
    // Automatic backup owns this line for every drive it covers; other drives keep their storage wording.
    const backup = state ? statusBarState(autoBackupStatus, state.sessionId) : null;
    const syncNode = $('status-sync'); if (syncNode) syncNode.dataset.tone = backup?.tone ?? '';
    set('status-sync', backup ? backupLine(backup) : !state || state.locked ? '' : hooks.backingUp?.() ? t('Backing up…') : sync?.running ? t('Syncing') : state.transport?.pendingSynchronization || sync?.pendingCommits ? t('Sync pending') : sync?.lastSync ? syncedAgo(sync.lastSync) : t('Not synced yet'));
    set('status-cipher', t('Encrypted with AES-GCM'));
    const language = getLanguage();
    set('status-language', t('Language: {language}', {language: language === 'yue' ? '廣東話' : language === 'bilingual' ? 'English + 廣東話' : 'English'}));
  }

  /** Width classes follow the zoomed layout width, not just the window. */
  function refreshViewport() {
    applyViewportClasses(doc.documentElement, effectiveWidth(doc.defaultView.innerWidth, hooks.getTextScale?.() ?? 1), [doc.querySelector('mfe-top-bar')]);
    renderOverflow();
  }
  listen(doc.defaultView, 'resize', refreshViewport);
  refreshViewport();
  mountTree();
  for (const host of doc.querySelectorAll?.('.scene-host:empty') || []) host.append(emptyScene(doc, host.dataset.scene));

  return {
    refreshViewport,
    /** Feeds the chrome the latest vault state, the loaded files and the primary selection. */
    update(next) {
      snapshot = {...snapshot, ...next};
      renderTabs(); renderTree(); renderBreadcrumb(); renderFilterLabel(); renderSortHeaders(); renderInspector(); renderBackup(); renderStatus(); renderOverflow();
    },
    /** Applies the folder and availability scope to a file list. */
    scopeFiles(files) {
      return files.filter(file => fileInFolder(file, scope.folder) && (scope.availability === 'all' || (scope.availability === 'offline' ? Boolean(file.offline) : !file.offline)));
    },
    sortFiles: files => sortFiles(files, scope.sort, getLanguage() === 'yue' ? 'zh-HK' : 'en'),
    nameFor: file => relativeName(file, scope.folder),
    /** Opens a folder of the drive in the table, as choosing it in the folder tree does. */
    openFolder: path => selectFolder(path),
    scopeKey: () => JSON.stringify(scope),
    getScope: () => ({folder: scope.folder, availability: scope.availability, sort: {...scope.sort}}),
    refreshOverflow: renderOverflow,
    destroy() { disposed = true; for (const dispose of disposers.splice(0)) dispose(); driveSearch?.destroy(); treeSection?.remove(); }
  };
}
