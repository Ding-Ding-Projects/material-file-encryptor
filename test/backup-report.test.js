import test from 'node:test';
import assert from 'node:assert/strict';
import { createOverviewReport } from '../src/renderer/features/storage-maintenance/backup-report.js';
import { backupStage } from '../src/renderer/features/storage-maintenance/backup-stage-model.js';

const drive = (id, extra = {}) => ({
  sessionId: id, deviceId: id.repeat(32), name: 'Studio', repository: 'owner/drives', enabled: true, phase: 'idle', ...extra
});
const tick = () => new Promise(resolve => setImmediate(resolve));
function fixture(save = async () => ({ saved: true })) {
  const calls = [];
  const el = (tag, props = {}, children = []) => ({
    tag, ...props, children,
    setAttribute(name, value) { this[name] = value; },
    replaceChildren(...items) { this.children = items; },
    addEventListener(name, fn) { this[name] = fn; }
  });
  const report = createOverviewReport(el, {
    exportRegistryStorage(payload) { calls.push(payload); return save(); }
  }, () => 'bilingual');
  const [, picker, dockerfile, compose, feedback] = report.element.children;
  function update(drives, failed = false) {
    const status = { drives, settings: { enabled: true }, online: true, signedIn: true };
    report.update(backupStage(status), drives, failed);
  }
  return { update, calls, picker, dockerfile, compose, feedback, root: report.element };
}

test('overview actions follow the named card across progress, pause, attention and completion even with duplicate names', async () => {
  const { update, calls, dockerfile, compose, feedback, root } = fixture();
  for (const patch of [
    { phase: 'backing-up', progress: { step: 'preparing' }, enabled: false },
    { phase: 'backing-up', progress: { step: 'uploading' } },
    { phase: 'paused', pausedByUser: true },
    { phase: 'needs-attention' },
    { lastBackup: '2026-12-29T01:00:00Z' }
  ]) {
    update([drive('a', { lastBackup: '2026-12-25T01:00:00Z' }), drive('b', patch)]);
    assert.equal(root.hidden, false);
    assert.match(root['aria-label'], /For the curious · 想知多啲？ · Studio/);
    for (const button of [dockerfile, compose]) {
      assert.equal(button.disabled, false);
      button.click();
      await tick();
      assert.deepEqual(calls.pop(), { sessionId: 'b', deviceId: 'b'.repeat(32), repository: 'owner/drives', overview: true, format: button['data-format'] });
      assert.match(feedback.textContent, /Backup report saved/);
    }
  }
});

test('ambiguous idle status requires an explicit choice and stale or incomplete identity disables saving', async () => {
  const { update, calls, picker, dockerfile, feedback } = fixture(async () => ({ canceled: true }));
  const drives = [drive('a'), drive('b')];
  update(drives);
  assert.equal(picker.hidden, false);
  assert.equal(dockerfile.disabled, true);
  picker.value = picker.children[2].value;
  picker.change();
  update(drives);
  dockerfile.click();
  await tick();
  assert.equal(calls[0].sessionId, 'b');
  assert.match(feedback.textContent, /Save cancelled/);
  update(drives, true);
  assert.equal(dockerfile.disabled, true);
  update([drive('a', { phase: 'backing-up', deviceId: null }), drive('b')]);
  assert.equal(dockerfile.disabled, true);
  update([drive('a', { phase: 'backing-up' }), drive('a')]);
  assert.equal(dockerfile.disabled, true);
  assert.equal(calls.length, 1);
});

test('a pending report cannot be duplicated or relabelled for a different drive', async () => {
  let finish;
  const { update, calls, dockerfile, compose, feedback } = fixture(() => new Promise(resolve => { finish = resolve; }));
  update([drive('a')]);
  dockerfile.click();
  update([drive('a')]);
  compose.click();
  assert.equal(calls.length, 1);
  update([drive('b')]);
  finish({ saved: true });
  await tick();
  assert.equal(feedback.textContent, '');
  assert.equal(compose.disabled, false);
});
