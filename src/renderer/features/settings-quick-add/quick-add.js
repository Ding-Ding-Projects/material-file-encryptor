// A quick entry for a Settings pointer: the matching input with its Save action inline, so the person fixes the thing
// where they met the message. It writes through the shared writers, validates before saving, masks a secret and never
// echoes any value back, and confirms with a non-blocking notification.
import { POINTERS } from './pointers.js';
import { withIcon } from '../../icons.js';

export const REASONS = Object.freeze({
  'unknown-voice': 'That voice is not installed. Choose one from the list.',
  'invalid-enabled': 'The switch value was not valid, so nothing was saved.',
  'interval-too-short': 'The gap is too short, so nothing was saved.',
  'invalid-value': 'That value is not valid, so nothing was saved.',
  'save-failed': 'The setting could not be saved.',
});

export function createQuickAdd({ doc = globalThis.document, pointers = POINTERS, writers = {}, t = text => text, notify = () => {}, readCurrent = () => undefined, getOptions = () => [] } = {}) {
  const el = (tag, props = {}, children = []) => {
    const node = doc.createElement(tag);
    for (const [key, value] of Object.entries(props)) { if (key === 'text') node.textContent = value; else if (key === 'class') node.className = value; else node.setAttribute(key, value); }
    node.append(...children); return node;
  };
  const byId = id => pointers.find(pointer => pointer.id === id);

  /** Returns { element, save } for a pointer that carries a quick entry, or null when it is exempt or unknown. */
  function build(id) {
    const pointer = byId(id);
    if (!pointer || pointer.exempt || !pointer.kind || !pointer.settingKey) return null;
    const status = el('p', { role: 'status', 'aria-live': 'polite', class: 'quick-add-status' });
    const label = t(pointer.label || pointer.settingKey);
    const fieldId = `quick-add-${pointer.id}`;
    let control, read;
    if (pointer.kind === 'switch') { control = el('md-switch', { 'aria-label': label, id: fieldId }); control.selected = readCurrent(pointer.settingKey) === true; read = () => control.selected === true; }
    else if (pointer.kind === 'picker') {
      control = el('md-outlined-select', { 'aria-label': label, id: fieldId });
      const current = readCurrent(pointer.settingKey) ?? '';
      for (const [value, text] of [['', t('Choose automatically')], ...getOptions(pointer)]) { const option = el('md-select-option', { value }, [el('div', { slot: 'headline', text })]); option.selected = value === current; control.append(option); }
      read = () => control.value;
    } else { // text or secret
      control = el('md-outlined-text-field', { 'aria-label': label, id: fieldId, type: pointer.kind === 'secret' ? 'password' : 'text', autocomplete: 'off', spellcheck: 'false' });
      control.value = ''; read = () => control.value;
    }
    control.setAttribute('class', 'quick-add-control');
    const button = withIcon(el('md-filled-tonal-button', { type: 'button', id: `${fieldId}-save`, class: 'quick-add-control quick-add-save' }, [el('span', { text: t('Save') })]), 'save');
    function save() {
      let result;
      try { result = writers[pointer.settingKey]?.(read()) ?? { ok: false, reason: 'save-failed' }; } catch { result = { ok: false, reason: 'save-failed' }; }
      if (pointer.kind === 'secret') control.value = ''; // never kept, never echoed
      if (result.ok) { status.textContent = t('Saved.'); notify({ title: 'Saved.', message: pointer.label || pointer.settingKey, level: 'success' }); }
      else status.textContent = t(REASONS[result.reason] || REASONS['save-failed']);
      return result;
    }
    button.addEventListener('click', save);
    const element = el('div', { class: 'quick-add', role: 'group', 'aria-label': label }, [el('label', { for: fieldId, text: label }), control, button, status]);
    return { element, save, pointer };
  }

  /** Shows the quick entry in `host` until it is saved or dismissed with Escape. Returns false when exempt. */
  function open(id, host) {
    const built = build(id);
    if (!built || !host) return false;
    host.replaceChildren(built.element);
    const close = () => { host.replaceChildren(); host.removeEventListener?.('keydown', onKey); };
    const onKey = event => { if (event.key === 'Escape') close(); };
    host.addEventListener?.('keydown', onKey);
    return { close, ...built };
  }

  return { build, open, pointers };
}
