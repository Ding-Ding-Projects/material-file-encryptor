import {createOverviewReport} from './backup-report.js';
import {localized, text} from '../../../shared/surface/registry.js';
import {openContextMenu} from '../../../shared/surface/overlay.js';
import {icon} from '../../icons.js';
import {AUTO_BACKUP_COPY} from './auto-backup/copy.js';
import {groupDrives, driveState, relativeTime, summary, shortId} from './auto-backup/model.js';
import {FILTERS, SORTS, PART_SIZE_MIB, bucketOf, sizeOf, filterCounts, visibleDrives, listSummary, avatarLetter} from './auto-backup/list-model.js';
import {formatBytes, formatDuration, formatDurationLong} from './registry-progress.js';
import {backupStage} from './backup-stage-model.js';
import {createBackupStage} from './backup-stage.js';

export const HUB_OVERVIEW_COPY = AUTO_BACKUP_COPY;
const POLL_MS = 4000;
const FILTER_LABELS = {all: 'All', attention: 'Needs attention', running: 'Running', queued: 'Queued', ok: 'Up to date'};
const SORT_LABELS = {attention: 'Needs attention first', name: 'Name', last: 'Last backup', size: 'Size'};
const BUCKET_ICONS = {ok: 'cloud', running: 'cloud_upload', queued: 'sync', attention: 'error', off: 'offline'};
const BUCKET_LABELS = {ok: 'Up to date', running: 'Running', queued: 'Queued', attention: 'Needs attention', off: 'Backup off'};

/**
 * The Docker Hub backup page: toolbar, a pinned strip for the backup running now, a summary line, filter chips with live
 * counts, name search with a regular expression switch, a sort control and one dense row per drive that expands in place
 * to its actions. Every figure comes from the host's automatic backup status: whether backup is on, each drive's switch,
 * state, last backup, snapshot count, the repository's tag count and the last prune. The full storage, sign-in, snapshot
 * and conflict panels stay below.
 */
