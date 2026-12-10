// Imports and exports: Postman (v2.0/2.1 collections and environments), cURL, OpenAPI 3 / Swagger 2, HAR 1.2 and
// Insomnia v4. Every import says which fields it could not carry over instead of dropping them silently.
import {SCHEMA_21, normalizeCollection, rawUrl, urlObject, flatten} from './model.js';
import {mentioned} from './variables.js';

const id = () => globalThis.crypto.randomUUID();
const item = (name, request, extra = {}) => ({name, request, ...extra});
const newCollection = (name, items, variable = []) => normalizeCollection({info: {name, schema: SCHEMA_21, _postman_id: id()}, item: items, variable});

// ---- Postman ----
export function importPostman(json) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  if (data?.values && Array.isArray(data.values) && !data.item) return {kind: 'environment', environment: {name: String(data.name ?? 'Environment'), values: data.values.map(v => ({key: String(v.key), value: v.value == null ? '' : String(v.value), enabled: v.enabled !== false, ...(v.type === 'secret' ? {type: 'secret'} : {})}))}, dropped: []};
  const collection = normalizeCollection(data.collection ?? data);
  return {kind: 'collection', collection, dropped: []};
}
/** Postman environment export; secret values are left blank unless includeSecrets is set, and then only on request. */
export function exportEnvironment(env, {includeSecrets = false, secrets = new Set()} = {}) {
  return JSON.stringify({id: id(), name: env.name, values: env.values.map(v => ({key: v.key, value: !includeSecrets && (v.type === 'secret' || secrets.has(v.key)) ? '' : v.value, type: v.type === 'secret' || secrets.has(v.key) ? 'secret' : 'default', enabled: v.enabled !== false})), _postman_variable_scope: 'environment'}, null, 2);
}
/** Collection export. Collection variables marked secret are blanked unless asked otherwise. */
export function exportCollection(collection, {includeSecrets = false, secrets = new Set()} = {}) {
  const copy = structuredClone(collection);
  if (!includeSecrets) copy.variable = (copy.variable ?? []).map(v => v.type === 'secret' || secrets.has(v.key) ? {...v, value: ''} : v);
  return JSON.stringify(copy, null, 2);
}

// ---- cURL ----
/** Splits a shell command the way a POSIX shell would for quotes and backslash line continuations. */
export function shellWords(cmd) {
  const out = []; let cur = '', q = null, has = false;
  const s = String(cmd).replace(/\\\r?\n/g, ' ').replace(/\^\r?\n/g, ' ');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q === "'") { if (c === "'") q = null; else cur += c; continue; }
    if (q === '"') { if (c === '"') q = null; else if (c === '\\' && '"\\$`'.includes(s[i + 1])) cur += s[++i]; else cur += c; continue; }
    if (c === "'" || c === '"') { q = c; has = true; continue; }
    if (c === '$' && s[i + 1] === "'") { q = "'"; has = true; i++; continue; }
    if (/\s/.test(c)) { if (cur || has) out.push(cur); cur = ''; has = false; continue; }
    if (c === '\\') { cur += s[++i] ?? ''; continue; }
    cur += c;
  }
  if (q) throw new Error('The cURL command has an unclosed quote.');
  if (cur || has) out.push(cur);
  return out;
}

