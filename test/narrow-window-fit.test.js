import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = relative => fs.readFileSync(new URL('../' + relative, import.meta.url), 'utf8');

// Measured in the packaged app at 360 px: the Files search started 6 px left of its row and lost its rounded edge,
// because the three icon buttons kept Material's 64 px minimum; and the drive name in the title bar ran 14 px past
// its 68 px button, so it was cut without an ellipsis.
test('at 360 px the Files toolbar icons are 48 px wide so the search keeps its whole field', () => {
  const css = read('src/renderer/features/living-vault/living-vault.css');
  assert.match(css, /:root\[data-max560\] #drive-content \.path-bar \.toolbar-actions>md-text-button\{flex:none;inline-size:48px;min-width:48px;/);
  const search = /:root\[data-max560\] #drive-content \.path-bar \.toolbar-actions>mfe-search\{[^}]*min-width:(\d+)px/.exec(css);
  assert.ok(search && Number(search[1]) + 3 * 48 + 3 * 2 <= 304, 'search minimum plus three buttons and gaps fits the 304 px row');
});

test('at 400 px and below the drive name fits inside the title bar switcher', () => {
  const css = read('src/renderer/features/shell/clear-layout.css');
  const rule = /:root\[data-max400\] mfe-titlebar \.drive-switcher-name\{max-width:(\d+)px\}/.exec(css);
  assert.ok(rule, 'the narrow name rule exists');
  // 6 px leading space, the name, 4 px before a 9 px caret and 2 px trailing space must fit the 68 px the button gets.
  assert.ok(6 + Number(rule[1]) + 4 + 9 + 2 <= 68);
});
