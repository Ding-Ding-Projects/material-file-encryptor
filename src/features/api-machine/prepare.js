// Turns a stored Postman request plus the variable scope into a concrete request: a resolved URL, headers and body, with
// authorization applied. Signing happens here so the same code serves the page, the runner and the command line.
import {createHash, createHmac, randomBytes} from 'node:crypto';
import {rawUrl, urlObject} from './model.js';

export const SUPPORTED_AUTH = Object.freeze(['noauth', 'inherit', 'basic', 'bearer', 'apikey', 'digest', 'oauth1', 'oauth2', 'awsv4', 'jwt']);
const kv = list => Object.fromEntries((Array.isArray(list) ? list : []).map(p => [p.key, p.value]));
const enc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());

/** The effective authorization: the request's own, or the nearest folder's or the collection's when it inherits. */
export function effectiveAuth(entry) {
  const own = entry.item.request.auth;
  if (own && own.type !== 'inherit') return own;
  return entry.inheritedAuth ?? {type: 'noauth'};
}

function header(headers, name, value) { const i = headers.findIndex(h => h.key.toLowerCase() === name.toLowerCase()); if (i >= 0) headers[i] = {key: headers[i].key, value}; else headers.push({key: name, value}); }

export function buildBody(body, resolve) {
  if (!body || body.disabled || !body.mode || body.mode === 'none') return {payload: null, contentType: null};
  switch (body.mode) {
    case 'raw': {
      const lang = body.options?.raw?.language;
      const type = {json: 'application/json', xml: 'application/xml', html: 'text/html', javascript: 'application/javascript'}[lang] ?? 'text/plain';
      return {payload: resolve(String(body.raw ?? '')), contentType: type};
    }
    case 'urlencoded': return {payload: (body.urlencoded ?? []).filter(p => !p.disabled).map(p => enc(resolve(p.key)) + '=' + enc(resolve(p.value ?? ''))).join('&'), contentType: 'application/x-www-form-urlencoded'};
    case 'graphql': {
      let variables = body.graphql?.variables ?? '';
      try { variables = variables ? JSON.parse(resolve(variables)) : undefined; } catch { throw new Error('The GraphQL variables are not valid JSON.'); }
      return {payload: JSON.stringify({query: resolve(body.graphql?.query ?? ''), ...(variables !== undefined ? {variables} : {})}), contentType: 'application/json'};
    }
    case 'formdata': return {form: (body.formdata ?? []).filter(p => !p.disabled).map(p => ({key: resolve(p.key), type: p.type === 'file' ? 'file' : 'text', value: p.type === 'file' ? (Array.isArray(p.src) ? p.src[0] : p.src) : resolve(p.value ?? ''), contentType: p.contentType})), contentType: null};
    case 'file': return {file: body.file?.src ?? null, contentType: 'application/octet-stream'};
    default: throw new Error('Unknown body mode ' + body.mode + '.');
  }
}

/** AWS Signature Version 4 for one request. */
export function signAwsV4({method, url, headers, payload, accessKey, secretKey, sessionToken, region, service, now = new Date()}) {
  const u = new URL(url);
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, ''), date = amzDate.slice(0, 8);
  const hash = v => createHash('sha256').update(v ?? '').digest('hex');
  const all = [...headers.filter(h => !/^authorization$/i.test(h.key)), {key: 'host', value: u.host}, {key: 'x-amz-date', value: amzDate}, ...(sessionToken ? [{key: 'x-amz-security-token', value: sessionToken}] : []), {key: 'x-amz-content-sha256', value: hash(payload)}];
  const canon = new Map(); for (const h of all) canon.set(h.key.toLowerCase(), String(h.value).trim().replace(/\s+/g, ' '));
  const names = [...canon.keys()].sort();
  const query = [...u.searchParams].map(([k, v]) => [enc(k), enc(v)]).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : 1).map(p => p.join('=')).join('&');
  const path = u.pathname.split('/').map(seg => enc(decodeURIComponent(seg))).join('/') || '/';
  const request = [method, path, query, names.map(n => n + ':' + canon.get(n)).join('\n') + '\n', names.join(';'), hash(payload)].join('\n');
  const scope = [date, region, service, 'aws4_request'].join('/');
  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, hash(request)].join('\n');
  let key = createHmac('sha256', 'AWS4' + secretKey).update(date).digest();
  for (const part of [region, service, 'aws4_request']) key = createHmac('sha256', key).update(part).digest();
  const signature = createHmac('sha256', key).update(toSign).digest('hex');
  return {headers: [...all.filter(h => h.key !== 'host'), {key: 'Authorization', value: 'AWS4-HMAC-SHA256 Credential=' + accessKey + '/' + scope + ', SignedHeaders=' + names.join(';') + ', Signature=' + signature}]};
}

