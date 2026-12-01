import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { activitySeries, axisMax, plotPoints, smoothPath, mountActivityChart, CHART_DAYS } from '../browser-extension/activity-chart.js';

const NOW = new Date(2026, 11, 1, 15, 5);
const at = (day, hour = 10) => new Date(2026, 11, day, hour).toISOString();
const entry = (day, hour) => ({ id: 'a', at: at(day, hour), field: 'theme', from: 'light', to: 'dark' });

test('the series covers the last fourteen local days, counts real entries and shows empty days as zero', () => {
  const series = activitySeries([entry(1), entry(1, 12), entry(0), { id: 'x', at: 'not a date' }], NOW);
  assert.equal(series.length, CHART_DAYS);
  assert.equal(series.at(-1).date, '2026-12-01');
  assert.equal(series.at(-1).count, 2);
  assert.equal(series[0].date, '2026-11-18');
  assert.equal(series.reduce((sum, slot) => sum + slot.count, 0), 3);
});

test('entries older than the window or in the future are never counted', () => {
  const series = activitySeries([entry(1), { id: 'o', at: new Date(2026, 10, 1).toISOString() }, { id: 'f', at: new Date(2026, 11, 20).toISOString() }], NOW);
  assert.equal(series.reduce((sum, slot) => sum + slot.count, 0), 1);
  assert.deepEqual(activitySeries(undefined, NOW).map(slot => slot.count), Array(CHART_DAYS).fill(0));
});

test('the axis ceiling is tidy and never below two', () => {
  const make = counts => counts.map((count, i) => ({ date: String(i), count }));
  assert.equal(axisMax(make([0, 0])), 2);
  assert.equal(axisMax(make([3])), 4);
  assert.equal(axisMax(make([11])), 15);
  assert.equal(axisMax(make([21])), 30);
});

test('plot points stay inside the chart and the path is smooth and finite', () => {
  const values = [0, 4, 1, 4, 0];
  const points = plotPoints(values, 4);
  assert.ok(points.every(p => p.x >= 28 && p.x <= 308 && p.y >= 12 && p.y <= 116));
  const path = smoothPath(points);
  assert.match(path, /^M[\d.]+,[\d.]+( C[\d.\s,]+)+$/);
  assert.ok(!/NaN|Infinity/.test(path));
  assert.equal(smoothPath([]), '');
});

const node = name => {
  const listeners = {};
  const self = { name, attrs: {}, children: [], textContent: '', hidden: false,
    setAttribute(k, v) { self.attrs[k] = String(v); }, append(...kids) { self.children.push(...kids); }, replaceChildren(...kids) { self.children = kids; },
    addEventListener(type, fn) { listeners[type] = fn; }, fire(type, event = {}) { return listeners[type]?.({ preventDefault() {}, ...event }); },
    getBoundingClientRect: () => ({ left: 0, width: 320 }) };
  return self;
};
const fakeDoc = () => ({ createElement: node, createElementNS: (ns, name) => node(name) });
const find = (root, id) => { if (root.attrs?.id === id) return root; for (const child of root.children || []) { const hit = find(child, id); if (hit) return hit; } return null; };
const mount = ({ entries, language = 'en', reduced = false, frames } = {}) => {
  const doc = fakeDoc(), container = node('div');
  const holder = { entries };
  const chart = mountActivityChart({ doc, container, readEntries: () => holder.entries, language: () => language, reducedMotion: () => reduced, now: () => NOW,
    raf: cb => { frames?.push(cb); return frames ? frames.length : 0; }, cancel() {}, clock: () => 0 });
  return { chart, container, holder, doc };
};

test('with no recorded changes there is an honest empty state and no chart', () => {
  const { container } = mount({ entries: [] });
  assert.equal(find(container, 'activity-figure').hidden, true);
  assert.equal(find(container, 'activity-empty').hidden, false);
  assert.match(find(container, 'activity-empty').textContent, /nothing to chart/);
});

