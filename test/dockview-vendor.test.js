import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';

const root = new URL('../', import.meta.url), vendor = new URL('src/renderer/vendor/dockview/', root);
const provenance = JSON.parse(fs.readFileSync(new URL('provenance.json', vendor), 'utf8'));
const lf = file => fs.readFileSync(file).toString('utf8').replaceAll('\r\n', '\n');

test('the pinned dockview files are exactly the recorded build', () => {
  assert.match(provenance.commit, /^[0-9a-f]{40}$/); assert.equal(provenance.licence, 'MIT');
  for (const name of ['dockview-core.mjs', 'dockview.css', 'LICENCE.md'])
    assert.equal(createHash('sha256').update(lf(new URL(name, vendor))).digest('hex'), provenance.sha256[name], name);
  assert.match(lf(new URL('LICENCE.md', vendor)), /MIT/);
});

test('only the MIT core is used, and no other docking library arrives', () => {
  const pkg = JSON.parse(fs.readFileSync(new URL('package.json', root), 'utf8'));
  const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
  for (const name of names) assert.doesNotMatch(name, /dockview|golden-layout|flexlayout|rc-dock|react-mosaic|phosphor|lumino|split\.?js|allotment/i, name);
  const code = lf(new URL('dockview-core.mjs', vendor));
  assert.match(code, /@license MIT/); assert.doesNotMatch(code, /from\s*['"]dockview-enterprise['"]|import\(['"]dockview-enterprise/);
  assert.doesNotMatch(code, /\beval\(|new Function\(/);
});
