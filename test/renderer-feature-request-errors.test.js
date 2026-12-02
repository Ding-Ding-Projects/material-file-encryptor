import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {plainErrorMessage} from '../src/shared/ipc-error.js';

// Pages print error.message as it is. In the packaged app the Documents and downloads page showed
// "Error invoking remote method 'feature:request': Error: Unlock the drive before ...". The renderer's single
// feature request function drops that wrapper so every page shows only the message.
test('feature requests from pages reject with the message alone, without the Electron wrapper', async () => {
  const app = fs.readFileSync(new URL('../src/renderer/app.js', import.meta.url), 'utf8');
  const source = app.slice(app.indexOf('function featureRequest('), app.indexOf('function exportText('));
  const api = {featureRequest: async () => { throw new Error("Error invoking remote method 'feature:request': Error: Unlock the drive before using account and publication workflows."); }};
  const context = vm.createContext({api, plainErrorMessage, Promise, Error});
  vm.runInContext(source, context);
  await assert.rejects(context.featureRequest('workflow', 'documents'), error => error.message === 'Unlock the drive before using account and publication workflows.');
  api.featureRequest = async () => 'ok';
  assert.equal(await context.featureRequest('workflow', 'documents'), 'ok');
});
