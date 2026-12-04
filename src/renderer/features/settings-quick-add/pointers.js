// Every message or switch in this application that points the person at Settings, written out by hand. A pointer either
// carries a quick entry that writes the very same stored value as its Settings row (`settingKey`, written through the
// shared writers), or it is exempt with a specific reason. A guard test compares this list with the writers and the rows, so
// a new pointer that is not listed here, or a quick entry that writes another key, turns the check red.
export const POINTERS = Object.freeze([
  { id: 'narration-voice', message: 'Open Settings, Personalization, then Language to select an installed voice.', kind: 'picker', settingKey: 'narrator.englishVoice', label: 'English voice', exempt: null },
  { id: 'narration-voice-yue', message: 'Open Settings, Personalization, then Language to select an installed voice.', kind: 'picker', settingKey: 'narrator.cantoneseVoice', label: 'Cantonese voice', exempt: null },
  { id: 'clean-mess-turned-off', message: 'The reminder was turned off. You can turn it on again in Settings.', kind: 'switch', settingKey: 'cleanMess.enabled', label: 'Remind me to clean the mess', exempt: null },
  { id: 'local-access-loading', message: 'Local access is still loading. Open Settings, then Local access, and retry the lock action.', kind: null, settingKey: null, exempt: 'It asks the person to wait and retry. There is no value to add; Local access has no setting to fill in here.' },
  { id: 'backup-sign-in', message: 'Sign in on the Docker Hub backup page.', kind: null, settingKey: null, exempt: 'Account credentials are entered only on the official sign-in page and are never pasted into this application, so there is no safe inline field.' },
  { id: 'backup-turn-on', message: 'Open the Docker Hub backup page to sign in and turn on automatic backup.', kind: null, settingKey: null, exempt: 'Automatic backup needs the account sign-in described above first, so the switch cannot be offered inline before that is done.' },
  { id: 'cloud-backup-not-set-up', message: 'Cloud backup is not set up for this drive.', kind: null, settingKey: null, exempt: 'Cloud backup needs the Docker Hub account sign-in on the official page first; the message links to the backup page where that sign-in happens, and no value can be typed inline.' },
  { id: 'docker-credential-store', message: 'Docker is not set up with a protected credential store. In Docker Desktop settings', kind: null, settingKey: null, exempt: 'It points at the settings of Docker Desktop, another application. This application cannot and must not write that setting.' },
  { id: 'drive-settings-explanation', message: 'Go to Settings for the options that apply to drives', kind: null, settingKey: null, exempt: 'Explanation text of the Drive settings navigation button, not a message asking for a value; the button itself opens the Settings rows.' },
  { id: 'onboarding-change-later', message: 'Both apply straight away, and you can change them later in Settings.', kind: null, settingKey: null, exempt: 'Informational. The language and theme choices are already on the same screen and apply at once.' },
]);

/** The Settings row that owns each stored key. A quick entry must write one of these keys and no other. */
export const SETTINGS_ROW_KEYS = Object.freeze({
  'narrator.englishVoice': 'Personalization, Language and voice, English voice',
  'narrator.cantoneseVoice': 'Personalization, Language and voice, Cantonese voice',
  'cleanMess.enabled': 'Settings, Clean-up reminder, Remind me to clean the mess',
});

/**
 * Every enable switch or source choice whose feature needs a value, written out by hand, with where that value's quick
 * entry sits. `beside` names the control placed next to the switch; it writes the same key as the Settings row.
 */
export const SWITCH_VALUE_PAIRS = Object.freeze([
  { id: 'schedule-source-endpoint', switchLabel: 'Source', needs: 'Endpoint', beside: 'Endpoint', settingKey: 'schedules[].source.url', note: 'The HTTPS API and Home Assistant sources need an endpoint; the Endpoint field is drawn directly under the Source choice in the same schedule form.' },
  { id: 'schedule-source-credential', switchLabel: 'Source', needs: 'Access token', beside: 'Home Assistant credential', settingKey: 'protected:schedule-credential', note: 'The access token is entered in the protected credential dialog opened from the same rule; it is stored in operating-system protected storage and never shown again.' },
]);
