import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const css = read('src/renderer/features/settings-layout/board-settings.css');
const app = read('src/renderer/app.js');
const layout = read('src/renderer/features/settings-layout/index.js');

test('the settings search in the page header relabels itself and re-renders when the language changes', () => {
  assert.match(app, /settingsSearch\.dataset\.labelSource='Search settings'/);
  assert.match(app, /const labelSource=input\.dataset\.labelSource;const offLanguage=labelSource\?subscribeLanguage\(\(\)=>\{search\.setAttribute\('label',t\(labelSource\)\);search\.setLanguage\(preferences\.language\);\}\):null;/);
  assert.match(app, /offLanguage\?\.\(\);restore\(\)/, 'the language listener is removed with the search');
});

test('Quick add and every select on the settings page follow a language switch', () => {
  assert.match(layout, /quickLabel\.textContent = L\('Quick add'\)/);
  assert.match(layout, /quickPanel\.setAttribute\('aria-label', L\('Quick add'\)\)/);
  assert.match(layout, /select\.displayText = option\.displayText \?\? option\.textContent/);
});

test('the pages scroll below the header: a margin outside the scroller and a faded top edge', () => {
  assert.match(css, /#view-settings:not\(\[hidden\]\),#view-personalization:not\(\[hidden\]\),#view-access:not\(\[hidden\]\),#view-updates:not\(\[hidden\]\)\{margin-block-start:8px;-webkit-mask-image:linear-gradient\(to bottom,transparent 0,#000 16px\);mask-image:/);
});

test('Local access: the side card spans the tabs and the panel without stretching the tab row, and comes last when narrow', () => {
  assert.match(css, /\.access-workspace>p:first-of-type\{grid-column:1\/-1;grid-row:1\}\.access-workspace>\.access-tabs\{grid-row:2\}\.access-workspace>\.access-side\{grid-column:2;grid-row:2\/span 3;align-self:start;margin-top:0\}/);
  assert.match(css, /\.access-workspace>\.access-side\{order:99;margin-top:16px\}/);
  assert.doesNotMatch(css, /grid-row:2\/span 4/);
});

test('Personalization cards fill the row when a tab has one card, and the surface editor sections are drawn as cards', () => {
  assert.match(css, /grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,340px\),1fr\)\)/);
  assert.match(css, /\.appearance-editor \.appearance-authoring-section\{border:0;border-radius:var\(--bs-rest\)/);
  assert.match(css, /\.appearance-editor \.appearance-property\{border:0;border-radius:18px/);
  assert.match(css, /\.local-ux \.local-ux-history\{display:grid/);
});

test('the update panel stacks when its own column is narrow, folder paths wrap, and Attention modes are tiles', () => {
  const updates = read('src/renderer/features/updates/index.js');
  assert.match(css, /#settings-updates-panel\{container:updates-host\/inline-size;inline-size:100%;box-sizing:border-box\}/);
  assert.match(css, /@container updates-host \(max-width:760px\)\{mfe-updates-panel\{grid-template-columns:minmax\(0,1fr\)\}\}/);
  assert.match(updates, /@container updates-host \(max-width:760px\)\{:host\{grid-template-columns:minmax\(0,1fr\)\}\.install\{grid-column:1;grid-row:auto\}\}/);
  assert.match(css, /#folders-settings :is\(\.setting-value,\.setting-description\)\{overflow-wrap:anywhere;word-break:break-all;max-width:100%\}/);
  assert.match(css, /\.local-ux \.local-ux-section:has\(>\.local-ux-field\[data-setting="Low stimulation"\]\)\{grid-template-columns:repeat\(auto-fit/);
});
