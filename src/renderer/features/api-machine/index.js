import {createKit, errorText} from '../studio-kit.js';

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];
const REQ_TABS = [['params', 'Params', '參數'], ['auth', 'Authorization', '授權'], ['headers', 'Headers', '標頭'], ['body', 'Body', '內容'], ['scripts', 'Scripts', '腳本'], ['settings', 'Settings', '設定']];
const RES_TABS = [['body', 'Body', '內容'], ['headers', 'Headers', '標頭'], ['tests', 'Tests', '測試'], ['code', 'Code', '程式碼'], ['console', 'Console', '主控台']];
const AUTH = [['inherit', 'Inherit from parent', '跟上層'], ['noauth', 'No auth', '無授權'], ['bearer', 'Bearer token', 'Bearer 權杖'], ['basic', 'Basic', 'Basic'], ['apikey', 'API key', 'API 金鑰'], ['oauth2', 'OAuth 2.0 access token', 'OAuth 2.0 存取權杖'], ['oauth1', 'OAuth 1.0', 'OAuth 1.0'], ['digest', 'Digest', 'Digest'], ['awsv4', 'AWS Signature', 'AWS 簽章'], ['jwt', 'JWT bearer', 'JWT bearer']];
const AUTH_FIELDS = {bearer: ['token'], basic: ['username', 'password'], apikey: ['key', 'value', 'in'], oauth2: ['accessToken', 'headerPrefix'], oauth1: ['consumerKey', 'consumerSecret', 'token', 'tokenSecret', 'signatureMethod'], digest: ['username', 'password'], awsv4: ['accessKey', 'secretKey', 'sessionToken', 'region', 'service'], jwt: ['algorithm', 'secret', 'payload', 'headerPrefix']};
const BODY = [['none', 'None', '冇'], ['raw', 'Raw', '原始'], ['urlencoded', 'Form URL encoded', '表單 URL 編碼'], ['formdata', 'Form data', '表單資料'], ['graphql', 'GraphQL', 'GraphQL']];
const RAW_LANG = [['json', 'JSON'], ['text', 'Text'], ['xml', 'XML'], ['html', 'HTML'], ['javascript', 'JavaScript']];
const size = n => n >= 1 << 20 ? (n / (1 << 20)).toFixed(1) + ' MB' : n >= 1024 ? (n / 1024).toFixed(1) + ' KB' : n + ' B';
const rawUrl = url => typeof url === 'string' ? url : url?.raw ?? '';
const scriptOf = (events, listen) => (events ?? []).filter(e => e.listen === listen).map(e => [].concat(e.script?.exec ?? []).join('\n')).join('\n');
const setScript = (item, listen, text) => { item.event = (item.event ?? []).filter(e => e.listen !== listen); if (text.trim()) item.event.push({listen, script: {type: 'text/javascript', exec: text.split('\n')}}); };

/**
 * API machine: Postman-compatible requests, collections, environments, scripts, runner, mocks, imports and snippets.
 * Every request is sent by the main process; secret values never come to this page.
 */