/** OAuth 1.0a HMAC-SHA1 or HMAC-SHA256 header. */
export function signOAuth1({method, url, consumerKey, consumerSecret, token = '', tokenSecret = '', signatureMethod = 'HMAC-SHA1', nonce = randomBytes(12).toString('hex'), timestamp = String(Math.floor(Date.now() / 1000)), bodyParams = []}) {
  const u = new URL(url);
  const oauth = {oauth_consumer_key: consumerKey, oauth_nonce: nonce, oauth_signature_method: signatureMethod, oauth_timestamp: timestamp, oauth_version: '1.0', ...(token ? {oauth_token: token} : {})};
  const params = [...u.searchParams, ...bodyParams, ...Object.entries(oauth)].map(([k, v]) => [enc(k), enc(v)]).sort((a, b) => a[0] === b[0] ? (a[1] < b[1] ? -1 : 1) : a[0] < b[0] ? -1 : 1).map(p => p.join('=')).join('&');
  const base = [method.toUpperCase(), enc(u.origin + u.pathname), enc(params)].join('&');
  const algo = signatureMethod === 'HMAC-SHA256' ? 'sha256' : 'sha1';
  const signature = createHmac(algo, enc(consumerSecret) + '&' + enc(tokenSecret)).update(base).digest('base64');
  return 'OAuth ' + Object.entries({...oauth, oauth_signature: signature}).map(([k, v]) => k + '="' + enc(v) + '"').join(', ');
}

/** HS256/384/512 JWT, which is what Postman's JWT bearer type signs. */
export function signJwt({algorithm = 'HS256', secret, payload, header = {}}) {
  const bits = {HS256: 'sha256', HS384: 'sha384', HS512: 'sha512'}[algorithm];
  if (!bits) throw new Error('Only HS256, HS384 and HS512 JWTs can be signed here.');
  const b64 = v => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');
  const head = b64({alg: algorithm, typ: 'JWT', ...header}), body = b64(typeof payload === 'string' ? JSON.parse(payload) : payload);
  return head + '.' + body + '.' + createHmac(bits, secret).update(head + '.' + body).digest('base64url');
}