test('with data the chart shows the real counts, a summary label, a table with the same numbers and a 24-hour time', () => {
  const { container, chart } = mount({ entries: [entry(1), entry(1, 11), entry(0)] });
  assert.equal(find(container, 'activity-figure').hidden, false);
  assert.match(find(container, 'activity-svg').attrs['aria-label'], /3 setting changes in 14 days/);
  const rows = find(container, 'activity-table').children.find(child => child.name === 'tbody').children;
  assert.equal(rows.length, CHART_DAYS);
  assert.deepEqual(chart.series().filter(slot => slot.count).map(slot => `${slot.date}:${slot.count}`), ['2026-11-30:1', '2026-12-01:2']);
  assert.match(find(container, 'activity-updated').textContent, /Updated 15:05/);
});

test('scrubbing works from the keyboard and the pointer and shows a tooltip for the real value', () => {
  const { container } = mount({ entries: [entry(1), entry(1, 11), entry(0)] });
  const svg = find(container, 'activity-svg'), tooltip = find(container, 'activity-tooltip');
  svg.fire('keydown', { key: 'ArrowLeft' });
  assert.match(tooltip.textContent, /2026-11-30: 1 change$/);
  svg.fire('keydown', { key: 'End' });
  assert.match(tooltip.textContent, /2026-12-01: 2 changes/);
  svg.fire('keydown', { key: 'Home' });
  assert.match(tooltip.textContent, /2026-11-18: 0 changes/);
  svg.fire('keydown', { key: 'Escape' });
  assert.equal(tooltip.textContent, '');
  svg.fire('pointermove', { clientX: 304 });
  assert.match(tooltip.textContent, /2026-12-01/);
  svg.fire('pointerleave');
  assert.equal(tooltip.textContent, '');
});

test('under reduced motion the chart snaps to its values and the live dot stops pulsing; otherwise it eases over frames', () => {
  const still = mount({ entries: [entry(1), entry(1, 11)], reduced: true, frames: [] });
    const pulseOf = root => { const walk = n => (n.attrs?.class || '').startsWith('activity-pulse') ? n : (n.children || []).map(walk).find(Boolean); return walk(root); };
  assert.match(pulseOf(still.container).attrs.class, /activity-pulse-still/);
  assert.ok(find(still.container, 'activity-svg'));
  const lineOf = root => { const walk = n => n.attrs?.class === 'activity-line' ? n : (n.children || []).map(walk).find(Boolean); return walk(root); };
  const snapped = lineOf(still.container).attrs.d;
  assert.ok(snapped.length > 10);

  const frames = [];
  const moving = mount({ entries: [entry(1), entry(1, 11)], reduced: false, frames });
  assert.ok(frames.length > 0, 'an animation frame was requested');
  assert.doesNotMatch(pulseOf(moving.container).attrs.class, /still/);
});

test('rendering again after the history changes updates the chart and returns to the empty state when cleared', () => {
  const { chart, holder, container } = mount({ entries: [entry(1)], reduced: true });
  assert.equal(chart.series().at(-1).count, 1);
  holder.entries = [entry(1), entry(1, 12), entry(1, 13)];
  chart.render();
  assert.equal(chart.series().at(-1).count, 3);
  holder.entries = [];
  chart.render();
  assert.equal(find(container, 'activity-figure').hidden, true);
});

test('the Cantonese and bilingual labels are used and the chart never invents data for empty days', () => {
  const yue = mount({ entries: [entry(1)], language: 'yue' });
  assert.equal(find(yue.container, 'activity-heading').textContent, '更改活動');
  const both = mount({ entries: [entry(1)], language: 'bilingual' });
  assert.equal(find(both.container, 'activity-heading').textContent, 'Change activity / 更改活動');
  assert.equal(yue.chart.series().filter(slot => slot.count === 0).length, CHART_DAYS - 1);
});

test('the stylesheet ships a reduced-motion rule for the pulse and keeps the chart inside a narrow screen', async () => {
  const css = await fs.readFile('browser-extension/options.css', 'utf8');
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{\.activity-pulse\{animation:none/);
  assert.match(css, /\.activity-chart\{[^}]*inline-size:100%;max-inline-size:100%/);
  assert.match(css, /\.sound-row>md-slider\{[^}]*min-inline-size:0/);
});
