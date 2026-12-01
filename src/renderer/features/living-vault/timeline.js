const NS = 'http://www.w3.org/2000/svg';
export const TIMELINE_LIMIT = 12;
export const TIMELINE_BOX = Object.freeze({width: 640, height: 150, pad: 44});

const round = value => Math.round(value * 100) / 100;

/**
 * Where each saved version sits on the drawn timeline. Real versions only: the oldest on the left, the newest on the
 * right, evenly spaced (the labels carry the dates), with a gentle wave so the line reads as a path. When there are
 * more versions than fit, the most recent ones are drawn and the selected version is kept in view.
 */
export function timelineModel(records, selectedId = null, {limit = TIMELINE_LIMIT, width = TIMELINE_BOX.width, height = TIMELINE_BOX.height, pad = TIMELINE_BOX.pad} = {}) {
  const dated = (Array.isArray(records) ? records : []).map(record => ({record, time: Date.parse(record?.timestampUtc)})).filter(item => Number.isFinite(item.time) && typeof item.record?.id === 'string');
  dated.sort((a, b) => a.time - b.time || String(a.record.id).localeCompare(String(b.record.id)));
  let shown = dated.slice(Math.max(0, dated.length - limit));
  const chosen = dated.find(item => item.record.id === selectedId);
  if (chosen && !shown.includes(chosen)) shown = [chosen, ...shown.slice(1)];
  const count = shown.length, middle = height / 2 - 6, amplitude = Math.min(24, height / 6);
  const points = shown.map((item, index) => ({
    id: item.record.id,
    time: item.time,
    x: round(count === 1 ? width / 2 : pad + (index * (width - pad * 2)) / (count - 1)),
    y: round(middle + Math.sin(index * 1.25 + 0.6) * amplitude),
    selected: item.record.id === selectedId,
    kind: count > 1 && index === 0 ? 'start' : count > 1 && index === count - 1 ? 'now' : 'mid',
    labeled: index === 0 || index === count - 1 || item.record.id === selectedId,
    available: item.record.isAvailable !== false,
  }));
  return {points, total: dated.length, omitted: dated.length - count, path: smoothPath(points), selectedIndex: points.findIndex(point => point.selected)};
}

/** A smooth line through the points (Catmull-Rom turned into cubic curves). Empty for fewer than two points. */
export function smoothPath(points) {
  if (points.length < 2) return '';
  let d = `M${points[0].x} ${points[0].y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const before = points[index - 1] || points[index], from = points[index], to = points[index + 1], after = points[index + 2] || to;
    d += `C${round(from.x + (to.x - before.x) / 6)} ${round(from.y + (to.y - before.y) / 6)} ${round(to.x - (after.x - from.x) / 6)} ${round(to.y - (after.y - from.y) / 6)} ${to.x} ${to.y}`;
  }
  return d;
}

/**
 * Draws the timeline into `host`. It reads the same records the History table shows and only decorates: the table and
 * its radio buttons stay the accessible way to choose a version, so the picture is hidden from assistive technology and
 * a plain sentence beside it says what is shown. Clicking a point selects that version through `onSelect`.
 * The selection marker is one element that travels between versions with a CSS transition, so it stops with the motion
 * tokens, with reduced motion and with motion switched off.
 */
export function mountHistoryTimeline({doc, host, formatDate = String, translate = value => value, onSelect = () => {}}) {
  const svg = doc.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${TIMELINE_BOX.width} ${TIMELINE_BOX.height}`); svg.setAttribute('class', 'tl-art'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
  const line = doc.createElementNS(NS, 'path'); line.setAttribute('class', 'tl-line'); line.setAttribute('pathLength', '1');
  const dots = doc.createElementNS(NS, 'g'); dots.setAttribute('class', 'tl-dots');
  const marker = doc.createElementNS(NS, 'g'); marker.setAttribute('class', 'tl-marker');
  const ring = doc.createElementNS(NS, 'circle'); ring.setAttribute('class', 'tl-ring'); ring.setAttribute('r', '15');
  marker.append(ring);
  const labels = doc.createElementNS(NS, 'g'); labels.setAttribute('class', 'tl-labels');
  svg.append(line, dots, marker, labels);
  const summary = doc.createElement('p'); summary.className = 'tl-summary';
  const root = doc.createElement('section'); root.className = 'history-timeline'; root.id = 'history-timeline'; root.hidden = true;
  root.setAttribute('aria-label', translate('Version timeline'));
  root.append(svg, summary);
  host.append(root);
  let key = '', placed = false, lastSelected = null;

  function update(records, selectedId) {
    const model = timelineModel(records, selectedId);
    root.hidden = model.points.length === 0;
    if (root.hidden) { key = ''; placed = false; marker.classList.remove('is-ready'); return model; }
    const nextKey = model.points.map(point => point.id).join('|');
    svg.classList.toggle('is-drawing', nextKey !== key); key = nextKey;
    line.setAttribute('d', model.path); line.style.display = model.path ? '' : 'none';
    dots.replaceChildren(...model.points.map(point => {
      const dot = doc.createElementNS(NS, 'circle');
      dot.setAttribute('class', `tl-dot tl-${point.kind}${point.selected ? ' is-selected' : ''}${point.available ? '' : ' is-unavailable'}`);
      dot.setAttribute('cx', String(point.x)); dot.setAttribute('cy', String(point.y)); dot.setAttribute('r', point.selected ? '9' : '6.5');
      dot.dataset.version = point.id;
      dot.addEventListener('click', () => onSelect(point.id));
      return dot;
    }));
    labels.replaceChildren(...model.points.filter(point => point.labeled).map(point => {
      const label = doc.createElementNS(NS, 'text');
      label.setAttribute('class', 'tl-label'); label.setAttribute('x', String(point.x)); label.setAttribute('y', String(Math.min(TIMELINE_BOX.height - 8, point.y + 34)));
      label.setAttribute('text-anchor', point.x < 80 ? 'start' : point.x > TIMELINE_BOX.width - 80 ? 'end' : 'middle');
      label.textContent = point.kind === 'start' && model.total > 1 && model.omitted === 0 ? translate('First') : point.kind === 'now' ? translate('Latest') : formatDate(new Date(point.time).toISOString());
      return label;
    }));
    const target = model.points[model.selectedIndex];
    marker.hidden = !target;
    if (target) {
      marker.style.setProperty('--tl-x', `${target.x}px`); marker.style.setProperty('--tl-y', `${target.y}px`);
      // The first placement jumps; later ones travel because the transition is only switched on afterwards.
      if (!placed) { placed = true; void marker.getBoundingClientRect?.(); marker.classList.add('is-ready'); }
    }
    const shown = model.points.length, fill = (source, values) => translate(source).replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ''));
    const head = model.omitted ? fill('Showing the latest {shown} of {total} versions.', {shown, total: model.total}) : fill(model.total === 1 ? '{total} saved version.' : '{total} saved versions.', {total: model.total});
    summary.textContent = target ? `${head} ${fill('Selected: {date}.', {date: formatDate(new Date(target.time).toISOString())})}` : head;
    lastSelected = selectedId;
    return model;
  }
  return {update, root, get selectedId() { return lastSelected; }, destroy() { root.remove(); }};
}
