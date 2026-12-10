import test from 'node:test';
import assert from 'node:assert/strict';
import {createAccessDocument} from './helpers/local-access-dom.js';

const flush = async () => { for (let index = 0; index < 8; index++) await new Promise(resolve => setImmediate(resolve)); };
function scene() {
  const doc = createAccessDocument(), create = doc.createElement.bind(doc);
  doc.createElement = tag => {
    const node = create(tag);
    node.localName = tag; node.style = {}; node.classList = {add() {}}; node.hidden = false; node.disabled = false; node.checked = false; node.type = ''; node.tabIndex = 0; node.files = [];
    node.click = async function () { if (!this.disabled) await this.dispatchEvent({type: 'click', target: this, preventDefault() {}}); };
    return node;
  };
  globalThis.document = doc;
  globalThis.getComputedStyle = () => ({getPropertyValue: () => ''});
  const root = doc.createElement('main');
  doc.body.append(root);
  return {doc, root};
}
const buttons = (root, text) => root.querySelectorAll('md-outlined-button').concat(root.querySelectorAll('md-filled-button'), root.querySelectorAll('md-text-button')).filter(node => node.textContent.includes(text));
const field = (root, label) => root.querySelectorAll('md-outlined-text-field').concat(root.querySelectorAll('input'), root.querySelectorAll('textarea'), root.querySelectorAll('md-outlined-select'), root.querySelectorAll('select')).find(node => node.getAttribute('aria-label') === label);
const example = {readOnly: true, info: {name: 'API machine example', _postman_id: 'example-api-machine'}, item: [{id: 's', name: 'Status', request: {method: 'GET', url: '{{base_url}}/status'}}, {id: 'f', name: 'Orders', item: [{id: 'o', name: 'List orders', request: {method: 'GET', url: {raw: '{{base_url}}/orders?status=open', query: [{key: 'status', value: 'open'}]}}}]}]};

test('API machine page: read-only example, send, tests, snippet, copy, edit and save, run and mock', async () => {
  const {mountApiMachine} = await import('../src/renderer/features/api-machine/index.js');
  const {root} = scene();
  const calls = []; let listener = null; let current = example;
  const request = async (action, payload) => {
    calls.push({action, payload});
    switch (action) {
      case 'list': return [{id: 'example-api-machine', name: 'API machine example', readOnly: true, requests: 2}, ...(current !== example ? [{id: 'c1', name: 'Copy', requests: 2}] : [])];
      case 'environments': return [{id: 'e1', name: 'Local', values: [{key: 'base_url', value: 'http://127.0.0.1:4173'}, {key: 'api_token', value: '', type: 'secret', isSet: true}]}];
      case 'languages': return [{id: 'curl', label: 'cURL'}, {id: 'python', label: 'Python requests'}];
      case 'mocks': return [];
      case 'collection': return structuredClone(current);
      case 'send': return {name: 'List orders', folders: ['Orders'], tests: [{name: 'returns open orders', passed: true}, {name: 'every order closed', passed: false, error: 'expected open to equal closed'}], logs: [{level: 'log', text: 'hi'}], errors: [], request: {method: 'GET', url: 'http://127.0.0.1:4173/orders?status=open', headers: [{key: 'Authorization', value: '•••'}], missing: []}, response: {code: 200, status: 'OK', headers: [{key: 'content-type', value: 'application/json'}], text: '{"orders":[]}', size: 13, time: 7, redirects: []}};
      case 'snippet': return {code: 'curl --request GET', variables: [{name: 'base_url', env: 'BASE_URL'}], notes: []};
      case 'copyExample': current = {...structuredClone(example), readOnly: false, info: {name: 'Copy', _postman_id: 'c1'}}; return {id: 'c1'};
      case 'saveCollection': current = payload.collection; return {id: 'c1', collection: payload.collection};
      case 'run': return {jobId: 'j1', total: 2};
      case 'mockStart': return {url: 'http://127.0.0.1:5000'};
      default: return {};
    }
  };
  const page = mountApiMachine(root, {request, subscribe: cb => { listener = cb; return () => { listener = null; }; }});
  await flush(); await flush();
  assert.match(root.textContent, /read-only example/);
  assert.equal(buttons(root, 'Make a copy').length, 1);
  assert.equal(buttons(root, 'Delete collection').length, 0);
  await root.querySelectorAll('button').find(n => n.className === 'am-req' && n.textContent.includes('List orders')).click(); await flush();
  assert.equal(buttons(root, 'Save').filter(b => b.textContent === 'Save').length, 0, 'a read-only request has no Save');
  field(root, 'Environment').value = 'e1'; field(root, 'Environment').dispatchEvent({type: 'change', target: field(root, 'Environment')}); await flush();
  await buttons(root, 'Send')[0].click(); await flush(); await flush();
  const sent = calls.find(c => c.action === 'send').payload;
  assert.deepEqual([sent.collectionId, sent.requestId, sent.environmentId], ['example-api-machine', 'o', 'e1']);
  assert.match(root.textContent, /200 OK/);
  assert.match(root.textContent, /Tests 1\/2/);
  assert.match(root.textContent, /every order closed · expected open to equal closed/, 'a failing test opens the Tests tab');
  await root.querySelectorAll('button').find(n => n.getAttribute('role') === 'tab' && n.textContent === 'Code').click(); await flush(); await flush();
  assert.match(root.textContent, /curl --request GET/);
  assert.match(root.textContent, /Set these first: BASE_URL/);
  await buttons(root, 'Make a copy')[0].click(); await flush(); await flush();
  assert.equal(buttons(root, 'Make a copy').length, 0);
  await root.querySelectorAll('button').find(n => n.className === 'am-req' && n.textContent.includes('Status')).click(); await flush();
  const name = field(root, 'Request name'); name.value = 'Health'; name.dispatchEvent({type: 'input', target: name}); await flush();
  await buttons(root, 'Save').find(b => b.textContent === 'Save').click(); await flush(); await flush();
  assert.equal(calls.filter(c => c.action === 'saveCollection').at(-1).payload.collection.item[0].name, 'Health');
  await buttons(root, 'Run collection')[0].click(); await flush(); await flush();
  listener({type: 'run-result', jobId: 'j1', done: 1, total: 2, result: {name: 'Health', folders: [], iteration: 0, tests: [{name: 't', passed: true}], errors: [], response: {code: 200, time: 3}}});
  listener({type: 'run-done', jobId: 'j1', state: 'finished', stats: {requests: 2, failedTests: 0}}); await flush();
  assert.match(root.textContent, /Run finished: 2 requests, 0 failed tests\./);
  assert.equal(buttons(root, 'Export HAR').length, 1);
  await buttons(root, 'Start a mock from this collection')[0].click(); await flush(); await flush();
  assert.match(root.textContent, /Mock answering on http:\/\/127\.0\.0\.1:5000/);
  page.destroy();
  assert.equal(listener, null);
});

