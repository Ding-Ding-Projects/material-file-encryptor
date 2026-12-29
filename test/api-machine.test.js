import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {normalizeCollection, flatten, urlObject, rawUrl, SCHEMA_21} from '../src/features/api-machine/model.js';
import {createScope, secretNames} from '../src/features/api-machine/variables.js';
import {prepareRequest, signAwsV4, digestHeader, signJwt} from '../src/features/api-machine/prepare.js';
import {runScript} from '../src/features/api-machine/sandbox.js';
import {runCollection, parseData} from '../src/features/api-machine/runner.js';
import {importCurl, exportCurl, importOpenApi, importHar, importInsomnia, importAny, exportHar, shellWords} from '../src/features/api-machine/convert.js';
import {snippet, folderSnippet, LANGUAGES} from '../src/features/api-machine/snippets.js';
import {startMock} from '../src/features/api-machine/mock.js';
import {exampleCollection} from '../src/features/api-machine/example.js';
import {createApiMachineService} from '../src/features/api-machine/service.js';

const run = promisify(execFile);
async function server(handler) { const s = http.createServer(handler); await new Promise(r => s.listen(0, '127.0.0.1', r)); return {url: 'http://127.0.0.1:' + s.address().port, close: () => new Promise(r => s.close(r))}; }
const body = req => new Promise(r => { let b = ''; req.on('data', c => b += c); req.on('end', () => r(b)); });
const entry = (request, extra = {}) => ({name: 'r', folders: [], folderEvents: [], inheritedAuth: null, item: {request}, ...extra});

test('variables follow Postman precedence and dynamic values', () => {
  const s = createScope({globals: [{key: 'x', value: 'g'}, {key: 'g', value: 'G'}], collection: [{key: 'x', value: 'c'}, {key: 'nest', value: '{{x}}-{{g}}'}], environment: [{key: 'x', value: 'e'}, {key: 'off', value: '1', enabled: false}], data: {x: 'd'}});
  assert.equal(s.resolve('{{x}}'), 'd');
  s.set('local', 'x', 'l');
  assert.equal(s.resolve('{{nest}}'), 'l-G');
  assert.equal(s.resolve('{{off}}'), '{{off}}');
  assert.match(s.resolve('{{$guid}}'), /^[0-9a-f-]{36}$/);
  assert.deepEqual(s.unresolved('{{missing}} {{x}}'), ['missing']);
  assert.deepEqual([...secretNames([{key: 'api_token'}, {key: 'name'}, {key: 'plain', type: 'secret'}])], ['api_token', 'plain']);
});

test('collections normalise from v2.0 and v2.1 and refuse other shapes', () => {
  assert.throws(() => normalizeCollection({item: []}), /no info block/);
  assert.throws(() => normalizeCollection({info: {name: 'x', schema: 'https://schema.getpostman.com/json/collection/v1.0.0/collection.json'}, item: []}), /v2\.0 or v2\.1/);
  const c = normalizeCollection({info: {name: 'x', schema: 'https://schema.getpostman.com/json/collection/v2.0.0/collection.json'}, item: [{name: 'a', request: 'http://h/a'}, {name: 'f', item: [{name: 'b', request: {method: 'post', url: 'http://h/b'}}]}]});
  assert.equal(c.info.schema, SCHEMA_21);
  assert.deepEqual(flatten(c).map(e => [e.name, e.item.request.method, e.folders.join('/')]), [['a', 'GET', ''], ['b', 'POST', 'f']]);
  assert.equal(rawUrl(urlObject('{{b}}/x/:id?q=1')), '{{b}}/x/:id?q=1');
});

