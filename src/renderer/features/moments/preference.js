// Whether dramatic moments play at all. Stored beside the other motion preferences, validated on every read, and
// defaulting to on. Turning it off leaves every plain result (notices, toasts, status text) exactly as it was.
export const MOMENTS_STORAGE_KEY = 'mfe.dramatic-moments.v1';

export function createMomentsPreference({storage = globalThis.localStorage} = {}) {
  const read = () => {
    try {
      const raw = storage?.getItem(MOMENTS_STORAGE_KEY);
      if (!raw || raw.length > 256) return true;
      const value = JSON.parse(raw);
      return value?.version === 1 && value.enabled === false ? false : true;
    } catch { return true; }
  };
  return {
    get: read,
    set(enabled) {
      if (typeof enabled !== 'boolean') throw new Error('Dramatic moments must be on or off.');
      try { storage?.setItem(MOMENTS_STORAGE_KEY, JSON.stringify({version: 1, enabled})); } catch { /* the choice still applies for this session */ }
      return enabled;
    }
  };
}
