// Variables with Postman's precedence: the narrowest scope wins.
// local (set by a script for this run) > iteration data > environment > collection > global.
import {randomUUID, randomInt} from 'node:crypto';

export const SCOPES = Object.freeze(['local', 'data', 'environment', 'collection', 'global']);
const NAME = /\{\{\s*([^{}\s][^{}]*?)\s*\}\}/g;

/** Postman variable lists ([{key, value, enabled, type}]) as a Map, skipping disabled rows. */
export function toMap(list) {
  const map = new Map();
  for (const row of Array.isArray(list) ? list : []) if (row && typeof row.key === 'string' && row.enabled !== false && row.disabled !== true) map.set(row.key, row.value == null ? '' : String(row.value));
  return map;
}

/** Which variables are secret: marked `type: "secret"` in Postman, or named like a key, token or password. */
export function secretNames(...lists) {
  const out = new Set();
  for (const list of lists) for (const row of Array.isArray(list) ? list : []) if (row?.key && (row.type === 'secret' || /(token|secret|password|passwd|api[-_]?key|authorization|cookie|session)/i.test(row.key))) out.add(row.key);
  return out;
}

const DYNAMIC = {
  $guid: () => randomUUID(), $randomUUID: () => randomUUID(), $timestamp: () => String(Math.floor(Date.now() / 1000)),
  $isoTimestamp: () => new Date().toISOString(), $randomInt: () => String(randomInt(0, 1001)), $randomBoolean: () => String(randomInt(0, 2) === 1)
};

export function createScope({globals = [], collection = [], environment = [], data = {}} = {}) {
  const maps = {local: new Map(), data: new Map(Object.entries(data ?? {}).map(([k, v]) => [k, v == null ? '' : String(v)])), environment: toMap(environment), collection: toMap(collection), global: toMap(globals)};
  const get = name => { for (const scope of SCOPES) if (maps[scope].has(name)) return maps[scope].get(name); return undefined; };
  /** Replaces {{name}} up to 10 levels deep; unknown names stay as they are, so a missing variable is visible. */
  const resolve = (text, depth = 0) => {
    if (typeof text !== 'string' || depth > 10 || !text.includes('{{')) return text;
    const out = text.replace(NAME, (whole, name) => { if (Object.hasOwn(DYNAMIC, name)) return DYNAMIC[name](); const v = get(name); return v === undefined ? whole : v; });
    return out === text ? out : resolve(out, depth + 1);
  };
  const unresolved = text => [...String(text ?? '').matchAll(NAME)].map(m => m[1]).filter(n => !Object.hasOwn(DYNAMIC, n) && get(n) === undefined);
  return {maps, get, resolve, unresolved, set: (scope, key, value) => maps[scope].set(String(key), value == null ? '' : String(value)), unset: (scope, key) => maps[scope].delete(String(key))};
}

/** Variables mentioned anywhere in a value, for snippets and exports that keep them as names. */
export function mentioned(text) { return [...new Set([...String(text ?? '').matchAll(NAME)].map(m => m[1]))]; }
