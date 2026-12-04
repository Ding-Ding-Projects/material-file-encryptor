import test from 'node:test';
import assert from 'node:assert/strict';
import { readyBannerModel, mountReadyBanner, READY_COPY, UPDATE_COMMANDS } from '../src/renderer/features/updates/ready-banner.js';
import { fakeDocument, memoryStorage } from './batch-i-fake-dom.js';

const READY = { state: 'ready', unsigned: true, desktopAvailable: true, canInstall: true, activeWork: false, update: { version: '1.4.0', releaseUrl: 'https://github.com/Ding-Ding-Projects/material-file-encryptor/releases/tag/v1.4.0' } };
const flush = () => new Promise(resolve => setImmediate(resolve));

test('the model shows the exact version, notes link and unsigned warning, and blocks restart over active or unsaved work', () => {
  const view = readyBannerModel(READY);
  assert.deepEqual([view.kind, view.version, view.unsigned, view.canRestart], ['ready', '1.4.0', true, true]);
  assert.match(view.notes, /releases\/tag\/v1\.4\.0$/);
  assert.equal(readyBannerModel({ ...READY, update: { ...READY.update, releaseUrl: 'https://evil.example/' } }).notes, '');
  assert.equal(readyBannerModel({ ...READY, activeWork: true }).canRestart, false);
  assert.equal(readyBannerModel(READY, { unsaved: ['Notes.txt'] }).canRestart, false);
  assert.equal(readyBannerModel(READY, { deferredVersion: '1.4.0' }).kind, 'chip');
  assert.equal(readyBannerModel(READY, { deferredVersion: '1.3.0' }).kind, 'ready', 'Later applies only to the version it was chosen for');
  for (const state of ['idle', 'checking', 'available', 'downloading', 'current', 'unavailable']) assert.equal(readyBannerModel({ state }).kind, 'none', state);
  assert.deepEqual(readyBannerModel({ state: 'failed', reason: 'PACKAGE_HASH_MISMATCH' }), { kind: 'failed', reason: 'PACKAGE_HASH_MISMATCH' });
  assert.equal(readyBannerModel({ state: 'failed', reason: 'X' }, { dismissedFailure: 'X' }).kind, 'none');
});

test('the banner restarts only on the person\'s choice, and never over unsaved work', async () => {
  const doc = fakeDocument(), host = doc.createElement('div'), requests = [];
  let unsaved = ['Report.docx'];
  const banner = mountReadyBanner(host, { storage: memoryStorage(), services: { request: async action => { requests.push(action); return action === 'status' ? READY : { ...READY, state: 'restart-requested' }; }, unsaved: async () => unsaved } });
  await flush(); await flush();
  assert.deepEqual(requests, ['status'], 'nothing installs by itself');
  const restart = host.find(node => node.attributes['data-appearance-id'] === 'update-ready-restart');
  assert.equal(restart.disabled, true); assert.match(host.text, /Report\.docx/); assert.match(host.text, /unsigned/);
  await banner.restart(); assert.deepEqual(requests, ['status'], 'restart refused while work is unsaved');
  unsaved = [];
  await banner.restart(); assert.deepEqual(requests, ['status', 'install']);
  banner.destroy();
});

test('Later folds the banner into a persistent chip for that version and survives a reload', async () => {
  const doc = fakeDocument(), storage = memoryStorage();
  const host = doc.createElement('div');
  const banner = mountReadyBanner(host, { storage, services: { request: async () => READY, unsaved: async () => [] } });
  await flush(); await flush();
  banner.later();
  assert.equal(banner.view.kind, 'chip'); assert.ok(host.find(node => node.tag === 'md-assist-chip'));
  banner.destroy();
  const again = mountReadyBanner(doc.createElement('div'), { storage, services: { request: async () => READY } });
  await flush(); assert.equal(again.view.kind, 'chip');
  again.update({ ...READY, update: { ...READY.update, version: '1.5.0' } }); assert.equal(again.view.kind, 'ready');
});

test('an update failure is shown in words with a retry, in English or Cantonese', async () => {
  const doc = fakeDocument(), host = doc.createElement('div');
  const banner = mountReadyBanner(host, { language: 'yue', storage: memoryStorage(), services: { request: async () => ({ state: 'failed', reason: 'INVALID_RELEASE' }) } });
  await flush();
  assert.match(host.text, new RegExp(READY_COPY.failedTitle[1])); assert.match(host.text, /INVALID_RELEASE/);
  banner.destroy();
  assert.equal(UPDATE_COMMANDS[0].action, 'check');
});
