// A live chart of the real data this extension already holds: how many setting changes were recorded
// on each of the last fourteen days (the local change history in history.js). It follows the Liveline
// style: a smooth line with a gradient fill, a quiet grid, a pulsing live dot on the newest day, an
// easing value range, and a scrub crosshair with a tooltip that works from the pointer and the keyboard.
// Nothing is invented: a day with no recorded change is a real zero, and with no history at all the
// chart is replaced by an honest empty state. A table of the same numbers is always present as the
// accessible alternative. Under reduced motion the chart snaps to its values and the dot stops pulsing.

export const CHART_DAYS = 14;
const SVG = 'http://www.w3.org/2000/svg';
const W = 320, H = 140, PAD = { l: 28, r: 12, t: 12, b: 24 };

const dayKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** Counts history entries per local day for the last `days` days, oldest first. Entries outside the window are ignored. */
export function activitySeries(entries, now = new Date(), days = CHART_DAYS) {
  const slots = [];
  for (let back = days - 1; back >= 0; back -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
    slots.push({ date: dayKey(date), count: 0 });
  }
  const index = new Map(slots.map((slot, position) => [slot.date, position]));
  for (const entry of entries || []) {
    const time = Date.parse(entry?.at);
    if (Number.isNaN(time)) continue;
    const position = index.get(dayKey(new Date(time)));
    if (position !== undefined) slots[position].count += 1;
  }
  return slots;
}

/** A readable axis ceiling: the largest count rounded up to a tidy step, never below 2. */
export function axisMax(series) {
  const top = Math.max(0, ...series.map(slot => slot.count));
  if (top <= 2) return 2;
  const step = top <= 10 ? 2 : top <= 20 ? 5 : 10;
  return Math.ceil(top / step) * step;
}

/** Plot coordinates for the given values (which may be mid-animation) on the chart's own scale. */
export function plotPoints(values, max) {
  const width = W - PAD.l - PAD.r, height = H - PAD.t - PAD.b;
  return values.map((value, i) => ({ x: PAD.l + (values.length === 1 ? width / 2 : width * i / (values.length - 1)), y: PAD.t + height - height * Math.min(value, max) / max }));
}

/** A smooth path through the points (Catmull-Rom converted to cubic curves). */
export function smoothPath(points) {
  if (!points.length) return '';
  if (points.length === 1) return `M${points[0].x},${points[0].y}`;
  let path = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] || points[i], p1 = points[i], p2 = points[i + 1], p3 = points[i + 2] || p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    const clamp = y => Math.max(PAD.t, Math.min(H - PAD.b, y));
    path += ` C${c1.x.toFixed(1)},${clamp(c1.y).toFixed(1)} ${c2.x.toFixed(1)},${clamp(c2.y).toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return path;
}

const copy = {
  heading: ['Change activity', '更改活動'],
  help: ['Setting changes recorded per day over the last 14 days, from the local history in this browser. Days without a change show as zero.', '過去 14 日每日記錄到嘅設定更改次數，來自呢個瀏覽器嘅本機記錄。冇更改嘅日子顯示零。'],
  empty: ['No setting changes are recorded yet, so there is nothing to chart. The chart appears after your first change.', '暫時未有任何設定更改記錄，所以冇圖表可顯示。第一次更改之後就會出現。'],
  table: ['Show the numbers as a table', '以表格顯示數字'],
  date: ['Day', '日期'], count: ['Changes', '次數'],
  summary: (total, peak, last) => [`${total} setting change${total === 1 ? '' : 's'} in 14 days; busiest day ${peak.date} with ${peak.count}; newest day ${last.date} has ${last.count}.`, `14 日內共有 ${total} 次設定更改；最多係 ${peak.date}（${peak.count} 次）；最新一日 ${last.date} 有 ${last.count} 次。`],
  tooltip: slot => [`${slot.date}: ${slot.count} change${slot.count === 1 ? '' : 's'}`, `${slot.date}：${slot.count} 次更改`],
  updated: time => [`Updated ${time}`, `更新於 ${time}`],
  scrub: ['Use the left and right arrow keys to move along the days.', '用左右方向鍵喺各日之間移動。'],
};
const hhmm = date => `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

