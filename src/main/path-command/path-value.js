/**
 * Pure edits of a per-user PATH value. The value is treated as an opaque list of segments: every segment that is
 * not ours is kept byte for byte, in order, including empty segments, unexpanded variables and odd spacing.
 */
const SEPARATOR = ';';

/** Expands %NAME% references with the supplied environment so a stored entry can be compared with a real folder. */
export function expandVariables(value, env = {}) {
  const lookup = new Map(Object.entries(env).map(([key, item]) => [key.toLowerCase(), item]));
  return String(value).replace(/%([^%;]+)%/g, (whole, name) => (lookup.has(name.toLowerCase()) ? lookup.get(name.toLowerCase()) : whole));
}

/** The comparison form of one segment: expanded, trimmed, slashes folded, no trailing separator, lower case. */
export function comparable(segment, env) {
  return expandVariables(String(segment).trim().replace(/^"(.*)"$/, '$1'), env).replace(/\//g, '\\').replace(/\\+$/, '').toLowerCase();
}

export function splitPath(raw) { return raw === '' ? [] : String(raw).split(SEPARATOR); }

export function hasEntry(raw, entry, env) {
  const wanted = comparable(entry, env);
  return splitPath(raw).some(segment => segment.trim() !== '' && comparable(segment, env) === wanted);
}

/** Appends the entry once, at the end, leaving every existing segment untouched. Returns null when nothing changes. */
export function withEntry(raw, entry, env) {
  if (hasEntry(raw, entry, env)) return null;
  if (raw === '') return entry;
  return raw.endsWith(SEPARATOR) ? `${raw}${entry}` : `${raw}${SEPARATOR}${entry}`;
}

/** Removes only segments equal to the entry. Returns null when nothing changes. */
export function withoutEntry(raw, entry, env) {
  const wanted = comparable(entry, env);
  const segments = splitPath(raw);
  const kept = segments.filter(segment => segment.trim() === '' || comparable(segment, env) !== wanted);
  return kept.length === segments.length ? null : kept.join(SEPARATOR);
}
