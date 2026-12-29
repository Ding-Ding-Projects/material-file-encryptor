import {openContextMenu} from '../../../shared/surface/overlay.js';
import {text} from '../../../shared/surface/registry.js';
import {icon, withIcon} from '../../icons.js';
import {SHELL_COPY} from './copy.js';
import {DRIVE_FOLDERS, openDriveFolderMenu} from './drive-folders.js';
import {driveLetterLabel, sessionTabState} from './workspace-chrome.js';
import {driveAvatar} from '../living-vault/identity.js';

/**
 * The drive list shown while the open drive is locked, as the app window design draws it: the unlock card centred over
 * slow tonal shapes, then every drive as a table row beneath it. The toolbar carries New, whose menu offers the ways to
 * get a drive (on this PC, on Docker Hub, or opened from Docker Hub), and Drive settings.
 * It shows only what the session summaries hold; it never reads drive contents.
 */
export function mountDriveList({doc = document, translate, getLanguage, hooks}) {
  const $ = id => doc.getElementById(id);
  const t = source => translate(source);
  const host = $('locked-state'), card = $('unlock-card');
  if (!host || !card) return {update() {}, destroy() {}};
  const disposers = [];
  const listen = (target, type, handler) => { if (!target) return; target.addEventListener(type, handler); disposers.push(() => target.removeEventListener(type, handler)); };
  const node = (tag, props = {}, children = []) => { const el = doc.createElement(tag); for (const [key, value] of Object.entries(props)) { if (key === 'text') el.textContent = value; else if (key === 'class') el.className = value; else el.setAttribute(key, value); } el.append(...children); return el; };

  const slotIcon = name => { const glyph = icon(name); glyph.setAttribute('slot', 'icon'); return glyph; };
  host.classList.add('drive-list-view');
  const toolbar = node('div', {class: 'v2-toolbar', role: 'toolbar', 'aria-label': t('Drive commands')});
  const newButton = node('md-filled-tonal-button', {id: 'drive-new-menu', 'aria-haspopup': 'menu', type: 'button', 'has-icon': ''});
  const newLabel = node('span', {text: t('New')});
  newButton.append(slotIcon('add'), newLabel, node('span', {class: 'caret', 'aria-hidden': 'true'}, [icon('sort_down', {doc})]));
  const secondary = card.querySelector('.unlock-secondary');
  const settingsButton = node('md-text-button', {id: 'drive-list-settings', type: 'button', 'has-icon': ''});
  const settingsLabel = node('span', {text: t('Drive settings')});
  settingsButton.append(slotIcon('settings'), settingsLabel);
  toolbar.append(newButton);
  // Unlock existing drive and Create a drive stay as the real controls their dialogs are wired to, but the toolbar shows
  // only New: its menu reaches both, so the toolbar keeps one primary and no duplicates.
  const hiddenActions = node('div', {class: 'drive-list-hidden-actions', hidden: ''});
  if (secondary) hiddenActions.append(...secondary.children);
  toolbar.append(settingsButton);
  secondary?.remove();
  host.append(hiddenActions);
  const unlockExisting = () => $('unlock-button')?.click();
  const summary = node('p', {class: 'drive-list-summary', role: 'status'});
  const table = node('table', {class: 'drive-list-table', 'aria-label': t('Drives')});
  const head = node('thead');
  const headRow = node('tr');
  const columns = [['name', 'Name'], ['state', 'State'], ['letter', 'Drive letter'], ['folder', 'Encrypted storage']];
  const headCells = columns.map(([key, label]) => node('th', {scope: 'col', 'data-column': key, text: t(label)}));
  headRow.append(...headCells); head.append(headRow);
  const body = node('tbody', {id: 'drive-list-rows'});
  table.append(head, body);
  const details = node('aside', {class: 'drive-list-details', 'aria-label': t('Details')});
  const main = node('div', {class: 'drive-list-main'}, [summary, node('div', {class: 'drive-list-scroll'}, [table])]);
  const layout = node('div', {class: 'drive-list-layout'}, [main, details]);
  // The locked drive's own hero, as the app window design draws it: one card with the lock badge, the title and the
  // unlock form, centred over slow tonal shapes.
  const hero = node('section', {class: 'drive-lock-hero', 'aria-labelledby': 'drive-lock-title', hidden: ''});
  const heroTitle = node('h2', {id: 'drive-lock-title'}), heroText = node('p', {class: 'drive-lock-text'});
  const heroBadge = node('span', {class: 'drive-lock-badge', 'aria-hidden': 'true'}, [icon('lock', {filled: true})]);
  const heroHead = node('div', {class: 'drive-lock-head'}, [heroBadge, node('div', {class: 'drive-lock-heading'}, [heroTitle, heroText])]);
  const heroForm = node('div', {class: 'drive-lock-form'}, [heroHead]);
  const heroShapes = node('div', {class: 'drive-lock-shapes', 'aria-hidden': 'true'}, [0, 1, 2, 3].map(index => node('span', {class: `drive-lock-shape drive-lock-shape-${index}`})));
  // After an unlock from this card: what is now ready, then Lock and Open drive, as the design's unlock moment ends.
  const openTiles = node('ul', {class: 'drive-open-tiles'});
  const relock = node('md-outlined-button', {id: 'drive-open-lock', type: 'button'}); const relockLabel = node('span', {text: t('Lock')}); relock.append(slotIcon('lock'), relockLabel);
  const openDrive = node('md-filled-button', {id: 'drive-open-files', type: 'button'}); const openLabel = node('span', {text: t('Open drive')}); openDrive.append(slotIcon('explorer'), openLabel);
  const openActions = node('div', {class: 'drive-open-actions'}, [relock, openDrive]);
  const openBlock = node('div', {class: 'drive-open-summary', role: 'status'}, [openTiles, openActions]);
  host.prepend(toolbar, hero, layout);
  card.classList.add('unlock-bar');
  const missing = node('div', {class: 'unlock-missing', hidden: ''});
  const chooseStorage = node('md-outlined-button', {id: 'unlock-choose-storage', type: 'button'});
  const chooseLabel = node('span', {text: t('Choose storage folder…')});
  chooseStorage.append(chooseLabel);
  withIcon(chooseStorage, 'folder');
  const missingNote = node('span', {class: 'unlock-missing-note', text: t('or use New to make a drive.')});
  missing.append(chooseStorage, missingNote);
  card.querySelector('.unlock-head')?.after(missing);
  listen(chooseStorage, 'click', () => unlockExisting());
  // Show or hide the password while typing it.
  const passwordField = $('unlock-password');
  const showPassword = node('md-text-button', {id: 'unlock-show-password', type: 'button', 'aria-pressed': 'false'});
  const showLabel = node('span', {text: t('Show')});
  showPassword.append(showLabel);
  passwordField?.after(showPassword);
  listen(showPassword, 'click', () => { const shown = passwordField.type === 'text'; passwordField.type = shown ? 'password' : 'text'; showPassword.setAttribute('aria-pressed', String(!shown)); showLabel.textContent = t(shown ? 'Show' : 'Hide'); });

  let state = null, lastSignature = '';
  const sessions = () => state?.sessions?.length ? state.sessions : state ? [{sessionId: state.sessionId, driveName: state.driveName, driveLetter: state.driveLetter, locked: state.locked, mounted: state.mounted}] : [];
  const stateLabel = session => t(session.recoveryRequired ? 'Recovery required' : session.operation ? 'Working…' : session.locked ? 'Locked' : session.mounted ? 'Unlocked · mounted' : 'Unlocked · not mounted');

  function render() {
    const rows = sessions();
    const unlocked = rows.filter(session => !session.locked).length;
    summary.textContent = `${t('Drives')} · ${rows.length} · ${t('{count} unlocked').replaceAll('{count}', String(unlocked))}`;
    body.replaceChildren();
    rows.forEach((session, index) => {
      const active = session.sessionId === state?.sessionId;
      const row = node('tr', {'data-session-id': session.sessionId || '', 'data-state': sessionTabState(session), tabindex: active ? '0' : '-1', 'aria-selected': String(active)});
      if (active) row.classList.add('selected');
      const letter = driveLetterLabel(session.driveLetter);
      const name = session.driveName || `${t('Vault')} ${index + 1}`;
      const nameCell = node('td', {class: 'drive-name'});
      const art = hooks.appearance?.(session.sessionId);
      // The drive's own picture: its chosen icon, or the artwork every other place shows for it.
      const mark = driveAvatar(doc, session, {appearance: art, className: 'drive-avatar drive-icon'});
      if (art?.banner) { row.classList.add('has-banner'); row.style.setProperty('--drive-banner', `url("${art.banner}")`); }
      nameCell.append(mark, node('span', {class: 'drive-name-text', text: [letter, name].filter(Boolean).join(' ')}));
      const stateCell = node('td', {class: 'drive-state', 'data-state': sessionTabState(session)});
      const unlockingHere = active && session.locked && card.dataset.state === 'working';
      stateCell.append(icon(session.locked ? 'lock' : 'lock_open'), doc.createTextNode(unlockingHere ? t('Unlocking…') : stateLabel(session)));
      const folder = active ? (state?.storageDir || '') : '';
      const folderLabel = node('span', {text: folder || (active ? t('Not chosen yet') : t('Shown when selected'))});
      const folderContent = node('div', {class: 'drive-folder-content'}, [folderLabel]);
      row.append(nameCell, stateCell, node('td', {text: letter || '-'}), node('td', {class: 'drive-folder', title: folder}, [folderContent]));
      if (hooks.openStorage) {
        const folders = node('md-icon-button', {class: 'drive-row-folders', type: 'button', 'aria-haspopup': 'menu', 'aria-label': `${t('Open a drive folder')}: ${letter} ${name}`, title: t('Open a drive folder')}, [icon('folder')]);
        folders.addEventListener('click', event => { event.stopPropagation(); openDriveFolderMenu({anchor: folders, event, language: getLanguage(), sessionId: session.sessionId, open: hooks.openStorage}); });
        folderContent.append(folders);
      }
      if (hooks.removeDrive) {
        // Removing never deletes files, so it is always offered; an unlocked drive is locked first.
        const removable = (session.sessionId !== 'main' || Boolean(session.storageDir || state?.storageDir));
        const remove = node('md-icon-button', {class: 'drive-row-remove', type: 'button', 'aria-label': `${t('Remove from list')}: ${letter} ${name}`, title: t(removable ? 'Remove from list' : 'Lock the drive to remove it from the list.')}, [icon('delete')]);
        remove.disabled = !removable; if (!removable) remove.dataset.disabledReason = t('This is the main drive and its storage folder is not chosen yet. Choose a storage folder first, then it can be removed from the list.');
        remove.addEventListener('click', event => { event.stopPropagation(); if (!remove.disabled) hooks.removeDrive(session.sessionId); });
        folderContent.append(remove);
      }
      body.append(row);
    });
    // The open drive's own state decides the hero; the session list can lag a moment behind an unlock.
    const activeSession = rows.find(session => session.sessionId === state?.sessionId);
    const lockedSession = activeSession && state?.locked ? {...activeSession, locked: true} : null;
    const openSession = activeSession && state && !state.locked && hooks.isOpening?.() ? {...activeSession, locked: false, mounted: Boolean(state.mounted)} : null;
    if (openSession) {
      const letter = driveLetterLabel(openSession.driveLetter), summary = hooks.openSummary?.() || {};
      host.dataset.unlock = 'done';
      heroBadge.replaceChildren(icon('lock_open', {filled: true}));
      heroTitle.textContent = t('{name} is open').replaceAll('{name}', openSession.driveName || t('This drive'));
      heroText.textContent = letter ? t('Mounted as {letter} in File Explorer.').replaceAll('{letter}', letter) : t('Unlocked');
      const tile = (glyph, title, detail) => node('li', {class: 'drive-open-tile'}, [icon(glyph, {filled: true}), node('span', {class: 'drive-open-tile-text'}, [node('span', {class: 'drive-open-tile-title', text: title}), node('span', {class: 'drive-open-tile-detail', text: detail})])]);
      const items = Number(summary.items) || 0;
      openTiles.replaceChildren(
        tile('drive', letter ? t('Mounted as {letter}').replaceAll('{letter}', letter) : t('Unlocked'), t('{size} used').replaceAll('{size}', summary.used || '0 B')),
        tile('folder', (items === 1 ? t('1 item ready') : t('{count} items ready')).replaceAll('{count}', String(items)), letter ? t('Open them from {letter}').replaceAll('{letter}', letter) : t('Open them from the drive')),
        tile('cloud_done', t('Synced'), summary.lastSync ? relativeAgo(summary.lastSync) : t('Not synced yet')));
      if (card.parentNode !== host) host.append(card);
      card.hidden = true;
      heroForm.replaceChildren(heroHead, openBlock);
      hero.replaceChildren(heroShapes, heroForm);
      hero.hidden = false;
    } else if (lockedSession) {
      if (openBlock.parentNode) openBlock.remove();
      card.hidden = false;
      if (heroHead.parentNode !== heroForm) heroForm.prepend(heroHead);
      const lockedLetter = driveLetterLabel(lockedSession.driveLetter);
      // While the card is unlocking, the hero says so: the badge opens inside a closing ring and the line names the letter.
      const unlocking = card.dataset.state === 'working';
      host.toggleAttribute('data-unlock', unlocking); if (unlocking) host.dataset.unlock = 'working';
      heroBadge.replaceChildren(icon(unlocking ? 'lock_open' : 'lock', {filled: true}));
      heroTitle.textContent = t(unlocking ? 'Unlocking…' : 'This drive is locked');
      heroText.textContent = unlocking ? (lockedLetter ? t('Checking the password and mounting {letter}').replaceAll('{letter}', lockedLetter) : t('Checking the password')) : lockedLetter ? t('Enter the drive password to see its files and mount it as {letter} in File Explorer.').replaceAll('{letter}', lockedLetter) : t('Enter the drive password to see its files and mount it in File Explorer.');
      if (card.parentNode !== heroForm) heroForm.append(card);
      hero.replaceChildren(heroShapes, heroForm);
      hero.hidden = false;
    } else {
      hero.hidden = true;
      card.hidden = false;
      if (card.parentNode !== host) host.append(card);
    }
    if (!openSession && host.dataset.unlock === 'done') delete host.dataset.unlock;
    missing.hidden = Boolean(state?.storageDir) || !state?.locked;
    renderDetails(rows.find(session => session.sessionId === state?.sessionId));
  }
  /** "2 minutes ago" in the current language. */
  function relativeAgo(value) {
    const minutes = Math.max(0, Math.round((Date.now() - Date.parse(value)) / 60000));
    const relative = new Intl.RelativeTimeFormat(getLanguage() === 'yue' ? 'zh-HK' : 'en', {numeric: 'auto'});
    const text = minutes < 60 ? relative.format(-minutes, 'minute') : minutes < 1440 ? relative.format(-Math.round(minutes / 60), 'hour') : relative.format(-Math.round(minutes / 1440), 'day');
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  function renderDetails(session) {
    details.replaceChildren(node('p', {class: 'pane-label sr-only', text: t('Details')}));
    if (!session) { details.append(node('p', {class: 'muted', text: t('Select a drive to see its details.')})); return; }
    const letter = driveLetterLabel(session.driveLetter);
    // The drive's picture, its name and its state with the matching lock symbol, as the app window design heads Details.
    const detailState = !session.locked && session.mounted && letter ? t('Unlocked · mounted as {letter}').replaceAll('{letter}', letter) : session.locked && card.dataset.state === 'working' ? t('Unlocking…') : stateLabel(session);
    const status = node('p', {class: 'drive-list-state', 'data-state': sessionTabState(session)}, [icon(session.locked ? 'lock' : 'lock_open'), doc.createTextNode(detailState)]);
    details.append(node('div', {class: 'drive-list-head'}, [driveAvatar(doc, session, {appearance: hooks.appearance?.(session.sessionId), className: 'drive-avatar drive-list-avatar'}), node('div', {class: 'drive-list-heading'}, [node('p', {class: 'inspector-name', text: [letter, session.driveName].filter(Boolean).join(' ')}), status])]));
    const actions = node('div', {class: 'drive-list-actions', role: 'group', 'aria-label': t('Drive actions')});
    details.append(actions);
    if (hooks.openAppearance) { const change = node('md-outlined-button', {text: t('Icon and banner…'), class: 'drive-appearance-button'}); withIcon(change, 'image'); change.addEventListener('click', () => hooks.openAppearance(session.sessionId)); actions.append(change); }
    if (hooks.openStorage) for (const [which, label] of DRIVE_FOLDERS) { const open = node('md-outlined-button', {text: t(label), class: 'drive-appearance-button', 'data-open-folder': which}); withIcon(open, 'folder'); open.addEventListener('click', () => hooks.openStorage(session.sessionId, which)); actions.append(open); }
    if (hooks.removeDrive) {
      // Offered for any drive that is locked and idle; the first drive only once it has folders to forget.
      // Removing never deletes files, so it is always offered; an unlocked drive is locked first.
        const removable = (session.sessionId !== 'main' || Boolean(session.storageDir || state?.storageDir));
      const remove = node('md-outlined-button', {text: t('Remove from list'), class: 'drive-appearance-button drive-remove-button'}); withIcon(remove, 'delete'); remove.disabled = !removable; if (!removable) remove.dataset.disabledReason = t('This is the main drive and its storage folder is not chosen yet. Choose a storage folder first, then it can be removed from the list.');
      remove.addEventListener('click', () => { if (!remove.disabled) hooks.removeDrive(session.sessionId); });
      actions.append(remove);
      details.append(node('p', {class: 'muted', text: t(removable ? 'Files stay on this computer.' : 'Lock the drive to remove it from the list.')}));
    }
    const list = node('dl', {class: 'drive-list-facts'});
    const fact = (label, value, which) => {
      if (!value) return;
      // The folders open from the buttons above, so each path here is plain text, as the app window design lists it.
      const dd = node('dd', {class: which ? 'drive-list-path' : '', title: value}, [node('span', {class: 'drive-list-path-text', text: value})]);
      list.append(node('dt', {text: t(label)}), dd);
    };
    fact('Encrypted storage', state?.storageDir || '', 'storage');
    fact('Encrypted cache', state?.cacheDir || '', 'cache');
    fact('Drive letter', letter);
    details.append(list);
  }
  listen(body, 'click', event => {
    const row = event.target.closest?.('tr[data-session-id]');
    if (row && row.dataset.sessionId && row.dataset.sessionId !== state?.sessionId) hooks.selectSession(row.dataset.sessionId);
  });
  listen(body, 'keydown', event => {
    const row = event.target.closest?.('tr[data-session-id]');
    if (!row) return;
    const rows = [...body.querySelectorAll('tr[data-session-id]')], index = rows.indexOf(row);
    const move = {ArrowDown: 1, ArrowUp: -1}[event.key];
    if (move) { event.preventDefault(); const next = rows[index + move]; if (next) { rows.forEach(item => { item.tabIndex = -1; }); next.tabIndex = 0; next.focus(); } }
    else if (event.key === 'Enter' && row.dataset.sessionId !== state?.sessionId) { event.preventDefault(); hooks.selectSession(row.dataset.sessionId); }
  });
  listen(newButton, 'click', event => openContextMenu({anchor: newButton, event, target: newButton, language: getLanguage(), items: [
    {id: 'new:pc', label: text('New drive on this PC', SHELL_COPY['New drive on this PC']), description: text('Encrypted folder on this computer.', SHELL_COPY['Encrypted folder on this computer.']), run: () => hooks.newOnThisPc()},
    {id: 'new:cheap-lfs', label: text('New drive with Cheap LFS', SHELL_COPY['New drive with Cheap LFS']), description: text('Encrypted folder here, backed up to GitHub releases.', SHELL_COPY['Encrypted folder here, backed up to GitHub releases.']), run: () => hooks.newCheapLfsDrive()},
    {id: 'new:hub', label: text('New Docker Hub drive', SHELL_COPY['New Docker Hub drive']), description: text('No folder to choose; backed up to Docker Hub.', SHELL_COPY['No folder to choose; backed up to Docker Hub.']), run: () => hooks.newHubDrive()},
    {id: 'new:open', label: text('Open drive from Docker Hub', SHELL_COPY['Open drive from Docker Hub']), description: text('Restore a drive that is already on Docker Hub.', SHELL_COPY['Restore a drive that is already on Docker Hub.']), run: () => hooks.openHubDrive()},
    {id: 'new:existing', label: text('Unlock existing drive', SHELL_COPY['Unlock existing drive'] || '解鎖現有磁碟'), description: text('Choose the encrypted storage folder of a drive made earlier.', SHELL_COPY['Choose the encrypted storage folder of a drive made earlier.']), run: unlockExisting}
  ]}));
  listen(settingsButton, 'click', () => hooks.openSettings());
  listen(openDrive, 'click', () => hooks.openDrive?.());
  listen(relock, 'click', () => hooks.lockDrive?.());
  listen(card, 'mfe:unlock-state', () => { lastSignature = ''; if (state) render(); });
  return {
    // Rows animate in, so they are rebuilt only when what they show changes, not on every state tick.
    update(next) { state = next; const signature = JSON.stringify([hooks.appearanceVersion?.() ?? 0, Boolean(hooks.isOpening?.()), state?.sync?.lastSync, state?.sessionId, state?.storageDir, state?.cacheDir, sessions().map(session => [session.sessionId, session.driveName, session.driveLetter, session.locked, session.mounted, Boolean(session.operation), Boolean(session.recoveryRequired)])]); if (signature === lastSignature) return; lastSignature = signature; render(); },
    setLanguage() { lastSignature = ''; relockLabel.textContent = t('Lock'); openLabel.textContent = t('Open drive'); chooseLabel.textContent = t('Choose storage folder…'); missingNote.textContent = t('or use New to make a drive.'); showLabel.textContent = t(passwordField?.type === 'text' ? 'Hide' : 'Show'); newLabel.textContent = t('New'); settingsLabel.textContent = t('Drive settings'); toolbar.setAttribute('aria-label', t('Drive commands')); table.setAttribute('aria-label', t('Drives')); headCells.forEach((cell, index) => { cell.textContent = t(columns[index][1]); }); details.setAttribute('aria-label', t('Details')); render(); },
    destroy() { for (const dispose of disposers.splice(0)) dispose(); }
  };
}