/**
 * Mounts the chart into `container`.
 *   readEntries   returns the history entries (newest first or any order)
 *   language      returns en, yue or bilingual
 *   reducedMotion returns true when motion must stop
 *   raf / cancel  animation frame hooks (injected so tests control time)
 */
export function mountActivityChart({ doc, container, readEntries, language = () => 'en', reducedMotion = () => false, now = () => new Date(), raf = cb => setTimeout(() => cb(Date.now()), 16), cancel = id => clearTimeout(id), clock = () => Date.now() }) {
  const text = pair => { const chosen = language(); return chosen === 'yue' ? pair[1] : chosen === 'bilingual' ? pair.join(' / ') : pair[0]; };
  const el = (name, attrs = {}, parent) => { const node = doc.createElementNS ? doc.createElementNS(SVG, name) : doc.createElement(name); for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v); parent?.append?.(node); return node; };
  const html = (name, attrs = {}, parent) => { const node = doc.createElement(name); for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v); parent?.append?.(node); return node; };

  const heading = html('h3', { id: 'activity-heading' }, container);
  const help = html('p', { id: 'activity-help' }, container);
  const empty = html('p', { id: 'activity-empty', role: 'status' }, container);
  const figure = html('figure', { id: 'activity-figure', class: 'activity-figure' }, container);
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', tabindex: '0', class: 'activity-chart', id: 'activity-svg' }, figure);
  const defs = el('defs', {}, svg);
  const gradient = el('linearGradient', { id: 'activity-fill', x1: '0', y1: '0', x2: '0', y2: '1' }, defs);
  el('stop', { offset: '0', 'stop-color': 'currentColor', 'stop-opacity': '0.28' }, gradient);
  el('stop', { offset: '1', 'stop-color': 'currentColor', 'stop-opacity': '0' }, gradient);
  const grid = el('g', { class: 'activity-grid', 'aria-hidden': 'true' }, svg);
  const area = el('path', { class: 'activity-area', fill: 'url(#activity-fill)' }, svg);
  const line = el('path', { class: 'activity-line', fill: 'none' }, svg);
  const cross = el('line', { class: 'activity-cross', y1: String(PAD.t), y2: String(H - PAD.b), visibility: 'hidden' }, svg);
  const dot = el('circle', { class: 'activity-dot', r: '3.5' }, svg);
  const pulse = el('circle', { class: 'activity-pulse', r: '3.5' }, svg);
  const badge = el('text', { class: 'activity-badge', 'text-anchor': 'end' }, svg);
  const tooltip = html('p', { id: 'activity-tooltip', class: 'activity-tooltip', role: 'status', 'aria-live': 'polite' }, figure);
  const hint = html('p', { id: 'activity-hint', class: 'activity-hint' }, figure);
  const updated = html('p', { id: 'activity-updated', class: 'activity-updated' }, figure);
  const details = html('details', { id: 'activity-details' }, figure);
  const summaryLabel = html('summary', {}, details);
  const table = html('table', { id: 'activity-table' }, details);

  let series = [], shown = [], max = 2, selected = -1, frame = null;

  const draw = values => {
    const points = plotPoints(values, max);
    line.setAttribute('d', smoothPath(points));
    area.setAttribute('d', points.length ? `${smoothPath(points)} L${points.at(-1).x.toFixed(1)},${H - PAD.b} L${points[0].x.toFixed(1)},${H - PAD.b} Z` : '');
    const last = points.at(-1);
    if (last) { for (const mark of [dot, pulse]) { mark.setAttribute('cx', last.x.toFixed(1)); mark.setAttribute('cy', last.y.toFixed(1)); } badge.setAttribute('x', String(W - 2)); badge.setAttribute('y', String(Math.max(PAD.t + 8, last.y - 8))); }
  };
  const drawGrid = () => {
    grid.replaceChildren?.();
    const ticks = [0, max / 2, max];
    for (const tick of ticks) {
      const y = PAD.t + (H - PAD.t - PAD.b) * (1 - tick / max);
      el('line', { x1: String(PAD.l), x2: String(W - PAD.r), y1: String(y), y2: String(y) }, grid);
      const label = el('text', { x: String(PAD.l - 4), y: String(y + 3), 'text-anchor': 'end' }, grid);
      label.textContent = String(Math.round(tick));
    }
  };
  const animateTo = target => {
    if (frame !== null) { cancel(frame); frame = null; }
    const from = shown.length === target.length ? [...shown] : target.map(() => 0);
    if (reducedMotion() || from.every((v, i) => v === target[i])) { shown = [...target]; draw(shown); return; }
    const start = clock(), span = 320;
    const step = at => {
      const t = Math.min(1, (at - start) / span), eased = 1 - (1 - t) ** 3;
      shown = target.map((v, i) => from[i] + (v - from[i]) * eased);
      draw(shown);
      frame = t < 1 ? raf(step) : null;
    };
    frame = raf(step);
  };
  const select = index => {
    selected = index;
    if (index < 0 || !series[index]) { cross.setAttribute('visibility', 'hidden'); tooltip.textContent = ''; return; }
    const x = plotPoints(series.map(s => s.count), max)[index].x;
    cross.setAttribute('x1', x.toFixed(1)); cross.setAttribute('x2', x.toFixed(1)); cross.setAttribute('visibility', 'visible');
    tooltip.textContent = text(copy.tooltip(series[index]));
  };

  const render = () => {
    const entries = readEntries() || [];
    const current = now();
    series = activitySeries(entries, current);
    const total = series.reduce((sum, slot) => sum + slot.count, 0);
    heading.textContent = text(copy.heading);
    help.textContent = text(copy.help);
    const hasData = total > 0;
    empty.hidden = hasData; figure.hidden = !hasData;
    empty.textContent = hasData ? '' : text(copy.empty);
    if (!hasData) { shown = []; if (frame !== null) { cancel(frame); frame = null; } return; }
    max = axisMax(series);
    drawGrid();
    const peak = series.reduce((best, slot) => slot.count > best.count ? slot : best, series[0]);
    svg.setAttribute('aria-label', text(copy.summary(total, peak, series.at(-1))));
    summaryLabel.textContent = text(copy.table);
    hint.textContent = text(copy.scrub);
    updated.textContent = text(copy.updated(hhmm(current)));
    badge.textContent = String(series.at(-1).count);
    pulse.setAttribute('class', reducedMotion() ? 'activity-pulse activity-pulse-still' : 'activity-pulse');
    table.replaceChildren?.();
    const head = html('tr', {}, html('thead', {}, table));
    html('th', { scope: 'col' }, head).textContent = text(copy.date);
    html('th', { scope: 'col' }, head).textContent = text(copy.count);
    const body = html('tbody', {}, table);
    for (const slot of series) { const row = html('tr', {}, body); html('td', {}, row).textContent = slot.date; html('td', {}, row).textContent = String(slot.count); }
    animateTo(series.map(s => s.count));
    select(selected >= series.length ? -1 : selected);
  };

  const indexAt = event => {
    const box = svg.getBoundingClientRect?.();
    if (!box || !box.width) return -1;
    const x = (event.clientX - box.left) / box.width * W;
    const width = W - PAD.l - PAD.r;
    return Math.max(0, Math.min(series.length - 1, Math.round((x - PAD.l) / width * (series.length - 1))));
  };
  svg.addEventListener('pointermove', event => { if (series.length) select(indexAt(event)); });
  svg.addEventListener('pointerleave', () => select(-1));
  svg.addEventListener('keydown', event => {
    if (!series.length) return;
    const key = event.key;
    if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'Home' || key === 'End') {
      event.preventDefault();
      const at = selected < 0 ? series.length - 1 : selected;
      select(key === 'Home' ? 0 : key === 'End' ? series.length - 1 : Math.max(0, Math.min(series.length - 1, at + (key === 'ArrowRight' ? 1 : -1))));
    } else if (key === 'Escape') select(-1);
  });
  svg.addEventListener('blur', () => select(-1));

  render();
  return { render, series: () => series.map(slot => ({ ...slot })), select };
}