test('authorization types sign the way their specifications say', () => {
  const s = createScope({environment: [{key: 't', value: 'TOK'}]});
  const bearer = prepareRequest(entry({method: 'GET', url: 'http://h/a', auth: {type: 'bearer', bearer: [{key: 'token', value: '{{t}}'}]}}), s);
  assert.deepEqual(bearer.headers, [{key: 'Authorization', value: 'Bearer TOK'}]);
  const basic = prepareRequest(entry({method: 'GET', url: 'h/a', auth: {type: 'basic', basic: [{key: 'username', value: 'u'}, {key: 'password', value: 'p:w'}]}}), s);
  assert.equal(basic.headers[0].value, 'Basic ' + Buffer.from('u:p:w').toString('base64'));
  assert.equal(basic.url, 'http://h/a');
  const key = prepareRequest(entry({method: 'GET', url: 'http://h/a?x=1', auth: {type: 'apikey', apikey: [{key: 'key', value: 'k'}, {key: 'value', value: 'v'}, {key: 'in', value: 'query'}]}}), s);
  assert.equal(key.url, 'http://h/a?x=1&k=v');
  const inherited = prepareRequest(entry({method: 'GET', url: 'http://h/a', auth: {type: 'inherit'}}, {inheritedAuth: {type: 'bearer', bearer: [{key: 'token', value: 'F'}]}}), s);
  assert.equal(inherited.headers[0].value, 'Bearer F');
  // AWS's published example: GET / of IAM ListUsers, 20150830T123600Z.
  const aws = signAwsV4({method: 'GET', url: 'https://iam.amazonaws.com/?Action=ListUsers&Version=2010-05-08', headers: [{key: 'Content-Type', value: 'application/x-www-form-urlencoded; charset=utf-8'}], payload: '', accessKey: 'AKIDEXAMPLE', secretKey: 'wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY', region: 'us-east-1', service: 'iam', now: new Date('2015-08-30T12:36:00Z')});
  assert.match(aws.headers.find(h => h.key === 'Authorization').value, /^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\/20150830\/us-east-1\/iam\/aws4_request, SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/);
  // RFC 2617 section 3.5 example.
  const d = digestHeader({challenge: 'Digest realm="testrealm@host.com", qop="auth,auth-int", nonce="dcd98b7102dd2f0e8b11d0f600bfb0c093", opaque="5ccc069c403ebaf9f0171e9517f40e41"', method: 'GET', url: 'http://www.nowhere.org/dir/index.html', username: 'Mufasa', password: 'Circle Of Life', cnonce: '0a4f113b', nc: '00000001'});
  assert.match(d, /response="6629fae49393a05397450978507c4ef1"/);
  assert.equal(signJwt({secret: 'secret', payload: {sub: '1'}}).split('.').length, 3);
  assert.throws(() => prepareRequest(entry({method: 'GET', url: 'http://h', auth: {type: 'ntlm', ntlm: []}}), s), /not supported yet/);
});

test('scripts run sandboxed: pm API works, the host realm and code generation are out of reach, loops stop', async () => {
  const job = {scopes: {local: {}, data: {u: 'alice'}, environment: {}, collection: {}, global: {}}, request: {url: 'http://h', urlParts: {}, method: 'GET', headers: [], body: null}, info: {eventName: 'test', iteration: 0, iterationCount: 1, requestName: 'r', location: ['c', 'r']}, environmentName: 'E'};
  const ok = await runScript({...job, response: {code: 200, status: 'OK', headers: [{key: 'Content-Type', value: 'application/json'}], text: '{"a":[1,2]}', responseTime: 5, size: 9}, script: [
    "pm.test('status', () => pm.response.to.have.status(200));",
    "pm.test('deep', () => pm.expect(pm.response.json()).to.deep.equal({a: [1, 2]}));",
    "pm.test('fails', () => pm.expect(1).to.be.above(2));",
    "pm.test('host realm', () => pm.test.constructor('return process')());",
    "pm.test('object realm', () => ({}).constructor.constructor('return this')());",
    "pm.test('no require', () => require('fs'));",
    "pm.environment.set('who', pm.iterationData.get('u')); console.log('hello', {x: 1});"].join('\n')});
  assert.deepEqual(ok.tests.map(t => [t.name, t.passed]), [['status', true], ['deep', true], ['fails', false], ['host realm', false], ['object realm', false], ['no require', false]]);
  assert.match(ok.tests[3].error, /Code generation from strings disallowed/);
  assert.deepEqual(ok.changes, [{scope: 'environment', op: 'set', key: 'who', value: 'alice'}]);
  assert.equal(ok.logs[0].text, 'hello {"x":1}');
  const loop = await runScript({...job, script: 'for(;;){}'}, {timeoutMs: 200});
  assert.match(loop.error, /timed out/);
});

