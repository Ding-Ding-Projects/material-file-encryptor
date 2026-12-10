// Collections are stored in Postman Collection v2.1 shape, so an import is not a lossy translation and an export opens in
// Postman unchanged. Normalising refuses unknown shapes instead of guessing.
export const SCHEMA_21 = 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json';
export const METHODS = Object.freeze(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS', 'TRACE', 'CONNECT', 'PURGE', 'LINK', 'UNLINK', 'LOCK', 'UNLOCK', 'PROPFIND', 'VIEW', 'COPY']);
export const AUTH_TYPES = Object.freeze(['noauth', 'inherit', 'basic', 'bearer', 'apikey', 'digest', 'oauth1', 'oauth2', 'awsv4', 'hawk', 'ntlm', 'akamai', 'edgegrid', 'jwt', 'asap']);
export const BODY_MODES = Object.freeze(['none', 'raw', 'urlencoded', 'formdata', 'file', 'graphql']);

const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Postman's URL object or a raw string, as one raw string with query parameters. */
export function rawUrl(url) {
  if (typeof url === 'string') return url;
  if (!plain(url)) return '';
  if (typeof url.raw === 'string' && url.raw) return url.raw;
  const host = Array.isArray(url.host) ? url.host.join('.') : url.host ?? '';
  const pathPart = Array.isArray(url.path) ? url.path.join('/') : url.path ?? '';
  const query = (url.query ?? []).filter(q => !q.disabled).map(q => q.key + (q.value == null ? '' : '=' + q.value)).join('&');
  return (url.protocol ? url.protocol + '://' : '') + host + (url.port ? ':' + url.port : '') + (pathPart ? '/' + pathPart : '') + (query ? '?' + query : '');
}

/** Splits a raw URL into Postman's URL object, keeping {{variables}} intact. */
export function urlObject(raw) {
  const text = String(raw ?? '');
  const [beforeHash, hash] = text.split('#', 2);
  const qi = beforeHash.indexOf('?');
  const base = qi < 0 ? beforeHash : beforeHash.slice(0, qi), qs = qi < 0 ? '' : beforeHash.slice(qi + 1);
  const m = /^([a-z][a-z0-9+.-]*):\/\/([^/]*)(\/.*)?$/i.exec(base);
  const out = {raw: text};
  let hostPort = base, pathPart = '';
  if (m) { out.protocol = m[1]; hostPort = m[2]; pathPart = (m[3] ?? '').slice(1); }
  else { const slash = base.indexOf('/'); if (slash >= 0) { hostPort = base.slice(0, slash); pathPart = base.slice(slash + 1); } }
  const pm = /^(.*?)(?::(\d+|\{\{[^}]+\}\}))?$/.exec(hostPort);
  out.host = pm[1] ? pm[1].split('.') : [];
  if (pm[2]) out.port = pm[2];
  out.path = pathPart ? pathPart.split('/') : [];
  if (qs) out.query = qs.split('&').filter(Boolean).map(pair => { const i = pair.indexOf('='); return i < 0 ? {key: decodeQ(pair), value: null} : {key: decodeQ(pair.slice(0, i)), value: decodeQ(pair.slice(i + 1))}; });
  if (hash) out.hash = hash;
  return out;
}
const decodeQ = s => { try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch { return s; } };

function checkItems(items, depth, seen) {
  if (!Array.isArray(items)) throw new Error('A folder in the collection has no item list.');
  if (depth > 20) throw new Error('The collection nests folders more than 20 deep.');
  for (const item of items) {
    if (!plain(item)) throw new Error('A collection entry is not an object.');
    if (seen.count++ > 20000) throw new Error('The collection has more than 20,000 entries.');
    if (Array.isArray(item.item)) { checkItems(item.item, depth + 1, seen); continue; }
    const req = item.request;
    if (typeof req === 'string') { item.request = {method: 'GET', url: req}; continue; }
    if (!plain(req)) throw new Error('The request "' + (item.name ?? '?') + '" has no request.');
    const method = String(req.method ?? 'GET').toUpperCase();
    if (!/^[A-Z]{1,20}$/.test(method)) throw new Error('The request "' + (item.name ?? '?') + '" has an unusable method.');
    req.method = method;
    if (req.auth && !AUTH_TYPES.includes(req.auth.type)) throw new Error('The request "' + (item.name ?? '?') + '" uses an authorization type this app does not know: ' + req.auth.type + '.');
    if (req.body && req.body.mode && !BODY_MODES.includes(req.body.mode)) throw new Error('The request "' + (item.name ?? '?') + '" has an unknown body mode: ' + req.body.mode + '.');
  }
}

/** Accepts a Postman v2.0 or v2.1 collection object and returns a v2.1 copy. */
export function normalizeCollection(input) {
  if (!plain(input) || !plain(input.info)) throw new Error('That is not a Postman collection: it has no info block.');
  const schema = String(input.info.schema ?? '');
  if (schema && !/collection\/v2\.[01]\.0/.test(schema)) throw new Error('Only Postman collections in format v2.0 or v2.1 can be read. Export it from Postman as v2.1.');
  const copy = structuredClone(input);
  copy.info.schema = SCHEMA_21;
  copy.info.name = String(copy.info.name ?? 'Collection').slice(0, 200) || 'Collection';
  copy.item ??= [];
  checkItems(copy.item, 0, {count: 0});
  return copy;
}

/** Every request with its folder path, depth first, in the order Postman's runner uses. */
export function flatten(collection) {
  const out = [];
  const walk = (items, folders, auth, events) => {
    for (const item of items) {
      if (Array.isArray(item.item)) walk(item.item, [...folders, item.name ?? ''], item.auth ?? auth, [...events, ...(item.event ?? [])]);
      else out.push({id: item.id ?? item._postman_id ?? null, name: item.name ?? rawUrl(item.request.url), folders, item, inheritedAuth: auth, folderEvents: events});
    }
  };
  walk(collection.item ?? [], [], collection.auth ?? null, collection.event ?? []);
  return out;
}

/** The script text for a listen event ("prerequest" or "test") from a list of Postman events. */
export function scriptFor(events, listen) {
  return (events ?? []).filter(e => e?.listen === listen && e.script && !e.disabled).map(e => Array.isArray(e.script.exec) ? e.script.exec.join('\n') : String(e.script.exec ?? '')).join('\n');
}
