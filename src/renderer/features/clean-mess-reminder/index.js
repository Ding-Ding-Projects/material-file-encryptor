import { createCleanMessReminder, ACTIONS } from './reminder.js';
import { buildCleanMessSettings } from './settings.js';
export { CLEAN_MESS_COPY } from './copy.js';

/**
 * Starts the reminder and adds its Settings section before the settings layout collects its categories.
 * `host` is the Settings view, and `before` an optional section to insert ahead of.
 */
export function mountCleanMessReminder({ host, before = null, doc = host?.ownerDocument ?? globalThis.document, storage, notify, dismiss, translate = text => text, getQuiet, isBlocked, clock, setTimer, clearTimer } = {}) {
  const reminder = createCleanMessReminder({ storage, notify, dismiss, getQuiet, isBlocked, clock, setTimer, clearTimer });
  const settings = buildCleanMessSettings({ doc, reminder, t: translate, notify });
  if (host) host.insertBefore(settings.section, before);
  reminder.start();
  return { reminder, settings, refresh: settings.render, handleAction(id) {
    if (!reminder.isReminderAction(id)) return false;
    const result = reminder.act(id); settings.render();
    // The notification service translates at render time, so it is given the English source strings. Turning it off says so and offers the same switch right there, so the person can undo it without opening Settings.
    if (result.disabled) notify?.({ title: 'Clean-up reminder', message: 'The reminder was turned off. You can turn it on again in Settings.', level: 'info', narration: false, recovery: [{ id: ACTIONS.on, label: 'Turn on again' }] });
    return true;
  }, destroy() { reminder.stop(); settings.section.remove?.(); } };
}
