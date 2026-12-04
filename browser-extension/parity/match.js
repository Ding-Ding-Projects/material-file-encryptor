// A bounded, synchronous text matcher for previews that must decide before anything runs (bulk close, palette scoring
// and menu filtering in tests). Plain text is the default. A regular expression is optional, limited to 512 characters
// and the d g i m s u v flags, and an invalid pattern refuses to match anything instead of guessing. Interactive filters
// still use the shared mfe-search element, whose regex runs in the bounded local worker.

export const QUERY_LIMIT = 512;

/** Compiles a query. Returns {ok:true, empty, test(text)} or {ok:false, reason}. */
export function compileMatcher({query = '', regex = false, flags = 'iu'} = {}) {
  const text = String(query ?? '');
  if (text.length > QUERY_LIMIT) return {ok: false, reason: 'too-long'};
  if (!text.trim()) return {ok: true, empty: true, test: () => true};
  if (!regex) {
    const needle = text.toLocaleLowerCase();
    return {ok: true, empty: false, test: value => String(value ?? '').toLocaleLowerCase().includes(needle)};
  }
  const cleanFlags = String(flags ?? '');
  if (!/^[dgimsuv]*$/.test(cleanFlags) || new Set(cleanFlags).size !== cleanFlags.length || (cleanFlags.includes('u') && cleanFlags.includes('v'))) return {ok: false, reason: 'invalid-flags'};
  let pattern;
  try { pattern = new RegExp(text, cleanFlags.replace('g', '')); } catch { return {ok: false, reason: 'invalid-pattern'}; }
  return {ok: true, empty: false, test: value => { pattern.lastIndex = 0; return pattern.test(String(value ?? '').slice(0, 4096)); }};
}

/** Filters rows of {text} by a query; an invalid query returns no rows and its reason. */
export function filterRows(rows, query) {
  const matcher = compileMatcher(query);
  if (!matcher.ok) return {rows: [], reason: matcher.reason};
  return {rows: rows.filter(row => matcher.test(row.text)), reason: null};
}