test('a collection run follows Postman: scripts, variables between requests, data iterations, redirects, setNextRequest', async () => {
  const srv = await server(async (req, res) => {
    const b = await body(req);
    if (req.url === '/login') { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({token: 'tok-' + JSON.parse(b).user})); return; }
    if (req.url === '/hop') { res.statusCode = 302; res.setHeader('location', '/me'); res.end(); return; }
    if (req.url === '/me') { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({auth: req.headers.authorization ?? null})); return; }
    res.statusCode = 404; res.end();
  });
  try {
    const c = normalizeCollection({info: {name: 'Shop', schema: SCHEMA_21}, variable: [{key: 'base', value: srv.url}], auth: {type: 'bearer', bearer: [{key: 'token', value: '{{token}}'}]}, item: [
      {name: 'Sign in', request: {method: 'POST', auth: {type: 'noauth'}, url: '{{base}}/login', body: {mode: 'raw', raw: '{"user":"{{user}}"}', options: {raw: {language: 'json'}}}}, event: [{listen: 'test', script: {exec: ["pm.collectionVariables.set('token', pm.response.json().token);", "if (pm.iterationData.get('user') === 'skip') pm.execution.setNextRequest(null);"]}}]},
      {name: 'Me', request: {method: 'GET', url: '{{base}}/hop'}, event: [{listen: 'test', script: {exec: ["pm.test('bearer from the previous request', () => pm.expect(pm.response.json().auth).to.equal('Bearer tok-' + pm.iterationData.get('user')));"]}}]}]});
    const data = parseData('user\nalice\n"skip"\n"b,o""b"\n');
    assert.deepEqual(data.map(r => r.user), ['alice', 'skip', 'b,o"b']);
    const r = await runCollection(c, {data: [{user: 'alice'}, {user: 'skip'}, {user: 'bob'}]});
    assert.equal(r.stats.iterations, 3);
    assert.equal(r.stats.requests, 5, 'the second iteration stopped after Sign in');
    assert.equal(r.stats.failedTests, 0);
    assert.equal(r.executions.find(x => x.name === 'Me').response.redirects.length, 1);
  } finally { await srv.close(); }
});

