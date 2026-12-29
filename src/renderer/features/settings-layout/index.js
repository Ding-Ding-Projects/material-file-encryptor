import {localized, text} from '../../../shared/surface/registry.js';
import {SETTINGS_LAYOUT_COPY as C} from './copy.js';
import {withIcon} from '../../icons.js';
import {mountDataFolders} from '../data-folders/index.js';

// One icon per settings category, in page order, so the category list reads like the redesign.
const CATEGORY_ICONS = {'section-0': 'lock', 'storage-settings': 'drive', 'section-2': 'palette', 'section-3': 'sync', 'section-4': 'text', 'sound-settings': 'play', 'section-6': 'book', backup: 'cloud_upload', updates: 'update', folders: 'folder'};

/**
 * Settings as a real settings layout: a category list (with the settings search above it) and one category of dense
 * rows at a time. The categories are the existing settings sections, plus Backup and Updates, plus links to the pages
 * that own their own settings (Personalization, Local access). While the search has text every section is shown, so
 * the search still reaches every setting.
 *
 * Backup rows use the automatic backup service for both preferences and registration status.
 */
const IDLE = [30, 60, 120, 300, 600, 1800];
const INTERVALS = [15, 30, 60, 120, 360, 720, 1440];
export function mountSettingsLayout(view, {getLanguage = () => 'en', openView = () => {}, getBackupStatus = async () => null, backupService = {}, embedUpdates = false, foldersService = null, quickAdd = null} = {}) {
  let backupMessage = '', backgroundError = '', saving = false, revision = 0;
  const doc = view.ownerDocument;
  const L = key => localized(text(key, C[key] ?? key), getLanguage());
  const el = (tag, props = {}, children = []) => { const node = doc.createElement(tag); for (const [key, value] of Object.entries(props)) { if (key === 'text') node.textContent = value; else if (key === 'class') node.className = value; else if (key === 'disabled') node.disabled = value; else node.setAttribute(key, value); } node.append(...children); return node; };
  const header = view.querySelector('.page-header');
  const search = [...view.children].find(node => node.localName === 'mfe-search');
  const sections = [...view.querySelectorAll(':scope > .settings-section')];
  const backup = el('div', {class: 'settings-section settings-generated', id: 'backup-settings', 'data-settings-category': 'backup'});
  const updates = el('div', {class: 'settings-section settings-generated', id: 'updates-settings', 'data-settings-category': 'updates'});
  // Profile folder and save folder, with the history note. Present only when the main process offers folder choices.
  const folders = el('div', {class: 'settings-section settings-generated', id: 'folders-settings', 'data-settings-category': 'folders'});
  let foldersHandle = null;
  // The full update panel lives in this category, so there is one Updates place instead of a page and a category.
  const updatesHost = el('div', {class: 'settings-updates-panel', id: 'settings-updates-panel'});
  const nav = el('nav', {class: 'settings-categories', 'aria-label': L('Settings categories')});
  const list = el('div', {class: 'settings-category-list', role: 'tablist', 'aria-orientation': 'vertical'});
  const content = el('div', {class: 'settings-content'});
  const layout = el('div', {class: 'settings-layout'}, [nav, content]);
  // The search and the Quick add button live in the page header (one instance, moved there and handed back by the header).
  const tools = el('div', {class: 'settings-header-tools', 'data-header-action': ''});
  const quickButton = withIcon(el('md-filled-tonal-button', {type: 'button', id: 'settings-quick-add-open', 'aria-expanded': 'false', 'aria-controls': 'settings-quick-panel'}, [el('span', {text: L('Quick add')})]), 'add');
  if (search) tools.append(search);
  if (quickAdd) tools.append(quickButton);
  nav.append(list);
  view.insertBefore(layout, header?.nextSibling || view.firstChild);
  view.insertBefore(tools, layout);
  doc.dispatchEvent(new (doc.defaultView?.Event || Event)('mfe:header-action'));
  // The settings page heading moves into the content column, above the selected category.
  const categoryTitle = el('h2', {class: 'settings-category-title'});
  const quickPanel = el('section', {class: 'settings-quick-panel', id: 'settings-quick-panel', 'aria-label': L('Quick add'), hidden: ''});
  content.append(quickPanel, categoryTitle, ...sections, folders, backup, updates);
  if (header) header.classList.add('settings-page-header');
  sections.forEach((section, index) => { if (!section.dataset.settingsCategory) section.dataset.settingsCategory = section.id || `section-${index}`; });

  let active = sections[0]?.dataset.settingsCategory || 'backup', searching = false, status = null;
  const categories = () => [
    ...sections.map(section => ({id: section.dataset.settingsCategory, label: section.querySelector('h2')?.textContent?.trim() || section.id})),
    ...(foldersService ? [{id: 'folders', label: L('Folders')}] : []),
    {id: 'backup', label: L('Backup')}, {id: 'updates', label: L('Updates')}
  ];
  // Personalization and Local access are pages of their own, reached from the tree under Settings, so they are not
  // repeated here as categories that leave the page.
  function row(label, description, control, extraClass = '') {
    const copy = el('div', {class: 'setting-copy'}, [el('span', {class: 'setting-label', text: label})]);
    if (description) copy.append(el('span', {class: 'setting-description', text: description}));
    const end = el('div', {class: 'setting-control'}, [control]);
    const result = el('div', {class: 'setting-row v2-setting-row'}, [copy, end]);
    if (extraClass) result.classList.add(extraClass);
    return result;
  }
  function disabledSwitch(label) { const node = el('md-switch', {'aria-label': label}); node.disabled = true; return node; }
  const withHelp = (node, description) => { if (description) { node.setAttribute('data-help-text', description); node.setAttribute('aria-description', description); } return node; };
  async function change(patch) {
    if (saving || typeof backupService.update !== 'function') return;
    backgroundError = '';
    saving = true;
    revision++;
    const focused = backup.contains(doc.activeElement) ? doc.activeElement.id : '';
    backup.setAttribute('aria-busy', 'true');
    for (const control of backup.querySelectorAll('md-switch, md-outlined-select, md-outlined-text-field')) control.disabled = true;
    try { status = await backupService.update(patch); backupMessage = L('Saved.'); }
    catch (error) {
      backupMessage = String(error?.message || L('The setting could not be saved.'));
      if (Object.hasOwn(patch, 'whileClosed')) backgroundError = backupMessage;
    }
    saving = false;
    backup.removeAttribute('aria-busy');
    const restore = focused && (doc.activeElement === doc.body || backup.contains(doc.activeElement));
    renderBackup(); apply();
    if (restore) doc.getElementById(focused)?.focus({preventScroll: true});
  }
  function backupSwitch(label, description, key, value, disabled = false) {
    const node = withHelp(el('md-switch', {'aria-label': label, id: `settings-backup-${key}`}), description);
    node.selected = Boolean(value); node.disabled = disabled || saving;
    node.addEventListener('change', () => void change({[key]: node.selected}));
    return node;
  }
  function backupSelect(label, description, key, value, options, disabled = false) {
    const node = withHelp(el('md-outlined-select', {'aria-label': label, id: `settings-backup-${key}`}), description);
    for (const [optionValue, optionLabel] of options) { const option = el('md-select-option', {value: String(optionValue)}, [el('div', {slot: 'headline', text: optionLabel})]); option.selected = String(optionValue) === String(value); node.append(option); }
    node.disabled = disabled || saving;
    node.addEventListener('change', () => { const raw = node.value; void change({[key]: typeof value === 'number' ? Number(raw) : raw}); });
    return node;
  }
  const minutes = count => count < 60 ? L('{count} minutes').replaceAll('{count}', count) : count === 60 ? L('1 hour') : count % 1440 === 0 ? (count === 1440 ? L('1 day') : L('{count} days').replaceAll('{count}', count / 1440)) : L('{count} hours').replaceAll('{count}', count / 60);
  const seconds = count => count < 60 ? L('{count} seconds after the drive goes idle').replaceAll('{count}', count) : count === 60 ? L('1 minute after the drive goes idle') : L('{count} minutes after the drive goes idle').replaceAll('{count}', count / 60);
  function retentionFields(settings, disabled) {
    const wrap = el('div', {class: 'retention-fields', role: 'group', 'aria-label': L('Keep snapshots for each drive')});
    const field = (key, label, min, max) => {
      const input = withHelp(el('md-outlined-text-field', {type: 'number', min: String(min), max: String(max), 'aria-label': label, id: `settings-retention-${key}`, class: 'retention-field'}), L('Only that drive\'s own snapshots from this PC are removed.'));
      input.value = String(settings.retention[key]); input.disabled = disabled || saving;
      input.addEventListener('change', () => {
        const next = Number(input.value);
        if (!input.value.trim() || !Number.isInteger(next) || next < min || next > max) { backgroundError = ''; backupMessage = L('Enter a whole number from {min} to {max}.').replaceAll('{min}', min).replaceAll('{max}', max); renderBackup(); apply(); return; }
        void change({retention: {...settings.retention, [key]: next}});
      });
      return el('label', {class: 'retention-option', for: input.id}, [el('span', {text: label}), input]);
    };
    const total = settings.retention.keepLatest + settings.retention.keepDaily + settings.retention.keepWeekly;
    wrap.append(
      field('keepLatest', L('Latest snapshots to keep'), 1, 100),
      field('keepDaily', L('Days to keep one snapshot per day'), 0, 60),
      field('keepWeekly', L('Weeks to keep one snapshot per week'), 0, 104),
      el('output', {class: 'chip', text: L('{count} max per drive').replaceAll('{count}', total)}));
    return wrap;
  }
  function backgroundRow(settings, signedIn) {
    const label = L('Keep backing up when the app is closed');
    const ready = signedIn && settings.enabled && settings.noticeAcknowledged && !status.noticeRequired;
    const notes = [L('Uses a Windows scheduled task under your account.')];
    if (!ready) notes.push(L('Open the Docker Hub backup page to sign in and turn on automatic backup.'));
    if (settings.whileClosed) notes.push(status.background?.active
      ? L('The scheduled task is active.') : L('The scheduled task is inactive.'));
    if (status.background?.error && !backgroundError) notes.push(status.background.error);
    const description = notes.join(' ');
    const disabled = typeof backupService.update !== 'function' || (!settings.whileClosed && !ready);
    const result = row(label, description, backupSwitch(label, description, 'whileClosed', settings.whileClosed, disabled));
    if (backgroundError) result.querySelector('.setting-copy').append(el('span', {class: 'setting-description', role: 'alert', text: backgroundError}));
    return result;
  }
  // A row that points to another place: Open goes there, and the add control opens a small inline form here that uses the
  // same actions that place offers. Nothing is saved or changed until that form's own action is used.
  function inlineRow({id, label, description, open, fill}) {
    const openButton = el('md-outlined-button', {type: 'button', id: `${id}-open`}, [el('span', {text: L('Open')})]);
    openButton.addEventListener('click', open);
    const toggle = withIcon(el('md-filled-tonal-button', {type: 'button', id: `${id}-add`, class: 'quick-add-toggle', 'aria-label': `${L('Add')}: ${label}`, 'aria-expanded': 'false', 'aria-controls': `${id}-form`}, [el('span', {text: L('Add')})]), 'add');
    const form = el('div', {class: 'setting-quick-form', id: `${id}-form`, hidden: ''});
    toggle.addEventListener('click', () => {
      const show = form.hidden;
      if (show) form.replaceChildren(...fill());
      form.hidden = !show; toggle.setAttribute('aria-expanded', String(show));
      if (show) form.querySelector('md-outlined-text-field,md-outlined-select,md-outlined-button,md-filled-tonal-button')?.focus?.({preventScroll: true});
    });
    const node = row(label, description, el('div', {class: 'setting-quick-add'}, [openButton, toggle]));
    node.id = `${id}-row`; node.append(form);
    return node;
  }
  const voiceFill = () => ['narration-voice', 'narration-voice-yue'].map(id => quickAdd.build(id)?.element).filter(Boolean);
  function voiceRow() {
    return inlineRow({id: 'settings-voices', label: L('Voices'), description: L('English and Cantonese narration voices. Chosen in Personalization, Language and voice.'), open: () => openView('personalization'), fill: voiceFill});
  }
  // Split storage: the page's own add actions are called on its panel, so a new entry is ready there and nothing is saved yet.
  function addSplitLocation(method, note) {
    openView('split-storage');
    let tries = 0;
    const attempt = () => { const panel = doc.querySelector('mfe-split-storage-panel'); if (panel && typeof panel[method] === 'function') { panel[method](); note.textContent = L('A new entry is ready in Split storage. Nothing is saved until you save there.'); } else if (++tries < 20) (doc.defaultView || globalThis).setTimeout(attempt, 100); else note.textContent = L('Split storage did not open. Use the Open button.'); };
    attempt();
  }
  function storageLocationsRow() {
    return inlineRow({id: 'settings-locations', label: L('Storage locations'), description: L('Folders, registries and Cheap LFS places that hold encrypted parts. Managed in Split storage.'), open: () => openView('split-storage'), fill: () => {
      const note = el('p', {class: 'quick-add-status', role: 'status', 'aria-live': 'polite'});
      const make = (method, text) => { const b = withIcon(el('md-outlined-button', {type: 'button', id: `settings-locations-${method}`}, [el('span', {text: L(text)})]), method === 'addFolder' ? 'folder' : 'cloud'); b.addEventListener('click', () => addSplitLocation(method, note)); return b; };
      return [make('addFolder', 'Add a folder'), make('addRegistry', 'Add a registry'), make('addCheapLfs', 'Add Cheap LFS'), note];
    }});
  }
  // Data folders: choose a folder with the native picker and apply it through the same service as the Folders category.
  function dataFoldersRow() {
    return inlineRow({id: 'settings-datafolders', label: L('Data folders'), description: L('Profile folder and save folder.'), open: () => select('folders'), fill: () => {
      const note = el('p', {class: 'quick-add-status', role: 'status', 'aria-live': 'polite'});
      const which = el('md-outlined-select', {'aria-label': L('Which folder'), id: 'settings-datafolders-which'});
      for (const [value, text] of [['save', 'Save folder'], ['profile', 'Profile folder']]) { const option = el('md-select-option', {value}, [el('div', {slot: 'headline', text: L(text)})]); option.selected = value === 'save'; which.append(option); }
      let picked = null;
      const apply = withIcon(el('md-filled-tonal-button', {type: 'button', id: 'settings-datafolders-apply', disabled: ''}, [el('span', {text: L('Apply')})]), 'check'); apply.disabled = true;
      const choose = withIcon(el('md-outlined-button', {type: 'button', id: 'settings-datafolders-choose'}, [el('span', {text: L('Choose folder…')})]), 'folder');
      choose.addEventListener('click', async () => {
        try {
          const result = await foldersService.dataFoldersChoose(which.value || 'save');
          if (!result?.picked) { note.textContent = ''; return; }
          if (!result.validation?.ok) { picked = null; apply.disabled = true; note.textContent = result.validation?.message || L('That folder cannot be used.'); return; }
          picked = result.validation.path; apply.disabled = false; note.textContent = `${L('The new folder')}: ${picked}`;
        } catch { note.textContent = L('The folder could not be changed.'); }
      });
      apply.addEventListener('click', async () => {
        if (!picked) return;
        try { const result = await foldersService.dataFoldersSet(which.value || 'save', picked, 'move'); note.textContent = result?.ok ? (result.restartRequired ? L('Restart needed') : L('Applied.')) : (result?.message || L('That folder cannot be used.')); if (result?.ok) { picked = null; apply.disabled = true; void foldersHandle?.refresh(); } }
        catch { note.textContent = L('The folder could not be changed.'); }
      });
      return [which, choose, apply, note];
    }});
  }
  function renderQuickPanel() {
    if (!quickAdd) { quickPanel.replaceChildren(); return; }
    const title = el('h2', {text: L('Quick add')});
    quickPanel.replaceChildren(title, el('p', {class: 'setting-description', text: L('Fix a setting here without leaving the page. Each one saves exactly like its own row.')}), ...['narration-voice', 'narration-voice-yue', 'clean-mess-turned-off'].map(id => quickAdd.build(id)?.element).filter(Boolean));
  }
  quickButton.addEventListener('click', () => {
    const show = quickPanel.hidden; if (show) renderQuickPanel();
    quickPanel.hidden = !show; quickButton.setAttribute('aria-expanded', String(show));
    if (show) quickPanel.querySelector('md-outlined-select,md-outlined-text-field,md-switch')?.focus?.({preventScroll: true});
  });
  quickPanel.addEventListener('keydown', event => { if (event.key === 'Escape' && !quickPanel.hidden) { quickPanel.hidden = true; quickButton.setAttribute('aria-expanded', 'false'); quickButton.focus?.(); } });
  function renderBackup() {
    const signedIn = Boolean(status?.signedIn ?? status?.account);
    const account = status?.account || status?.username || '';
    const settings = status?.settings || null;
    const openStorage = el('md-outlined-button', {type: 'button', id: 'settings-open-backup'}, [el('span', {text: L('Open Docker Hub backup')})]);
    openStorage.addEventListener('click', () => openView('storage'));
    const backupNow = el('md-filled-button', {type: 'button', id: 'settings-backup-now'}, [el('span', {text: L('Back up all now')})]);
    backupNow.addEventListener('click', () => openView('storage'));
    const accountValue = el('span', {class: 'setting-value', text: signedIn && account ? account : L('Sign in on the Docker Hub backup page.')});
    const rows = [el('h2', {text: L('Backup')}), el('div', {class: 'settings-section-actions'}, [backupNow]),
      row(L('Docker Hub account'), '', el('div', {class: 'setting-inline'}, [accountValue, openStorage]))];
    if (!settings) {
      rows.push(row(L('Back up drives automatically'), L('Open the Docker Hub backup page to sign in and turn on automatic backup.'), disabledSwitch(L('Back up drives automatically'))));
    } else {
      const off = !settings.enabled;
      const autoDescription = L('New and existing drives back up to Docker Hub after changes. Turn off one drive on its row in Docker Hub backup.');
      rows.push(
        row(L('Back up drives automatically'), autoDescription, backupSwitch(L('Back up drives automatically'), autoDescription, 'enabled', settings.enabled && !status.noticeRequired, status.noticeRequired)),
        row(L('Back up after changes'), L('Waits until the drive is quiet, then uploads only what changed.'), backupSelect(L('Back up after changes'), L('Waits until the drive is quiet, then uploads only what changed.'), 'idleDelaySeconds', settings.idleDelaySeconds, IDLE.map(value => [value, seconds(value)]), off)),
        row(L('Also check every'), L('Catches anything missed, like changes made while offline.'), backupSelect(L('Also check every'), L('Catches anything missed, like changes made while offline.'), 'intervalMinutes', settings.intervalMinutes, INTERVALS.map(value => [value, minutes(value)]), off)),
        row(L('Back up when a drive locks'), L('Also runs when the app closes with changes waiting.'), backupSwitch(L('Back up when a drive locks'), L('Also runs when the app closes with changes waiting.'), 'onLock', settings.onLock, off)),
        backgroundRow(settings, signedIn),
        row(L('Repository layout'), L('Shared: up to 1,000 snapshots in total. One per drive: each drive gets its own repository.'), backupSelect(L('Repository layout'), L('Shared: up to 1,000 snapshots in total. One per drive: each drive gets its own repository.'), 'repositoryLayout', settings.repositoryLayout, [['shared', L('One shared repository')], ['per-drive', L('One repository per drive')]], off)),
        row(L('Default repository'), L('New drives back up here. It is created as public if it does not exist.'), el('div', {class: 'setting-inline'}, [el('code', {class: 'setting-value', text: account ? (settings.repositoryLayout === 'shared' ? `${account}/material-file-encryptor-storage` : `${account}/mfe-<drive>`) : '-'}), el('span', {class: 'chip', text: L('Public')})])),
        row(L('Keep snapshots for each drive'), L('Older ones are removed after each successful backup. Only that drive\'s own snapshots are touched.'), retentionFields(settings, false), 'retention-row'),
        row(L('When a backup fails'), '', el('span', {class: 'setting-value', text: L('Retries by itself: 1, 5, 15 minutes, then every hour. Resumes when the connection returns.')}))
      );
    }
    rows.push(el('p', {class: 'setting-description', role: 'status', 'aria-live': 'polite', id: 'settings-backup-message', text: backgroundError ? '' : backupMessage}));
    backup.replaceChildren(...rows);
  }
  function renderUpdates() {
    const open = el('md-filled-button', {type: 'button', id: 'settings-open-updates'}, [el('span', {text: L('Check for updates')})]);
    open.addEventListener('click', () => openView('updates'));
    updates.replaceChildren(
      el('h2', {text: L('Updates')}),
      embedUpdates ? updatesHost : row(L('Check for updates'), L('See the installed version, check for a new one and choose when it installs.'), open),
      row(L('Signature'), L('This app is not code-signed, so Windows may ask before the first launch of an update.'), el('span', {class: 'setting-value muted', text: L('Unsigned')}))
    );
  }
  function renderInlineRows() {
    for (const node of view.querySelectorAll('[data-settings-inline]')) node.remove();
    const add = (host, node) => { if (!host || !node) return; node.dataset.settingsInline = ''; host.append(node); };
    add(sections[1], storageLocationsRow());
    if (foldersService) add(sections[1], dataFoldersRow());
    if (quickAdd) add(sections[2], voiceRow());
  }
  function renderNav() {
    nav.setAttribute('aria-label', L('Settings categories'));
    list.replaceChildren(...categories().map(category => {
      const button = el('md-text-button', {type: 'button', role: 'tab', class: 'settings-category', 'data-category': category.id, 'aria-selected': String(!searching && category.id === active)});
      button.classList.toggle('is-selected', !searching && category.id === active);
      button.append(el('span', {text: category.label}));
      withIcon(button, CATEGORY_ICONS[category.id] || 'settings');
      button.addEventListener('click', () => { if (category.view) openView(category.view); else select(category.id); });
      button.addEventListener('keydown', event => {
        const buttons = [...list.querySelectorAll('.settings-category')], index = buttons.indexOf(button);
        const narrow = doc.documentElement.hasAttribute('data-max839');
        const reversed = doc.defaultView?.getComputedStyle(list).direction === 'rtl';
        const step = (narrow ? {ArrowRight: reversed ? -1 : 1, ArrowLeft: reversed ? 1 : -1} : {ArrowDown: 1, ArrowUp: -1})[event.key];
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : step ? (index + step + buttons.length) % buttons.length : -1;
        if (next >= 0) { event.preventDefault(); buttons[next]?.focus(); }
      });
      return button;
    }));
  }
  function apply() {
    const all = [...sections, folders, backup, updates];
    for (const section of all) section.classList.toggle('settings-category-hidden', !searching && section.dataset.settingsCategory !== active);
    const current = categories().find(category => category.id === active);
    categoryTitle.textContent = searching ? L('Search results') : current?.label || '';
    if (searching) content.dataset.searching = ''; else delete content.dataset.searching;
    for (const button of list.querySelectorAll('.settings-category')) { const on = !searching && button.dataset.category === active; button.setAttribute('aria-selected', String(on)); button.classList.toggle('is-selected', on); }
  }
  // The backup status changes while the app runs (sign-in, the notice, every backup), so opening Backup reads it again.
  function refreshBackup() {
    if (saving) return;
    const request = ++revision;
    return Promise.resolve().then(getBackupStatus).then(value => {
      if (value && request === revision) { backgroundError = backupMessage = ''; status = value; renderBackup(); apply(); }
    }, () => {});
  }
  function select(id) { active = id; apply(); content.scrollTop = 0; if (id === 'backup') void refreshBackup(); if (id === 'folders') void foldersHandle?.refresh(); }
  search?.addEventListener('search-change', () => { searching = Boolean(search.query); apply(); });
  function render() {
    if (foldersService) { if (!foldersHandle) foldersHandle = mountDataFolders(folders, {service: foldersService, getLanguage}); else foldersHandle.setLanguage(); } else folders.hidden = true;
    renderBackup(); renderUpdates(); renderInlineRows(); renderNav(); apply();
    // Header and panel text follow a language switch too, not only the rows.
    const quickLabel = [...(quickButton.children || [])].find(node => node.localName === 'span' && !node.getAttribute?.('slot'));
    if (quickLabel) quickLabel.textContent = L('Quick add');
    quickPanel.setAttribute('aria-label', L('Quick add'));
    if (!quickPanel.hidden) renderQuickPanel();
    // A select keeps showing the old language for its chosen option until told; its options are translated already.
    Promise.resolve().then(() => { for (const select of view.querySelectorAll?.('md-outlined-select') || []) { const option = select.selectedOptions?.[0]; if (option) select.displayText = option.displayText ?? option.textContent; } });
  }
  const updateOrientation = () => list.setAttribute('aria-orientation', doc.documentElement.hasAttribute('data-max839') ? 'horizontal' : 'vertical');
  const Observer = doc.defaultView?.MutationObserver, observer = Observer ? new Observer(updateOrientation) : null;
  observer?.observe(doc.documentElement, {attributes:true, attributeFilter:['data-max839']});
  updateOrientation();
  render();
  void refreshBackup();
  return {setLanguage: render, select, updatesHost, destroy() {
    observer?.disconnect();
    tools.remove(); doc.dispatchEvent(new (doc.defaultView?.Event || Event)('mfe:header-action'));
    layout.remove();
  }};
}