export function importCurl(command) {
  const words = shellWords(String(command).trim());
  if (!/^curl(\.exe)?$/i.test(words[0] ?? '')) throw new Error('That does not start with curl.');
  let method = null, url = null; const headers = [], data = [], form = [], dropped = []; let auth = null, urlencodedFlag = false, getFlag = false;
  for (let i = 1; i < words.length; i++) {
    const w = words[i], next = () => words[++i];
    if (w === '-X' || w === '--request') method = next().toUpperCase();
    else if (w === '-H' || w === '--header') { const h = next(); const c = h.indexOf(':'); if (c > 0) headers.push({key: h.slice(0, c).trim(), value: h.slice(c + 1).trim()}); }
    else if (['-d', '--data', '--data-raw', '--data-binary', '--data-ascii'].includes(w)) data.push(next());
    else if (w === '--data-urlencode') { data.push(next()); urlencodedFlag = true; }
    else if (w === '-F' || w === '--form') { const f = next(); const e = f.indexOf('='); form.push(f.slice(e + 1).startsWith('@') ? {key: f.slice(0, e), type: 'file', src: f.slice(e + 2)} : {key: f.slice(0, e), type: 'text', value: f.slice(e + 1)}); }
    else if (w === '-u' || w === '--user') { const [u, ...p] = next().split(':'); auth = {type: 'basic', basic: [{key: 'username', value: u}, {key: 'password', value: p.join(':')}]}; }
    else if (w === '--url') url = next();
    else if (w === '-G' || w === '--get') getFlag = true;
    else if (w === '-A' || w === '--user-agent') headers.push({key: 'User-Agent', value: next()});
    else if (w === '-b' || w === '--cookie') headers.push({key: 'Cookie', value: next()});
    else if (w === '-e' || w === '--referer') headers.push({key: 'Referer', value: next()});
    else if (['-L', '--location', '-s', '--silent', '-S', '--show-error', '-k', '--insecure', '-v', '--verbose', '-i', '--include', '--compressed', '-f', '--fail', '-g', '--globoff'].includes(w)) { if (['-k', '--insecure'].includes(w)) dropped.push('--insecure (certificate checks stay on)'); }
    else if (['-o', '--output', '--connect-timeout', '-m', '--max-time', '--retry', '-x', '--proxy', '--cert', '--key', '--cacert'].includes(w)) dropped.push(w + ' ' + next());
    else if (w.startsWith('-')) dropped.push(w);
    else if (!url) url = w;
  }
  if (!url) throw new Error('The cURL command has no URL.');
  let body;
  if (getFlag && data.length) { url += (url.includes('?') ? '&' : '?') + data.join('&'); data.length = 0; }
  if (form.length) body = {mode: 'formdata', formdata: form};
  else if (data.length) {
    const text = data.join('&');
    const type = headers.find(h => /^content-type$/i.test(h.key))?.value ?? '';
    if (/json/i.test(type) || (!type && /^\s*[[{]/.test(text))) body = {mode: 'raw', raw: text, options: {raw: {language: 'json'}}};
    else if (!type || /x-www-form-urlencoded/i.test(type) || urlencodedFlag) body = {mode: 'urlencoded', urlencoded: text.split('&').map(p => { const e = p.indexOf('='); return {key: decodeURIComponent(e < 0 ? p : p.slice(0, e)), value: e < 0 ? '' : decodeURIComponent(p.slice(e + 1).replace(/\+/g, ' '))}; })};
    else body = {mode: 'raw', raw: text};
  }
  const bearer = headers.find(h => /^authorization$/i.test(h.key) && /^Bearer\s/i.test(h.value));
  if (bearer && !auth) { auth = {type: 'bearer', bearer: [{key: 'token', value: bearer.value.replace(/^Bearer\s+/i, '')}]}; headers.splice(headers.indexOf(bearer), 1); }
  const request = {method: method ?? (data.length || form.length ? 'POST' : 'GET'), header: headers, url: urlObject(url), ...(body ? {body} : {}), ...(auth ? {auth} : {})};
  return {request, dropped};
}

const shq = s => "'" + String(s).replace(/'/g, `'\\''`) + "'";
/** One request as a cURL command. Values keep their {{variables}}; nothing is resolved, so no key is written out. */
export function exportCurl(request) {
  const parts = ['curl', '--request', request.method, '--url', shq(rawUrl(request.url))];
  for (const h of (request.header ?? []).filter(h => !h.disabled)) parts.push('--header', shq(h.key + ': ' + h.value));
  const auth = request.auth;
  const a = Object.fromEntries((auth?.[auth?.type] ?? []).map(x => [x.key, x.value]));
  if (auth?.type === 'bearer') parts.push('--header', shq('Authorization: Bearer ' + a.token));
  if (auth?.type === 'basic') parts.push('--user', shq(a.username + ':' + a.password));
  if (auth?.type === 'apikey' && a.in !== 'query') parts.push('--header', shq(a.key + ': ' + a.value));
  const b = request.body;
  if (b?.mode === 'raw') parts.push('--data-raw', shq(b.raw ?? ''));
  if (b?.mode === 'urlencoded') for (const p of (b.urlencoded ?? []).filter(p => !p.disabled)) parts.push('--data-urlencode', shq(p.key + '=' + (p.value ?? '')));
  if (b?.mode === 'formdata') for (const p of (b.formdata ?? []).filter(p => !p.disabled)) parts.push('--form', shq(p.key + '=' + (p.type === 'file' ? '@' + (Array.isArray(p.src) ? p.src[0] : p.src) : p.value ?? '')));
  if (b?.mode === 'graphql') parts.push('--header', shq('Content-Type: application/json'), '--data-raw', shq(JSON.stringify({query: b.graphql?.query ?? '', variables: b.graphql?.variables ? JSON.parse(b.graphql.variables) : undefined})));
  return parts.map((p, i) => i && p.startsWith('--') ? '\\\n  ' + p : p).join(' ');
}

// ---- OpenAPI ----
function example(schema, root, depth = 0) {
  if (!schema || depth > 6) return null;
  if (schema.$ref) return example(refOf(root, schema.$ref), root, depth + 1);
  if (schema.example !== undefined) return schema.example;
  if (schema.default !== undefined) return schema.default;
  if (schema.enum) return schema.enum[0];
  if (schema.allOf) return Object.assign({}, ...schema.allOf.map(s => example(s, root, depth + 1) ?? {}));
  if (schema.oneOf || schema.anyOf) return example((schema.oneOf ?? schema.anyOf)[0], root, depth + 1);
  switch (schema.type) {
    case 'object': case undefined: return schema.properties ? Object.fromEntries(Object.entries(schema.properties).map(([k, v]) => [k, example(v, root, depth + 1)])) : {};
    case 'array': return [example(schema.items, root, depth + 1)];
    case 'integer': case 'number': return 0;
    case 'boolean': return true;
    default: return schema.format === 'date-time' ? '2026-01-01T00:00:00Z' : schema.format === 'uuid' ? '00000000-0000-0000-0000-000000000000' : 'string';
  }
}
function refOf(root, ref) { if (!ref.startsWith('#/')) return null; return ref.slice(2).split('/').reduce((o, k) => o?.[k.replace(/~1/g, '/').replace(/~0/g, '~')], root); }

export function importOpenApi(text) {
  let doc;
  try { doc = typeof text === 'string' ? JSON.parse(text) : text; } catch { throw new Error('Only JSON OpenAPI files can be read here. Convert YAML to JSON first.'); }
  const v3 = /^3\./.test(String(doc?.openapi ?? '')), v2 = String(doc?.swagger ?? '') === '2.0';
  if (!v3 && !v2) throw new Error('That is not an OpenAPI 3 or Swagger 2 document.');
  const dropped = [];
  const base = v3 ? (doc.servers?.[0]?.url ?? '') : (doc.schemes?.[0] ?? 'https') + '://' + (doc.host ?? 'localhost') + (doc.basePath ?? '');
  const folders = new Map();
  const securitySchemes = v3 ? doc.components?.securitySchemes ?? {} : doc.securityDefinitions ?? {};
  const authFor = security => {
    const name = Object.keys((security ?? doc.security ?? [])[0] ?? {})[0]; const s = securitySchemes[name];
    if (!s) return null;
    if ((s.type === 'http' && s.scheme === 'bearer') || s.type === 'oauth2' || s.type === 'openIdConnect') return {type: 'bearer', bearer: [{key: 'token', value: '{{bearerToken}}'}]};
    if ((s.type === 'http' && s.scheme === 'basic') || s.type === 'basic') return {type: 'basic', basic: [{key: 'username', value: '{{username}}'}, {key: 'password', value: '{{password}}'}]};
    if (s.type === 'apiKey') return {type: 'apikey', apikey: [{key: 'key', value: s.name}, {key: 'value', value: '{{apiKey}}'}, {key: 'in', value: s.in === 'query' ? 'query' : 'header'}]};
    dropped.push('Security scheme ' + name + ' (' + s.type + ')'); return null;
  };
  for (const [p, ops] of Object.entries(doc.paths ?? {})) {
    for (const [method, op] of Object.entries(ops)) {
      if (!['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'].includes(method)) continue;
      const params = [...(ops.parameters ?? []), ...(op.parameters ?? [])].map(x => x.$ref ? refOf(doc, x.$ref) : x).filter(Boolean);
      const query = params.filter(x => x.in === 'query').map(x => ({key: x.name, value: String(x.example ?? x.schema?.example ?? '<' + (x.schema?.type ?? x.type ?? 'string') + '>'), ...(x.required ? {} : {disabled: true}), description: x.description}));
      const header = params.filter(x => x.in === 'header').map(x => ({key: x.name, value: String(x.example ?? '<' + (x.schema?.type ?? 'string') + '>')}));
      const pathText = p.replace(/\{([^}]+)\}/g, ':$1');
      const enabledQuery = query.filter(q => !q.disabled);
      const url = urlObject('{{baseUrl}}' + pathText + (enabledQuery.length ? '?' + enabledQuery.map(q => q.key + '=' + q.value).join('&') : ''));
      url.query = query; url.variable = params.filter(x => x.in === 'path').map(x => ({key: x.name, value: String(x.example ?? x.schema?.example ?? '<' + (x.schema?.type ?? x.type ?? 'string') + '>')}));
      let body;
      const rb = v3 ? (op.requestBody?.$ref ? refOf(doc, op.requestBody.$ref) : op.requestBody) : null;
      const json = rb?.content?.['application/json'];
      if (json) body = {mode: 'raw', raw: JSON.stringify(json.example ?? example(json.schema, doc), null, 2), options: {raw: {language: 'json'}}};
      else if (rb?.content?.['application/x-www-form-urlencoded']) body = {mode: 'urlencoded', urlencoded: Object.keys(rb.content['application/x-www-form-urlencoded'].schema?.properties ?? {}).map(k => ({key: k, value: ''}))};
      else if (rb?.content?.['multipart/form-data']) body = {mode: 'formdata', formdata: Object.entries(rb.content['multipart/form-data'].schema?.properties ?? {}).map(([k, v]) => v.format === 'binary' ? {key: k, type: 'file', src: ''} : {key: k, type: 'text', value: ''})};
      else if (rb?.content) dropped.push(method.toUpperCase() + ' ' + p + ': body type ' + Object.keys(rb.content).join(', '));
      if (v2) { const b = params.find(x => x.in === 'body'); if (b) body = {mode: 'raw', raw: JSON.stringify(example(b.schema, doc), null, 2), options: {raw: {language: 'json'}}}; }
      if (json || v2) header.push({key: 'Content-Type', value: 'application/json'});
      header.push({key: 'Accept', value: 'application/json'});
      const auth = authFor(op.security);
      const req = item(op.summary || op.operationId || method.toUpperCase() + ' ' + p, {method: method.toUpperCase(), header, url, ...(body ? {body} : {}), ...(auth ? {auth} : {}), description: op.description});
      const tag = op.tags?.[0] ?? '';
      if (!folders.has(tag)) folders.set(tag, []);
      folders.get(tag).push(req);
    }
  }
  const items = [...folders].flatMap(([tag, reqs]) => tag ? [{name: tag, item: reqs}] : reqs);
  const used = new Set(items.flatMap(function walk(i) { return i.item ? i.item.flatMap(walk) : mentioned(JSON.stringify(i)); }));
  const variable = [{key: 'baseUrl', value: base}, ...['bearerToken', 'username', 'password', 'apiKey'].filter(k => used.has(k)).map(k => ({key: k, value: '', type: 'secret'}))];
  return {collection: newCollection(doc.info?.title ?? 'API', items, variable), dropped};
}

/** An OpenAPI 3.0 document describing the collection's requests. Examples come from saved bodies, never from secrets. */
export function exportOpenApi(collection) {
  const paths = {};
  for (const e of flatten(collection)) {
    const r = e.item.request;
    const raw = rawUrl(r.url).replace(/^\{\{[^}]+\}\}/, '').replace(/^[a-z]+:\/\/[^/]+/i, '');
    const [p] = raw.split('?');
    const pathKey = ('/' + p.replace(/^\//, '')).replace(/:([A-Za-z_][\w-]*)/g, '{$1}').replace(/\{\{([^}]+)\}\}/g, '{$1}');
    const op = {summary: e.name, ...(e.folders.length ? {tags: [e.folders[0]]} : {}), parameters: [...(urlObject(rawUrl(r.url)).query ?? []).map(q => ({name: q.key, in: 'query', schema: {type: 'string'}})), ...[...pathKey.matchAll(/\{([^}]+)\}/g)].map(m => ({name: m[1], in: 'path', required: true, schema: {type: 'string'}}))], responses: {default: {description: 'Response'}}};
    if (r.body?.mode === 'raw' && r.body.options?.raw?.language === 'json') { let ex; try { ex = JSON.parse(r.body.raw); } catch { ex = r.body.raw; } op.requestBody = {content: {'application/json': {example: ex}}}; }
    (paths[pathKey] ??= {})[r.method.toLowerCase()] = op;
  }
  const base = (collection.variable ?? []).find(v => /base_?url/i.test(v.key))?.value ?? 'http://localhost';
  return JSON.stringify({openapi: '3.0.3', info: {title: collection.info.name, version: '1.0.0'}, servers: [{url: base}], paths}, null, 2);
}

// ---- HAR ----
export function importHar(text) {
  let har; try { har = typeof text === 'string' ? JSON.parse(text) : text; } catch { throw new Error('That HAR file is not valid JSON.'); }
  const entries = har?.log?.entries;
  if (!Array.isArray(entries)) throw new Error('That is not a HAR file: it has no log.entries.');
  const dropped = [];
  const items = entries.map((e, i) => {
    const r = e.request ?? {};
    const header = (r.headers ?? []).filter(h => !/^(:|host$|content-length$|connection$)/i.test(h.name)).map(h => ({key: h.name, value: h.value}));
    let body;
    if (r.postData) {
      if (r.postData.params?.length) body = /multipart/i.test(r.postData.mimeType ?? '') ? {mode: 'formdata', formdata: r.postData.params.map(p => p.fileName ? {key: p.name, type: 'file', src: ''} : {key: p.name, type: 'text', value: p.value ?? ''})} : {mode: 'urlencoded', urlencoded: r.postData.params.map(p => ({key: p.name, value: p.value ?? ''}))};
      else body = {mode: 'raw', raw: r.postData.text ?? '', ...(/json/i.test(r.postData.mimeType ?? '') ? {options: {raw: {language: 'json'}}} : {})};
    }
    if ((r.cookies ?? []).length && !header.some(h => /^cookie$/i.test(h.key))) dropped.push('Cookies on entry ' + (i + 1) + ' (kept out of the collection)');
    return item(r.method + ' ' + (() => { try { return new URL(r.url).pathname; } catch { return r.url; } })(), {method: r.method ?? 'GET', header, url: urlObject(r.url ?? ''), ...(body ? {body} : {})});
  });
  return {collection: newCollection(har.log.pages?.[0]?.title || 'HAR import', items), dropped};
}

/** HAR 1.2 from run results (requests as sent, responses as received). Secret header values are masked. */
export function exportHar(executions, {secrets = new Set(), creator = 'Material File Encryptor'} = {}) {
  const mask = h => /^(authorization|cookie|set-cookie|proxy-authorization|x-api-key)$/i.test(h.key) || secrets.has(h.key) ? '•••' : h.value;
  return JSON.stringify({log: {version: '1.2', creator: {name: creator, version: '1'}, entries: executions.filter(x => x.request).map(x => ({
    startedDateTime: new Date().toISOString(), time: x.response?.time ?? 0,
    request: {method: x.request.method, url: x.request.url, httpVersion: 'HTTP/1.1', headers: x.request.headers.map(h => ({name: h.key, value: mask(h)})), queryString: [...new URL(x.request.url).searchParams].map(([name, value]) => ({name, value})), cookies: [], headersSize: -1, bodySize: -1},
    response: x.response ? {status: x.response.code, statusText: x.response.status, httpVersion: 'HTTP/1.1', headers: x.response.headers.map(h => ({name: h.key, value: mask(h)})), cookies: [], content: {size: x.response.size, mimeType: x.response.headers.find(h => /^content-type$/i.test(h.key))?.value ?? '', text: x.response.text ?? ''}, redirectURL: '', headersSize: -1, bodySize: x.response.size} : {status: 0, statusText: '', httpVersion: '', headers: [], cookies: [], content: {size: 0, mimeType: ''}, redirectURL: '', headersSize: -1, bodySize: -1},
    cache: {}, timings: {send: 0, wait: x.response?.time ?? 0, receive: 0}}))}}, null, 2);
}

// ---- Insomnia ----
export function importInsomnia(text) {
  let doc; try { doc = typeof text === 'string' ? JSON.parse(text) : text; } catch { throw new Error('That Insomnia export is not valid JSON.'); }
  if (doc?._type !== 'export' || !Array.isArray(doc.resources)) throw new Error('That is not an Insomnia v4 export.');
  const dropped = [];
  const byParent = new Map();
  for (const r of doc.resources) { if (!byParent.has(r.parentId)) byParent.set(r.parentId, []); byParent.get(r.parentId).push(r); }
  const conv = s => String(s ?? '').replace(/\{\{\s*_\.([\w.-]+)\s*\}\}/g, '{{$1}}');
  const build = parentId => (byParent.get(parentId) ?? []).flatMap(r => {
    if (r._type === 'request_group') return [{name: r.name, item: build(r._id)}];
    if (r._type !== 'request') { if (!['workspace', 'environment', 'cookie_jar', 'api_spec'].includes(r._type)) dropped.push(r._type + ' ' + (r.name ?? '')); return []; }
    const a = r.authentication ?? {};
    const auth = a.type === 'bearer' ? {type: 'bearer', bearer: [{key: 'token', value: conv(a.token)}]} : a.type === 'basic' ? {type: 'basic', basic: [{key: 'username', value: conv(a.username)}, {key: 'password', value: conv(a.password)}]} : a.type ? (dropped.push(r.name + ': ' + a.type + ' authentication'), null) : null;
    const b = r.body ?? {};
    const body = b.text != null ? {mode: 'raw', raw: conv(b.text), ...(/json/.test(b.mimeType ?? '') ? {options: {raw: {language: 'json'}}} : {})} : b.params ? {mode: /multipart/.test(b.mimeType ?? '') ? 'formdata' : 'urlencoded', [/multipart/.test(b.mimeType ?? '') ? 'formdata' : 'urlencoded']: b.params.map(p => ({key: p.name, value: conv(p.value), ...(p.type === 'file' ? {type: 'file', src: p.fileName} : {})}))} : undefined;
    return [item(r.name, {method: r.method ?? 'GET', header: (r.headers ?? []).map(h => ({key: h.name, value: conv(h.value), ...(h.disabled ? {disabled: true} : {})})), url: urlObject(conv(r.url) + ((r.parameters ?? []).length ? (String(r.url).includes('?') ? '&' : '?') + r.parameters.filter(p => !p.disabled).map(p => p.name + '=' + conv(p.value)).join('&') : '')), ...(body ? {body} : {}), ...(auth ? {auth} : {})})];
  });
  const ws = doc.resources.find(r => r._type === 'workspace');
  const env = doc.resources.find(r => r._type === 'environment' && r.data && Object.keys(r.data).length);
  return {collection: newCollection(ws?.name ?? 'Insomnia import', build(ws?._id), Object.entries(env?.data ?? {}).map(([key, value]) => ({key, value: typeof value === 'string' ? value : JSON.stringify(value)}))), dropped};
}

/** Picks an importer from the text. */
export function importAny(text, name = '') {
  const t = String(text).trim();
  if (/^curl(\.exe)?\s/i.test(t)) { const r = importCurl(t); return {kind: 'collection', collection: newCollection('cURL import', [item(r.request.method + ' ' + rawUrl(r.request.url), r.request)]), dropped: r.dropped}; }
  let json; try { json = JSON.parse(t); } catch { throw new Error('Paste a cURL command, or choose a Postman, OpenAPI (JSON), HAR or Insomnia file.' + (/\.ya?ml$/i.test(name) ? ' YAML files need converting to JSON first.' : '')); }
  if (json?.log?.entries) return {kind: 'collection', ...importHar(json)};
  if (json?.openapi || json?.swagger) return {kind: 'collection', ...importOpenApi(json)};
  if (json?._type === 'export') return {kind: 'collection', ...importInsomnia(json)};
  return importPostman(json);
}
