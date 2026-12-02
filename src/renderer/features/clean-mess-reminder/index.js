import { createCleanMessReminder, ACTIONS } from './reminder.js';
import { buildCleanMessSettings } from './settings.js';
import { createCleanMessToast } from './toast.js';
export { CLEAN_MESS_COPY } from './copy.js';

/**
 * Starts the reminder and adds its Settings section before the settings layout collects its categories.
 * `host` is the Settings view, and `before` an optional section to insert ahead of.
 */
export function mountCleanMessReminder({ host, before = null, doc = host?.ownerDocument ?? globalThis.document, storage, notify, dismiss, translate = text => text, getQuiet, isBlocked, clock, setTimer, clearTimer } = {}) {
  // The reminder shows its own card when the page can hold one; otherwise it falls back to the notification service.
  const card = doc?.body && typeof doc.createElement === 'function' ? createCleanMessToast({ doc, translate, onAction: id => mounted.handleAction(id) }) : null;
  const reminder = createCleanMessReminder({ storage, notify: card ? input => card.show(input) : notify, dismiss: card ? id => card.hide(id) : dismiss, getQuiet, isBlocked, clock, setTimer, clearTimer });
  const settings = buildCleanMessSettings({ doc, reminder, t: translate, notify });
  if (host) host.insertBefore(settings.section, before);
  reminder.start();
  const mounted = { reminder, settings, refresh: settings.render, handleAction(id) {
    if (!reminder.isReminderAction(id)) return false;
    const result = reminder.act(id); settings.render();
    // The notification service translates at render time, so it is given the English source strings. Turning it off says so and offers the same switch right there, so the person can undo it without opening Settings.
    if (result.disabled) notify?.({ title: 'Clean-up reminder', message: 'The reminder was turned off. You can turn it on again in Settings.', level: 'info', narration: false, recovery: [{ id: ACTIONS.on, label: 'Turn on again' }] });
    return true;
  }, destroy() { card?.hide(); reminder.stop(); settings.section.remove?.(); } };
  return mounted;
}
