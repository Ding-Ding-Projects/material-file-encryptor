// The script runtime. A worker thread creates a fresh vm context; the pm API below is evaluated INSIDE that context, so
// scripts see only objects of the context's own realm. They have no require, process, file system or network.
const INNER = String.raw`
const job = JSON.parse(__jobJson);
const changes = [], __tests = [], logs = [];
let nextRequest;
const fmt = v => { try { return typeof v === 'string' ? v : JSON.stringify(v); } catch { return String(v); } };
const deepEq = (a, b) => { if (Object.is(a, b)) return true; if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false; if (Array.isArray(a) !== Array.isArray(b)) return false; const ka = Object.keys(a), kb = Object.keys(b); return ka.length === kb.length && ka.every(k => deepEq(a[k], b[k])); };
function expect(actual, message) {
  const flags = {negate: false, deep: false};
  const check = (ok, text) => { if (Boolean(ok) === flags.negate) throw new Error((message ? message + ': ' : '') + 'expected ' + fmt(actual) + (flags.negate ? ' not ' : ' ') + text); return chain; };
  const typeOf = v => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
  const chain = {};
  for (const word of ['to', 'be', 'been', 'is', 'that', 'which', 'and', 'has', 'have', 'with', 'at', 'of', 'same', 'but', 'does', 'still']) Object.defineProperty(chain, word, {get: () => chain});
  Object.defineProperty(chain, 'not', {get: () => { flags.negate = !flags.negate; return chain; }});
  Object.defineProperty(chain, 'deep', {get: () => { flags.deep = true; return chain; }});
  const typeCheck = t => check(typeOf(actual) === t.toLowerCase(), 'to be a ' + t);
  const aFn = t => typeCheck(t);
  for (const name of ['a', 'an']) Object.defineProperty(chain, name, {get: () => Object.assign(aFn, chain)});
  const props = {ok: () => check(!!actual, 'to be truthy'), true: () => check(actual === true, 'to be true'), false: () => check(actual === false, 'to be false'), null: () => check(actual === null, 'to be null'), undefined: () => check(actual === undefined, 'to be undefined'), NaN: () => check(Number.isNaN(actual), 'to be NaN'), exist: () => check(actual != null, 'to exist'), empty: () => check(actual != null && (typeof actual === 'object' ? Object.keys(actual).length === 0 : String(actual).length === 0), 'to be empty')};
  for (const [k, f] of Object.entries(props)) Object.defineProperty(chain, k, {get: f});
  const fns = {
    equal: v => check(flags.deep ? deepEq(actual, v) : actual === v, 'to equal ' + fmt(v)), eql: v => check(deepEq(actual, v), 'to deeply equal ' + fmt(v)),
    above: n => check(actual > n, 'to be above ' + n), below: n => check(actual < n, 'to be below ' + n), least: n => check(actual >= n, 'to be at least ' + n), most: n => check(actual <= n, 'to be at most ' + n),
    within: (a, b) => check(actual >= a && actual <= b, 'to be within ' + a + '..' + b),
    include: v => check(typeof actual === 'string' ? actual.includes(v) : Array.isArray(actual) ? actual.some(x => flags.deep || typeof v === 'object' ? deepEq(x, v) : x === v) : actual && typeof v === 'object' ? Object.entries(v).every(([k, x]) => deepEq(actual[k], x)) : actual && Object.hasOwn(actual, v), 'to include ' + fmt(v)),
    property: (k, v) => { const has = actual != null && Object.hasOwn(Object(actual), k); check(has && (arguments.length < 2 || v === undefined ? true : deepEq(actual[k], v)), 'to have property ' + fmt(k) + (v === undefined ? '' : ' of ' + fmt(v))); return expect(has ? actual[k] : undefined); },
    lengthOf: n => check(actual != null && actual.length === n, 'to have length ' + n), match: re => check(new RegExp(re).test(String(actual)), 'to match ' + re),
    oneOf: list => check(list.some(x => deepEq(x, actual)), 'to be one of ' + fmt(list)), string: s => check(String(actual).includes(s), 'to contain ' + fmt(s)),
    instanceOf: c => check(actual instanceof c, 'to be an instance'), keys: (...k) => { const want = k.flat(); check(actual && want.every(x => Object.hasOwn(actual, x)), 'to have keys ' + fmt(want)); }
  };
  Object.assign(fns, {equals: fns.equal, eq: fns.equal, eqls: fns.eql, gt: fns.above, greaterThan: fns.above, lt: fns.below, lessThan: fns.below, gte: fns.least, lte: fns.most, contain: fns.include, includes: fns.include, contains: fns.include, length: fns.lengthOf, matches: fns.match});
  for (const [k, f] of Object.entries(fns)) chain[k] = (...args) => f(...args);
  chain.fail = m => { throw new Error(m || 'failed'); };
  return chain;
}
const scopes = job.scopes;
const varApi = scope => ({
  get: k => scopes[scope][k], has: k => Object.hasOwn(scopes[scope], k), set: (k, v) => { scopes[scope][String(k)] = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); changes.push({scope, op: 'set', key: String(k), value: scopes[scope][String(k)]}); },
  unset: k => { delete scopes[scope][k]; changes.push({scope, op: 'unset', key: String(k)}); }, clear: () => { for (const k of Object.keys(scopes[scope])) { delete scopes[scope][k]; changes.push({scope, op: 'unset', key: k}); } },
  toObject: () => ({...scopes[scope]}), replaceIn: t => String(t).replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (w, n) => resolveVar(n) ?? w)
});
const resolveVar = n => { for (const s of ['local', 'data', 'environment', 'collection', 'global']) if (Object.hasOwn(scopes[s], n)) return scopes[s][n]; return undefined; };
const headerList = list => ({get: k => list.find(h => h.key.toLowerCase() === String(k).toLowerCase())?.value, has: (k, v) => list.some(h => h.key.toLowerCase() === String(k).toLowerCase() && (v === undefined || h.value === v)), toObject: () => Object.fromEntries(list.map(h => [h.key, h.value])), all: () => list.map(h => ({...h})), each: f => list.forEach(f),
  add: h => { list.push({key: String(h.key), value: String(h.value)}); }, upsert: h => { const i = list.findIndex(x => x.key.toLowerCase() === String(h.key).toLowerCase()); if (i >= 0) list[i].value = String(h.value); else list.push({key: String(h.key), value: String(h.value)}); }, remove: k => { for (let i = list.length - 1; i >= 0; i--) if (list[i].key.toLowerCase() === String(k).toLowerCase()) list.splice(i, 1); }});
const request = {url: {toString: () => job.request.url, ...job.request.urlParts}, method: job.request.method, headers: headerList(job.request.headers), body: job.request.body};
let response;
if (job.response) {
  const r = job.response, text = r.text;
  const statusOk = c => (c >= 200 && c < 300);
  const to = {have: {status: c => { if (typeof c === 'number' ? r.code !== c : r.status !== c) throw new Error('expected response to have status ' + c + ' but got ' + r.code); }, header: (k, v) => { if (!headerList(r.headers).has(k, v)) throw new Error('expected response to have header ' + k + (v === undefined ? '' : ' with value ' + v)); },
    body: v => { if (v !== undefined && text !== v && !(v instanceof RegExp && v.test(text))) throw new Error('expected response body to match'); if (v === undefined && !text) throw new Error('expected response to have a body'); },
    jsonBody: (p, v) => { let j; try { j = JSON.parse(text); } catch { throw new Error('expected response body to be JSON'); } if (p !== undefined) { const got = String(p).split('.').reduce((o, k) => o == null ? o : o[k], j); if (got === undefined || (v !== undefined && !deepEq(got, v))) throw new Error('expected JSON body to have ' + p); } },
    responseTime: {below: n => { if (!(r.responseTime < n)) throw new Error('expected response time below ' + n + ' ms but got ' + r.responseTime); }}},
    be: {get ok() { if (!statusOk(r.code)) throw new Error('expected a 2xx response but got ' + r.code); return true; }, get success() { if (!statusOk(r.code)) throw new Error('expected a 2xx response but got ' + r.code); return true; }, get json() { try { JSON.parse(text); } catch { throw new Error('expected response body to be JSON'); } return true; },
      get notFound() { if (r.code !== 404) throw new Error('expected 404 but got ' + r.code); return true; }, get unauthorized() { if (r.code !== 401) throw new Error('expected 401 but got ' + r.code); return true; }, get forbidden() { if (r.code !== 403) throw new Error('expected 403 but got ' + r.code); return true; }, get serverError() { if (r.code < 500) throw new Error('expected 5xx but got ' + r.code); return true; }, get clientError() { if (r.code < 400 || r.code >= 500) throw new Error('expected 4xx but got ' + r.code); return true; }}};
  to.not = {have: {status: c => { if (r.code === c) throw new Error('expected response not to have status ' + c); }}};
  response = {code: r.code, status: r.status, responseTime: r.responseTime, responseSize: r.size, headers: headerList(r.headers), text: () => text, json: () => { try { return JSON.parse(text); } catch { throw new Error('The response body is not valid JSON.'); } }, to, reason: () => r.status};
}
var pm = {
  info: {...job.info}, iterationData: {...varApi('data'), set: undefined, unset: undefined}, environment: {...varApi('environment'), name: job.environmentName}, collectionVariables: varApi('collection'), globals: varApi('global'),
  variables: {...varApi('local'), get: n => resolveVar(n), has: n => resolveVar(n) !== undefined}, request, response,
  test: (name, fn) => { try { const out = fn(); if (out && typeof out.then === 'function') { __tests.push({name: String(name), passed: false, error: 'Asynchronous tests are not supported here; remove async from this test.'}); return; } __tests.push({name: String(name), passed: true}); } catch (error) { __tests.push({name: String(name), passed: false, error: String(error?.message ?? error)}); } },
  expect, execution: {setNextRequest: n => { nextRequest = n; }, skipRequest: () => { nextRequest = {skip: true}; }, location: [...job.info.location]},
  sendRequest: () => { throw new Error('pm.sendRequest is not available in this sandbox. Chain requests in the collection instead.'); },
  require: () => { throw new Error('pm.require is not available: scripts cannot load modules or files.'); }
};
pm.test.skip = name => __tests.push({name: String(name), passed: true, skipped: true});
var postman = {setNextRequest: n => { nextRequest = n; }, setEnvironmentVariable: (k, v) => pm.environment.set(k, v), getEnvironmentVariable: k => pm.environment.get(k), setGlobalVariable: (k, v) => pm.globals.set(k, v)};
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
var btoa = s => { s = String(s); let o = ''; for (let i = 0; i < s.length; i += 3) { const a = s.charCodeAt(i), b = s.charCodeAt(i + 1), c = s.charCodeAt(i + 2); o += B64[a >> 2] + B64[((a & 3) << 4) | (b >> 4 || 0)] + (i + 1 < s.length ? B64[((b & 15) << 2) | (c >> 6 || 0)] : '=') + (i + 2 < s.length ? B64[c & 63] : '='); } return o; };
var atob = s => { s = String(s).replace(/=+$/, ''); let o = '', bits = 0, n = 0; for (const ch of s) { const v = B64.indexOf(ch); if (v < 0) continue; n = (n << 6) | v; bits += 6; if (bits >= 8) { bits -= 8; o += String.fromCharCode((n >> bits) & 255); } } return o; };
var responseBody = job.response ? job.response.text : undefined, responseCode = job.response ? {code: job.response.code} : undefined, tests = {};
var console = Object.fromEntries(['log', 'info', 'warn', 'error', 'debug'].map(level => [level, (...a) => { if (logs.length < 500) logs.push({level, text: a.map(fmt).join(' ').slice(0, 4000)}); }]));

`;

const FINAL = String.raw`__result = JSON.stringify({changes, tests: [...__tests, ...Object.entries(tests ?? {}).map(([name, ok]) => ({name, passed: !!ok, legacy: true}))], logs, nextRequest, headers: job.request.headers});`;

export const PM_RUNTIME = 'const INNER = ' + JSON.stringify(INNER) + ';\nconst FINAL = ' + JSON.stringify(FINAL) + ';\n' + String.raw`'use strict';
const {parentPort, workerData} = require('node:worker_threads');
const vm = require('node:vm');
// Only a JSON string crosses into the context. Every object a script can reach is made inside the context, so no
// function from this worker's realm (and its Function constructor) is reachable, and code generation is off.
const context = vm.createContext({__jobJson: JSON.stringify(workerData)}, {codeGeneration: {strings: false, wasm: false}});
const run = (code, filename) => vm.runInContext(code, context, {timeout: workerData.timeoutMs, filename});
let error = null;
run(INNER, 'pm-runtime');
try { run(workerData.script, workerData.filename); } catch (e) { error = String(e && e.message || e); }
run(FINAL, 'pm-results');
parentPort.postMessage({...JSON.parse(context.__result), error});
`;