export function mountApiMachine(root, {request, subscribe, confirmDestructive, getLanguage = () => 'en', subscribeLanguage, browser = false, queue} = {}) {
  if (typeof request !== 'function') throw new Error('The API machine host is required.');
  const kit = createKit(root, {getLanguage, subscribeLanguage});
  const {tr, plain, el} = kit;
  const state = {list: [], envs: [], languages: [], collection: null, collectionId: null, requestId: null, draft: null, dirty: false, envId: '', reqTab: 'params', resTab: 'body', result: null, snippetLang: 'curl', snippet: null,
    run: null, runRows: [], data: null, iterations: '', mocks: [], proxy: {running: false, captured: []}, ssh: {host: '', port: '22', mode: 'auto'}, grpc: {protos: [], protoId: '', method: '', address: '', request: '{}', metadata: [], result: null}, container: null, containerLines: [], network: 'bridge', live: {kind: 'websocket', url: '', extra: '', message: '', event: '', sessions: [], open: null, log: []}, query: '', busy: false, message: '', tone: '', envEdit: null, history: []};
  let alive = true, stopEvents = null;
  const section = plain('section', 'studio-suite api-machine');
  root.append(section);
  const say = (message, tone = '') => { state.message = message; state.tone = tone; const node = section.querySelector('[data-role="status"]'); if (node) { node.textContent = message; if (tone) node.dataset.tone = tone; else delete node.dataset.tone; } };
  // Queue instead of wait. With a queue (the website workspace passes one), an action pressed while another job of this
  // tool runs joins the queue instead of being greyed out or ignored, names that job and starts by itself after it.
  const queued = typeof queue?.enqueue === 'function';
  /** Options for an edit that must not change the work while a job uses it: it stays off until the job ends. */
  const busyOnly = () => ({disabled: state.busy, why: tr('Wait for the current job to finish. This turns on by itself.', '等目前嘅工作完成，呢個會自動開啟。')});
  /** Options for a control that is off only while a job runs (and for its other real reason, `other`, with `why`). */
  const busyGate = (other = false, why) => ({disabled: (state.busy && !queued) || Boolean(other), queueable: state.busy && queued && !other, why: other ? why : undefined});
  const kitButton = kit.button;
  kit.button = (en, yue, onClick, options = {}) => {
    const node = kitButton(en, yue, onClick, options);
    if (options.why && node.disabled) node.dataset.disabledReason = options.why;
    if (options.queueable) { node.dataset.queueMode = 'true'; node.dataset.queueText = queue.queueLabel(); node.title = queue.hint(); }
    return node;
  };
  async function act(label, work, options = {}) {
    const {quiet = false} = options;
    if (state.busy) {
      if (queued) { const entry = queue.enqueue({label: label || tr('Refresh', '重新整理'), run: () => act(label, work, options)}); say(tr('Queued: ', '已排隊：') + entry.label + ' · ' + queue.text('runsAfter', {job: entry.blocker, place: queue.queue.place(entry.id)})); }
      return;
    }
    state.busy = true; queue?.started?.(label); let failed = false; if (!quiet) say(tr('Working: ', '處理中：') + label); render();
    try { const out = await work(); say(out?.detail ?? (quiet ? state.message : '')); }
    catch (error) { failed = true; say(errorText(error), 'error'); }
    finally { state.busy = false; if (alive) render(); queue?.ended?.(failed); }
  }
  const readOnly = () => !!state.collection?.readOnly;

  async function load() {
    try { [state.list, state.envs, state.languages, state.mocks, state.live.sessions, state.proxy, state.grpc.protos] = await Promise.all([request('list'), request('environments'), request('languages'), request('mocks'), request('sessions'), request('proxyStatus'), request('grpcProtos')]); if (!Array.isArray(state.grpc.protos)) state.grpc.protos = []; state.grpc.protoId ||= state.grpc.protos[0]?.id ?? ''; if (!state.proxy || !Array.isArray(state.proxy.captured)) state.proxy = {running: false, captured: []}; if (!Array.isArray(state.live.sessions)) state.live.sessions = []; if (!state.collectionId && state.list[0]) await openCollection(state.list[0].id); }
    catch (error) { say(errorText(error), 'error'); }
    if (alive) render();
  }
  async function openCollection(id) { state.collection = await request('collection', {id}); state.collectionId = id; state.requestId = null; state.draft = null; state.result = null; state.snippet = null; state.dirty = false; }
  function walk(items, folders, out) { for (const it of items ?? []) { if (it.item) { out.push({folder: true, name: it.name, depth: folders.length, folders}); walk(it.item, [...folders, it.name], out); } else out.push({item: it, depth: folders.length, folders}); } return out; }
  function findItem(items, id) { for (const it of items ?? []) { if (it.id === id) return it; const f = it.item && findItem(it.item, id); if (f) return f; } return null; }
  function pick(id) { const it = findItem(state.collection.item, id); state.requestId = id; state.draft = structuredClone(it); state.draft.request.url = typeof it.request.url === 'string' ? {raw: it.request.url} : it.request.url; state.result = null; state.snippet = null; state.dirty = false; }

  async function save() {
    if (readOnly()) throw new Error(tr('The example collection is read-only. Use Make a copy to change it.', '示範集合唯讀，用「複製一份」先可以改。'));
    const c = structuredClone(state.collection);
    const target = findItem(c.item, state.requestId);
    Object.assign(target, structuredClone(state.draft));
    const saved = await request('saveCollection', {collection: c});
    state.collection = saved.collection; state.collectionId = saved.id; state.dirty = false;
    state.list = await request('list');
    return {detail: tr('Saved.', '已儲存。')};
  }
  async function send() {
    const out = await request('send', {collectionId: state.collectionId, requestId: state.requestId, request: state.draft.request, environmentId: state.envId || undefined});
    state.result = out; state.resTab = out.tests.length && out.tests.some(t => !t.passed) ? 'tests' : 'body';
    if (!readOnly()) { state.collection = await request('collection', {id: state.collectionId}); }
    state.envs = await request('environments');
    return {detail: out.response ? out.response.code + ' ' + out.response.status + ' · ' + out.response.time + ' ms' : out.errors[0] ?? ''};
  }

  function onEvent(event) {
    if (!alive || !event) return;
    if (event.type === 'run-result' && state.run?.jobId === event.jobId) { state.runRows.push(event.result); state.run.done = event.done; render(); }
    else if (event.type === 'run-done' && state.run?.jobId === event.jobId) { state.run.state = event.state; state.run.stats = event.stats; say(event.error ?? (tr('Run ', '運行') + (event.state === 'cancelled' ? tr('cancelled', '已取消') : tr('finished', '完成')) + ': ' + event.stats.requests + tr(' requests, ', ' 個請求，') + event.stats.failedTests + tr(' failed tests.', ' 個測試失敗。')), event.stats?.failedTests || event.error ? 'warning' : ''); void request('environments').then(e => { state.envs = e; render(); }); render(); }
    else if (event.type === 'realtime') {
      if (event.sessionId === state.live.open && event.entry) { state.live.log.push(event.entry); if (state.live.log.length > 500) state.live.log.splice(0, state.live.log.length - 500); }
      if (event.type === 'realtime' && event.state) void request('sessions').then(x => { state.live.sessions = x; render(); });
      else render();
    }
    else if (event.type === 'proxy-capture') { state.proxy.captured.push(event.entry); if (state.proxy.captured.length > 200) state.proxy.captured.shift(); render(); }
    else if (event.type === 'container-line' && state.container?.jobId === event.jobId) { state.containerLines.push(event.line); if (state.containerLines.length > 1000) state.containerLines.shift(); render(); }
    else if (event.type === 'container-done' && state.container?.jobId === event.jobId) { state.container.state = event.state; say(event.error ?? (tr('Remote run ', '遠端運行') + {passed: tr('passed', '通過'), failed: tr('had failures', '有失敗'), cancelled: tr('was cancelled', '已取消'), error: tr('could not run', '運行唔到')}[event.state] + tr('. The log file is kept.', '。記錄檔會保留。')), event.state === 'passed' ? '' : 'warning'); render(); }
    else if (event.type === 'mock-hit') void request('mocks').then(m => { state.mocks = m; render(); });
  }

  // ---- left column ----
  function renderCollections(host) {
    const nav = el('nav', {class: 'am-nav', 'aria-label': tr('Collections', '集合')});
    const pickRow = plain('div', 'studio-row');
    pickRow.append(kit.select('Collection', '集合', state.list.map(c => [c.id, c.name + (c.readOnly ? tr(' (read-only example)', '（唯讀示範）') : '')]), state.collectionId ?? '', id => act(tr('opening', '開啟中'), () => openCollection(id), {quiet: true})));
    nav.append(pickRow);
    const tools = plain('div', 'studio-row');
    tools.append(
      kit.button('New collection', '新集合', () => act(tr('creating', '建立中'), async () => { const s = await request('saveCollection', {collection: {info: {name: tr('New collection', '新集合'), schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json'}, item: [{name: tr('New request', '新請求'), request: {method: 'GET', url: 'https://'}}]}}); state.list = await request('list'); await openCollection(s.id); pick(state.collection.item[0].id); }), {icon: 'add', ...busyGate()}),
      kit.button('Import', '匯入', () => act(tr('importing', '匯入中'), async () => { const r = await request('chooseImport'); if (r.chosen === false) return; state.list = await request('list'); state.envs = await request('environments'); if (r.kind === 'collection') await openCollection(r.id); return {detail: (r.kind === 'collection' ? tr('Imported ', '已匯入 ') + r.name + ' · ' + r.requests + tr(' requests', ' 個請求') : tr('Imported the environment.', '已匯入環境。')) + (r.dropped.length ? tr(' Not carried over: ', ' 冇帶過嚟：') + r.dropped.join('; ') : '')}; }), {icon: 'upload', ...busyGate()}));
    if (readOnly()) tools.append(kit.button('Make a copy', '複製一份', () => act(tr('copying', '複製中'), async () => { const s = await request('copyExample'); state.list = await request('list'); await openCollection(s.id); return {detail: tr('Copied. This copy is yours to change.', '已複製。呢份可以隨便改。')}; }), {variant: 'primary', icon: 'copy', ...busyGate()}));
    else if (state.collectionId) tools.append(kit.button('Delete collection', '刪除集合', () => act(tr('deleting', '刪除中'), async () => {
      if (typeof confirmDestructive === 'function' && await confirmDestructive('desktop.api-collection-delete', '“' + state.collection.info.name + tr('” and all its requests are deleted from this computer.', '」同入面所有請求會由呢部電腦刪除。')) !== true) return {detail: tr('Kept the collection.', '保留咗集合。')};
      await request('deleteCollection', {id: state.collectionId}); state.list = await request('list'); await openCollection(state.list[0].id);
    }), {icon: 'delete', variant: 'text', ...busyGate()}));
    nav.append(tools);
    const search = kit.textField('Search requests (regular expressions allowed)', '搜尋請求（可以用正規表達式）', state.query, v => { state.query = v; renderTree(list); });
    nav.append(search);
    const list = el('ul', {class: 'am-tree', role: 'tree', 'aria-label': tr('Requests', '請求')});
    renderTree(list);
    nav.append(list);
    if (state.collection && !readOnly()) nav.append(kit.button('Add request', '加請求', () => act(tr('adding', '加入中'), async () => { const c = structuredClone(state.collection); c.item.push({name: tr('New request', '新請求'), request: {method: 'GET', url: '{{base_url}}/'}}); const s = await request('saveCollection', {collection: c}); state.collection = s.collection; pick(s.collection.item.at(-1).id); }), {icon: 'add', variant: 'text', ...busyGate()}));
    host.append(nav);
  }
  function renderTree(list) {
    list.replaceChildren();
    if (!state.collection) return;
    let re = null; try { re = state.query ? new RegExp(state.query, 'i') : null; } catch { re = null; }
    for (const row of walk(state.collection.item, [], [])) {
      if (row.folder) { if (!state.query) { const li = el('li', {role: 'treeitem', 'aria-expanded': 'true', class: 'am-folder'}, [row.name]); li.style.paddingInlineStart = (8 + row.depth * 14) + 'px'; list.append(li); } continue; }
      const text = row.item.request.method + ' ' + row.item.name + ' ' + rawUrl(row.item.request.url);
      if (state.query && !(re ? re.test(text) : text.toLowerCase().includes(state.query.toLowerCase()))) continue;
      const li = el('li', {role: 'treeitem', 'aria-selected': String(state.requestId === row.item.id)});
      const b = el('button', {class: 'am-req', 'aria-current': state.requestId === row.item.id ? 'page' : 'false'}, []);
      b.style.paddingInlineStart = (8 + row.depth * 14) + 'px';
      const m = plain('span', 'am-method', row.item.request.method); m.dataset.method = row.item.request.method;
      b.append(m, plain('span', '', row.item.name));
      b.addEventListener('click', () => { if (state.dirty && !readOnly()) say(tr('Unsaved changes in the previous request were left unsaved.', '上一個請求有未儲存嘅更改。'), 'warning'); pick(row.item.id); render(); });
      li.append(b); list.append(li);
    }
  }

  // ---- request editor ----
  const touch = () => { state.dirty = true; const save = section.querySelectorAll('[data-role="save"]')[0]; if (save && !state.busy) save.disabled = false; };
  function kvTable(rows, onChange, {label, fileRows = false}) {
    const box = el('div', {class: 'am-kv', role: 'table', 'aria-label': label});
    rows.forEach((row, i) => {
      const line = el('div', {class: 'am-kv-row', role: 'row'});
      line.append(kit.toggle('Use', '用', !row.disabled, v => { row.disabled = !v; onChange(); }));
      line.append(kit.textField('Key', '鍵', row.key, v => { row.key = v; onChange(false); }));
      if (fileRows) line.append(kit.select('Type', '類型', [['text', tr('Text', '文字')], ['file', tr('File path', '檔案路徑')]], row.type ?? 'text', v => { row.type = v; onChange(); }));
      line.append(kit.textField(row.type === 'file' ? 'File path' : 'Value', row.type === 'file' ? '檔案路徑' : '值', row.type === 'file' ? [].concat(row.src ?? '')[0] ?? '' : row.value ?? '', v => { if (row.type === 'file') row.src = v; else row.value = v; onChange(false); }));
      line.append(kit.button('Remove', '移除', () => { rows.splice(i, 1); onChange(); }, {icon: 'remove', variant: 'text'}));
      box.append(line);
    });
    box.append(kit.button('Add a row', '加一行', () => { rows.push({key: '', value: ''}); onChange(); }, {icon: 'add', variant: 'text'}));
    return box;
  }
  function syncQueryToUrl() {
    const url = state.draft.request.url;
    const base = (url.raw ?? '').split('?')[0];
    const q = (url.query ?? []).filter(p => !p.disabled && p.key).map(p => p.key + (p.value == null ? '' : '=' + p.value)).join('&');
    url.raw = base + (q ? '?' + q : '');
  }
  function syncUrlToQuery(raw) {
    const url = state.draft.request.url; url.raw = raw;
    const qi = raw.indexOf('?');
    const disabled = (url.query ?? []).filter(p => p.disabled);
    url.query = [...(qi < 0 ? [] : raw.slice(qi + 1).split('&').filter(Boolean).map(p => { const e = p.indexOf('='); return e < 0 ? {key: p, value: null} : {key: p.slice(0, e), value: p.slice(e + 1)}; })), ...disabled];
    delete url.host; delete url.path; delete url.protocol;
  }
  function renderRequest(host) {
    const d = state.draft, r = d.request;
    const box = el('section', {class: 'am-request', 'aria-label': tr('Request', '請求')});
    const name = kit.textField('Request name', '請求名稱', d.name, v => { d.name = v; touch(); });
    const line = plain('div', 'am-urlbar');
    line.append(kit.select('Method', '方法', [...new Set([...METHODS, r.method])].map(m => [m, m]), r.method, v => { r.method = v; touch(); render(); }));
    const url = kit.textField('URL', '網址', rawUrl(r.url), v => { syncUrlToQuery(v); touch(); });
    url.classList?.add?.('am-url');
    url.addEventListener('keydown', event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); void act(tr('sending', '傳送中'), send); } });
    line.append(url, kit.button('Send', '傳送', () => act(tr('sending', '傳送中'), send), {variant: 'primary', icon: 'send', ...busyGate(), title: 'Ctrl+Enter'}));
    if (!readOnly()) { const saveButton = kit.button('Save', '儲存', () => act(tr('saving', '儲存中'), save), {icon: 'save', ...busyGate(!state.dirty, tr('There are no unsaved changes to save.', '冇未儲存嘅改動。'))}); saveButton.dataset.role = 'save'; line.append(saveButton); }
    box.append(name, line);
    const tabs = el('div', {class: 'am-tabs', role: 'tablist', 'aria-label': tr('Request parts', '請求部分')});
    for (const [id, en, yue] of REQ_TABS) { const t = el('button', {role: 'tab', 'aria-selected': String(state.reqTab === id), tabindex: state.reqTab === id ? '0' : '-1'}, [tr(en, yue)]); t.addEventListener('click', () => { state.reqTab = id; render(); }); tabs.append(t); }
    box.append(tabs);
    const panel = el('div', {class: 'am-panel', role: 'tabpanel'});
    if (state.reqTab === 'params') { r.url.query ??= []; panel.append(kvTable(r.url.query, (re = true) => { syncQueryToUrl(); touch(); if (re) render(); }, {label: tr('Query parameters', '查詢參數')})); if ((r.url.variable ?? []).length) { panel.append(plain('h4', '', tr('Path variables', '路徑變數'))); panel.append(kvTable(r.url.variable, (re = true) => { touch(); if (re) render(); }, {label: tr('Path variables', '路徑變數')})); } }
    if (state.reqTab === 'headers') { r.header ??= []; panel.append(kvTable(r.header, (re = true) => { touch(); if (re) render(); }, {label: tr('Headers', '標頭')})); }
    if (state.reqTab === 'auth') {
      const type = r.auth?.type ?? 'inherit';
      panel.append(kit.select('Type', '類型', AUTH.map(([id, en, yue]) => [id, tr(en, yue)]), type, v => { r.auth = v === 'inherit' ? undefined : {type: v, [v]: (AUTH_FIELDS[v] ?? []).map(key => ({key, value: ''}))}; touch(); render(); }));
      const fields = AUTH_FIELDS[type] ?? [];
      const list = r.auth?.[type] ?? [];
      for (const key of fields) {
        const row = list.find(x => x.key === key) ?? (list.push({key, value: ''}), list.at(-1));
        if (key === 'in') panel.append(kit.select('Add to', '加到', [['header', tr('Header', '標頭')], ['query', tr('Query', '查詢')]], row.value || 'header', v => { row.value = v; touch(); }));
        else panel.append(kit.textField(key, key, row.value ?? '', v => { row.value = v; touch(); }, {hint: tr('Use {{variable}} for keys and tokens so they stay out of the collection.', '金鑰同權杖用 {{變數}}，咁佢哋就唔會存喺集合入面。')}));
      }
      if (type === 'inherit') panel.append(plain('p', 'studio-lede', tr('Uses the authorization of the folder or collection above it.', '用上層資料夾或者集合嘅授權。')));
    }
    if (state.reqTab === 'body') {
      const mode = r.body?.mode ?? 'none';
      panel.append(kit.select('Body type', '內容類型', BODY.map(([id, en, yue]) => [id, tr(en, yue)]), mode, v => { r.body = v === 'none' ? undefined : {mode: v, ...(v === 'raw' ? {raw: '', options: {raw: {language: 'json'}}} : v === 'graphql' ? {graphql: {query: '', variables: ''}} : {[v]: []})}; touch(); render(); }));
      if (mode === 'raw') { panel.append(kit.select('Language', '語言', RAW_LANG, r.body.options?.raw?.language ?? 'text', v => { r.body.options = {raw: {language: v}}; touch(); }), kit.textField('Body', '內容', r.body.raw ?? '', v => { r.body.raw = v; touch(); }, {multiline: true, rows: 10})); }
      if (mode === 'urlencoded' || mode === 'formdata') { r.body[mode] ??= []; panel.append(kvTable(r.body[mode], (re = true) => { touch(); if (re) render(); }, {label: tr('Form fields', '表單欄位'), fileRows: mode === 'formdata'})); }
      if (mode === 'graphql') panel.append(kit.textField('Query', '查詢', r.body.graphql.query ?? '', v => { r.body.graphql.query = v; touch(); }, {multiline: true, rows: 8}), kit.textField('Variables (JSON)', '變數（JSON）', r.body.graphql.variables ?? '', v => { r.body.graphql.variables = v; touch(); }, {multiline: true, rows: 4}));
    }
    if (state.reqTab === 'scripts') {
      panel.append(kit.textField('Pre-request script', '請求前腳本', scriptOf(d.event, 'prerequest'), v => { setScript(d, 'prerequest', v); touch(); }, {multiline: true, rows: 6}));
      panel.append(kit.textField('Post-response script (tests)', '回應後腳本（測試）', scriptOf(d.event, 'test'), v => { setScript(d, 'test', v); touch(); }, {multiline: true, rows: 8}));
      panel.append(plain('p', 'studio-lede', tr('Scripts use the Postman pm API (pm.test, pm.expect, pm.environment, pm.response…). They run in a sandbox with no files, network or app access, and stop after 5 seconds.', '腳本用 Postman 嘅 pm API（pm.test、pm.expect、pm.environment、pm.response…）。佢哋喺沙盒運行，冇檔案、網絡或者程式存取，5 秒後會停。')));
    }
    if (state.reqTab === 'settings') {
      d.protocolProfileBehavior ??= {};
      panel.append(kit.toggle('Follow redirects', '跟住轉址', d.protocolProfileBehavior.followRedirects !== false, v => { d.protocolProfileBehavior.followRedirects = v; touch(); }));
      panel.append(kit.textField('Most redirects', '最多轉址次數', String(d.protocolProfileBehavior.maxRedirects ?? 10), v => { const n = Number(v); if (Number.isInteger(n) && n >= 0 && n <= 50) { d.protocolProfileBehavior.maxRedirects = n; touch(); } }, {type: 'number'}));
    }
    box.append(panel);
    host.append(box);
  }

  // ---- response ----
  function renderResponse(host) {
    const box = el('section', {class: 'am-response', 'aria-label': tr('Response', '回應')});
    const res = state.result;
    const head = plain('div', 'studio-row');
    head.append(plain('h3', '', tr('Response', '回應')));
    if (res?.response) { const code = plain('span', 'am-code', res.response.code + ' ' + res.response.status); code.dataset.ok = String(res.response.code < 400); head.append(code, plain('span', 'am-meta', res.response.time + ' ms · ' + size(res.response.size) + (res.response.redirects.length ? ' · ' + res.response.redirects.length + tr(' redirects', ' 次轉址') : ''))); }
    box.append(head);
    if (!res) { box.append(plain('p', 'studio-lede', tr('Send the request to see the response. Ctrl+Enter in the URL sends it too.', '傳送請求就會見到回應。喺網址按 Ctrl+Enter 都得。'))); }
    for (const e of res?.errors ?? []) { const a = plain('div', 'am-alert', e); a.setAttribute('role', 'alert'); box.append(a); }
    if (res?.request?.missing?.length) box.append(plain('p', 'am-warn', tr('Not set in any scope: ', '冇喺任何範圍設定：') + res.request.missing.map(n => '{{' + n + '}}').join(', ')));
    const tabs = el('div', {class: 'am-tabs', role: 'tablist', 'aria-label': tr('Response parts', '回應部分')});
    for (const [id, en, yue] of RES_TABS) { const label = id === 'tests' && res?.tests.length ? tr(en, yue) + ' ' + res.tests.filter(t => t.passed).length + '/' + res.tests.length : tr(en, yue); const t = el('button', {role: 'tab', 'aria-selected': String(state.resTab === id), tabindex: state.resTab === id ? '0' : '-1'}, [label]); t.addEventListener('click', () => { state.resTab = id; render(); if (id === 'code' && !state.snippet) void loadSnippet(); }); tabs.append(t); }
    box.append(tabs);
    const panel = el('div', {class: 'am-panel', role: 'tabpanel'});
    if (state.resTab === 'body' && res?.response) {
      let text = res.response.text ?? '';
      try { if (/json/i.test(res.response.headers.find(h => /^content-type$/i.test(h.key))?.value ?? '')) text = JSON.stringify(JSON.parse(text), null, 2); } catch { /* shown as sent */ }
      const pre = plain('pre', 'am-body', res.response.binary ? tr('Binary content, ', '二進位內容，') + size(res.response.size) + '.' : text || tr('(empty body)', '（空內容）'));
      pre.tabIndex = 0; panel.append(pre);
      if (res.response.truncated) panel.append(plain('p', 'am-warn', tr('Only the first 50 MB were kept.', '只保留頭 50 MB。')));
      panel.append(kit.button('Copy body', '複製內容', async () => { try { await navigator.clipboard.writeText(text); say(tr('Copied.', '已複製。')); } catch { say(tr('The clipboard is not available.', '剪貼簿用唔到。'), 'error'); } }, {icon: 'copy', variant: 'text'}));
    }
    if (state.resTab === 'headers' && res?.response) { const dl = el('dl', {class: 'am-facts'}); for (const h of res.response.headers) dl.append(el('dt', {}, [h.key]), el('dd', {}, [h.value])); panel.append(dl); }
    if (state.resTab === 'tests') { const ul = el('ul', {class: 'am-tests', 'aria-label': tr('Test results', '測試結果')}); for (const t of res?.tests ?? []) { const li = plain('li', '', t.name + (t.passed ? '' : ' · ' + (t.error ?? ''))); li.dataset.ok = String(t.passed); ul.append(li); } if (!res?.tests.length) panel.append(plain('p', 'studio-lede', tr('No tests ran. Add pm.test(…) in the post-response script.', '冇測試運行。喺回應後腳本加 pm.test(…)。'))); panel.append(ul); }
    if (state.resTab === 'console') { const pre = plain('pre', 'am-body', (res?.logs ?? []).map(l => '[' + l.level + '] ' + l.text).join('\n') || tr('Nothing was logged.', '冇記錄。')); panel.append(pre); }
    if (state.resTab === 'code') {
      panel.append(kit.select('Language', '語言', state.languages.map(l => [l.id, l.label]), state.snippetLang, v => { state.snippetLang = v; void loadSnippet(); }));
      panel.append(plain('pre', 'am-body', state.snippet?.code ?? tr('Making the snippet…', '整緊程式碼…')));
      if (state.snippet?.variables.length) panel.append(plain('p', 'studio-lede', tr('Set these first: ', '先設定：') + state.snippet.variables.map(v => v.env).join(', ') + tr('. Keys stay names, so the snippet is safe to share.', '。金鑰只係名，所以可以放心分享。')));
      for (const n of state.snippet?.notes ?? []) panel.append(plain('p', 'am-warn', n));
      panel.append(kit.button('Copy code', '複製程式碼', async () => { try { await navigator.clipboard.writeText(state.snippet?.code ?? ''); say(tr('Copied.', '已複製。')); } catch { say(tr('The clipboard is not available.', '剪貼簿用唔到。'), 'error'); } }, {icon: 'copy', variant: 'text'}));
    }
    box.append(panel);
    host.append(box);
  }
  async function loadSnippet() { try { state.snippet = await request('snippet', {collectionId: state.collectionId, requestId: state.requestId, request: state.draft.request, language: state.snippetLang}); } catch (error) { state.snippet = {code: errorText(error), variables: [], notes: []}; } if (alive) render(); }

  // ---- environments, runner, mock ----
  function renderEnvironment(host) {
    const row = plain('div', 'studio-row am-envbar');
    row.append(kit.select('Environment', '環境', [['', tr('No environment', '冇環境')], ...state.envs.map(e => [e.id, e.name])], state.envId, v => { state.envId = v; render(); }));
    row.append(kit.button(state.envId ? 'Edit environment' : 'New environment', state.envId ? '編輯環境' : '新環境', () => { const e = state.envs.find(x => x.id === state.envId); state.envEdit = e ? structuredClone(e) : {name: tr('Local', '本機'), values: [{key: 'base_url', value: 'http://localhost:3000'}]}; render(); }, {icon: 'edit', variant: 'text', ...busyOnly()}));
    host.append(row);
    if (state.envEdit) {
      const e = state.envEdit, card = plain('div', 'am-card');
      card.append(plain('h3', '', tr('Environment', '環境')), kit.textField('Name', '名稱', e.name, v => { e.name = v; }));
      e.values.forEach((v, i) => {
        const line = plain('div', 'am-kv-row');
        line.append(kit.toggle('Use', '用', v.enabled !== false, x => { v.enabled = x; }), kit.textField('Variable', '變數', v.key, x => { v.key = x; }));
        line.append(kit.textField(v.type === 'secret' ? (v.isSet ? 'Secret (set; type to replace)' : 'Secret value') : 'Value', v.type === 'secret' ? (v.isSet ? '秘密（已設定；輸入就會取代）' : '秘密值') : '值', v.type === 'secret' ? '' : v.value ?? '', x => { v.value = x; }, {type: v.type === 'secret' ? 'password' : 'text'}));
        line.append(kit.toggle('Secret', '秘密', v.type === 'secret', x => { v.type = x ? 'secret' : 'default'; if (x) v.value = ''; render(); }), kit.button('Remove', '移除', () => { e.values.splice(i, 1); render(); }, {icon: 'remove', variant: 'text'}));
        card.append(line);
      });
      const actions = plain('div', 'studio-row');
      actions.append(
        kit.button('Add a variable', '加變數', () => { e.values.push({key: '', value: ''}); render(); }, {icon: 'add', variant: 'text'}),
        kit.button('Save environment', '儲存環境', () => act(tr('saving', '儲存中'), async () => { const s = await request('saveEnvironment', {environment: e}); state.envs = await request('environments'); state.envId = s.id; state.envEdit = null; return {detail: tr('Saved. Secret values are kept in Windows protected storage and never shown again.', '已儲存。秘密值存喺 Windows 受保護儲存，唔會再顯示。')}; }), {variant: 'primary', icon: 'save', ...busyGate()}),
        kit.button('Export environment', '匯出環境', () => act(tr('exporting', '匯出中'), async () => { const r = await request('saveExport', {environmentId: e.id, format: 'environment'}); return {detail: r.saved ? tr('Exported without secret values.', '已匯出，唔包秘密值。') : ''}; }), {icon: 'export', variant: 'text', ...busyGate(!e.id, tr('Save this environment first.', '請先儲存呢個環境。'))}),
        kit.button('Close', '關閉', () => { state.envEdit = null; render(); }, {icon: 'close', variant: 'text'}));
      if (e.id) actions.append(kit.button('Delete environment', '刪除環境', () => act(tr('deleting', '刪除中'), async () => { if (typeof confirmDestructive === 'function' && await confirmDestructive('desktop.api-environment-delete', '“' + e.name + tr('” and its saved values, secrets included, are deleted.', '」同佢儲存嘅值（包括秘密）會被刪除。')) !== true) return; await request('deleteEnvironment', {id: e.id}); state.envs = await request('environments'); state.envId = ''; state.envEdit = null; }), {icon: 'delete', variant: 'text', ...busyGate()}));
      card.append(actions);
      host.append(card);
    }
  }
  function renderRunner(host) {
    const card = plain('div', 'am-card am-runner');
    card.append(plain('h3', '', tr('Collection runner', '集合運行器')));
    const row = plain('div', 'studio-row');
    row.append(kit.textField('Iterations', '次數', state.iterations, v => { state.iterations = v; }, {type: 'number', hint: tr('Blank: one per data row, or one.', '留空：每行資料一次，或者一次。')}));
    row.append(kit.button(state.data ? 'Data: ' + state.data.name : 'Choose a data file', state.data ? '資料：' + state.data.name : '揀資料檔', () => act(tr('choosing', '揀緊'), async () => { const r = await request('chooseData'); if (r.chosen) state.data = r; }), {icon: 'table', variant: 'text', ...busyGate()}));
    if (state.data) row.append(kit.button('Clear data', '清除資料', () => { state.data = null; render(); }, {icon: 'close', variant: 'text'}));
    const running = state.run?.state === 'running';
    row.append(running
      ? kit.button('Stop the run', '停止運行', () => act(tr('stopping', '停止中'), () => request('cancel', {jobId: state.run.jobId})), {icon: 'stop'})
      : kit.button('Run collection', '運行集合', () => act(tr('starting the run', '開始運行'), async () => { const n = state.iterations ? Number(state.iterations) : undefined; const r = await request('run', {collectionId: state.collectionId, environmentId: state.envId || undefined, ...(n ? {iterations: n} : {}), ...(state.data ? {data: state.data.text, dataName: state.data.name} : {})}); state.run = {jobId: r.jobId, total: r.total, done: 0, state: 'running'}; state.runRows = []; }), {variant: 'primary', icon: 'play', ...busyGate(!state.collectionId, tr('Open or create a collection first.', '請先開啟或者建立集合。'))}));
    if (!browser) row.append(kit.select('Container network', '容器網絡', [['bridge', tr('Container network', '容器網絡')], ['host', tr('This computer\'s network', '呢部電腦嘅網絡')], ['none', tr('No network', '冇網絡')]], state.network, v => { state.network = v; }));
    if (!browser) row.append(state.container?.state === 'running'
      ? kit.button('Stop the container run', '停止容器運行', () => act(tr('stopping', '停止中'), () => request('cancel', {jobId: state.container.jobId})), {icon: 'stop'})
      : kit.button('Run in a disposable container', '喺用完即棄嘅容器運行', () => act(tr('starting the container', '開緊容器'), async () => { const n = state.iterations ? Number(state.iterations) : undefined; const r = await request('containerRun', {collectionId: state.collectionId, network: state.network, ...(state.envId ? {environmentId: state.envId} : {}), ...(n ? {iterations: n} : {}), ...(state.data ? {data: state.data.text, dataName: state.data.name} : {})}); state.container = {jobId: r.jobId, state: 'running'}; state.containerLines = []; }), {icon: 'play', variant: 'text', ...busyGate(!state.collectionId, tr('Open or create a collection first.', '請先開啟或者建立集合。'))}));
    card.append(row);
    const sshRow = plain('div', 'studio-row');
    sshRow.append(kit.textField('SSH host (user@name)', 'SSH 主機（user@name）', state.ssh.host, v => { state.ssh.host = v.trim(); }, {hint: tr('Key or agent sign-in only.', '只用金鑰或者代理登入。')}));
    sshRow.append(kit.textField('SSH port', 'SSH 埠', state.ssh.port, v => { state.ssh.port = v; }, {type: 'number'}));
    sshRow.append(kit.select('Run with', '用乜運行', [['auto', tr('Docker if running, else Node.js', '有 Docker 就用，否則用 Node.js')], ['docker', 'Docker'], ['node', 'Node.js']], state.ssh.mode, v => { state.ssh.mode = v; }));
    sshRow.append(kit.button('Run on the SSH host', '喺 SSH 主機運行', () => act(tr('starting on the host', '喺主機開始'), async () => {
      if (!state.ssh.host) throw new Error(tr('Type the SSH host first.', '先輸入 SSH 主機。'));
      const n = state.iterations ? Number(state.iterations) : undefined, port = Number(state.ssh.port) || 22;
      const r = await request('sshRun', {host: state.ssh.host, ...(port !== 22 ? {port} : {}), mode: state.ssh.mode, collectionId: state.collectionId, ...(state.envId ? {environmentId: state.envId} : {}), ...(n ? {iterations: n} : {}), ...(state.data ? {data: state.data.text, dataName: state.data.name} : {})});
      state.container = {jobId: r.jobId, state: 'running'}; state.containerLines = [];
    }), {icon: 'play', variant: 'text', ...busyGate(!state.collectionId || state.container?.state === 'running', !state.collectionId ? tr('Open or create a collection first.', '請先開啟或者建立集合。') : tr('A disposable container run is already going. Stop it or wait for it to end.', '用完即棄容器已經運行緊。請停止或者等佢完成。'))}));
    if (!browser) card.append(sshRow);
    else card.append(plain('p', 'am-meta', tr('Container runs, SSH host runs and the capture proxy run from the desktop app.', '容器運行、SSH 主機運行同擷取代理要喺桌面程式度用。')));
    const after = plain('div', 'studio-row');
    if (state.run && !running) after.append(kit.button('Export HAR', '匯出 HAR', () => act(tr('exporting', '匯出中'), async () => { const r = await request('saveExport', {format: 'har', jobId: state.run.jobId}); return {detail: r.saved ? tr('Exported with secret headers masked.', '已匯出，秘密標頭已遮蓋。') : ''}; }), {icon: 'export', variant: 'text'}));
    card.append(after);
    if (state.run) {
      const prog = el('progress', {max: String(state.run.total || 1), value: String(state.run.done ?? 0), 'aria-label': tr('Run progress', '運行進度')});
      card.append(prog, plain('p', 'am-meta', (state.run.done ?? 0) + ' / ' + state.run.total + (state.run.stats ? ' · ' + state.run.stats.failedTests + tr(' failed tests', ' 個測試失敗') : '')));
      const ul = el('ul', {class: 'am-tests', 'aria-label': tr('Run results', '運行結果')});
      for (const r of state.runRows.slice(-200)) { const failed = r.tests.filter(t => !t.passed).length, ok = !r.errors.length && !failed; const li = plain('li', '', (state.run.total > 1 ? '#' + (r.iteration + 1) + ' ' : '') + [...r.folders, r.name].join(' / ') + ' · ' + (r.response ? r.response.code + ' · ' + r.response.time + ' ms' : r.errors[0] ?? '') + (r.tests.length ? ' · ' + (r.tests.length - failed) + '/' + r.tests.length + tr(' tests', ' 測試') : '')); li.dataset.ok = String(ok); ul.append(li); }
      card.append(ul);
    }
    if (state.container) {
      card.append(plain('h4', '', tr('Remote run', '遠端運行') + ' · ' + state.container.state));
      card.append(plain('pre', 'am-body', state.containerLines.join('\n') || tr('Starting…', '開始緊…')));
      if (state.container.state !== 'running') card.append(kit.button('Open the log file', '開記錄檔', () => act(tr('opening', '開啟中'), () => request('openLog', {jobId: state.container.jobId}), {quiet: true}), {icon: 'open', variant: 'text'}));
    }
    host.append(card);
  }
  function renderProxy(host) {
    const card = plain('div', 'am-card');
    card.append(plain('h3', '', tr('Capture proxy', '擷取代理')));
    if (!state.proxy.running) {
      card.append(plain('p', 'studio-lede', tr('Off. When on, set an app or browser to use the proxy address; plain HTTP requests are recorded and can be saved as a collection. HTTPS passes through unread.', '已關。開咗之後，叫程式或者瀏覽器用代理地址；HTTP 請求會被記錄，可以儲存做集合。HTTPS 會直接通過，唔會被讀取。')));
      card.append(kit.button('Start the capture proxy', '開擷取代理', () => act(tr('starting', '開緊'), async () => { const r = await request('proxyStart', {}); state.proxy = {running: true, url: r.url, captured: []}; return {detail: tr('Proxy on ', '代理喺 ') + r.url}; }), {icon: 'play', ...busyGate()}));
    } else {
      card.append(plain('p', 'studio-lede', tr('Listening on ', '喺呢度聽：') + state.proxy.url));
      const ul = el('ul', {class: 'am-tests', 'aria-label': tr('Captured requests', '已擷取嘅請求')});
      for (const c of state.proxy.captured.slice(-50)) { const li = plain('li', '', c.method + ' ' + c.url + (c.tunnel ? tr(' (HTTPS, not read)', '（HTTPS，冇讀取）') : c.status ? ' → ' + c.status : '') + (c.error ? ' · ' + c.error : '')); li.dataset.ok = String(!c.error); ul.append(li); }
      card.append(ul);
      const actions = plain('div', 'studio-row');
      actions.append(
        kit.button('Save as a collection', '儲存做集合', () => act(tr('saving', '儲存中'), async () => { const r = await request('proxySave', {name: tr('Captured requests', '已擷取嘅請求')}); state.list = await request('list'); await openCollection(r.id); return {detail: r.requests + tr(' requests saved. Secret headers became variables.', ' 個請求已儲存。秘密標頭變咗變數。')}; }), {icon: 'save', ...busyGate()}),
        kit.button('Stop the capture proxy', '停止擷取代理', () => act(tr('stopping', '停止中'), async () => { await request('proxyStop'); state.proxy = {running: false, captured: []}; }), {icon: 'stop', variant: 'text', ...busyGate()}));
      card.append(actions);
    }
    host.append(card);
  }
  function renderMock(host) {
    const card = plain('div', 'am-card');
    card.append(plain('h3', '', tr('Mock server', '模擬伺服器')));
    const mock = state.mocks.find(m => m.collectionId === state.collectionId);
    if (mock) {
      card.append(plain('p', 'studio-lede', tr('Answering on ', '喺呢度回應：') + mock.url + tr(' from saved examples. Set base_url to this address to use it.', '，用儲存咗嘅範例。將 base_url 設做呢個地址就用到。')));
      const ul = el('ul', {class: 'am-tests', 'aria-label': tr('Mock routes', '模擬路由')}); for (const r of mock.routes) ul.append(plain('li', '', r.method + ' ' + r.path + ' · ' + r.examples.join(', '))); card.append(ul);
      if (mock.hits.length) { const hits = el('ul', {class: 'am-tests', 'aria-label': tr('Recent mock requests', '最近模擬請求')}); for (const h of mock.hits.slice(0, 10)) { const li = plain('li', '', h.method + ' ' + h.url + ' → ' + h.code + (h.matched ? ' (' + h.matched + ')' : '')); li.dataset.ok = String(h.code < 400); hits.append(li); } card.append(hits); }
      card.append(kit.button('Stop the mock', '停止模擬', () => act(tr('stopping', '停止中'), async () => { await request('mockStop', {collectionId: state.collectionId}); state.mocks = await request('mocks'); }), {icon: 'stop', ...busyGate()}));
    } else card.append(kit.button('Start a mock from this collection', '由呢個集合開模擬', () => act(tr('starting the mock', '開緊模擬'), async () => { const m = await request('mockStart', {collectionId: state.collectionId}); state.mocks = await request('mocks'); return {detail: tr('Mock answering on ', '模擬喺呢度回應：') + m.url}; }), {icon: 'play', ...busyGate(!state.collectionId, tr('Open or create a collection first.', '請先開啟或者建立集合。'))}));
    host.append(card);
  }

  const LIVE = [['websocket', 'WebSocket', 'WebSocket'], ['sse', 'Server-Sent Events', 'Server-Sent Events'], ['socketio', 'Socket.IO', 'Socket.IO'], ['mqtt', 'MQTT', 'MQTT']];
  const LIVE_EXTRA = {websocket: ['Subprotocols (comma-separated)', '子協定（用逗號分隔）'], socketio: ['Namespace', '命名空間'], mqtt: ['Topics to subscribe (comma-separated)', '要訂閱嘅主題（用逗號分隔）'], sse: null};
  function renderGrpc(host) {
    const G = state.grpc, card = plain('div', 'am-card am-grpc');
    card.append(plain('h3', '', tr('gRPC', 'gRPC')));
    const row = plain('div', 'studio-row');
    row.append(kit.button('Load a .proto file', '載入 .proto 檔', () => act(tr('loading', '載入中'), async () => { const r = await request('chooseProto'); if (r.chosen === false) return; G.protos = await request('grpcProtos'); G.protoId = r.id; G.method = ''; return {detail: r.missingImports?.length ? tr('Loaded. Imports not loaded: ', '已載入。未載入嘅 import：') + r.missingImports.join(', ') : tr('Loaded.', '已載入。')}; }), {icon: 'upload', variant: 'text', ...busyGate()}));
    if (G.protos.length) row.append(kit.select('Proto file', 'Proto 檔', G.protos.map(x => [x.id, x.name]), G.protoId, v => { G.protoId = v; G.method = ''; render(); }));
    card.append(row);
    const proto = G.protos.find(x => x.id === G.protoId);
    if (proto) {
const streamKind = m => m.clientStream && m.serverStream ? tr(' (two-way stream)', '（雙向串流）') : m.clientStream ? tr(' (client stream)', '（用戶端串流）') : m.serverStream ? tr(' (server stream)', '（伺服器串流）') : '';
      const methods = proto.services.flatMap(sv => sv.methods.map(m => [m.path, sv.name.split('.').pop() + ' / ' + m.name + streamKind(m)]));
      const chosen = proto.services.flatMap(sv => sv.methods).find(m => m.path === G.method);
      const pickRow = plain('div', 'studio-row');
      pickRow.append(kit.select('gRPC method', 'gRPC 方法', [['', tr('Choose a method', '揀方法')], ...methods], G.method, v => act(tr('preparing', '準備中'), async () => { G.method = v; G.result = null; if (v) G.request = (await request('grpcSample', {protoId: G.protoId, method: v})).request; }, {quiet: true})));
      pickRow.append(kit.textField('Server (host:port)', '伺服器（host:port）', G.address, v => { G.address = v; }, {hint: 'grpc://localhost:50051 · grpcs://api.example.com:443'}));
      card.append(pickRow);
      card.append(kit.textField(chosen?.clientStream ? 'Request messages (JSON list)' : 'Request (JSON)', chosen?.clientStream ? '請求訊息（JSON 清單）' : '請求（JSON）', G.request, v => { G.request = v; }, {multiline: true, rows: 6, hint: chosen?.clientStream ? tr('Each item in the list is sent as one message, in order.', '清單入面每一項會順序作為一個訊息送出。') : ''}));
      card.append(kvTable(G.metadata, (re = true) => { if (re) render(); }, {label: tr('Metadata', '中繼資料')}));
      card.append(kit.button('Call', '呼叫', () => act(tr('calling', '呼叫中'), async () => {
        if (!G.method) throw new Error(tr('Choose a method first.', '先揀方法。'));
        G.result = await request('grpcCall', {protoId: G.protoId, address: G.address, method: G.method, request: G.request, metadata: G.metadata, ...(state.envId ? {environmentId: state.envId} : {})});
        return {detail: G.result.statusName + ' · ' + G.result.time + ' ms'};
      }), {variant: 'primary', icon: 'send', ...busyGate()}));
      if (chosen?.streaming) card.append(kit.button('Open the stream', '開串流', () => act(tr('opening', '開啟中'), async () => {
        const out = await request('grpcOpen', {protoId: G.protoId, address: G.address, method: G.method, metadata: G.metadata, ...(state.envId ? {environmentId: state.envId} : {})});
        const L = state.live; L.sessions = await request('sessions'); L.open = out.sessionId; L.log = []; L.message = chosen.clientStream ? '' : G.request;
        return {detail: tr('Stream open. Type each message under Live connections and send it; Finish sending closes your side.', '串流已開。喺即時連線入面逐個輸入訊息再傳送；完成傳送會關閉你嗰邊。')};
      }), {icon: 'link', variant: 'text', ...busyGate(!G.method, tr('Choose a method from a loaded .proto file first.', '請先喺已載入嘅 .proto 檔揀方法。')), title: tr('Send messages one at a time while the call is open', '喺呼叫開住嘅時候逐個傳送訊息')}));
      if (G.result) {
        const code = plain('span', 'am-code', G.result.statusName + (G.result.message ? ' · ' + G.result.message : '')); code.dataset.ok = String(G.result.status === 0);
        card.append(code);
        if (G.result.streaming?.client) card.append(plain('p', 'am-meta', tr('Sent ', '已送出 ') + G.result.sent + tr(' messages.', ' 個訊息。')));
        if (G.result.streaming?.server) {
          const list = el('ol', {class: 'am-stream', 'aria-label': tr('Messages received', '收到嘅訊息')});
          for (const r of G.result.responses ?? []) { const li = plain('li', ''); li.append(plain('span', 'am-meta', '+' + r.at + ' ms'), plain('pre', 'am-body', JSON.stringify(r.message, null, 2))); list.append(li); }
          card.append(plain('p', 'am-meta', (G.result.responses?.length ?? 0) + tr(' messages received.', ' 個訊息收到。')), list);
        } else card.append(plain('pre', 'am-body', G.result.response ? JSON.stringify(G.result.response, null, 2) : tr('(no response message)', '（冇回應訊息）')));
      }
      card.append(kit.button('Remove this .proto file', '移除呢個 .proto 檔', () => act(tr('removing', '移除中'), async () => { await request('grpcRemove', {id: G.protoId}); G.protos = await request('grpcProtos'); G.protoId = G.protos[0]?.id ?? ''; G.method = ''; G.result = null; }), {icon: 'remove', variant: 'text', ...busyGate()}));
    } else card.append(plain('p', 'studio-lede', tr('Load the service\'s .proto file to call its unary methods. Messages are written as JSON; 64-bit numbers are strings and bytes are base64.', '載入服務嘅 .proto 檔就可以呼叫佢嘅單次方法。訊息用 JSON 寫；64 位元數字係字串，bytes 係 base64。')));
    host.append(card);
  }

  function renderLive(host) {
    const L = state.live, card = plain('div', 'am-card am-live');
    card.append(plain('h3', '', tr('Live connections', '即時連線')));
    const row = plain('div', 'studio-row');
    row.append(kit.select('Protocol', '協定', LIVE.map(([id, en, yue]) => [id, tr(en, yue)]), L.kind, v => { L.kind = v; render(); }));
    row.append(kit.textField('Address', '地址', L.url, v => { L.url = v; }, {hint: {websocket: 'ws://localhost:8080/{{path}}', sse: 'https://host/events', socketio: 'http://localhost:3000', mqtt: 'mqtt://broker:1883'}[L.kind]}));
    if (LIVE_EXTRA[L.kind]) row.append(kit.textField(...LIVE_EXTRA[L.kind], L.extra, v => { L.extra = v; }));
    row.append(kit.button('Connect', '連線', () => act(tr('connecting', '連線中'), async () => {
      if (!L.url.trim()) throw new Error(tr('Type the address to connect to.', '輸入要連線嘅地址。'));
      const list = L.extra.split(',').map(x => x.trim()).filter(Boolean);
      const out = await request('connect', {kind: L.kind, url: L.url, ...(state.envId ? {environmentId: state.envId} : {}), ...(L.kind === 'websocket' ? {protocols: list} : L.kind === 'socketio' ? {namespace: L.extra || '/'} : L.kind === 'mqtt' ? {subscribe: list} : {})});
      L.open = out.sessionId; L.log = []; L.sessions = await request('sessions');
      return {detail: tr('Connecting to ', '連線去 ') + out.url};
    }), {variant: 'primary', icon: 'link', ...busyGate()}));
    card.append(row);
    if (L.sessions.length) {
      const tabs = el('div', {class: 'am-tabs', role: 'tablist', 'aria-label': tr('Open connections', '開住嘅連線')});
      for (const x of L.sessions) { const t = el('button', {role: 'tab', 'aria-selected': String(L.open === x.sessionId)}, [x.kind + ' · ' + x.url + ' · ' + x.state]); t.addEventListener('click', () => act(tr('opening', '開啟中'), async () => { L.open = x.sessionId; L.log = (await request('session', {sessionId: x.sessionId})).log; }, {quiet: true})); tabs.append(t); }
      card.append(tabs);
    }
    const open = L.sessions.find(x => x.sessionId === L.open);
    if (open) {
      const log = el('ol', {class: 'am-live-log', 'aria-label': tr('Messages', '訊息'), 'aria-live': 'polite'});
      for (const m of L.log.slice(-300)) { const li = plain('li', '', (m.direction === 'in' ? '← ' : m.direction === 'out' ? '→ ' : m.direction === 'error' ? '! ' : '· ') + (m.event && m.event !== 'message' ? '[' + m.event + '] ' : '') + (m.binary ? tr('(binary, base64) ', '（二進位，base64）') : '') + m.data); li.dataset.direction = m.direction; log.append(li); }
      card.append(log);
      if (open.kind !== 'sse') {
        const send = plain('div', 'studio-row');
        send.append(kit.textField('Message', '訊息', L.message, v => { L.message = v; }, {multiline: true, rows: 2}));
        if (open.kind === 'socketio' || open.kind === 'mqtt') send.append(kit.textField(open.kind === 'mqtt' ? 'Topic' : 'Event name', open.kind === 'mqtt' ? '主題' : '事件名稱', L.event, v => { L.event = v; }));
        send.append(kit.button('Send message', '傳送訊息', () => act(tr('sending', '傳送中'), async () => { await request('message', {sessionId: open.sessionId, data: L.message, ...(L.event ? {event: L.event} : {})}); }, {quiet: true}), {icon: 'send', ...busyGate(open.state !== 'open', tr('This connection is not open.', '呢個連線未開。'))}));
        if (open.kind === 'grpc') send.append(kit.button('Finish sending', '完成傳送', () => act(tr('finishing', '完成中'), () => request('grpcEnd', {sessionId: open.sessionId}), {quiet: true}), {icon: 'check', variant: 'text', ...busyGate(open.state !== 'open', tr('This connection is not open.', '呢個連線未開。'))}));
        if (open.kind === 'mqtt') send.append(kit.button('Subscribe', '訂閱', () => act(tr('subscribing', '訂閱中'), () => request('subscribe', {sessionId: open.sessionId, topic: L.event}), {quiet: true}), {icon: 'add', variant: 'text', ...busyGate(open.state !== 'open', tr('This connection is not open.', '呢個連線未開。'))}));
        card.append(send);
      }
      card.append(kit.button('Disconnect', '中斷連線', () => act(tr('disconnecting', '中斷中'), async () => { await request('disconnect', {sessionId: open.sessionId}); L.sessions = await request('sessions'); L.open = L.sessions[0]?.sessionId ?? null; L.log = L.open ? (await request('session', {sessionId: L.open})).log : []; }), {icon: 'close', variant: 'text', ...busyGate()}));
    }
    card.append(plain('p', 'studio-lede', tr('WebSocket connections cannot carry custom headers from here; put a token in the address or a subprotocol. gRPC is below.', 'WebSocket 連線喺度唔可以加自訂標頭；權杖要放喺地址或者子協定。gRPC 喺下面。')));
    host.append(card);
  }

  function render() {
    if (!alive) return;
    const focusId = document.activeElement && section.contains?.(document.activeElement) ? document.activeElement.getAttribute?.('aria-label') : null;
    section.replaceChildren();
    section.setAttribute('aria-label', tr('API machine', 'API 機'));
    const head = plain('div', 'studio-row');
    head.append(plain('h2', '', tr('API machine', 'API 機')));
    if (state.collectionId) head.append(
      kit.button('Export collection', '匯出集合', () => act(tr('exporting', '匯出中'), async () => { const r = await request('saveExport', {collectionId: state.collectionId, format: 'postman'}); return {detail: r.saved ? tr('Exported as a Postman v2.1 collection, with secret values left blank.', '已匯出做 Postman v2.1 集合，秘密值留空。') : ''}; }), {icon: 'export', variant: 'text', ...busyGate()}),
      kit.button('Export documentation', '匯出文件', () => act(tr('exporting', '匯出中'), async () => { const r = await request('saveExport', {collectionId: state.collectionId, format: 'html'}); return {detail: r.saved ? tr('Saved one HTML page documenting every request.', '儲存咗一頁 HTML，記錄晒每個請求。') : ''}; }), {icon: 'book', variant: 'text', ...busyGate()}),
      kit.button('Export Markdown', '匯出 Markdown', () => act(tr('exporting', '匯出中'), async () => { const r = await request('saveExport', {collectionId: state.collectionId, format: 'markdown'}); return {detail: r.saved ? tr('Exported.', '已匯出。') : ''}; }), {icon: 'export', variant: 'text', ...busyGate()}),
      kit.button('Export OpenAPI', '匯出 OpenAPI', () => act(tr('exporting', '匯出中'), async () => { const r = await request('saveExport', {collectionId: state.collectionId, format: 'openapi'}); return {detail: r.saved ? tr('Exported.', '已匯出。') : ''}; }), {icon: 'export', variant: 'text', ...busyGate()}));
    section.append(head, plain('p', 'studio-lede', tr('Requests, collections, environments and scripts that run like Postman. Keys and tokens stay variables everywhere they leave this page.', '用 Postman 方式運行嘅請求、集合、環境同腳本。金鑰同權杖離開呢頁時一定係變數。')));
    renderEnvironment(section);
    const grid = plain('div', 'studio-grid am-grid');
    const left = plain('div', 'studio-col am-left'), mid = plain('div', 'studio-col'), right = plain('div', 'studio-col');
    renderCollections(left);
    if (state.draft) { renderRequest(mid); renderResponse(right); }
    else mid.append(plain('p', 'studio-lede', state.collection ? tr('Pick a request on the left, or run the whole collection below.', '喺左邊揀一個請求，或者喺下面運行成個集合。') : tr('Loading…', '載入中…')));
    grid.append(left, mid, right);
    section.append(grid);
    if (state.collection) { const lower = plain('div', 'studio-grid am-lower'); renderRunner(lower); renderMock(lower); if (!browser) renderProxy(lower); section.append(lower); }
    renderLive(section);
    renderGrpc(section);
    const status = kit.status(); status.dataset.role = 'status'; status.textContent = state.message; if (state.tone) status.dataset.tone = state.tone;
    section.append(status);
    if (focusId) [...section.querySelectorAll('[aria-label]')].find(n => n.getAttribute?.('aria-label') === focusId)?.focus?.();
  }

  if (typeof subscribe === 'function') { const off = subscribe(onEvent); if (typeof off === 'function') stopEvents = off; }
  kit.onLanguage(() => render());
  render();
  void load();
  return {refresh: load, destroy() { alive = false; stopEvents?.(); kit.destroy(); section.remove(); }};
}
