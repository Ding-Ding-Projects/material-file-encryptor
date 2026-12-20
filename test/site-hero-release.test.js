import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { renderHeroRelease } from '../docs/site/release.js';

function fakeDocument() {
  const line = { hidden: true, children: [], replaceChildren() { this.children = []; }, append(...nodes) { this.children.push(...nodes); } };
  return { line, querySelector: selector => (selector === '#hero-release' ? line : null), createElement: tag => ({ tag, textContent: '' }) };
}

test('the home page shows the release version and when it was published', () => {
  const doc = fakeDocument();
  assert.equal(renderHeroRelease(doc, { tag: 'v1.800.1', publishedAt: '2026-10-16T13:43:54Z' }, 'UTC'), true);
  assert.equal(doc.line.hidden, false);
  assert.equal(doc.line.children[0].textContent, 'Version 1.800.1');
  assert.match(doc.line.children[1].textContent, /^Updated 2026-10-16, 13:43 UTC$/);
});

test('an unusable release record hides the line instead of inventing a version', () => {
  const doc = fakeDocument();
  assert.equal(renderHeroRelease(doc, { tag: '', publishedAt: 'never' }, 'UTC'), false);
  assert.equal(doc.line.hidden, true);
});

test('the product introduction comes before the task grid and has one highlighted main button', () => {
  const home = fs.readFileSync('docs/site/index.html', 'utf8');
  assert.ok(home.indexOf('class="hero container"') < home.indexOf('<!--task-hero-->'));
  assert.equal((home.match(/data-important-button/g) || []).length, 1);
  assert.match(home, /data-important-button href="#download"/);
});
