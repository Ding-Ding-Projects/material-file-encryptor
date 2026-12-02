import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tabOverhang} from '../src/renderer/features/shell/tab-overhang.js';

// In the packaged app the active tab's close button was cut at the strip's right edge: dockview scrolled the strip
// before the tab grew to show its Close label. The dock nudges the strip by the measured overhang afterwards.
const strip = {left: 312, right: 1030, width: 718};
test('a tab cut at the right edge scrolls right by its overhang plus a margin', () => {
  assert.equal(tabOverhang({left: 900, right: 1050, width: 150}, strip), 24);
});
test('a tab cut at the left edge scrolls left, and a tab that fits does not move the strip', () => {
  assert.equal(tabOverhang({left: 300, right: 420, width: 120}, strip), -16);
  assert.equal(tabOverhang({left: 500, right: 650, width: 150}, strip), 0);
});
test('a tab wider than the strip is aligned to its start', () => {
  assert.equal(tabOverhang({left: 200, right: 1100, width: 900}, strip), -112);
});
test('every refresh settles the active tab after dockview has scrolled', () => {
  const source = fs.readFileSync(new URL('../src/renderer/features/shell/dock-workspace.js', import.meta.url), 'utf8');
  assert.match(source, /revealActiveTabs\(api\);\s*settleActiveTabs\(\);/);
  assert.match(source, /strip\.scrollLeft \+= tabOverhang\(tab\.getBoundingClientRect\(\), strip\.getBoundingClientRect\(\)\)/);
});

test('every activation settles the active tab, including activations that do not refresh the dock', () => {
  const source = fs.readFileSync(new URL('../src/renderer/features/shell/dock-workspace.js', import.meta.url), 'utf8');
  assert.match(source, /api\.onDidActivePanelChange\(\(\) => settleActiveTabs\(\)\)/);
});

test('the nudge is repeated after dockview has finished its own scrolling', async () => {
  const {SETTLE_DELAYS} = await import('../src/renderer/features/shell/tab-overhang.js');
  assert.ok(SETTLE_DELAYS.some(delay => delay >= 200), 'one check comes after the roughly 120 ms dockview takes');
  const source = fs.readFileSync(new URL('../src/renderer/features/shell/dock-workspace.js', import.meta.url), 'utf8');
  assert.match(source, /for \(const delay of SETTLE_DELAYS\) win\?\.setTimeout\?\.\(nudge, delay\);/);
});
