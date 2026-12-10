// Runs one request or a whole collection the way Postman's runner and Newman do: collection, folder and request
// pre-request scripts, the request, then the matching test scripts; variables flow between requests; iterations take
// rows from a data file; pm.execution.setNextRequest() jumps or stops.
import {flatten, scriptFor, rawUrl, urlObject} from './model.js';
import {createScope, secretNames} from './variables.js';
import {prepareRequest} from './prepare.js';
import {sendRequest} from './send.js';
import {runScript} from './sandbox.js';

/** CSV (with a header row, quoted fields) or JSON (an array of objects) as an array of row objects. */
export function parseData(text, name = '') {
  const t = String(text ?? '').replace(/^﻿/, '');
  if (/\.json$/i.test(name) || /^\s*\[/.test(t)) {
    let rows; try { rows = JSON.parse(t); } catch { throw new Error('The data file is not valid JSON.'); }
    if (!Array.isArray(rows) || rows.some(r => !r || typeof r !== 'object' || Array.isArray(r))) throw new Error('A JSON data file must be an array of objects.');
    return rows;
  }
  const records = []; let row = [], field = '', quoted = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) { if (c === '"' && t[i + 1] === '"') { field += '"'; i++; } else if (c === '"') quoted = false; else field += c; continue; }
    if (c === '"' && field === '') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(field); records.push(row); row = []; field = ''; }
    else field += c;
  }
  if (quoted) throw new Error('The CSV data file has an unclosed quote.');
  if (field !== '' || row.length) { row.push(field); records.push(row); }
  const rows = records.filter(r => r.some(v => v !== ''));
  if (!rows.length) return [];
  const [head, ...rest] = rows;
  return rest.map(r => Object.fromEntries(head.map((k, i) => [k.trim(), r[i] ?? ''])));
}

const toObj = map => Object.fromEntries(map);
const scopesOf = scope => ({local: toObj(scope.maps.local), data: toObj(scope.maps.data), environment: toObj(scope.maps.environment), collection: toObj(scope.maps.collection), global: toObj(scope.maps.global)});
function apply(scope, changes) { for (const c of changes ?? []) { if (c.scope === 'data') continue; if (c.op === 'set') scope.set(c.scope, c.key, c.value); else scope.unset(c.scope, c.key); } }

/** Text to show for a response body: UTF-8 text when it looks like text, otherwise a note about binary data. */
export function bodyText(response) {
  const type = response.headers.find(h => h.key.toLowerCase() === 'content-type')?.value ?? '';
  if (/^(text\/|application\/(json|xml|javascript|x-www-form-urlencoded|graphql|problem)|[^;]*\+(json|xml))/i.test(type) || !type) return response.body.toString('utf8');
  return '';
}

/** Runs one entry (from flatten()) with the shared scope. Returns everything the page, runner and reports need. */
export async function runEntry(entry, scope, {iteration = 0, iterationCount = 1, collectionName = '', environmentName = '', send = sendRequest, script = runScript, timeoutMs, signal, collectionEvents = []} = {}) {
  const info = {iteration, iterationCount, requestName: entry.name, requestId: entry.id ?? '', location: [collectionName, ...entry.folders, entry.name]};
  const result = {name: entry.name, folders: entry.folders, iteration, tests: [], logs: [], errors: [], nextRequest: undefined};
  const req = entry.item.request;
  const preScripts = [scriptFor(entry.folderEvents, 'prerequest'), scriptFor(entry.item.event, 'prerequest')].filter(Boolean);
  const baseRequest = {url: rawUrl(req.url), urlParts: urlObject(rawUrl(req.url)), method: req.method, headers: (req.header ?? []).filter(h => !h.disabled).map(h => ({key: h.key, value: String(h.value ?? '')})), body: req.body ?? null};
  for (const [i, text] of preScripts.entries()) {
    const out = await script({script: text, scopes: scopesOf(scope), request: baseRequest, info: {...info, eventName: 'prerequest'}, environmentName, filename: entry.name + (i ? ' (request)' : ' (folder)') + ' pre-request'});
    apply(scope, out.changes); result.logs.push(...out.logs); if (out.error) result.errors.push('Pre-request script: ' + out.error);
    baseRequest.headers = out.headers ?? baseRequest.headers;
    if (out.nextRequest !== undefined) result.nextRequest = out.nextRequest;
  }
  if (result.nextRequest?.skip) { result.skipped = true; return result; }
  const working = {...entry, item: {...entry.item, request: {...req, header: baseRequest.headers}}};
  let prepared;
  try { prepared = prepareRequest(working, scope); }
  catch (error) { result.errors.push(error.message); return result; }
  result.request = {method: prepared.method, url: prepared.url, headers: prepared.headers, missing: prepared.missing};
  let response;
  try { response = await send(prepared, {timeoutMs, signal}); }
  catch (error) { result.errors.push(error.message); return result; }
  const text = bodyText(response);
  result.response = {code: response.status, status: response.statusText, headers: response.headers, text, size: response.bytes, time: response.time, redirects: response.redirects, truncated: response.truncated, binary: !text && response.bytes > 0, bodyBase64: !text && response.bytes <= 1024 * 1024 ? response.body.toString('base64') : undefined};
  const testScripts = [scriptFor(entry.folderEvents, 'test'), scriptFor(entry.item.event, 'test')].filter(Boolean);
  for (const [i, t] of testScripts.entries()) {
    const out = await script({script: t, scopes: scopesOf(scope), request: {...baseRequest, url: prepared.url, headers: prepared.headers}, response: {code: response.status, status: response.statusText, headers: response.headers, text, responseTime: response.time, size: response.bytes}, info: {...info, eventName: 'test'}, environmentName, filename: entry.name + (i ? ' (request)' : ' (folder)') + ' test'});
    apply(scope, out.changes); result.tests.push(...out.tests); result.logs.push(...out.logs); if (out.error) result.errors.push('Test script: ' + out.error);
    if (out.nextRequest !== undefined) result.nextRequest = out.nextRequest;
  }
  return result;
}

