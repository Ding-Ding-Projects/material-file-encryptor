// The shared writers. The Settings row and the quick entry both call the writer for their key, so both write the same
// stored value and cannot drift. A writer validates first and returns { ok } or { ok: false, reason } without ever
// echoing the value it was given.
export function createSettingWriters({ reminder, localSettings, listVoices = () => [] } = {}) {
  const narratorVoice = field => value => {
    const text = String(value ?? '');
    // Empty means "choose automatically", exactly like the row. Anything else must be an installed voice.
    if (text !== '' && !listVoices().some(voice => voice.voiceURI === text)) return { ok: false, reason: 'unknown-voice' };
    const current = localSettings.get();
    // The same patch shape the Personalization row writes.
    localSettings.update({ narrator: { ...current.narrator, [field]: text } }, 'narration voice changed');
    return { ok: true };
  };
  return Object.freeze({
    'narrator.englishVoice': narratorVoice('englishVoice'),
    'narrator.cantoneseVoice': narratorVoice('cantoneseVoice'),
    'cleanMess.enabled': value => (typeof value === 'boolean' ? reminder.update({ enabled: value }) : { ok: false, reason: 'invalid-enabled' }),
  });
}
