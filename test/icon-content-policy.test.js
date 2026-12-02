import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The renderer's Content Security Policy is style-src 'self', which blocks every style attribute written
// with setAttribute. Button icons once set theirs that way and the packaged app logged hundreds of
// refusals on start, with the icons left unsized. Sizing must go through the CSS object model instead.
test('renderer code never writes a style attribute that the content policy would refuse', () => {
  const html = readFileSync(new URL('../src/renderer/index.html', import.meta.url), 'utf8');
  assert.match(html, /style-src 'self'/, 'the policy this test protects is still in force');
  const source = readFileSync(new URL('../src/renderer/icons.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /setAttribute\(\s*['"]style['"]/);
  assert.match(source, /svg\.style\.cssText = ICON_SVG_STYLE/);
});