test('imports keep what they can and name what they dropped', () => {
  assert.deepEqual(shellWords(`curl -H "A: \\"q\\"" 'x y' $'z'`), ['curl', '-H', 'A: "q"', 'x y', 'z']);
  const c = importCurl(`curl 'https://api.x/v1/o?x=1' -H 'Authorization: Bearer abc' -H 'Content-Type: application/json' --data-raw '{"a":1}' -k --proxy http://p`);
  assert.equal(c.request.method, 'POST');
  assert.equal(c.request.auth.type, 'bearer');
  assert.equal(c.request.body.options.raw.language, 'json');
  assert.ok(c.dropped.some(d => /insecure/.test(d)) && c.dropped.some(d => /proxy/.test(d)));
  assert.match(exportCurl({method: 'GET', url: '{{b}}/a', header: [{key: 'X', value: "it's"}]}), /--header 'X: it'\\''s'/);
  const o = importOpenApi({openapi: '3.0.0', info: {title: 'Pets'}, servers: [{url: 'https://p.io'}], components: {securitySchemes: {k: {type: 'apiKey', in: 'header', name: 'X-Key'}, x: {type: 'mutualTLS'}}}, security: [{k: []}], paths: {'/pets/{id}': {get: {tags: ['pets'], operationId: 'getPet', parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'integer', example: 7}}]}, put: {security: [{x: []}], requestBody: {content: {'application/xml': {}}}}}}});
  assert.equal(o.collection.item[0].item[0].request.url.variable[0].value, '7');
  assert.equal(o.collection.item[0].item[0].request.auth.type, 'apikey');
  assert.ok(o.dropped.some(d => /mutualTLS/.test(d)) && o.dropped.some(d => /application\/xml/.test(d)));
  assert.equal(o.collection.variable.find(v => v.key === 'apiKey').type, 'secret');
  const h = importHar({log: {entries: [{request: {method: 'POST', url: 'https://h/a', headers: [{name: 'Host', value: 'h'}, {name: 'X', value: '1'}], cookies: [{name: 's', value: 'v'}], postData: {mimeType: 'application/json', text: '{}'}}}]}});
  assert.deepEqual(h.collection.item[0].request.header, [{key: 'X', value: '1'}]);
  assert.ok(h.dropped[0].includes('Cookies'));
  const ins = importInsomnia({_type: 'export', resources: [{_id: 'w', _type: 'workspace', name: 'W'}, {_id: 'e', _type: 'environment', parentId: 'w', data: {base: 'http://h'}}, {_id: 'g', _type: 'request_group', parentId: 'w', name: 'G'}, {_id: 'r', _type: 'request', parentId: 'g', name: 'R', method: 'GET', url: '{{ _.base }}/x', authentication: {type: 'bearer', token: '{{ _.t }}'}}]});
  assert.equal(ins.collection.item[0].item[0].request.url.raw, '{{base}}/x');
  assert.equal(importAny('curl http://h').kind, 'collection');
  assert.throws(() => importAny('nope', 'a.yaml'), /YAML/);
});

