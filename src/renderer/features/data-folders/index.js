import {localized, text} from '../../../shared/surface/registry.js';
import {DATA_FOLDERS_COPY as C, CODE_KEYS} from './copy.js';
import {adoptPageSheet} from '../status/page-sheet.js';

// Material 3 Expressive refinements for the folder rows: paths read as tonal chips, a chosen folder opens a tonal card
// that rises in, and every moving part stops under reduced motion, motion off and Low stimulation.
const FOLDERS_SHEET = `
[id^=settings-folders-][id$=-current],.folder-draft-card code.setting-value{display:inline-block;max-inline-size:100%;padding:4px 12px;border-radius:var(--shape-corner-medium,12px);background:var(--md-sys-color-surface-container-high);color:var(--md-sys-color-on-surface);font-size:13px;line-height:20px;overflow-wrap:anywhere;user-select:text}
.folder-draft-card{display:grid;gap:12px;padding:18px 20px;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-secondary-container);color:var(--md-sys-color-on-secondary-container);animation:folders-rise var(--motion-medium,400ms) var(--motion-emphasized-decelerate) both}
.folder-draft-card .setting-inline{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.folder-draft-card md-outlined-select{inline-size:100%;--md-outlined-select-text-field-container-shape:var(--shape-corner-medium,12px)}
.folder-draft-card .folder-move-art{max-block-size:80px;color:var(--md-sys-color-on-secondary-container)}
[id^=settings-folders-][id$=-message]:not(:empty){padding:10px 14px;border-radius:var(--shape-corner-large,16px);background:var(--md-sys-color-surface-container-high);animation:folders-fade var(--motion-medium,400ms) var(--motion-emphasized) both}
@keyframes folders-rise{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@keyframes folders-fade{from{opacity:0}to{opacity:1}}
@media(prefers-reduced-motion:reduce){.folder-draft-card,[id^=settings-folders-][id$=-message]{animation:none!important;transition:none!important}}
:root:is([data-motion=off],[data-motion=reduced],[data-low-stimulation=true]) :is(.folder-draft-card,[id^=settings-folders-][id$=-message]){animation:none!important;transition:none!important}
@media(forced-colors:active){.folder-draft-card{border:1px solid CanvasText}}`;

/**
 * Folder rows for the Settings page: the profile folder and the save folder. Every control is a real Material
 * control. The main process re-checks every rule; this file only shows the current state, asks the person to choose a
 * folder with the native picker, shows the refusal in plain words, and never claims a change it did not receive.
 */
const MODES = [['move', 'Move it (the old folder is kept until you remove it)'], ['copy', 'Copy it (the old folder stays as it is)'], ['fresh', 'Start fresh in the new folder']];

