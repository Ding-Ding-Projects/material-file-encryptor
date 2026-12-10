// Secret values that come back in a response (an API echoing a token) are masked too, so the page never shows one.
// The API machine service: keeps collections and environments in the app's data folder, sends requests, runs
// collections, serves mocks and produces imports, exports and snippets. Secret environment values are stored only
// through the operating system's protected storage and never appear in an export, a log line or the run history.
import fs from 'node:fs/promises';
import path from 'node:path';
import {normalizeCollection, flatten, SCHEMA_21} from './model.js';
import {createScope, secretNames} from './variables.js';
import {runEntry, runCollection, parseData} from './runner.js';
import {importAny, exportCollection, exportEnvironment, exportCurl, exportOpenApi, exportHar} from './convert.js';
import {snippet, folderSnippet, LANGUAGES} from './snippets.js';
import {startMock} from './mock.js';
import {exampleCollection, EXAMPLE_ID} from './example.js';
import {collectionMarkdown, collectionHtml} from './docs.js';
import {startCaptureProxy} from './proxy.js';
import {runInContainer} from './container.js';
import {runOverSsh, sshTarget} from './ssh-run.js';
import {parseProto, grpcCall, sampleMessage, openGrpcStream} from './grpc.js';
import {REALTIME_KINDS, openWebSocket, openSse, openSocketIo, openMqtt} from './realtime.js';

export const API_ACTIONS = Object.freeze(['list', 'collection', 'saveCollection', 'deleteCollection', 'copyExample', 'environments', 'saveEnvironment', 'deleteEnvironment', 'send', 'run', 'cancel', 'jobs', 'import', 'export', 'snippet', 'languages', 'mockStart', 'mockStop', 'mocks', 'history', 'clearHistory', 'connect', 'message', 'subscribe', 'disconnect', 'sessions', 'session', 'proxyStart', 'proxyStop', 'proxyStatus', 'proxySave', 'containerRun', 'containerJobs', 'sshRun', 'grpcLoad', 'grpcProtos', 'grpcRemove', 'grpcSample', 'grpcCall', 'grpcOpen', 'grpcEnd']);
const KEYS = {list: [], collection: ['id'], saveCollection: ['collection'], deleteCollection: ['id'], copyExample: [], environments: [], saveEnvironment: ['environment'], deleteEnvironment: ['id'],
  send: ['collectionId', 'requestId', 'request', 'environmentId'], run: ['collectionId', 'environmentId', 'folder', 'iterations', 'data', 'dataName', 'delayMs', 'bail'], cancel: ['jobId'], jobs: [],
  import: ['text', 'name'], export: ['collectionId', 'environmentId', 'format', 'requestId', 'jobId'], snippet: ['collectionId', 'requestId', 'request', 'language', 'folder'], languages: [], mockStart: ['collectionId', 'port'], mockStop: ['collectionId'], mocks: [], history: [], clearHistory: [], connect: ['kind', 'url', 'environmentId', 'protocols', 'namespace', 'subscribe', 'headers'], message: ['sessionId', 'data', 'event'], subscribe: ['sessionId', 'topic'], disconnect: ['sessionId'], sessions: [], session: ['sessionId'], proxyStart: ['port'], proxyStop: [], proxyStatus: [], proxySave: ['name'], containerRun: ['collectionId', 'environmentId', 'folder', 'iterations', 'data', 'dataName', 'network'], containerJobs: [], grpcLoad: ['text', 'name'], grpcProtos: [], grpcRemove: ['id'], grpcSample: ['protoId', 'method'], grpcCall: ['protoId', 'address', 'method', 'request', 'metadata', 'environmentId', 'timeoutMs'], grpcOpen: ['protoId', 'address', 'method', 'metadata', 'environmentId'], grpcEnd: ['sessionId'], sshRun: ['host', 'port', 'mode', 'collectionId', 'environmentId', 'folder', 'iterations', 'data', 'dataName']};
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v) && [Object.prototype, null].includes(Object.getPrototypeOf(v));
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const idOf = v => { if (typeof v !== 'string' || !ID.test(v)) throw new Error('Unknown collection or environment.'); return v; };

/** Gives every folder and request a stable id so the page can address it. */
function assignIds(items, newId) { for (const it of items ?? []) { it.id ??= newId(); if (it.item) assignIds(it.item, newId); } }

