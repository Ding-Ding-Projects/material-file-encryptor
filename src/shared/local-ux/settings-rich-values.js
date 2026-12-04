/**
 * Rich controls wherever a value is shown.
 *
 * A list row, card, search result, status line or history entry that shows a setting's value renders the real control
 * for it, wired to the SAME read, write and subscribe functions as the setting's own row. Two paths to one value
 * therefore share validation, persistence and history, and can never disagree: the rich control re-reads the store on
 * every change notification instead of keeping its own copy.
 *
 * Where the control genuinely cannot be operated in place, a plain readout is shown with a named reason from
 * READOUT_REASONS and an "Open the full control" button one step away.
 *
 * Long lists are virtualised (virtualWindow / mountRichList): only rows in view are built, arrow keys move between
 * rows, Enter steps into a row's control and Escape steps back out, so no row traps the keyboard.
 */
export const READOUT_REASONS = Object.freeze({
  'read-only': ['This surface may not change this value.', '呢度唔可以更改呢個數值。'],
  'no-space': ['The control needs more room than this row has.', '控制項需要嘅空間多過呢一行。'],
  'long-list': ['This list is too long for a live control in every row.', '清單太長，唔適合每行都放即時控制項。'],
  'platform': ['The platform does not allow a control here.', '平台唔容許喺呢度放控制項。']
});

export const RICH_VALUE_COPY = Object.freeze({
  'Open the full control': '開啟完整控制項',
  'Shown as text': '以文字顯示',
  'Saved.': '已儲存。',
  'That value is not valid, so nothing was saved.': '呢個值唔正確，所以冇儲存任何嘢。',
  'On': '開', 'Off': '關',
  ...Object.fromEntries(Object.values(READOUT_REASONS))
});

const KINDS = new Set(['boolean', 'enum', 'number', 'text', 'color']);

/** Which control a schema entry gets, or a readout with its reason. Pure; used by every surface and by the tests. */
export function richValuePlan(entry, {reason} = {}) {
  if (!entry || !KINDS.has(entry.type)) throw Error('A rich value needs a schema entry with a known type.');
  if (reason) { if (!Object.hasOwn(READOUT_REASONS, reason)) throw Error(`Unknown readout reason: ${reason}`); return {mode: 'readout', reason}; }
  if (entry.writable === false) return {mode: 'readout', reason: 'read-only'};
  const tag = {boolean: 'md-switch', enum: 'md-outlined-select', number: 'md-outlined-text-field', text: 'md-outlined-text-field', color: 'input'}[entry.type];
  return {mode: 'control', tag, type: entry.type};
}

/** Formats a value for a readout in the active language. */
export function richValueText(entry, value, t = text => text) {
  if (entry.type === 'boolean') return t(value ? 'On' : 'Off');
  if (entry.type === 'enum') { const choice = (entry.choices || []).find(([key]) => String(key) === String(value)); return choice ? t(choice[1]) : String(value ?? ''); }
  return String(value ?? '');
}

/**
 * Builds one rich value. `read(key)`, `write(key, value)` and `subscribe(listener)` are the originating surface's own
 * functions; write returns {ok:true} or {ok:false, reason}. Returns {element, refresh, destroy}.
 */
export function createRichValue(doc, {key, entry, label, read, write, subscribe, t = text => text, reason, openFull, notify = () => {}} = {}) {
  if (!doc || !key || typeof read !== 'function') throw Error('A rich value needs a document, a key and the reader.');
  const plan = richValuePlan(entry, {reason});
  const wrap = doc.createElement('span'); wrap.className = 'rich-value'; wrap.dataset.richKey = key; wrap.dataset.richMode = plan.mode;
  const status = doc.createElement('span'); status.className = 'rich-value-status'; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  let control = null, text = null;
  const name = `${t(label || key)}`;
  if (plan.mode === 'readout') {
    text = doc.createElement('span'); text.className = 'rich-value-text';
    const why = doc.createElement('span'); why.className = 'rich-value-reason'; why.textContent = t(READOUT_REASONS[plan.reason][0]);
    wrap.append(text, why);
    if (typeof openFull === 'function') {
      const open = doc.createElement('md-text-button'); open.setAttribute('type', 'button'); open.textContent = t('Open the full control');
      open.setAttribute('aria-label', `${t('Open the full control')}: ${name}`); open.addEventListener('click', () => openFull(key)); wrap.append(open);
    }
  } else {
    control = doc.createElement(plan.tag); control.setAttribute('aria-label', name);
    if (entry.type === 'color') control.setAttribute('type', 'color');
    if (entry.type === 'number') { control.setAttribute('type', 'number'); for (const bound of ['min', 'max', 'step']) if (entry[bound] !== undefined) control.setAttribute(bound, String(entry[bound])); }
    if (entry.type === 'enum') for (const [value, choiceLabel] of entry.choices || []) {
      const option = doc.createElement('md-select-option'); option.setAttribute('value', String(value));
      const headline = doc.createElement('div'); headline.setAttribute('slot', 'headline'); headline.textContent = t(choiceLabel); option.append(headline); control.append(option);
    }
    const valueOf = () => entry.type === 'boolean' ? control.selected === true : entry.type === 'number' ? Number(control.value) : String(control.value ?? '');
    control.addEventListener('change', () => {
      if (typeof write !== 'function') return;
      let result; const next = valueOf();
      try { result = write(key, next) ?? {ok: true}; } catch { result = {ok: false}; }
      if (result.ok) { status.textContent = ''; control.setCustomValidity?.(''); notify({level: 'success', title: t('Saved.'), message: name}); }
      else { status.textContent = t('That value is not valid, so nothing was saved.'); control.setCustomValidity?.(status.textContent); }
      refresh();
    });
    wrap.append(control);
  }
  wrap.append(status);
  function refresh() {
    const value = read(key);
    if (text) text.textContent = richValueText(entry, value, t);
    else if (entry.type === 'boolean') control.selected = value === true;
    else control.value = value === undefined || value === null ? '' : String(value);
    return value;
  }
  refresh();
  const off = typeof subscribe === 'function' ? subscribe(() => refresh()) : null;
  return {element: wrap, control, refresh, destroy() { if (typeof off === 'function') off(); wrap.remove?.(); }};
}