export function mountDataFolders(section, {service = {}, getLanguage = () => 'en'} = {}) {
  const doc = section.ownerDocument;
  const L = key => localized(text(key, C[key] ?? key), getLanguage());
  const el = (tag, props = {}, children = []) => { const node = doc.createElement(tag); for (const [key, value] of Object.entries(props)) { if (key === 'text') node.textContent = value; else if (key === 'class') node.className = value; else node.setAttribute(key, value); } node.append(...children); return node; };
  const codeText = result => L(CODE_KEYS[result?.code] || 'That folder cannot be used.');
  let status = null, loadFailed = false;
  const messages = {profile: '', save: '', old: ''};
  const draft = {profile: null, save: null};
  const withHelp = (node, description) => { if (description) { node.setAttribute('data-help-text', description); node.setAttribute('aria-description', description); } return node; };

  function row(label, description, control) {
    const copy = el('div', {class: 'setting-copy'}, [el('span', {class: 'setting-label', text: label})]);
    if (description) copy.append(el('span', {class: 'setting-description', text: description}));
    return el('div', {class: 'setting-row v2-setting-row'}, [copy, el('div', {class: 'setting-control'}, [control])]);
  }
  const button = (kind, label, id, handler, disabled = false) => {
    const node = el(kind, {type: 'button', id, 'aria-label': label}, [el('span', {text: label})]);
    node.disabled = disabled; node.addEventListener('click', handler); return node;
  };
  const live = which => el('p', {class: 'setting-description', role: 'status', 'aria-live': 'polite', id: `settings-folders-${which}-message`, text: messages[which]});

  async function refresh() {
    try { status = await service.dataFoldersStatus(); loadFailed = false; } catch { status = null; loadFailed = true; }
    render();
  }

  async function choose(which) {
    messages[which] = '';
    try {
      const picked = await service.dataFoldersChoose(which);
      if (!picked?.picked) { render(); return; }
      if (!picked.validation?.ok) { draft[which] = null; messages[which] = codeText(picked.validation); render(); return; }
      draft[which] = {path: picked.validation.path, mode: 'move'};
    } catch { messages[which] = L('The folder could not be changed.'); }
    render();
    doc.getElementById(`settings-folders-${which}-apply`)?.focus?.();
  }

  async function apply(which) {
    const pending = draft[which];
    if (!pending) return;
    try {
      const result = await service.dataFoldersSet(which, pending.path, pending.mode);
      if (!result?.ok) { messages[which] = codeText(result) === L('That folder cannot be used.') && result?.message ? result.message : codeText(result); }
      else { draft[which] = null; messages[which] = result.restartRequired ? L('Restart needed') : L('Applied.'); }
    } catch { messages[which] = L('The folder could not be changed.'); }
    await refresh();
  }

  async function reset(which) {
    try {
      const result = await service.dataFoldersReset(which);
      messages[which] = !result?.ok ? codeText(result) : result.unchanged ? L('Nothing to change.') : result.restartRequired ? L('Restart needed') : L('Reset.');
      draft[which] = null;
    } catch { messages[which] = L('The folder could not be changed.'); }
    await refresh();
  }

  function modeSelect(which) {
    const select = withHelp(el('md-outlined-select', {'aria-label': L('What should happen to the existing data?'), id: `settings-folders-${which}-mode`}), L('What should happen to the existing data?'));
    for (const [value, label] of MODES) { const option = el('md-select-option', {value}, [el('div', {slot: 'headline', text: L(label)})]); option.selected = value === draft[which].mode; select.append(option); }
    select.addEventListener('change', () => { draft[which].mode = select.value; });
    return select;
  }

  // Two folders and a path of dots between them: decoration only, hidden from assistive technology.
  function moveArt() {
    if (typeof doc.createElementNS !== 'function') return el('span', {class: 'folder-move-art', 'aria-hidden': 'true'});
    const ns = 'http://www.w3.org/2000/svg', make = (tag, attrs) => { const node = doc.createElementNS(ns, tag); for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value); return node; };
    const svg = make('svg', {viewBox: '0 0 240 80', class: 'folder-move-art', 'aria-hidden': 'true', focusable: 'false'});
    svg.append(make('path', {class: 'fm-folder', d: 'M20 22h28l8 10h44v36H20z'}), make('path', {class: 'fm-folder', d: 'M140 22h28l8 10h44v36H140z'}));
    [112, 120, 128].forEach(x => svg.append(make('circle', {class: 'fm-dot', cx: String(x), cy: '50', r: '3'})));
    return svg;
  }

  // The move as the real status reports it: where from and to, a bar, and the way to cancel. A determinate bar needs
  // status.profile.moving ({files, totalFiles}); the main process only reports a pending move today, so until it
  // reports counts the bar stays indeterminate and says the move happens when the application restarts.
  function moveCard(info) {
    const from = info.current || '-', to = info.pending?.to || info.moving?.to || '-';
    const moving = info.moving && Number.isFinite(info.moving.files) && Number.isFinite(info.moving.totalFiles) && info.moving.totalFiles > 0 ? info.moving : null;
    const bar = el('md-linear-progress', {'aria-label': L('Folder move progress'), id: 'settings-folders-profile-progress'});
    if (moving) bar.value = moving.files / moving.totalFiles; else bar.indeterminate = true;
    const line = moving ? L('{done} of {total} files').replaceAll('{done}', moving.files).replaceAll('{total}', moving.totalFiles) : L('Waiting for restart: {path}').replaceAll('{path}', to);
    const cancel = button('md-outlined-button', L('Cancel the pending change'), 'settings-folders-profile-cancel-pending', async () => { try { await service.dataFoldersCancelPending(); } catch { /* shown by the next refresh */ } await refresh(); });
    return el('div', {class: 'folder-move-card', role: 'group', 'aria-label': L('Profile folder move')}, [
      el('div', {class: 'folder-move-paths'}, [el('div', {}, [el('span', {class: 'setting-description', text: L('Now')}), el('code', {class: 'setting-value', text: from})]), moveArt(), el('div', {}, [el('span', {class: 'setting-description', text: L('New place')}), el('code', {class: 'setting-value', text: to})])]),
      el('div', {class: 'folder-move-bar'}, [bar, cancel]),
      el('p', {class: 'setting-description', role: 'status', text: line}),
      el('p', {class: 'setting-description', text: L('The change is saved. Restart the application to apply it: the data is copied and checked before the new folder is used, and the old folder stays live if anything goes wrong.')}),
      el('div', {class: 'setting-inline'}, [button('md-text-button', L('Quit now'), 'settings-folders-profile-quit', () => void service.quit?.())])]);
  }

  function folderRow(which, label, description) {
    const info = status?.[which];
    const current = el('code', {class: 'setting-value', id: `settings-folders-${which}-current`, text: info?.current || '-'});
    const standard = el('span', {class: 'setting-description', text: `${L('Default folder')}: ${info?.default || '-'}`});
    const actions = el('div', {class: 'setting-inline'}, [
      button('md-outlined-button', L('Choose folder…'), `settings-folders-${which}-choose`, () => void choose(which), !status),
      button('md-text-button', L('Reset to default'), `settings-folders-${which}-reset`, () => void reset(which), !status || (!info?.custom && !info?.pending)),
    ]);
    const parts = [el('div', {class: 'setting-inline'}, [el('span', {text: `${L('Current folder')}: `}), current]), standard, actions];
    if (draft[which]) {
      const card = [moveArt(), el('div', {class: 'setting-inline'}, [el('span', {text: `${L('The new folder')}: `}), el('code', {class: 'setting-value', text: draft[which].path})])];
      if (which === 'save' ? info?.custom : true) card.push(modeSelect(which));
      card.push(el('div', {class: 'setting-inline'}, [button('md-filled-button', L('Apply'), `settings-folders-${which}-apply`, () => void apply(which)), button('md-text-button', L('Cancel'), `settings-folders-${which}-cancel`, () => { draft[which] = null; render(); })]));
      parts.push(el('div', {class: 'folder-draft-card', role: 'group', 'aria-label': L('The new folder')}, card));
    }
    if (which === 'profile' && (info?.pending || info?.moving)) parts.push(moveCard(info));
    parts.push(live(which));
    return row(label, description, el('div', {class: 'setting-stack'}, parts));
  }

  function historyRow() {
    const profile = status?.history?.profile;
    let line = L('No history has been saved yet.');
    if (profile?.lastOk === false) line = L('History could not be saved ({reason}). Your files are not affected.').replaceAll('{reason}', profile.lastError || '');
    else if (profile?.lastAt) line = L('Last history save: {time}').replaceAll('{time}', new Date(profile.lastAt).toLocaleTimeString(getLanguage() === 'yue' ? 'zh-HK' : 'en-GB', {hour12: false}));
    else if (profile?.pending) line = L('History saving is waiting for a quiet moment.');
    return row(L('History'), L('Changes are recorded on this computer only. Nothing is sent anywhere.'), el('span', {class: 'setting-value', id: 'settings-folders-history', role: 'status', 'aria-live': 'polite', text: line}));
  }

  function oldRow() {
    const removable = status?.removable;
    const last = status?.lastResult;
    const parts = [];
    if (last && last.ok === false) parts.push(el('p', {class: 'setting-description', role: 'alert', text: L('The last folder change did not finish: {message}').replaceAll('{message}', last.message || last.code)}));
    if (removable) {
      parts.push(el('div', {class: 'setting-inline'}, [el('code', {class: 'setting-value', text: removable.path}),
        button('md-outlined-button', L('Remove the old folder'), 'settings-folders-remove-old', async () => {
          try { const result = await service.dataFoldersRemoveOld(); messages.old = result?.ok ? L('The old folder was removed.') : (CODE_KEYS[result?.code] ? codeText(result) : result?.message || L('The folder could not be changed.')); } catch { messages.old = L('The folder could not be changed.'); }
          await refresh();
        })]));
    }
    parts.push(el('p', {class: 'setting-description', role: 'status', 'aria-live': 'polite', id: 'settings-folders-old-message', text: messages.old}));
    return parts.length > 1 || removable || last?.ok === false ? row(L('Old folder'), removable ? L('The old folder is still on your computer. Remove it only after you have checked that the new folder has everything.') : '', el('div', {class: 'setting-stack'}, parts)) : null;
  }

  function render() {
    const rows = [el('h2', {text: L('Folders')})];
    if (loadFailed) rows.push(el('p', {class: 'setting-description', role: 'alert', text: L('Folder choices are not available in this build.')}));
    rows.push(folderRow('profile', L('Profile folder'), L('Where this application keeps its settings and its own data. Changing it takes effect the next time the application starts.')),
      folderRow('save', L('Save folder'), L('The folder that save windows open in first, for files this application exports. It does not move files you already saved.')), historyRow());
    const old = oldRow(); if (old) rows.push(old);
    section.replaceChildren(...rows);
  }

  adoptPageSheet(section, 'data-folders', FOLDERS_SHEET);
  render();
  void refresh();
  return {setLanguage: render, refresh, destroy() { section.replaceChildren(); }};
}
