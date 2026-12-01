// Action sound effects for the extension: one shared, non-blocking playback path.
//
// Sound is supplementary. Every action keeps its visible result and its spoken-by-assistive-technology
// message whether or not a cue plays, and a playback problem never changes the result of the action:
// play() never throws, never waits, and only reports what it did. Cues are synthesised in the browser
// with the Web Audio API, so there is no audio file to ship. Nothing here changes host audio settings.
//
// Controls (all local to this browser, stored under one key and read at every cue, so a change is
// immediate): a master switch, a volume (0 is muted), and optional quiet hours that may wrap midnight.

export const soundKey = 'mfe-extension-sound-v1';
export const soundDefaults = Object.freeze({ version: 1, enabled: true, volume: 60, quietEnabled: false, quietStart: 22, quietEnd: 7 });
const KEYS = 'enabled,quietEnabled,quietEnd,quietStart,version,volume';
const hour = value => Number.isInteger(value) && value >= 0 && value <= 23;

export function validateSound(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).sort().join(',') !== KEYS
    || value.version !== 1 || typeof value.enabled !== 'boolean' || typeof value.quietEnabled !== 'boolean'
    || !Number.isInteger(value.volume) || value.volume < 0 || value.volume > 100 || !hour(value.quietStart) || !hour(value.quietEnd)) {
    throw new Error('Invalid sound settings.');
  }
  return { ...value };
}

/** Reads the saved settings; anything missing or malformed falls back to the defaults. */
export function readSound(storage) {
  try {
    const raw = storage?.getItem(soundKey);
    if (raw === null || raw === undefined) return { value: { ...soundDefaults }, state: 'default' };
    if (raw.length > 512) throw new Error('too large');
    return { value: validateSound(JSON.parse(raw)), state: 'saved' };
  } catch { return { value: { ...soundDefaults }, state: 'unavailable' }; }
}

/** Saves a change on top of the current settings. A write failure still returns the applied value. */
export function applySound(storage, current, change) {
  const value = validateSound({ ...current, ...change });
  try { storage.setItem(soundKey, JSON.stringify(value)); return { value, state: 'saved' }; } catch { return { value, state: 'write-failed' }; }
}

/** True while the clock is inside the quiet hours. Start equal to end means no quiet window at all. */
export function inQuietHours(settings, date) {
  if (!settings.quietEnabled || settings.quietStart === settings.quietEnd) return false;
  const now = date.getHours();
  return settings.quietStart < settings.quietEnd ? now >= settings.quietStart && now < settings.quietEnd : now >= settings.quietStart || now < settings.quietEnd;
}

// Each cue is a short run of tones: frequency in hertz, start and length in seconds. The palette is small and
// restrained on purpose: a rising pair for success, a falling pair for a refusal, one soft tick for a saved
// setting and one gentle note for information.
export const CUES = Object.freeze({
  success: Object.freeze([{ f: 659.25, at: 0, len: 0.11 }, { f: 880, at: 0.1, len: 0.16 }]),
  refused: Object.freeze([{ f: 392, at: 0, len: 0.12 }, { f: 293.66, at: 0.11, len: 0.18 }]),
  saved: Object.freeze([{ f: 784, at: 0, len: 0.08 }]),
  notice: Object.freeze([{ f: 587.33, at: 0, len: 0.14 }]),
});
export const CUE_NAMES = Object.freeze(Object.keys(CUES));
const cueLength = cue => Math.max(...CUES[cue].map(tone => tone.at + tone.len));

/**
 * The one playback service.
 *   storage        where the settings live (read at every cue so a change applies at once)
 *   createContext  returns an AudioContext-like object, or throws when audio is unavailable
 *   now            the current Date, for quiet hours
 *   clock          milliseconds, for the overlap guard
 * play(cue) returns one word: played, off, muted, quiet, overlap, unknown or unavailable. It never throws.
 */
export function createSoundService({ storage, createContext, now = () => new Date(), clock = () => Date.now() }) {
  let context = null;
  let busyUntil = 0;
  const play = cue => {
    try {
      if (!Object.hasOwn(CUES, cue)) return 'unknown';
      const settings = readSound(storage).value;
      if (!settings.enabled) return 'off';
      if (settings.volume === 0) return 'muted';
      if (inQuietHours(settings, now())) return 'quiet';
      const start = clock();
      if (start < busyUntil) return 'overlap';
      context ||= createContext();
      try { const resumed = context.resume?.(); resumed?.catch?.(() => {}); } catch { /* a suspended context is retried on the next cue */ }
      const peak = 0.14 * settings.volume / 100;
      const origin = context.currentTime;
      for (const tone of CUES[cue]) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.value = tone.f;
        gain.gain.setValueAtTime(0.0001, origin + tone.at);
        gain.gain.linearRampToValueAtTime(peak, origin + tone.at + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, origin + tone.at + tone.len);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(origin + tone.at);
        oscillator.stop(origin + tone.at + tone.len + 0.02);
      }
      busyUntil = start + cueLength(cue) * 1000 + 40;
      return 'played';
    } catch {
      context = null;
      return 'unavailable';
    }
  };
  return { play };
}

/** Builds the browser service. The context is created on the first cue, after a user action. */
export function browserSoundService(storage, root = globalThis) {
  return createSoundService({
    storage,
    createContext: () => { const Context = root.AudioContext || root.webkitAudioContext; if (!Context) throw new Error('No audio.'); return new Context(); },
  });
}
