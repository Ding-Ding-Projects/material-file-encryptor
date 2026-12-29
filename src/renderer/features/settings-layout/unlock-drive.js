import { vaultSessionChoices } from '../../vault-sessions.js';

export function startupDrives(state, t) {
  const sessions = (state?.sessions || []).filter(row => row.storageDir && row.sessionId);
  const choices = vaultSessionChoices({sessions}, t);
  const rows = choices.map(({id, label}) => ({
    id, text: id === 'main' ? label + ' · ' + t('Primary drive') : label
  }));
  const index = sessions.findIndex(row => row.sessionId === state?.sessionId);
  const selected = sessions[index];
  const letter = String(selected?.driveLetter || '').replace(/[:\\]+$/, '');
  const name = selected && [selected.driveName || t('Vault') + ' ' + (index + 1), letter && letter + ':'].filter(Boolean).join(' · ');
  const primary = selected?.sessionId === 'main';
  return {
    rows, name, primary,
    canEnable: primary && state.locked === false && selected.locked === false && !selected.recoveryRequired,
    saved: primary && Boolean(state.autoUnlock ?? state.preferences?.autoUnlock),
    // Keep the storage identity in memory only. It must never become part of a search or a label.
    identity: primary ? selected.storageDir : null
  };
}

export function mountUnlockDrivePicker(doc, t, select) {
  const get = id => doc.getElementById(id);
  const list = get('unlock-drive-list'), search = get('unlock-drive-search');
  let rows = [], active, selected, lastKey, revision = 0;

  function focusOption(option, scroll = true) {
    list.querySelector('[data-active]')?.removeAttribute('data-active');
    option?.setAttribute('data-active', '');
    active = option?.dataset.session;
    if (option) list.setAttribute('aria-activedescendant', option.id);
    else list.removeAttribute('aria-activedescendant');
    if (scroll) option?.scrollIntoView({block: 'nearest'});
  }

  function activate(option) {
    if (!option || list.hasAttribute('aria-busy') || list.getAttribute('aria-disabled') === 'true') return;
    focusOption(option);
    const id = option.dataset.session;
    if (id !== selected && rows.some(row => row.id === id)) select(id);
  }

  list.addEventListener('click', event => {
    list.focus({preventScroll: true});
    activate(event.target.closest('[role=option]'));
  });
  list.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const options = [...list.children];
    const index = options.findIndex(node => node.dataset.session === active);
    const next = {Home: 0, End: options.length - 1, ArrowDown: index + 1, ArrowUp: index - 1}[event.key];
    if (Number.isInteger(next)) focusOption(options[Math.max(0, Math.min(next, options.length - 1))]);
    else if (event.key === 'Enter' || event.key === ' ') activate(options[index]);
    else return;
    event.preventDefault();
    event.stopPropagation();
  });

  async function filter() {
    const request = ++revision;
    list.setAttribute('aria-busy', 'true');
    const result = search.query ? await search.filter(rows, {reportOutcome: true}) : {rows, outcome: 'ready'};
    if (request !== revision) return;
    list.removeAttribute('aria-busy');
    if (!result.rows) return;
    const options = result.rows.map(({id, text}, index) => {
      const option = doc.createElement('div');
      option.id = 'unlock-drive-option-' + index;
      option.dataset.session = id;
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', String(id === selected));
      option.textContent = text;
      return option;
    });
    list.replaceChildren(...options);
    const focused = doc.activeElement === list;
    focusOption((focused && options.find(node => node.dataset.session === active)) ||
      options.find(node => node.dataset.session === selected) || options[0], focused);
    list.hidden = !options.length;
    if (focused && !options.length) search.input?.focus();
    get('unlock-drive-empty').textContent = !rows.length ? t('Create or open a drive first.') :
      result.outcome === 'ready' && !options.length ? t('No matching drives.') : '';
  }
  search.addEventListener('search-change', filter);

  return function update(state, language, disabled) {
    const drive = startupDrives(state, t);
    const toggle = get('auto-unlock-setting'), forget = get('forget-credential');
    const label = drive.name ? t('Automatically unlock {drive}', {values: {drive: drive.name}}) : t('Automatic unlock');
    get('unlock-drive-target').textContent = label;
    toggle.setAttribute('aria-label', label);
    toggle.disabled = disabled || !drive.canEnable;
    toggle.checked = drive.saved;
    forget.disabled = disabled || !drive.saved;
    get('unlock-drive-reason').textContent = !drive.name ? '' :
      !drive.primary ? t('Only the primary drive supports automatic unlock.') :
      !drive.canEnable ? t('Unlock the primary drive to change this switch.') : '';
    list.setAttribute('aria-disabled', String(disabled));
    const searchLabel = t('Search drives');
    const key = JSON.stringify([drive.rows, state?.sessionId, searchLabel, language, search.generation]);
    if (key === lastKey) return;
    if (search.language !== language || search.getAttribute('label') !== searchLabel) {
      search.setAttribute('label', searchLabel);
      search.setLanguage?.(language);
    }
    selected = state?.sessionId;
    rows = drive.rows;
    lastKey = JSON.stringify([rows, selected, searchLabel, language, search.generation]);
    void filter();
  };
}