test('API machine page: live connections send, receive and disconnect', async () => {
  const {mountApiMachine} = await import('../src/renderer/features/api-machine/index.js');
  const {root} = scene();
  const calls = []; let listener = null; let sessions = [];
  const request = async (action, payload) => {
    calls.push({action, payload});
    if (action === 'list') return [{id: 'example-api-machine', name: 'Example', readOnly: true}];
    if (action === 'collection') return structuredClone(example);
    if (action === 'sessions') return sessions;
    if (action === 'connect') { sessions = [{sessionId: 's1', kind: 'mqtt', url: 'mqtt://b:1883', state: 'open'}]; return {sessionId: 's1', url: 'mqtt://b:1883'}; }
    if (action === 'disconnect') { sessions = []; return {closed: true}; }
    return Array.isArray({}) ? [] : (['environments', 'languages', 'mocks'].includes(action) ? [] : {});
  };
  mountApiMachine(root, {request, subscribe: cb => { listener = cb; return () => {}; }});
  await flush(); await flush();
  const proto = field(root, 'Protocol'); proto.value = 'mqtt'; proto.dispatchEvent({type: 'change', target: proto}); await flush();
  const addr = field(root, 'Address'); addr.value = 'mqtt://b:1883'; addr.dispatchEvent({type: 'input', target: addr});
  const topics = field(root, 'Topics to subscribe (comma-separated)'); topics.value = 'a/b, c'; topics.dispatchEvent({type: 'input', target: topics});
  await flush();
  await buttons(root, 'Connect')[0].click(); await flush(); await flush();
  assert.deepEqual(calls.find(c => c.action === 'connect').payload, {kind: 'mqtt', url: 'mqtt://b:1883', subscribe: ['a/b', 'c']});
  listener({type: 'realtime', sessionId: 's1', entry: {direction: 'in', data: '21.5', event: 'a/b'}}); await flush();
  assert.match(root.textContent, /← \[a\/b\] 21\.5/);
  const msg = field(root, 'Message'); msg.value = 'hello'; msg.dispatchEvent({type: 'input', target: msg});
  const topic = field(root, 'Topic'); topic.value = 'a/b'; topic.dispatchEvent({type: 'input', target: topic});
  await buttons(root, 'Send message')[0].click(); await flush();
  assert.deepEqual(calls.find(c => c.action === 'message').payload, {sessionId: 's1', data: 'hello', event: 'a/b'});
  await buttons(root, 'Disconnect')[0].click(); await flush(); await flush();
  assert.equal(buttons(root, 'Send message').length, 0);
});

