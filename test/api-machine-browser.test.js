import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserApiHost, pollApiEvents} from '../src/shared/api-machine/browser-host.js';
import {validateFeatureRequest} from '../src/main/validation.js';
import {API_MACHINE_BROWSER_ACTIONS, API_MACHINE_ACTIONS} from '../src/main/api-machine-host.js';

const setup = () => {
  const calls = [], downloads = [], picks = [];
  const remote = async (action, payload) => { calls.push([action, payload]); if (action === 'export') return {name: 'Shop.postman_collection.json', text: '{"info":{}}'}; if (action === 'import') return {kind: 'collection', id: 'c1'}; if (action === 'grpcLoad') return {id: 'p1'}; return {ok: action}; };
  const files = {pickText: async () => picks.shift() ?? null, download: (name, content, type) => downloads.push({name, content, type})};
  return {request: createBrowserApiHost({remote, files}), calls, downloads, picks};
};

test('API machine in the browser: file dialogs become the browser picker and downloads, other actions go to the paired desktop', async () => {
  const {request, calls, downloads, picks} = setup();
  assert.deepEqual(await request('send', {collectionId: 'c1'}), {ok: 'send'});
  picks.push({name: 'shop.json', text: '﻿{"info":{}}'});
  assert.deepEqual(await request('chooseImport'), {kind: 'collection', id: 'c1'});
  assert.deepEqual(calls.at(-1), ['import', {name: 'shop.json', text: '{"info":{}}'}], 'byte order mark removed');
  assert.deepEqual(await request('chooseImport'), {chosen: false});
  picks.push({name: 'shop.proto', text: 'syntax = "proto3";'});
  assert.deepEqual(await request('chooseProto'), {id: 'p1'});
  picks.push({name: 'rows.csv', text: 'a\n1'});
  assert.deepEqual(await request('chooseData'), {chosen: true, name: 'rows.csv', text: 'a\n1'});
  picks.push({name: 'big.json', text: 'x'.repeat(300 * 1024)});
  await assert.rejects(request('chooseImport'), /under 200 KB/);
  assert.deepEqual(await request('saveExport', {collectionId: 'c1', format: 'postman'}), {saved: true, name: 'Shop.postman_collection.json'});
  assert.deepEqual(downloads.at(-1), {name: 'Shop.postman_collection.json', content: '{"info":{}}', type: 'application/json'});
  for (const action of ['proxyStart', 'containerRun', 'sshRun', 'openLog']) await assert.rejects(request(action, {}), /desktop app/);
});

test('API machine in the browser: the desktop refuses proxy, container and SSH requests from a paired page', () => {
  for (const action of ['send', 'run', 'cancel', 'connect', 'grpcCall', 'mockStart', 'events', 'import', 'export']) assert.doesNotThrow(() => validateFeatureRequest('api-machine', action, {}, {browser: true}), action);
  for (const action of ['proxyStart', 'proxyStop', 'proxySave', 'containerRun', 'sshRun', 'chooseImport', 'saveExport', 'openLog']) assert.throws(() => validateFeatureRequest('api-machine', action, {}, {browser: true}), /Unsupported/, action);
  assert.ok(API_MACHINE_ACTIONS.includes('events') && API_MACHINE_ACTIONS.includes('sshRun'));
  assert.ok(!API_MACHINE_BROWSER_ACTIONS.some(a => ['proxyStart', 'containerRun', 'sshRun'].includes(a)));
});

test('API machine in the browser: events are polled in order from a cursor and a gap is reported', async () => {
  const seen = [], gaps = [];
  let round = 0;
  const remote = async (action, payload) => {
    assert.equal(action, 'events');
    round++;
    if (round === 1) { assert.equal(payload.after, 0); return {events: [{sequence: 1, data: {type: 'run-progress', done: 1}}, {sequence: 2, data: {type: 'run-done'}}], cursor: 2, gap: false}; }
    assert.equal(payload.after, 2);
    return {events: [{sequence: 9, data: {type: 'live-message'}}], cursor: 9, gap: true};
  };
  const poll = pollApiEvents({remote, onEvent: data => seen.push(data.type), onGap: () => gaps.push(1), setTimer: () => 1, clearTimer: () => {}});
  await new Promise(r => setImmediate(r));
  await poll.tick();
  poll.stop();
  await poll.tick();
  assert.deepEqual(seen, ['run-progress', 'run-done', 'live-message']);
  assert.equal(gaps.length, 1);
  assert.equal(round, 2, 'no polling after stop');
});

test('the documentation workspace mounts the API machine while paired, in browser mode, with its styles', () => {
  const workspace = readFileSync(new URL('../docs/site/workspace.js', import.meta.url), 'utf8');
  assert.match(workspace, /\['api-machine','API machine'\]/);
  assert.match(workspace, /PAIRED_TOOLS=\['converter','ollama','api-machine'\]/);
  assert.match(workspace, /mountApiMachine\(roots\.get\('api-machine'\),\{browser:true,request:createBrowserApiHost/);
  const services = readFileSync(new URL('../src/main/feature-services.js', import.meta.url), 'utf8');
  assert.match(services, /if\(action==='events'\)\{const after=payload\.after\?\?0;[^}]*apiEvents/);
  const build = readFileSync(new URL('../scripts/build-site-workspace.mjs', import.meta.url), 'utf8');
  assert.match(build, /api-machine\/api-machine\.css/);
});