/** Digest access authentication answer to a WWW-Authenticate challenge (MD5 or SHA-256, qop auth). */
export function digestHeader({challenge, method, url, username, password, cnonce = randomBytes(8).toString('hex'), nc = '00000001'}) {
  const p = Object.fromEntries([...String(challenge).replace(/^Digest\s+/i, '').matchAll(/(\w+)=(?:"([^"]*)"|([^,\s]*))/g)].map(m => [m[1].toLowerCase(), m[2] ?? m[3]]));
  const algo = /sha-256/i.test(p.algorithm ?? '') ? 'sha256' : 'md5';
  const h = v => createHash(algo).update(v).digest('hex');
  const u = new URL(url), uri = u.pathname + u.search;
  const ha1 = h(username + ':' + p.realm + ':' + password), ha2 = h(method + ':' + uri);
  const qop = (p.qop ?? '').split(',').map(s => s.trim()).includes('auth') ? 'auth' : '';
  const response = qop ? h([ha1, p.nonce, nc, cnonce, qop, ha2].join(':')) : h([ha1, p.nonce, ha2].join(':'));
  return 'Digest ' + [['username', username], ['realm', p.realm], ['nonce', p.nonce], ['uri', uri], ['response', response], ...(p.algorithm ? [['algorithm', p.algorithm]] : []), ...(p.opaque ? [['opaque', p.opaque]] : [])].map(([k, v]) => k + '="' + v + '"').join(', ') + (qop ? ', qop=' + qop + ', nc=' + nc + ', cnonce="' + cnonce + '"' : '');
}

/** A concrete request. `digest` carries what send() needs to answer a challenge. */
export function prepareRequest(entry, scope, {now} = {}) {
  const req = entry.item.request;
  const resolve = v => scope.resolve(v);
  let url = rawUrl(req.url);
  // Postman path variables: /users/:id takes its value from url.variable.
  for (const v of (typeof req.url === 'object' && req.url?.variable) || []) if (v?.key) url = url.replace(new RegExp('/:' + v.key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=/|\\?|#|$)', 'g'), '/' + encodeURIComponent(resolve(String(v.value ?? ''))));
  url = resolve(url).trim();
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = 'http://' + url;
  try { new URL(url); } catch { throw new Error('The URL is not valid after filling in variables: ' + url); }
  const missing = scope.unresolved(rawUrl(req.url));
  const headers = (req.header ?? []).filter(h => !h.disabled && h.key).map(h => ({key: resolve(h.key), value: resolve(String(h.value ?? ''))}));
  const body = buildBody(req.body, resolve);
  if (body.contentType && !headers.some(h => /^content-type$/i.test(h.key))) headers.push({key: 'Content-Type', value: body.contentType});
  const auth = effectiveAuth(entry);
  const a = kv(auth[auth.type]);
  const val = k => resolve(String(a[k] ?? ''));
  let digest = null;
  switch (auth.type) {
    case 'noauth': case 'inherit': break;
    case 'basic': header(headers, 'Authorization', 'Basic ' + Buffer.from(val('username') + ':' + val('password')).toString('base64')); break;
    case 'bearer': header(headers, 'Authorization', 'Bearer ' + val('token')); break;
    case 'oauth2': header(headers, 'Authorization', (val('headerPrefix') || 'Bearer') + ' ' + val('accessToken')); break;
    case 'apikey': {
      const key = val('key'), value = val('value');
      if ((a.in ?? 'header') === 'query') { const u = new URL(url); u.searchParams.append(key, value); url = u.toString(); } else header(headers, key, value);
      break;
    }
    case 'jwt': header(headers, 'Authorization', (val('headerPrefix') || 'Bearer') + ' ' + signJwt({algorithm: val('algorithm') || 'HS256', secret: val('secret'), payload: val('payload') || '{}'})); break;
    case 'oauth1': header(headers, 'Authorization', signOAuth1({method: req.method, url, consumerKey: val('consumerKey'), consumerSecret: val('consumerSecret'), token: val('token'), tokenSecret: val('tokenSecret'), signatureMethod: val('signatureMethod') || 'HMAC-SHA1', bodyParams: req.body?.mode === 'urlencoded' ? (req.body.urlencoded ?? []).filter(p => !p.disabled).map(p => [resolve(p.key), resolve(p.value ?? '')]) : []})); break;
    case 'awsv4': { const signed = signAwsV4({method: req.method, url, headers, payload: typeof body.payload === 'string' ? body.payload : '', accessKey: val('accessKey'), secretKey: val('secretKey'), sessionToken: val('sessionToken'), region: val('region') || 'us-east-1', service: val('service') || 'execute-api', now}); headers.splice(0, headers.length, ...signed.headers); break; }
    case 'digest': digest = {username: val('username'), password: val('password')}; break;
    default: throw new Error('The ' + auth.type + ' authorization type is not supported yet. Supported: ' + SUPPORTED_AUTH.join(', ') + '.');
  }
  return {method: req.method, url, headers, body, digest, missing, settings: {followRedirects: entry.item.protocolProfileBehavior?.followRedirects !== false, maxRedirects: entry.item.protocolProfileBehavior?.maxRedirects ?? 10}};
}

export {urlObject};