/**
 * Runs a collection. options: {environment, globals, data: rows, iterations, folder, delayMs, bail, send, script, signal, onResult}
 * Returns a Newman-like summary: {stats, executions, failures, environment (final values)}.
 */
export async function runCollection(collection, {environment = null, globals = [], data = [], iterations, folder = null, delayMs = 0, bail = false, send, script, signal, onResult = () => {}, timeoutMs} = {}) {
  let entries = flatten(collection);
  if (folder) { entries = entries.filter(e => e.folders.includes(folder)); if (!entries.length) throw new Error('There is no folder named "' + folder + '" in this collection.'); }
  const count = Math.max(1, iterations ?? (data.length || 1));
  const scope = createScope({globals, collection: collection.variable ?? [], environment: environment?.values ?? []});
  const executions = [], failures = [];
  const stats = {iterations: count, requests: 0, failedRequests: 0, tests: 0, failedTests: 0, scriptErrors: 0};
  const secrets = secretNames(collection.variable, environment?.values, globals);
  outer: for (let it = 0; it < count; it++) {
    scope.maps.data = new Map(Object.entries(data[it % (data.length || 1)] ?? {}).map(([k, v]) => [k, v == null ? '' : String(v)]));
    scope.maps.local = new Map();
    let index = 0, guard = 0;
    while (index < entries.length) {
      if (signal?.aborted) break outer;
      if (++guard > entries.length * 50) { failures.push({iteration: it, name: '(runner)', error: 'setNextRequest made a loop that ran more than 50 times per request, so the run stopped.'}); break outer; }
      const entry = entries[index];
      const result = await runEntry(entry, scope, {iteration: it, iterationCount: count, collectionName: collection.info.name, environmentName: environment?.name ?? '', send, script, signal, timeoutMs, collectionEvents: collection.event ?? []});
      executions.push(result); onResult(result);
      if (!result.skipped) stats.requests++;
      if (result.errors.length && !result.response) stats.failedRequests++;
      stats.tests += result.tests.length;
      for (const t of result.tests.filter(t => !t.passed)) { stats.failedTests++; failures.push({iteration: it, name: result.name, test: t.name, error: t.error}); }
      for (const e of result.errors) { if (/script/i.test(e)) stats.scriptErrors++; failures.push({iteration: it, name: result.name, error: e}); }
      if (bail && failures.length) break outer;
      if (result.nextRequest === null) break;
      if (typeof result.nextRequest === 'string') { const j = entries.findIndex(e => e.name === result.nextRequest || e.id === result.nextRequest); if (j < 0) { failures.push({iteration: it, name: result.name, error: 'setNextRequest named "' + result.nextRequest + '", which is not in this run.'}); break; } index = j; }
      else index++;
      if (delayMs) await new Promise(r => setTimeout(r, delayMs));
    }
  }
  const finalEnv = environment ? {...environment, values: [...scope.maps.environment].map(([key, value]) => ({key, value, enabled: true, ...(secrets.has(key) ? {type: 'secret'} : {})}))} : null;
  return {collection: collection.info.name, stats, executions, failures, environment: finalEnv, collectionVariables: [...scope.maps.collection].map(([key, value]) => ({key, value})), secrets: [...secrets]};
}