test('code snippets cover every language and never carry a secret value', () => {
  assert.ok(LANGUAGES.length >= 12);
  const req = {method: 'POST', url: '{{base_url}}/o', auth: {type: 'bearer', bearer: [{key: 'token', value: '{{api_token}}'}]}, body: {mode: 'raw', raw: '{"n":"{{name}}"}', options: {raw: {language: 'json'}}}};
  for (const [id] of LANGUAGES) {
    const s = snippet(req, id);
    assert.doesNotMatch(s.code, /\{\{\s*(base_url|api_token|name)\s*\}\}/, id + ' left a {{variable}}');
    assert.match(s.code, /API_TOKEN|apiToken|api_token/, id + ' names the token variable');
  }
  assert.match(snippet({method: 'GET', url: 'http://h', auth: {type: 'basic', basic: [{key: 'username', value: '{{u}}'}, {key: 'password', value: '{{p}}'}]}}, 'curl').code, /--user "\$\{U\}:\$\{P\}"/);
  assert.match(folderSnippet(exampleCollection(), 'python', 'Orders'), /# Orders \/ List orders[\s\S]*# Orders \/ Create order/);
});

test('the example collection passes its own tests against the mock', async () => {
  const c = exampleCollection();
  const mock = await startMock(c);
  try {
    c.variable[0].value = mock.url;
    const r = await runCollection(c, {});
    assert.deepEqual([r.stats.requests, r.stats.failedTests, r.stats.tests], [4, 0, 10]);
    const res = await fetch(mock.url + '/orders', {method: 'POST', headers: {'x-mock-response-code': '422'}});
    assert.equal(res.status, 422);
  } finally { await mock.close(); }
});

test('the service keeps secrets out of the page, exports, history and HAR, and the CLI matches the app', async () => {
  const data = await fs.mkdtemp(path.join(os.tmpdir(), 'api-'));
  const srv = await server((req, res) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({auth: req.headers.authorization})); });
  try {
    const svc = createApiMachineService({dataDir: data, randomUUID, protect: t => 'P:' + Buffer.from(t).toString('base64'), unprotect: t => Buffer.from(t.slice(2), 'base64').toString()});
    const env = await svc.dispatch('saveEnvironment', {environment: {name: 'Local', values: [{key: 'base', value: srv.url}, {key: 'api_token', value: 'super-secret-value', type: 'secret'}]}});
    assert.deepEqual(env.values[1], {key: 'api_token', value: '', enabled: true, type: 'secret', isSet: true});
    assert.doesNotMatch(await fs.readFile(path.join(data, 'api-machine', 'environments', env.id + '.json'), 'utf8'), /super-secret-value/);
    const again = await svc.dispatch('saveEnvironment', {environment: {...env, values: env.values}});
    assert.equal(again.values[1].isSet, true, 'a blank secret keeps its stored value');
    const saved = await svc.dispatch('saveCollection', {collection: {info: {name: 'C', schema: SCHEMA_21}, item: [{name: 'Me', request: {method: 'GET', url: '{{base}}/me?t={{api_token}}', auth: {type: 'bearer', bearer: [{key: 'token', value: '{{api_token}}'}]}}, event: [{listen: 'test', script: {exec: ["console.log(pm.response.json().auth); pm.test('got it', () => pm.expect(pm.response.json().auth).to.equal('Bearer ' + pm.environment.get('api_token')));"]}}]}]}});
    const reqId = saved.collection.item[0].id;
    const sent = await svc.dispatch('send', {collectionId: saved.id, requestId: reqId, environmentId: env.id});
    assert.equal(sent.tests[0].passed, true, 'the real value was sent');
    const shown = JSON.stringify(sent) + JSON.stringify(await svc.dispatch('history'));
    assert.doesNotMatch(shown, /super-secret-value/);
    assert.match(shown, /•••/);
    for (const format of ['postman', 'openapi']) assert.doesNotMatch((await svc.dispatch('export', {collectionId: saved.id, format})).text, /super-secret-value/);
    assert.doesNotMatch((await svc.dispatch('export', {environmentId: env.id, format: 'environment'})).text, /super-secret-value/);
    const {jobId} = await svc.dispatch('run', {collectionId: saved.id, environmentId: env.id, iterations: 2});
    await svc.waitFor(jobId);
    const jobs = await svc.dispatch('jobs');
    assert.equal(jobs[0].stats.requests, 2);
    assert.doesNotMatch((await svc.dispatch('export', {format: 'har', jobId})).text, /super-secret-value/);
    assert.doesNotMatch(JSON.stringify(jobs), /super-secret-value/);
    const list = await svc.dispatch('list');
    assert.equal(list[0].readOnly, true);
    await assert.rejects(svc.dispatch('deleteCollection', {id: list[0].id}), /read-only/);
    const copy = await svc.dispatch('copyExample');
    assert.notEqual(copy.id, list[0].id);
    const imported = await svc.dispatch('import', {text: `curl -u me:pw https://h/x`});
    assert.equal(imported.requests, 1);
    await assert.rejects(svc.dispatch('send', {collectionId: '../x'}), /Unknown collection/);
    await assert.rejects(svc.dispatch('list', {extra: 1}), /Unsupported/);
    // The command line runs the same collection with the same result.
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cli-'));
    const col = (await svc.dispatch('export', {collectionId: copy.id, format: 'postman'})).text;
    const mock = await svc.dispatch('mockStart', {collectionId: copy.id});
    await fs.writeFile(path.join(dir, 'c.json'), col);
    await fs.writeFile(path.join(dir, 'e.json'), JSON.stringify({name: 'M', values: [{key: 'base_url', value: mock.url}]}));
    const out = await run(process.execPath, ['scripts/api-machine-run.mjs', 'run', path.join(dir, 'c.json'), '-e', path.join(dir, 'e.json'), '-n', '2', '--reporter-json-export', path.join(dir, 'r.json')]);
    assert.match(out.stdout, /iterations 2 · requests 8 \(0 failed\) · tests 20 \(0 failed\)/);
    assert.doesNotMatch(await fs.readFile(path.join(dir, 'r.json'), 'utf8'), /example-token/);
    await svc.close();
  } finally { await srv.close(); await fs.rm(data, {recursive: true, force: true}); }
});

