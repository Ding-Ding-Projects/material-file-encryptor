import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const css = read('src/renderer/features/shell/clear-layout.css');
const navigation = read('src/renderer/features/shell/navigation.js');

test('the clear layout and living vault sheets load last, followed only by the Expressive finishing layer', () => {
  const links = [...read('src/renderer/index.html').matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(links.slice(-4), ['features/shell/clear-layout.css', 'features/living-vault/living-pages.css', 'features/living-vault/living-vault.css', 'features/shell/expressive.css']);
});

test('every drawer destination has a page title and purpose in both languages', () => {
  const source = read('src/renderer/features/shell/page-intro.js');
  for (const id of ['home', 'drive', 'offline', 'history', 'recycle', 'storage', 'split-storage', 'shared', 'tools', 'settings', 'updates', 'personalization', 'access', 'help', 'documentation', 'changelog'])
    { const line = source.split('\n').find(row => row.trim().startsWith(id + ':[[') || row.trim().startsWith("'" + id + "':[[")); assert.ok(line, id); assert.equal((line.match(/'[^']+','[^']+'/g) || []).length, 2, id + ' needs a bilingual title and purpose'); }
});

test('drawer labels wrap and the drawer keeps a readable width above 839 px', () => {
  assert.doesNotMatch(navigation, /\.label\{[^}]*text-overflow:ellipsis/);
  const width = Number(/:root\[data-max1100\]:not\(\[data-max839\]\) body>\.app-shell\{grid-template-columns:(\d+)px/.exec(css)[1]);
  assert.ok(width >= 248);
});

test('window buttons shrink at narrow widths instead of leaving the window', () => {
  assert.match(css, /:root\[data-max560\] \.window-controls md-icon-button\{width:36px/);
  assert.match(css, /\.window-controls[^{]*\{flex:none\}/);
});

test('bilingual text fills every placeholder, not only the first', () => {
  const offenders = [];
  const walk = folder => { for (const entry of fs.readdirSync(folder, {withFileTypes: true})) { const file = path.join(folder, entry.name); if (entry.isDirectory()) walk(file); else if (entry.name.endsWith('.js') && /\.replace\('\{[a-zA-Z]+\}'/.test(fs.readFileSync(file, 'utf8'))) offenders.push(file); } };
  walk(fileURLToPath(new URL('../src/renderer', import.meta.url)));
  assert.deepEqual(offenders, []);
});

test('the warning colour is set again for the dark theme', () => {
  assert.match(css, /:root\[data-theme=dark\]\{--v2-warn:#E9B25C\}/);
});

test('page header motion stops for reduced motion, motion off and low stimulation', () => {
  assert.match(css, /prefers-reduced-motion:reduce\)\{\.page-intro/);
  assert.match(css, /\[data-motion=off\],\[data-motion=reduced\],\[data-low-stimulation=true\]/);
});

test('a finished split job no longer blocks the page, and a running one does', async () => {
  const {normalizeSplitStatus} = await import('../src/renderer/features/split-storage/model.js');
  assert.equal(normalizeSplitStatus({job: {phase: 'done', running: false}}).job.active, false);
  assert.equal(normalizeSplitStatus({job: {phase: 'done'}}).job.active, false);
  assert.equal(normalizeSplitStatus({job: {phase: 'copying', running: true}}).job.active, true);
  assert.equal(normalizeSplitStatus({job: {phase: 'copying'}}).job.active, true);
});
