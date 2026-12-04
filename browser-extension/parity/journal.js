// Append-only local history for the parity features (locks, appearance, tabs, accessibility, reminders). Entries hold
// configuration only and never a credential, a note body or a pasted value. The list is bounded to the newest 500.
export const journalKey = 'mfe-extension-parity-history-v1';
const SECRET_FIELDS = /^(pin|password|totp|secret|code|credential|token)$/i;

export function readJournal(storage) {
  try { const list = JSON.parse(storage?.getItem(journalKey) || '[]'); return Array.isArray(list) ? list.filter(row => row && typeof row.at === 'string' && typeof row.action === 'string') : []; } catch { return []; }
}

/** Appends one entry. Refuses any entry that carries a credential-like field, so a mistake cannot leak into history. */
export function appendJournal(storage, entry, now = new Date()) {
  if (!entry || typeof entry !== 'object' || typeof entry.action !== 'string') return false;
  if (Object.keys(entry).some(key => SECRET_FIELDS.test(key))) throw new Error('History entries never carry credentials.');
  const row = {at: now.toISOString(), ...JSON.parse(JSON.stringify(entry))};
  try { storage?.setItem(journalKey, JSON.stringify([row, ...readJournal(storage)].slice(0, 500))); return true; } catch { return false; }
}
