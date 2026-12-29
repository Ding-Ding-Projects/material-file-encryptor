import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const read = file => fs.readFile(new URL(`../${file}`, import.meta.url), 'utf8');

test('My brother is mad is one global titlebar button and one exact dialog title', async () => {
  const [html, module, app] = await Promise.all([read('src/renderer/index.html'), read('src/renderer/features/bandwidth/limiter-dialog.js'), read('src/renderer/app.js')]);
  assert.equal((html.match(/id="bandwidth-limiter-button"/g) || []).length, 1);
  assert.match(html, /aria-label="My brother is mad"/);
  assert.match(html, /title="My brother is mad"/);
  assert.match(html, /features\/bandwidth\/limiter\.css/);
  assert.match(module, /const TITLE = 'My brother is mad'/);
  assert.match(module, /headline\.textContent = TITLE/);
  assert.match(app, /installBandwidthLimiter\(\{doc:document,button:\$\('bandwidth-limiter-button'\)/);
  assert.match(app, /foundation\.registerCommands\(\[\{id:'bandwidth:open'/);
});

test('bandwidth limiting stays inside the app HTTP paths and persists through a bounded bridge', async () => {
  const [main, preload, validation, limiter, workflow, schedule] = await Promise.all([
    read('src/main/main.js'), read('src/main/preload.cjs'), read('src/main/validation.js'), read('src/main/bandwidth-limiter.js'), read('src/main/workflow-services.js'), read('src/main/schedule-source.js')
  ]);
  assert.match(main, /installBandwidthFetch\(\);/);
  assert.match(main, /loadBandwidthSettings\(path\.join\(app\.getPath\('userData'\), 'bandwidth\.json'\)\)/);
  assert.match(main, /method === 'bandwidthStatus'/);
  assert.match(main, /method === 'setBandwidth'/);
  assert.match(preload, /bandwidthStatus: \(\) => invoke\('bandwidthStatus'\)/);
  assert.match(preload, /setBandwidth: settings => invoke\('setBandwidth', settings\)/);
  assert.match(validation, /bandwidthStatus: \{\}/);
  assert.match(validation, /setBandwidth: \{ uploadKbps: 'bandwidth', downloadKbps: 'bandwidth' \}/);
  assert.match(limiter, /version: 1/);
  assert.match(workflow, /consumeBandwidth\('download',chunk\.length,signal\)/);
  assert.match(schedule, /consumeBandwidth\('download',chunk\.length,signal\)/);
  for (const source of [main, limiter, workflow, schedule]) {
    assert.doesNotMatch(source, /netsh|New-NetQosPolicy|Set-NetQosPolicy|winsock|\btc\s/);
  }
});
