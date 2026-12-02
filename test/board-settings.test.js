import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const css = read('src/renderer/features/settings-layout/board-settings.css');
const layout = read('src/renderer/features/settings-layout/index.js');
const updates = read('src/renderer/features/updates/index.js');
const folders = read('src/renderer/features/data-folders/index.js');

test('the settings sheet is linked just before the clear layout sheet', () => {
  const links = [...read('src/renderer/index.html').matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(links.slice(-4), ['features/settings-layout/board-settings.css', 'features/shell/clear-layout.css', 'features/living-vault/living-pages.css', 'features/living-vault/living-vault.css']);
});

test('the sheet uses motion tokens only: no literal easing curve and no literal animation duration', () => {
  assert.doesNotMatch(css, /cubic-bezier\(|\bease(-in|-out|-in-out)?\b|\blinear\b(?!-)/);
  const animations = [...css.matchAll(/animation:([^;}]+)/g)].map(match => match[1]).filter(value => value !== 'none!important' && value !== 'none');
  assert.ok(animations.length > 10);
  for (const value of animations) assert.match(value, /var\(--motion-/, value);
});

test('every hover and press rule has a transition on the same element', () => {
  const rules = [...css.matchAll(/([^{}]+)\{[^{}]*\}/g)];
  const hovered = new Set(rules.map(match => match[1].trim()).filter(selector => /:hover/.test(selector)).flatMap(selector => selector.split(',')).map(part => part.trim().replace(/:(hover|active|focus-within)/g, '')));
  const withTransition = rules.filter(match => /transition:/.test(match[0])).map(match => match[1]).join(',');
  for (const base of hovered) assert.ok(withTransition.includes(base), `${base} changes on hover and needs a transition`);
});

test('the sheet has still states for reduced motion, motion off and low stimulation', () => {
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)/);
  assert.match(css, /data-motion=off\],\[data-motion=reduced\],\[data-low-stimulation=true\]/);
});

test('no inline style attribute is written by the new code', () => {
  for (const source of [css, layout, folders]) assert.doesNotMatch(source.replace(/\n/g, ' '), /setAttribute\('style'/);
});

test('shapes follow 22 at rest, 16 on hover and 10 when pressed', () => {
  assert.match(css, /--bs-rest:22px;--bs-hover:16px;--bs-press:10px/);
});

test('a hidden settings category stays hidden even for the folders category', () => {
  assert.match(css, /#view-settings #folders-settings\.settings-category-hidden\{display:none\}/);
});

test('the voices row opens the shared voice pickers inline and still links to Personalization', () => {
  assert.match(layout, /quickAdd\.build\(id\)/);
  assert.match(layout, /'narration-voice', 'narration-voice-yue'/);
  assert.match(layout, /openView\('personalization'\)/);
  assert.match(layout, /aria-expanded/);
});

test('the update panel draws a state glyph that matches its state', () => {
  assert.match(updates, /this\.glyph=mk\('svg'/);
  assert.match(updates, /data-kind/);
  for (const kind of ['ok', 'busy', 'bad']) assert.ok(updates.includes(`data-for=${kind}`));
});

test('the folder move drawing is decoration only', () => {
  assert.match(folders, /'aria-hidden': 'true'/);
  assert.match(folders, /moveArt\(\)/);
});
