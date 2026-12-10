import {localized, text} from '../../../shared/surface/registry.js';
import {openContextMenu} from '../../../shared/surface/overlay.js';
import {HOME_DASHBOARD_COPY as C} from './copy.js';
import {icon, withIcon} from '../../icons.js';
import {renderDriveArt} from '../../../shared/drive-art.js';
import {driveIdentity} from '../living-vault/identity.js';
import {emptyScene} from '../living-vault/scenes.js';
import {openDriveFolderMenu} from '../shell/drive-folders.js';
import {backupStage, wavePath} from '../storage-maintenance/backup-stage-model.js';
import {formatBytes} from '../storage-maintenance/registry-progress.js';
import {handDriveArtToHeader} from './art-handoff.js';
import {storageRing, shortBytes, ringFraction} from './storage-ring.js';
import {quickAccessName} from '../quick-access/store.js';

/**
 * Home as a status dashboard: a card with a picture and one action per drive, recent activity, what needs attention with
 * one fix each, and the quick ways to get a drive. It renders only what the shell already knows (the session
 * summaries, the status rows Home has always shown and the real activity rows); it never invents a figure.
 */
export function mountHomeDashboard(root, {hooks}) {
  const doc = root.ownerDocument;
  const el = (tag, props = {}, children = []) => { const node = doc.createElement(tag); for (const [key, value] of Object.entries(props)) { if (key === 'text') node.textContent = value; else if (key === 'class') node.className = value; else if (key.startsWith('on')) node.addEventListener(key.slice(2), value); else node.setAttribute(key, value); } node.append(...children); return node; };
  const view = el('div', {class: 'home-dashboard'});
  root.append(view);
  let language = 'en';
  const L = key => localized(text(key, C[key] ?? key), language);
  const newMenu = (anchor, event) => openContextMenu({anchor, event, target: anchor, language, items: [
    {id: 'home:new-pc', label: text('New drive on this PC', C['New drive on this PC']), run: () => hooks.newOnThisPc()},
    {id: 'home:new-hub', label: text('New Docker Hub drive', C['New Docker Hub drive']), run: () => hooks.newHubDrive()},
    {id: 'home:open-hub', label: text('Open drive from Docker Hub', C['Open drive from Docker Hub']), run: () => hooks.openHubDrive()}
  ]});
  const panel = (title, extra = [], body = []) => el('section', {class: 'home-panel', 'aria-label': title}, [el('header', {class: 'home-panel-head'}, [el('h2', {text: title}), ...extra]), ...body]);
  const table = (columns, rows, label) => {
    const head = el('tr', {}, columns.map(column => el('th', {scope: 'col', text: L(column)})));
    return el('table', {class: 'home-table', 'aria-label': label}, [el('thead', {}, [head]), el('tbody', {}, rows)]);
  };
  const svg = (tag, props = {}, children = []) => {
    const node = doc.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(props)) node.setAttribute(name, value);
    node.append(...children);
    return node;
  };
  const path = (d, attrs = {}) => svg('path', {d, ...attrs});
  const lobe = (x, y, r, lobes, amount) => Array.from({length: 73}, (_, i) => {
    const angle = i * Math.PI / 36, radius = r * (1 + amount * Math.cos(lobes * angle));
    return (i ? 'L' : 'M') + (x + radius * Math.cos(angle)).toFixed(1) + ' ' + (y + radius * Math.sin(angle)).toFixed(1);
  }).join('') + 'Z';
  const travel = running => svg('svg', {viewBox: '0 0 620 150', class: 'home-backup-art', 'aria-hidden': 'true'}, [
    path('M76 92Q310 -30 544 92', {fill: 'none', stroke: 'currentColor', 'stroke-opacity': '.4', 'stroke-width': 3, 'stroke-dasharray': '1 12', 'stroke-linecap': 'round'}),
    svg('g', {class: 'home-backup-parts', opacity: running ? 1 : 0}, [
      path('M184 46h19v19h-19z', {transform: 'rotate(27 193 55)'}),
      path('M300 23l13 24h-26z', {transform: 'rotate(80 300 35)'}),
      svg('circle', {cx: 420, cy: 55, r: 10})
    ]),
    path(lobe(71, 94, 40, 6, .08)), path(lobe(546, 96, 40, 9, .07)),
    svg('g', {fill: 'none', stroke: 'var(--home-backup-bg)', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'}, [
      path('M54 94l7-16h20l7 16M52 98a4 4 0 0 1 4-4h30a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H56a4 4 0 0 1-4-4zM60 102h8'),
      path('M534 108a10 10 0 0 1-1-20 14 14 0 0 1 27-1 10 10 0 0 1-1 21zM546 106V92m0 0l-6 6m6-6l6 6')
    ])
  ]);
  const renderBackup = () => {
    const stage = backupStage(backup), running = stage.kind === 'running';
    const percent = Number.isFinite(stage.percent) ? Math.max(0, Math.min(100, stage.percent)) : null;
    const heading = running ? L('Backing up {drive}').replace('{drive}', stage.name) : L('Docker Hub backup');
    const line = L(running ? 'Only encrypted parts leave this PC.' : !backup ? 'Open backup to view its status.' : 'No backup is running right now.');
    const children = [
      el('header', {class: 'home-backup-head'}, [
        el('div', {}, [el('h2', {text: heading}), el('p', {text: line})]),
        el('button', {class: 'home-backup-button', type: 'button', onclick: () => hooks.backupAll()}, [doc.createTextNode(L('View backup'))])
      ]),
      travel(running)
    ];
    if (running) {
      const fill = el('div', {class: 'home-wave-fill'}, [
        svg('svg', {viewBox: '0 0 1000 14', 'aria-hidden': 'true'}, [path(wavePath(1000, 5, 10))])
      ]);
      fill.style.width = (percent ?? 100) + '%';
      children.push(el('div', {class: 'home-wave', role: 'progressbar', 'aria-label': L('Docker Hub backup'), 'aria-valuemin': '0', 'aria-valuemax': '100', ...(percent === null ? {} : {'aria-valuenow': percent})}, [fill]));
      if (percent !== null) {
        const count = ['parts', 'files'].includes(stage.unit) && Number.isFinite(stage.done) && Number.isFinite(stage.total) ? L(stage.unit === 'parts' ? '{done} of {total} parts' : '{done} of {total} files').replace('{done}', stage.done).replace('{total}', stage.total) + ' · ' : '';
        children.push(el('p', {class: 'home-backup-progress', text: count + percent + '%'}));
      }
    }
    return el('section', {class: 'home-backup', 'data-running': String(running), 'aria-label': L('Docker Hub backup')}, children);
  };
  let lastSignature = '', backup = null, timer = null, active = false, generation = 0, lastArgs = null;
  // Pinned files change from the file menu while Home may be open; Home redraws when they do.
  const stopQuickAccess = hooks.quickAccess?.subscribe?.(() => { if (lastArgs) { lastSignature = ''; render(lastArgs); } });
  async function readBackup(request) {
    try {
      const result = await hooks.backupStatus();
      if (request !== generation || !active) return;
      backup = result && Array.isArray(result.drives) ? result : null;
    } catch {
      if (request !== generation || !active) return;
      backup = null;
    }
    const previous = view.querySelector('.home-backup');
    if (previous && !previous.contains(doc.activeElement)) {
      const next = renderBackup();
      if (!previous.isEqualNode(next)) previous.replaceWith(next);
    }
    timer = setTimeout(() => void readBackup(request), 4000);
  }
  function setActive(next) {
    if (active === next) return;
    active = next;
    clearTimeout(timer);
    if (!next) { ++generation; backup = null; lastSignature = ''; }
    else if (typeof hooks.backupStatus === 'function') void readBackup(++generation);
  }

  function render({language: next = 'en', state = null, status = {}, recent = null} = {}) {
    // Table rows animate in, so the view is rebuilt only when what it shows has changed.
    lastArgs = {language: next, state, status, recent};
    const pinned = hooks.quickAccess?.list?.() || [];
    const signature = JSON.stringify([JSON.stringify(pinned), next, hooks.appearanceVersion?.() ?? 0, JSON.stringify((state?.sessions || []).map(session => hooks.driveSpace?.(session.sessionId)?.usedBytes ?? null)), state?.sessionId, state?.offlineCount, (state?.sessions || []).map(session => [session.sessionId, session.driveName, session.driveLetter, session.storageDir, session.locked, session.mounted, session.operation, Boolean(session.recoveryRequired), session.usedBytes, session.capacityBytes]), state?.locked, state?.mounted, state?.driveName, state?.storageDir, state?.operation, state?.recoveryRequired, status, recent]);
    if (signature === lastSignature) return;
    lastSignature = signature;
    language = next;
    const sessions = state?.sessions?.length ? state.sessions : state ? [{sessionId: state.sessionId, driveName: state.driveName, driveLetter: state.driveLetter, storageDir: state.storageDir, locked: state.locked, mounted: state.mounted, operation: state.operation, recoveryRequired: state.recoveryRequired}] : [];
    const unlocked = sessions.filter(session => !session.locked).length;
    const toolbar = el('div', {class: 'v2-toolbar', role: 'toolbar', 'aria-label': L('Home commands')}, [
      withIcon(el('md-filled-button', {id: 'home-new-menu', type: 'button', 'aria-haspopup': 'menu', onclick: event => newMenu(event.currentTarget, event)}, [el('span', {text: L('New')}), el('span', {class: 'caret', 'aria-hidden': 'true'}, [icon('arrow_down', {doc})])]), 'add'),
      withIcon(el('button', {id: 'home-backup-all', class: 'button', 'data-header-action': '', type: 'button', onclick: () => hooks.backupAll()}, [el('span', {text: L('Back up drives')})]), 'cloud_upload'),
      withIcon(el('md-text-button', {id: 'home-open-history', type: 'button', onclick: () => hooks.openView('history')}, [el('span', {text: L('Open history')})]), 'history')
    ]);
    if (!sessions.length) {
      const choices = el('div', {class: 'home-empty'}, [
        emptyScene(doc, 'drives'),
        el('h2', {text: L('No drives yet')}), el('p', {text: L('Choose how to start. You can add more drives later.')}),
        el('div', {class: 'home-empty-actions'}, [
          withIcon(el('md-filled-button', {type: 'button', onclick: () => hooks.newHubDrive()}, [el('span', {text: L('New Docker Hub drive')})]), 'cloud'),
          withIcon(el('md-outlined-button', {type: 'button', onclick: () => hooks.newOnThisPc()}, [el('span', {text: L('New drive on this PC')})]), 'computer'),
          withIcon(el('md-outlined-button', {type: 'button', onclick: () => hooks.openHubDrive()}, [el('span', {text: L('Open drive from Docker Hub')})]), 'download')
        ])
      ]);
      view.replaceChildren(toolbar, el('div', {class: 'home-columns'}, [choices]));
      return;
    }
    const driveCards = sessions.map((session, index) => {
      const letter = /^[A-Za-z]/.test(String(session.driveLetter || '')) ? `${String(session.driveLetter)[0].toUpperCase()}:` : '';
      const name = session.driveName || `${L('Drive')} ${index + 1}`;
      const active = session.sessionId === state?.sessionId;
      const stateText = L(session.recoveryRequired ? 'Recovery required' : session.locked ? 'Locked' : session.mounted ? 'Mounted' : 'Unlocked');
      const appearance = hooks.driveAppearance?.(session.sessionId);
      let picture = null;
      if (appearance?.banner) { picture = el('img', {alt: ''}); picture.src = appearance.banner; }
      const banner = el('div', {class: 'home-drive-banner', 'aria-hidden': 'true'}, [picture || renderDriveArt(doc, driveIdentity(session))]);
      // The ring appears only when the main process reported real disk numbers for this drive's storage folder.
      const space = hooks.driveSpace?.(session.sessionId) || null;
      const ring = storageRing(doc, space, {label: space ? `${L('Disk holding the storage')}: ${shortBytes(space.usedBytes)} / ${shortBytes(space.totalBytes)}` : ''});
      const action = withIcon(el(session.locked ? 'md-filled-button' : 'md-filled-tonal-button', {type: 'button', class: 'row-action', onclick: () => handDriveArtToHeader(doc, banner, () => hooks.openDrive(session.sessionId))}, [el('span', {text: L(session.locked ? 'Unlock' : 'Open files')})]), session.locked ? 'lock_open' : 'open');
      // As the board draws it: the name with its state chip beside it, one sentence, and the disk figure when known.
      const chip = el('span', {class: 'home-drive-chip', 'data-state': session.recoveryRequired ? 'recovery' : session.locked ? 'locked' : 'unlocked', text: stateText});
      const body = [el('div', {class: 'home-drive-title'}, [el('h3', {class: 'home-drive-name'}, [el('strong', {text: letter ? `${letter} ` : ''}), doc.createTextNode(name)]), chip]), el('p', {class: 'home-drive-state', text: stateText})];
      if (session.locked) body.push(el('p', {class: 'home-drive-line', text: L('Locked. Nothing readable is kept on this PC.')}));
      else if (active) body.push(el('p', {class: 'home-drive-offline', text: `${L('Available offline')}: ${Number(state?.offlineCount ?? 0) || 0}`}));
      if (space && ringFraction(space) !== null) body.push(el('p', {class: 'home-drive-space', text: L('{used} of {total} used on its disk').replaceAll('{used}', shortBytes(space.usedBytes)).replaceAll('{total}', shortBytes(space.totalBytes))}));
      // The Open folder split button, as the Open folder board draws it: the main part opens the encrypted storage
      // folder, the arrow offers all three folders.
      const folders = hooks.openFolder ? el('div', {class: 'home-folder-split', role: 'group', 'aria-label': `${L('Open a drive folder')}: ${letter} ${name}`}, [
        withIcon(el('md-outlined-button', {type: 'button', class: 'home-drive-folder-open', onclick: () => hooks.openFolder(session.sessionId, 'storage')}, [el('span', {text: L('Open folder')})]), 'folder'),
        el('md-outlined-button', {type: 'button', class: 'home-drive-folders', 'aria-haspopup': 'menu', 'aria-label': `${L('Choose a folder to open')}: ${letter} ${name}`, onclick: event => openDriveFolderMenu({anchor: event.currentTarget, event, language, sessionId: session.sessionId, open: hooks.openFolder})}, [el('span', {class: 'caret', 'aria-hidden': 'true'}, [icon('arrow_down', {doc})])])
      ]) : null;
      // The drive's own size, when the drive reports it and is unlocked.
      const measured = !session.locked && Number.isFinite(session.usedBytes) && Number.isFinite(session.capacityBytes) && session.usedBytes >= 0 && session.capacityBytes > 0;
      if (measured) body.push(el('p', {class: 'home-drive-space', text: L('{used} of {capacity} used').replace('{used}', formatBytes(session.usedBytes)).replace('{capacity}', formatBytes(session.capacityBytes))}));
      const remove = hooks.removeDrive ? withIcon(el('md-outlined-button', {type: 'button', class: 'home-drive-remove', 'aria-label': `${L('Remove from list')}: ${letter} ${name}`}, [el('span', {text: L('Remove from list')})]), 'delete') : null;
      if (remove) {
        const removable = session.locked === true && !session.mounted && !session.operation && !session.recoveryRequired && (session.sessionId !== 'main' || Boolean(session.storageDir));
        remove.disabled = !removable;
        const reason = session.recoveryRequired ? 'Finish the recovery first' : session.operation ? 'Wait for the current action to finish.' : session.sessionId === 'main' && !session.storageDir ? 'There is no drive here to remove' : 'Lock the drive to remove it from the list.';
        remove.title = L(removable ? 'Files stay on this computer.' : reason);
        remove.addEventListener('click', () => { if (!remove.disabled) hooks.removeDrive(session.sessionId); });
      }
      body.push(el('div', {class: 'home-drive-actions'}, [action, ...(folders ? [folders] : []), ...(remove ? [remove] : [])]));
      return el('li', {class: 'home-drive-card', 'data-state': session.recoveryRequired ? 'recovery' : session.locked ? 'locked' : session.mounted ? 'mounted' : 'unlocked'}, [banner, ...(ring ? [ring] : []), el('div', {class: 'home-drive-body'}, body)]);
    });
    const drives = el('section', {class: 'home-drives', 'aria-label': L('Drives')}, [el('header', {class: 'home-drives-head'}, [el('h2', {text: L('Drives')}), el('span', {text: `${sessions.length} · ${L('{count} unlocked').replaceAll('{count}', String(unlocked))}`})]), el('ul', {class: 'home-drive-cards'}, driveCards)]);
    const activityRows = (recent || []).slice(0, 12).map(row => {
      const when = row.time ? new Date(row.time) : null;
      const whenText = when && Number.isFinite(when.getTime()) ? when.toLocaleString(language === 'yue' ? 'zh-HK' : 'en', {month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'}) : '';
      const show = value => typeof value === 'object' && value ? localized(value, language) : String(value ?? '');
      return el('tr', {}, [el('td', {class: 'when', text: whenText}), el('td', {text: show(row.kind)}), el('td', {class: 'detail', text: show(row.what)})]);
    });
    const activity = panel(L('Recent activity'), [withIcon(el('md-text-button', {type: 'button', onclick: () => hooks.openView('history')}, [el('span', {text: L('Open history')})]), 'history')], [
      activityRows.length ? table(['When', 'Event', 'Detail'], activityRows, L('Recent activity')) : el('div', {class: 'home-scene-row'}, [emptyScene(doc, 'history'), el('p', {text: recent === null ? L('Loading recent activity…') : L('No recent activity on this PC yet.')})])
    ]);
    const attention = Object.entries(status).filter(([, row]) => row?.tone === 'warn' || row?.tone === 'error');
    const attentionList = el('ul', {class: 'home-attention'}, attention.map(([id, row]) => el('li', {}, [el('span', {class: 'attention-icon', 'aria-hidden': 'true'}, [icon(row?.tone === 'error' ? 'error' : 'info', {doc})]), el('span', {class: 'attention-text', text: localized(row.text, language)}), withIcon(el('md-text-button', {type: 'button', onclick: () => hooks.openView(id === 'storage' ? 'storage' : 'drive')}, [el('span', {text: L('Fix')})]), 'settings')])));
    const needs = panel(L('Needs attention'), attention.length ? [el('span', {class: 'count', text: String(attention.length)})] : [], [attention.length ? attentionList : el('div', {class: 'home-calm'}, [emptyScene(doc, 'calm'), el('p', {text: L('Nothing needs attention.')})])]);
    const statusRows = Object.entries(status).filter(([, row]) => row?.text).map(([id, row]) => el('div', {class: 'home-status-row', 'data-tone': row.tone || 'off'}, [el('span', {text: L(STATUS_LABELS[id] || id)}), el('span', {class: 'value', text: localized(row.text, language)})]));
    const statusPanel = panel(L('Status'), [], statusRows.length ? statusRows : [el('p', {class: 'home-note', text: L('Status appears once a drive is open.')})]);
    const quick = panel(L('Quick start'), [], [el('div', {class: 'home-quick'}, [
      withIcon(el('md-text-button', {type: 'button', onclick: () => hooks.newOnThisPc()}, [el('span', {text: L('New drive on this PC')})]), 'computer'),
      withIcon(el('md-text-button', {type: 'button', onclick: () => hooks.newHubDrive()}, [el('span', {text: L('New Docker Hub drive')})]), 'cloud'),
      withIcon(el('md-text-button', {type: 'button', onclick: () => hooks.openHubDrive()}, [el('span', {text: L('Open drive from Docker Hub')})]), 'download')
    ])]);
    // Quick access lists the files pinned from a file menu, with Open and Unpin; it is shown only when something is pinned.
    const quickAccess = pinned.length ? panel(L('Quick access'), [el('span', {class: 'count', text: String(pinned.length)})], [el('ul', {class: 'home-quick-access', 'aria-label': L('Files you pin from a file menu.')}, pinned.map(entry => {
      const name = quickAccessName(entry), letter = /^[A-Za-z]/.test(entry.driveLetter || '') ? `${entry.driveLetter[0].toUpperCase()}:` : '';
      return el('li', {class: 'home-quick-access-row', 'data-file-id': entry.fileId}, [
        el('span', {class: 'attention-icon', 'aria-hidden': 'true'}, [icon('pin', {doc})]),
        el('span', {class: 'home-quick-access-text'}, [el('strong', {text: name}), el('span', {class: 'home-note', text: [letter, entry.driveName].filter(Boolean).join(' ')})]),
        withIcon(el('md-text-button', {type: 'button', 'aria-label': `${L('Open')} ${name}`, onclick: () => hooks.openQuickAccess?.(entry)}, [el('span', {text: L('Open')})]), 'open'),
        withIcon(el('md-text-button', {type: 'button', 'aria-label': `${L('Unpin')} ${name}`, onclick: () => hooks.quickAccess.set(entry, false)}, [el('span', {text: L('Unpin')})]), 'pin')
      ]);
    }))]) : null;
    view.replaceChildren(toolbar, el('div', {class: 'home-columns home-columns-board'}, [drives, el('div', {class: 'home-main'}, [activity]), el('div', {class: 'home-side'}, [...(quickAccess ? [quickAccess] : []), needs, renderBackup(), statusPanel, quick])]));
    doc.dispatchEvent(new Event('mfe:header-action'));
  }
  return {render, setActive, destroy() { setActive(false); stopQuickAccess?.(); view.remove(); }};
}
const STATUS_LABELS = {drive: 'Drive', offline: 'Available offline', history: 'History', storage: 'Encrypted storage'};
