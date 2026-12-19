import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createConfusionTracker, clock } from '../src/renderer/features/confusion/model.js';
import { CONFUSION_LABEL } from '../src/renderer/features/confusion/index.js';
import { CONFUSION_COPY, CONFUSION_HELP } from '../src/renderer/features/confusion/copy.js';

const app = readFileSync(new URL('../src/renderer/app.js', import.meta.url), 'utf8');

test('the tab label is only the chick, in the strip, the page title and the canonical tab', () => {
  assert.equal(CONFUSION_LABEL, '🐤');
  assert.match(app, /mountFeature\('confusion','🐤','🐤',/);
});

test('a running job, a queued job and a failed job each land in their own section', () => {
  let clockMs = Date.UTC(2026, 11, 19, 16, 52, 10);
  const tracker = createConfusionTracker({ now: () => clockMs });
  const view = tracker.update([
    { operationId: 'a', kind: 'sync', state: 'running', totalBytes: 1000, bytesCompleted: 420, stepLabel: 'Step 3 of 5' },
    { operationId: 'b', kind: 'pack', state: 'queued', waitsFor: 'the backup' },
    { operationId: 'c', kind: 'export', state: 'failed', error: 'A file is still open.' },
    { operationId: 'd', kind: 'copy', state: 'completed' },
  ]);
  assert.deepEqual(view.running.map(r => [r.id, r.progress, r.step]), [['a', 42, 'Step 3 of 5']]);
  assert.deepEqual(view.waiting.map(r => [r.id, r.waitsFor]), [['b', 'the backup']]);
  assert.equal(view.problems.length, 1);
  assert.match(view.problems[0].title, /Exporting failed/);
  assert.equal(view.problems[0].detail, 'A file is still open.');
});

test('the time a step was reached stays fixed until the step changes', () => {
  let clockMs = 1000;
  const tracker = createConfusionTracker({ now: () => clockMs });
  const first = tracker.update([{ id: 'x', state: 'running', stepLabel: 'Step 1' }]).running[0].reachedAt;
  clockMs = 5000;
  assert.equal(tracker.update([{ id: 'x', state: 'running', stepLabel: 'Step 1' }]).running[0].reachedAt, first);
  assert.equal(tracker.update([{ id: 'x', state: 'running', stepLabel: 'Step 2' }]).running[0].reachedAt, 5000);
});

test('a problem is kept once, newest first, within the limit', () => {
  const tracker = createConfusionTracker({ limit: 2 });
  tracker.report({ id: 'one', title: 'One' }); tracker.report({ id: 'one', title: 'One again' });
  tracker.report({ id: 'two', title: 'Two' }); tracker.report({ id: 'three', title: 'Three' });
  assert.deepEqual(tracker.problems().map(p => p.id), ['three', 'two']);
});

test('copy and help exist in English and Cantonese', () => {
  for (const [key, pair] of Object.entries(CONFUSION_COPY)) assert.ok(pair[0] && pair[1], key);
  assert.ok(CONFUSION_HELP.length >= 4);
  for (const [q, a] of CONFUSION_HELP) assert.ok(q[0] && q[1] && a[0] && a[1]);
  assert.match(clock(Date.UTC(2026, 0, 1, 1, 2, 3)), /^\d\d:\d\d:\d\d$/);
});
