import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { validateFeatureRequest } from '../src/main/validation.js';

test('the desktop window can reach every Quick pack action, and the browser cannot', () => {
  for (const action of ['pickSources', 'quickPackDropped', 'quickPackPlan', 'quickPackStart', 'quickPackControl', 'quickPackStatus']) {
    assert.equal(validateFeatureRequest('virtual-disks', action, {}).action, action);
    assert.throws(() => validateFeatureRequest('virtual-disks', action, {}, { browser: true }));
  }
});

test('the virtual disks page offers a Quick pack tab with drop, pickers, options and progress', async () => {
  const [page, tabs, styles, host] = await Promise.all([
    fs.readFile(new URL('../src/renderer/features/virtual-disks/index.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/renderer/features/toolbox/board-tools.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/renderer/features/toolbox/board-tools.css', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/main/feature-services.js', import.meta.url), 'utf8')
  ]);
  assert.match(tabs, /\['pack', \['Quick pack', '快速打包'\]\]/);
  assert.match(styles, /\[data-bt-tab=pack\] \.studio-grid>\.vd-pack\{display:grid\}/);
  for (const action of ['quickPackDropped', 'quickPackPlan', 'quickPackStart', 'quickPackControl', 'quickPackStatus', 'pickSources']) assert.match(page, new RegExp("request\\('" + action + "'"));
  assert.match(page, /role', 'progressbar'/);
  assert.match(host, /sources:async kind=>/);
});

test('chains, VHD Sets and Dev Drive have their own tabs, actions and two-key confirmations', async () => {
  const [page, tabs, registry] = await Promise.all([
    fs.readFile(new URL('../src/renderer/features/virtual-disks/index.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/renderer/features/toolbox/board-tools.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/shared/destructive-actions.js', import.meta.url), 'utf8')
  ]);
  for (const tab of ['chains', 'sets', 'devdrive']) assert.match(tabs, new RegExp("\\['" + tab + "', \\["));
  for (const action of ['chain', 'createDifferencing', 'merge', 'setCreate', 'setList', 'setTake', 'setApply', 'setDelete', 'setAttach', 'devDriveCheck', 'devDriveCreate']) {
    assert.match(page, new RegExp("request\\('" + action + "'"));
    assert.equal(validateFeatureRequest('virtual-disks', action, {}).action, action);
  }
  for (const id of ['desktop.virtual-disk-merge', 'desktop.virtual-disk-set-apply', 'desktop.virtual-disk-set-delete']) { assert.ok(page.includes(id)); assert.ok(registry.includes(id)); }
  assert.ok(!page.includes("request('devDriveAntivirus'"), 'turning Dev Drive antivirus off is never offered');
});