export function mountHubOverview(host, {services = {}, getLanguage = () => 'en', onBackupAll = () => {}, onRestore = () => {}, onChangeRepository = null, onShowDetails = () => {}, onOpenDrive = () => {}, onSettings = () => {}, now = () => Date.now()} = {}) {
  const doc = host.ownerDocument;
  const L = (key, values = {}) => Object.entries(values).reduce((value, [name, item]) => value.replaceAll(`{${name}}`, String(item)), localized(text(key, AUTO_BACKUP_COPY[key] ?? key), getLanguage()));
  const el = (tag, props = {}, children = []) => { const node = doc.createElement(tag); for (const [key, value] of Object.entries(props)) { if (key === 'text') node.textContent = value; else if (key === 'class') node.className = value; else if (key === 'checked' || key === 'selected' || key === 'disabled' || key === 'value') node[key] = value; else node.setAttribute(key, value); } node.append(...children); return node; };
  const glyph = name => el('span', {'data-icon': name, class: 'hub-icon'}, [icon(name, {filled: true})]);
  const button = (props, name, label, tag = 'button') => el(tag, {type: 'button', ...props}, [glyph(name), el('span', {class: 'label', text: label})]);
  const help = (node, key) => { const value = L(key); node.setAttribute('data-help-text', value); node.setAttribute('aria-description', value); return node; };
  const root = el('div', {class: 'hub-overview'});
  host.prepend(root);
  let status = null, backingUpAll = false, failed = false, generation = 0, message = '', timer = null, disposed = false, lastJson = '', removal = null;
  const view = {filter: 'all', query: '', regex: false, sort: 'attention', sortOpen: false};
  const expanded = new Set();
  const rowsBySession = new Map();
  let lastChipSignature = '', lastSortSignature = '', lastNoticeKey = '', lastRemovalKey = '', lastNearKey = '';
  const clock = value => new Date(value).toLocaleString(getLanguage() === 'yue' ? 'zh-HK' : 'en', {month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
  const when = value => { const relative = relativeTime(value, now()); if (relative.key === 'date') return clock(relative.time); return L(relative.key, {count: relative.count}); };
  const delayText = seconds => seconds === 60 ? L('1 minute') : seconds % 60 === 0 ? L('{count} minutes', {count: seconds / 60}) : L('{count} seconds', {count: seconds});
  const bytesText = value => formatBytes(value, getLanguage() === 'yue' ? 'zh-HK' : 'en');

  async function act(work, done) {
    try { const result = await work(); message = done ? done(result) : ''; }
    // The desktop bridge wraps host messages; only the host's sentence is meant for people.
    catch (error) { message = String(error?.message || error).replace(/^Error invoking remote method '[^']*': (Error: )?/, ''); }
    lastJson = '';
    await load();
  }
  /** The per-drive actions, shared by the expanded row and the right-click menu. */
  function driveActions(drive) {
    const run = (method, ...args) => () => void act(() => services[method](...args), method === 'autoBackupPrune' ? result => L('Removed {count} old snapshots.', {count: result?.pruned ?? 0}) : method === 'autoBackupMove' ? () => L('This drive now backs up to its own repository.') : null);
    const usable = drive.phase !== 'unavailable';
    return {
      backup: {label: drive.cancelledBackup ? 'Continue backup' : 'Back up now', disabled: !usable || !status?.signedIn || typeof services.autoBackupNow !== 'function', run: run('autoBackupNow', drive.sessionId)},
      pause: {label: 'Pause backup', disabled: !usable || drive.phase !== 'backing-up' || typeof services.autoBackupPause !== 'function', run: run('autoBackupPause', drive.sessionId)},
      resume: {label: 'Resume backup', disabled: !usable || drive.phase !== 'paused' || !drive.pausedByUser || typeof services.autoBackupResume !== 'function', run: run('autoBackupResume', drive.sessionId)},
      restore: {label: 'Restore…', disabled: false, run: () => onRestore()},
      prune: {label: 'Prune old snapshots now', disabled: !drive.lastBackup || typeof services.autoBackupPrune !== 'function', run: run('autoBackupPrune', drive.sessionId)},
      change: {label: 'Change repository…', disabled: !usable || typeof onChangeRepository !== 'function', run: () => onChangeRepository(drive.sessionId)},
      move: {label: 'Move to its own repository', disabled: !usable || !drive.repository || !status?.signedIn, run: run('autoBackupMove', drive.sessionId)},
      switch: {label: drive.enabled ? 'Stop backing up' : 'Start backing up', disabled: !usable, run: run('autoBackupSetDrive', drive.sessionId, !drive.enabled)},
      open: {label: 'Open this drive', disabled: false, run: () => onOpenDrive(drive.sessionId)},
      remove: {label: 'Remove this drive’s backups…', disabled: !drive.repository || typeof services.autoBackupListOwn !== 'function', run: () => void askRemove(drive)}
    };
  }
  const MENU_ICONS = {backup: 'cloud_upload', pause: 'pause', resume: 'play', restore: 'download', prune: 'delete', change: 'settings', move: 'folder', switch: 'sync', open: 'open', remove: 'delete'};
  const MENU_SECTIONS = {backup: 0, pause: 0, resume: 0, restore: 0, prune: 1, change: 1, move: 1, switch: 1, open: 2, remove: 3};
  function rowMenu(anchor, event, drive) {
    const actions = driveActions(drive);
    const ids = ['backup', ...(drive.phase === 'backing-up' ? ['pause'] : drive.phase === 'paused' && drive.pausedByUser ? ['resume'] : []), 'restore', 'prune', 'change', 'move', 'switch', 'open', 'remove'];
    openContextMenu({anchor, event, target: anchor, language: getLanguage(), items: ids.map(id => ({id: `hub:${id === 'switch' ? 'switch' : id}`, label: text(actions[id].label, AUTO_BACKUP_COPY[actions[id].label]), icon: MENU_ICONS[id], section: MENU_SECTIONS[id], danger: id === 'remove', disabled: actions[id].disabled, run: actions[id].run}))});
  }
  function driveRow(drive) {
    const sessionId = drive.sessionId;
    let cached = rowsBySession.get(sessionId);
    if (!cached) {
      const avatar = el('span', {class: 'avatar', 'aria-hidden': 'true'});
      const name = el('span', {class: 'name'}), note = el('span', {class: 'note'});
      const stateIcon = glyph(BUCKET_ICONS.ok), stateText = el('span');
      const stateChip = el('span', {class: 'state-chip'}, [stateIcon, stateText]);
      const last = el('span', {class: 'last'}), size = el('span', {class: 'size'}), snaps = el('span', {class: 'snaps'});
      const chevron = el('span', {class: 'chevron', 'aria-hidden': 'true'}, [glyph('add')]);
      const head = el('button', {type: 'button', class: 'drive-head'}, [avatar, el('span', {class: 'who'}, [name, note]), stateChip, last, size, snaps, chevron]);
      const detailHost = el('div', {class: 'drive-detail-host'});
      const row = el('div', {class: 'drive-row', role: 'listitem', 'data-session-id': sessionId}, [head, detailHost]);
      cached = {row, head, avatar, name, note, stateChip, stateIcon, stateIconName: BUCKET_ICONS.ok, stateText, last, size, snaps, chevron, detailHost, detailKey: ''};
      head.addEventListener('click', () => { if (expanded.has(sessionId)) expanded.delete(sessionId); else expanded.add(sessionId); renderList(); });
      row.addEventListener('contextmenu', event => { event.preventDefault(); event.stopPropagation(); const current = (status?.drives ?? []).find(item => item.sessionId === sessionId) || drive; rowMenu(row, event, current); });
      rowsBySession.set(sessionId, cached);
    }
    const bucket = bucketOf(drive), state = driveState(drive), open = expanded.has(sessionId), name = drive.name || sessionId;
    const stateLabel = state.percent !== undefined && state.percent !== null ? `${L(state.key)} ${state.percent}%` : L(state.key, state.values);
    const size = sizeOf(drive);
    const sub = drive.lastError ? String(drive.lastError) : shortId(drive.deviceId) ? `${L('This PC')} · ${shortId(drive.deviceId)}` : L('This PC');
    cached.row.dataset.state = drive.enabled ? drive.phase : 'off'; cached.row.dataset.bucket = bucket; cached.row.dataset.open = String(open);
    cached.head.setAttribute('aria-expanded', String(open));
    cached.head.setAttribute('aria-label', `${name}: ${stateLabel}. ${L(open ? 'Hide details' : 'Show details')}`);
    cached.avatar.textContent = avatarLetter(drive);
    cached.name.textContent = name; cached.note.textContent = sub; cached.note.title = drive.lastError || '';
    cached.stateChip.dataset.bucket = bucket; cached.stateChip.title = drive.lastError || '';
    if (cached.stateIconName !== BUCKET_ICONS[bucket]) { cached.stateIconName = BUCKET_ICONS[bucket]; cached.stateIcon.dataset.icon = cached.stateIconName; cached.stateIcon.replaceChildren(icon(cached.stateIconName, {filled: true})); }
    cached.stateText.textContent = stateLabel;
    cached.last.textContent = when(drive.lastBackup); cached.last.title = drive.lastBackup ? clock(Date.parse(drive.lastBackup)) : '';
    cached.size.textContent = size === null ? '–' : bytesText(size);
    cached.snaps.textContent = Number.isSafeInteger(drive.snapshots) ? String(drive.snapshots) : '–';
    cached.chevron.dataset.open = String(open);
    const detailKey = open ? JSON.stringify([getLanguage(), drive.enabled, drive.phase, Boolean(drive.pausedByUser), drive.repository ?? null, drive.visibility ?? null, drive.tagCount ?? null, drive.lastBackup ?? null, Boolean(drive.lastError), Boolean(status?.signedIn), name]) : '';
    if (detailKey !== cached.detailKey) {
      cached.detailKey = detailKey;
      if (!open) cached.detailHost.replaceChildren();
      else {
        const actions = driveActions(drive);
        const act1 = (id, name2, variant) => { const spec = actions[id]; const node = button({class: `hub-btn ${variant}`, 'data-action': id, disabled: spec.disabled}, name2, L(spec.label)); node.addEventListener('click', () => { if (!node.disabled) spec.run(); }); return node; };
        const fact = (label, value) => el('span', {class: 'fact'}, [el('span', {class: 'fact-label', text: L(label)}), el('b', {text: value})]);
        const toggle = act1('switch', drive.enabled ? 'close' : 'add', 'danger');
        const tags = Number.isSafeInteger(drive.tagCount) ? L('{used} of {limit} tags used', {used: drive.tagCount, limit: '1,000'}) : L('Not reported');
        cached.detailHost.replaceChildren(el('div', {class: 'drive-detail'}, [
          el('div', {class: 'facts'}, [fact('Repository', drive.repository || L('Not backed up')), ...(drive.repository && drive.visibility ? [fact('Status', L(drive.visibility === 'private' ? 'Private' : 'Public'))] : []), fact('Part size', `${PART_SIZE_MIB} MiB`), fact('Tags used', tags)]),
          el('div', {class: 'actions'}, [...(drive.phase === 'backing-up' ? [act1('pause', 'pause', 'filled')] : drive.phase === 'paused' && drive.pausedByUser ? [act1('resume', 'play', 'filled')] : []), act1('backup', 'cloud_upload', 'tonal'), act1('restore', 'export', 'outlined'), act1('change', 'settings', 'outlined'), act1('prune', 'delete', 'outlined'), toggle])]));
      }
    }
    return cached.row;
  }
  /** Lists this computer's snapshots of the drive and asks before removing exactly those tags. */
  async function askRemove(drive) {
    try { const listed = await services.autoBackupListOwn(drive.sessionId); removal = {drive, repository: listed.repository, snapshots: listed.snapshots}; message = ''; }
    catch (error) { removal = null; message = String(error?.message || error); }
    lastJson = ''; render(); root.querySelector('#hub-remove-cancel')?.focus();
  }
  function removalPanel() {
    const tags = removal.snapshots.map(item => item.tag);
    const list = el('pre', {class: 'tag-list', tabindex: '0', 'aria-label': L('Tags that will be removed')}, [doc.createTextNode(tags.join('\n') || L('This computer has no snapshots of this drive in the repository.'))]);
    const copy = el('md-text-button', {type: 'button', id: 'hub-remove-copy'}, [el('span', {text: L('Copy list')})]);
    copy.addEventListener('click', () => void doc.defaultView.navigator.clipboard?.writeText(tags.join('\n')).catch(() => {}));
    const cancel = el('md-text-button', {type: 'button', id: 'hub-remove-cancel'}, [el('span', {text: L('Cancel')})]);
    cancel.addEventListener('click', () => { removal = null; lastJson = ''; render(); });
    const remove = el('md-filled-button', {type: 'button', id: 'hub-remove-confirm', class: 'danger', disabled: !tags.length}, [el('span', {text: tags.length === 1 ? L('Remove 1 snapshot') : L('Remove {count} snapshots', {count: tags.length})})]);
    remove.addEventListener('click', () => { const target = removal; removal = null; void act(async () => { const result = await services.autoBackupRemove(target.drive.sessionId, tags); await services.autoBackupSetDrive(target.drive.sessionId, false); return result; }, result => L('Removed {removed} snapshots; {failed} could not be confirmed.', {removed: result?.removed ?? 0, failed: result?.failed ?? 0})); });
    return el('div', {class: 'hub-notice hub-remove', role: 'alertdialog', 'aria-label': L('Remove this drive’s backups…')}, [
      el('strong', {text: L(tags.length === 1 ? 'Remove 1 snapshot of {drive} from {repository}?' : 'Remove {count} snapshots of {drive} from {repository}?', {count: tags.length, drive: removal.drive.name || removal.drive.sessionId, repository: removal.repository})}),
      el('p', {text: L('Only snapshots this computer uploaded for this drive are removed. Encrypted layers shared with other drives stay. Backup for this drive is turned off afterwards. This cannot be undone.')}),
      list, el('div', {class: 'actions'}, [copy, cancel, remove])]);
  }
  function notice() {
    const turnOn = el('md-filled-button', {type: 'button', id: 'hub-auto-backup-on'}, [el('span', {text: L('Turn on automatic backup')})]);
    turnOn.addEventListener('click', () => void act(() => services.autoBackupUpdate({noticeAcknowledged: true, enabled: true})));
    return el('div', {class: 'hub-notice', role: 'region', 'aria-label': L('Backups go to a public Docker Hub repository')}, [
      el('strong', {text: L('Backups go to a public Docker Hub repository')}),
      el('p', {text: L('Only encrypted data is uploaded. Anyone can see that the repository exists, how many drives and snapshots it holds, their sizes, backup times and drive labels, but never file names or contents.')}),
      turnOn]);
  }
  /**
   * Backs up every drive automatic backup covers, one after another, through the same path as each row's Back up now.
   * Before automatic backup is ready (signed out, notice unread, switched off) it opens the one-off backup tools instead.
   */
  async function backUpAll() {
    if (backingUpAll) return;
    if (!status?.signedIn || status.noticeRequired || !status.settings?.enabled || typeof services.autoBackupNow !== 'function') { onBackupAll(); return; }
    const drives = status.drives.filter(drive => drive.enabled && drive.phase !== 'unavailable');
    backingUpAll = true; lastJson = ''; render();
    try {
      await act(async () => {
        let done = 0, failed = 0;
        for (const drive of drives) {
          if (disposed) break;
          try {
            const result = await services.autoBackupNow(drive.sessionId);
            if (result?.cancelled) return { cancelled: true, done, failed };
            done++;
          } catch { failed++; }
        }
        return {done, failed};
      }, result => result.cancelled ? L('Backup cancelled. Completed drives: {done}.', result)
        : result.failed ? L('Backed up {done} drives; {failed} need attention.', result) : L('Backed up {done} drives.', result));
    } finally { backingUpAll = false; lastJson = ''; if (!disposed) render(); }
  }

  // The search field, regex switch and sort control are built once so typing never loses focus across list refreshes.
  const searchInput = el('input', {type: 'search', class: 'hub-search-input', autocomplete: 'off', spellcheck: 'false'});
  const searchLabel = el('label', {class: 'hub-search'}, [glyph('search'), searchInput]);
  const regexButton = button({class: 'hub-btn toggle', id: 'hub-regex'}, 'search', '');
  const sortButton = button({class: 'hub-btn tonal', id: 'hub-sort', 'aria-haspopup': 'menu'}, 'menu', '');
  const sortMenu = el('div', {class: 'hub-menu', role: 'menu', hidden: ''});
  const regexNote = el('p', {class: 'hub-regex-note', role: 'alert', hidden: ''});
  const controls = el('div', {class: 'hub-controls'}, [searchLabel, regexButton, el('div', {class: 'hub-sort'}, [sortButton, sortMenu])]);
  searchInput.addEventListener('input', () => { view.query = searchInput.value; renderList(); });
  regexButton.addEventListener('click', () => { view.regex = !view.regex; renderList(); });
  sortButton.addEventListener('click', () => { view.sortOpen = !view.sortOpen; renderControls(); });
  const onEscape = event => { if (event.key === 'Escape' && view.sortOpen) { view.sortOpen = false; renderControls(); sortButton.focus?.(); } };
  doc.addEventListener?.('keydown', onEscape);
  const chipsHost = el('div', {class: 'hub-chips', role: 'group'});
  const stripHost = el('div', {class: 'hub-strip-host'});
  // The big status panel lives in the strip host for good, so a refresh only patches it and never restarts its motion.
  const stage = createBackupStage(doc);
  const report = createOverviewReport(el, services, getLanguage);
  stripHost.append(stage.element, report.element);
  // The same progress again under the list, where the buttons that report a running backup are.
  const belowHost = el('div', {class: 'hub-strip-host below'});
  const summaryHost = el('div', {class: 'hub-summary-host'});
  const summaryBox = el('div', {class: 'hub-summary', role: 'status', 'aria-live': 'polite'});
  const summaryState = el('strong', {class: 'summary-state'});
  const summaryDelayText = el('span', {class: 'muted'}), summaryCountText = el('span', {class: 'muted'}), summarySizeText = el('span', {class: 'muted'}), summaryTagsText = el('span', {class: 'muted'});
  summaryBox.append(summaryState, summaryDelayText, summaryCountText, summarySizeText, summaryTagsText);
  summaryHost.append(summaryBox);
  const LIST_HEADERS = ['Drive', 'Status', 'Last backup', 'Size', 'Snapshots'];
  const listHeaderCells = LIST_HEADERS.map((label, index) => el('span', {class: `col-${index}`, text: L(label)}));
  const listHeader = el('div', {class: 'hub-list-head', 'aria-hidden': 'true'}, listHeaderCells);
  const listHost = el('div', {class: 'hub-list', role: 'list'});
  const listShell = el('section', {class: 'hub-list-shell'}, [listHeader, listHost]);
  const noticeHost = el('div', {hidden: ''}), removalHost = el('div', {hidden: ''}), nearHost = el('div', {hidden: ''});
  const toolbar = el('div', {class: 'v2-toolbar', role: 'toolbar'});
  const backupAllButton = button({id: 'hub-backup-all', class: 'hub-btn filled'}, 'cloud_upload', L('Back up all now'));
  backupAllButton.addEventListener('click', () => void backUpAll());
  const restoreButton = button({id: 'hub-restore', class: 'hub-btn outlined'}, 'export', L('Restore…'));
  restoreButton.addEventListener('click', () => onRestore());
  const refreshButton = button({id: 'hub-refresh', class: 'hub-btn outlined'}, 'sync', L('Refresh'));
  refreshButton.addEventListener('click', () => void load());
  const settingsButton = button({id: 'hub-settings', class: 'hub-btn outlined end'}, 'settings', L('Backup settings'));
  settingsButton.addEventListener('click', () => onSettings());
  toolbar.append(backupAllButton, restoreButton, refreshButton, settingsButton);
  const filters = el('div', {class: 'hub-filters'}, [chipsHost, controls]);
  const overviewNote = el('p', {class: 'hub-overview-note', role: 'status'});
  root.replaceChildren(toolbar, stripHost, summaryHost, noticeHost, removalHost, nearHost, filters, regexNote, listShell, belowHost, overviewNote);

  function renderControls() {
    searchInput.placeholder = L('Search drives by name'); searchInput.setAttribute('aria-label', L('Search drives by name'));
    regexButton.querySelector('.label').textContent = L('Regex'); regexButton.setAttribute('aria-pressed', String(view.regex)); regexButton.setAttribute('aria-label', L('Use a regular expression')); regexButton.title = L('Use a regular expression');
    sortButton.querySelector('.label').textContent = L('Sort: {name}', {name: L(SORT_LABELS[view.sort])}); sortButton.setAttribute('aria-expanded', String(view.sortOpen)); sortButton.setAttribute('aria-label', L('Sort drives'));
    sortMenu.hidden = !view.sortOpen;
    const sortSignature = `${view.sort}|${getLanguage()}`;
    if (sortSignature !== lastSortSignature) {
      lastSortSignature = sortSignature;
      sortMenu.replaceChildren(...SORTS.map(id => { const item = el('button', {type: 'button', role: 'menuitemradio', 'aria-checked': String(view.sort === id), class: 'hub-menu-item', 'data-sort': id}, [el('span', {class: 'tick', 'aria-hidden': 'true'}, view.sort === id ? [icon('check', {filled: true})] : []), el('span', {text: L(SORT_LABELS[id])})]); item.addEventListener('click', () => { view.sort = id; view.sortOpen = false; renderList(); }); return item; }));
    }
    chipsHost.setAttribute('aria-label', L('Filter drives'));
  }
  function renderChips(counts) {
    const signature = JSON.stringify([getLanguage(), view.filter, ...FILTERS.map(id => counts[id])]);
    if (signature === lastChipSignature) return;
    lastChipSignature = signature;
    chipsHost.replaceChildren(...FILTERS.map(id => { const on = view.filter === id; const chip = el('button', {type: 'button', class: 'hub-chip', 'aria-pressed': String(on), 'data-filter': id}, [...(on ? [el('span', {class: 'tick', 'aria-hidden': 'true'}, [icon('check', {filled: true})])] : []), el('span', {text: `${L(FILTER_LABELS[id])} ${counts[id]}`})]); chip.addEventListener('click', () => { view.filter = id; renderList(); }); return chip; }));
  }
  /** Re-renders only what depends on the filter, search and sort: chips, controls and the list. */
  function renderList() {
    renderControls();
    const drives = status?.drives ?? [];
    renderChips(filterCounts(drives));
    const {rows, error} = visibleDrives(drives, view);
    regexNote.hidden = !error; regexNote.textContent = error ? L('That regular expression is not valid.') : '';
    searchInput.setAttribute('aria-invalid', String(error));
    listShell.setAttribute('aria-label', L('Drive list'));
    listHeaderCells.forEach((node, index) => { node.textContent = L(LIST_HEADERS[index]); });
    if (!status || !rows.length) {
      const empty = listHost.querySelector?.('.hub-empty');
      const text = !status ? L(failed ? 'The drive list could not be read. The details below still work.' : 'Loading the drive list…') : L('No drives match this filter.');
      if (empty && listHost.children?.length === 1) { if (empty.textContent !== text) empty.textContent = text; }
      else listHost.replaceChildren(el('p', {class: 'hub-empty', role: 'status', text}));
      return;
    }
    const ordered = rows.map(driveRow);
    const present = listHost.children ? [...listHost.children] : [];
    if (ordered.length !== present.length || ordered.some((node, index) => node !== present[index])) listHost.replaceChildren(...ordered);
  }
  function renderStrip() {
    const can = name => typeof services[name] === 'function';
    const card = backupStage(status, now(), {readFailed: failed});
    report.update(card, status?.drives ?? [], failed);
    stage.update(card, {
      language: getLanguage(), when: iso => when(iso), bytesText, formatDuration, formatDurationLong: ms => formatDurationLong(ms, getLanguage() === 'yue' ? 'zh-HK' : 'en'),
      actions: {
        cancel: can('autoBackupCancel') ? sessionId => void act(() => services.autoBackupCancel(sessionId), null) : null,
        pause: can('autoBackupPause') ? sessionId => void act(() => services.autoBackupPause(sessionId)) : null,
        resume: can('autoBackupResume') ? sessionId => void act(() => services.autoBackupResume(sessionId)) : null,
        retry: can('autoBackupNow') && status?.signedIn ? sessionId => void act(() => services.autoBackupNow(sessionId)) : null,
        details: sessionId => { expanded.add(sessionId); renderList(); },
        settings: () => onSettings(), backupAll: () => void backUpAll(), restore: () => onRestore()
      }
    });
    belowHost.replaceChildren();
  }
  function renderSummary() {
    const line = summary(status, now(), {readFailed: failed});
    const lineText = line.key === 'Backed up {ago}' ? L(line.key, {ago: L(line.ago.key, {count: line.ago.count})}) : line.key === 'Backing up… {percent}%' ? (line.percent === null ? L('Backing up…') : L(line.key, {percent: line.percent})) : L(line.key);
    summaryBox.dataset.tone = line.tone;
    summaryState.textContent = lineText;
    const showDelay = Boolean(status?.signedIn && !status.noticeRequired && status.settings.enabled);
    summaryDelayText.hidden = !showDelay;
    if (showDelay) summaryDelayText.textContent = L('changes back up {delay} after a drive goes idle', {delay: delayText(status.settings.idleDelaySeconds)});
    const figures = listSummary(status?.drives ?? []);
    const showCount = Boolean(status?.drives?.length);
    summaryCountText.hidden = !showCount;
    if (showCount) summaryCountText.textContent = L('{count} drives · {ok} up to date', {count: figures.drives, ok: figures.upToDate});
    const showSize = showCount && figures.storedBytes !== null;
    summarySizeText.hidden = !showSize;
    if (showSize) summarySizeText.textContent = L('{size} stored', {size: bytesText(figures.storedBytes)});
    const showTags = showCount && figures.tagsUsed !== null;
    summaryTagsText.hidden = !showTags;
    if (showTags) summaryTagsText.textContent = L('{used} of {limit} tags used', {used: figures.tagsUsed.toLocaleString('en'), limit: figures.tagLimit.toLocaleString('en')});
  }
  function render() {
    toolbar.setAttribute('aria-label', L('Docker Hub backup commands'));
    backupAllButton.querySelector('.label').textContent = L('Back up all now'); backupAllButton.disabled = backingUpAll;
    restoreButton.querySelector('.label').textContent = L('Restore…');
    refreshButton.querySelector('.label').textContent = L('Refresh');
    settingsButton.querySelector('.label').textContent = L('Backup settings');
    renderStrip(); renderSummary(); renderList();
    const noticeOn = Boolean(status?.signedIn && status.noticeRequired);
    const noticeKey = `${noticeOn}|${getLanguage()}`;
    if (noticeKey !== lastNoticeKey) { lastNoticeKey = noticeKey; noticeHost.replaceChildren(...(noticeOn ? [notice()] : [])); }
    noticeHost.hidden = !noticeOn;
    const removalKey = removal ? JSON.stringify([getLanguage(), removal.drive.sessionId, removal.repository, removal.snapshots.map(item => item.tag)]) : `closed|${getLanguage()}`;
    if (removalKey !== lastRemovalKey) { lastRemovalKey = removalKey; removalHost.replaceChildren(...(removal ? [removalPanel()] : [])); }
    removalHost.hidden = !removal;
    const near = groupDrives(status?.drives ?? []).filter(group => group.repository && group.nearLimit);
    const nearKey = near.length ? JSON.stringify([getLanguage(), ...near.map(group => [group.repository, group.nearLimit, group.drives.length])]) : `none|${getLanguage()}`;
    if (nearKey !== lastNearKey) {
      lastNearKey = nearKey;
      if (near.length) {
        const move = button({class: 'hub-btn tonal move-all'}, 'cloud_upload', L('Move drives to their own repositories'));
        move.addEventListener('click', () => void act(async () => { for (const group of near) if (group.drives.length > 1) for (const drive of group.drives) if (drive.enabled) await services.autoBackupMove(drive.sessionId); }));
        nearHost.replaceChildren(el('div', {class: 'hub-notice hub-near', role: 'status'}, [el('span', {text: L('Backup is nearly at the tag limit in {count} repositories.', {count: near.length})}), ...(near.some(group => group.drives.length > 1) ? [move] : [])]));
      } else nearHost.replaceChildren();
    }
    nearHost.hidden = !near.length;
    const pruneNote = status?.drives?.some(drive => drive.lastPrune?.failed > 0) ? L('Some old snapshots could not be removed; they are tried again after the next backup.') : '';
    overviewNote.textContent = [message, pruneNote].filter(Boolean).join(' ');
    for (const node of root.querySelectorAll?.('[data-icon]') ?? []) if (!node.firstChild) node.replaceChildren(icon(node.dataset.icon, {filled: true}));
  }
  async function load() {
    const request = ++generation;
    if (typeof services.autoBackupStatus !== 'function') { failed = true; render(); return; }
    try { const value = await services.autoBackupStatus(); if (request !== generation || disposed) return; const json = JSON.stringify(value) + Math.floor(now() / 60000); if (json === lastJson && !failed) return; lastJson = json; status = value; failed = false; }
    catch { if (request !== generation || disposed) return; const json = `failed:${Math.floor(now() / 60000)}`; if (json === lastJson) return; lastJson = json; failed = true; }
    render();
  }
  // While anything is moving the list refreshes itself; the poll stops with the page.
  const poll = () => { if (disposed) return; timer = setTimeout(async () => { if (!doc.hidden) await load().catch(() => {}); poll(); }, POLL_MS); };
  render(); void load(); poll();
  return {refresh: load, backUpAll, setLanguage: render, destroy() { disposed = true; generation++; clearTimeout(timer); doc.removeEventListener?.('keydown', onEscape); root.remove(); }};
}