/** deps: {dataDir, randomUUID, emit(event), protect(text)->string, unprotect(string)->text, send?, script?} */
export function createApiMachineService({dataDir, randomUUID, emit = () => {}, protect, unprotect, send, script, container = null}) {
  const root = path.join(dataDir, 'api-machine');
  const dirs = {collections: path.join(root, 'collections'), environments: path.join(root, 'environments'), protos: path.join(root, 'protos')};
  const jobs = new Map(), mocks = new Map(), history = [], sessions = new Map(), containerJobs = new Map();
  let proxy = null;
  const newId = () => randomUUID().replace(/-/g, '').slice(0, 20);
  const writeJson = async (file, data) => { await fs.mkdir(path.dirname(file), {recursive: true}); const tmp = file + '.' + newId() + '.tmp'; await fs.writeFile(tmp, JSON.stringify(data, null, 2)); await fs.rename(tmp, file); };
  const readJson = async file => JSON.parse(await fs.readFile(file, 'utf8'));
  const listDir = async dir => (await fs.readdir(dir).catch(() => [])).filter(f => f.endsWith('.json'));

  async function getCollection(id) {
    if (id === EXAMPLE_ID) { const c = exampleCollection(); c.readOnly = true; return c; }
    try { return normalizeCollection(await readJson(path.join(dirs.collections, idOf(id) + '.json'))); }
    catch (error) { if (error.code === 'ENOENT') throw new Error('That collection no longer exists.'); throw error; }
  }
  async function getEnvironment(id, {reveal = false} = {}) {
    if (!id) return null;
    const env = await readJson(path.join(dirs.environments, idOf(id) + '.json')).catch(() => { throw new Error('That environment no longer exists.'); });
    if (reveal) env.values = env.values.map(v => v.type === 'secret' && v.protected ? {key: v.key, value: v.protected ? unprotect(v.protected) : '', enabled: v.enabled !== false, type: 'secret'} : v);
    return env;
  }
  /** An environment as the page sees it: secret values are never sent to the page, only whether one is set. */
  const forPage = env => ({...env, values: env.values.map(v => v.type === 'secret' ? {key: v.key, value: '', enabled: v.enabled !== false, type: 'secret', isSet: !!v.protected} : v)});
  const masked = (lists) => { const names = secretNames(...lists); return h => /^(authorization|cookie|proxy-authorization|x-api-key)$/i.test(h.key) || names.has(h.key) ? {...h, value: '•••'} : h; };
  function maskResult(r, lists) {
    const m = masked(lists);
    const secretValues = lists.flat().filter(v => v?.type === 'secret' && v.value).map(v => String(v.value)).filter(v => v.length >= 4);
    const scrub = t => secretValues.reduce((s, v) => s.split(v).join('•••'), String(t ?? ''));
    return {...r, request: r.request && {...r.request, url: scrub(r.request.url), headers: r.request.headers.map(m)}, response: r.response && {...r.response, headers: r.response.headers.map(h => ({...m(h), value: scrub(m(h).value)})), text: r.response.text && scrub(r.response.text)}, logs: r.logs.map(l => ({...l, text: scrub(l.text)})), errors: r.errors.map(scrub), tests: r.tests.map(t => ({...t, error: t.error && scrub(t.error)}))};
  }

  const handlers = {
    async list() {
      const out = [{id: EXAMPLE_ID, name: exampleCollection().info.name, readOnly: true, requests: flatten(exampleCollection()).length}];
      for (const f of await listDir(dirs.collections)) { try { const c = await readJson(path.join(dirs.collections, f)); out.push({id: f.slice(0, -5), name: c.info?.name ?? 'Collection', requests: flatten(c).length}); } catch { out.push({id: f.slice(0, -5), name: f, broken: true}); } }
      return out;
    },
    async collection({id}) { return getCollection(id); },
    async saveCollection({collection}) {
      const c = normalizeCollection(collection);
      const id = c.info._postman_id && ID.test(c.info._postman_id) && c.info._postman_id !== EXAMPLE_ID ? c.info._postman_id : newId();
      c.info._postman_id = id; delete c.readOnly;
      assignIds(c.item, newId);
      await writeJson(path.join(dirs.collections, id + '.json'), c);
      return {id, collection: c};
    },
    async deleteCollection({id}) { if (id === EXAMPLE_ID) throw new Error('The example collection is read-only.'); await fs.rm(path.join(dirs.collections, idOf(id) + '.json'), {force: true}); await handlers.mockStop({collectionId: id}).catch(() => {}); return {deleted: true}; },
    async copyExample() { const c = exampleCollection(); c.info._postman_id = newId(); c.info.name = 'API machine example (copy)'; return handlers.saveCollection({collection: c}); },
    async environments() { const out = []; for (const f of await listDir(dirs.environments)) { try { out.push(forPage(await readJson(path.join(dirs.environments, f)))); } catch { /* unreadable file is skipped */ } } return out; },
    async saveEnvironment({environment}) {
      if (!plain(environment) || !Array.isArray(environment.values)) throw new Error('The environment is not in the right shape.');
      const id = environment.id && ID.test(environment.id) ? environment.id : newId();
      const prior = await getEnvironment(environment.id && ID.test(environment.id) ? environment.id : null).catch(() => null);
      const values = environment.values.slice(0, 1000).map(v => {
        const key = String(v.key ?? '').slice(0, 200), secret = v.type === 'secret';
        if (!secret) return {key, value: String(v.value ?? ''), enabled: v.enabled !== false};
        // A secret left blank keeps its stored value; typing a new one replaces it.
        const kept = prior?.values.find(p => p.key === key && p.protected)?.protected;
        return {key, enabled: v.enabled !== false, type: 'secret', protected: v.value ? protect(String(v.value)) : kept ?? null};
      }).filter(v => v.key);
      const env = {id, name: String(environment.name ?? 'Environment').slice(0, 120) || 'Environment', values};
      await writeJson(path.join(dirs.environments, id + '.json'), env);
      return forPage(env);
    },
    async deleteEnvironment({id}) { await fs.rm(path.join(dirs.environments, idOf(id) + '.json'), {force: true}); return {deleted: true}; },
    async send({collectionId, requestId, request, environmentId}) {
      const collection = collectionId ? await getCollection(collectionId) : normalizeCollection({info: {name: 'Scratch', schema: SCHEMA_21}, item: []});
      let entry = requestId ? flatten(collection).find(e => e.item.id === requestId) : null;
      if (requestId && !entry) throw new Error('That request is not in the collection any more.');
      if (request) { if (!plain(request)) throw new Error('The request is not in the right shape.'); const checked = normalizeCollection({info: {name: 'x', schema: SCHEMA_21}, item: [{name: 'r', request: structuredClone(request)}]}); entry = {...(entry ?? {name: 'Request', folders: [], folderEvents: collection.event ?? [], inheritedAuth: collection.auth ?? null}), item: {...(entry?.item ?? {}), request: checked.item[0].request, event: entry?.item.event}}; }
      if (!entry) throw new Error('Choose a request to send.');
      const env = await getEnvironment(environmentId, {reveal: true});
      const scope = createScope({collection: collection.variable ?? [], environment: env?.values ?? []});
      const result = await runEntry(entry, scope, {collectionName: collection.info.name, environmentName: env?.name ?? '', send, script});
      if (env && !collection.readOnly) await persistEnv(env, scope);
      if (collectionId && !collection.readOnly) await persistCollectionVars(collectionId, collection, scope);
      const safe = maskResult(result, [collection.variable ?? [], env?.values ?? []]);
      history.unshift({at: new Date().toISOString(), collectionId: collectionId ?? null, requestId: requestId ?? null, name: entry.name, method: safe.request?.method, url: safe.request?.url, code: safe.response?.code ?? null, time: safe.response?.time ?? null, error: safe.errors[0] ?? null});
      history.splice(200);
      return safe;
    },
    async run({collectionId, environmentId, folder, iterations, data, dataName, delayMs, bail}) {
      const collection = await getCollection(collectionId);
      const env = await getEnvironment(environmentId, {reveal: true});
      const rows = data ? parseData(String(data), dataName ?? '') : [];
      if (iterations !== undefined && (!Number.isInteger(iterations) || iterations < 1 || iterations > 10000)) throw new Error('Iterations must be a whole number from 1 to 10,000.');
      const jobId = newId(), controller = new AbortController();
      const lists = [collection.variable ?? [], env?.values ?? []];
      const job = {id: jobId, collectionId, name: collection.info.name, state: 'running', startedAt: new Date().toISOString(), done: 0, total: flatten(collection).filter(e => !folder || e.folders.includes(folder)).length * Math.max(1, iterations ?? (rows.length || 1)), controller, results: []};
      jobs.set(jobId, job);
      job.promise = runCollection(collection, {environment: env, data: rows, iterations, folder: folder || null, delayMs: Number(delayMs) || 0, bail: !!bail, send, script, signal: controller.signal,
        onResult: r => { job.done++; const safe = maskResult(r, lists); job.results.push(safe); emit({type: 'run-result', jobId, result: safe, done: job.done, total: job.total}); }})
        .then(async summary => { job.state = controller.signal.aborted ? 'cancelled' : 'finished'; job.stats = summary.stats; job.failures = summary.failures.map(f => ({...f, error: maskResult({logs: [], errors: [f.error ?? ''], tests: []}, lists).errors[0]})); if (env && !collection.readOnly) await persistEnv(env, null, summary.environment); emit({type: 'run-done', jobId, state: job.state, stats: job.stats}); })
        .catch(error => { job.state = 'failed'; job.error = error.message; emit({type: 'run-done', jobId, state: 'failed', error: error.message}); });
      return {jobId, total: job.total};
    },
    async cancel({jobId}) { const job = jobs.get(jobId) ?? containerJobs.get(jobId); if (!job) return {cancelled: false}; job.controller.abort(); return {cancelled: true}; },
    async jobs() { return [...jobs.values()].map(({controller, promise, ...rest}) => rest).slice(-20); },
    async import({text, name}) {
      if (typeof text !== 'string' || text.length > 20 * 1024 * 1024) throw new Error('Choose a file under 20 MB.');
      const r = importAny(text, name ?? '');
      if (r.kind === 'environment') return {kind: 'environment', environment: await handlers.saveEnvironment({environment: r.environment}), dropped: r.dropped};
      const saved = await handlers.saveCollection({collection: {...r.collection, info: {...r.collection.info, _postman_id: undefined}}});
      return {kind: 'collection', id: saved.id, name: saved.collection.info.name, requests: flatten(saved.collection).length, dropped: r.dropped};
    },
    async export({collectionId, environmentId, format, requestId, jobId}) {
      if (format === 'environment') { const env = await getEnvironment(environmentId); return {name: env.name + '.postman_environment.json', text: exportEnvironment({...env, values: env.values.map(v => v.type === 'secret' ? {key: v.key, value: '', type: 'secret', enabled: v.enabled} : v)})}; }
      if (format === 'har') { const job = jobs.get(jobId); if (!job) throw new Error('Run the collection first, then export its HAR.'); return {name: job.name + '.har', text: exportHar(job.results)}; }
      const c = await getCollection(collectionId);
      const secrets = secretNames(c.variable);
      if (format === 'postman') { const copy = structuredClone(c); delete copy.readOnly; return {name: c.info.name + '.postman_collection.json', text: exportCollection(copy, {secrets})}; }
      if (format === 'openapi') return {name: c.info.name + '.openapi.json', text: exportOpenApi(c)};
      if (format === 'curl') { const e = flatten(c).find(x => x.item.id === requestId); if (!e) throw new Error('Choose a request to copy as cURL.'); return {name: e.name + '.sh', text: exportCurl({...e.item.request, auth: e.item.request.auth && e.item.request.auth.type !== 'inherit' ? e.item.request.auth : e.inheritedAuth})}; }
      if (format === 'markdown') return {name: c.info.name + '.md', text: collectionMarkdown(c)};
      if (format === 'html') return {name: c.info.name + '.html', text: collectionHtml(c)};
      throw new Error('Unknown export format.');
    },
    async snippet({collectionId, requestId, request, language, folder}) {
      if (!LANGUAGES.some(([id]) => id === language)) throw new Error('Unknown snippet language.');
      const c = collectionId ? await getCollection(collectionId) : null;
      if (folder !== undefined && c) return {code: folderSnippet(c, language, folder || null), variables: [], notes: []};
      const e = c && requestId ? flatten(c).find(x => x.item.id === requestId) : null;
      const req = request ?? e?.item.request;
      if (!req) throw new Error('Choose a request.');
      return snippet({...req, auth: req.auth && req.auth.type !== 'inherit' ? req.auth : e?.inheritedAuth ?? c?.auth}, language);
    },
    async languages() { return LANGUAGES.map(([id, label]) => ({id, label})); },
    async mockStart({collectionId, port}) {
      if (mocks.has(collectionId)) return mocks.get(collectionId).view;
      const c = await getCollection(collectionId);
      if (port !== undefined && (!Number.isInteger(port) || port < 0 || port > 65535)) throw new Error('The port must be from 0 to 65535.');
      const hits = [];
      const mock = await startMock(c, {port: port ?? 0, onHit: hit => { hits.unshift(hit); hits.splice(100); emit({type: 'mock-hit', collectionId, hit}); }});
      const view = {collectionId, url: mock.url, port: mock.port, routes: mock.routes, hits};
      mocks.set(collectionId, {mock, view});
      return view;
    },
    async mockStop({collectionId}) { const m = mocks.get(collectionId); if (!m) return {stopped: false}; await m.mock.close(); mocks.delete(collectionId); return {stopped: true}; },
    async mocks() { return [...mocks.values()].map(m => m.view); },
    async connect({kind, url, environmentId, protocols, namespace, subscribe, headers}) {
      if (!REALTIME_KINDS.includes(kind)) throw new Error('Choose WebSocket, Server-Sent Events, Socket.IO or MQTT.');
      if (sessions.size >= 20) throw new Error('Close a connection first: at most 20 can be open.');
      const env = await getEnvironment(environmentId, {reveal: true});
      const scope = createScope({environment: env?.values ?? []});
      const target = scope.resolve(String(url ?? '')).trim();
      const missing = scope.unresolved(String(url ?? ''));
      if (missing.length) throw new Error('Not set in the environment: ' + missing.map(n => '{{' + n + '}}').join(', '));
      const sessionId = newId(), lists = [env?.values ?? []];
      const scrub = maskResult({logs: [], errors: [], tests: []}, lists) && (t => maskResult({logs: [{text: t}], errors: [], tests: []}, lists).logs[0].text);
      const onEvent = e => emit({type: 'realtime', sessionId, ...(e.entry ? {entry: {...e.entry, data: typeof e.entry.data === 'string' ? scrub(e.entry.data) : e.entry.data}} : e)});
      const hs = Array.isArray(headers) ? headers.filter(h => h?.key).map(h => ({key: String(h.key), value: scope.resolve(String(h.value ?? ''))})) : [];
      const s = kind === 'websocket' ? openWebSocket(target, {protocols: Array.isArray(protocols) ? protocols.map(String) : [], onEvent})
        : kind === 'sse' ? openSse(target, {headers: hs, onEvent})
        : kind === 'socketio' ? openSocketIo(target, {namespace: namespace || '/', onEvent})
        : openMqtt(target, {subscribe: Array.isArray(subscribe) ? subscribe.map(t => scope.resolve(String(t))) : [], onEvent});
      sessions.set(sessionId, {s, kind, url: scrub(target), scrub});
      return {sessionId, kind, url: scrub(target)};
    },
    async message({sessionId, data, event}) { const x = sessions.get(sessionId); if (!x) throw new Error('That connection is closed.'); x.s.send(String(data ?? ''), event ? String(event) : undefined); return {sent: true}; },
    async subscribe({sessionId, topic}) { const x = sessions.get(sessionId); if (!x || x.kind !== 'mqtt') throw new Error('Subscribe works on an MQTT connection.'); x.s.subscribe(String(topic ?? '')); return {subscribed: true}; },
    async disconnect({sessionId}) { const x = sessions.get(sessionId); if (!x) return {closed: false}; x.s.close(); sessions.delete(sessionId); return {closed: true}; },
    async sessions() { return [...sessions].map(([id, x]) => ({sessionId: id, kind: x.kind, url: x.url, state: x.s.state, messages: x.s.log.length})); },
    async session({sessionId}) { const x = sessions.get(sessionId); if (!x) throw new Error('That connection is closed.'); return {sessionId, kind: x.kind, url: x.url, state: x.s.state, log: x.s.log.map(e => ({...e, data: typeof e.data === 'string' ? x.scrub(e.data) : e.data}))}; },
    async proxyStart({port}) {
      if (proxy) return {url: proxy.url, count: proxy.captured.length};
      if (port !== undefined && (!Number.isInteger(port) || port < 0 || port > 65535)) throw new Error('The port must be from 0 to 65535.');
      proxy = await startCaptureProxy({port: port ?? 0, onCapture: entry => emit({type: 'proxy-capture', entry: {method: entry.method, url: entry.url, status: entry.status, tunnel: !!entry.tunnel, error: entry.error ?? null}})});
      return {url: proxy.url, count: 0};
    },
    async proxyStop() { if (!proxy) return {stopped: false}; await proxy.close(); proxy = null; return {stopped: true}; },
    async proxyStatus() { return proxy ? {running: true, url: proxy.url, captured: proxy.captured.slice(-200).map(c => ({at: c.at, method: c.method, url: c.url, status: c.status, tunnel: !!c.tunnel, error: c.error ?? null}))} : {running: false, captured: []}; },
    async proxySave({name}) {
      if (!proxy) throw new Error('Start the capture proxy first.');
      const c = proxy.toCollection(String(name || 'Captured requests').slice(0, 120));
      if (!c.item.length) throw new Error('No plain HTTP requests were captured yet.');
      const saved = await handlers.saveCollection({collection: c});
      return {id: saved.id, requests: c.item.length};
    },
    async containerRun({collectionId, environmentId, folder, iterations, data, dataName, network}) {
      if (!container) throw new Error('Container runs need Docker on this computer.');
      if (network !== undefined && !['bridge', 'host', 'none'].includes(network)) throw new Error('Choose the bridge, host or no network.');
      await container.prepare?.();
      const collection = await getCollection(collectionId);
      const env = await getEnvironment(environmentId, {reveal: true});
      const lists = [collection.variable ?? [], env?.values ?? []];
      const scrub = t => maskResult({logs: [{text: t}], errors: [], tests: []}, lists).logs[0].text;
      const jobId = newId(), controller = new AbortController();
      const job = {id: jobId, name: collection.info.name, state: 'running', startedAt: new Date().toISOString(), lines: []};
      containerJobs.set(jobId, {...job, controller});
      const copy = structuredClone(collection); delete copy.readOnly;
      runInContainer({collection: copy, environment: env && {name: env.name, values: env.values.map(v => ({key: v.key, value: v.value, enabled: v.enabled !== false}))}, data, dataName, iterations, folder, network}, {...container, randomUUID, scrub, signal: controller.signal, onLine: safe => { const j = containerJobs.get(jobId); j.lines.push(safe); if (j.lines.length > 5000) j.lines.shift(); emit({type: 'container-line', jobId, line: safe}); }})
        .then(r => { const j = containerJobs.get(jobId); j.state = controller.signal.aborted ? 'cancelled' : r.code === 0 ? 'passed' : r.code === 1 ? 'failed' : 'error'; j.code = r.code; j.logFile = r.logFile; emit({type: 'container-done', jobId, state: j.state, code: r.code, logFile: r.logFile}); })
        .catch(error => { const j = containerJobs.get(jobId); j.state = 'error'; j.error = error.message; emit({type: 'container-done', jobId, state: 'error', error: error.message}); });
      return {jobId};
    },
    async sshRun({host, port, mode, collectionId, environmentId, folder, iterations, data, dataName}) {
      if (!container?.exec) throw new Error('SSH runs need the OpenSSH client (ssh and scp) on this computer.');
      const target = sshTarget({host, port});
      if (mode !== undefined && !['auto', 'docker', 'node'].includes(mode)) throw new Error('Choose auto, Docker or Node.js.');
      await container.prepare?.();
      const collection = await getCollection(collectionId);
      const env = await getEnvironment(environmentId, {reveal: true});
      const lists = [collection.variable ?? [], env?.values ?? []];
      const scrub = t => maskResult({logs: [{text: t}], errors: [], tests: []}, lists).logs[0].text;
      const jobId = newId(), controller = new AbortController();
      containerJobs.set(jobId, {id: jobId, name: collection.info.name + ' on ' + target.host, kind: 'ssh', state: 'running', startedAt: new Date().toISOString(), lines: [], controller});
      const copy = structuredClone(collection); delete copy.readOnly;
      runOverSsh({...target, mode: mode ?? 'auto', collection: copy, environment: env && {name: env.name, values: env.values.map(v => ({key: v.key, value: v.value, enabled: v.enabled !== false}))}, data, dataName, iterations, folder},
        {exec: container.exec, engineDir: container.engineDir, scriptPath: container.scriptPath, tmpDir: container.tmpDir, logDir: container.logDir, randomUUID, scrub, signal: controller.signal, onLine: safe => { const j = containerJobs.get(jobId); j.lines.push(safe); if (j.lines.length > 5000) j.lines.shift(); emit({type: 'container-line', jobId, line: safe}); }})
        .then(r => { const j = containerJobs.get(jobId); j.state = controller.signal.aborted ? 'cancelled' : r.code === 0 ? 'passed' : r.code === 1 ? 'failed' : 'error'; j.code = r.code; j.logFile = r.logFile; emit({type: 'container-done', jobId, state: j.state, code: r.code, logFile: r.logFile}); })
        .catch(error => { const j = containerJobs.get(jobId); j.state = 'error'; j.error = error.message; emit({type: 'container-done', jobId, state: 'error', error: error.message}); });
      return {jobId};
    },
    async containerJobs() { return [...containerJobs.values()].map(({controller, ...rest}) => rest).slice(-20); },
    async grpcLoad({text, name}) {
      if (typeof text !== 'string' || text.length > 2 * 1024 * 1024) throw new Error('Choose a .proto file under 2 MB.');
      const proto = parseProto(text);
      if (!proto.services.length) throw new Error('That .proto file has no service to call.');
      const id = newId();
      await fs.mkdir(dirs.protos, {recursive: true});
      await fs.writeFile(path.join(dirs.protos, id + '.proto'), text);
      await writeJson(path.join(dirs.protos, id + '.json'), {name: String(name ?? 'service.proto').slice(0, 120)});
      return {id, name, services: viewServices(proto), missingImports: proto.imports};
    },
    async grpcProtos() {
      const out = [];
      for (const f of (await fs.readdir(dirs.protos).catch(() => [])).filter(n => n.endsWith('.proto'))) {
        const id = f.slice(0, -6);
        try { const proto = parseProto(await fs.readFile(path.join(dirs.protos, f), 'utf8')); const meta = await readJson(path.join(dirs.protos, id + '.json')).catch(() => ({name: f})); out.push({id, name: meta.name, services: viewServices(proto), missingImports: proto.imports}); } catch (error) { out.push({id, name: f, error: error.message, services: []}); }
      }
      return out;
    },
    async grpcRemove({id}) { await fs.rm(path.join(dirs.protos, idOf(id) + '.proto'), {force: true}); await fs.rm(path.join(dirs.protos, id + '.json'), {force: true}); return {removed: true}; },
    async grpcSample({protoId, method}) {
      const proto = parseProto(await fs.readFile(path.join(dirs.protos, idOf(protoId) + '.proto'), 'utf8'));
      const m = proto.services.flatMap(s => s.methods).find(x => x.path === method);
      if (!m) throw new Error('That method is not in the .proto file.');
      const sample = sampleMessage(proto, m.requestType, m.path.slice(1).split('/')[0].split('.').slice(0, -1).join('.'));
      return {request: JSON.stringify(m.clientStream ? [sample] : sample, null, 2)};
    },
    async grpcCall({protoId, address, method, request, metadata, environmentId, timeoutMs}) {
      const proto = parseProto(await fs.readFile(path.join(dirs.protos, idOf(protoId) + '.proto'), 'utf8').catch(() => { throw new Error('That .proto file is no longer loaded.'); }));
      const env = await getEnvironment(environmentId, {reveal: true});
      const scope = createScope({environment: env?.values ?? []});
      const target = scope.resolve(String(address ?? '')).trim().replace(/^grpc:\/\//i, 'http://').replace(/^grpcs:\/\//i, 'https://');
      if (!/^https?:\/\/[^/]+$/i.test(target.replace(/\/$/, ''))) throw new Error('Type the server as host:port with http:// (plain) or https:// (TLS).');
      let body; try { body = JSON.parse(scope.resolve(String(request ?? '{}')) || '{}'); } catch { throw new Error('The request is not valid JSON.'); }
      const meta = Array.isArray(metadata) ? metadata.filter(h => h?.key && !h.disabled).map(h => ({key: scope.resolve(String(h.key)), value: scope.resolve(String(h.value ?? ''))})) : [];
      const out = await grpcCall({address: target.replace(/\/$/, ''), proto, method, request: body, metadata: meta, timeoutMs: Number.isInteger(timeoutMs) ? Math.min(Math.max(timeoutMs, 1000), 600000) : 30000});
      const lists = [env?.values ?? []];
      const scrub = t => maskResult({logs: [{text: t}], errors: [], tests: []}, lists).logs[0].text;
      const safe = {...out, message: scrub(out.message), response: out.response && JSON.parse(scrub(JSON.stringify(out.response))), responses: out.responses.map(r => ({at: r.at, message: JSON.parse(scrub(JSON.stringify(r.message)))})), headers: JSON.parse(scrub(JSON.stringify(out.headers))), trailers: undefined, address: scrub(target)};
      history.unshift({at: new Date().toISOString(), name: method, method: 'gRPC', url: safe.address + method, code: out.statusName, time: out.time, error: out.status ? safe.message || out.statusName : null}); history.splice(200);
      return safe;
    },
    async grpcOpen({protoId, address, method, metadata, environmentId}) {
      if (sessions.size >= 20) throw new Error('Close a connection first: at most 20 can be open.');
      const proto = parseProto(await fs.readFile(path.join(dirs.protos, idOf(protoId) + '.proto'), 'utf8').catch(() => { throw new Error('That .proto file is no longer loaded.'); }));
      const env = await getEnvironment(environmentId, {reveal: true});
      const scope = createScope({environment: env?.values ?? []});
      const target = scope.resolve(String(address ?? '')).trim().replace(/^grpc:\/\//i, 'http://').replace(/^grpcs:\/\//i, 'https://').replace(/\/$/, '');
      if (!/^https?:\/\/[^/]+$/i.test(target)) throw new Error('Type the server as host:port with http:// (plain) or https:// (TLS).');
      const meta = Array.isArray(metadata) ? metadata.filter(h => h?.key && !h.disabled).map(h => ({key: scope.resolve(String(h.key)), value: scope.resolve(String(h.value ?? ''))})) : [];
      const lists = [env?.values ?? []], scrub = t => maskResult({logs: [{text: t}], errors: [], tests: []}, lists).logs[0].text;
      const sessionId = newId();
      const onEvent = e => emit({type: 'realtime', sessionId, ...(e.entry ? {entry: {...e.entry, data: typeof e.entry.data === 'string' ? scrub(e.entry.data) : e.entry.data}} : e)});
      const s = openGrpcStream({address: target, proto, method: String(method ?? ''), metadata: meta, onEvent});
      sessions.set(sessionId, {s, kind: 'grpc', url: scrub(s.url), scrub});
      return {sessionId, kind: 'grpc', url: scrub(s.url), clientStream: s.clientStream};
    },
    async grpcEnd({sessionId}) { const x = sessions.get(sessionId); if (!x || x.kind !== 'grpc') throw new Error('That gRPC call is closed.'); x.s.end(); return {ended: true}; },
    async history() { return history; },
    async clearHistory() { history.length = 0; return {cleared: true}; }
  };

  const viewServices = proto => proto.services.map(s => ({name: s.name, methods: s.methods.map(m => ({name: m.name, path: m.path, requestType: m.requestType, responseType: m.responseType, streaming: m.clientStream || m.serverStream, clientStream: m.clientStream, serverStream: m.serverStream}))}));

  async function persistEnv(env, scope, finalEnv) {
    const values = finalEnv ? finalEnv.values : [...scope.maps.environment].map(([key, value]) => ({key, value}));
    const secrets = new Set(env.values.filter(v => v.type === 'secret').map(v => v.key));
    await handlers.saveEnvironment({environment: {id: env.id, name: env.name, values: values.map(v => ({key: v.key, value: v.value, ...(secrets.has(v.key) ? {type: 'secret'} : {})}))}});
  }
  async function persistCollectionVars(id, collection, scope) {
    const before = JSON.stringify(collection.variable ?? []);
    const secrets = new Set((collection.variable ?? []).filter(v => v.type === 'secret').map(v => v.key));
    const next = [...scope.maps.collection].map(([key, value]) => ({key, value, ...(secrets.has(key) ? {type: 'secret'} : {})}));
    if (JSON.stringify(next) !== before) { collection.variable = next; await writeJson(path.join(dirs.collections, id + '.json'), collection); }
  }

  return {
    async dispatch(action, payload) {
      if (!API_ACTIONS.includes(action)) throw new Error('Unsupported API machine request.');
      const p = payload ?? {};
      if (!plain(p) || Object.keys(p).some(k => !KEYS[action].includes(k))) throw new Error('Unsupported API machine request.');
      return handlers[action](p);
    },
    async close() { await proxy?.close(); proxy = null; for (const j of containerJobs.values()) j.controller.abort(); for (const x of sessions.values()) x.s.close(); sessions.clear(); for (const m of mocks.values()) await m.mock.close().catch(() => {}); mocks.clear(); for (const j of jobs.values()) j.controller.abort(); },
    waitFor: jobId => jobs.get(jobId)?.promise
  };
}