/** The rows a virtual list should build for one scroll position. */
export function virtualWindow({total, rowHeight, viewport, scrollTop = 0, overscan = 4} = {}) {
  if (!(rowHeight > 0) || !(viewport >= 0) || !(total >= 0)) throw Error('A virtual list needs a row height, a viewport and a total.');
  const first = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
  const last = Math.min(total, Math.ceil((scrollTop + viewport) / rowHeight) + overscan);
  return {start: first, end: last, offsetTop: first * rowHeight, offsetBottom: (total - last) * rowHeight};
}

/** Where focus goes for one key in a row list: next row index, 'enter', 'leave' or null. */
export function richListKey(key, index, count) {
  if (key === 'ArrowDown') return Math.min(count - 1, index + 1);
  if (key === 'ArrowUp') return Math.max(0, index - 1);
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  if (key === 'Enter' || key === 'F2') return 'enter';
  if (key === 'Escape') return 'leave';
  return null;
}

/**
 * A virtualised list of rich rows. `renderRow(item, index)` returns the row's element (which may contain rich values).
 * Rows use a roving tab stop: one row is in the tab order, arrows move it, Enter moves focus into the row's first
 * control and Escape moves it back to the row.
 */
export function mountRichList(doc, host, {items, rowHeight = 56, renderRow, label, overscan = 4} = {}) {
  if (!doc || !host || !Array.isArray(items) || typeof renderRow !== 'function') throw Error('A rich list needs a host, items and a row renderer.');
  const list = doc.createElement('div'); list.setAttribute('role', 'list'); if (label) list.setAttribute('aria-label', label); list.className = 'rich-list';
  const before = doc.createElement('div'), after = doc.createElement('div'), body = doc.createElement('div');
  list.append(before, body, after); host.append(list);
  let active = 0, built = new Map();
  function render() {
    const view = virtualWindow({total: items.length, rowHeight, viewport: host.clientHeight || rowHeight * 10, scrollTop: host.scrollTop || 0, overscan});
    before.style && (before.style.height = `${view.offsetTop}px`); after.style && (after.style.height = `${view.offsetBottom}px`);
    const next = new Map();
    for (let index = view.start; index < view.end; index++) {
      const row = built.get(index) || (() => { const node = renderRow(items[index], index); node.setAttribute('role', 'listitem'); node.dataset.richRow = String(index); return node; })();
      row.tabIndex = index === active ? 0 : -1; next.set(index, row);
    }
    built = next; body.replaceChildren(...built.values());
    return view;
  }
  const focusRow = index => { active = index; const view = render(); if (index < view.start || index >= view.end) host.scrollTop = index * rowHeight; render(); built.get(index)?.focus?.(); };
  list.addEventListener('keydown', event => {
    const row = event.target?.closest?.('[data-rich-row]'); if (!row) return;
    const index = Number(row.dataset.richRow), inside = event.target !== row, action = richListKey(event.key, index, items.length);
    if (action === null) return;
    if (inside && action !== 'leave') return; // inside a control its own keys win
    event.preventDefault?.();
    if (action === 'enter') row.querySelector?.('md-switch,md-outlined-select,md-outlined-text-field,input,select,button,md-text-button')?.focus?.();
    else if (action === 'leave') row.focus?.();
    else focusRow(action);
  });
  host.addEventListener?.('scroll', render);
  render();
  return {list, render, focusRow, get builtCount() { return built.size; }, destroy() { host.removeEventListener?.('scroll', render); list.remove?.(); }};
}
