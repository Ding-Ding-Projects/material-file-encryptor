// The Settings section for the clean-up reminder: the switch, the gap, a reset, and the reason said in full. Every control
// writes through reminder.update(), the one writer that the quick entry also uses, so the two places never drift apart.
import { INTERVAL_OPTIONS } from './reminder.js';
import { REMINDER_REASON } from './copy.js';
import { withIcon } from '../../icons.js';

export function buildCleanMessSettings({ doc = globalThis.document, reminder, t = text => text, notify = () => {} } = {}) {
  const el = (tag, props = {}, children = []) => {
    const node = doc.createElement(tag);
    for (const [key, value] of Object.entries(props)) { if (key === 'text') node.textContent = value; else if (key === 'class') node.className = value; else node.setAttribute(key, value); }
    node.append(...children); return node;
  };
  const section = el('div', { class: 'settings-section', id: 'clean-mess-settings' });
  const message = el('p', { class: 'setting-description', role: 'status', 'aria-live': 'polite', id: 'clean-mess-message' });
  const row = (label, description, control) => el('div', { class: 'setting-row v2-setting-row' }, [
    el('div', { class: 'setting-copy' }, [el('span', { class: 'setting-label', text: label }), ...(description ? [el('span', { class: 'setting-description', text: description })] : [])]),
    el('div', { class: 'setting-control' }, [control])]);

  function render() {
    const state = reminder.state;
    const enabled = el('md-switch', { 'aria-label': t('Remind me to clean the mess'), id: 'clean-mess-enabled' });
    enabled.selected = state.enabled;
    enabled.addEventListener('change', () => { const result = reminder.update({ enabled: enabled.selected === true }); message.textContent = result.ok ? t('Saved.') : t('Choose 3, 6, 12 or 24 hours. A shorter gap is not allowed.'); });
    const interval = el('md-outlined-select', { 'aria-label': t('Remind at most once in this many hours'), id: 'clean-mess-interval' });
    for (const hours of INTERVAL_OPTIONS) {
      const option = el('md-select-option', { value: String(hours) }, [el('div', { slot: 'headline', text: t(`${hours} hours`) })]);
      option.selected = hours === state.intervalHours; interval.append(option);
    }
    interval.addEventListener('change', () => {
      const result = reminder.update({ intervalHours: Number(interval.value) });
      message.textContent = result.ok ? t('Saved.') : t('Choose 3, 6, 12 or 24 hours. A shorter gap is not allowed.');
      if (!result.ok) render();
    });
    const reset = withIcon(el('md-outlined-button', { type: 'button', id: 'clean-mess-reset' }, [el('span', { text: t('Reset reminder') })]), 'restore');
    reset.addEventListener('click', () => { reminder.reset(); render(); message.textContent = t('Clean-up reminder reset.'); notify({ title: 'Clean-up reminder', message: 'Clean-up reminder reset.', level: 'success' }); });
    section.replaceChildren(el('h2', { text: t('Clean-up reminder') }),
      // The reason is plain visible text, never a tooltip or a details control.
      row(t('Remind me to clean the mess'), t(REMINDER_REASON), enabled),
      row(t('Remind at most once in this many hours'), t('The shortest gap is 3 hours. Quiet hours, Low stimulation and Snooze skip a reminder instead of saving it up.'), interval),
      row(t('Reset reminder'), '', reset), message);
  }
  render();
  return { section, render };
}