test('documentation, the capture proxy and container runs', async () => {
  const {collectionMarkdown, collectionHtml} = await import('../src/features/api-machine/docs.js');
  const {startCaptureProxy} = await import('../src/features/api-machine/proxy.js');
  const {containerArgs} = await import('../src/features/api-machine/container.js');
  const c = exampleCollection();
  const md = collectionMarkdown(c);
  assert.match(md, /^# API machine example/);
  assert.match(md, /## Orders\n\n### List orders\n\n`GET \{\{base_url\}\}\/orders\?status=open`/);
  assert.match(md, /\| `api_token` \| \(secret\) \|/);
  assert.doesNotMatch(md + collectionHtml(c), /example-token/);
  assert.match(collectionHtml(c), /<h2><code>POST<\/code> Create order<\/h2>/);
  // Capture proxy: plain HTTP is forwarded and recorded; secret headers become variables.
  const srv = await server(async (req, res) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({path: req.url, body: await body(req)})); });
  const proxy = await startCaptureProxy();
  try {
    const out = await new Promise((resolve, reject) => { const r = http.request(proxy.url, {method: 'POST', path: srv.url + '/items?x=1', headers: {'content-type': 'application/json', authorization: 'Bearer real-token'}}, res => { let b = ''; res.on('data', c => b += c); res.on('end', () => resolve(JSON.parse(b))); }); r.on('error', reject); r.end('{"a":1}'); });
    assert.deepEqual(out, {path: '/items?x=1', body: '{"a":1}'});
    const col = normalizeCollection(proxy.toCollection());
    const req = col.item[0].request;
    assert.equal(req.method, 'POST');
    assert.equal(req.header.find(h => h.key === 'authorization').value, '{{captured_authorization}}');
    assert.doesNotMatch(JSON.stringify(col), /real-token/);
    assert.equal(req.body.raw, '{"a":1}');
  } finally { await proxy.close(); await srv.close(); }
  // Container run: hardened docker arguments, a kept log, no job files left.
  const args = containerArgs({name: 'n', workDir: '/w', engineDir: '/e', scriptPath: '/s.mjs', hasEnv: true, hasData: true, dataName: 'd.csv', iterations: 2, folder: 'Orders'});
  for (const flag of ['--rm', '--read-only', '--cap-drop', 'no-new-privileges', '/w:/job:ro']) assert.ok(args.includes(flag), flag);
  assert.deepEqual(args.slice(-10), ['run', '/job/collection.json', '-e', '/job/environment.json', '-d', '/job/d.csv', '-n', '2', '--folder', 'Orders']);
  const data = await fs.mkdtemp(path.join(os.tmpdir(), 'ctr-'));
  try {
    let seen = null;
    const events = [];
    const svc = createApiMachineService({dataDir: data, randomUUID, emit: e => events.push(e), protect: t => 'P' + t, unprotect: t => t.slice(1), container: {tmpDir: data, logDir: path.join(data, 'logs'), engineDir: '/e', scriptPath: '/s', prepare: async () => {},
      runDocker: async (a, {onLine}) => { const job = a[a.indexOf('-v') + 1].replace(/:\/job:ro$/, ''); seen = {args: a, files: await fs.readdir(job), env: await fs.readFile(path.join(job, 'environment.json'), 'utf8').catch(() => null)}; onLine('GET http://h/?k=container-secret'); return 0; }}});
    const env = await svc.dispatch('saveEnvironment', {environment: {name: 'E', values: [{key: 'k', value: 'container-secret', type: 'secret'}]}});
    const {jobId} = await svc.dispatch('containerRun', {collectionId: 'example-api-machine', environmentId: env.id, data: 'a\n1\n', dataName: '../evil.csv'});
    await new Promise(r => setTimeout(r, 100));
    const job = (await svc.dispatch('containerJobs')).find(j => j.id === jobId);
    assert.equal(job.state, 'passed');
    assert.deepEqual(seen.files.sort(), ['.._evil.csv', 'collection.json', 'environment.json']);
    assert.match(seen.env, /container-secret/, 'the container gets the real value to run with');
    const logText = await fs.readFile(job.logFile, 'utf8');
    assert.doesNotMatch(logText + JSON.stringify(events) + JSON.stringify(job), /container-secret/);
    assert.equal((await fs.readdir(data)).filter(n => n.startsWith('api-run-')).length, 0, 'job files are removed');
    await svc.close();
  } finally { await fs.rm(data, {recursive: true, force: true}); }
});

