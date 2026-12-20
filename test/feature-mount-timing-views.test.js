import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// A page whose id the renderer timing does not know throws before its feature loads, so the page stays blank.
test('every mounted feature page is a known timing view', () => {
  const app = fs.readFileSync('src/renderer/app.js', 'utf8');
  const timing = fs.readFileSync('src/renderer/performance-timing.js', 'utf8');
  const known = new Set([...timing.split('\n')[1].matchAll(/'([a-z0-9-]+)'/g)].map(match => match[1]));
  const mounted = [...new Set([...app.matchAll(/mountFeature\('([a-z0-9-]+)'/g)].map(match => match[1]))];
  assert.ok(mounted.length > 20);
  assert.deepEqual(mounted.filter(id => !known.has(id)), []);
});
