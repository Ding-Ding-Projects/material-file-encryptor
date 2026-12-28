import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {operationLabel} from '../src/renderer/operation-notifications.js';
import {cantonese} from '../src/renderer/i18n.js';

// The packaged app's Transfers list read "23e6df1de4b64346bebe123250827636: completed": the internal operation id
// and an untranslated state. The row names the kind of work, its state and the file count instead.
test('a transfer row names the work and its state, never the operation id', () => {
  const record = {operationId: '23e6df1de4b64346bebe123250827636', kind: 'import', state: 'completed', completedFiles: 3, totalFiles: 3};
  assert.equal(operationLabel(record), 'Import: Completed · 3 of 3 files');
  assert.doesNotMatch(operationLabel(record), /23e6df/);
  assert.equal(operationLabel({operationId: 'x', state: 'running', progress: 40}), 'File operation: Running · 40%');
  const yue = operationLabel(record, text => cantonese[text] ?? text);
  assert.equal(yue, '匯入: 已完成 · 3 個檔案中嘅 3 個');
});

test('the transfers list uses the label helper and dates use the 24-hour clock', () => {
  const app = fs.readFileSync(new URL('../src/renderer/app.js', import.meta.url), 'utf8');
  assert.match(app, /label\.textContent=operationLabel\(operation,text=>t\(text\)\);/);
  assert.doesNotMatch(app, /label\.textContent=`\$\{operation\.label\|\|operation\.type\|\|operation\.operationId/);
  assert.match(app, /function formatDate\(date\)[^\n]*hourCycle:'h23'/);
});

test('bilingual transfer rows fill the file count in both languages', () => {
  const label = operationLabel({kind: 'import', state: 'completed', completedFiles: 2, totalFiles: 5}, text => text === '{done} of {total} files' ? '{done} of {total} files · {total} 個檔案中嘅 {done} 個' : text);
  assert.match(label, /2 of 5 files · 5 個檔案中嘅 2 個/);
});

test('native file imports are labelled Importing, not Uploading', () => {
  const app = fs.readFileSync(new URL('../src/renderer/app.js', import.meta.url), 'utf8');
  assert.match(app, /const OPERATION_TITLES=\{import:'Importing'/);
  const shell = fs.readFileSync(new URL('../src/renderer/features/shell/copy.js', import.meta.url), 'utf8');
  assert.match(shell, /'Importing': '匯入緊'/);
  const confusion = fs.readFileSync(new URL('../src/renderer/features/confusion/model.js', import.meta.url), 'utf8');
  assert.match(confusion, /import: 'Importing'/);
});