test('SSH runs: checked host, fixed remote command, folder always removed, masked log', async () => {
  const {sshTarget, remoteCommand, runOverSsh} = await import('../src/features/api-machine/ssh-run.js');
  assert.throws(() => sshTarget({host: '-oProxyCommand=evil'}), /Type the host/);
  assert.throws(() => sshTarget({host: 'a b'}), /Type the host/);
  assert.deepEqual(sshTarget({host: 'me@lab-1.local', port: 2222}), {host: 'me@lab-1.local', port: 2222});
  assert.throws(() => remoteCommand('/tmp/x; rm -rf /', {}), /Unexpected remote folder/);
  assert.match(remoteCommand('/tmp/mfe-api-run-0123abcd', {useDocker: true, hasEnv: true, folderB64: Buffer.from('Ord"ers').toString('base64')}), /trap 'rm -rf "\$D"' EXIT; docker run --rm --read-only .* node:22-alpine node scripts\/api-machine-run\.mjs run job\/collection\.json -e job\/environment\.json --folder "\$\(printf %s T3JkImVycw== \| base64 -d\)"$/);
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ssh-'));
  const engineDir = path.join(dir, 'engine'); await fs.mkdir(engineDir); await fs.writeFile(path.join(engineDir, 'model.js'), '//'); await fs.writeFile(path.join(dir, 'run.mjs'), '//');
  try {
    const calls = [];
    const exec = async (file, args, {onLine} = {}) => {
      calls.push([file, args.at(-1)]);
      if (file === 'ssh' && args.at(-1).startsWith('mkdir')) { onLine('HAS_NODE'); return 0; }
      if (file === 'scp') { const [job] = args.slice(-4, -3); assert.ok((await fs.readdir(job)).includes('environment.json')); return 0; }
      if (file === 'ssh' && args.at(-1).startsWith('D=')) { onLine('GET http://h/?t=ssh-secret-1'); return 1; }
      return 0;
    };
    const r = await runOverSsh({host: 'lab', collection: {info: {name: 'c'}}, environment: {values: [{key: 't', value: 'ssh-secret-1'}]}}, {exec, engineDir, scriptPath: path.join(dir, 'run.mjs'), tmpDir: dir, logDir: path.join(dir, 'logs'), randomUUID, scrub: t => t.split('ssh-secret-1').join('•••')});
    assert.equal(r.code, 1);
    assert.ok(calls.some(([f, c]) => f === 'ssh' && /^D=\/tmp\/mfe-api-run-[a-f0-9]{8}; cd "\$D" \|\| exit 125; trap 'rm -rf "\$D"' EXIT; node /.test(c)), 'Node.js is used when Docker is not running there');
    const log = await fs.readFile(r.logFile, 'utf8');
    assert.doesNotMatch(log, /ssh-secret-1|HAS_NODE/);
    assert.match(log, /The run folder on lab was removed/);
    assert.equal((await fs.readdir(dir)).filter(n => n.startsWith('api-ssh-')).length, 0);
    const refused = await runOverSsh({host: 'lab', collection: {info: {name: 'c'}}}, {exec: async (f, a) => f === 'ssh' && a.at(-1).startsWith('mkdir') ? 255 : 0, engineDir, scriptPath: path.join(dir, 'run.mjs'), tmpDir: dir, logDir: path.join(dir, 'logs'), randomUUID});
    assert.equal(refused.code, 255);
    assert.match(refused.lines.join('\n'), /could not connect or sign in/);
  } finally { await fs.rm(dir, {recursive: true, force: true}); }
});