test('API machine page: capture proxy and a container run with its log', async () => {
  const {mountApiMachine} = await import('../src/renderer/features/api-machine/index.js');
  const {root} = scene();
  const calls = []; let listener = null;
  const request = async (action, payload) => {
    calls.push({action, payload});
    if (action === 'list') return [{id: 'example-api-machine', name: 'Example', readOnly: true}];
    if (action === 'collection') return structuredClone(example);
    if (action === 'proxyStatus') return {running: false, captured: []};
    if (action === 'proxyStart') return {url: 'http://127.0.0.1:8899'};
    if (action === 'containerRun') return {jobId: 'c1'};
    return ['environments', 'languages', 'mocks', 'sessions'].includes(action) ? [] : {};
  };
  mountApiMachine(root, {request, subscribe: cb => { listener = cb; return () => {}; }});
  await flush(); await flush();
  await buttons(root, 'Start the capture proxy')[0].click(); await flush(); await flush();
  listener({type: 'proxy-capture', entry: {method: 'GET', url: 'http://h/a', status: 200}});
  listener({type: 'proxy-capture', entry: {method: 'CONNECT', url: 'https://s:443', tunnel: true}}); await flush();
  assert.match(root.textContent, /GET http:\/\/h\/a → 200/);
  assert.match(root.textContent, /https:\/\/s:443 \(HTTPS, not read\)/);
  await buttons(root, 'Run in a disposable container')[0].click(); await flush(); await flush();
  assert.equal(calls.find(c => c.action === 'containerRun').payload.network, 'bridge');
  listener({type: 'container-line', jobId: 'c1', line: '→ Status'});
  listener({type: 'container-done', jobId: 'c1', state: 'passed', code: 0}); await flush();
  assert.match(root.textContent, /Remote run passed\. The log file is kept\./);
  await buttons(root, 'Open the log file')[0].click(); await flush();
  assert.deepEqual(calls.find(c => c.action === 'openLog').payload, {jobId: 'c1'});
  const host = field(root, 'SSH host (user@name)'); host.value = 'me@lab'; host.dispatchEvent({type: 'input', target: host});
  await buttons(root, 'Run on the SSH host')[0].click(); await flush();
  assert.deepEqual(calls.find(c => c.action === 'sshRun').payload, {host: 'me@lab', mode: 'auto', collectionId: 'example-api-machine'});
});

test('API machine page: gRPC load, sample request and call', async () => {
  const {mountApiMachine} = await import('../src/renderer/features/api-machine/index.js');
  const {root} = scene();
  const calls = [];
  const protos = [{id: 'p1', name: 'shop.proto', services: [{name: 'shop.v1.Orders', methods: [{name: 'GetOrder', path: '/shop.v1.Orders/GetOrder', streaming: false}, {name: 'Watch', path: '/shop.v1.Orders/Watch', streaming: true, clientStream: false, serverStream: true}]}]}];
  const request = async (action, payload) => {
    calls.push({action, payload});
    if (action === 'list') return [{id: 'example-api-machine', name: 'Example', readOnly: true}];
    if (action === 'collection') return structuredClone(example);
    if (action === 'grpcProtos') return protos;
    if (action === 'grpcSample') return {request: '{\n  "id": ""\n}'};
    if (action === 'grpcCall') return {status: 0, statusName: 'OK', message: '', response: {id: 'ord_1'}, time: 4};
    return ['environments', 'languages', 'mocks', 'sessions'].includes(action) ? [] : {};
  };
  mountApiMachine(root, {request});
  await flush(); await flush();
  assert.match(root.textContent, /Watch \(server stream\)/);
  const method = field(root, 'gRPC method'); method.value = '/shop.v1.Orders/GetOrder'; method.dispatchEvent({type: 'change', target: method}); await flush(); await flush();
  assert.equal(field(root, 'Request (JSON)').value, '{\n  "id": ""\n}');
  const server = field(root, 'Server (host:port)'); server.value = 'grpc://localhost:50051'; server.dispatchEvent({type: 'input', target: server});
  await buttons(root, 'Call')[0].click(); await flush(); await flush();
  assert.deepEqual(calls.find(c => c.action === 'grpcCall').payload, {protoId: 'p1', address: 'grpc://localhost:50051', method: '/shop.v1.Orders/GetOrder', request: '{\n  "id": ""\n}', metadata: []});
  assert.match(root.textContent, /"id": "ord_1"/);
});

test('API machine page in browser mode: no capture proxy, container or SSH controls, and a note that says where they are', async () => {
  const {mountApiMachine} = await import('../src/renderer/features/api-machine/index.js');
  const {root} = scene();
  const request = async action => {
    switch (action) {
      case 'list': return [{id: 'example-api-machine', name: 'API machine example', readOnly: true, requests: 2}];
      case 'environments': case 'languages': case 'mocks': case 'sessions': case 'grpcProtos': return [];
      case 'proxyStatus': return {running: false, captured: []};
      case 'collection': return structuredClone(example);
      default: return {};
    }
  };
  const page = mountApiMachine(root, {request, browser: true});
  await flush(); await flush();
  assert.match(root.textContent, /Run collection/);
  assert.doesNotMatch(root.textContent, /Start the capture proxy|Run in a disposable container|Run on the SSH host/);
  assert.match(root.textContent, /Container runs, SSH host runs and the capture proxy run from the desktop app\./);
  page.destroy();
});
