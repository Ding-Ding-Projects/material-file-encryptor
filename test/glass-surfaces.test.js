import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadSettings, DEFAULT_SETTINGS } from '../src/renderer/preferences.js';

const css = readFileSync(new URL('../src/renderer/features/shell/glass-surfaces.css', import.meta.url), 'utf8');

test('glass is on by default and a saved choice is kept', () => {
  assert.equal(DEFAULT_SETTINGS.glass, true);
  const storage = value => ({ getItem: () => JSON.stringify(value) });
  assert.equal(loadSettings(storage({ glass: false })).glass, false);
  assert.equal(loadSettings(storage({ glass: 'yes' })).glass, true, 'an invalid value falls back to the default');
});

test('glass changes surfaces only, and always yields to accessibility settings', () => {
  assert.match(css, /@media not \(\(prefers-reduced-transparency:reduce\) or \(forced-colors:active\) or \(prefers-contrast:more\)\)/);
  for (const rule of css.match(/:root\[data-glass=on\][^{]*\{/g)) assert.match(rule, /:not\(\[data-low-stimulation=true\]\)/, rule);
  // No layout property may change: the design keeps the current layout exactly.
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ''), /\b(margin|padding|width|height|inset|top|left|right|bottom|display|grid|flex|gap|position|border-radius|font)[a-z-]*\s*:/);
  const index = readFileSync(new URL('../src/renderer/index.html', import.meta.url), 'utf8');
  assert.match(index, /<md-switch id="glass-setting"[^>]*aria-label="Glass surfaces"/);
});
