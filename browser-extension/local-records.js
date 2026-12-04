// Small local records kept beside the preference record: the imported logo and
// the attention modes. Each record is bounded and validated on every read.

export const logoKey = 'mfe-extension-logo-v1';
export const attentionKey = 'mfe-extension-attention-v1';
export const LOGO_TYPES = Object.freeze(['image/png', 'image/jpeg', 'image/webp']);
export const LOGO_MAX_BYTES = 65536;
// The five ADHD modes, each independent and off by default: Focus, Low stimulation, Time awareness, One thing at a time
// and Momentum. Records written by the earlier three-switch version are read once and carried over (see readAttention).
export const ATTENTION_MODES = Object.freeze(['focus', 'lowStimulation', 'timeAwareness', 'oneThing', 'momentum']);
export const attentionDefaults = Object.freeze({focus: false, lowStimulation: false, timeAwareness: false, oneThing: false, momentum: false});

/** Checks a chosen logo file before it is read: type and size only, nothing is decoded yet. */
export function checkLogoFile(file) {
  if (!file) return 'Choose an image file.';
  if (!LOGO_TYPES.includes(file.type)) return 'Use a PNG, JPEG or WebP image.';
  if (file.size > LOGO_MAX_BYTES) return 'Use an image of 64 KB or less.';
  return '';
}

const validLogo = value => typeof value === 'string' && value.length <= Math.ceil(LOGO_MAX_BYTES * 4 / 3) + 64 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(value);

export function readLogo(storage) { try { const value = storage?.getItem(logoKey); return validLogo(value) ? value : ''; } catch { return ''; } }
export function saveLogo(storage, value) { if (!validLogo(value)) return false; try { storage?.setItem(logoKey, value); return true; } catch { return false; } }
export function clearLogo(storage) { try { storage?.removeItem(logoKey); return true; } catch { return false; } }

const ATTENTION_KEYS = [...ATTENTION_MODES].sort().join(',');
export function readAttention(storage) {
  try {
    const value = JSON.parse(storage?.getItem(attentionKey) || 'null');
    if (value && typeof value === 'object' && !Array.isArray(value) && Object.values(value).every(item => typeof item === 'boolean')) {
      const keys = Object.keys(value).sort().join(',');
      if (keys === ATTENTION_KEYS) return {...value};
      // Earlier record: Focus stays Focus, Reduced stimulus becomes Low stimulation. Guided attention has no successor
      // and is dropped rather than guessed into a mode the person never chose.
      if (keys === 'focus,guided,reducedStimulus') return {...attentionDefaults, focus: value.focus, lowStimulation: value.reducedStimulus};
    }
  } catch {}
  return {...attentionDefaults};
}
export function saveAttention(storage, value) { const next = {...attentionDefaults, ...value}; for (const key of Object.keys(next)) if (typeof next[key] !== 'boolean' || !Object.hasOwn(attentionDefaults, key)) return null; try { storage?.setItem(attentionKey, JSON.stringify(next)); } catch {} return next; }
